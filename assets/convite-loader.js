// Carregador de convite (Etapa 3) — regra 8 do plano:
// o template lê os dados da instância sem deploy por pedido.
//
// Sem "?i=" na URL: comportamento de demonstração — carrega o config.js
// local do template e depois o script.js, como sempre foi.
// Com "?i=<slugPublico>": busca os dados da instância na API
// (window.MARKYS_API_BASE, definido pela loja quando o Worker estiver
// em outro domínio; vazio = mesmo domínio) e carrega só o script.js.
// Se a API falhar, cai para o config.js de demonstração.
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

  var slug = new URLSearchParams(window.location.search).get("i");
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
