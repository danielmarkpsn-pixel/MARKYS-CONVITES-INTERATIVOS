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
    "titulo": "Perfumes",
    "nota": null,
    "itens": [
      { "nome": "Carolina Herrera Good Girl Travel", "foto": "../../assets/presentes/Carolina Herrera Good Girl Travel.webp" },
      { "nome": "Good Girl Carolina Herrera Eau de Parfum Feminino", "foto": "../../assets/presentes/Good Girl Carolina Herrera Eau de Parfum Feminino.webp" },
      { "nome": "Boticollection Crazy Feelings Desodorante Colônia 100ml", "foto": "../../assets/presentes/Perfume Crazy Feelings Vermelho-1.png" },
      { "nome": "Coffee Woman Seduction Floriental Frutal Desodorante Colônia 100ml", "foto": "../../assets/presentes/Perfume Coffee Woman Seduction em Rosa-2.png" },
      { "nome": "Egeo Dolce Desodorante Colônia", "foto": "../../assets/presentes/Frasco Egeo Dolce Rosa Vibrante-3.png" },
      { "nome": "Floratta Red Desodorante Colônia 75ml", "foto": "../../assets/presentes/Perfume Floratta Red com Flores em Relevo-4.png" },
      { "nome": "Floratta Red Passion", "foto": "../../assets/presentes/Perfume Floratta Red Passion em Frasco Esculpido-5.png" },
      { "nome": "Glamour Secrets Black Intense Desodorante Colônia 75ml", "foto": "../../assets/presentes/Frasco Glamour Secrets Black Intense-6.png" },
      { "nome": "Linda Desodorante Colônia 100ml", "foto": "../../assets/presentes/linda_100ml_hd.webp" },
      { "nome": "L’eau de Lily Blanche Desodorante Colônia 75ml", "foto": "../../assets/presentes/lily_blanche_75ml_hd.webp" },
    ]
  },
  {
    "titulo": "Tênis esportivos e sandálias",
    "nota": "Calçado da aniversariante: nº 37",
    "itens": [
      { "nome": "Melissa Cozy Slide M-Lover", "foto": "../../assets/presentes/Melissa Cozy Slide M-Lover.jpg" },
      { "nome": "Melissa Ring Sandal", "foto": "../../assets/presentes/Melissa Ring Sandal.webp" },
      { "nome": "Melissa Walk Sandal", "foto": "../../assets/presentes/Melissa Walk Sandal.webp" },
      { "nome": "Tênis Feminino Progress Lite Fila", "foto": "../../assets/presentes/Tênis Feminino Progress Lite Fila.webp" },
      { "nome": "Tênis Mizuno Feminino Glow 3", "foto": "../../assets/presentes/Tênis Mizuno Feminino Glow 3.webp" },
      { "nome": "Tênis de volei PowerGrip", "foto": "../../assets/presentes/Tênis de volei PowerGrip.webp" },
    ]
  },
  {
    "titulo": "Bolsas e mochilas",
    "nota": null,
    "itens": [
      { "nome": "Bolsa 46520 Wj Bolsas Transversal Preto", "foto": "../../assets/presentes/Bolsa 46520 Wj Bolsas Transversal Preto.webp" },
      { "nome": "Bolsa Classe Feminina Bag Lana 3681", "foto": "../../assets/presentes/Bolsa Classe Feminina Bag Lana 3681 CANVAS NOCIOLA UNICO.webp" },
      { "nome": "Bolsa pequena Transversal de Lado Modera corrente", "foto": "../../assets/presentes/Bolsa pequena Transversal de Lado Modera corrente.webp" },
      { "nome": "Mochila Escolar Feminina Juvenil para Faculdade Grande", "foto": "../../assets/presentes/Mochila Escolar Feminina Juvenil para Faculdade Grande 5 Cores.webp" },
      { "nome": "Mochila Feminina Chenson Cg85022", "foto": "../../assets/presentes/Mochila Feminina Chenson Cg85022.jpg" },
      { "nome": "Mochila Feminina", "foto": "../../assets/presentes/Mochila Feminina.jpg" },
    ]
  },
  {
    "titulo": "Acessórios e relógios",
    "nota": null,
    "itens": [
      { "nome": "Combo de Colar Pulseira e Anel em Prata 925 com zircônias cravejadas", "foto": "../../assets/presentes/Combo de Colar Pulseira e Anel em Prata 925 com zircônias cravejadas.webp" },
      { "nome": "Conjunto Ponto De Luz Coração + Pulseira Elos Corações + Anel Solitário - Prata 925", "foto": "../../assets/presentes/Conjunto Ponto De Luz Coração + Pulseira Elos Corações + Anel Solitário - Prata 925 (19).webp" },
      { "nome": "Relógio Casio Vintage Feminino", "foto": "../../assets/presentes/Relógio Casio Vintage Feminino.webp" },
      { "nome": "Relógio digital feminino esportivo 5ATM à prova d'água", "foto": "../../assets/presentes/Relógio digital feminino esportivo 5ATM à prova d'água para mulhere.jpg" },
    ]
  },
  {
    "titulo": "Garrafas térmicas e fones JBL",
    "nota": null,
    "itens": [
      { "nome": "Fone de Ouvido Bluetooth JBL Tune 530BT", "foto": "../../assets/presentes/Fone de Ouvido Bluetooth JBL Tune 530BT.webp" },
      { "nome": "Garrafa Térmica Easy Pacco", "foto": "../../assets/presentes/Garrafa Térmica Easy Pacco.webp" },
    ]
  },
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
