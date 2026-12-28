'use strict';
// Everything lives on this phone. No server, no account, no AI service.
const $=s=>document.querySelector(s),main=$('#main');
const el=(t,p={},...k)=>{const e=document.createElement(t);for(const[a,v]of Object.entries(p))a in e&&a!=='list'?e[a]=v:e.setAttribute(a,v);e.append(...k);return e};
const db=new Promise((ok,no)=>{const r=indexedDB.open('dailyfit',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const kv=async(mode,f)=>{const d=await db;return new Promise((ok,no)=>{const t=d.transaction('kv',mode),q=f(t.objectStore('kv'));t.oncomplete=()=>ok(q.result);t.onerror=()=>no(t.error)})};
const get=k=>kv('readonly',s=>s.get(k)),set=(k,v)=>kv('readwrite',s=>s.put(v,k));
let pack,st,tab='today',shown='';
const save=()=>set('state',st);
const toast=m=>{const t=$('#toast');t.textContent=m;t.className='on';clearTimeout(toast.t);toast.t=setTimeout(()=>t.className='',2200)};
const key=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const daysAgo=(k,today)=>Math.round((Date.parse(today)-Date.parse(k))/864e5);
function rnd(seed){let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>13;h=Math.imul(h,0x5bd1e995);return((h^h>>>15)>>>0)/4294967296}
// top colour -> pants colours that do not go with it
const CLASH={blue:['mid jeans','light jeans','navy'],green:['olive'],red:['olive'],yellow:['beige','olive'],earth:['beige','brown'],light:['white'],dark:[],mixed:['olive']};
const all=()=>[...pack.items,...st.added],by=id=>all().find(i=>i.id===id);
const goes=(t,p)=>!(CLASH[t.tone]||[]).includes(p.tone)&&!(t.kind==='hoodie'&&p.short);
// least recently shown first, ties in a different order every day
function order(items,book,today,part){
  const last={};for(const[d,ls]of Object.entries(book))if(d<today)for(const l of ls){const id=l[part];if(!last[id]||d>last[id])last[id]=d}
  return items.map(i=>[last[i.id]?-Math.min(daysAgo(last[i.id],today),60):-99,rnd(today+i.id),i]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);
}
const pools=k=>{const on=all().filter(i=>!st.off[i.id]);return k==='today'?[on.filter(i=>i.kind==='tee'&&i.layer),on.filter(i=>i.kind==='pants'&&(i.layer||i.photo))]:[on.filter(i=>i.kind==='shirt'||i.kind==='hoodie'||(i.kind==='tee'&&!i.layer)),on.filter(i=>i.kind==='pants'&&!i.photo)]};
function pick(k,today,have,skip=[]){
  const book=st.book[k],[tops,pants]=pools(k),T=order(tops,book,today,'t'),P=order(pants,book,today,'p');
  const usedT=new Set([...have.map(l=>l.t),...skip]),usedP=new Set(have.map(l=>l.p));
  for(const strict of[1,0])for(const t of T){if(usedT.has(t.id))continue;const p=P.find(p=>goes(t,p)&&(!strict||!usedP.has(p.id)));if(p)return{t:t.id,p:p.id}}
  return null;
}
function looks(k,today){
  const b=st.book[k];let l=(b[today]||[]).filter(x=>by(x.t)&&by(x.p));
  while(l.length<3){const n=pick(k,today,l);if(!n)break;l.push(n)}
  b[today]=l;for(const d of Object.keys(b))if(daysAgo(d,today)>60)delete b[d];
  save();return l;
}
const imgs={};
const load=src=>imgs[src]||(imgs[src]=new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=no;i.src=src}));
async function draw(c,l){
  const base=await load(pack.base),x=c.getContext('2d');c.width=base.naturalWidth;c.height=base.naturalHeight;
  const layers=await Promise.all([by(l.p),by(l.t)].filter(i=>i.layer).map(async i=>[await load(i.layer),i.at]));
  x.drawImage(base,0,0);for(const[i,at]of layers)x.drawImage(i,at[0],at[1]);
}
function card(k,today,l,n){
  const t=by(l.t),p=by(l.p),worn=st.worn[today],is=worn&&worn.t===l.t&&worn.p===l.p;let pic;
  if(k==='today'){pic=el('canvas',{role:'img','aria-label':`You wearing ${t.name} with ${p.name}`});draw(pic,l).catch(()=>toast('Could not draw this look'));pic.onclick=()=>zoom(pic)}
  else pic=el('div',{className:'flat'},el('img',{src:t.img,alt:t.name}),el('img',{src:p.img,alt:p.name}));
  const list=[t.name,p.name];
  const wear=el('button',{className:'main',textContent:is?'Wearing this today':'Wear this',onclick(){if(is)delete st.worn[today];else st.worn[today]={...l};save();show()}});
  const swap=el('button',{textContent:'Swap',onclick(){const b=st.book[k][today],s=(st.skip[today+k]=st.skip[today+k]||[]);s.push(l.t);let nx=pick(k,today,b.filter((_,j)=>j!==n),s);if(!nx){st.skip[today+k]=[l.t];nx=pick(k,today,b.filter((_,j)=>j!==n),[l.t])}if(!nx)return toast('No other match right now');b[n]=nx;save();const x=$('.row').scrollLeft;show();$('.row').scrollLeft=x}});
  const btns=el('div',{className:'btns'},wear,swap);
  if(k==='today')btns.append(el('button',{textContent:'Save',onclick(){pic.toBlob(async b=>{const f=new File([b],`fit-${today}-${n+1}.jpg`,{type:'image/jpeg'});if(navigator.canShare&&navigator.canShare({files:[f]}))try{await navigator.share({files:[f]})}catch(e){}else{const a=el('a',{href:URL.createObjectURL(b),download:f.name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3)}},'image/jpeg',.92)}}));
  if(k==='today'){const side=el('div',{className:'side'},el('h2',{textContent:`Look ${n+1}`}),...[t,p].map(i=>el('figure',{},el('img',{src:i.img,alt:''}),el('figcaption',{textContent:i.name}))),el('p',{textContent:'With '+pack.always.join(' and ').toLowerCase()}));
    return el('article',{className:'look on'},el('div',{className:'duo'},pic,side),el('div',{className:'info'},btns))}
  return el('article',{className:'look'},pic,el('div',{className:'info'},el('div',{},el('h2',{textContent:`Look ${n+1}`}),el('ul',{},...list.map(s=>el('li',{textContent:s})))),btns));
}
function zoom(c){const d=el('dialog',{className:'zoom','aria-label':'Full look'}),i=el('img',{src:c.toDataURL('image/jpeg',.92),alt:'Full look'});d.append(i,el('button',{className:'main',textContent:'Close',onclick:()=>d.close()}));d.onclose=()=>d.remove();i.onclick=()=>d.close();document.body.append(d);d.showModal()}
function clothes(){
  const box=el('div',{className:'pad'});box.append(el('p',{textContent:'Tap anything that is in the wash or that you do not want suggested. Tap again to bring it back.'}));
  const add=el('details',{},el('summary',{textContent:'Add a new item'})),form=el('form',{});
  const file=el('input',{type:'file',accept:'image/*',required:true,'aria-label':'Photo'}),name=el('input',{type:'text',placeholder:'Name, e.g. Navy polo',required:true,maxLength:40,'aria-label':'Name'});
  const kind=el('select',{'aria-label':'Type'},...[['shirt','Shirt, polo or tee'],['hoodie','Hoodie or sweater'],['pants','Pants'],['shorts','Shorts']].map(([v,n])=>el('option',{value:v,textContent:n})));
  const tone=el('select',{'aria-label':'Colour'},...['dark','light','blue','green','red','yellow','earth','mixed'].map(v=>el('option',{value:v,textContent:v==='earth'?'Colour: brown or beige':'Colour: '+v})));
  form.append(file,name,kind,tone,el('button',{className:'main',type:'submit',textContent:'Add'}),el('p',{textContent:'New items show up in the Shirts tab as pictures.'}));
  form.onsubmit=async e=>{e.preventDefault();try{const u=URL.createObjectURL(file.files[0]),i=await load(u),s=Math.min(1,480/Math.max(i.naturalWidth,i.naturalHeight)),c=el('canvas');c.width=i.naturalWidth*s;c.height=i.naturalHeight*s;c.getContext('2d').drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(u);const pant={blue:'mid jeans',green:'olive',earth:'beige',light:'white'},isP=kind.value==='pants'||kind.value==='shorts';
    st.added.push({id:'a'+Date.now(),name:name.value.trim(),kind:isP?'pants':kind.value,short:kind.value==='shorts',tone:isP?pant[tone.value]||'dark':tone.value,img:c.toDataURL('image/jpeg',.85)});await save();show();toast('Added')}catch(x){toast('That photo could not be read')}};
  add.append(form);box.append(add);
  for(const[k,n]of[['tee','Tees'],['shirt','Shirts'],['hoodie','Hoodies and sweaters'],['pants','Pants and shorts']]){
    const g=el('div',{className:'grid'});for(const i of all().filter(i=>i.kind===k)){
      const b=el('button',{className:'item','aria-pressed':String(!st.off[i.id])},el('img',{src:i.img,alt:'',loading:'lazy'}),el('span',{textContent:i.name}));
      b.onclick=()=>{if(st.off[i.id])delete st.off[i.id];else st.off[i.id]=1;b.setAttribute('aria-pressed',String(!st.off[i.id]));const t=key();for(const q of['today','mix'])if(st.off[i.id]&&st.book[q][t])st.book[q][t]=st.book[q][t].filter(l=>l.t!==i.id&&l.p!==i.id);save()};g.append(b)}
    box.append(el('h2',{textContent:`${n} (${g.children.length})`}),g)}
  box.append(picker('Load wardrobe file again'));return box;
}
function picker(text){
  const f=el('input',{type:'file','aria-label':text});
  f.onchange=async()=>{try{const p=JSON.parse(await f.files[0].text());if(p.type!=='dailyfit-wardrobe'||!Array.isArray(p.items)||!String(p.base).startsWith('data:image/'))throw 0;await set('pack',p);pack=p;if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();tab='today';show();toast('Wardrobe loaded')}catch(e){toast('That is not your wardrobe file')}};
  return el('label',{className:'file main'},text,f);
}
function setup(){
  const home=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  const ol=el('ol');if(!home)ol.append(el('li',{textContent:'In Safari, tap Share, then Add to Home Screen, and open Daily Fit from there. Do this first, because the icon keeps its own storage.'}));
  ol.append(el('li',{textContent:'Tap the button below and choose my-wardrobe.json.'}));
  return el('section',{className:'setup'},el('h2',{textContent:'Set up once'}),ol,picker('Choose wardrobe file'),el('p',{textContent:'Your photo and clothes stay on this phone. Nothing is uploaded.'}));
}
function show(){
  const today=key();shown=today;$('#date').textContent=new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'});
  $('#nav').hidden=!pack;if(!pack){$('#title').textContent='Daily Fit';return main.replaceChildren(setup())}
  $('#title').textContent={today:'Today on you',mix:'Shirts and hoodies',clothes:'Your clothes'}[tab];
  document.querySelectorAll('nav button').forEach(b=>b.dataset.tab===tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  if(tab==='clothes')return main.replaceChildren(clothes());
  const l=looks(tab,today);main.replaceChildren(l.length?el('div',{className:'row'},...l.map((x,n)=>card(tab,today,x,n))):el('div',{className:'pad'},el('p',{textContent:'Nothing left to suggest. Bring some items back in the Clothes tab.'})));
}
$('#nav').onclick=e=>{const t=e.target.dataset.tab;if(t){tab=t;show();scrollTo(0,0)}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&pack&&shown!==key())show()});
(async()=>{pack=await get('pack');st=Object.assign({off:{},worn:{},added:[],skip:{},book:{today:{},mix:{}}},await get('state'));show();if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{})})().catch(()=>{main.textContent='This browser is blocking storage. Turn off private browsing and open the app again.'});
