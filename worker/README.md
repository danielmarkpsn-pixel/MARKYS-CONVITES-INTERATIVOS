# MARKYS Convites — Backend (Etapas 3 e 4)

API em **Cloudflare Workers + D1**, sem dependências, mais o esquema do
banco e a carga inicial de templates. O painel administrativo fica em
[`../admin/`](../admin/) (HTML/CSS/JS puro, sem build).

> **Status:** código pronto e testado localmente. **O deploy NÃO foi
> feito** — falta conectar a conta Cloudflare do projeto (passo a passo
> no fim deste arquivo). O checkout Pix (Asaas, Etapa 4) está
> implementado no Worker; os testes automatizados dessas rotas ainda
> não existem (outro passo) — a suíte atual cobre até a Etapa 3.5.

## Arquitetura

```
worker/
  wrangler.toml     configuração do Worker e do binding D1 (DB)
  schema.sql        tabelas: templates, pedidos, pagamentos, convites,
                    acessos_edicao, convidados (+ índices)
  seed.sql          os 6 templates atuais do catálogo
  src/index.js      o Worker: roteador fetch, JSON, CORS
  test/run-tests.mjs  testes locais com node:sqlite (sem Cloudflare)
admin/              painel estático (fora desta pasta, na raiz do repo)
assets/convite-loader.js  (raiz do repo) carrega os dados da instância
                    no template a partir de ?i=<slugPublico>
```

Fluxo: a loja e os templates são estáticos. Um convite vendido vira uma
linha em `convites` com `slug_publico` aleatório; o template abre com
`?i=<slugPublico>`, o `convite-loader.js` busca os dados na API e injeta
em `window.CONVITE_CONFIG` — **nenhum deploy por pedido** (regra 8 do
plano). O comprador edita o convite por um **link de gestão** com token
longo; no banco fica só o **hash SHA-256** do token, que pode ser
revogado e substituído pelo admin.

### Rotas

| Método | Rota | Acesso | Descrição |
|---|---|---|---|
| GET | `/api/templates` | público | templates ativos (sem dados internos) |
| GET | `/api/convites/:slugPublico` | público | dados de um convite publicado |
| POST | `/api/convites/:slugPublico/rsvp` | público | registra RSVP (`{nome, resposta: sim\|nao}`) |
| POST | `/api/pedidos` | público | cria pedido `aguardando_pagamento` com o preço do template |
| GET | `/api/pedidos/:id` | público | situação e valor do pedido (`{situacao, valorCentavos}`) |
| POST | `/api/pedidos/:id/cobranca` | público | gera (ou reutiliza) a cobrança Pix Asaas e devolve o QR Code |
| POST | `/api/webhooks/asaas` | webhook Asaas | confirma o pagamento (header `asaas-access-token`) |
| GET | `/api/gestao/:token` | link privado | convite + dados + lista de RSVPs |
| PUT | `/api/gestao/:token` | link privado | atualiza dados (chaves e URLs validadas) |
| GET/POST | `/api/admin/templates` | ADMIN_TOKEN | listar / criar templates |
| PUT | `/api/admin/templates/:slug` | ADMIN_TOKEN | editar nome, categoria, preço, status, vídeo, capa, recursos |
| GET | `/api/admin/pedidos` | ADMIN_TOKEN | pedidos recentes (cada um com `pagamento: {estado, referenciaExterna} \| null` e `convite: {id, slugPublico} \| null`) |
| GET/POST | `/api/admin/convites` | ADMIN_TOKEN | listar (com contagem de RSVPs) / criar convite publicado — com `{pedidoId}` cria a partir de um pedido pago (reutiliza template e dados do pedido; um convite por pedido); retorna o token de edição **uma única vez** |
| GET | `/api/admin/convites/:id/rsvps` | ADMIN_TOKEN | RSVPs de um convite |
| POST | `/api/admin/convites/:id/revogar-token` | ADMIN_TOKEN | revoga o token atual e gera um novo (retornado uma vez) |

Rotas admin exigem `Authorization: Bearer <ADMIN_TOKEN>`.

### Segurança aplicada

- IDs de pedido com `crypto.randomUUID()`; slug público com 12
  caracteres aleatórios; token de edição com 32 bytes aleatórios.
- Token de edição nunca é gravado em claro (só o hash SHA-256) e pode
  ser revogado; expiração é suportada pela coluna `expiracao`.
- Dados do convite: apenas as chaves de `config.js`/`manifest.json`,
  todas strings com limite de tamanho; campos de URL (`mapa`, `musica`,
  `foto`, `fotoFinal`) só aceitam `https://` ou caminho relativo —
  nenhum HTML/JS arbitrário (regra 7 do plano).
- Corpo das requisições limitado a ~16 KB e `Content-Type` JSON exigido.
- RSVP com rate limit simples **em memória** (10 por IP+convite a cada
  10 min). Limitação: vale por instância do Worker e zera quando ela é
  reciclada — trocar por Durable Object/KV ou regra de WAF no lançamento.
- CORS liberado para todas as origens nesta etapa (a parte pública é
  leitura + RSVP; o restante exige token). Restringir às origens da
  loja quando o domínio final estiver definido.
- Erros em JSON, sem stack traces.
- Pagamento **não** é confirmado pelo navegador (regra 1): a cobrança
  Pix é criada via Asaas e a confirmação chega pelo webhook
  `POST /api/webhooks/asaas` (Etapa 4, seção abaixo). Erros da Asaas
  nunca vazam detalhe para o cliente: o Worker loga só o código HTTP e
  responde 502 genérico em pt-BR.
- O webhook Asaas é idempotente (entrega at-least-once): um evento
  repetido não muda nada quando o pedido já saiu de
  `aguardando_pagamento`.

### Preços

O `seed.sql` cadastra os 6 templates com `preco_centavos = 0`
(**placeholder**). Defina os preços reais no painel administrativo antes
da Etapa 4 — não vender com preço 0.

## Checkout Pix (Asaas — Etapa 4)

### Variáveis de ambiente

| Variável | Onde | Descrição |
|---|---|---|
| `ASAAS_API_KEY` | secret | Chave da API Asaas (header `access_token`, crua, sem Bearer). Sem ela, a cobrança responde 502 genérico. |
| `ASAAS_API_BASE_URL` | var (opcional) | Base da API. Default: sandbox `https://api-sandbox.asaas.com/v3`. Produção: `https://api.asaas.com/v3`. |
| `ASAAS_WEBHOOK_TOKEN` | secret | Token configurado no webhook Asaas (32–255 caracteres). **Não é a API key.** Validado no header `asaas-access-token` com comparação em tempo constante; se não estiver configurado, o webhook responde 401. |

Configure os segredos sem expor os valores (o terminal pede o valor
interativamente; nunca cole chave em arquivo ou commit):

```bash
cd worker
wrangler secret put ASAAS_API_KEY
wrangler secret put ASAAS_WEBHOOK_TOKEN
```

A base de produção vai em `wrangler.toml`, na seção `[vars]`
(`ASAAS_API_BASE_URL = "https://api.asaas.com/v3"`); sem ela, o Worker
usa o sandbox. No painel da Asaas, cadastre o webhook apontando para
`https://<sua-api>/api/webhooks/asaas` com o mesmo
`ASAAS_WEBHOOK_TOKEN` e os eventos `PAYMENT_CONFIRMED` e
`PAYMENT_RECEIVED`.

### Fluxo completo

1. **Pedido** — `POST /api/pedidos` cria o pedido
   `aguardando_pagamento` com o preço do template (Etapa 3).
2. **Cobrança** — `POST /api/pedidos/:id/cobranca` com corpo opcional
   `{cpf}` (exatamente 11 dígitos, senão 400):
   - Pedido inexistente → 404; pedido que não está
     `aguardando_pagamento` → 409.
   - Se já existir uma cobrança Asaas pendente do pedido, o Worker
     **reutiliza** o `paymentId` e busca o QR de novo (não cria outra
     cobrança).
   - Senão, busca o cliente Asaas pelo e-mail do pedido; se não
     existir, cria com `name` (nome do cliente ou e-mail),
     `cpfCnpj` (o CPF enviado), `email` e `mobilePhone` (telefone do
     pedido, só dígitos DDD+número, sem o 55 inicial).
   - Cria o pagamento Pix (`billingType: "PIX"`, valor em reais,
     vencimento amanhã em UTC, `externalReference` = id do pedido),
     grava a linha em `pagamentos` (`provedor 'asaas'`,
     `referencia_externa` = id do pagamento, `estado 'pendente'`) e
     busca o QR Code.
   - Resposta: `{paymentId, qrCodeImagem ("data:image/png;base64,…"),
     qrCodePayload, expiracao, valorCentavos}`.
   - Qualquer erro da Asaas (ou falta de `ASAAS_API_KEY`) → 502 com a
     mensagem genérica `"Não foi possível gerar a cobrança Pix. Tente
     novamente."` — sem detalhe da Asaas.
3. **QR** — o cliente paga com o QR Code (imagem base64) ou copia o
   `qrCodePayload` (copia e cola).
4. **Webhook** — o Asaas chama `POST /api/webhooks/asaas` com
   `{event, payment: {id, status, externalReference, …}}`. Com
   `PAYMENT_CONFIRMED` ou `PAYMENT_RECEIVED`, o Worker localiza o
   pagamento pela `referencia_externa` e, se o pedido ainda estiver
   `aguardando_pagamento`, marca `pagamentos.estado = 'confirmado'` e
   `pedidos.situacao = 'pago'` (`confirmado_em` = agora). Outros
   eventos respondem `200 {ok: true}` sem efeito. Entrega repetida
   (at-least-once) não muda nada. Sem JSON válido → 400; token do
   webhook ausente ou errado → 401. Sempre 200 em sucesso.
5. **Consulta** — `GET /api/pedidos/:id` (público) devolve só
   `{situacao, valorCentavos}` para a tela de pagamento acompanhar o
   status. O painel admin (`GET /api/admin/pedidos`) mostra em cada
   pedido o `pagamento` mais recente (`{estado, referenciaExterna}`
   ou `null`).

### Como testar no sandbox

1. Crie uma conta sandbox em [asaas.com](https://www.asaas.com) e
   gere a API key; configure `ASAAS_API_KEY` (e
   `ASAAS_WEBHOOK_TOKEN`, com o mesmo valor cadastrado no webhook).
2. Crie um pedido e gere a cobrança:
   ```bash
   curl -X POST https://<sua-api>/api/pedidos \
     -H 'Content-Type: application/json' \
     -d '{"email":"teste@exemplo.com","templateSlug":"<slug>"}'
   curl -X POST https://<sua-api>/api/pedidos/<id>/cobranca \
     -H 'Content-Type: application/json' \
     -d '{"cpf":"12345678909"}'
   ```
   Confira o QR Code devolvido e que `GET /api/pedidos/<id>` retorna
   `aguardando_pagamento`.
3. Simule a confirmação no sandbox (sem pagar de verdade):
   ```bash
   curl -X POST https://api-sandbox.asaas.com/v3/sandbox/payment/<paymentId>/confirm \
     -H "access_token: <ASAAS_API_KEY>"
   ```
   O Asaas dispara o webhook; confira que o pedido virou `pago`
   (`GET /api/pedidos/<id>`) e que o admin mostra o pagamento
   `confirmado`. Para testar o webhook sem esperar o Asaas, envie o
   evento manualmente com o header `asaas-access-token`.
4. Repita o passo 2 no mesmo pedido: deve devolver o mesmo
   `paymentId` (reutilização, sem duplicar a cobrança).

### Avisos importantes

- **Chave Pix no Asaas:** é preciso cadastrar uma chave Pix na conta
  Asaas. Sem ela, o QR Code gerado só vale até as 23:59 do mesmo dia
  (o vencimento `dueDate` de amanhã não se aplica).
- **CPF obrigatório:** o CPF do comprador é obrigatório para criar o
  cliente Asaas. Se o cliente ainda não existir no Asaas e o CPF não
  for enviado, a cobrança responde 400. (Se o cliente já existir, o
  CPF não é necessário — o Worker reutiliza o cadastro.)
- **Sandbox ≠ produção:** a base default é o sandbox; a chave e o
  webhook do sandbox não valem para produção. Troque
  `ASAAS_API_BASE_URL`, `ASAAS_API_KEY` e `ASAAS_WEBHOOK_TOKEN`
  juntos ao virar a chave.

## Testes locais

Requer Node 24 (usa `node:sqlite` como banco por trás de um shim da
API D1 — `prepare/bind/run/first/all`):

```bash
cd worker
node test/run-tests.mjs
```

A suíte aplica `schema.sql` + `seed.sql` no banco em memória, importa o
handler de `src/index.js` e testa: listagem de templates, 401 sem token
admin, definição de preço, criação de pedido com o valor do template,
criação de convite via admin (token retornado uma vez e só o hash no
banco), leitura pública pelo slug, RSVP, gestão com token (ler e
atualizar), rejeição de chave proibida e de URL inválida, revogação de
token e listagens do admin.

## Limitações conhecidas

- `presentes.html`/`presentes.js` dos templates ainda usam os dados do
  `config.js` local (demonstração): a página de presentes **não** lê a
  instância via `?i=` nesta etapa. O convite principal (`index.html`)
  já lê.
- Rate limit de RSVP em memória (ver acima).
- Sem R2 ainda: capas e artes continuam servidas pelo site estático.

## Deploy (quando a conta Cloudflare estiver conectada)

Pré-requisito: [Wrangler](https://developers.cloudflare.com/workers/wrangler/)
instalado e `wrangler login` feito na conta do projeto.

```bash
cd worker

# 1) Criar o banco D1 e colocar o database_id gerado no wrangler.toml
wrangler d1 create markys-convites

# 2) Aplicar esquema e carga inicial no banco remoto
wrangler d1 execute markys-convites --remote --file=schema.sql
wrangler d1 execute markys-convites --remote --file=seed.sql

# 3) Definir o segredo do painel (escolha um token longo e aleatório)
wrangler secret put ADMIN_TOKEN

# 3b) Segredos do checkout Asaas (Etapa 4; o terminal pede cada valor)
wrangler secret put ASAAS_API_KEY
wrangler secret put ASAAS_WEBHOOK_TOKEN
# Para produção, defina em wrangler.toml [vars]:
#   ASAAS_API_BASE_URL = "https://api.asaas.com/v3"
# (sem ela, o Worker usa o sandbox)

# 4) Publicar o Worker
wrangler deploy
```

Depois do deploy:

- Anote a URL do Worker (ex.: `https://markys-convites-api.<sub>.workers.dev`).
- Abra `admin/index.html` (servido junto com a loja), informe essa URL e
  o `ADMIN_TOKEN` para entrar no painel.
- Se o Worker ficar em **domínio diferente** do site, defina
  `window.MARKYS_API_BASE = "https://markys-convites-api.<sub>.workers.dev"`
  antes do `convite-loader.js` nas páginas que abrem convites por `?i=`
  (ou sirva site e API no mesmo domínio, via rota do Worker, e deixe
  vazio).
- Defina os preços reais dos templates no painel antes da Etapa 4.
