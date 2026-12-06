# Plano técnico — Loja MARKYS Convites Interativos

## Escopo confirmado

- Loja de templates digitais interativos (sites com animações e recursos), prontos e editáveis.
- Sem criação de conta ou login de clientes.
- Jornada: escolher modelo → assistir vídeo demonstrativo → pagar → preencher dados → visualizar/confirmar → receber link público.
- Acesso administrativo separado, com autenticação.
- Formulários diferentes por template, com campos definidos pelo administrador.
- Convites vendidos podem incluir RSVP, localização, lista de presentes, sugestão Pix e música, de acordo com cada modelo.
- Repositório do convite da Nicolly permanece independente e intacto.

## Componentes sugeridos

- Frontend: loja responsiva, catálogo, vídeo, checkout, formulário pós-compra, prévia, confirmação e gestão privada por link.
- Backend Cloudflare Workers: criação de pedidos, cobrança, webhook de pagamento e publicação de instâncias.
- D1: templates, pedidos, pagamentos, convites, convidados e confirmações.
- R2: vídeos, imagens, arquivos e capas dos templates.
- Provedor de pagamento: avaliar integração Asaas Pix/cartão e requisitos atuais da conta antes da implementação.

## Regras de segurança essenciais

1. **Nunca confiar no retorno do navegador como comprovação do pagamento.** Liberar formulário e emissão só após webhook válido ou consulta autenticada no provedor.
2. Validar assinatura/autenticidade de webhooks, deduplicar eventos e gravar estado de cobrança idempotente.
3. Cada pedido recebe ID aleatório não sequencial. Links de edição são tokens secretos longos, armazenados em hash, com possibilidade de revogação.
4. O link público **não** permite editar o convite. O link privado deve ser enviado ao comprador por canal validado e exibido uma única vez quando apropriado.
5. Aplicar limitação de requisições, validação e sanitização de entradas, controle de uploads, tamanho e conteúdo.
6. Definir regras de prazo de acesso, tratamento e exclusão de dados pessoais conforme LGPD.
7. O administrador configura templates e campos por manifesto validado; nunca executar HTML/JS arbitrário enviado pelo comprador.
8. Templates dinâmicos devem ler dados da instância sem gerar um deploy por pedido.

## Entidades de dados propostas

- templates: id, slug, nome, categoria, recursos, video_url, capa, status, preco_centavos, versao.
- pedidos: id, template_id, email_entrega, situacao, valor_centavos, criado_em, confirmado_em.
- pagamentos: id, pedido_id, provedor, referencia_externa, estado, evento_recebido_em.
- convites: id, pedido_id, slug_publico, dados_json, estado, criado_em, publicado_em.
- acessos_edicao: id, convite_id, token_hash, criado_em, expiracao, revogado_em.
- convidados: id, convite_id, nome, resposta, criado_em.

## Marcos

- Etapa 1 — Vitrine visual e arquitetura (iniciada no repositório).
- Etapa 2 — Templates realmente interativos e vídeos demonstrativos.
- Etapa 3 — Backend, esquema D1 e painel administrativo.
- Etapa 4 — Checkout integrado, confirmação de pagamentos e formulário pós-pagamento.
- Etapa 5 — Publicação e entrega automáticas, testes de segurança e lançamento.

**Status da etapa 1:** apresentação visual estática. Não há pagamentos nem geração real de links, e nenhum modelo está disponível comercialmente.

**Status da etapa 3 (2026-12-06):** código pronto e testado localmente — Worker + esquema D1 + seed dos 6 templates em `worker/`, painel administrativo em `admin/` e `assets/convite-loader.js` ligando os templates às instâncias via `?i=<slugPublico>` (18 testes locais passando). **Deploy pendente**: falta conectar a conta Cloudflare (criar o D1, aplicar schema/seed, definir o secret `ADMIN_TOKEN` e publicar o Worker — passo a passo em `worker/README.md`). Pagamentos seguem para a Etapa 4.
