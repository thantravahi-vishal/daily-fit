'use strict';
// Everything lives on this phone. No server, no account, no AI service.
const $=s=>document.querySelector(s),main=$('#main');
const el=(t,p={},...k)=>{const e=document.createElement(t);for(const[a,v]of Object.entries(p))a in e&&a!=='list'?e[a]=v:e.setAttribute(a,v);e.append(...k);return e};
const db=new Promise((ok,no)=>{const r=indexedDB.open('dailyfit',1);r.onupgradeneeded=()=>r.result.createObjectStore('kv');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const kv=async(mode,f)=>{const d=await db;return new Promise((ok,no)=>{const t=d.transaction('kv',mode),q=f(t.objectStore('kv'));t.oncomplete=()=>ok(q.result);t.onerror=()=>no(t.error)})};
const get=k=>kv('readonly',s=>s.get(k)),set=(k,v)=>kv('readwrite',s=>s.put(v,k));
const READS=6; // newest wardrobe file version this app understands
let pack,st,tab='today',shown='';
const save=()=>set('state',st);
const tip=$('#toast');
const toast=m=>{const t=tip;(document.querySelector('dialog[open]')||document.body).append(t);t.textContent=m;t.className='on';clearTimeout(toast.t);toast.t=setTimeout(()=>t.className='',2200)};
const key=(d=new Date())=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const daysAgo=(k,today)=>Math.round((Date.parse(today)-Date.parse(k))/864e5);
function rnd(seed){let h=2166136261;for(const c of seed)h=Math.imul(h^c.charCodeAt(0),16777619);h^=h>>>13;h=Math.imul(h,0x5bd1e995);return((h^h>>>15)>>>0)/4294967296}
// top colour -> pants colours that do not go with it
const CLASH={blue:['mid jeans','light jeans','navy'],green:['olive'],red:['olive'],yellow:['beige','olive'],earth:['beige','brown'],light:['white'],dark:[],mixed:['olive']};
const REPEATS=['w67','w79','w81']; // second copies of items that are in the wardrobe file twice
const POLOS=['w87','w91']; // filed under shirts in the wardrobe file, but they belong with the tees
const every=()=>[...pack.items.map(i=>POLOS.includes(i.id)?{...i,kind:'tee'}:i).map(i=>st.edits[i.id]?{...i,...st.edits[i.id]}:i),...st.added],all=()=>every().filter(i=>!st.gone[i.id]),by=id=>all().find(i=>i.id===id);
const goes=(t,p)=>!(CLASH[t.tone]||[]).includes(p.tone)&&!(t.kind==='hoodie'&&p.short);
// least recently shown first, ties in a different order every day
function order(items,book,today,part){
  const last={};for(const[d,ls]of Object.entries(book))if(d<today)for(const l of ls){const id=l[part];if(!last[id]||d>last[id])last[id]=d}
  return items.map(i=>[last[i.id]?-Math.min(daysAgo(last[i.id],today),60):-99,rnd(today+i.id),i]).sort((a,b)=>a[0]-b[0]||a[1]-b[1]).map(x=>x[2]);
}
const canTry=(t,p,o)=>!!(t&&p&&t.layer&&(p.layer||p.photo)&&(!o||o.outer&&o.id!==t.id));
const pools=()=>{const on=all().filter(i=>!st.off[i.id]);return[on.filter(i=>['tee','shirt','hoodie'].includes(i.kind)&&i.layer),on.filter(i=>i.kind==='pants'&&(i.layer||i.photo))]};
const loved=()=>(st.pairs||[]).filter(x=>x.fav).map(x=>({id:x.id,t:by(x.t),p:by(x.p),o:x.o?by(x.o):null,raw:x})).filter(f=>f.t&&f.p&&(!f.raw.o||f.o)&&canTry(f.t,f.p,f.o));
// every outfit shown in the last 7 days, swapped-out ones included
function recent(today){const m=new Map();for(const[d,ls]of[...Object.entries(st.book.today),...Object.entries(st.passed||{})])for(const l of ls){const ago=daysAgo(d,today);if(ago>=0&&ago<7&&(ago||(st.passed||{})[d]===ls))m.set(lookKey(l)+d,{l,ago})}return[...m.values()].sort((a,b)=>a.ago-b.ago)}
function pick(k,today,have,skip=[]){
  const favs=loved();
  if(favs.length){
    const on=all().filter(i=>!st.off[i.id]),[tops,pants]=pools(),hearts=new Set(favs.map(f=>f.id));
    const passed=(st.pairs||[]).filter(x=>x.id[0]==='s'&&!hearts.has(x.id)).map(x=>({t:by(x.t),p:by(x.p),o:x.o?by(x.o):null})).filter(x=>x.t&&x.p);
    const rack={},shoes=(t,o)=>{const k=(o||t).id;if(!(k in rack)){const b=bestShoes(t,o,'');rack[k]=b?Math.min(b.s,1):0}return rack[k]};
    const l=style({shoes,tops,pants,layers:favs.some(f=>f.o)?on.filter(i=>i.outer):[],favs,passed,recent:recent(today),have,seed:today+have.length+skip.length});if(l)return l;
  }
  const book=st.book[k],[tops,pants]=pools(k),T=order(tops,book,today,'t'),P=order(pants,book,today,'p');
  const usedT=new Set([...have,...skip].map(l=>l.t)),usedP=new Set(have.map(l=>l.p));
  for(const strict of[1,0])for(const t of T){if(usedT.has(t.id))continue;const p=P.find(p=>goes(t,p)&&(!strict||!usedP.has(p.id)));if(p)return{t:t.id,p:p.id}}
  return null;
}
function looks(k,today){
  const b=st.book[k],[tops,pants]=pools(k);let l=(b[today]||[]).filter(x=>tops.some(i=>i.id===x.t)&&pants.some(i=>i.id===x.p));
  // the first time there are favourites, and once after the styling got better, today's outfits are styled again
  if(st.taste2!==1&&loved().length){st.taste2=1;st.passed={...st.passed,[today]:[...((st.passed||{})[today]||[]),...l.filter(x=>!same(x,st.worn[today]))]};l=l.filter(x=>same(x,st.worn[today]))}
  while(l.length<3){const n=pick(k,today,l,(st.passed||{})[today]);if(!n)break;l.push(n)}
  for(const x of l)if(x.o&&!(by(x.o)&&by(x.o).outer&&!st.off[x.o]))delete x.o;
  for(const x of l)if(!same(x,st.worn[today]))shoe(x,today);
  b[today]=l;for(const m of[b,st.passed||{}])for(const d of Object.keys(m))if(daysAgo(d,today)>60)delete m[d];
  save();return l;
}
const imgs={};
const load=src=>imgs[src]||(imgs[src]=new Promise((ok,no)=>{const i=new Image;i.onload=()=>ok(i);i.onerror=no;i.src=src}));
async function draw(c,l,width){
  if(mineOf(l)&&await drawMine(c,l,width))return;
  const base=await load(pack.base),x=c.getContext('2d'),k=width?width/base.naturalWidth:1;
  const o=l.o&&by(l.o),shoes=feetOf(shoesOf(l)),layers=await Promise.all([...(shoes?[shoes]:[]),...[by(l.p),by(l.t)].filter(i=>i.layer).map(i=>[i.layer,i.at]),...(o&&o.outer?[[o.outer,o.outerAt]]:[])].map(async([s,at])=>[await load(s),at]));
  c.width=Math.round(base.naturalWidth*k);c.height=Math.round(base.naturalHeight*k);x.scale(k,k);x.drawImage(base,0,0);for(const[i,at]of layers)x.drawImage(i,at[0],at[1]);
}
const share=(c,name)=>c.toBlob(async b=>{const f=new File([b],name+'.jpg',{type:'image/jpeg'});if(navigator.canShare&&navigator.canShare({files:[f]}))try{await navigator.share({files:[f]})}catch(e){}else{const a=el('a',{href:URL.createObjectURL(b),download:f.name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3)}},'image/jpeg',.92);
const same=(a,b)=>a&&b&&a.t===b.t&&a.p===b.p&&(a.o||null)===(b.o||null);
const ICONS={heart:'M12 20.5C6 16 3 12.6 3 8.9A4.9 4.9 0 0 1 12 6.2a4.9 4.9 0 0 1 9 2.7c0 3.7-3 7.1-9 11.6z',prev:'M15 5l-7 7 7 7',next:'M9 5l7 7-7 7',share:'M12 3v12M7.5 7.5 12 3l4.5 4.5M5 12v8h14v-8',save:'M6 3h12v18l-6-5-6 5z',tag:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c0-4 3.6-6 8-6s8 2 8 6',close:'M6 6l12 12M18 6 6 18',layer:'M12 5v14M5 12h14'};
function icon(n){const N='http://www.w3.org/2000/svg',s=document.createElementNS(N,'svg'),p=document.createElementNS(N,'path');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');p.setAttribute('d',ICONS[n]);s.append(p);return s}
// what is worn, from the outside in; the photo's own shoes are named only when no other pair was picked
const worn=l=>[['o',l.o&&by(l.o)],['t',by(l.t)],['p',by(l.p)],['f',(l.f&&by(l.f))||all().find(i=>i.kind==='shoes'&&i.photo)]].filter(x=>x[1]);
const thumbs=l=>el('div',{className:'thumbs'},...worn(l).map(([,i])=>el('figure',{},el('img',{src:i.img,alt:''}),el('figcaption',{textContent:i.name}))));
const saved=l=>(st.pairs||[]).find(x=>same(x,l)&&(x.f||null)===(l.f||null));
async function keep(l){st.pairs=st.pairs||[];const s=saved(l);if(s)st.pairs=st.pairs.filter(x=>x!==s);else st.pairs=[{id:'o'+Date.now(),t:l.t,p:l.p,f:l.f||null,o:l.o||null,name:l.name,fav:l.fav},...st.pairs];await save();return!s}
async function love(l){if(!saved(l))await keep(l);const s=saved(l);s.fav=s.fav?0:Date.now();l.fav=s.fav;await save();return!!s.fav}
// the hand-styled outfits join the saved ones once, behind the person's own; deleted ones do not come back
function seed(){if(st.styled||!(pack.version>=3))return;st.pairs=[...(st.pairs||[])];STYLED.forEach(([o,t,p,name],n)=>{const l={id:'s'+n,t,p,f:null,o:o||null,name};if(canTry(by(t),by(p),o?by(o)||{}:null)&&!saved(l))st.pairs.push(l)});st.styled=1;save()}
function card(k,today,l,n){
  const t=by(l.t),p=by(l.p),o=l.o&&by(l.o),is=same(st.worn[today],l),pic=el('canvas',{role:'img','aria-label':`You wearing ${worn(l).map(x=>x[1].name).join(', ')}`});
  draw(pic,l).catch(()=>toast('Could not draw this look'));pic.onclick=()=>post(l,`Look ${n+1}`);
  const wear=el('button',{className:'main',textContent:is?'Wearing this today':'Wear this',onclick(){if(is)delete st.worn[today];else st.worn[today]={...l};save();show()}});
  const again=()=>{save();const x=$('.row').scrollLeft;show();$('.row').scrollLeft=x};
  const swap=el('button',{textContent:'Swap',onclick(){const b=st.book[k][today],gone=(st.passed=st.passed||{})[today]=st.passed[today]||[];gone.push({...l});const nx=pick(k,today,b.filter((_,j)=>j!==n),gone);if(!nx)return toast('No other match right now');b[n]=nx;again()}});
  const layer=el('button',{textContent:o?'Layer':'+ Layer',onclick:()=>choose('o',id=>{if(id)l.o=id;else delete l.o;again()},l)});
  const f=l.like&&(st.pairs||[]).find(x=>x.id===l.like);
  return el('article',{className:'look on'},pic,el('div',{className:'info'},...(f||l.fw?[el('p',{className:f?'like':'fw',textContent:[f&&'In the style of '+(f.name||by(f.t)&&by(f.t).name||'your favourite'),l.fw&&(f?'':'With ')+(l.fw==='match'?'matching shoes':'contrast shoes')].filter(Boolean).join(' · ')})]:[]),thumbs(l),el('div',{className:'btns'},wear,layer,swap)));
}
// the try-on, shown like a post: photo edge to edge, tap it to see what each piece is
const SPOT={o:[37,34],t:[47,27],p:[44,62],f:[36,87]};
async function post(first,title,list){
  const d=el('dialog',{className:'post','aria-label':'Your outfit'});let changed=false,at=list?list.indexOf(first):0;
  const btn=(n,label,f)=>{const b=el('button',{type:'button',className:'ic','aria-label':label,onclick:e=>{e.stopPropagation();f(b)}});b.append(icon(n));return b},on=(b,v)=>b.setAttribute('aria-pressed',String(!!v));
  async function fill(l){
    const c=el('canvas',{role:'img','aria-label':'You wearing '+worn(l).map(x=>x[1].name).join(', ')});try{await draw(c,l)}catch(e){toast('Could not draw this look');return false}
    const base=await load(pack.base),face=el('canvas',{width:96,height:96,className:'face','aria-hidden':'true'}),sq=base.naturalWidth*.21;
    face.getContext('2d').drawImage(base,...(pack.version>=3?[base.naturalWidth*.4,base.naturalHeight*.055]:[base.naturalWidth*.38,0]),sq,sq,0,0,96,96);
    const tags=worn(l).filter(([k,i])=>k!=='f'||i.photo||feetOf(i)).map(([k,i])=>{const e=el('span',{className:'tag '+k,textContent:i.name});e.style.left=(l.o&&k==='t'?52:SPOT[k][0])+'%';e.style.top=(l.o&&k==='t'?46:SPOT[k][1])+'%';return e});
    const own=mineOf(l),had=own!==undefined,again=async()=>{changed=true;await fill(l)},frame=el('div',{className:'frame'},c,...(own?[]:[...inset(l.f&&by(l.f)),...tags]),...(own?[el('span',{className:'ai',textContent:'AI picture'})]:[])),flip=()=>frame.classList.toggle('tags');frame.onclick=flip;
    if(list&&list.length>1){let x0;frame.append(btn('prev','Previous outfit',()=>go(-1)),btn('next','Next outfit',()=>go(1)));
      frame.ontouchstart=e=>{x0=e.touches[0].clientX};frame.ontouchend=e=>{const dx=e.changedTouches[0].clientX-x0;if(Math.abs(dx)>50)go(dx<0?1:-1)}}
    const heart=btn('heart','Favourite',async b=>{const v=await love(l);changed=true;on(b,v);on(book,true);toast(v?'Added to favourites':'Removed from favourites')});heart.classList.add('heart');on(heart,(saved(l)||{}).fav);
    const book=btn('save','Save outfit',async b=>{const v=await keep(l);changed=true;on(b,v);on(heart,v&&l.fav);toast(v?'Saved in Outfits':'Removed. Tap again to put it back.')});on(book,saved(l));
    const f=l.f&&by(l.f),day=new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'});
    d.replaceChildren(el('div',{className:'by'},face,el('div',{},el('b',{textContent:l.name||title||'My outfit'}),el('span',{textContent:list?`${at+1} of ${list.length}`:day})),btn('close','Close',()=>d.close())),
      frame,el('div',{className:'tools'},heart,btn('share','Share or save picture',()=>share(c,'outfit')),btn('tag','Show what I am wearing',flip),el('i'),book),
      thumbs(l),el('div',{className:'btns own'},...(had?[el('button',{type:'button',textContent:own?'Show my usual photo':'Show my own photo',async onclick(){st.mine={...st.mine,[outfitKey(l)]:own?0:1};await save();again()}})]:[]),el('button',{type:'button',textContent:had?'Try another photo':'Try on my own photo',onclick:()=>myPhoto(l,again)})),...(f&&!f.photo&&!feetOf(f)?[barefoot()?el('button',{className:'wide',textContent:'Put these shoes on my feet',onclick(){d.close();fitShoes(f)}}):el('p',{textContent:'The picture keeps the sneakers from your photo.'})]:[]));
    return true;
  }
  let busy=false;const go=async n=>{if(busy)return;busy=true;at=(at+n+list.length)%list.length;await fill(list[at]);busy=false};
  if(!await fill(first))return;
  d.onclose=()=>{d.remove();if(changed&&tab==='pair')show()};document.body.append(d);d.showModal();
}
const TYPES=[['tee','Tees'],['shirt','Shirts'],['hoodie','Hoodies'],['jacket','Jackets'],['pants','Pants'],['shoes','Footwear']],KINDS=[['tee','Tee or polo'],['shirt','Shirt'],['hoodie','Hoodie or sweater'],['jacket','Jacket'],['pants','Pants'],['shorts','Shorts'],['shoes','Footwear']];
const TONES={dark:'black or dark grey',light:'white or light',blue:'blue',green:'green',red:'red or pink',yellow:'yellow',earth:'brown or beige',mixed:'many colours'};
const PANTS={dark:'black',grey:'grey',indigo:'dark blue jeans','mid jeans':'blue jeans','light jeans':'light blue jeans',navy:'navy',olive:'olive or green',beige:'beige',brown:'brown',white:'white or cream'};
const pantTone={blue:'mid jeans',green:'olive',earth:'beige',light:'white'};
let type='tee',page=0;
function guessTone(c){ // main colour of the cleaned picture
  const d=c.getContext('2d').getImageData(150,150,300,300).data;let r=0,g=0,b=0,n=0;for(let i=0;i<d.length;i+=16){if(Math.abs(d[i]-244)+Math.abs(d[i+1]-244)+Math.abs(d[i+2]-244)<9)continue;r+=d[i];g+=d[i+1];b+=d[i+2];n++}
  if(!n)return'light';r/=n;g/=n;b/=n;const x=Math.max(r,g,b),m=Math.min(r,g,b),sat=(x-m)/(x+1),h=x===m?0:x===r?((g-b)/(x-m)*60+360)%360:x===g?(b-r)/(x-m)*60+120:(r-g)/(x-m)*60+240;
  if(x<62||(sat<.2&&x<130))return'dark';if(sat<.14)return'light';if(h>=75&&h<175)return'green';if(h>=175&&h<265)return'blue';if(h>=345||h<14||h>=265)return'red';return sat>.62&&x>170?'yellow':'earth';
}
function studio(img,done,power=75){ // before/after preview shared by "add" and "clean up"
  const out=el('canvas',{width:600,height:600,role:'img','aria-label':'Cleaned picture'}),msg=el('p',{textContent:'Cutting out the garment…',role:'status'}),range=el('input',{type:'range',min:0,max:100,value:power});let cutout,turn=0,busy=false,ok=false;
  const paint=()=>{if(cutout)out.getContext('2d').drawImage(Clean.finish(cutout,range.value/100),0,0)};
  const run=async()=>{busy=true;msg.textContent='Cutting out the garment… The first time needs internet and can take a minute.';await new Promise(f=>setTimeout(f,30));try{cutout=await Clean.cut(img,turn);paint();ok=true;msg.textContent=cutout.edge?'Part of the garment touches the edge of the photo. A photo with some space around it works better.':'Check the picture, then save it.';done(out)}catch(e){ok=false;cutout=null;msg.textContent=navigator.onLine?'Could not find a garment in this photo. Try a plain background in a different colour.':'The first clean-up needs internet. Connect and try again.'}busy=false};
  range.onchange=paint;run();
  const before=el('img',{src:img.src,alt:'Your photo'});
  return{node:el('div',{className:'studio'},el('div',{className:'pair'},el('figure',{},before,el('figcaption',{textContent:'Your photo'})),el('figure',{},out,el('figcaption',{textContent:'Catalog picture'}))),msg,el('label',{className:'slide'},'Smooth wrinkles',range),el('button',{type:'button',textContent:'Rotate',onclick(){if(!busy){turn=(turn+1)%4;run()}}})),canvas:out,ready:()=>ok&&!busy,picture:()=>out.toDataURL('image/jpeg',.88)}
}
const fileUrl=f=>new Promise((ok,no)=>{const r=new FileReader;r.onload=()=>ok(r.result);r.onerror=no;r.readAsDataURL(f)});
const isPants=k=>k==='pants'||k==='shorts';
function sheet(title,...k){
  const d=el('dialog',{className:'sheet','aria-label':title});d.append(el('div',{className:'top'},el('h2',{textContent:title}),el('button',{type:'button',textContent:'Close',onclick:()=>d.close()})),...k);
  d.onclose=()=>d.remove();document.body.append(d);d.showModal();return d;
}
// one form for adding a new item and updating an existing one
function editor(i,preset,added){
  const file=el('input',{type:'file',accept:'image/*','aria-label':'Photo'}),name=el('input',{type:'text',placeholder:'Name, e.g. Navy polo',required:true,maxLength:60,value:i?i.name:''});
  const kind=el('select',{},...KINDS.map(([v,n])=>el('option',{value:v,textContent:n}))),tone=el('select');
  kind.value=i?(i.short?'shorts':i.kind):preset||type;let s,raw,was=isPants(kind.value);
  const tones=v=>{tone.replaceChildren(...Object.entries(isPants(kind.value)?PANTS:TONES).map(([v,n])=>el('option',{value:v,textContent:n[0].toUpperCase()+n.slice(1)})));tone.value=v;if(!tone.value)tone.value='dark'};
  const toned=t=>isPants(kind.value)?pantTone[t]||'dark':t;
  tones(i?i.tone:'dark');
  kind.onchange=()=>{hint();const p=isPants(kind.value);if(p!==was){was=p;tones(s&&s.ready()?toned(guessTone(s.canvas)):'dark')}};
  const spot=el('div');if(i)spot.append(el('img',{className:'now',src:i.img,alt:'Current picture'}));
  const use=async(src,power)=>{try{raw=await load(src);s=studio(raw,c=>{tone.value=toned(guessTone(c))},power);spot.replaceChildren(s.node)}catch(e){toast('That photo could not be read')}};
  file.onchange=async()=>{if(file.files[0])use(await fileUrl(file.files[0]))};
  const pics=el('div',{className:'btns'},el('label',{className:'file'},i?'New photo':'Choose or take a photo',file));
  const redo=el('button',{type:'button',className:'wide',textContent:'Still wrinkled? Redraw it with AI',async onclick(){if(!raw&&!i)return toast('Choose a photo first');redraw(raw||await load(i.img),src=>use(src,0))}});
  if(i&&i.kind==='shoes'&&!i.photo&&barefoot())pics.append(el('button',{type:'button',textContent:feetOf(i)?'Adjust on my feet':'Put on my feet',onclick(){d.close();fitShoes(i)}}));
  if(i&&i.id[0]==='a')pics.append(el('button',{type:'button',textContent:'Clean up picture',onclick:()=>use(i.img)}));
  const tip2=el('p'),hint=()=>{tip2.textContent=i&&(i.layer||i.outer||i.photo)?'With a new photo, this item is shown as a picture only and no longer on you.':kind.value==='shoes'?'Put both shoes close together on a plain background of a different colour.':'Lay the item flat, sleeves away from the body, on a plain background of a different colour. Photograph it from straight above.'};hint();
  const form=el('form',{},spot,pics,redo,tip2,
    el('label',{className:'field'},'Name',name),el('label',{className:'field'},'Type',kind),el('label',{className:'field'},'Colour',tone),el('button',{className:'main',type:'submit',textContent:i?'Save changes':'Add to catalog'}));
  const d=sheet(i?'Update item':'Add an item',form);
  form.onsubmit=async e=>{e.preventDefault();if(!i&&!s)return toast('Choose a photo first');if(s&&!s.ready())return toast('The picture is not ready yet');
    const n=name.value.trim();if(!n)return toast('Give the item a name');
    const v={name:n,kind:isPants(kind.value)?'pants':kind.value,short:kind.value==='shorts',tone:tone.value};if(s)v.img=s.picture();
    // the on-you version was made from the old picture and only fits the old type
    if(i&&(s||v.kind!==i.kind||v.short!==!!i.short))v.layer=v.outer=v.photo=null;
    if(i&&s){v.feet=v.fit=null;v.own=1}
    const old={added:st.added,edits:st.edits};
    const id='a'+Date.now();if(!i)st.added=[...st.added,{id,...v}];else if(i.id[0]==='a')st.added=st.added.map(x=>x.id===i.id?{...x,...v}:x);else st.edits={...st.edits,[i.id]:{...st.edits[i.id],...v}};
    try{await save()}catch(x){Object.assign(st,old);return toast('No storage left on this phone')}
    if(type!==v.kind||!i){type=v.kind;page=i?0:1e3}d.close();if(v.kind==='shoes')await readShoes();if(added)added(id);show();toast(i?'Item updated':'Added to your catalog');if(v.kind==='shoes'&&barefoot()&&!added){const n=by(i?i.id:id);if(n&&!n.photo&&!feetOf(n))fitShoes(n)}};
}
// The phone can only soften creases. Redrawing a crumpled garment needs an image AI, so this hands the photo
// to an app the person chooses and takes the finished picture back. Nothing is sent without their tap.
const PROMPT='Turn this photo into a clean online shop catalog picture of the same garment. Lay it flat, front view, centred and symmetrical, fully ironed with no wrinkles, collar neat, both sleeves fully visible. Keep the exact same garment: same colours, same print and pattern in the same places, same buttons, pockets, labels and length. Do not add or change any design. No person, no hanger, no shadow. Plain light grey background, square picture.';
function redraw(img,done){
  const file=el('input',{type:'file',accept:'image/*','aria-label':'Finished picture'});
  file.onchange=async()=>{if(!file.files[0])return;const u=await fileUrl(file.files[0]);d.close();done(u)};
  const step=(n,t,b)=>el('div',{className:'step'},el('b',{textContent:n}),el('p',{textContent:t}),b);
  const d=sheet('Redraw with AI',
    step('1','Copy the instructions for the AI.',el('button',{type:'button',textContent:'Copy instructions',async onclick(){try{await navigator.clipboard.writeText(PROMPT);toast('Copied')}catch(e){toast('Copying is blocked on this phone')}}})),
    step('2','Save your photo, or share it straight to the app.',el('button',{type:'button',textContent:'Save or share photo',onclick(){const k=Math.min(1,1600/Math.max(img.naturalWidth,img.naturalHeight)),c=el('canvas',{width:Math.round(img.naturalWidth*k),height:Math.round(img.naturalHeight*k)});c.getContext('2d').drawImage(img,0,0,c.width,c.height);share(c,'garment')}})),
    step('3','In Gemini, ChatGPT or another image AI, add the photo, paste the instructions and save the result.',el('a',{className:'file',href:'https://gemini.google.com/app',target:'_blank',rel:'noopener',textContent:'Open Gemini'})),
    step('4','Bring the finished picture back. Check that the print and colours match your item.',el('label',{className:'file main'},'Choose finished picture',file)),
    el('p',{className:'hint',textContent:'The photo of this one item goes to the AI app you pick. Nothing else leaves your phone.'}));
}
function manage(i){
  const wash=el('button',{textContent:st.off[i.id]?'Suggest it again':'Do not suggest for now',async onclick(){if(st.off[i.id])delete st.off[i.id];else st.off[i.id]=1;await save();d.close();show();toast(st.off[i.id]?'It will not be suggested until you turn it back on':'It can be suggested again')}});
  const del=el('button',{className:'danger',textContent:'Delete',onclick(){
    act.replaceChildren(el('p',{textContent:'Delete this item? You can restore it later from Deleted items.'}),el('button',{textContent:'Keep it',onclick:()=>d.close()}),el('button',{className:'danger',textContent:'Yes, delete',async onclick(){st.gone[i.id]=1;await save();d.close();show();toast('Item deleted')}}))}});
  const act=el('div',{className:'acts'},el('button',{className:'main',textContent:'Update',onclick(){d.close();editor(i)}}),del,wash);
  const d=sheet(i.name,el('img',{className:'now',src:i.img,alt:''}),act);
}
function deleted(){
  const list=el('div',{className:'list'});for(const i of every().filter(i=>st.gone[i.id])){
    const r=el('div',{},el('img',{src:i.img,alt:''}),el('span',{textContent:i.name}),el('button',{textContent:'Restore',async onclick(){delete st.gone[i.id];await save();r.remove();show();if(!list.children.length)d.close();toast('Item restored')}}));list.append(r)}
  const d=sheet('Deleted items',list);
}
// a strip of pages to swipe through, with arrows underneath
function pager(items,rows,start,onPage,cell,none,height){
  const cols=innerWidth>=600?5:3,per=rows*cols,pages=Math.max(1,Math.ceil(items.length/per)),strip=el('div',{className:'pages'});let page=Math.min(start,pages-1);onPage(page);
  for(let n=0;n<pages;n++){const g=el('div',{className:'grid'});g.dataset.cols=cols;if(height)g.style.gridAutoRows=height+'px';for(const i of items.slice(n*per,n*per+per))g.append(cell(i));if(!items.length)g.append(el('p',{textContent:none}));strip.append(g)}
  const back=el('button',{type:'button',textContent:'‹','aria-label':'Previous page',onclick:()=>go(page-1)}),next=el('button',{type:'button',textContent:'›','aria-label':'Next page',onclick:()=>go(page+1)}),where=el('span',{role:'status'});
  const mark=()=>{where.textContent=`Page ${page+1} of ${pages}`;back.disabled=!page;next.disabled=page===pages-1};
  const go=n=>strip.scrollTo({left:n*strip.clientWidth,behavior:'smooth'});
  strip.onscroll=()=>{const n=Math.round(strip.scrollLeft/strip.clientWidth);if(n!==page&&n>=0&&n<pages){page=n;onPage(n);mark()}};mark();
  const bar=el('div',{className:'pager'},back,where,next);bar.hidden=pages<2;
  return{strip,bar,place:()=>{strip.scrollLeft=page*strip.clientWidth}};
}
const cellOf=(i,tag,onclick)=>{const b=el('button',{type:'button',className:'item'+(st.off[i.id]?' off':''),onclick},el('img',{src:i.img,alt:''}),el('span',{textContent:i.name}));if(tag)b.append(el('em',{textContent:tag}));return b};
const chips=(list,on,pick)=>el('div',{className:'types',role:'group','aria-label':'Type of clothes'},...list.map(([k,n])=>{const b=el('button',{type:'button',textContent:n,onclick:()=>pick(k)});b.dataset.v=k;b.setAttribute('aria-pressed',String(k===on));return b}));
function clothes(){
  const items=all().filter(i=>i.kind===type),gone=every().filter(i=>st.gone[i.id]).length,css=getComputedStyle(document.body);
  // as many rows as fit on the screen, so a page never needs scrolling down
  const space=innerHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom)-document.querySelector('header').offsetHeight-168;
  const g=pager(items,Math.max(2,Math.floor((space+8)/144)),page,n=>{page=n},i=>cellOf(i,st.off[i.id]&&'Not suggested',()=>manage(i)),'Nothing here yet. Tap Add to put in the first one.');
  const more=el('div',{className:'btns more'});if(gone)more.append(el('button',{textContent:`Deleted items (${gone})`,onclick:deleted}));const again=picker('Load wardrobe file');again.classList.remove('main');more.append(again);
  main.replaceChildren(el('div',{className:'closet'},chips(TYPES,type,k=>{type=k;page=0;show()}),el('div',{className:'bar'},el('span',{textContent:items.length===1?'1 item':items.length+' items'}),el('button',{className:'main',textContent:'+ Add',onclick:()=>editor()})),g.strip,g.bar,more));
  g.place();
}
// ---- outfits: pick a top and a bottom, try the pair on, keep it
const SLOTS=[['o','Layer',['jacket','shirt']],['t','Top',['tee','shirt','hoodie']],['p','Bottom',['pants']],['f','Footwear',['shoes']]];
const kindOf={o:'jacket',t:'tee'},wears=(k,i)=>k==='o'?!!i.outer:!!(i.layer||i.photo);
// picks one item for a slot; `put` receives the id, or null for "nothing here". `l` is what it will be worn with.
function choose(slot,put,l){
  const[key,label,kinds]=SLOTS.find(s=>s[0]===slot);l=l||st.sel;put=put||(async id=>{st.sel[key]=id;await save();show()});
  if(key==='f'&&!all().some(i=>i.kind==='shoes'))return editor(null,'shoes',put);
  const box=el('div'),d=sheet('Pick '+(key==='o'?'a layer':label.toLowerCase()),box),many=kinds.length>1;
  const fill=()=>{const k=many?kindOf[key]:kinds[0],rows=Math.max(2,Math.min(3,Math.floor((innerHeight*.88-(many?230:170))/144)));
    // a layer opens at the front, so items that cannot be opened are left out, and nothing is worn over itself
    const list=all().filter(i=>i.kind===k&&(key!=='o'||(i.outer||i.id[0]==='a')&&i.id!==l.t)&&(key!=='t'||i.id!==l.o));
    const g=pager(list,rows,0,()=>{},i=>cellOf(i,key!=='f'&&wears(key,i)&&'Try-on',async()=>{d.close();await put(i.id)}),'Nothing here yet. Add items in the Clothes tab.');
    box.replaceChildren(...(many?[chips(TYPES.filter(t=>kinds.includes(t[0])),k,v=>{kindOf[key]=v;fill()})]:[]),g.strip,g.bar);
    if(key==='f')box.append(el('button',{className:'wide',textContent:'+ Add footwear',onclick(){d.close();editor(null,'shoes',put)}}));
    if((key==='f'||key==='o')&&l[key])box.append(el('button',{className:'wide',textContent:key==='o'?'No layer':'No footwear',async onclick(){d.close();await put(null)}}));
    g.place()};
  fill();
}
const missing=(t,p,o)=>[...[t,p].filter(i=>!(i.layer||i.photo)),...(o&&!o.outer?[o]:[])].map(i=>i.name).join(' and ');
function tryOn(l){const t=by(l.t),p=by(l.p),o=l.o&&by(l.o);return canTry(t,p,o)?post(l):toast(`${missing(t,p,o)} cannot be shown on you yet. Pick items marked Try-on.`)}
let view='',fitPage=0;
// a pair that is not fitted to the feet yet is shown as a small picture in the corner
const inset=f=>f&&!f.photo&&!feetOf(f)?[el('img',{className:'inset',src:f.img,alt:''})]:[];
const VIEWS=()=>{const own=st.pairs.filter(x=>by(x.t)&&by(x.p));return{own,fav:own.filter(x=>x.fav).sort((a,b)=>b.fav-a.fav),picks:shoeRack().some(i=>!i.photo)?makePicks():[]}};
// saved outfits as pages of pictures; only the pages next to the open one are drawn, so many outfits stay light on the phone
function gallery(list,none){
  const css=getComputedStyle(document.body),space=innerHeight-parseFloat(css.paddingTop)-parseFloat(css.paddingBottom)-document.querySelector('header').offsetHeight-134;
  const rows=space>=350?2:1,height=Math.max(170,Math.min(260,Math.floor((space-8*(rows-1))/rows))),per=rows*(innerWidth>=600?5:3),paints=[],ok=list.filter(x=>canTry(by(x.t),by(x.p),x.o&&by(x.o)));
  const near=n=>paints.forEach((f,i)=>f(Math.abs(Math.floor(i/per)-n)<2));
  const cell=x=>{
    const T=by(x.t),P=by(x.p),O=x.o&&by(x.o),f=x.f&&by(x.f),items=[O,T,P,f].filter(Boolean),names=items.map(i=>i.name).join(' + '),can=canTry(T,P,O);let top,open;
    if(can){top=el('canvas',{width:1,height:1});let drawn=false;paints.push(v=>{if(v===drawn)return;drawn=v;if(v)draw(top,x,360).catch(()=>toast('Could not draw this look'));else top.width=top.height=1});open=()=>post(x,'Saved outfit',ok)}
    // item pictures stand in only when the outfit cannot be shown on the person
    else{paints.push(()=>{});top=el('div',{className:'flat'},...items.map(i=>el('img',{src:i.img,alt:''})));open=()=>{const d=sheet('Saved outfit',el('div',{className:'flat'},...items.map(i=>el('img',{src:i.img,alt:''}))),el('p',{textContent:names}),el('p',{className:'hint',textContent:missing(T,P,O)+' cannot be shown on you yet.'}),el('div',{className:'acts'},el('button',{className:'danger',textContent:'Delete outfit',async onclick(){await keep(x);d.close();show();toast('Outfit deleted')}})))}}
    const heart=el('button',{type:'button',className:'ic heart','aria-label':'Favourite',async onclick(){heart.setAttribute('aria-pressed',String(await love(x)));count()}});heart.append(icon('heart'));heart.setAttribute('aria-pressed',String(!!(saved(x)||x).fav));
    return el('div',{className:'fit'},el('button',{type:'button',className:'shot','aria-label':(x.name?x.name+': ':'')+names,onclick:open},top,...(can?inset(f):[]),el('span',{textContent:x.name||names})),heart);
  };
  const g=pager(list,rows,fitPage,n=>{fitPage=n;near(n)},cell,none,height);near(fitPage);return g;
}
const count=()=>{const b=document.querySelector('.views button[data-v=fav]');if(b)b.textContent=`Favourites ${VIEWS().fav.length}`};
function outfits(){
  st.pairs=st.pairs||[];const{own,fav,picks}=VIEWS();view=view||(picks.length?'picks':own.length?'all':'mix');
  const bar=chips([...(picks.length?[['picks','Picks']]:[]),['all',`Saved ${own.length}`],['fav',`Favourites ${fav.length}`],['mix',picks.length?'Mix':'Mix your own']],view,v=>{view=v;fitPage=0;show()});bar.classList.add('views');bar.setAttribute('aria-label','Outfits to show');
  if(view==='mix')return mixer(bar);
  const g=gallery(view==='picks'?picks:view==='fav'?fav:own,view==='fav'?'Tap the heart on an outfit to keep it here.':'Outfits you save appear here.');
  if(view==='picks')g.bar.hidden=false;
  if(view==='picks')g.bar.append(el('button',{className:'again',textContent:'New picks',onclick(){makePicks(true);fitPage=0;show()}}));
  main.replaceChildren(el('div',{className:'closet'},bar,g.strip,g.bar));g.place();
}
function mixer(bar){
  st.sel=st.sel||{};const box=el('div',{className:'closet'},bar),got=k=>st.sel[k]&&by(st.sel[k]);
  box.append(el('div',{className:'slots'},...SLOTS.map(([k,n])=>{const i=got(k),b=el('button',{className:'slot',onclick:()=>choose(k)},i?el('img',{src:i.img,alt:''}):el('i',{textContent:'+'}),el('div',{},el('b',{textContent:n}),el('span',{textContent:i?i.name:k==='f'||k==='o'?'Optional':'Tap to pick'})));return b})));
  const t=got('t'),p=got('p'),o=got('o'),ready=t&&p,l=()=>({t:t.id,p:p.id,f:got('f')?st.sel.f:null,o:o?st.sel.o:null});
  const need=f=>()=>ready?f():toast('Pick a top and a bottom first');
  box.append(el('div',{className:'btns'},el('button',{className:'main',textContent:'Try on me',onclick:need(()=>tryOn(l()))}),el('button',{textContent:'Save outfit',onclick:need(async()=>{const n=l();if(saved(n))return toast('This outfit is already saved');await keep(n);view='all';fitPage=0;show();toast('Outfit saved')})})));
  if(ready&&!canTry(t,p,o))box.append(el('p',{className:'hint',textContent:`${missing(t,p,o)} cannot be shown on you yet. You can still save the outfit.`}));
  main.replaceChildren(box);
}
function picker(text){
  const f=el('input',{type:'file','aria-label':text});
  // each step has its own message, so a problem in the app is never blamed on the file
  f.onchange=async()=>{const file=f.files[0];f.value='';if(!file)return;let p,old=pack;
    try{p=JSON.parse(await file.text())}catch(e){}
    if(!p||p.type!=='dailyfit-wardrobe'||!Array.isArray(p.items)||!String(p.base).startsWith('data:image/'))return toast('That is not your wardrobe file');
    if(p.version>READS){const w=await navigator.serviceWorker?.getRegistration();w?.update().catch(()=>{});return toast('This file needs a newer app version. Close the app, open it again and retry.')}
    try{await set('pack',p)}catch(e){return toast('No storage left on this phone')}
    pack=p;for(const k in imgs)delete imgs[k];if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();tab='today';
    try{show();toast('Wardrobe loaded')}catch(e){pack=old;if(old)await set('pack',old);show();toast('The app could not open this file. Your old wardrobe is still here.')}};
  return el('label',{className:'file main'},text,f);
}
function setup(){
  const home=matchMedia('(display-mode: standalone)').matches||navigator.standalone;
  const ol=el('ol');if(!home)ol.append(el('li',{textContent:'In Safari, tap Share, then Add to Home Screen, and open Daily Fit from there. Do this first, because the icon keeps its own storage.'}));
  ol.append(el('li',{textContent:'Tap the button below and choose your wardrobe file.'}));
  return el('section',{className:'setup'},el('h2',{textContent:'Set up once'}),ol,picker('Choose wardrobe file'),el('p',{textContent:'Your photo and clothes stay on this phone. Nothing is uploaded.'}));
}
function show(){
  const today=key();shown=today;$('#date').textContent=new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'});
  $('#nav').hidden=!pack;if(!pack){$('#title').textContent='Daily Fit';return main.replaceChildren(setup())}
  $('#title').textContent={today:'Today on you',pair:'Your outfits',clothes:'Your clothes'}[tab];
  document.querySelectorAll('nav button').forEach(b=>b.dataset.tab===tab?b.setAttribute('aria-current','page'):b.removeAttribute('aria-current'));
  seed();adoptShoes();
  if(tab==='clothes')return clothes();if(tab==='pair')return outfits();
  const l=looks(tab,today),old=!(pack.version>=6)?el('div',{className:'setup'},el('h2',{textContent:'New wardrobe file'}),el('p',{textContent:'It has your new barefoot photo, and your own shoes on your feet, cut out cleanly. Your outfits, favourites and changes are kept.'}),picker('Choose the new file')):'';main.replaceChildren(old,l.length?el('div',{className:'row'},...l.map((x,n)=>card(tab,today,x,n))):el('div',{className:'pad'},el('p',{textContent:'Nothing left to suggest. Bring some items back in the Clothes tab.'})));
}
$('#nav').onclick=e=>{const t=e.target.dataset.tab;if(t){tab=t;page=fitPage=0;view='';show();scrollTo(0,0)}};
let wide=innerWidth;addEventListener('resize',()=>{if(innerWidth!==wide){wide=innerWidth;if(pack&&tab!=='today'&&!$('dialog[open]')){page=fitPage=0;show()}}});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&pack&&shown!==key()&&!$('dialog[open]'))show()});
// Get updates first, before anything else can fail, and switch to a new version as soon as it has arrived.
if('serviceWorker'in navigator){
  const sw=navigator.serviceWorker,had=!!sw.controller;let fresh=false;
  const swap=()=>{if(fresh&&!$('dialog[open]')){fresh=false;location.reload()}};
  sw.addEventListener('controllerchange',()=>{if(had){fresh=true;swap()}});
  document.addEventListener('close',()=>setTimeout(swap,400),true);
  sw.register('sw.js',{updateViaCache:'none'}).then(w=>document.addEventListener('visibilitychange',()=>{if(!document.hidden)w.update().catch(()=>{})})).catch(()=>{});
}
(async()=>{
  try{pack=await get('pack');st=Object.assign({off:{},worn:{},added:[],skip:{},book:{today:{}},gone:null,edits:{}},await get('state'))}catch(e){main.textContent='This browser is blocking storage. Turn off private browsing and open the app again.';return}
  if(!st.gone){st.gone={};for(const i of REPEATS)st.gone[i]=1}
  if(!st.polos){for(const id of POLOS)if(st.edits[id]&&st.edits[id].kind==='shirt')delete st.edits[id].kind;st.polos=1}
  try{show();readShoes().then(c=>{if(c&&tab==='today'&&!$('dialog[open]'))show()}).catch(()=>{})}catch(e){main.replaceChildren(el('section',{className:'setup'},el('h2',{textContent:'This page could not be opened'}),el('p',{textContent:'Your clothes and changes are still on this phone. Close the app and open it again to get the latest version. If that does not help, load your wardrobe file again.'}),picker('Choose wardrobe file')))}
})();
