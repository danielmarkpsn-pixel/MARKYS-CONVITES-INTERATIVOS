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

// Rótulos amigáveis de status/situação/estado (valor cru -> texto + cor).
// Valor desconhecido é exibido como veio da API.
const ROTULOS_STATUS = {
  aguardando_pagamento: ["Aguardando pagamento", "ambar"],
  pago: ["Pago", "verde"],
  pendente: ["Pendente", "ambar"],
  confirmado: ["Confirmado", "verde"],
  ativo: ["Ativo", "verde"],
  inativo: ["Inativo", "vermelho"],
  publicado: ["Publicado", "verde"],
  rascunho: ["Rascunho", "cinza"],
};
function rotuloStatus(valor) {
  const conhecido = ROTULOS_STATUS[valor];
  return conhecido ? conhecido[0] : String(valor ?? "—");
}
function criarBadgeStatus(valor) {
  const badge = document.createElement("span");
  const conhecido = ROTULOS_STATUS[valor];
  badge.className = "badge" + (conhecido ? " badge--" + conhecido[1] : "");
  badge.textContent = rotuloStatus(valor);
  return badge;
}
function textoConfirmacoes(n) {
  return n + (n === 1 ? " confirmação" : " confirmações");
}
function textoAcompanhantes(n) {
  return n + (n === 1 ? " acompanhante" : " acompanhantes");
}

// ---------------- templates ----------------

// Linhas de template carregadas, com os valores iniciais, para o botão
// "Salvar alterações" enviar só o que mudou desde o carregamento.
let templatesCarregados = [];

function valoresTemplate(linha) {
  return {
    nome: linha.inpNome.value,
    categoria: linha.inpCat.value,
    precoCentavos: Number(linha.inpPreco.value),
    status: linha.selStatus.value,
  };
}
function templateAlterado(linha) {
  const atual = valoresTemplate(linha);
  return Object.keys(linha.inicial).some((chave) => atual[chave] !== linha.inicial[chave]);
}
function atualizarBotaoSalvarTemplates() {
  const botao = $("#salvar-templates");
  const alterados = templatesCarregados.filter(templateAlterado).length;
  botao.disabled = alterados === 0;
  botao.textContent = alterados === 0
    ? "Salvar alterações"
    : "Salvar alterações (" + alterados + ")";
}
async function salvarTemplate(linha) {
  await api("/api/admin/templates/" + encodeURIComponent(linha.slug), {
    method: "PUT",
    body: valoresTemplate(linha),
  });
}

async function carregarTemplates() {
  const { templates } = await api("/api/admin/templates");
  const corpo = $("#tabela-templates tbody");
  corpo.replaceChildren();
  templatesCarregados = [];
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
    tdPreco.className = "celula-preco";
    const inpPreco = document.createElement("input");
    inpPreco.type = "number"; inpPreco.min = "0"; inpPreco.step = "1";
    inpPreco.value = t.precoCentavos;
    const precoFormatado = document.createElement("span");
    precoFormatado.className = "preco-formatado";
    precoFormatado.textContent = formatarValor(t.precoCentavos);
    inpPreco.addEventListener("input", () => {
      precoFormatado.textContent = formatarValor(Number(inpPreco.value) || 0);
    });
    tdPreco.append(inpPreco, precoFormatado);

    const tdStatus = document.createElement("td");
    const selStatus = document.createElement("select");
    for (const s of ["ativo", "inativo"]) {
      const opt = document.createElement("option");
      opt.value = s; opt.textContent = rotuloStatus(s); opt.selected = t.status === s;
      selStatus.append(opt);
    }
    tdStatus.append(selStatus);

    const linha = {
      slug: t.slug, inpNome, inpCat, inpPreco, selStatus,
      inicial: {
        nome: t.nome, categoria: t.categoria,
        precoCentavos: t.precoCentavos, status: t.status,
      },
    };
    templatesCarregados.push(linha);
    for (const campo of [inpNome, inpCat, inpPreco, selStatus]) {
      campo.addEventListener("input", atualizarBotaoSalvarTemplates);
      campo.addEventListener("change", atualizarBotaoSalvarTemplates);
    }

    const tdAcao = document.createElement("td");
    tdAcao.className = "nowrap";
    const btn = document.createElement("button");
    btn.type = "button"; btn.textContent = "Salvar";
    btn.addEventListener("click", async () => {
      mostrarErro(""); mostrarAviso("");
      try {
        await salvarTemplate(linha);
        mostrarAviso("Template " + inpNome.value + " atualizado.");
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
  atualizarBotaoSalvarTemplates();
}

$("#salvar-templates").addEventListener("click", async () => {
  mostrarErro(""); mostrarAviso("");
  const alterados = templatesCarregados.filter(templateAlterado);
  if (alterados.length === 0) {
    mostrarAviso("Nenhuma alteração para salvar.");
    return;
  }
  let salvos = 0;
  try {
    for (const linha of alterados) {
      await salvarTemplate(linha);
      salvos += 1;
    }
    mostrarAviso(salvos === 1
      ? "1 template atualizado."
      : salvos + " templates atualizados.");
    await carregarTemplates();
  } catch (e) {
    mostrarErro(e.message + (salvos > 0
      ? " (" + salvos + " de " + alterados.length + " já salvos)"
      : ""));
    if (salvos > 0) await carregarTemplates().catch(() => {});
  }
});

// ---------------- pedidos ----------------

async function carregarPedidos() {
  const { pedidos } = await api("/api/admin/pedidos");
  const corpo = $("#tabela-pedidos tbody");
  corpo.replaceChildren();
  $("#pedidos-vazio").hidden = pedidos.length > 0;
  for (const p of pedidos) {
    const tr = document.createElement("tr");
    const celulas = [
      [formatarData(p.criadoEm), "nowrap"],
      [p.templateNome, ""],
      [p.nomeCliente || "—", ""],
      [p.telefone || "—", "nowrap"],
      [p.emailEntrega, ""],
    ];
    for (const [valor, classe] of celulas) {
      const td = document.createElement("td");
      td.className = classe;
      td.textContent = valor;
      tr.append(td);
    }
    const tdSituacao = document.createElement("td");
    tdSituacao.append(criarBadgeStatus(p.situacao));
    tr.append(tdSituacao);
    const tdValor = document.createElement("td");
    tdValor.className = "nowrap";
    tdValor.textContent = formatarValor(p.valorCentavos);
    tr.append(tdValor);
    // Convite: link quando o pedido já virou convite, botão "Criar convite"
    // quando está pago e ainda não virou, nada nos demais casos.
    const tdConvite = document.createElement("td");
    tdConvite.className = "nowrap";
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
    // expansível em todo pedido, mesmo sem dados salvos. O ID interno do
    // pagamento não é exibido.
    const temPagamento = p.pagamento && typeof p.pagamento === "object";
    const linhas = linhasDadosPedido(p.dados || {});
    const trDetalhes = document.createElement("tr");
    const tdDetalhes = document.createElement("td");
    tdDetalhes.colSpan = 8;
    const detalhes = document.createElement("details");
    detalhes.className = "detalhes-pedido";
    const resumo = document.createElement("summary");
    resumo.textContent = "Ver dados do convite";
    detalhes.append(resumo);
    if (!temPagamento && linhas.length === 0) {
      const vazio = document.createElement("p");
      vazio.className = "nota";
      vazio.textContent = "Sem dados salvos neste pedido.";
      detalhes.append(vazio);
    } else {
      const lista = document.createElement("dl");
      const pares = [];
      if (temPagamento) {
        pares.push(["Pagamento Asaas", rotuloStatus(p.pagamento.estado || "—")]);
      }
      pares.push(...linhas);
      for (const [rotulo, valor] of pares) {
        const item = document.createElement("div");
        const dt = document.createElement("dt");
        dt.textContent = rotulo;
        const dd = document.createElement("dd");
        dd.textContent = valor;
        item.append(dt, dd);
        lista.append(item);
      }
      detalhes.append(lista);
    }
    tdDetalhes.append(detalhes);
    trDetalhes.append(tdDetalhes);
    corpo.append(trDetalhes);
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
    tdData.className = "nowrap";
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
    tdRsvp.className = "nowrap";
    tdRsvp.textContent = c.rsvpsSim + " sim · " + c.totalRsvps + " total";

    const tdEstado = document.createElement("td");
    tdEstado.append(criarBadgeStatus(c.estado));

    const tdAcao = document.createElement("td");
    tdAcao.className = "acoes-convite";
    const btnConvidados = document.createElement("button");
    btnConvidados.type = "button"; btnConvidados.className = "secundario";
    btnConvidados.textContent = "Ver convidados";
    btnConvidados.addEventListener("click", () => mostrarConvidados(c));
    const btn = document.createElement("button");
    btn.type = "button"; btn.className = "perigo-suave";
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
    $("#lista-convidados-resumo").textContent = textoConfirmacoes(convidados.length) + " · " + sim + " sim · " + (convidados.length - sim) + " não · " + textoAcompanhantes(acompanhantes) + " no total";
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
  $("#nav-painel").hidden = false;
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
