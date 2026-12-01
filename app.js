// Catálogo demonstrativo; não contém checkout nem templates publicados.
const catalog = [
 {id:"floresta-encantada",name:"Floresta Encantada",category:"15 anos",initial:"F",dark:"#143d34",light:"#587963",description:"Uma experiência inspirada na magia de uma floresta iluminada."},
 {id:"princesa-real",name:"Princesa Real",category:"15 anos",initial:"P",dark:"#5e3053",light:"#b98d9e",description:"Elegância, detalhes dourados e atmosfera de conto de fadas."},
 {id:"jardim-dos-sonhos",name:"Jardim dos Sonhos",category:"casamento",initial:"J",dark:"#445c50",light:"#91a28e",description:"Romance e delicadeza para celebrar uma história de amor."},
 {id:"black-and-gold",name:"Black & Gold",category:"aniversário",initial:"B",dark:"#17171d",light:"#64605a",description:"Brilho e sofisticação para uma noite especial."},
 {id:"noite-encantada",name:"Noite Encantada",category:"15 anos",initial:"N",dark:"#1c315a",light:"#6078a1",description:"Um baile de estrelas e momentos inesquecíveis."},
 {id:"amor-eterno",name:"Amor Eterno",category:"casamento",initial:"A",dark:"#725a59",light:"#c0a4a0",description:"Uma apresentação delicada e cheia de emoção."}
];
const cards=document.querySelector("#cards");
const dialog=document.querySelector("#preview");
const title=document.querySelector("#preview-title");
const visual=document.querySelector("#preview-visual");
const description=document.querySelector("#preview-description");
function render(filter="todos"){
 cards.replaceChildren();
 for(const item of catalog.filter(x=>filter==="todos"||x.category===filter)){
  const article=document.createElement("article"); article.className="product";
  const art=document.createElement("div"); art.className="art"; art.style.setProperty("--dark",item.dark);art.style.setProperty("--light",item.light);
  const stars=document.createElement("span"); stars.className="stars";stars.textContent="✦ ✧ ✦";
  const mono=document.createElement("span");mono.className="monogram";mono.textContent=item.initial;
  const small=document.createElement("small");small.textContent="MARKYS · CONVITES";art.append(stars,mono,small);
  const info=document.createElement("div");info.className="product-info";
  const h3=document.createElement("h3");h3.textContent=item.name;
  const p=document.createElement("p");p.textContent=item.category==="15 anos"?"15 anos":item.category==="casamento"?"Casamento":"Aniversário";
  const btn=document.createElement("button");btn.type="button";btn.textContent=item.id==="floresta-encantada"?"Testar convite interativo":"Conhecer o modelo";btn.addEventListener("click",()=>{if(item.id==="floresta-encantada")location.href="templates/floresta-encantada/index.html";else show(item);});
  const soon=document.createElement("span");soon.className="soon";soon.textContent=item.id==="floresta-encantada"?"Demonstração interativa • Venda em preparação":"Em preparação • Indisponível para compra";
  info.append(h3,p,btn,soon);article.append(art,info);cards.append(article);
 }
}
function show(item){
 title.textContent=item.name;
 description.textContent=item.description;
 visual.style.background=`linear-gradient(135deg, ${item.dark}, ${item.light})`;
 visual.textContent=item.initial;
 if(typeof dialog.showModal==="function")dialog.showModal();
}
document.querySelectorAll(".filter").forEach(btn=>btn.addEventListener("click",()=>{
 document.querySelectorAll(".filter").forEach(x=>{x.classList.remove("active");x.setAttribute("aria-pressed","false")});
 btn.classList.add("active");btn.setAttribute("aria-pressed","true");render(btn.dataset.filter);
}));
document.querySelector("#close-preview").addEventListener("click",()=>dialog.close());
dialog.addEventListener("click",event=>{if(event.target===dialog)dialog.close()});
render();
