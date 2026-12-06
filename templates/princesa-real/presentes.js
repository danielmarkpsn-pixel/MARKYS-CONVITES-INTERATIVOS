// Lista de presentes demonstrativa, no formato da referência: categorias com itens nomeados.
// O comprador define os itens reais (com fotos) ao personalizar o convite.
const catalogo = [
  {
    "titulo": "Perfumes e beleza",
    "nota": null,
    "itens": [
      "Perfume floral 75 ml",
      "Perfume doce 100 ml",
      "Kit de maquiagem",
      "Hidratante corporal perfumado"
    ]
  },
  {
    "titulo": "Calçados",
    "nota": "Calçado da aniversariante: nº 37 (exemplo)",
    "itens": [
      "Tênis esportivo",
      "Sandália de festa",
      "Sapatilha confortável",
      "Chinelo slide"
    ]
  },
  {
    "titulo": "Bolsas e mochilas",
    "nota": null,
    "itens": [
      "Bolsa transversal",
      "Mochila escolar",
      "Bolsa de festa",
      "Necessaire organizadora"
    ]
  },
  {
    "titulo": "Acessórios e relógios",
    "nota": null,
    "itens": [
      "Conjunto de colar e brincos",
      "Relógio feminino",
      "Pulseira delicada",
      "Óculos de sol"
    ]
  },
  {
    "titulo": "Tecnologia e outros",
    "nota": null,
    "itens": [
      "Fone de ouvido Bluetooth",
      "Garrafa térmica",
      "Caixa de som portátil",
      "Vale-presente"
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
  for (const name of cat.itens) {
    const card = document.createElement("article");
    const title = document.createElement("h3");
    title.textContent = name;
    card.append(title);
    grid.append(card);
  }
  section.append(grid);
  raiz.append(section);
}
