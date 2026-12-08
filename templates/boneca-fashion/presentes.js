// Lista de presentes: com "?i=<slug>" mostra os itens reais do convite
// (foto, descrição e categoria, definidos pelo cliente após o pagamento);
// sem slug, mostra a lista demonstrativa do modelo.
(function () {
  var API = "https://markys-convites-api.danielmarkpsn.workers.dev";
  var slug = new URLSearchParams(location.search).get("i") || "";
  var linksVolta = document.querySelectorAll(".gift-return");
  linksVolta.forEach(function (a) {
    a.href = "index.html?retorno=presentes" + (slug ? "&i=" + encodeURIComponent(slug) : "");
  });
  function fotoUrlCompleta(url) {
    if (!url) return "";
    return /^https?:\/\//i.test(url) ? url : API + url;
  }
  function renderizarInstancia(itens, nome) {
    document.getElementById("status").textContent = "Lista de presentes de " + nome + ".";
    var raiz = document.getElementById("catalog");
    raiz.replaceChildren();
    var porCategoria = {};
    var ordem = [];
    itens.forEach(function (item) {
      var cat = item.categoria || "Geral";
      if (!porCategoria[cat]) { porCategoria[cat] = []; ordem.push(cat); }
      porCategoria[cat].push(item);
    });
    ordem.forEach(function (cat) {
      var section = document.createElement("section");
      var h = document.createElement("h2");
      h.textContent = cat;
      section.append(h);
      var grid = document.createElement("div");
      grid.className = "gift-grid";
      porCategoria[cat].forEach(function (item) {
        var art = document.createElement("article");
        if (item.fotoUrl) {
          var img = document.createElement("img");
          img.src = fotoUrlCompleta(item.fotoUrl);
          img.alt = item.nome;
          art.append(img);
        }
        var h3 = document.createElement("h3");
        h3.textContent = item.nome;
        art.append(h3);
        if (item.descricao) {
          var p = document.createElement("p");
          p.textContent = item.descricao;
          p.style.cssText = "font-size:.9rem;margin:0 0 8px;opacity:.9";
          art.append(p);
        }
        grid.append(art);
      });
      section.append(grid);
      raiz.append(section);
    });
  }
  if (slug) {
    fetch(API + "/api/convites/" + encodeURIComponent(slug) + "/presentes")
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .then(function (dados) {
        var itens = dados.presentes || [];
        if (!itens.length) return; // lista vazia: mantém a demonstrativa
        return fetch(API + "/api/convites/" + encodeURIComponent(slug))
          .then(function (r) { return r.ok ? r.json() : null; })
          .catch(function () { return null; })
          .then(function (convite) {
            renderizarInstancia(itens, (convite && convite.dados && convite.dados.nome) || "o convite");
          });
      })
      .catch(function () { /* sem API: mantém a lista demonstrativa */ });
  }
})();

// Lista de presentes de exemplo, igual à da referência: categorias com
// itens nomeados e foto de cada produto. Os itens reais do cliente
// (com foto, descrição e categoria) são definidos após o pagamento,
// pelo link de gestão.
const catalogo = [
  {
    "titulo": "Bonecas e moda",
    "nota": null,
    "itens": [
      "Boneca fashion com vestidos intercambiáveis",
      "Guarda-roupa de boneca com cabides",
      "Vestido de festa rosa para a aniversariante",
      "Sapatinho de festa com brilho"
    ]
  },
  {
    "titulo": "Acessórios de princesa",
    "nota": null,
    "itens": [
      "Coroa dourada de princesa",
      "Bolsa infantil rosa com brilho",
      "Kit de tiaras e laços",
      "Colar e pulseiras de mentirinha"
    ]
  },
  {
    "titulo": "Brinquedos e brincadeiras",
    "nota": null,
    "itens": [
      "Casa de bonecas",
      "Kit de maquiagem infantil",
      "Cozinha de brinquedo rosa",
      "Kit de desenho e pintura"
    ]
  },
  {
    "titulo": "Experiências",
    "nota": null,
    "itens": [
      "Sessão de fotos de festa",
      "Dia de princesa no salão infantil",
      "Ingresso para parque de diversões",
      "Vale-presente de loja de brinquedos"
    ]
  }
];
document.getElementById("status").textContent = "Exemplo de lista. Os presentes serão definidos pelo comprador.";
const raiz = document.getElementById("catalog");
for (const cat of catalogo) {
  const section = document.createElement("section");
  const h = document.createElement("h2");
  h.textContent = cat.titulo;
  section.append(h);
  if (cat.nota) {
    const nota = document.createElement("p");
    nota.textContent = cat.nota;
    nota.style.cssText = "font-weight:600;margin:4px 0 10px";
    section.append(nota);
  }
  const grid = document.createElement("div");
  grid.className = "gift-grid";
  for (const item of cat.itens) {
    const card = document.createElement("article");
    const nome = typeof item === "string" ? item : item.nome;
    const foto = typeof item === "object" && item.foto ? item.foto : "";
    if (foto) {
      const img = document.createElement("img");
      img.src = foto;
      img.alt = nome;
      img.loading = "lazy";
      card.append(img);
    }
    const title = document.createElement("h3");
    title.textContent = nome;
    card.append(title);
    grid.append(card);
  }
  section.append(grid);
  raiz.append(section);
}
