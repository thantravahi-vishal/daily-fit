'use strict';
// Shoes on the feet. The photo is barefoot; every pair is a layer that covers the feet. Pairs are built from their pictures in the wardrobe file.
const barefoot=()=>pack.version>=6;
function feetOf(i){if(!i||!barefoot())return null;if(i.photo&&i.feet)return[i.feet,i.feetAt];const s=i.fit&&(pack.shoes||[]).find(s=>s.name===i.fit);return s?[s.feet,s.feetAt]:null}
const shoesOf=l=>(l.f&&by(l.f))||all().find(i=>i.kind==='shoes'&&i.photo);
// pairs that were cut and fitted in the wardrobe file take the place of the rough cut-outs, matched by name
function adoptShoes(){
  if(!pack||!barefoot())return;let hit=false;
  st.added=st.added.map(i=>{if(i.kind!=='shoes'||i.fit||i.feet||i.own)return i;const n=i.name.trim().toLowerCase(),s=(pack.shoes||[]).find(s=>n.startsWith(s.name.toLowerCase()));if(!s)return i;hit=true;return{...i,img:s.img,fit:s.name}});
  if(hit)save();
}
// long trousers fall over the shoe, so nothing of a high shoe may stick out beside the leg above the hem
async function shoeUnder(s,p){
  const im=await load(s[0]);if(!p||p.short||!p.layer)return im;
  const c=el('canvas',{width:im.naturalWidth,height:im.naturalHeight}),x=c.getContext('2d'),y=1172-s[1][1];x.drawImage(im,0,0);
  if(y>0){const g=x.createLinearGradient(0,y-9,0,y+5);g.addColorStop(0,'rgba(0,0,0,0)');g.addColorStop(1,'#000');x.globalCompositeOperation='destination-in';x.fillStyle=g;x.fillRect(0,0,c.width,c.height)}return c;
}
