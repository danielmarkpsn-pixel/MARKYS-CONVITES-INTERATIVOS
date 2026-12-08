// Catálogo demonstrativo; não contém checkout nem templates publicados.
const catalog = [
 {id:"floresta-encantada",cover:"assets/capas/floresta-encantada.webp",name:"Floresta Encantada",category:"15 anos",initial:"F",dark:"#143d34",light:"#587963",description:"Uma experiência inspirada na magia da floresta, com cores profundas e luz dourada."},
 {id:"princesa-real",cover:"assets/capas/princesa-real.webp",name:"Princesa Real",category:"15 anos",initial:"P",dark:"#5e3053",light:"#b98d9e",description:"Elegância, detalhes dourados e atmosfera de conto de fadas."},
 {id:"jardim-dos-sonhos",cover:"assets/capas/jardim-dos-sonhos.webp",name:"Jardim dos Sonhos",category:"casamento",initial:"J",dark:"#445c50",light:"#91a28e",description:"Romance e delicadeza para celebrar o amor."},
 {id:"black-and-gold",cover:"assets/capas/black-and-gold.webp",name:"Black & Gold",category:"aniversário",initial:"B",dark:"#17171d",light:"#64605a",description:"Brilho e sofisticação para uma noite especial."},
 {id:"noite-encantada",cover:"assets/capas/noite-encantada.webp",name:"Noite Encantada",category:"15 anos",initial:"N",dark:"#1c315a",light:"#6078a1",description:"Um baile de estrelas e momentos inesquecíveis."},
 {id:"amor-eterno",cover:"assets/capas/amor-eterno.webp",name:"Amor Eterno",category:"casamento",initial:"A",dark:"#725a59",light:"#c0a4a0",description:"Uma apresentação delicada e cheia de emoção."},
 {id:"catedral-eterna",cover:"assets/capas/catedral-eterna.webp",name:"Catedral do Amor",category:"casamento",initial:"C",dark:"#33241c",light:"#8a6d44",description:"Uma cerimônia de fé e amor sob as bênçãos."},
 {id:"rose-chic",cover:"assets/capas/rose-chic.webp",name:"Rosé Chic",category:"aniversário",initial:"R",dark:"#3a2230",light:"#8a6a72",description:"Elegância rosé, pérolas e dourado suave para celebrar em grande estilo."},
 {id:"anos-20-dourado",cover:"assets/capas/anos-20-dourado.webp",name:"Anos 20 Dourado",category:"aniversário",initial:"A",dark:"#14100a",light:"#8a6d2f",description:"Jazz, brilho e glamour Art Déco dos anos 20."},
 {id:"mundo-gamer",cover:"assets/capas/mundo-gamer.webp",name:"Mundo Gamer",category:"aniversário",initial:"M",dark:"#0d1526",light:"#39ff6a",description:"Controles, pixels e neon para uma festa cheia de energia."},
 {id:"mundo-blox",cover:"assets/capas/mundo-blox.webp",name:"Mundo Blox",category:"aniversário",initial:"M",dark:"#1b2a6b",light:"#ffc93c",description:"Um mundo de bloquinhos coloridos para montar e brincar."},
 {id:"circo-magico",cover:"assets/capas/circo-magico.webp",name:"Circo Mágico",category:"aniversário",initial:"C",dark:"#2a0a0a",light:"#f5c542",description:"Lona, palhaço e pipoca: o espetáculo vai começar."},
 {id:"boneca-fashion",cover:"assets/capas/boneca-fashion.webp",name:"Boneca Fashion",category:"aniversário",initial:"B",dark:"#571e38",light:"#f7a8c4",description:"Rosa, dourado e muito brilho para uma festa de boneca."},
 {id:"kpop-star",cover:"assets/capas/kpop-star.webp",name:"K-pop Star",category:"aniversário",initial:"K",dark:"#14081f",light:"#ff2e9a",description:"Luzes neon, música e coreografia: o show vai começar."},
 {id:"unicornio-magico",cover:"assets/capas/unicornio-magico.webp",name:"Unicórnio Mágico",category:"aniversário",initial:"U",dark:"#4a2e6e",light:"#c9a7eb",description:"Arco-íris, magia e encanto em tons pastel."}
];
const cards=document.querySelector("#cards");
const dialog=document.querySelector("#preview");
const title=document.querySelector("#preview-title");
const visual=document.querySelector("#preview-visual");
const description=document.querySelector("#preview-description");
function render(filter="todos"){
  cards.replaceChildren();
  let cardIndex=0;
  for(const item of catalog.filter(x=>filter==="todos"||x.category===filter)){
    const article=document.createElement("article"); article.className="product";
    article.style.animationDelay=(cardIndex*80)+"ms"; cardIndex++;
    const art=document.createElement("div"); art.className="art"; art.style.setProperty("--dark",item.dark); art.style.setProperty("--light",item.light);
    const cover=document.createElement("img");cover.className="cover";cover.src=item.cover;cover.alt="Prévia do convite "+item.name;cover.loading="lazy";cover.decoding="async";
    const catLabel=item.category==="15 anos"?"15 anos":item.category==="casamento"?"Casamento":"Aniversário";
    const pill=document.createElement("span");pill.className="cat-pill";pill.textContent=catLabel;
    const small=document.createElement("small");small.textContent="MARKYS · CONVITES";art.append(cover,pill,small);
    const info=document.createElement("div");info.className="product-info";
    const h3=document.createElement("h3");h3.textContent=item.name;
    const p=document.createElement("p");p.textContent=catLabel;
    const demo=item.id==="floresta-encantada"||item.id==="jardim-dos-sonhos"||item.id==="princesa-real"||item.id==="noite-encantada"||item.id==="amor-eterno"||item.id==="black-and-gold"||item.id==="catedral-eterna"||item.id==="rose-chic"||item.id==="anos-20-dourado"||item.id==="mundo-gamer"||item.id==="mundo-blox"||item.id==="circo-magico";
    const btnP=document.createElement("button");btnP.type="button";btnP.className="btn-personalizar";btnP.textContent="Personalizar este modelo ↻";btnP.addEventListener("click",()=>{location.href="personalizar.html?template="+item.id});
    const soon=document.createElement("span");soon.className="soon";soon.textContent=demo?"Edite e veja a prévia na tela de personalização":"Em preparação • Indisponível para compra";
    info.append(h3,p,btnP,soon);article.append(art,info);cards.append(article);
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
/* ---------- Movimento e interatividade ---------- */
const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)");
/* Revelação ao rolar: adiciona .in quando o bloco entra na tela.
Sem IntersectionObserver ou com movimento reduzido, tudo nasce visível. */
const revealEls=document.querySelectorAll(".reveal");
if(reducedMotion.matches||!("IntersectionObserver" in window)){
  revealEls.forEach(el=>el.classList.add("in"));
}else{
  const revealObserver=new IntersectionObserver(entries=>{
    entries.forEach(entry=>{if(entry.isIntersecting){entry.target.classList.add("in");revealObserver.unobserve(entry.target)}});
  },{threshold:.12});
  revealEls.forEach(el=>revealObserver.observe(el));
}
/* Efeito de leveza no cabeçalho ao rolar */
const header=document.querySelector("header");
let lastScroll=0;
window.addEventListener("scroll",()=>{
  const y=window.scrollY;
  if(y>40)header.classList.add("scrolled");
  else header.classList.remove("scrolled");
  const dy=y-lastScroll;
  if(dy>14)header.classList.add("compact");
  else if(dy<-14)header.classList.remove("compact");
  lastScroll=y;
},{passive:true});
/* Brilho que acompanha o ponteiro sobre os cartões */
const motionCards=document.querySelectorAll(".product");
window.addEventListener("pointermove",event=>{
  const x=event.clientX,y=event.clientY;
  motionCards.forEach(card=>{
    const rect=card.getBoundingClientRect();
    const dx=rect.left+rect.width/2-x;
    const dy=rect.top+rect.height/2-y;
    const cardScale=1+(1-Math.min(1,Math.hypot(dx,dy)/600))*.02;
    card.style.setProperty("--mx",(x-rect.left)+"px");
    card.style.setProperty("--my",(y-rect.top)+"px");
    card.style.setProperty("--card-scale",cardScale);
  });
},{passive:true});
/* Transição de "Comprar" para "Gerar convite" — um único clique */
const buyButtons=document.querySelectorAll(".btn-comprar");
window.__markysBuy=null;
buyButtons.forEach(button=>{
  button.addEventListener("click",()=>{
    if(window.__markysBuy)return;
    window.__markysBuy=new Promise(resolve=>{
      const script=document.createElement("script");
      script.src="assets/checkout.js";
      script.onload=()=>resolve(window.MarkysCheckout);
      script.onerror=()=>resolve(null);
      document.head.appendChild(script);
    });
    window.__markysBuy.then(api=>{
      if(!api){alert("Não foi possível carregar o módulo de pagamento. Tente novamente.");return}
      const templateId=button.dataset.template;
      const slug=button.closest("[data-template]")?.dataset.template;
      const slugValue=slug||templateId;
      const target=button.closest("[data-template]");
      const targetId=target?.dataset.template;
      const targetSlug=targetId||templateId;
      if(window.MarkysCheckout?.open){
        window.MarkysCheckout.open({templateId:targetSlug,slug:slugValue});
      }else if(window.MarkysCheckout?.openCheckout){
        window.MarkysCheckout.openCheckout({templateId:targetSlug});
      }else{
        alert("Não foi possível iniciar o checkout. Tente novamente mais tarde.");
      }
    });
  });
});
/* Fim do app.js */
