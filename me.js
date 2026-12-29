'use strict';
// An outfit on any other photo. The phone cannot dress a new pose by itself, so an image AI draws it and the picture comes back here.
const outfitKey=l=>[l.t,l.p,l.o||'',l.f||''].join('|'),mineOf=l=>(st.mine||{})[outfitKey(l)];
const shrink=(img,max,q=.88)=>{const k=Math.min(1,max/Math.max(img.naturalWidth,img.naturalHeight)),c=el('canvas',{width:Math.round(img.naturalWidth*k),height:Math.round(img.naturalHeight*k)});c.getContext('2d').drawImage(img,0,0,c.width,c.height);return c.toDataURL('image/jpeg',q)};
async function drawMine(c,l,width){
  const src=await get('mine:'+outfitKey(l));if(!src)return false;
  const im=await load(src),w=width||1080,h=Math.round(w*1.25),r=im.naturalWidth/im.naturalHeight,x=c.getContext('2d'),put=(k)=>{const a=im.naturalWidth*k,b=im.naturalHeight*k;x.drawImage(im,(w-a)/2,(h-b)/2,a,b)},cover=Math.max(w/im.naturalWidth,h/im.naturalHeight),fit=Math.min(w/im.naturalWidth,h/im.naturalHeight);
  c.width=w;c.height=h;x.imageSmoothingQuality='high';if(r>.7&&r<.92)put(cover);else{x.globalAlpha=1;x.fillStyle='#d9d6cf';x.fillRect(0,0,w,h);x.globalAlpha=.35;put(cover);x.globalAlpha=1;put(fit)}return true;
}
const ask=l=>{const n=[['Layer, worn open over the top',l.o&&by(l.o)],['Top',by(l.t)],['Bottom',by(l.p)],['Shoes',shoesOf(l)]].filter(a=>a[1]);
  return`The first picture is a photo of me. The second picture shows my own clothes: ${n.map(([k,i])=>k+': '+i.name).join('; ')}. Edit the first photo so that I am wearing exactly these clothes instead of the ones I have on. Copy the colours, prints, logos, fabric and fit from the second picture and do not invent or add any clothing. Keep my face, hair, skin, body shape, pose, hands, accessories, background and lighting exactly as they are. Photorealistic, natural folds, full photo, same framing.`};
async function clothesBoard(l){
  const items=[l.o&&by(l.o),by(l.t),by(l.p),shoesOf(l)].filter(Boolean),c=el('canvas',{width:1400,height:1400}),x=c.getContext('2d');x.fillStyle='#f4f4f4';x.fillRect(0,0,1400,1400);x.imageSmoothingQuality='high';
  for(const[n,i]of items.entries())x.drawImage(await load(i.img),(n%2)*700+20,(n/2|0)*700+20,660,660);return c;
}
const toFile=(src,name)=>new Promise(async ok=>{const c=src instanceof HTMLCanvasElement?src:await load(src).then(i=>{const k=el('canvas',{width:i.naturalWidth,height:i.naturalHeight});k.getContext('2d').drawImage(i,0,0);return k});c.toBlob(b=>ok(new File([b],name,{type:'image/jpeg'})),'image/jpeg',.9)});
async function myPhoto(l,done){
  let me=await get('me'),files=null;const board=await clothesBoard(l);
  const prev=el('img',{className:'meprev',alt:'Your photo',hidden:!me}),up=el('input',{type:'file',accept:'image/*','aria-label':'Your photo'}),back=el('input',{type:'file',accept:'image/*','aria-label':'Finished picture'}),word=el('span');
  // files are made ready in advance: sharing must follow the tap directly
  const ready=async()=>{word.textContent=me?'Change my photo':'Upload my photo';prev.hidden=!me;if(me){prev.src=me;files=[await toFile(me,'me.jpg'),await toFile(board,'my-clothes.jpg')]}};
  up.onchange=async()=>{const f=up.files[0];up.value='';if(!f)return;try{const v=shrink(await load(await fileUrl(f)),1800);await set('me',v);me=v;files=null;await ready()}catch(e){toast('That photo could not be used')}};
  back.onchange=async()=>{const f=back.files[0];back.value='';if(!f)return;const k=outfitKey(l);try{await set('mine:'+k,shrink(await load(await fileUrl(f)),1350));st.mine={...st.mine,[k]:1};if(!saved(l)){const n={...l};await keep(n)}await save()}catch(e){return toast('That picture could not be saved')}d.close();toast('Saved with this outfit');done()};
  const step=(n,t,...b)=>el('div',{className:'step'},el('b',{textContent:n}),el('p',{textContent:t}),...b);
  const send=async()=>{if(!me)return toast('Upload your photo first');if(!files)return toast('One moment, then tap again');if(navigator.canShare&&navigator.canShare({files}))try{await navigator.share({files})}catch(e){}else for(const f of files){const a=el('a',{href:URL.createObjectURL(f),download:f.name});a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5e3)}};
  const d=sheet('Try on my own photo',
    step('1','Full body, facing the camera works best. It stays on this phone.',prev,el('label',{className:'file'},word,up)),
    step('2','Copy the instructions for the AI.',el('button',{type:'button',textContent:'Copy instructions',async onclick(){try{await navigator.clipboard.writeText(ask(l));toast('Copied')}catch(e){toast('Copying is blocked on this phone')}}})),
    step('3','Send your photo and these clothes to Gemini or ChatGPT, or save both and add them there. Paste the instructions.',el('button',{type:'button',textContent:'Share photo and clothes',onclick:send}),el('a',{className:'file',href:'https://gemini.google.com/app',target:'_blank',rel:'noopener',textContent:'Open Gemini'})),
    step('4','Save the result and bring it back. Check your face and the clothes first.',el('label',{className:'file main'},'Choose finished picture',back)),
    el('p',{className:'hint',textContent:'Your photo goes to the AI app only when you share it in step 3.'}));
  await ready();
}
