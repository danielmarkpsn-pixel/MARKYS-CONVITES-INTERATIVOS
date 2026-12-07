// Carregador de convite (Etapa 3) — regra 8 do plano:
// o template lê os dados da instância sem deploy por pedido.
//
// Sem "?i=" na URL: comportamento de demonstração — carrega o config.js
// local do template e depois o script.js, como sempre foi.
// Com "?i=<slugPublico>": busca os dados da instância na API
// (window.MARKYS_API_BASE, definido pela loja quando o Worker estiver
// em outro domínio; vazio = mesmo domínio) e carrega só o script.js.
// Se a API falhar, cai para o config.js de demonstração.
// Com "?preview=1": usa o config de prévia gravado pela tela de
// personalização (personalizar.html) em sessionStorage
// ("markys_preview_config"); sem um JSON válido, cai para o fluxo normal.
(function () {
  "use strict";

  var CHAVES = ["nome", "data", "horario", "local", "endereco", "mensagem",
    "mapa", "pix", "pixValor", "manual", "traje", "musica", "foto", "fotoFinal"];

  function carregarScript(src, aoCarregar) {
    var s = document.createElement("script");
    s.src = src;
    s.onload = aoCarregar || null;
    s.onerror = aoCarregar || null;
    document.head.appendChild(s);
  }

  function carregarDemo() {
    carregarScript("config.js", function () {
      carregarScript("script.js?v=1");
    });
  }

    // Proteção do convite em produção (modo prévia): marca d'água visível
  // sobre todo o convite e o máximo de bloqueios contra cópia indevida —
  // sem menu de contexto, sem arrastar imagens/vídeo, sem seleção/cópia
  // fora dos campos de formulário e sem os atalhos comuns de salvar,
  // imprimir, ver código-fonte e abrir ferramentas de desenvolvedor.
  // (Nenhuma trava web é absoluta; isto barra a cópia casual.)
  function protegerPrevia() {
    var estilo = document.createElement("style");
    estilo.textContent =
      "html{-webkit-touch-callout:none}" +
      "body{-webkit-user-select:none;user-select:none}" +
      "input,textarea,select{-webkit-user-select:text;user-select:text}" +
      "img,video{-webkit-user-drag:none;user-drag:none}";
    document.head.appendChild(estilo);

    var svg = "<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'>" +
      "<text x='16' y='165' transform='rotate(-30 150 150)' font-family='Arial, sans-serif' " +
      "font-size='22' font-weight='700' letter-spacing='6' fill='#ffffff' fill-opacity='0.30'>" +
      "MARKYS \u2022 PR\u00c9VIA</text></svg>";
    var marca = document.createElement("div");
    marca.setAttribute("aria-hidden", "true");
    marca.style.cssText =
      "position:fixed;inset:0;z-index:2147483000;pointer-events:none;" +
      "background-repeat:repeat;background-size:300px 300px;" +
      "background-image:url(\"data:image/svg+xml," + encodeURIComponent(svg) + "\")";
    document.body.appendChild(marca);

    function emCampo(ev) {
      var tag = (ev.target && ev.target.tagName) || "";
      return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
    }
    document.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });
    document.addEventListener("dragstart", function (ev) { ev.preventDefault(); });
    document.addEventListener("copy", function (ev) { if (!emCampo(ev)) ev.preventDefault(); });
    document.addEventListener("selectstart", function (ev) { if (!emCampo(ev)) ev.preventDefault(); });
    document.addEventListener("keydown", function (ev) {
      var k = (ev.key || "").toLowerCase();
      if ((ev.ctrlKey || ev.metaKey) && ["s", "u", "p"].indexOf(k) !== -1) ev.preventDefault();
      if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && ["i", "j", "c", "k"].indexOf(k) !== -1) ev.preventDefault();
      if (k === "f12") ev.preventDefault();
    });
  }

  // Modo resumo (botão "Testar" da loja, "?resumo=1"): mostra só cortes
  // do convite em execução — capa, trechos dos vídeos e rolagem do corpo —
  // sem opção de clicar em nada.
  function ativarResumo() {
    var estilo = document.createElement("style");
    estilo.textContent = "a,button,input,select,textarea,label{pointer-events:none!important}";
    document.head.appendChild(estilo);
    var selo = document.createElement("div");
    selo.textContent = "RESUMO DA DEMONSTRAÇÃO";
    selo.style.cssText =
      "position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2147483001;" +
      "background:rgba(10,16,28,.88);color:#f5d992;font:600 12px/1.4 Arial,sans-serif;" +
      "letter-spacing:.14em;padding:8px 14px;border-radius:999px;pointer-events:none";
    document.body.appendChild(selo);

    var automatico = false;
    document.addEventListener("click", function (ev) {
      if (!automatico) { ev.preventDefault(); ev.stopPropagation(); }
    }, true);
    document.addEventListener("contextmenu", function (ev) { ev.preventDefault(); });

    function visivel(el) { return !!el && !el.hidden && el.offsetParent !== null; }
    function clicar(seletores) {
      for (var i = 0; i < seletores.length; i++) {
        var el = document.querySelector(seletores[i]);
        if (visivel(el)) {
          automatico = true;
          el.click();
          automatico = false;
          return true;
        }
      }
      return false;
    }

    // Corte 1: a capa (ou o envelope) se abre sozinha.
    var tentativas = 0;
    var tCapa = setInterval(function () {
      tentativas++;
      if (visivel(document.querySelector("#cinema")) || visivel(document.querySelector("#invitation"))) {
        clearInterval(tCapa);
        return;
      }
      if (tentativas >= 3) clicar(["#envelope", ".capa-convite", ".envelope"]);
      if (tentativas > 14) clearInterval(tCapa);
    }, 800);

    // Cortes dos vídeos: pula para o próximo trecho a cada 5 s.
    var pulos = 0;
    var tVideos = setInterval(function () {
      var cinema = document.querySelector("#cinema");
      if (visivel(cinema) && pulos < 3) { pulos++; clicar(["#skipVideo"]); }
      else if (!visivel(cinema) && pulos > 0) { clearInterval(tVideos); }
    }, 5000);

    // Corpo do convite: rolagem automática lenta até o fim.
    var rolando = false;
    var tCorpo = setInterval(function () {
      if (!rolando && visivel(document.querySelector("#invitation"))) {
        rolando = true;
        clearInterval(tCorpo);
        var fim = setInterval(function () {
          if (window.scrollY + window.innerHeight >= document.body.scrollHeight - 4) {
            clearInterval(fim);
            selo.textContent = "RESUMO DA DEMONSTRAÇÃO • FIM";
            return;
          }
          window.scrollBy(0, 2);
        }, 30);
      }
    }, 800);
  }

  var params = new URLSearchParams(window.location.search);

  if (params.get("resumo") === "1") {
    window.CONVITE_RESUMO = true;
    ativarResumo();
  }

  // Modo prévia (tela de personalização): tem prioridade sobre os demais.
  if (params.get("preview") === "1") {
    var previa = null;
    try {
      previa = JSON.parse(window.sessionStorage.getItem("markys_preview_config") || "null");
    } catch (erro) {
      previa = null;
    }
    if (previa && typeof previa === "object") {
      var configPrevia = {};
      CHAVES.forEach(function (chave) {
        configPrevia[chave] = typeof previa[chave] === "string" ? previa[chave] : "";
      });
      window.CONVITE_CONFIG = configPrevia;
      window.CONVITE_PREVIA = true;
      protegerPrevia();
      carregarScript("script.js?v=1");
      return;
    }
    // Sem config de prévia válido: segue o fluxo normal (demo ou "?i=").
  }

  var slug = params.get("i");
  if (!slug) {
    carregarDemo();
    return;
  }

  var base = window.MARKYS_API_BASE || "";
  fetch(base + "/api/convites/" + encodeURIComponent(slug))
    .then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      return res.json();
    })
    .then(function (resposta) {
      var config = {};
      CHAVES.forEach(function (chave) { config[chave] = ""; });
      var dados = resposta && resposta.dados ? resposta.dados : {};
      CHAVES.forEach(function (chave) {
        if (typeof dados[chave] === "string") config[chave] = dados[chave];
      });
      window.CONVITE_CONFIG = config;
      window.CONVITE_SLUG = slug;
      carregarScript("script.js?v=1");
    })
    .catch(function () {
      carregarDemo();
    });
})();
