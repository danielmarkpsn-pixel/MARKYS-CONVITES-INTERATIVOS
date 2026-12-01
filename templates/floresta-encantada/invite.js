"use strict";
const $=id=>document.getElementById(id);
let data={},timer;
function render(){
 $("name").textContent=data.name||"Seu nome";
 $("age").textContent=data.age?data.age+" anos":"";
 $("message").textContent=data.message||"";
 const date=new Date(data.date+"T"+(data.time||"00:00"));
 $("date").textContent=Number.isNaN(date.getTime())?"":date.toLocaleDateString("pt-BR",{day:"numeric",month:"long",year:"numeric"});
 $("time").textContent=data.time?data.time+" horas":"";
 $("venue").textContent=data.venue||"";
 $("map").hidden=!data.address;
 if(data.address)$("map").href="https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(data.address);
 clearInterval(timer);
 function tick(){const seconds=Math.floor((date.getTime()-Date.now())/1000);$("countdown").textContent=!Number.isFinite(seconds)?"":seconds<=0?"A data do evento chegou!":Math.floor(seconds/86400)+" dias • "+Math.floor(seconds%86400/3600)+" h • "+Math.floor(seconds%3600/60)+" min • "+seconds%60+" s";}
 tick();timer=setInterval(tick,1000);
}
$("open").addEventListener("click",()=>{const button=$("open");if(button.disabled)return;button.disabled=true;button.classList.add("opening");setTimeout(()=>{$("cover").hidden=true;$("invitation").hidden=false;$("invitation").focus();},matchMedia("(prefers-reduced-motion: reduce)").matches?0:850);});
$("replay").addEventListener("click",()=>{$("invitation").hidden=true;$("cover").hidden=false;$("open").disabled=false;$("open").classList.remove("opening");$("open").focus();});
for(let i=0;i<24;i++){const dot=document.createElement("span");dot.className="firefly";dot.style.left=(i*37%100)+"%";dot.style.top=(i*23%100)+"%";dot.style.animationDelay=-(i%5)+"s";document.querySelector(".forest").append(dot);}
fetch("manifest.json").then(r=>{if(!r.ok)throw Error("manifest");return r.json()}).then(m=>{
 data={...m.demo};render();
 for(const field of m.fields){const label=document.createElement("label");label.htmlFor="field-"+field.key;label.textContent=field.label;const input=document.createElement(field.type==="textarea"?"textarea":"input");if(field.type!=="textarea")input.type=field.type;input.id=label.htmlFor;input.value=data[field.key]??"";for(const key of ["min","max","maxLength","required"])if(field[key]!==undefined)input[key]=field[key];input.addEventListener("input",()=>{if(input.validity.valid||!input.value){data[field.key]=input.value;render();}});$("editor").append(label,input);}
 $("editor").addEventListener("submit",e=>e.preventDefault());
}).catch(()=>{$("editor").textContent="Não foi possível carregar os dados demonstrativos. Recarregue a página.";});
