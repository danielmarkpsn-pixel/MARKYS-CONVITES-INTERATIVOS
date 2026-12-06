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
