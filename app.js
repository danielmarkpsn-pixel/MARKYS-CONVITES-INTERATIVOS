// Catálogo demonstrativo; não contém checkout nem templates publicados.
const catalog = [
 {id:"floresta-encantada",cover:"assets/capas/floresta-encantada.webp",name:"Floresta Encantada",category:"15 anos",initial:"F",dark:"#143d34",light:"#587963",description:"Uma experiência inspirada na magia de uma floresta iluminada."},
 {id:"princesa-real",cover:"assets/capas/princesa-real.webp",name:"Princesa Real",category:"15 anos",initial:"P",dark:"#5e3053",light:"#b98d9e",description:"Elegância, detalhes dourados e atmosfera de conto de fadas."},
 {id:"jardim-dos-sonhos",cover:"assets/capas/jardim-dos-sonhos.webp",name:"Jardim dos Sonhos",category:"casamento",initial:"J",dark:"#445c50",light:"#91a28e",description:"Romance e delicadeza para celebrar uma história de amor."},
 {id:"black-and-gold",cover:"assets/capas/black-and-gold.webp",name:"Black & Gold",category:"aniversário",initial:"B",dark:"#17171d",light:"#64605a",description:"Brilho e sofisticação para uma noite especial."},
 {id:"noite-encantada",cover:"assets/capas/noite-encantada.webp",name:"Noite Encantada",category:"15 anos",initial:"N",dark:"#1c315a",light:"#6078a1",description:"Um baile de estrelas e momentos inesquecíveis."},
 {id:"amor-eterno",cover:"assets/capas/amor-eterno.webp",name:"Amor Eterno",category:"casamento",initial:"A",dark:"#725a59",light:"#c0a4a0",description:"Uma apresentação delicada e cheia de emoção."}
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
  const cover=document.createElement("img");cover.className="cover";cover.src=item.cover;cover.alt="Prévia do convite "+item.name;cover.loading="lazy";cover.decoding="async";
  const catLabel=item.category==="15 anos"?"15 anos":item.category==="casamento"?"Casamento":"Aniversário";
  const pill=document.createElement("span");pill.className="cat-pill";pill.textContent=catLabel;
  const small=document.createElement("small");small.textContent="MARKYS · CONVITES";art.append(cover,pill,small);
  const info=document.createElement("div");info.className="product-info";
  const h3=document.createElement("h3");h3.textContent=item.name;
  const p=document.createElement("p");p.textContent=catLabel;
  const btn=document.createElement("button");btn.type="button";const demo=item.id==="floresta-encantada"||item.id==="jardim-dos-sonhos"||item.id==="princesa-real"||item.id==="noite-encantada"||item.id==="amor-eterno"||item.id==="black-and-gold";btn.textContent=demo?"Testar convite interativo →":"Conhecer o modelo →";btn.addEventListener("click",()=>{if(demo)location.href="templates/"+item.id+"/index.html";else show(item);});
  const soon=document.createElement("span");soon.className="soon";soon.textContent=demo?"Demonstração interativa • Venda em preparação":"Em preparação • Indisponível para compra";
  info.append(h3,p,btn,soon);article.append(art,info);cards.append(article);
 }
}
function show(item){
 title.textContent=item.name;
 description.textContent=item.description;
 visual.style.background=`center/cover no-repeat url("${item.cover}")`;
 visual.textContent="";
 if(typeof dialog.showModal==="function")dialog.showModal();
}
document.querySelectorAll(".filter").forEach(btn=>btn.addEventListener("click",()=>{
 document.querySelectorAll(".filter").forEach(x=>{x.classList.remove("active");x.setAttribute("aria-pressed","false")});
 btn.classList.add("active");btn.setAttribute("aria-pressed","true");render(btn.dataset.filter);
}));
document.querySelector("#close-preview").addEventListener("click",()=>dialog.close());
dialog.addEventListener("click",event=>{if(event.target===dialog)dialog.close()});
render();
