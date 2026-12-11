// Painel administrativo MARKYS (Etapa 3).
// Sem build e sem login de servidor: a URL da API e o ADMIN_TOKEN ficam
// em sessionStorage (somem ao fechar a aba) e o token vai no header
// Authorization: Bearer em todas as chamadas /api/admin/*.
"use strict";

const CHAVE_BASE = "markys_api_base";
const CHAVE_TOKEN = "markys_admin_token";

const $ = (seletor) => document.querySelector(seletor);
const erroEl = $("#erro");
const avisoEl = $("#aviso");

function mostrarErro(mensagem) {
  erroEl.textContent = mensagem;
  erroEl.hidden = !mensagem;
}
function mostrarAviso(mensagem) {
  avisoEl.textContent = mensagem;
  avisoEl.hidden = !mensagem;
}

function apiBase() {
  return (sessionStorage.getItem(CHAVE_BASE) || "").replace(/\/+$/, "");
}

async function api(caminho, opcoes = {}) {
  const headers = { ...(opcoes.headers || {}) };
  const token = sessionStorage.getItem(CHAVE_TOKEN);
  if (token) headers.Authorization = "Bearer " + token;
  let corpo = opcoes.body;
  if (corpo !== undefined && typeof corpo !== "string") {
    corpo = JSON.stringify(corpo);
    headers["Content-Type"] = "application/json";
  }
  let resposta;
  try {
    resposta = await fetch(apiBase() + caminho, { method: opcoes.method || "GET", headers, body: corpo });
  } catch {
    throw new Error("Não foi possível conectar à API. Confira a URL informada.");
  }
  let dados = null;
  try { dados = await resposta.json(); } catch { /* resposta sem JSON */ }
  if (resposta.status === 401) {
    throw new Error("Token inválido ou ausente (401). Verifique o ADMIN_TOKEN.");
  }
  if (!resposta.ok) {
    throw new Error((dados && dados.erro) || ("Erro " + resposta.status + " da API."));
  }
  if (dados === null) {
    throw new Error("A API não respondeu como esperado. Confira a URL da API: ela deve ser só https://markys-convites-api.danielmarkpsn.workers.dev, sem nada depois de .dev.");
  }
  return dados;
}

function formatarValor(centavos) {
  return (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function formatarData(iso) {
  if (!iso) return "—";
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleString("pt-BR");
}
function linkPublico(convite) {
  // admin/ -> ../templates/<template>/index.html?i=<slugPublico>
  return new URL("../templates/" + convite.template + "/index.html?i=" + convite.slugPublico,
    window.location.href).href;
}

// ---------------- templates ----------------

async function carregarTemplates() {
  const { templates } = await api("/api/admin/templates");
  const corpo = $("#tabela-templates tbody");
  corpo.replaceChildren();
  const select = $("#novo-template");
  select.replaceChildren();
  for (const t of templates) {
    const tr = document.createElement("tr");

    const tdNome = document.createElement("td");
    const inpNome = document.createElement("input");
    inpNome.value = t.nome; inpNome.maxLength = 120;
    tdNome.append(inpNome);

    const tdCat = document.createElement("td");
    const inpCat = document.createElement("input");
    inpCat.value = t.categoria; inpCat.maxLength = 60;
    tdCat.append(inpCat);

    const tdPreco = document.createElement("td");
    const inpPreco = document.createElement("input");
    inpPreco.type = "number"; inpPreco.min = "0"; inpPreco.step = "1";
    inpPreco.value = t.precoCentavos;
    tdPreco.append(inpPreco, document.createTextNode(" (" + formatarValor(t.precoCentavos) + ")"));

    const tdStatus = document.createElement("td");
    const selStatus = document.createElement("select");
    for (const s of ["ativo", "inativo"]) {
      const opt = document.createElement("option");
      opt.value = s; opt.textContent = s; opt.selected = t.status === s;
      selStatus.append(opt);
    }
    tdStatus.append(selStatus);

    const tdAcao = document.createElement("td");
    const btn = document.createElement("button");
    btn.type = "button"; btn.textContent = "Salvar";
    btn.addEventListener("click", async () => {
      mostrarErro(""); mostrarAviso("");
      try {
        await api("/api/admin/templates/" + encodeURIComponent(t.slug), {
          method: "PUT",
          body: {
            nome: inpNome.value,
            categoria: inpCat.value,
            precoCentavos: Number(inpPreco.value),
            status: selStatus.value,
          },
        });
        mostrarAviso("Template " + t.nome + " atualizado.");
        await carregarTemplates();
      } catch (e) { mostrarErro(e.message); }
    });
    tdAcao.append(btn);

    tr.append(tdNome, tdCat, tdPreco, tdStatus, tdAcao);
    corpo.append(tr);

    if (t.status === "ativo") {
      const opt = document.createElement("option");
      opt.value = t.slug; opt.textContent = t.nome;
      select.append(opt);
    }
  }
}

// ---------------- pedidos ----------------

async function carregarPedidos() {
  const { pedidos } = await api("/api/admin/pedidos");
  const corpo = $("#tabela-pedidos tbody");
  corpo.replaceChildren();
  $("#pedidos-vazio").hidden = pedidos.length > 0;
  for (const p of pedidos) {
    const tr = document.createElement("tr");
    for (const valor of [formatarData(p.criadoEm), p.templateNome, p.nomeCliente || "—",
      p.telefone || "—", p.emailEntrega, p.situacao, formatarValor(p.valorCentavos)]) {
      const td = document.createElement("td");
      td.textContent = valor;
      tr.append(td);
    }
    // Convite: link quando o pedido já virou convite, botão "Criar convite"
    // quando está pago e ainda não virou, nada nos demais casos.
    const tdConvite = document.createElement("td");
    if (p.convite) {
      const a = document.createElement("a");
      a.href = linkPublico({ template: p.template, slugPublico: p.convite.slugPublico });
      a.target = "_blank"; a.rel = "noopener";
      a.textContent = "Ver convite";
      tdConvite.append(a);
    } else if (p.situacao === "pago") {
      const btn = document.createElement("button");
      btn.type = "button"; btn.textContent = "Criar convite";
      btn.addEventListener("click", () => criarConviteDoPedido(p, btn));
      tdConvite.append(btn);
    } else {
      tdConvite.textContent = "—";
    }
    tr.append(tdConvite);
    corpo.append(tr);
    // Dados do convite salvos no pedido (só texto) + pagamento Asaas:
    // expansível por pedido.
    const temDados = p.dados && typeof p.dados === "object" && Object.keys(p.dados).length > 0;
    const temPagamento = p.pagamento && typeof p.pagamento === "object";
    if (temDados || temPagamento) {
      const trDetalhes = document.createElement("tr");
      const tdDetalhes = document.createElement("td");
      tdDetalhes.colSpan = 8;
      const detalhes = document.createElement("details");
      const resumo = document.createElement("summary");
      resumo.textContent = "Ver dados do convite";
      detalhes.append(resumo);
      const lista = document.createElement("dl");
      if (temPagamento) {
        const dt = document.createElement("dt");
        dt.textContent = "Pagamento Asaas";
        const dd = document.createElement("dd");
        dd.textContent = (p.pagamento.estado || "—") +
          (p.pagamento.referenciaExterna ? " · " + p.pagamento.referenciaExterna : "");
        lista.append(dt, dd);
      }
      for (const [rotulo, valor] of linhasDadosPedido(p.dados || {})) {
        const dt = document.createElement("dt");
        dt.textContent = rotulo;
        const dd = document.createElement("dd");
        dd.textContent = valor;
        lista.append(dt, dd);
      }
      detalhes.append(lista);
      tdDetalhes.append(detalhes);
      trDetalhes.append(tdDetalhes);
      corpo.append(trDetalhes);
    }
  }
}

// Cria o convite a partir de um pedido pago, reutilizando o template e
// os dados salvos no pedido. O Worker valida que o pedido está pago e
// que ainda não virou convite; os links aparecem na caixa de destaque
// para o dan copiar e enviar ao cliente.
async function criarConviteDoPedido(pedido, botao) {
  mostrarErro(""); mostrarAviso("");
  botao.disabled = true;
  try {
    const r = await api("/api/admin/convites", {
      method: "POST",
      body: { pedidoId: pedido.id },
    });
    exibirLinksCriados(r, r.tokenEdicao);
    mostrarAviso("Convite criado a partir do pedido e publicado. Copie os links acima e envie ao cliente.");
    await carregarPedidos();
    await carregarConvites();
  } catch (e) {
    mostrarErro(e.message);
    botao.disabled = false;
  }
}

const ROTULOS_DADOS_PEDIDO = [
  ["nome", "Nome"], ["idade", "Idade"], ["iniciais", "Iniciais do casal"],
  ["data", "Data"], ["horario", "Horário"], ["local", "Local"],
  ["endereco", "Endereço"], ["mensagem", "Mensagem"], ["mapa", "Mapa"],
  ["traje", "Trajes"], ["manual", "Manual"], ["pix", "Chave Pix"],
  ["pixValor", "Valor sugerido"],
];
function formatarDataCurta(iso) {
  const partes = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || "");
  return partes ? partes[3] + "/" + partes[2] + "/" + partes[1] : iso;
}
function linhasDadosPedido(dados) {
  const linhas = [];
  for (const [chave, rotulo] of ROTULOS_DADOS_PEDIDO) {
    const valor = dados[chave];
    if (typeof valor !== "string" || valor === "") continue;
    linhas.push([rotulo, chave === "data" ? formatarDataCurta(valor) : valor]);
  }
  return linhas;
}

// ---------------- convites ----------------

async function carregarConvites() {
  const { convites } = await api("/api/admin/convites");
  const corpo = $("#tabela-convites tbody");
  corpo.replaceChildren();
  $("#convites-vazio").hidden = convites.length > 0;
  for (const c of convites) {
    const tr = document.createElement("tr");

    const tdData = document.createElement("td");
    tdData.textContent = formatarData(c.criadoEm);

    const tdTpl = document.createElement("td");
    tdTpl.textContent = c.templateNome;

    const tdLink = document.createElement("td");
    const a = document.createElement("a");
    a.href = linkPublico(c);
    a.target = "_blank"; a.rel = "noopener";
    a.textContent = c.slugPublico;
    tdLink.append(a);

    const tdRsvp = document.createElement("td");
    tdRsvp.textContent = c.rsvpsSim + " sim · " + c.totalRsvps + " total";

    const tdEstado = document.createElement("td");
    tdEstado.textContent = c.estado;

    const tdAcao = document.createElement("td");
    const btnConvidados = document.createElement("button");
    btnConvidados.type = "button"; btnConvidados.className = "secundario";
    btnConvidados.textContent = "Ver convidados";
    btnConvidados.addEventListener("click", () => mostrarConvidados(c));
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "secundario";
    btn.textContent = "Revogar e gerar novo token";
    btn.addEventListener("click", async () => {
      mostrarErro(""); mostrarAviso("");
      try {
        const r = await api("/api/admin/convites/" + c.id + "/revogar-token", { method: "POST", body: {} });
        exibirLinksCriados(c, r.tokenEdicao);
        mostrarAviso("Token anterior revogado. Guarde o novo link de gestão exibido acima.");
      } catch (e) { mostrarErro(e.message); }
    });
    tdAcao.append(btnConvidados, btn);

    tr.append(tdData, tdTpl, tdLink, tdRsvp, tdEstado, tdAcao);
    corpo.append(tr);
  }
}

// Lista de confirmações de presença de um convite (nome, resposta,
// acompanhantes, restrição e mensagem), buscada na rota de admin
// GET /api/admin/convites/:id/rsvps e exibida na caixa abaixo da tabela.
async function mostrarConvidados(convite) {
  mostrarErro(""); mostrarAviso("");
  try {
    const { convidados } = await api("/api/admin/convites/" + convite.id + "/rsvps");
    const sim = convidados.filter((g) => g.resposta === "sim").length;
    const acompanhantes = convidados.reduce((s, g) => s + (Number(g.acompanhantes) || 0), 0);
    $("#lista-convidados-titulo").textContent = "Convidados — " + convite.templateNome + " (" + convite.slugPublico + ")";
    $("#lista-convidados-resumo").textContent = convidados.length + " confirmações · " + sim + " sim · " + (convidados.length - sim) + " não · " + acompanhantes + " acompanhantes no total";
    const corpo = $("#tabela-convidados tbody");
    corpo.replaceChildren();
    for (const g of convidados) {
      const tr = document.createElement("tr");
      const tdNome = document.createElement("td");
      tdNome.textContent = g.nome;
      const tdResposta = document.createElement("td");
      tdResposta.textContent = g.resposta === "sim" ? "Sim" : "Não";
      const tdAcomp = document.createElement("td");
      tdAcomp.textContent = String(g.acompanhantes ?? 0);
      const tdRestricao = document.createElement("td");
      tdRestricao.textContent = g.restricao || "—";
      const tdMensagem = document.createElement("td");
      tdMensagem.textContent = g.mensagem || "—";
      const tdData = document.createElement("td");
      tdData.textContent = formatarData(g.criado_em);
      tr.append(tdNome, tdResposta, tdAcomp, tdRestricao, tdMensagem, tdData);
      corpo.append(tr);
    }
    $("#tabela-convidados").hidden = convidados.length === 0;
    $("#convidados-vazio").hidden = convidados.length > 0;
    const caixa = $("#lista-convidados");
    caixa.hidden = false;
    caixa.scrollIntoView({ behavior: "smooth", block: "center" });
  } catch (e) { mostrarErro(e.message); }
}

$("#fechar-convidados").addEventListener("click", () => {
  $("#lista-convidados").hidden = true;
});

function exibirLinksCriados(convite, tokenEdicao) {
  const caixa = $("#convite-criado");
  const publico = linkPublico(convite);
  const a = $("#link-publico");
  a.href = publico;
  a.textContent = publico;
  $("#link-gestao").textContent = window.location.origin + "/gestao.html?t=" + tokenEdicao;
  caixa.hidden = false;
  caixa.scrollIntoView({ behavior: "smooth", block: "center" });
}

$("#form-convite").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  mostrarErro(""); mostrarAviso("");
  const dados = {};
  const nome = $("#novo-nome").value.trim();
  const data = $("#novo-data").value;
  if (nome) dados.nome = nome;
  if (data) dados.data = data;
  try {
    const r = await api("/api/admin/convites", {
      method: "POST",
      body: { templateSlug: $("#novo-template").value, dados },
    });
    exibirLinksCriados(r, r.tokenEdicao);
    mostrarAviso("Convite criado e publicado.");
    await carregarConvites();
  } catch (e) { mostrarErro(e.message); }
});

// ---------------- acesso ----------------

async function entrar(base, token) {
  sessionStorage.setItem(CHAVE_BASE, base.replace(/\/+$/, ""));
  sessionStorage.setItem(CHAVE_TOKEN, token);
  await api("/api/admin/templates"); // valida o token (401 se inválido)
  $("#acesso").hidden = true;
  $("#painel").hidden = false;
  $("#sair").hidden = false;
  await carregarTemplates();
  await carregarPedidos();
  await carregarConvites();
}

$("#form-acesso").addEventListener("submit", async (evento) => {
  evento.preventDefault();
  mostrarErro("");
  try {
    await entrar($("#api-base").value.trim(), $("#admin-token").value);
  } catch (e) {
    sessionStorage.removeItem(CHAVE_TOKEN);
    mostrarErro(e.message);
  }
});

$("#sair").addEventListener("click", () => {
  sessionStorage.removeItem(CHAVE_BASE);
  sessionStorage.removeItem(CHAVE_TOKEN);
  window.location.reload();
});

// Se já houver credenciais nesta aba, tenta entrar direto.
if (sessionStorage.getItem(CHAVE_BASE) && sessionStorage.getItem(CHAVE_TOKEN)) {
  $("#api-base").value = sessionStorage.getItem(CHAVE_BASE);
  entrar(sessionStorage.getItem(CHAVE_BASE), sessionStorage.getItem(CHAVE_TOKEN))
    .catch((e) => { mostrarErro(e.message); });
}
