// MARKYS Convites Interativos — API (Etapas 3 e 4)
// Cloudflare Worker sem dependências. Ver ../README.md.
//
// Segurança (regras do docs/PLANO.md):
// - IDs aleatórios não sequenciais (crypto).
// - Token de edição: 32 bytes aleatórios; no banco fica só o hash SHA-256.
// - Nenhum HTML/JS arbitrário é aceito: dados do convite passam por
//   validação de chaves, tipos, tamanhos e formato de URL.
// - Erros retornam JSON genérico, sem stack.
// - Pagamento nunca é confirmado pelo navegador (regra 1): a cobrança
//   Pix é criada via Asaas e a confirmação chega pelo webhook
//   POST /api/webhooks/asaas (ver seção Asaas abaixo).
// - CORS: nesta etapa todas as origens são liberadas (a API pública é
//   somente leitura + RSVP; as rotas sensíveis exigem token). Revisar
//   para uma lista de origens quando o domínio final estiver definido.

const MAX_BODY_BYTES = 16 * 1024;
const BASE62 = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";

// Chaves permitidas em dados_json do convite (mesmas de config.js/manifest).
// Valor = tamanho máximo da string.
const CAMPOS_CONVITE = {
  nome: 120, data: 10, horario: 5, local: 160, endereco: 200,
  mensagem: 500, mapa: 500, pix: 140, pixValor: 40, manual: 1000,
  traje: 200, musica: 500, foto: 300, fotoFinal: 300, idade: 3, iniciais: 40,
};
const CAMPOS_URL = new Set(["mapa", "musica", "foto", "fotoFinal"]);

// Rate limit simples de RSVP, em memória (por instância do Worker).
// Limitação conhecida: não é compartilhado entre instâncias/regiões e
// zera quando a instância é reciclada. Suficiente para a Etapa 3;
// trocar por Durable Object/KV ou regra de WAF antes do lançamento.
const RSVP_LIMITE = 10;               // respostas…
const RSVP_JANELA_MS = 10 * 60 * 1000; // …por IP+convite a cada 10 min
const rsvpHits = new Map();

function corsHeaders() {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
  };
}

function json(dados, status = 200) {
  return new Response(JSON.stringify(dados), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...corsHeaders() },
  });
}

function erro(status, mensagem) {
  return json({ erro: mensagem }, status);
}

function aleatorioBase62(tamanho) {
  const bytes = new Uint8Array(tamanho);
  crypto.getRandomValues(bytes);
  let saida = "";
  for (const b of bytes) saida += BASE62[b % BASE62.length];
  return saida;
}

function novoTokenEdicao() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function sha256Hex(texto) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(texto));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

function comparacaoConstante(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let dif = 0;
  for (let i = 0; i < a.length; i++) dif |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return dif === 0;
}

async function lerJson(request) {
  const tipo = request.headers.get("Content-Type") || "";
  if (!tipo.toLowerCase().includes("application/json")) {
    return { falha: erro(415, "Content-Type deve ser application/json.") };
  }
  const declarado = Number(request.headers.get("Content-Length") || 0);
  if (declarado > MAX_BODY_BYTES) return { falha: erro(413, "Corpo muito grande.") };
  const texto = await request.text();
  if (new TextEncoder().encode(texto).length > MAX_BODY_BYTES) {
    return { falha: erro(413, "Corpo muito grande.") };
  }
  try {
    const valor = JSON.parse(texto);
    if (valor === null || typeof valor !== "object" || Array.isArray(valor)) {
      return { falha: erro(400, "Corpo deve ser um objeto JSON.") };
    }
    return { valor };
  } catch {
    return { falha: erro(400, "JSON inválido.") };
  }
}

function limparTexto(valor, max) {
  if (typeof valor !== "string") return null;
  const limpo = valor.replace(/[\u0000-\u001f\u007f<>]/g, "").trim();
  if (limpo.length > max) return null;
  return limpo;
}

// Acompanhantes do RSVP: ausente vira 0 (retrocompatível com corpos
// antigos só com nome+resposta). Aceita número ou string de dígitos.
function validarAcompanhantes(valor) {
  if (valor === undefined || valor === null || valor === "") return 0;
  const n = typeof valor === "number" ? valor : (typeof valor === "string" && /^\d+$/.test(valor.trim()) ? Number(valor.trim()) : NaN);
  if (!Number.isInteger(n) || n < 0 || n > 10) return null;
  return n;
}

function urlValida(valor) {
  if (valor === "") return true;
  if (valor.startsWith("https://")) {
    try { new URL(valor); return true; } catch { return false; }
  }
  // Caminho relativo: sem protocolo, sem "//", sem esquema tipo "data:".
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(valor)) return false;
  if (valor.startsWith("//") || valor.includes("\\")) return false;
  return true;
}

// Valida um objeto de dados de convite. Retorna { dados } ou { mensagem }.
function validarDadosConvite(entrada, { parcial = false } = {}) {
  const dados = {};
  for (const chave of Object.keys(entrada)) {
    if (!(chave in CAMPOS_CONVITE)) {
      return { mensagem: `Campo não permitido: ${chave}` };
    }
    const limpo = limparTexto(entrada[chave], CAMPOS_CONVITE[chave]);
    if (limpo === null) return { mensagem: `Valor inválido para o campo: ${chave}` };
    if (CAMPOS_URL.has(chave) && !urlValida(limpo)) {
      return { mensagem: `URL inválida no campo: ${chave} (use https:// ou caminho relativo)` };
    }
    if (chave === "data" && limpo !== "" && !/^\d{4}-\d{2}-\d{2}$/.test(limpo)) {
      return { mensagem: "Campo data deve estar no formato AAAA-MM-DD." };
    }
    if (chave === "horario" && limpo !== "" && !/^\d{2}:\d{2}$/.test(limpo)) {
      return { mensagem: "Campo horario deve estar no formato HH:MM." };
    }
    if (chave === "idade" && limpo !== "" && !/^\d{1,3}$/.test(limpo)) {
      return { mensagem: "Campo idade deve ser um número." };
    }
    dados[chave] = limpo;
  }
  if (!parcial) {
    for (const chave of Object.keys(CAMPOS_CONVITE)) {
      if (!(chave in dados)) dados[chave] = "";
    }
  }
  return { dados };
}

function parseJsonSeguro(texto, padrao) {
  try { const v = JSON.parse(texto); return v ?? padrao; } catch { return padrao; }
}

function templatePublico(linha) {
  return {
    slug: linha.slug,
    nome: linha.nome,
    categoria: linha.categoria,
    recursos: parseJsonSeguro(linha.recursos, []),
    videoUrl: linha.video_url || null,
    capa: linha.capa || null,
    precoCentavos: linha.preco_centavos,
    versao: linha.versao,
  };
}

async function buscarConvitePublicado(env, slugPublico) {
  return env.DB.prepare(
    `SELECT c.*, t.slug AS template_slug, t.nome AS template_nome
       FROM convites c JOIN templates t ON t.id = c.template_id
      WHERE c.slug_publico = ? AND c.estado = 'publicado'`
  ).bind(slugPublico).first();
}

async function resolverGestao(env, token) {
  if (!token || token.length < 20 || token.length > 200) return null;
  const hash = await sha256Hex(token);
  const acesso = await env.DB.prepare(
    `SELECT a.*, c.id AS convite_id, c.slug_publico, c.dados_json, c.estado,
            c.template_id, t.slug AS template_slug
       FROM acessos_edicao a
       JOIN convites c ON c.id = a.convite_id
       JOIN templates t ON t.id = c.template_id
      WHERE a.token_hash = ? AND a.revogado_em IS NULL`
  ).bind(hash).first();
  if (!acesso) return null;
  if (acesso.expiracao && acesso.expiracao <= new Date().toISOString()) return null;
  return acesso;
}

function exigirAdmin(request, env) {
  if (!env.ADMIN_TOKEN) return erro(500, "ADMIN_TOKEN não configurado no servidor.");
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  if (!comparacaoConstante(token, env.ADMIN_TOKEN)) {
    return erro(401, "Não autorizado: token de administrador inválido ou ausente.");
  }
  return null;
}

function rateLimitRsvp(request, slugPublico) {
  const ip = request.headers.get("CF-Connecting-IP") || "desconhecido";
  const chave = `${ip}:${slugPublico}`;
  const agora = Date.now();
  const recentes = (rsvpHits.get(chave) || []).filter((t) => agora - t < RSVP_JANELA_MS);
  if (recentes.length >= RSVP_LIMITE) return false;
  recentes.push(agora);
  rsvpHits.set(chave, recentes);
  return true;
}

// ------------------------- Asaas (checkout Pix — Etapa 4) -------------------------
// Config por env (nada hardcoded; ver worker/README.md):
// - ASAAS_API_KEY: chave da API Asaas (secret).
// - ASAAS_API_BASE_URL: base da API; default é o sandbox
//   https://api-sandbox.asaas.com/v3 (produção: https://api.asaas.com/v3).
// - ASAAS_WEBHOOK_TOKEN: token configurado no webhook Asaas (não é a
//   API key); validado no header asaas-access-token.
// A API Asaas autentica com o header `access_token` (chave crua, sem
// Bearer) e exige `User-Agent: MARKYS-Convites/1.0` em contas novas.
// Erros da Asaas nunca vazam detalhe para o cliente: o helper lança
// erro marcado e quem chama responde 502 genérico em pt-BR.

const ASAAS_API_BASE_PADRAO = "https://api-sandbox.asaas.com/v3";
const ASAAS_USER_AGENT = "MARKYS-Convites/1.0";
const ERRO_COBRANCA = "Não foi possível gerar a cobrança Pix. Tente novamente.";

function erroAsaas(statusHttp) {
  const erroObj = new Error("Asaas");
  erroObj.asaas = true;
  erroObj.statusHttp = statusHttp;
  return erroObj;
}

async function asaas(env, caminho, { method = "GET", body = undefined } = {}) {
  const base = (env.ASAAS_API_BASE_URL || ASAAS_API_BASE_PADRAO).replace(/\/+$/, "");
  const resposta = await fetch(base + caminho, {
    method,
    headers: {
      access_token: env.ASAAS_API_KEY,
      "User-Agent": ASAAS_USER_AGENT,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let dados = null;
  try { dados = await resposta.json(); } catch { /* corpo não-JSON */ }
  if (!resposta.ok) {
    // Loga só o código HTTP, nunca o corpo do erro da Asaas.
    if (typeof console !== "undefined") console.log("Asaas HTTP " + resposta.status);
    throw erroAsaas(resposta.status);
  }
  return dados;
}

function soDigitos(valor) {
  return (valor || "").replace(/\D/g, "");
}

// Telefone do pedido vira mobilePhone Asaas: só dígitos, DDD+número
// (10 ou 11 dígitos). Remove o 55 inicial quando vier com ele.
function normalizarTelefone(telefone) {
  let digitos = soDigitos(telefone);
  if (digitos.length > 11 && digitos.startsWith("55")) digitos = digitos.slice(2);
  return /^\d{10,11}$/.test(digitos) ? digitos : "";
}

// Corpo da cobrança: {cpf} é opcional no JSON (sem corpo = {}), mas
// o CPF é obrigatório para criar o cliente Asaas quando ele ainda não
// existe. Se vier, tem que ser exatamente 11 dígitos.
async function lerJsonOpcional(request) {
  const tipo = (request.headers.get("Content-Type") || "").toLowerCase();
  if (!tipo.includes("application/json")) {
    const texto = await request.text();
    if (texto.trim() === "") return { valor: {} };
    return { falha: erro(415, "Content-Type deve ser application/json.") };
  }
  return lerJson(request);
}

// ------------------------- rotas públicas -------------------------

async function listarTemplates(env) {
  const { results } = await env.DB.prepare(
    "SELECT * FROM templates WHERE status = 'ativo' ORDER BY nome"
  ).all();
  return json({ templates: results.map(templatePublico) });
}

async function obterConvite(env, slugPublico) {
  const convite = await buscarConvitePublicado(env, slugPublico);
  if (!convite) return erro(404, "Convite não encontrado.");
  return json({
    slugPublico: convite.slug_publico,
    template: convite.template_slug,
    templateNome: convite.template_nome,
    dados: parseJsonSeguro(convite.dados_json, {}),
  });
}

async function registrarRsvp(request, env, slugPublico) {
  const convite = await buscarConvitePublicado(env, slugPublico);
  if (!convite) return erro(404, "Convite não encontrado.");
  if (!rateLimitRsvp(request, slugPublico)) {
    return erro(429, "Muitas respostas em pouco tempo. Tente novamente mais tarde.");
  }
  const { valor, falha } = await lerJson(request);
  if (falha) return falha;
  const nome = limparTexto(valor.nome, 150);
  if (!nome) return erro(400, "Nome é obrigatório (até 150 caracteres).");
  if (valor.resposta !== "sim" && valor.resposta !== "nao") {
    return erro(400, 'Resposta deve ser "sim" ou "nao".');
  }
    const acompanhantes = validarAcompanhantes(valor.acompanhantes);
  if (acompanhantes === null) {
    return erro(400, "Acompanhantes deve ser um número inteiro de 0 a 10.");
  }
  const restricao = valor.restricao === undefined ? "" : limparTexto(valor.restricao, 200);
  if (restricao === null) {
    return erro(400, "Restrição alimentar inválida (até 200 caracteres).");
  }
  const mensagem = valor.mensagem === undefined ? "" : limparTexto(valor.mensagem, 500);
  if (mensagem === null) {
    return erro(400, "Mensagem inválida (até 500 caracteres).");
  }
  await env.DB.prepare(
    "INSERT INTO convidados (convite_id, nome, resposta, acompanhantes, restricao, mensagem) VALUES (?, ?, ?, ?, ?, ?)"
  ).bind(convite.id, nome, valor.resposta, acompanhantes, restricao, mensagem).run();
  return json({ ok: true }, 201);
}

async function criarPedido(request, env) {
  const { valor, falha } = await lerJson(request);
  if (falha) return falha;
  const email = typeof valor.email === "string" ? valor.email.trim().toLowerCase() : "";
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    return erro(400, "E-mail inválido.");
  }
  const templateSlug = typeof valor.templateSlug === "string" ? valor.templateSlug : "";
  const template = await env.DB.prepare(
    "SELECT * FROM templates WHERE slug = ? AND status = 'ativo'"
  ).bind(templateSlug).first();
    if (!template) return erro(404, "Template não encontrado ou inativo.")
  // Nome/telefone do comprador e os dados do convite ficam salvos no
  // pedido (só texto; foto/música não entram). Tudo opcional para
  // compatibilidade com corpos antigos (só e-mail + template).
  const nomeCliente = limparTexto(valor.nome, 120) ?? "";
  const telefone = limparTexto(valor.telefone, 20) ?? "";
  let dadosJson = "";
  if (valor.dados !== undefined && valor.dados !== null) {
    if (typeof valor.dados !== "object" || Array.isArray(valor.dados)) {
      return erro(400, "Dados do convite inválidos.");
    }
    const entrada = { ...valor.dados };
    delete entrada.foto; delete entrada.fotoFinal; delete entrada.musica;
    const validado = validarDadosConvite(entrada, { parcial: true });
    if (validado.mensagem) return erro(400, validado.mensagem);
    dadosJson = JSON.stringify(validado.dados);
  }
  const id = crypto.randomUUID();
  await env.DB.prepare(
    `INSERT INTO pedidos (id, template_id, email_entrega, situacao, valor_centavos, nome_cliente, telefone, dados)
     VALUES (?, ?, ?, 'aguardando_pagamento', ?, ?, ?, ?)`
  ).bind(id, template.id, email, template.preco_centavos, nomeCliente, telefone, dadosJson).run();
  // A cobrança Pix (Asaas) e a confirmação por webhook ficam nas rotas
// POST /api/pedidos/:id/cobranca e POST /api/webhooks/asaas.
  return json({
    id,
    template: template.slug,
    situacao: "aguardando_pagamento",
    valorCentavos: template.preco_centavos,
  }, 201);
}

// GET /api/pedidos/:id — público, só situação e valor (nada de dados
// do cliente ou do convite).
async function obterPedido(env, pedidoId) {
  const pedido = await env.DB.prepare(
    "SELECT situacao, valor_centavos FROM pedidos WHERE id = ?"
  ).bind(pedidoId).first();
  if (!pedido) return erro(404, "Pedido não encontrado.");
  return json({ situacao: pedido.situacao, valorCentavos: pedido.valor_centavos });
}

// POST /api/pedidos/:id/cobranca — gera (ou reutiliza) a cobrança Pix
// do pedido e devolve o QR Code. Corpo opcional: {cpf} (11 dígitos).
async function criarCobranca(request, env, pedidoId) {
  const pedido = await env.DB.prepare(
    `SELECT p.*, t.nome AS template_nome
       FROM pedidos p JOIN templates t ON t.id = p.template_id
      WHERE p.id = ?`
  ).bind(pedidoId).first();
  if (!pedido) return erro(404, "Pedido não encontrado.");
  if (pedido.situacao !== "aguardando_pagamento") {
    return erro(409, "Pedido não está aguardando pagamento.");
  }
  const { valor, falha } = await lerJsonOpcional(request);
  if (falha) return falha;
  let cpf = null;
  if (valor.cpf !== undefined && valor.cpf !== null && valor.cpf !== "") {
    if (typeof valor.cpf !== "string" || !/^\d{11}$/.test(valor.cpf.trim())) {
      return erro(400, "CPF inválido (deve ter 11 dígitos).");
    }
    cpf = valor.cpf.trim();
  }
  if (!env.ASAAS_API_KEY) return erro(502, ERRO_COBRANCA);

  const montarResposta = (paymentId, qr) => json({
    paymentId,
    qrCodeImagem: "data:image/png;base64," + qr.encodedImage,
    qrCodePayload: qr.payload,
    expiracao: qr.expirationDate,
    valorCentavos: pedido.valor_centavos,
  });

  try {
    // Cobrança pendente já existente: reutiliza o payment id e busca
    // o QR de novo, sem criar outra cobrança no Asaas.
    const existente = await env.DB.prepare(
      `SELECT referencia_externa FROM pagamentos
        WHERE pedido_id = ? AND provedor = 'asaas' AND estado = 'pendente'
          AND referencia_externa IS NOT NULL
        ORDER BY id DESC LIMIT 1`
    ).bind(pedidoId).first();
    if (existente) {
      const qr = await asaas(env, `/payments/${existente.referencia_externa}/pixQrCode`);
      return montarResposta(existente.referencia_externa, qr);
    }

    // Cliente Asaas: busca por e-mail; se não existir, cria (o CPF é
    // obrigatório aqui — sem ele não dá para criar o cliente).
    const busca = await asaas(env, "/customers?email=" + encodeURIComponent(pedido.email_entrega));
    const lista = busca && Array.isArray(busca.data) ? busca.data : [];
    let cliente = lista[0] || null;
    if (!cliente) {
      if (!cpf) return erro(400, "CPF é obrigatório para gerar a cobrança Pix.");
      const telefone = normalizarTelefone(pedido.telefone);
      cliente = await asaas(env, "/customers", { method: "POST", body: {
        name: pedido.nome_cliente || pedido.email_entrega,
        cpfCnpj: cpf,
        email: pedido.email_entrega,
        ...(telefone ? { mobilePhone: telefone } : {}),
      } });
    }

    // Pagamento Pix: valor em reais (float), vencimento amanhã (UTC),
    // referência externa = id do pedido.
    const amanha = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const pagamento = await asaas(env, "/payments", { method: "POST", body: {
      customer: cliente.id,
      billingType: "PIX",
      value: pedido.valor_centavos / 100,
      dueDate: amanha,
      description: ("Convite interativo — " + pedido.template_nome).slice(0, 500),
      externalReference: pedido.id,
    } });

    // Grava a cobrança ANTES de buscar o QR: se o QR falhar, a próxima
    // tentativa reutiliza este payment id em vez de duplicar a cobrança.
    await env.DB.prepare(
      `INSERT INTO pagamentos (pedido_id, provedor, referencia_externa, estado)
       VALUES (?, 'asaas', ?, 'pendente')`
    ).bind(pedidoId, pagamento.id).run();

    const qr = await asaas(env, `/payments/${pagamento.id}/pixQrCode`);
    return montarResposta(pagamento.id, qr);
  } catch (e) {
    if (e && e.asaas) return erro(502, ERRO_COBRANCA);
    throw e;
  }
}

// POST /api/webhooks/asaas — confirmação de pagamento do Asaas.
// O Asaas entrega at-least-once: evento repetido não muda nada.
async function webhookAsaas(request, env) {
  // Token primeiro: não processa corpo sem autenticar.
  const token = request.headers.get("asaas-access-token") || "";
  if (!env.ASAAS_WEBHOOK_TOKEN || !comparacaoConstante(token, env.ASAAS_WEBHOOK_TOKEN)) {
    return erro(401, "Não autorizado.");
  }
  let corpo;
  try {
    corpo = await request.json();
  } catch {
    return erro(400, "JSON inválido.");
  }
  if (!corpo || typeof corpo !== "object" || Array.isArray(corpo)) {
    return erro(400, "Corpo deve ser um objeto JSON.");
  }
  const evento = corpo.event;
  // Só PAYMENT_RECEIVED confirma o pedido. PAYMENT_CONFIRMED não vale
  // como gatilho: em conta de pessoa física ele pode ser temporário
  // (bloqueio cautelar de até 72h) e depois virar estorno — a
  // recomendação da documentação do Asaas é confirmar pelo RECEIVED.
  if (evento !== "PAYMENT_RECEIVED") {
    return json({ ok: true });
  }
  const paymentId = corpo.payment && corpo.payment.id;
  if (!paymentId) return json({ ok: true });
  const pagamento = await env.DB.prepare(
    `SELECT id, pedido_id FROM pagamentos
      WHERE provedor = 'asaas' AND referencia_externa = ?
      ORDER BY id DESC LIMIT 1`
  ).bind(paymentId).first();
  if (!pagamento) return json({ ok: true });
  const pedido = await env.DB.prepare(
    "SELECT id, situacao FROM pedidos WHERE id = ?"
  ).bind(pagamento.pedido_id).first();
  // Idempotência: se o pedido já saiu de aguardando_pagamento (ex.:
  // webhook repetido), não muda nada.
  if (!pedido || pedido.situacao !== "aguardando_pagamento") return json({ ok: true });
  const agora = new Date().toISOString();
  await env.DB.prepare(
    "UPDATE pagamentos SET estado = 'confirmado', evento_recebido_em = ? WHERE id = ?"
  ).bind(agora, pagamento.id).run();
  await env.DB.prepare(
    "UPDATE pedidos SET situacao = 'pago', confirmado_em = ? WHERE id = ?"
  ).bind(agora, pedido.id).run();
  return json({ ok: true });
}

// ------------------------- gestão (link privado) -------------------------

async function gestaoObter(env, token) {
  const acesso = await resolverGestao(env, token);
  if (!acesso) return erro(404, "Link de gestão inválido, revogado ou expirado.");
  const { results: convidados } = await env.DB.prepare(
    "SELECT id, nome, resposta, acompanhantes, restricao, mensagem, criado_em FROM convidados WHERE convite_id = ? ORDER BY criado_em, id"
  ).bind(acesso.convite_id).all();
  return json({
    convite: {
      id: acesso.convite_id,
      slugPublico: acesso.slug_publico,
      template: acesso.template_slug,
      estado: acesso.estado,
      dados: parseJsonSeguro(acesso.dados_json, {}),
    },
    convidados,
  });
}

async function gestaoAtualizar(request, env, token) {
  const acesso = await resolverGestao(env, token);
  if (!acesso) return erro(404, "Link de gestão inválido, revogado ou expirado.");
  const { valor, falha } = await lerJson(request);
  if (falha) return falha;
  const { dados, mensagem } = validarDadosConvite(valor, { parcial: true });
  if (mensagem) return erro(400, mensagem);
  const atuais = parseJsonSeguro(acesso.dados_json, {});
  const novos = { ...atuais, ...dados };
  await env.DB.prepare("UPDATE convites SET dados_json = ? WHERE id = ?")
    .bind(JSON.stringify(novos), acesso.convite_id).run();
  return json({ ok: true, dados: novos });
}


// ------------------------- presentes (lista de presentes) -------------------------

function validarPresente(entrada, { parcial = false } = {}) {
  const campos = {};
  const texto = (chave, max, obrigatorio) => {
    if (!(chave in entrada)) return true;
    const limpo = limparTexto(entrada[chave], max);
    if (limpo === null) return false;
    if (!parcial && obrigatorio && limpo === "") return false;
    campos[chave] = limpo;
    return true;
  };
  if (!texto("nome", 120, true) || !texto("descricao", 500, false) ||
      !texto("categoria", 60, false) || !texto("fotoUrl", 2000, false)) {
    return { mensagem: "Dados do presente inválidos (nome até 120, descrição até 500, categoria até 60 caracteres)." };
  }
  if (!parcial && !("nome" in campos)) return { mensagem: "Nome do presente é obrigatório." };
  if ("categoria" in campos && campos.categoria === "") campos.categoria = "Geral";
  return { dados: campos };
}

async function presentesDoConvite(env, conviteId) {
  const { results } = await env.DB.prepare(
    `SELECT id, nome, descricao, categoria, foto_url AS fotoUrl, criado_em AS criadoEm
       FROM presentes WHERE convite_id = ? ORDER BY categoria, criado_em, id`
  ).bind(conviteId).all();
  return results;
}

async function presentesPublicos(env, slug) {
  const convite = await env.DB.prepare(
    "SELECT id FROM convites WHERE slug_publico = ? AND estado = 'publicado'"
  ).bind(slug).first();
  if (!convite) return erro(404, "Convite não encontrado.");
  return json({ presentes: await presentesDoConvite(env, convite.id) });
}

async function gestaoListarPresentes(env, token) {
  const acesso = await resolverGestao(env, token);
  if (!acesso) return erro(404, "Link de gestão inválido, revogado ou expirado.");
  return json({ presentes: await presentesDoConvite(env, acesso.convite_id) });
}

async function gestaoCriarPresente(request, env, token) {
  const acesso = await resolverGestao(env, token);
  if (!acesso) return erro(404, "Link de gestão inválido, revogado ou expirado.");
  const { valor, falha } = await lerJson(request);
  if (falha) return falha;
  const v = validarPresente(valor);
  if (v.mensagem) return erro(400, v.mensagem);
  const d = v.dados;
  const r = await env.DB.prepare(
    `INSERT INTO presentes (convite_id, nome, descricao, categoria, foto_url)
     VALUES (?, ?, ?, ?, ?)`
  ).bind(acesso.convite_id, d.nome, d.descricao || "", d.categoria || "Geral", d.fotoUrl || "").run();
  const criado = await env.DB.prepare(
    `SELECT id, nome, descricao, categoria, foto_url AS fotoUrl, criado_em AS criadoEm
       FROM presentes WHERE id = ?`
  ).bind(r.meta.last_row_id).first();
  return json({ presente: criado }, 201);
}

async function gestaoAtualizarPresente(request, env, token, id) {
  const acesso = await resolverGestao(env, token);
  if (!acesso) return erro(404, "Link de gestão inválido, revogado ou expirado.");
  const { valor, falha } = await lerJson(request);
  if (falha) return falha;
  const v = validarPresente(valor, { parcial: true });
  if (v.mensagem) return erro(400, v.mensagem);
  const item = await env.DB.prepare(
    "SELECT id FROM presentes WHERE id = ? AND convite_id = ?"
  ).bind(Number(id), acesso.convite_id).first();
  if (!item) return erro(404, "Presente não encontrado.");
  const d = v.dados;
  const sets = [];
  const params = [];
  for (const [col, chave] of [["nome", "nome"], ["descricao", "descricao"], ["categoria", "categoria"], ["foto_url", "fotoUrl"]]) {
    if (chave in d) { sets.push(col + " = ?"); params.push(d[chave]); }
  }
  if (sets.length === 0) return erro(400, "Nada para atualizar.");
  sets.push("atualizado_em = datetime('now')");
  await env.DB.prepare(`UPDATE presentes SET ${sets.join(", ")} WHERE id = ?`).bind(...params, Number(id)).run();
  const atualizado = await env.DB.prepare(
    `SELECT id, nome, descricao, categoria, foto_url AS fotoUrl, criado_em AS criadoEm
       FROM presentes WHERE id = ?`
  ).bind(Number(id)).first();
  return json({ presente: atualizado });
}

async function gestaoExcluirPresente(env, token, id) {
  const acesso = await resolverGestao(env, token);
  if (!acesso) return erro(404, "Link de gestão inválido, revogado ou expirado.");
  const r = await env.DB.prepare(
    "DELETE FROM presentes WHERE id = ? AND convite_id = ?"
  ).bind(Number(id), acesso.convite_id).run();
  if (r.meta.changes === 0) return erro(404, "Presente não encontrado.");
  return json({ ok: true });
}

async function gestaoEnviarFotoPresente(request, env, token, id) {
  const acesso = await resolverGestao(env, token);
  if (!acesso) return erro(404, "Link de gestão inválido, revogado ou expirado.");
  const item = await env.DB.prepare(
    "SELECT id FROM presentes WHERE id = ? AND convite_id = ?"
  ).bind(Number(id), acesso.convite_id).first();
  if (!item) return erro(404, "Presente não encontrado.");
  if (!env.MIDIA) return erro(500, "Armazenamento de imagens indisponível.");
  let form;
  try { form = await request.formData(); } catch { return erro(400, "Envie a foto como formulário."); }
  const arquivo = form.get("foto");
  if (!arquivo || typeof arquivo.arrayBuffer !== "function") return erro(400, "Nenhuma foto enviada.");
  const tipo = arquivo.type || "";
  if (!/^image\/(jpeg|png|webp)$/.test(tipo)) return erro(400, "A foto deve ser JPEG, PNG ou WebP.");
  if (arquivo.size > 4 * 1024 * 1024) return erro(400, "A foto deve ter no máximo 4 MB.");
  const ext = tipo === "image/png" ? "png" : tipo === "image/webp" ? "webp" : "jpg";
  const chave = `presentes/${acesso.convite_id}/${id}-${Date.now()}.${ext}`;
  await env.MIDIA.put(chave, await arquivo.arrayBuffer(), { httpMetadata: { contentType: tipo } });
  const fotoUrl = `/api/midias/${chave}`;
  await env.DB.prepare(
    "UPDATE presentes SET foto_url = ?, atualizado_em = datetime('now') WHERE id = ?"
  ).bind(fotoUrl, Number(id)).run();
  return json({ fotoUrl });
}

async function midiaPublica(env, chave) {
  if (!chave.startsWith("presentes/") || chave.includes("..")) return erro(404, "Imagem não encontrada.");
  if (!env.MIDIA) return erro(404, "Imagem não encontrada.");
  const objeto = await env.MIDIA.get(chave);
  if (!objeto) return erro(404, "Imagem não encontrada.");
  return new Response(objeto.body, {
    headers: {
      "Content-Type": (objeto.httpMetadata && objeto.httpMetadata.contentType) || "image/jpeg",
      "Cache-Control": "public, max-age=86400",
    },
  });
}

// ------------------------- admin -------------------------

async function adminListarTemplates(env) {
  const { results } = await env.DB.prepare("SELECT * FROM templates ORDER BY nome").all();
  return json({
    templates: results.map((l) => ({ ...templatePublico(l), id: l.id, status: l.status })),
  });
}

function validarCamposTemplate(entrada, { parcial }) {
  const campos = {};
  const texto = (chave, max) => {
    if (!(chave in entrada)) return true;
    const limpo = limparTexto(entrada[chave], max);
    if (limpo === null || (!parcial && limpo === "")) return false;
    campos[chave] = limpo;
    return true;
  };
  if (!texto("nome", 120) || !texto("categoria", 60)) {
    return { mensagem: "Nome e categoria são obrigatórios (texto, até 120/60 caracteres)." };
  }
  if ("precoCentavos" in entrada || "preco_centavos" in entrada) {
    const preco = entrada.precoCentavos ?? entrada.preco_centavos;
    if (!Number.isInteger(preco) || preco < 0 || preco > 100_000_000) {
      return { mensagem: "precoCentavos deve ser um inteiro >= 0." };
    }
    campos.preco_centavos = preco;
  }
  if ("status" in entrada) {
    if (entrada.status !== "ativo" && entrada.status !== "inativo") {
      return { mensagem: 'Status deve ser "ativo" ou "inativo".' };
    }
    campos.status = entrada.status;
  }
  for (const chave of ["video_url", "videoUrl", "capa"]) {
    if (chave in entrada) {
      const bruto = entrada[chave];
      if (bruto === null || bruto === "") { campos[chave === "videoUrl" ? "video_url" : chave] = null; continue; }
      const limpo = limparTexto(bruto, 500);
      if (limpo === null || !urlValida(limpo)) return { mensagem: `URL inválida: ${chave}` };
      campos[chave === "videoUrl" ? "video_url" : chave] = limpo;
    }
  }
  if ("recursos" in entrada) {
    if (!Array.isArray(entrada.recursos) || entrada.recursos.some((r) => typeof r !== "string" || r.length > 40)) {
      return { mensagem: "recursos deve ser uma lista de textos curtos." };
    }
    campos.recursos = JSON.stringify(entrada.recursos);
  }
  return { campos };
}

async function adminCriarTemplate(request, env) {
  const { valor, falha } = await lerJson(request);
  if (falha) return falha;
  const slug = typeof valor.slug === "string" ? valor.slug.trim().toLowerCase() : "";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug) || slug.length > 60) {
    return erro(400, "Slug inválido (minúsculas, números e hífens).");
  }
  const { campos, mensagem } = validarCamposTemplate(valor, { parcial: false });
  if (mensagem) return erro(400, mensagem);
  if (!campos.nome || !campos.categoria) return erro(400, "Nome e categoria são obrigatórios.");
  const existente = await env.DB.prepare("SELECT id FROM templates WHERE slug = ?").bind(slug).first();
  if (existente) return erro(409, "Já existe um template com esse slug.");
  const r = await env.DB.prepare(
    `INSERT INTO templates (slug, nome, categoria, recursos, video_url, capa, status, preco_centavos)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
  ).bind(slug, campos.nome, campos.categoria, campos.recursos ?? "[]",
         campos.video_url ?? null, campos.capa ?? null,
         campos.status ?? "ativo", campos.preco_centavos ?? 0).run();
  return json({ id: r.meta.last_row_id, slug }, 201);
}

async function adminAtualizarTemplate(request, env, slug) {
  const template = await env.DB.prepare("SELECT * FROM templates WHERE slug = ?").bind(slug).first();
  if (!template) return erro(404, "Template não encontrado.");
  const { valor, falha } = await lerJson(request);
  if (falha) return falha;
  const { campos, mensagem } = validarCamposTemplate(valor, { parcial: true });
  if (mensagem) return erro(400, mensagem);
  const chaves = Object.keys(campos);
  if (chaves.length === 0) return erro(400, "Nenhum campo válido para atualizar.");
  const set = chaves.map((c) => `${c} = ?`).join(", ");
  await env.DB.prepare(`UPDATE templates SET ${set} WHERE slug = ?`)
    .bind(...chaves.map((c) => campos[c]), slug).run();
  const atualizado = await env.DB.prepare("SELECT * FROM templates WHERE slug = ?").bind(slug).first();
  return json({ template: { ...templatePublico(atualizado), id: atualizado.id, status: atualizado.status } });
}

async function adminListarPedidos(env) {
  const { results } = await env.DB.prepare(
    `SELECT p.*, t.slug AS template_slug, t.nome AS template_nome
       FROM pedidos p JOIN templates t ON t.id = p.template_id
      ORDER BY p.criado_em DESC LIMIT 100`
  ).all();
  // Pagamento mais recente de cada pedido (ou null quando não há).
  const { results: pagamentos } = await env.DB.prepare(
    "SELECT pedido_id, estado, referencia_externa FROM pagamentos ORDER BY id DESC"
  ).all();
  const ultimoPagamento = new Map();
  for (const pg of pagamentos) {
    if (!ultimoPagamento.has(pg.pedido_id)) ultimoPagamento.set(pg.pedido_id, pg);
  }
  // Convite criado a partir do pedido (no máximo um por pedido).
  const { results: convites } = await env.DB.prepare(
    "SELECT pedido_id, id, slug_publico FROM convites WHERE pedido_id IS NOT NULL"
  ).all();
  const convitePorPedido = new Map(convites.map((c) => [c.pedido_id, c]));
  return json({
    pedidos: results.map((p) => {
      const pg = ultimoPagamento.get(p.id);
      const cv = convitePorPedido.get(p.id);
      return {
        id: p.id,
        template: p.template_slug,
        templateNome: p.template_nome,
        emailEntrega: p.email_entrega,
        nomeCliente: p.nome_cliente || "",
        telefone: p.telefone || "",
        dados: parseJsonSeguro(p.dados || "", null),
        situacao: p.situacao,
        valorCentavos: p.valor_centavos,
        criadoEm: p.criado_em,
        confirmadoEm: p.confirmado_em,
        pagamento: pg ? { estado: pg.estado, referenciaExterna: pg.referencia_externa } : null,
        convite: cv ? { id: cv.id, slugPublico: cv.slug_publico } : null,
      };
    }),
  });
}

async function adminListarConvites(env) {
  const { results } = await env.DB.prepare(
    `SELECT c.id, c.slug_publico, c.estado, c.criado_em, c.publicado_em, c.pedido_id,
            t.slug AS template_slug, t.nome AS template_nome,
            (SELECT COUNT(*) FROM convidados g WHERE g.convite_id = c.id) AS total_rsvps,
            (SELECT COUNT(*) FROM convidados g WHERE g.convite_id = c.id AND g.resposta = 'sim') AS rsvps_sim
       FROM convites c JOIN templates t ON t.id = c.template_id
      ORDER BY c.criado_em DESC LIMIT 100`
  ).all();
  return json({
    convites: results.map((c) => ({
      id: c.id,
      slugPublico: c.slug_publico,
      template: c.template_slug,
      templateNome: c.template_nome,
      estado: c.estado,
      pedidoId: c.pedido_id,
      criadoEm: c.criado_em,
      publicadoEm: c.publicado_em,
      totalRsvps: c.total_rsvps,
      rsvpsSim: c.rsvps_sim,
    })),
  });
}

async function gerarSlugPublicoUnico(env) {
  for (let i = 0; i < 5; i++) {
    const slug = aleatorioBase62(12);
    const existe = await env.DB.prepare("SELECT id FROM convites WHERE slug_publico = ?").bind(slug).first();
    if (!existe) return slug;
  }
  throw new Error("Não foi possível gerar slug único.");
}

async function criarAcessoEdicao(env, conviteId) {
  const token = novoTokenEdicao();
  const hash = await sha256Hex(token);
  await env.DB.prepare(
    "INSERT INTO acessos_edicao (convite_id, token_hash) VALUES (?, ?)"
  ).bind(conviteId, hash).run();
  return token; // retornado UMA vez; no banco fica só o hash
}

async function adminCriarConvite(request, env) {
  const { valor, falha } = await lerJson(request);
  if (falha) return falha;
  // Quando o pedido é informado, template e dados vêm dele: o pedido
  // precisa existir, estar pago e ainda não ter virado convite.
  let pedido = null;
  if (valor.pedidoId !== undefined && valor.pedidoId !== null && valor.pedidoId !== "") {
    pedido = await env.DB.prepare(
      `SELECT p.*, t.slug AS template_slug
         FROM pedidos p JOIN templates t ON t.id = p.template_id
        WHERE p.id = ?`
    ).bind(valor.pedidoId).first();
    if (!pedido) return erro(404, "Pedido não encontrado.");
    if (pedido.situacao !== "pago") return erro(409, "O pedido ainda não foi pago.");
    const jaExiste = await env.DB.prepare(
      "SELECT id FROM convites WHERE pedido_id = ?"
    ).bind(pedido.id).first();
    if (jaExiste) return erro(409, "Já existe um convite criado a partir deste pedido.");
  }
  const templateSlug = pedido ? pedido.template_slug : (typeof valor.templateSlug === "string" ? valor.templateSlug : "");
  const template = await env.DB.prepare(
    "SELECT * FROM templates WHERE slug = ? AND status = 'ativo'"
  ).bind(templateSlug).first();
    if (!template) return erro(404, "Template não encontrado ou inativo.")
  let dados = {};
  if (pedido) {
    const v = validarDadosConvite(parseJsonSeguro(pedido.dados || "", {}));
    if (v.mensagem) return erro(400, v.mensagem);
    dados = v.dados;
  } else if (valor.dados !== undefined) {
    const v = validarDadosConvite(valor.dados);
    if (v.mensagem) return erro(400, v.mensagem);
    dados = v.dados;
  } else {
    dados = validarDadosConvite({}).dados;
  }
  const slugPublico = await gerarSlugPublicoUnico(env);
  const agora = new Date().toISOString();
  const r = await env.DB.prepare(
    `INSERT INTO convites (pedido_id, template_id, slug_publico, dados_json, estado, publicado_em)
     VALUES (?, ?, ?, ?, 'publicado', ?)`
  ).bind(valor.pedidoId ?? null, template.id, slugPublico, JSON.stringify(dados), agora).run();
  const conviteId = r.meta.last_row_id;
  const token = await criarAcessoEdicao(env, conviteId);
  return json({
    id: conviteId,
    slugPublico,
    template: template.slug,
    estado: "publicado",
    dados,
    pedidoId: valor.pedidoId ?? null,
    tokenEdicao: token, // exibido uma única vez — guardar com segurança
  }, 201);
}

async function adminListarRsvps(env, conviteId) {
  const convite = await env.DB.prepare("SELECT id FROM convites WHERE id = ?").bind(conviteId).first();
  if (!convite) return erro(404, "Convite não encontrado.");
  const { results } = await env.DB.prepare(
    "SELECT id, nome, resposta, acompanhantes, restricao, mensagem, criado_em FROM convidados WHERE convite_id = ? ORDER BY criado_em, id"
  ).bind(conviteId).all();
  return json({ convidados: results });
}

async function adminRevogarToken(env, conviteId) {
  const convite = await env.DB.prepare("SELECT id FROM convites WHERE id = ?").bind(conviteId).first();
  if (!convite) return erro(404, "Convite não encontrado.");
  const agora = new Date().toISOString();
  await env.DB.prepare(
    "UPDATE acessos_edicao SET revogado_em = ? WHERE convite_id = ? AND revogado_em IS NULL"
  ).bind(agora, conviteId).run();
  const token = await criarAcessoEdicao(env, conviteId);
  return json({ ok: true, tokenEdicao: token }); // novo token, exibido uma única vez
}

// ------------------------- roteador -------------------------

export default {
  async fetch(request, env) {
    try {
      const url = new URL(request.url);
      const partes = url.pathname.split("/").filter(Boolean).map(decodeURIComponent);
      const metodo = request.method.toUpperCase();

      if (metodo === "OPTIONS") {
        return new Response(null, { status: 204, headers: corsHeaders() });
      }
      if (partes[0] !== "api") return erro(404, "Rota não encontrada.");

      // Públicas
      if (metodo === "GET" && partes.length === 2 && partes[1] === "templates") {
        return await listarTemplates(env);
      }
      if (partes[1] === "convites" && partes.length === 3 && metodo === "GET") {
        return await obterConvite(env, partes[2]);
      }
      if (partes[1] === "convites" && partes.length === 4 && partes[3] === "rsvp" && metodo === "POST") {
        return await registrarRsvp(request, env, partes[2]);
      }
      if (partes[1] === "convites" && partes.length === 4 && partes[3] === "presentes" && metodo === "GET") {
        return await presentesPublicos(env, partes[2]);
      }
      if (partes[1] === "midias" && partes.length >= 3 && metodo === "GET") {
        return await midiaPublica(env, partes.slice(2).join("/"));
      }
      if (metodo === "POST" && partes.length === 2 && partes[1] === "pedidos") {
        return await criarPedido(request, env);
      }
      if (metodo === "GET" && partes.length === 3 && partes[1] === "pedidos") {
        return await obterPedido(env, partes[2]);
      }
      if (metodo === "POST" && partes.length === 4 && partes[1] === "pedidos" && partes[3] === "cobranca") {
        return await criarCobranca(request, env, partes[2]);
      }
      if (metodo === "POST" && partes.length === 3 && partes[1] === "webhooks" && partes[2] === "asaas") {
        return await webhookAsaas(request, env);
      }

      // Gestão por token (link privado do comprador)
      if (partes[1] === "gestao" && partes.length === 3) {
        if (metodo === "GET") return await gestaoObter(env, partes[2]);
        if (metodo === "PUT") return await gestaoAtualizar(request, env, partes[2]);
      }

      // Presentes da lista — só com o link de gestão do convite
      if (partes[1] === "gestao" && partes[3] === "presentes") {
        if (partes.length === 4) {
          if (metodo === "GET") return await gestaoListarPresentes(env, partes[2]);
          if (metodo === "POST") return await gestaoCriarPresente(request, env, partes[2]);
        }
        if (partes.length === 5) {
          if (metodo === "PUT") return await gestaoAtualizarPresente(request, env, partes[2], partes[4]);
          if (metodo === "DELETE") return await gestaoExcluirPresente(env, partes[2], partes[4]);
        }
        if (partes.length === 6 && partes[5] === "foto" && metodo === "POST") {
          return await gestaoEnviarFotoPresente(request, env, partes[2], partes[4]);
        }
      }

      // Admin
      if (partes[1] === "admin") {
        const negado = exigirAdmin(request, env);
        if (negado) return negado;
        if (partes[2] === "templates" && partes.length === 3) {
          if (metodo === "GET") return await adminListarTemplates(env);
          if (metodo === "POST") return await adminCriarTemplate(request, env);
        }
        if (partes[2] === "templates" && partes.length === 4 && metodo === "PUT") {
          return await adminAtualizarTemplate(request, env, partes[3]);
        }
        if (partes[2] === "pedidos" && partes.length === 3 && metodo === "GET") {
          return await adminListarPedidos(env);
        }
        if (partes[2] === "convites" && partes.length === 3) {
          if (metodo === "GET") return await adminListarConvites(env);
          if (metodo === "POST") return await adminCriarConvite(request, env);
        }
        if (partes[2] === "convites" && partes.length === 5 && partes[4] === "rsvps" && metodo === "GET") {
          return await adminListarRsvps(env, Number(partes[3]));
        }
        if (partes[2] === "convites" && partes.length === 5 && partes[4] === "revogar-token" && metodo === "POST") {
          return await adminRevogarToken(env, Number(partes[3]));
        }
      }

      return erro(404, "Rota não encontrada.");
    } catch {
      return erro(500, "Erro interno. Tente novamente.");
    }
  },
};
