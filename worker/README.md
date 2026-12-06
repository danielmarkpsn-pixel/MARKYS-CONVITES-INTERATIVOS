# MARKYS Convites — Backend (Etapa 3)

API em **Cloudflare Workers + D1**, sem dependências, mais o esquema do
banco e a carga inicial de templates. O painel administrativo fica em
[`../admin/`](../admin/) (HTML/CSS/JS puro, sem build).

> **Status:** código pronto e testado localmente. **O deploy NÃO foi
> feito** — falta conectar a conta Cloudflare do projeto (passo a passo
> no fim deste arquivo).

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
| GET | `/api/gestao/:token` | link privado | convite + dados + lista de RSVPs |
| PUT | `/api/gestao/:token` | link privado | atualiza dados (chaves e URLs validadas) |
| GET/POST | `/api/admin/templates` | ADMIN_TOKEN | listar / criar templates |
| PUT | `/api/admin/templates/:slug` | ADMIN_TOKEN | editar nome, categoria, preço, status, vídeo, capa, recursos |
| GET | `/api/admin/pedidos` | ADMIN_TOKEN | pedidos recentes |
| GET/POST | `/api/admin/convites` | ADMIN_TOKEN | listar (com contagem de RSVPs) / criar convite publicado — retorna o token de edição **uma única vez** |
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
- Pagamento **não** é confirmado pelo navegador (regra 1): a Etapa 4
  ligará o checkout Asaas e o webhook; por enquanto `POST /api/pedidos`
  só cria o pedido aguardando pagamento.

### Preços

O `seed.sql` cadastra os 6 templates com `preco_centavos = 0`
(**placeholder**). Defina os preços reais no painel administrativo antes
da Etapa 4 — não vender com preço 0.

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
