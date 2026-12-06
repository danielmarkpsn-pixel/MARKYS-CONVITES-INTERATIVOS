// Lista de presentes demonstrativa, no formato da referência: categorias com itens nomeados.
// O comprador define os itens reais (com fotos) ao personalizar o convite.
const catalogo = [
  {
    "titulo": "Casa e cozinha",
    "nota": null,
    "itens": [
      "Jogo de panelas",
      "Air fryer",
      "Jogo de taças",
      "Cafeteira elétrica"
    ]
  },
  {
    "titulo": "Lua de mel",
    "nota": null,
    "itens": [
      "Diária em hotel",
      "Passeio romântico",
      "Jantar especial",
      "Vale-viagem"
    ]
  },
  {
    "titulo": "Eletros e utilidades",
    "nota": null,
    "itens": [
      "Aspirador robô",
      "Smart TV",
      "Batedeira planetária",
      "Jogo de cama"
    ]
  },
  {
    "titulo": "Experiências",
    "nota": null,
    "itens": [
      "Aula de culinária a dois",
      "Sessão de fotos do casal",
      "Day spa para o casal",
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
