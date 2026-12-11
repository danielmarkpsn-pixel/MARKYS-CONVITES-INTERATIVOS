// Catálogo demonstrativo; não contém checkout nem templates publicados.
const catalog = [
 {id:"floresta-encantada",cover:"assets/capas/floresta-encantada.webp",name:"Floresta Encantada",category:"15 anos",initial:"F",dark:"#143d34",light:"#587963",description:"Uma experiência inspirada na magia de uma floresta iluminada."},
 {id:"princesa-real",cover:"assets/capas/princesa-real.webp",name:"Princesa Real",category:"15 anos",initial:"P",dark:"#5e3053",light:"#b98d9e",description:"Elegância, detalhes dourados e atmosfera de conto de fadas."},
 {id:"jardim-dos-sonhos",cover:"assets/capas/jardim-dos-sonhos.webp",name:"Jardim dos Sonhos",category:"casamento",initial:"J",dark:"#445c50",light:"#91a28e",description:"Romance e delicadeza para celebrar uma história de amor."},
 {id:"black-and-gold",cover:"assets/capas/black-and-gold.webp",name:"Black & Gold",category:"aniversário",initial:"B",dark:"#17171d",light:"#64605a",description:"Brilho e sofisticação para uma noite especial."},
 {id:"noite-encantada",cover:"assets/capas/noite-encantada.webp",name:"Noite Encantada",category:"15 anos",initial:"N",dark:"#1c315a",light:"#6078a1",description:"Um baile de estrelas e momentos inesquecíveis."},
 {id:"amor-eterno",cover:"assets/capas/amor-eterno.webp",name:"Amor Eterno",category:"casamento",initial:"A",dark:"#725a59",light:"#c0a4a0",description:"Uma apresentação delicada e cheia de emoção."},
 {id:"catedral-eterna",cover:"assets/capas/catedral-eterna.webp",name:"Catedral do Amor",category:"casamento",initial:"C",dark:"#33241c",light:"#8a6d4d",description:"Uma cerimônia de fé e amor sob as bênçãos do céu."},
 {id:"rose-chic",cover:"assets/capas/rose-chic.webp",name:"Rosé Chic",category:"aniversário",initial:"R",dark:"#3a2230",light:"#a86a72",description:"Elegância rosé, pérolas e dourado suave para celebrar em grande estilo."},
 {id:"anos-20-dourado",cover:"assets/capas/anos-20-dourado.webp",name:"Anos 20 Dourado",category:"aniversário",initial:"A",dark:"#14100a",light:"#8a6d2f",description:"Jazz, brilho e glamour Art Déco dos anos 20."},
 {id:"mundo-gamer",cover:"assets/capas/mundo-gamer.webp",name:"Mundo Gamer",category:"aniversário",initial:"M",dark:"#0d1526",light:"#39ff6a",description:"Controles, pixels e neon para uma festa cheia de aventura."},
 {id:"mundo-blox",cover:"assets/capas/mundo-blox.webp",name:"Mundo dos Blocos",category:"aniversário",initial:"M",dark:"#1b2a6b",light:"#ffc93c",description:"Um mundo de bloquinhos coloridos para montar e brincar."},
 {id:"circo-magico",cover:"assets/capas/circo-magico.webp",name:"Circo Mágico",category:"aniversário",initial:"C",dark:"#2a0a0a",light:"#f5c542",description:"Lona, palhaço e pipoca: o espetáculo vai começar."},
 {id:"boneca-fashion",cover:"assets/capas/boneca-fashion.webp",name:"Boneca Fashion",category:"aniversário",initial:"B",dark:"#571e38",light:"#f7a8c4",description:"Rosa, dourado e muito brilho para uma festa de boneca."},
 {id:"kpop-star",cover:"assets/capas/kpop-star.webp",name:"K-pop Star",category:"aniversário",initial:"K",dark:"#14081f",light:"#ff2e9a",description:"Luzes neon, música e coreografia: o show vai começar."},
 {id:"unicornio-magico",cover:"assets/capas/unicornio-magico.webp",name:"Unicórnio Mágico",category:"aniversário",initial:"U",dark:"#4a2e6e",light:"#c9a7eb",description:"Arco-íris, magia e encanto em tons pastel."},
 {id:"patinhas-felizes",cover:"assets/capas/patinhas-felizes.webp",name:"Patinhas Felizes",category:"pet",initial:"P",dark:"#5a3a1e",light:"#e8a54b",description:"Au au! Patinhas, ossinhos e muita brincadeira para o aniversário do seu melhor amigo."},
 {id:"miau-real",cover:"assets/capas/miau-real.webp",name:"Miau Real",category:"pet",initial:"M",dark:"#3d2b52",light:"#c9a7eb",description:"Elegância felina com coroa, almofadas e muito charme para o aniversário do seu gato."},
 {id:"cantinho-alado",cover:"assets/capas/cantinho-alado.webp",name:"Cantinho Alado",category:"pet",initial:"C",dark:"#1e4a5a",light:"#7fc4d6",description:"Flores, galhos e céu azul para celebrar o aniversário do seu passarinho."}
];
const cards=document.querySelector("#cards");
const dialog=document.querySelector("#preview");
const title=document.querySelector("#preview-title");
const visual=document.querySelector("#preview-visual");
const description=document.querySelector("#preview-description");
// Preço do catálogo: vem da API (campo precoCentavos), nunca fixo no código.
const API_BASE = "https://markys-convites-api.danielmarkpsn.workers.dev";
const precos = new Map();
function formatarValor(centavos) {
  return (Number(centavos) / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}
function render(filter="todos"){
 cards.replaceChildren();
 let cardIndex=0;
 for(const item of catalog.filter(x=>filter==="todos"||x.category===filter)){
  const article=document.createElement("article"); article.className="product";
  article.style.animationDelay=(cardIndex*80)+"ms"; cardIndex++;
  const art=document.createElement("div"); art.className="art"; art.style.setProperty("--dark",item.dark);art.style.setProperty("--light",item.light);
  const cover=document.createElement("img");cover.className="cover";cover.src=item.cover;cover.alt="Prévia do convite "+item.name;cover.loading="lazy";cover.decoding="async";
  const catLabel=item.category==="15 anos"?"15 anos":item.category==="casamento"?"Casamento":item.category==="pet"?"Pet":"Aniversário";
  const pill=document.createElement("span");pill.className="cat-pill";pill.textContent=catLabel;
  const small=document.createElement("small");small.textContent="MARKYS · CONVITES";art.append(cover,pill,small);
  const info=document.createElement("div");info.className="product-info";
  const h3=document.createElement("h3");h3.textContent=item.name;
  const p=document.createElement("p");p.textContent=catLabel;
  const demo=item.id==="floresta-encantada"||item.id==="jardim-dos-sonhos"||item.id==="princesa-real"||item.id==="noite-encantada"||item.id==="amor-eterno"||item.id==="black-and-gold"||item.id==="catedral-eterna"||item.id==="rose-chic"||item.id==="anos-20-dourado"||item.id==="mundo-gamer"||item.id==="mundo-blox"||item.id==="circo-magico"||item.id==="boneca-fashion"||item.id==="kpop-star"||item.id==="unicornio-magico"||item.id==="patinhas-felizes"||item.id==="miau-real"||item.id==="cantinho-alado";
  const btnP=document.createElement("button");btnP.type="button";btnP.className="btn-personalizar";btnP.textContent="Personalizar este modelo ✎";btnP.addEventListener("click",()=>{location.href="personalizar.html?modelo="+item.id;});
  const soon=document.createElement("span");soon.className="soon";soon.textContent=demo?"Edite e veja a prévia na tela de personalização":"Em preparação • Indisponível para compra";
  const filhos=[h3,p];
  if(precos.has(item.id)){
    const precoEl=document.createElement("p");precoEl.className="preco";precoEl.textContent=formatarValor(precos.get(item.id));
    filhos.push(precoEl);
  }
  filhos.push(btnP,soon);
  info.append(...filhos);article.append(art,info);cards.append(article);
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
// Carrega os preços da API e só então monta os cartões (o esqueleto em
// index.html cobre a espera); sem a API, os cartões aparecem sem preço.
function carregarPrecos() {
  const limite = new Promise((resolver) => setTimeout(() => resolver(null), 5000));
  const busca = fetch(API_BASE + "/api/templates")
    .then((resposta) => (resposta.ok ? resposta.json() : null))
    .catch(() => null);
  return Promise.race([busca, limite]).then((dados) => {
    const lista = dados && Array.isArray(dados.templates) ? dados.templates : [];
    lista.forEach((t) => {
      if (t && t.slug && t.precoCentavos != null) precos.set(t.slug, t.precoCentavos);
    });
  }).finally(() => render());
}
carregarPrecos();

/* ---------- Movimento e interatividade ---------- */
const reducedMotion=window.matchMedia("(prefers-reduced-motion: reduce)");

/* Revelação ao rolar: adiciona .in quando o bloco entra na tela.
   Sem IntersectionObserver ou com movimento reduzido, tudo nasce visível. */
const revealEls=document.querySelectorAll(".reveal");
if(reducedMotion.matches||!("IntersectionObserver" in window)){
 revealEls.forEach(el=>el.classList.add("in"));
}else{
 const revealObserver=new IntersectionObserver(entries=>{
  entries.forEach(entry=>{
   if(entry.isIntersecting){
    const el=entry.target;
    el.classList.add("in");
    el.addEventListener("transitionend",()=>el.classList.add("done"),{once:true});
    revealObserver.unobserve(el);
   }
  });
 },{threshold:.15});
 revealEls.forEach(el=>revealObserver.observe(el));
}

/* Header ganha sombra quando a página rola */
const siteHeader=document.querySelector(".site-header");
if(siteHeader){
 const onScroll=()=>siteHeader.classList.toggle("scrolled",window.scrollY>8);
 onScroll();
 window.addEventListener("scroll",onScroll,{passive:true});
}

/* Parallax leve da colagem do hero: inclinação do conjunto + camadas com
   profundidades diferentes, interpoladas via requestAnimationFrame.
   Só com ponteiro fino (mouse/trackpad) e sem movimento reduzido. */
const hero=document.querySelector(".hero");
const collage=document.querySelector(".hero-collage");
if(hero&&collage&&!reducedMotion.matches&&window.matchMedia("(pointer:fine)").matches){
 const layers=[...collage.querySelectorAll("[data-depth]")].map(el=>({el,depth:parseFloat(el.dataset.depth)||0,x:0,y:0,tx:0,ty:0}));
 let tiltX=0,tiltY=0,targetTiltX=0,targetTiltY=0,parallaxRunning=false;
 function parallaxTick(){
  tiltX+=(targetTiltX-tiltX)*.08;
  tiltY+=(targetTiltY-tiltY)*.08;
  collage.style.transform=`perspective(1000px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg)`;
  for(const layer of layers){
   layer.x+=(layer.tx-layer.x)*.08;
   layer.y+=(layer.ty-layer.y)*.08;
   if(layer.el.classList.contains("seal")){
    layer.el.style.transform=`translate3d(${layer.x.toFixed(1)}px,${layer.y.toFixed(1)}px,0)`;
   }else{
    layer.el.style.setProperty("--px",layer.x.toFixed(1)+"px");
    layer.el.style.setProperty("--py",layer.y.toFixed(1)+"px");
   }
  }
  const settled=Math.abs(targetTiltX-tiltX)<.02&&Math.abs(targetTiltY-tiltY)<.02&&layers.every(l=>Math.abs(l.tx-l.x)<.2&&Math.abs(l.ty-l.y)<.2);
  if(!settled){requestAnimationFrame(parallaxTick);}else{parallaxRunning=false;}
 }
 function parallaxWake(){if(!parallaxRunning){parallaxRunning=true;requestAnimationFrame(parallaxTick);}}
 hero.addEventListener("mousemove",event=>{
  const rect=hero.getBoundingClientRect();
  const relX=(event.clientX-rect.left)/rect.width-.5;
  const relY=(event.clientY-rect.top)/rect.height-.5;
  targetTiltX=-relY*5;
  targetTiltY=relX*5;
  layers.forEach(layer=>{layer.tx=relX*layer.depth;layer.ty=relY*layer.depth;});
  parallaxWake();
 });
 hero.addEventListener("mouseleave",()=>{
  targetTiltX=0;targetTiltY=0;
  layers.forEach(layer=>{layer.tx=0;layer.ty=0;});
  parallaxWake();
 });
}
