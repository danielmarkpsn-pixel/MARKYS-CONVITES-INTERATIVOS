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
const env = { DB: new BancoD1(sqlite), ADMIN_TOKEN: "teste", MIDIA: {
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

await teste("rota desconhecida retorna 404 JSON", async () => {
  const r = await chamar("GET", "/api/inexistente");
  assert.equal(r.status, 404);
  assert.ok(r.dados.erro);
});

console.log(`\n${passaram} testes passaram, ${falhas.length} falharam.`);
if (falhas.length) { console.log("Falhas:", falhas.join("; ")); process.exit(1); }
