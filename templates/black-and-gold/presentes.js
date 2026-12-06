// Lista de presentes demonstrativa, no formato da referência: categorias com itens nomeados.
// O comprador define os itens reais (com fotos) ao personalizar o convite.
const catalogo = [
  {
    "titulo": "Perfumes e estilo",
    "nota": null,
    "itens": [
      "Perfume amadeirado 100 ml",
      "Kit de cuidados pessoais",
      "Carteira de couro",
      "Óculos de sol"
    ]
  },
  {
    "titulo": "Relógios e acessórios",
    "nota": null,
    "itens": [
      "Relógio esportivo",
      "Relógio clássico",
      "Pulseira masculina",
      "Boné premium"
    ]
  },
  {
    "titulo": "Tecnologia",
    "nota": null,
    "itens": [
      "Fone de ouvido Bluetooth",
      "Caixa de som portátil",
      "Smartwatch",
      "Vale-presente"
    ]
  },
  {
    "titulo": "Gourmet",
    "nota": null,
    "itens": [
      "Kit churrasco",
      "Vinho ou espumante",
      "Cesta de cafés especiais",
      "Experiência gastronômica"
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
