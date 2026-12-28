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
const REPEATS=['w67','w79','w81']; // second copies of items that are in the wardrobe file twice
const all=()=>[...pack.items,...st.added].filter(i=>!st.gone[i.id]),by=id=>all().find(i=>i.id===id);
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
let edit=false;
const KINDS=[['shirt','Shirt, polo or tee'],['hoodie','Hoodie or sweater'],['pants','Pants'],['shorts','Shorts']],TONES=['dark','light','blue','green','red','yellow','earth','mixed'];
const pantTone={blue:'mid jeans',green:'olive',earth:'beige',light:'white'};
function guessTone(c){ // main colour of the cleaned picture
  const d=c.getContext('2d').getImageData(150,150,300,300).data;let r=0,g=0,b=0,n=0;for(let i=0;i<d.length;i+=16){if(Math.abs(d[i]-244)+Math.abs(d[i+1]-244)+Math.abs(d[i+2]-244)<9)continue;r+=d[i];g+=d[i+1];b+=d[i+2];n++}
  if(!n)return'light';r/=n;g/=n;b/=n;const x=Math.max(r,g,b),m=Math.min(r,g,b),sat=(x-m)/(x+1),h=x===m?0:x===r?((g-b)/(x-m)*60+360)%360:x===g?(b-r)/(x-m)*60+120:(r-g)/(x-m)*60+240;
  if(x<62||(sat<.2&&x<130))return'dark';if(sat<.14)return'light';if(h>=75&&h<175)return'green';if(h>=175&&h<265)return'blue';if(h>=345||h<14||h>=265)return'red';return sat>.62&&x>170?'yellow':'earth';
}
function studio(img,done){ // before/after preview shared by "add" and "clean up"
  const out=el('canvas',{width:600,height:600,role:'img','aria-label':'Cleaned picture'}),msg=el('p',{textContent:'Cutting out the garment…',role:'status'}),range=el('input',{type:'range',min:0,max:100,value:75});let cutout,turn=0,busy=false,ok=false,want=false;
  const paint=()=>{if(cutout)out.getContext('2d').drawImage(Clean.finish(cutout,range.value/100),0,0)};
  const run=async()=>{busy=true;msg.textContent='Cutting out the garment… The first time needs internet and can take a minute.';await new Promise(f=>setTimeout(f,30));try{cutout=await Clean.cut(img,turn);paint();ok=true;msg.textContent=cutout.edge?'Part of the garment touches the edge of the photo. A photo with some space around it works better.':'Check the picture, then add it.';done(out)}catch(e){ok=false;cutout=null;msg.textContent=navigator.onLine?'Could not find a garment in this photo. Try a plain background in a different colour.':'The first clean-up needs internet. Connect and try again.'}busy=false};
  range.onchange=paint;run();
  const before=el('img',{src:img.src,alt:'Your photo'});
  return{node:el('div',{className:'studio'},el('div',{className:'pair'},el('figure',{},before,el('figcaption',{textContent:'Your photo'})),el('figure',{},out,el('figcaption',{textContent:'Catalog picture'}))),msg,el('label',{className:'slide'},'Smooth wrinkles',range),el('button',{type:'button',textContent:'Rotate',onclick(){if(!busy){turn=(turn+1)%4;run()}}})),ready:()=>ok&&!busy,picture:()=>out.toDataURL('image/jpeg',.88)}
}
const fileUrl=f=>new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)});
function addForm(){
  const file=el('input',{type:'file',accept:'image/*','aria-label':'Photo'}),name=el('input',{type:'text',placeholder:'Name, e.g. Navy polo',required:true,maxLength:40,'aria-label':'Name'});
  const kind=el('select',{'aria-label':'Type'},...KINDS.map(([v,n])=>el('option',{value:v,textContent:n}))),tone=el('select',{'aria-label':'Colour'},...TONES.map(v=>el('option',{value:v,textContent:v==='earth'?'Colour: brown or beige':'Colour: '+v})));
  const spot=el('div'),form=el('form',{},el('p',{textContent:'Lay the item flat, sleeves away from the body, on a plain background of a different colour. Photograph it from straight above.'}),el('label',{className:'file'},'Choose or take a photo',file),spot,name,kind,tone,el('button',{className:'main',type:'submit',textContent:'Add to catalog'}));let s;
  file.onchange=async()=>{if(!file.files[0])return;try{const i=await load(await fileUrl(file.files[0]));s=studio(i,c=>{tone.value=guessTone(c)});spot.replaceChildren(s.node)}catch(e){toast('That photo could not be read')}};
  form.onsubmit=async e=>{e.preventDefault();if(!s)return toast('Choose a photo first');if(!s.ready())return toast('The picture is not ready yet');const isP=kind.value==='pants'||kind.value==='shorts';
    const it={id:'a'+Date.now(),name:name.value.trim(),kind:isP?'pants':kind.value,short:kind.value==='shorts',tone:isP?pantTone[tone.value]||'dark':tone.value,img:s.picture()};st.added.push(it);
    try{await save();show();toast('Added to your catalog')}catch(x){st.added.pop();toast('No storage left on this phone')}};
  return el('details',{},el('summary',{textContent:'Add a new item'}),form);
}
function manage(i){
  const d=el('dialog',{className:'sheet','aria-label':i.name}),own=i.id[0]==='a',body=el('div',{},el('img',{src:i.img,alt:''}));
  const btns=el('div',{className:'btns'},el('button',{textContent:'Remove from catalog',async onclick(){st.gone[i.id]=1;await save();d.close();show();toast('Removed. You can bring it back while editing.')}}));
  if(own)btns.prepend(el('button',{className:'main',textContent:'Clean up picture',async onclick(){const s=studio(await load(i.img),()=>{});body.replaceChildren(s.node);this.replaceWith(el('button',{className:'main',textContent:'Use this picture',async onclick(){if(!s.ready())return toast('The picture is not ready yet');i.img=s.picture();await save();d.close();show();toast('Picture updated')}}))}}));
  d.append(el('h2',{textContent:i.name}),body,btns,el('button',{textContent:'Close',onclick:()=>d.close()}));d.onclose=()=>d.remove();document.body.append(d);d.showModal();
}
function clothes(){
  const box=el('div',{className:'pad'}),gone=[...pack.items,...st.added].filter(i=>st.gone[i.id]);
  box.append(el('p',{textContent:edit?'Tap an item to remove it or clean up its picture.':'Tap anything that is in the wash or that you do not want suggested. Tap again to bring it back.'}));
  const bar=el('div',{className:'btns'},el('button',{textContent:edit?'Done':'Edit catalog',onclick(){edit=!edit;show()}}));
  if(edit&&gone.length)bar.append(el('button',{textContent:`Bring back removed (${gone.length})`,onclick(){st.gone={};save();show()}}));box.append(bar);
  if(!edit)box.append(addForm());
  for(const[k,n]of[['tee','Tees'],['shirt','Shirts'],['hoodie','Hoodies and sweaters'],['pants','Pants and shorts']]){
    const g=el('div',{className:'grid'});for(const i of all().filter(i=>i.kind===k)){
      const b=el('button',{className:'item'},el('img',{src:i.img,alt:'',loading:'lazy'}),el('span',{textContent:i.name}));b.setAttribute('aria-pressed',String(!st.off[i.id]));
      b.onclick=()=>{if(edit)return manage(i);if(st.off[i.id])delete st.off[i.id];else st.off[i.id]=1;b.setAttribute('aria-pressed',String(!st.off[i.id]));const t=key();for(const q of['today','mix'])if(st.off[i.id]&&st.book[q][t])st.book[q][t]=st.book[q][t].filter(l=>l.t!==i.id&&l.p!==i.id);save()};g.append(b)}
    box.append(el('h2',{textContent:`${n} (${g.children.length})`}),g)}
  if(!edit)box.append(picker('Load wardrobe file again'));return box;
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
$('#nav').onclick=e=>{const t=e.target.dataset.tab;if(t){tab=t;edit=false;show();scrollTo(0,0)}};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&pack&&shown!==key())show()});
(async()=>{pack=await get('pack');st=Object.assign({off:{},worn:{},added:[],skip:{},book:{today:{},mix:{}},gone:null},await get('state'));if(!st.gone){st.gone={};for(const i of REPEATS)st.gone[i]=1}show();if('serviceWorker'in navigator)navigator.serviceWorker.register('sw.js',{updateViaCache:'none'}).catch(()=>{})})().catch(()=>{main.textContent='This browser is blocking storage. Turn off private browsing and open the app again.'});
