'use strict';
// Footwear for the daily outfits: a pair in the colour of the shirt; when there is none, a pair in contrast to it.
COL['photo-shoes']=[[90,0,0,80],[12,0,0,15]];
const lab=(r,g,b)=>{const f=v=>(v/=255)>.04045?((v+.055)/1.055)**2.4:v/12.92,h=t=>t>.008856?Math.cbrt(t):7.787*t+16/116;[r,g,b]=[f(r),f(g),f(b)];
  const x=h((.4124*r+.3576*g+.1805*b)/.9505),y=h(.2126*r+.7152*g+.0722*b),z=h((.0193*r+.1192*g+.9505*b)/1.089);return[116*y-16,500*(x-y),200*(y-z)]};
// colours of an added pair, read from its picture; the tone chosen by hand decides which one is the main colour
async function measure(i){
  const im=await load(i.img),n=80,c=el('canvas',{width:n,height:n}),x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#f4f4f4';x.fillRect(0,0,n,n);x.drawImage(im,0,0,n,n);
  const d=x.getImageData(0,0,n,n).data,out=new Uint8Array(n*n),edge=[],bg=q=>[0,1,2].every(k=>Math.abs(d[q*4+k]-244)<6);
  for(let q=0;q<n*n;q++)if((q%n===0||q%n===n-1||q<n||q>=n*n-n)&&bg(q)){out[q]=1;edge.push(q)}
  while(edge.length){const q=edge.pop();for(const r of[q-1,q+1,q-n,q+n])if(r>=0&&r<n*n&&!out[r]&&bg(r)){out[r]=1;edge.push(r)}}
  const g=[];let all=0;
  for(let q=0;q<n*n;q++)if(!out[q]){all++;const v=lab(d[q*4],d[q*4+1],d[q*4+2]);let m=null,w=17;for(const k of g){const e=apart(k,v);if(e<w){w=e;m=k}}if(m){m[3]++;for(let j=0;j<3;j++)m[j]+=(v[j]-m[j])/m[3]}else g.push([...v,1])}
  const tone=TONE[i.tone]||TONE.mixed,res=g.map(k=>[...k.slice(0,3).map(Math.round),Math.round(k[3]*100/all)]).filter(k=>k[3]>=8).sort((a,b)=>b[3]-a[3]).slice(0,4);
  const near=res.filter(k=>k[3]>=20&&apart(k,tone)<34).sort((a,b)=>b[3]-a[3])[0];
  return near?[near,...res.filter(k=>k!==near)]:i.tone==='mixed'&&res.length?res:[[...tone,100],...res];
}
// reads pairs that are new or have a new picture; true when something changed
async function readShoes(){
  st.shoe=st.shoe||{};let changed=false;
  for(const i of all().filter(i=>i.kind==='shoes'&&!i.photo)){const sig=i.tone+i.img.length;if((st.shoe[i.id]||{}).sig===sig)continue;
    try{st.shoe[i.id]={sig,c:await measure(i)}}catch(e){st.shoe[i.id]={sig,c:[[...(TONE[i.tone]||TONE.mixed),100]]}}changed=true}
  if(changed)await save();return changed;
}
const shoeColours=i=>i.photo?COL['photo-shoes']:((st.shoe||{})[i.id]||{}).c||[[...(TONE[i.tone]||TONE.mixed),100]];
// the same colour to the eye, in a lighter or darker shade at most
function twin(a,b){
  const ca=chroma(a),cb=chroma(b),dl=Math.abs(a[0]-b[0]),ab=Math.hypot(a[1]-b[1],a[2]-b[2]);
  if(Math.min(ca,cb)<9)return ab<9&&dl<18?1-(ab/9+dl/18)*.2:0;
  let h=Math.abs(hue(a)-hue(b));h=Math.min(h,360-h);const r=Math.min(ca,cb)/Math.max(ca,cb);return h<18&&dl<22&&r>.45?1-(h/18+dl/22)*.2:0;
}
// {s: how good, why: match or contrast}; the shirt is the open one when there is a layer
function shoeFit(t,o,i){
  const top=colours(o||t),c=shoeColours(i);let m=twin(top[0],c[0]);
  for(const k of top.slice(1))if(k[3]>=12)m=Math.max(m,.85*twin(k,c[0]));       // picks up a second colour of the pattern
  if(m)return{s:1+m,why:'match'};
  const v=pair({id:'',tone:'',c:top},{id:'',tone:'',c});return{s:v,why:v>=.45?'contrast':''};
}
const shoeRack=()=>all().filter(i=>i.kind==='shoes'&&!st.off[i.id]);
function bestShoes(t,o,seed){let b=null;for(const i of shoeRack()){const f=shoeFit(t,o,i),s=f.s+rnd(seed+i.id)*.05;if(!b||s>b.s)b={i,s,why:f.why}}return b}
// gives a daily outfit its shoes; an outfit being worn keeps the pair it had
function shoe(l,today){const t=by(l.t),o=l.o&&by(l.o),b=t&&bestShoes(t,o,today+lookKey(l));if(b&&!b.i.photo)l.f=b.i.id;else delete l.f;l.fw=b?b.why:''}
