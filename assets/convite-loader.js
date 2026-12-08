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
    "mapa", "pix", "pixValor", "manual", "traje", "musica", "foto", "fotoFinal",
    "idade", "iniciais"];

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


  // Foto de encerramento: se a prévia ou a instância não trouxer uma,
  // usa a foto padrão do modelo (a do config.js de demonstração).
  function completarFotoFinal(config, seguir) {
    if (config.fotoFinal) { seguir(); return; }
    carregarScript("config.js", function () {
      var demo = window.CONVITE_CONFIG || {};
      if (typeof demo.fotoFinal === "string" && demo.fotoFinal) {
        config.fotoFinal = demo.fotoFinal;
      }
      window.CONVITE_CONFIG = config;
      seguir();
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

  var params = new URLSearchParams(window.location.search);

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
      completarFotoFinal(configPrevia, function () {
        carregarScript("script.js?v=1");
      });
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
      completarFotoFinal(config, function () {
        carregarScript("script.js?v=1");
      });
    })
    .catch(function () {
      carregarDemo();
    });
})();
