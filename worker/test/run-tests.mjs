// Testes do Worker da Etapa 3 — sem Cloudflare, sem rede.
// Usa node:sqlite (Node 24) como backing de um shim mínimo da API D1
// (prepare/bind/run/first/all) e chama o fetch handler de src/index.js.
//
// Rodar:  node test/run-tests.mjs   (a partir da pasta worker/)

import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import assert from "node:assert/strict";

const aqui = dirname(fileURLToPath(import.meta.url));

// ---------- shim D1 sobre node:sqlite ----------
class DeclaracaoD1 {
  constructor(stmt) { this.stmt = stmt; this.params = []; }
  bind(...params) { this.params = params; return this; }
  async run() {
    const r = this.stmt.run(...this.params);
    return { success: true, meta: { last_row_id: Number(r.lastInsertRowid), changes: r.changes } };
  }
  async first() {
    const linha = this.stmt.get(...this.params);
    return linha === undefined ? null : linha;
  }
  async all() {
    return { results: this.stmt.all(...this.params) };
  }
}
class BancoD1 {
  constructor(db) { this.db = db; }
  prepare(sql) { return new DeclaracaoD1(this.db.prepare(sql)); }
}

// ---------- prepara o banco ----------
const sqlite = new DatabaseSync(":memory:");
sqlite.exec(readFileSync(join(aqui, "..", "schema.sql"), "utf8"));
sqlite.exec(readFileSync(join(aqui, "..", "seed.sql"), "utf8"));

const { default: worker } = await import("../src/index.js");
const env = { DB: new BancoD1(sqlite), ADMIN_TOKEN: "teste",
  ASAAS_API_KEY: "teste",
  ASAAS_API_BASE_URL: "https://api-sandbox.asaas.com/v3",
  ASAAS_WEBHOOK_TOKEN: "token-webhook-teste-0123456789abcdef",
  MIDIA: {
  _arquivos: new Map(),
  async put(chave, bytes, opcoes) { this._arquivos.set(chave, { bytes, contentType: (opcoes && opcoes.httpMetadata && opcoes.httpMetadata.contentType) || "" }); },
  async get(chave) {
    const a = this._arquivos.get(chave);
    if (!a) return null;
    return { body: new Blob([a.bytes]).stream(), httpMetadata: { contentType: a.contentType } };
  },
} };
const ADMIN = { Authorization: "Bearer teste", "Content-Type": "application/json" };

async function chamar(metodo, caminho, { body, headers = {} } = {}) {
  const init = { method: metodo, headers: { ...headers } };
  if (body !== undefined) {
    init.body = typeof body === "string" ? body : JSON.stringify(body);
    if (!init.headers["Content-Type"]) init.headers["Content-Type"] = "application/json";
  }
  const res = await worker.fetch(new Request("http://teste.local" + caminho, init), env);
  let dados = null;
  try { dados = await res.json(); } catch { /* sem corpo JSON */ }
  return { status: res.status, dados };
}

async function chamarForm(metodo, caminho, arquivo) {
  const form = new FormData();
  if (arquivo) form.append("foto", arquivo);
  const res = await worker.fetch(new Request("http://teste.local" + caminho, { method: metodo, body: form }), env);
  let dados = null;
  try { dados = await res.json(); } catch { /* sem corpo JSON */ }
  return { status: res.status, dados };
}

// ---------- mini-runner ----------
let passaram = 0;
const falhas = [];
async function teste(nome, fn) {
  try { await fn(); passaram++; console.log(`  ok  ${nome}`); }
  catch (e) { falhas.push(nome); console.log(`FALHOU ${nome}\n       ${e.message}`); }
}

let conviteCriado = null;
let tokenAtual = null;

await teste("GET /api/templates lista os 15 templates ativos", async () => {
  const r = await chamar("GET", "/api/templates");
  assert.equal(r.status, 200);
  assert.equal(r.dados.templates.length, 15);
  const slugs = r.dados.templates.map((t) => t.slug).sort();
  assert.deepEqual(slugs, ["amor-eterno", "anos-20-dourado", "black-and-gold",
    "boneca-fashion", "catedral-eterna", "circo-magico", "floresta-encantada",
    "jardim-dos-sonhos", "kpop-star", "mundo-blox", "mundo-gamer",
    "noite-encantada", "princesa-real", "rose-chic", "unicornio-magico"]);
  assert.equal(r.dados.templates[0].id, undefined); // sem dados internos
});

await teste("admin sem token recebe 401", async () => {
  const r = await chamar("GET", "/api/admin/templates");
  assert.equal(r.status, 401);
  const r2 = await chamar("GET", "/api/admin/templates", { headers: { Authorization: "Bearer errado" } });
  assert.equal(r2.status, 401);
});

await teste("admin com token lista templates (com status)", async () => {
  const r = await chamar("GET", "/api/admin/templates", { headers: ADMIN });
  assert.equal(r.status, 200);
  assert.equal(r.dados.templates.length, 15);
  assert.equal(r.dados.templates[0].status, "ativo");
});

await teste("admin define preço do template (PUT)", async () => {
  const r = await chamar("PUT", "/api/admin/templates/princesa-real", {
    headers: ADMIN, body: { precoCentavos: 4990 },
  });
  assert.equal(r.status, 200);
  assert.equal(r.dados.template.precoCentavos, 4990);
});

await teste("pedido é criado com o valor atual do template", async () => {
  const r = await chamar("POST", "/api/pedidos", {
    body: { templateSlug: "princesa-real", email: "cliente@exemplo.com" },
  });
  assert.equal(r.status, 201);
  assert.equal(r.dados.situacao, "aguardando_pagamento");
  assert.equal(r.dados.valorCentavos, 4990);
  assert.ok(r.dados.id && r.dados.id.length >= 30); // id aleatório (UUID)
});

await teste("pedido rejeita e-mail inválido e template inexistente", async () => {
  const r1 = await chamar("POST", "/api/pedidos", { body: { templateSlug: "princesa-real", email: "nao-e-email" } });
  assert.equal(r1.status, 400);
  const r2 = await chamar("POST", "/api/pedidos", { body: { templateSlug: "nao-existe", email: "a@b.com" } });
  assert.equal(r2.status, 404);
});

await teste("pedido sem Content-Type JSON é recusado (415)", async () => {
  const r = await chamar("POST", "/api/pedidos", {
    body: "templateSlug=x", headers: { "Content-Type": "text/plain" },
  });
  assert.equal(r.status, 415);
});

await teste("admin cria convite publicado e recebe o token uma vez", async () => {
  const r = await chamar("POST", "/api/admin/convites", {
    headers: ADMIN,
    body: {
      templateSlug: "princesa-real",
      dados: { nome: "Maria Clara", data: "2028-03-10", horario: "19:00", local: "Salão Teste" },
    },
  });
  assert.equal(r.status, 201);
  assert.ok(r.dados.slugPublico.length >= 10);
  assert.ok(r.dados.tokenEdicao && r.dados.tokenEdicao.length >= 40);
  assert.equal(r.dados.dados.nome, "Maria Clara");
  assert.equal(r.dados.dados.mensagem, ""); // chaves ausentes viram ""
  conviteCriado = r.dados;
});

await teste("token de edição NÃO fica gravado em claro no banco", async () => {
  const linha = sqlite.prepare("SELECT token_hash FROM acessos_edicao WHERE convite_id = ?")
    .get(conviteCriado.id);
  assert.ok(linha.token_hash);
  assert.notEqual(linha.token_hash, conviteCriado.tokenEdicao);
  assert.match(linha.token_hash, /^[0-9a-f]{64}$/); // SHA-256 hex
});

await teste("GET público do convite pelo slug", async () => {
  const r = await chamar("GET", `/api/convites/${conviteCriado.slugPublico}`);
  assert.equal(r.status, 200);
  assert.equal(r.dados.template, "princesa-real");
  assert.equal(r.dados.dados.nome, "Maria Clara");
  const r404 = await chamar("GET", "/api/convites/slug-que-nao-existe");
  assert.equal(r404.status, 404);
});

await teste("RSVP grava convidado; resposta inválida é rejeitada", async () => {
  const ok = await chamar("POST", `/api/convites/${conviteCriado.slugPublico}/rsvp`, {
    body: { nome: "Convidado Um", resposta: "sim" },
  });
  assert.equal(ok.status, 201);
  const ruim = await chamar("POST", `/api/convites/${conviteCriado.slugPublico}/rsvp`, {
    body: { nome: "Convidado Dois", resposta: "talvez" },
  });
  assert.equal(ruim.status, 400);
});

await teste("gestão com token lê convite e RSVPs", async () => {
  const r = await chamar("GET", `/api/gestao/${conviteCriado.tokenEdicao}`);
  assert.equal(r.status, 200);
  assert.equal(r.dados.convite.dados.nome, "Maria Clara");
  assert.equal(r.dados.convidados.length, 1);
  assert.equal(r.dados.convidados[0].nome, "Convidado Um");
  assert.equal(r.dados.convidados[0].resposta, "sim");
});

await teste("gestão atualiza dados e o público enxerga a mudança", async () => {
  const r = await chamar("PUT", `/api/gestao/${conviteCriado.tokenEdicao}`, {
    body: { mensagem: "Mensagem nova da festa." },
  });
  assert.equal(r.status, 200);
  assert.equal(r.dados.dados.mensagem, "Mensagem nova da festa.");
  const pub = await chamar("GET", `/api/convites/${conviteCriado.slugPublico}`);
  assert.equal(pub.dados.dados.mensagem, "Mensagem nova da festa.");
});

await teste("validação rejeita chave proibida e URL inválida", async () => {
  const r1 = await chamar("PUT", `/api/gestao/${conviteCriado.tokenEdicao}`, {
    body: { htmlCustomizado: "<script>alert(1)</script>" },
  });
  assert.equal(r1.status, 400);
  const r2 = await chamar("PUT", `/api/gestao/${conviteCriado.tokenEdicao}`, {
    body: { mapa: "javascript:alert(1)" },
  });
  assert.equal(r2.status, 400);
  const r3 = await chamar("PUT", `/api/gestao/${conviteCriado.tokenEdicao}`, {
    body: { foto: "https://exemplo.com/foto.jpg" }, // https é aceito
  });
  assert.equal(r3.status, 200);
});

await teste("admin lista RSVPs do convite", async () => {
  const r = await chamar("GET", `/api/admin/convites/${conviteCriado.id}/rsvps`, { headers: ADMIN });
  assert.equal(r.status, 200);
  assert.equal(r.dados.convidados.length, 1);
});

await teste("token revogado para de funcionar e o novo funciona", async () => {
  const r = await chamar("POST", `/api/admin/convites/${conviteCriado.id}/revogar-token`, { headers: ADMIN });
  assert.equal(r.status, 200);
  assert.ok(r.dados.tokenEdicao);
  assert.notEqual(r.dados.tokenEdicao, conviteCriado.tokenEdicao);
  const antigo = await chamar("GET", `/api/gestao/${conviteCriado.tokenEdicao}`);
  assert.equal(antigo.status, 404);
  const novo = await chamar("GET", `/api/gestao/${r.dados.tokenEdicao}`);
  assert.equal(novo.status, 200);
  tokenAtual = r.dados.tokenEdicao;
});

await teste("admin lista pedidos e convites", async () => {
  const p = await chamar("GET", "/api/admin/pedidos", { headers: ADMIN });
  assert.equal(p.status, 200);
  assert.equal(p.dados.pedidos.length, 1);
  assert.equal(p.dados.pedidos[0].valorCentavos, 4990);
  const c = await chamar("GET", "/api/admin/convites", { headers: ADMIN });
  assert.equal(c.status, 200);
  assert.equal(c.dados.convites.length, 1);
  assert.equal(c.dados.convites[0].totalRsvps, 1);
});

await teste("pedido salva nome, telefone e dados do convite (foto/música fora)", async () => {
  const r = await chamar("POST", "/api/pedidos", {
    body: { templateSlug: "princesa-real", email: "cliente2@exemplo.com",
      nome: "Ana Souza", telefone: "92999998888",
      dados: { nome: "Sofia", data: "2027-08-14", horario: "19:00", local: "Salão Real",
        foto: "data:image/webp;base64,AAAA", musica: "blob:http://x/123" } },
  });
  assert.equal(r.status, 201);
  const p = await chamar("GET", "/api/admin/pedidos", { headers: ADMIN });
  const pedido = p.dados.pedidos.find((x) => x.emailEntrega === "cliente2@exemplo.com");
  assert.equal(pedido.nomeCliente, "Ana Souza");
  assert.equal(pedido.telefone, "92999998888");
  assert.equal(pedido.dados.nome, "Sofia");
  assert.equal(pedido.dados.data, "2027-08-14");
  assert.equal(pedido.dados.local, "Salão Real");
  assert.equal(pedido.dados.foto, undefined);
  assert.equal(pedido.dados.musica, undefined);
});

await teste("pedido rejeita dados com campo não permitido", async () => {
  const r = await chamar("POST", "/api/pedidos", {
    body: { templateSlug: "princesa-real", email: "cliente3@exemplo.com",
      dados: { nome: "Sofia", campoSecreto: "x" } },
  });
  assert.equal(r.status, 400);
});

await teste("RSVP com campos ricos grava acompanhantes, restrição e mensagem", async () => {
  const r = await chamar("POST", `/api/convites/${conviteCriado.slugPublico}/rsvp`, {
    body: { nome: "Convidada Rica", resposta: "sim", acompanhantes: 2, restricao: "vegetariana, sem glúten", mensagem: "Mal posso esperar!" },
  });
  assert.equal(r.status, 201);
  const lista = await chamar("GET", `/api/admin/convites/${conviteCriado.id}/rsvps`, { headers: ADMIN });
  assert.equal(lista.status, 200);
  const rica = lista.dados.convidados.find((c) => c.nome === "Convidada Rica");
  assert.ok(rica);
  assert.equal(rica.acompanhantes, 2);
  assert.equal(rica.restricao, "vegetariana, sem glúten");
  assert.equal(rica.mensagem, "Mal posso esperar!");
  const gestao = await chamar("GET", `/api/gestao/${tokenAtual || conviteCriado.tokenEdicao}`);
  const ricaGestao = gestao.dados.convidados.find((c) => c.nome === "Convidada Rica");
  assert.ok(ricaGestao);
  assert.equal(ricaGestao.acompanhantes, 2);
  assert.equal(ricaGestao.restricao, "vegetariana, sem glúten");
  assert.equal(ricaGestao.mensagem, "Mal posso esperar!");
});

await teste("RSVP retrocompatível: só nome+resposta grava com padrões", async () => {
  const r = await chamar("POST", `/api/convites/${conviteCriado.slugPublico}/rsvp`, {
    body: { nome: "Convidado Antigo", resposta: "nao" },
  });
  assert.equal(r.status, 201);
  const lista = await chamar("GET", `/api/admin/convites/${conviteCriado.id}/rsvps`, { headers: ADMIN });
  const antigo = lista.dados.convidados.find((c) => c.nome === "Convidado Antigo");
  assert.ok(antigo);
  assert.equal(antigo.acompanhantes, 0);
  assert.equal(antigo.restricao, "");
  assert.equal(antigo.mensagem, "");
});

await teste("RSVP rejeita acompanhantes e textos inválidos", async () => {
  const slug = conviteCriado.slugPublico;
  const r1 = await chamar("POST", `/api/convites/${slug}/rsvp`, { body: { nome: "X", resposta: "sim", acompanhantes: 11 } });
  assert.equal(r1.status, 400);
  const r2 = await chamar("POST", `/api/convites/${slug}/rsvp`, { body: { nome: "X", resposta: "sim", acompanhantes: "abc" } });
  assert.equal(r2.status, 400);
  const r3 = await chamar("POST", `/api/convites/${slug}/rsvp`, { body: { nome: "X", resposta: "sim", restricao: "a".repeat(201) } });
  assert.equal(r3.status, 400);
  const r4 = await chamar("POST", `/api/convites/${slug}/rsvp`, { body: { nome: "X", resposta: "sim", mensagem: "a".repeat(501) } });
  assert.equal(r4.status, 400);
});

await teste("presentes: fluxo de gestão (criar, listar, editar, foto, excluir)", async () => {
  const token = tokenAtual || conviteCriado.tokenEdicao;
  const base = `/api/gestao/${token}/presentes`;
  const listaVazia = await chamar("GET", base);
  assert.equal(listaVazia.status, 200);
  assert.deepEqual(listaVazia.dados.presentes, []);

  const criado = await chamar("POST", base, { body: {
    nome: "Jogo de panelas", descricao: "5 peças antiaderentes", categoria: "Casa e cozinha",
  } });
  assert.equal(criado.status, 201);
  const id = criado.dados.presente.id;
  assert.equal(criado.dados.presente.nome, "Jogo de panelas");

  const ruim = await chamar("POST", base, { body: { descricao: "sem nome" } });
  assert.equal(ruim.status, 400);

  const foto = await chamarForm("POST", `${base}/${id}/foto`, new File(["fake-jpeg"], "foto.jpg", { type: "image/jpeg" }));
  assert.equal(foto.status, 200);
  assert.ok(foto.dados.fotoUrl.startsWith("/api/midias/presentes/"));

  const midia = await chamar("GET", foto.dados.fotoUrl);
  assert.equal(midia.status, 200);

  const editado = await chamar("PUT", `${base}/${id}`, { body: { nome: "Jogo de panelas premium" } });
  assert.equal(editado.status, 200);
  assert.equal(editado.dados.presente.nome, "Jogo de panelas premium");

  const lista = await chamar("GET", base);
  assert.equal(lista.dados.presentes.length, 1);
  assert.equal(lista.dados.presentes[0].fotoUrl, foto.dados.fotoUrl);

  const publica = await chamar("GET", `/api/convites/${conviteCriado.slugPublico}/presentes`);
  assert.equal(publica.status, 200);
  assert.equal(publica.dados.presentes.length, 1);
  assert.equal(publica.dados.presentes[0].categoria, "Casa e cozinha");

  const excluido = await chamar("DELETE", `${base}/${id}`);
  assert.equal(excluido.status, 200);
  const lista2 = await chamar("GET", base);
  assert.deepEqual(lista2.dados.presentes, []);

  const tokenRuim = await chamar("GET", "/api/gestao/token-invalido-1234567890/presentes");
  assert.equal(tokenRuim.status, 404);
});


// ---------- Asaas (Etapa 4): stub do fetch + testes ----------
// O Worker chama o fetch global em tempo de execução; o stub responde
// conforme a URL e registra as chamadas para afirmar o que foi (ou não)
// chamado. Nenhuma chamada real ao Asaas é feita.
// Desvio do brief: o POST /v3/payments devolve um id distinto por
// chamada ("pay_teste_1", "pay_teste_2", ...) em vez de sempre o mesmo
// "pay_teste" — sem isso, dois pedidos teriam a mesma referencia_externa
// e o teste do webhook não saberia qual pedido foi confirmado.
const chamadasAsaas = [];
let contadorPagamentosAsaas = 0;
let forcarErroPagamentoAsaas = false;
const EMAIL_CLIENTE_EXISTENTE = "cliente-existente@exemplo.com";

globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url);
  const metodo = (init.method || "GET").toUpperCase();
  const caminho = u.pathname + u.search;
  let corpo;
  try { corpo = init.body ? JSON.parse(init.body) : undefined; } catch { corpo = undefined; }
  chamadasAsaas.push({ metodo, caminho, corpo });
  const responder = (status, dados) => new Response(JSON.stringify(dados), {
    status, headers: { "Content-Type": "application/json" },
  });
  if (u.pathname === "/v3/customers" && metodo === "GET") {
    if (u.searchParams.get("email") === EMAIL_CLIENTE_EXISTENTE) {
      return responder(200, { data: [{ id: "cus_existente" }] });
    }
    return responder(200, { data: [] });
  }
  if (u.pathname === "/v3/customers" && metodo === "POST") {
    return responder(200, { id: "cus_novo" });
  }
  if (u.pathname === "/v3/payments" && metodo === "POST") {
    if (forcarErroPagamentoAsaas) {
      forcarErroPagamentoAsaas = false;
      return responder(401, { errors: [{ code: "invalid_api_key", description: "chave inválida" }] });
    }
    contadorPagamentosAsaas++;
    return responder(201, { id: "pay_teste_" + contadorPagamentosAsaas });
  }
  if (/^\/v3\/payments\/[^/]+\/pixQrCode$/.test(u.pathname) && metodo === "GET") {
    return responder(200, {
      encodedImage: "iVBOR...",
      payload: "00020126...",
      expirationDate: "2026-12-10T00:00:00Z",
    });
  }
  return responder(404, { errors: [{ code: "not_found" }] });
};

function contarChamadasAsaas(metodo, caminhoExato) {
  return chamadasAsaas.filter((c) => c.metodo === metodo && c.caminho === caminhoExato).length;
}

async function criarPedidoTeste(email) {
  const r = await chamar("POST", "/api/pedidos", {
    body: { templateSlug: "princesa-real", email, nome: "Cliente Teste", telefone: "92999991111" },
  });
  assert.equal(r.status, 201, "criar pedido para " + email);
  assert.equal(r.dados.valorCentavos, 4990);
  return r.dados.id;
}

function pagamentoNoBanco(pedidoId) {
  return sqlite.prepare("SELECT * FROM pagamentos WHERE pedido_id = ? ORDER BY id DESC LIMIT 1").get(pedidoId);
}

const WEBHOOK_TOKEN = "token-webhook-teste-0123456789abcdef";
let pedidoNovo = null;       // cliente novo (teste a)
let pedidoExistente = null;  // cliente existente (teste b)

await teste("asaas: cobrança com cliente novo cria customer, payment e grava pagamentos", async () => {
  pedidoNovo = await criarPedidoTeste("cliente-novo@exemplo.com");
  const antesCustomers = contarChamadasAsaas("POST", "/v3/customers");
  const antesPayments = contarChamadasAsaas("POST", "/v3/payments");
  const r = await chamar("POST", `/api/pedidos/${pedidoNovo}/cobranca`, { body: { cpf: "12345678909" } });
  assert.equal(r.status, 200);
  assert.equal(r.dados.paymentId, "pay_teste_1");
  assert.ok(r.dados.qrCodeImagem.startsWith("data:image/png;base64,iVBOR"));
  assert.equal(r.dados.qrCodePayload, "00020126...");
  assert.equal(r.dados.expiracao, "2026-12-10T00:00:00Z");
  assert.equal(r.dados.valorCentavos, 4990);
  assert.equal(contarChamadasAsaas("POST", "/v3/customers"), antesCustomers + 1);
  assert.equal(contarChamadasAsaas("POST", "/v3/payments"), antesPayments + 1);
  const chamadaPayment = chamadasAsaas.find((c) => c.metodo === "POST" && c.caminho === "/v3/payments");
  assert.equal(chamadaPayment.corpo.customer, "cus_novo");
  assert.equal(chamadaPayment.corpo.billingType, "PIX");
  assert.equal(chamadaPayment.corpo.value, 49.9);
  assert.equal(chamadaPayment.corpo.externalReference, pedidoNovo);
  const pg = pagamentoNoBanco(pedidoNovo);
  assert.ok(pg);
  assert.equal(pg.provedor, "asaas");
  assert.equal(pg.referencia_externa, "pay_teste_1");
  assert.equal(pg.estado, "pendente");
});

await teste("asaas: cobrança com cliente existente não cria customer e dispensa CPF", async () => {
  pedidoExistente = await criarPedidoTeste(EMAIL_CLIENTE_EXISTENTE);
  const antesCustomers = contarChamadasAsaas("POST", "/v3/customers");
  const antesPayments = contarChamadasAsaas("POST", "/v3/payments");
  const r = await chamar("POST", `/api/pedidos/${pedidoExistente}/cobranca`, { body: {} });
  assert.equal(r.status, 200);
  assert.equal(r.dados.paymentId, "pay_teste_2");
  assert.equal(contarChamadasAsaas("POST", "/v3/customers"), antesCustomers);
  assert.equal(contarChamadasAsaas("POST", "/v3/payments"), antesPayments + 1);
  const chamadaPayment = chamadasAsaas.filter((c) => c.metodo === "POST" && c.caminho === "/v3/payments").at(-1);
  assert.equal(chamadaPayment.corpo.customer, "cus_existente");
});

await teste("asaas: segunda cobrança do mesmo pedido reutiliza o payment (sem novo POST /v3/payments)", async () => {
  const antesCustomers = contarChamadasAsaas("POST", "/v3/customers");
  const antesPayments = contarChamadasAsaas("POST", "/v3/payments");
  const antesQr = contarChamadasAsaas("GET", "/v3/payments/pay_teste_1/pixQrCode");
  const r = await chamar("POST", `/api/pedidos/${pedidoNovo}/cobranca`, { body: {} });
  assert.equal(r.status, 200);
  assert.equal(r.dados.paymentId, "pay_teste_1");
  assert.equal(r.dados.qrCodePayload, "00020126...");
  assert.equal(contarChamadasAsaas("POST", "/v3/customers"), antesCustomers);
  assert.equal(contarChamadasAsaas("POST", "/v3/payments"), antesPayments);
  assert.equal(contarChamadasAsaas("GET", "/v3/payments/pay_teste_1/pixQrCode"), antesQr + 1);
});

await teste("asaas: webhook PAYMENT_RECEIVED com token certo confirma o pedido", async () => {
  const r = await chamar("POST", "/api/webhooks/asaas", {
    headers: { "asaas-access-token": WEBHOOK_TOKEN },
    body: { event: "PAYMENT_RECEIVED", payment: { id: "pay_teste_1" } },
  });
  assert.equal(r.status, 200);
  assert.equal(r.dados.ok, true);
  const pedido = await chamar("GET", `/api/pedidos/${pedidoNovo}`);
  assert.equal(pedido.status, 200);
  assert.equal(pedido.dados.situacao, "pago");
  assert.equal(pagamentoNoBanco(pedidoNovo).estado, "confirmado");
  const admin = await chamar("GET", "/api/admin/pedidos", { headers: ADMIN });
  const linha = admin.dados.pedidos.find((p) => p.id === pedidoNovo);
  assert.deepEqual(linha.pagamento, { estado: "confirmado", referenciaExterna: "pay_teste_1" });
});

await teste("asaas: webhook com token errado recebe 401 e nada muda", async () => {
  const r = await chamar("POST", "/api/webhooks/asaas", {
    headers: { "asaas-access-token": "token-errado" },
    body: { event: "PAYMENT_RECEIVED", payment: { id: "pay_teste_2" } },
  });
  assert.equal(r.status, 401);
  const pedido = await chamar("GET", `/api/pedidos/${pedidoExistente}`);
  assert.equal(pedido.dados.situacao, "aguardando_pagamento");
  assert.equal(pagamentoNoBanco(pedidoExistente).estado, "pendente");
});

await teste("asaas: evento repetido é idempotente (PAYMENT_RECEIVED e PAYMENT_CONFIRMED)", async () => {
  const antes = pagamentoNoBanco(pedidoNovo);
  const r1 = await chamar("POST", "/api/webhooks/asaas", {
    headers: { "asaas-access-token": WEBHOOK_TOKEN },
    body: { event: "PAYMENT_RECEIVED", payment: { id: "pay_teste_1" } },
  });
  assert.equal(r1.status, 200);
  const r2 = await chamar("POST", "/api/webhooks/asaas", {
    headers: { "asaas-access-token": WEBHOOK_TOKEN },
    body: { event: "PAYMENT_CONFIRMED", payment: { id: "pay_teste_1" } },
  });
  assert.equal(r2.status, 200);
  const pedido = await chamar("GET", `/api/pedidos/${pedidoNovo}`);
  assert.equal(pedido.dados.situacao, "pago");
  const depois = pagamentoNoBanco(pedidoNovo);
  assert.equal(depois.estado, "confirmado");
  assert.equal(depois.evento_recebido_em, antes.evento_recebido_em);
});

await teste("asaas: PAYMENT_CONFIRMED sozinho não confirma o pedido", async () => {
  const r = await chamar("POST", "/api/webhooks/asaas", {
    headers: { "asaas-access-token": WEBHOOK_TOKEN },
    body: { event: "PAYMENT_CONFIRMED", payment: { id: "pay_teste_2" } },
  });
  assert.equal(r.status, 200);
  assert.equal(r.dados.ok, true);
  const pedido = await chamar("GET", `/api/pedidos/${pedidoExistente}`);
  assert.equal(pedido.dados.situacao, "aguardando_pagamento");
  assert.equal(pagamentoNoBanco(pedidoExistente).estado, "pendente");
});

await teste("asaas: cobrança de pedido inexistente retorna 404", async () => {
  const r = await chamar("POST", "/api/pedidos/pedido-que-nao-existe/cobranca", { body: { cpf: "12345678909" } });
  assert.equal(r.status, 404);
});

await teste("asaas: cobrança de pedido já pago retorna 409", async () => {
  const antesPayments = contarChamadasAsaas("POST", "/v3/payments");
  const r = await chamar("POST", `/api/pedidos/${pedidoNovo}/cobranca`, { body: { cpf: "12345678909" } });
  assert.equal(r.status, 409);
  assert.equal(contarChamadasAsaas("POST", "/v3/payments"), antesPayments);
});

await teste("asaas: GET /api/pedidos/:id devolve só situacao e valorCentavos", async () => {
  const r = await chamar("GET", `/api/pedidos/${pedidoExistente}`);
  assert.equal(r.status, 200);
  assert.deepEqual(Object.keys(r.dados).sort(), ["situacao", "valorCentavos"]);
  assert.equal(r.dados.situacao, "aguardando_pagamento");
  assert.equal(r.dados.valorCentavos, 4990);
  const r404 = await chamar("GET", "/api/pedidos/pedido-que-nao-existe");
  assert.equal(r404.status, 404);
});

await teste("asaas: cobrança sem CPF quando o cliente não existe retorna 400", async () => {
  const pedidoId = await criarPedidoTeste("sem-cpf@exemplo.com");
  const antesPayments = contarChamadasAsaas("POST", "/v3/payments");
  const r = await chamar("POST", `/api/pedidos/${pedidoId}/cobranca`, { body: {} });
  assert.equal(r.status, 400);
  assert.match(r.dados.erro, /CPF/);
  assert.equal(contarChamadasAsaas("POST", "/v3/payments"), antesPayments);
  assert.equal(pagamentoNoBanco(pedidoId), undefined);
  const r2 = await chamar("POST", `/api/pedidos/${pedidoId}/cobranca`, { body: { cpf: "123" } });
  assert.equal(r2.status, 400);
  assert.match(r2.dados.erro, /CPF/);
});

await teste("asaas: erro da Asaas (401 em POST /v3/payments) vira 502 genérico sem gravar pagamento", async () => {
  const pedidoId = await criarPedidoTeste("erro-asaas@exemplo.com");
  forcarErroPagamentoAsaas = true;
  const r = await chamar("POST", `/api/pedidos/${pedidoId}/cobranca`, { body: { cpf: "12345678909" } });
  assert.equal(r.status, 502);
  assert.equal(r.dados.erro, "Não foi possível gerar a cobrança Pix. Tente novamente.");
  assert.equal(pagamentoNoBanco(pedidoId), undefined);
});

// ---------- Liberar convite a partir do pedido pago ----------
// O pedido pago vira convite com template+dados salvos, sem redigitar.
// Um pedido só vira convite uma vez; pedido não pago não vira convite.
let pedidoLiberacao = null;
let conviteLiberacao = null;

await teste("liberar: criar convite de pedido não pago é rejeitado com 409", async () => {
  const r = await chamar("POST", "/api/admin/convites", {
    headers: ADMIN, body: { pedidoId: pedidoExistente },
  });
  assert.equal(r.status, 409);
  assert.match(r.dados.erro, /pago/);
  const linha = sqlite.prepare("SELECT id FROM convites WHERE pedido_id = ?").get(pedidoExistente);
  assert.equal(linha, undefined);
});

await teste("liberar: criar convite de pedido inexistente retorna 404", async () => {
  const r = await chamar("POST", "/api/admin/convites", {
    headers: ADMIN, body: { pedidoId: "pedido-que-nao-existe" },
  });
  assert.equal(r.status, 404);
});

await teste("liberar: criar convite de pedido pago reutiliza template e dados do pedido", async () => {
  const criado = await chamar("POST", "/api/pedidos", {
    body: { templateSlug: "princesa-real", email: "liberacao@exemplo.com",
      nome: "Cliente Liberação", telefone: "92999992222",
      dados: { nome: "Sofia", data: "2027-08-14", horario: "19:00", local: "Salão Real" } },
  });
  assert.equal(criado.status, 201);
  pedidoLiberacao = criado.dados.id;
  // Paga o pedido pelo fluxo real (cobrança + webhook) para ele ficar "pago".
  const cobranca = await chamar("POST", `/api/pedidos/${pedidoLiberacao}/cobranca`, { body: { cpf: "12345678909" } });
  assert.equal(cobranca.status, 200);
  const webhook = await chamar("POST", "/api/webhooks/asaas", {
    headers: { "asaas-access-token": WEBHOOK_TOKEN },
    body: { event: "PAYMENT_RECEIVED", payment: { id: cobranca.dados.paymentId } },
  });
  assert.equal(webhook.status, 200);
  const pago = await chamar("GET", `/api/pedidos/${pedidoLiberacao}`);
  assert.equal(pago.dados.situacao, "pago");
  // Cria o convite só com o pedidoId: template e dados vêm do pedido.
  const r = await chamar("POST", "/api/admin/convites", {
    headers: ADMIN, body: { pedidoId: pedidoLiberacao },
  });
  assert.equal(r.status, 201);
  assert.equal(r.dados.template, "princesa-real");
  assert.equal(r.dados.estado, "publicado");
  assert.equal(r.dados.pedidoId, pedidoLiberacao);
  assert.equal(r.dados.dados.nome, "Sofia");
  assert.equal(r.dados.dados.data, "2027-08-14");
  assert.equal(r.dados.dados.local, "Salão Real");
  assert.ok(r.dados.slugPublico.length >= 10);
  assert.ok(r.dados.tokenEdicao && r.dados.tokenEdicao.length >= 40);
  conviteLiberacao = r.dados;
  // O link público do convite criado já abre.
  const pub = await chamar("GET", `/api/convites/${conviteLiberacao.slugPublico}`);
  assert.equal(pub.status, 200);
  assert.equal(pub.dados.dados.nome, "Sofia");
});

await teste("liberar: segundo convite do mesmo pedido é rejeitado com 409", async () => {
  const r = await chamar("POST", "/api/admin/convites", {
    headers: ADMIN, body: { pedidoId: pedidoLiberacao },
  });
  assert.equal(r.status, 409);
  assert.match(r.dados.erro, /Já existe um convite/);
  const linhas = sqlite.prepare("SELECT id FROM convites WHERE pedido_id = ?").all(pedidoLiberacao);
  assert.equal(linhas.length, 1);
});

await teste("liberar: listagem de pedidos mostra o convite vinculado", async () => {
  const r = await chamar("GET", "/api/admin/pedidos", { headers: ADMIN });
  assert.equal(r.status, 200);
  const pago = r.dados.pedidos.find((p) => p.id === pedidoLiberacao);
  assert.deepEqual(pago.convite, { id: conviteLiberacao.id, slugPublico: conviteLiberacao.slugPublico });
  const naoPago = r.dados.pedidos.find((p) => p.id === pedidoExistente);
  assert.equal(naoPago.convite, null);
});

await teste("rota desconhecida retorna 404 JSON", async () => {
  const r = await chamar("GET", "/api/inexistente");
  assert.equal(r.status, 404);
  assert.ok(r.dados.erro);
});

console.log(`\n${passaram} testes passaram, ${falhas.length} falharam.`);
if (falhas.length) { console.log("Falhas:", falhas.join("; ")); process.exit(1); }
