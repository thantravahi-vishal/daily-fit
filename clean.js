'use strict';
// Turns a phone photo of a garment into a catalog-style picture. Runs on the phone: a small cut-out
// model (U2-Net-p) finds the garment, the rest is plain image arithmetic. Colours and prints are kept.
const Clean=(()=>{
  let sess;
  const model=()=>sess||(sess=(async()=>{
    if(!self.ort)await new Promise((ok,no)=>{const s=document.createElement('script');s.src='lib/ort.wasm.min.js';s.onload=ok;s.onerror=no;document.head.append(s)});
    ort.env.wasm.numThreads=1;ort.env.wasm.wasmPaths=new URL('lib/',document.baseURI).href;
    return ort.InferenceSession.create('lib/u2netp.onnx',{executionProviders:['wasm']});
  })().catch(e=>{sess=null;throw e}));
  function box(a,w,h,r){ // one running-mean pass each way
    const t=new Float32Array(a.length),o=new Float32Array(a.length);
    for(let y=0;y<h;y++){let s=0,n=0,k=y*w;for(let x=0;x<Math.min(r,w);x++){s+=a[k+x];n++}for(let x=0;x<w;x++){if(x+r<w){s+=a[k+x+r];n++}if(x-r-1>=0){s-=a[k+x-r-1];n--}t[k+x]=s/n}}
    for(let x=0;x<w;x++){let s=0,n=0;for(let y=0;y<Math.min(r,h);y++){s+=t[y*w+x];n++}for(let y=0;y<h;y++){if(y+r<h){s+=t[(y+r)*w+x];n++}if(y-r-1>=0){s-=t[(y-r-1)*w+x];n--}o[y*w+x]=s/n}}
    return o}
  const blur=(a,w,h,s)=>{const r=Math.max(1,Math.round(s*.95));return box(box(box(a,w,h,r),w,h,r),w,h,r)};
  const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
  function biggest(m,w,h){ // drop stray blobs, keep a second one of similar size (the other shoe)
    const l=new Int32Array(w*h),q=new Int32Array(w*h);let bn=0,id=0;const sz=[0];
    for(let i=0;i<w*h;i++)if(m[i]>.5&&!l[i]){id++;let a=0,b=0;q[b++]=i;l[i]=id;while(a<b){const p=q[a++],x=p%w;for(const n of[x?p-1:-1,x<w-1?p+1:-1,p-w,p+w])if(n>=0&&n<w*h&&m[n]>.5&&!l[n]){l[n]=id;q[b++]=n}}sz[id]=b;if(b>bn)bn=b}
    return{on:i=>l[i]>0&&sz[l[i]]>bn*.4,size:bn}}
  async function cut(img,turn=0){
    const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height,s=Math.min(1,900/Math.max(iw,ih)),fw=Math.round(iw*s),fh=Math.round(ih*s),odd=turn%2,w=odd?fh:fw,h=odd?fw:fh;
    const c=canvas(w,h),x=c.getContext('2d',{willReadFrequently:true});x.translate(w/2,h/2);x.rotate(turn*Math.PI/2);x.drawImage(img,-fw/2,-fh/2,fw,fh);
    const N=320,c2=canvas(N,N),x2=c2.getContext('2d',{willReadFrequently:true});x2.imageSmoothingQuality='high';x2.drawImage(c,0,0,N,N);
    const d2=x2.getImageData(0,0,N,N).data,t=new Float32Array(3*N*N);let mx=1;for(let i=0;i<d2.length;i++)if(i%4<3&&d2[i]>mx)mx=d2[i];
    const M=[.485,.456,.406],D=[.229,.224,.225];for(let i=0;i<N*N;i++)for(let k=0;k<3;k++)t[k*N*N+i]=(d2[i*4+k]/mx-M[k])/D[k];
    const S=await model(),out=await S.run({[S.inputNames[0]]:new ort.Tensor('float32',t,[1,3,N,N])}),r=out[S.outputNames[0]].data;
    let lo=1e9,hi=-1e9;for(let i=0;i<N*N;i++){lo=Math.min(lo,r[i]);hi=Math.max(hi,r[i])}
    const m=new Float32Array(w*h);for(let y=0;y<h;y++){const v=Math.min(N-1.001,Math.max(0,(y+.5)*N/h-.5)),y0=v|0,fy=v-y0;for(let xx=0;xx<w;xx++){const u=Math.min(N-1.001,Math.max(0,(xx+.5)*N/w-.5)),x0=u|0,fx=u-x0,i=y0*N+x0;m[y*w+xx]=((r[i]*(1-fx)+r[i+1]*fx)*(1-fy)+(r[i+N]*(1-fx)+r[i+N+1]*fx)*fy-lo)/(hi-lo+1e-6)}}
    // sharpen the soft model edge using the colours just inside and just outside it
    const px=x.getImageData(0,0,w,h).data,n=w*h,R=Math.round(Math.max(w,h)/60);
    const near=blur(Float32Array.from(m,v=>v>.5?1:0),w,h,R*.6),fg=new Float32Array(n),bg=new Float32Array(n);for(let i=0;i<n;i++){fg[i]=near[i]>.93&&m[i]>.93?1:0;bg[i]=near[i]<.07?1:0}
    const Fw=blur(fg,w,h,R*1.6),Bw=blur(bg,w,h,R*1.6),F=[],B=[];for(let k=0;k<3;k++){const f=new Float32Array(n),b=new Float32Array(n);for(let i=0;i<n;i++){f[i]=px[i*4+k]*fg[i];b[i]=px[i*4+k]*bg[i]}F.push(blur(f,w,h,R*1.6));B.push(blur(b,w,h,R*1.6))}
    let a=new Float32Array(n);for(let i=0;i<n;i++){if(fg[i]){a[i]=1;continue}if(bg[i])continue;let v=near[i];if(Fw[i]>.004&&Bw[i]>.004){let q=0,p=0;for(let k=0;k<3;k++){const f=F[k][i]/Fw[i],b=B[k][i]/Bw[i];q+=(f-b)**2;p+=(px[i*4+k]-b)*(f-b)}const trust=Math.min(1,q/3600);v=v*(1-trust)+Math.min(1,Math.max(0,p/(q+1)))*trust}a[i]=v}
    a=blur(a,w,h,2.2);const g=biggest(a,w,h);if(g.size<n*.03)throw new Error('nothing found');
    const keep=blur(Float32Array.from(a,(v,i)=>g.on(i)?1:0),w,h,1);let l=w,u=h,ri=0,bo=0;for(let i=0;i<n;i++){a[i]=Math.min(1,Math.max(0,(a[i]-.44)*3.4))*(keep[i]>.05?1:0);if(a[i]>.5){const xx=i%w,y=i/w|0;l=Math.min(l,xx);ri=Math.max(ri,xx);u=Math.min(u,y);bo=Math.max(bo,y)}}
    const edge=l<3||u<3||ri>w-4||bo>h-4;
    return{px,a,w,h,box:[Math.max(0,l-2),Math.max(0,u-2),Math.min(w,ri+3),Math.min(h,bo+3)],edge}}
  function iron(c,power){ // power 0..1: how much fold shading to take out
    const{px,a,w,h}=c,n=w*h,L=new Float32Array(n),W=new Float32Array(n),u=new Float32Array(n),v=new Float32Array(n),sc=Math.max(w,h)/900;
    for(let i=0;i<n;i++){const r=px[i*4]+4,g=px[i*4+1]+4,b=px[i*4+2]+4,s=r+g+b;L[i]=Math.log(.3*r+.59*g+.11*b);u[i]=r/s;v[i]=b/s;W[i]=a[i]>.9?1:0}
    const nb=(f,s)=>{const x=blur(f.map((q,i)=>q*W[i]),w,h,s),y=blur(W,w,h,s);return x.map((q,i)=>y[i]>1e-3?q/y[i]:f[i])};
    const fine=nb(L,1.6*sc),mid=nb(L,34*sc),wide=nb(L,95*sc),uf=nb(u,2.5*sc),vf=nb(v,2.5*sc),um=nb(u,34*sc),vm=nb(v,34*sc);let mean=0,k=0;for(let i=0;i<n;i++)if(W[i]){mean+=L[i];k++}mean/=k||1;
    const o=new Uint8ClampedArray(px);for(let i=0;i<n;i++){if(a[i]<=0)continue;
      const f=fine[i]-mid[i],col=Math.hypot(uf[i]-um[i],vf[i]-vm[i]),plain=Math.exp(-((col/.03)**2)),soft=Math.exp(-((f/.42)**2));
      const big=wide[i]-mean,cut=power*(.85*f*plain*soft+.35*(mid[i]-wide[i])*plain+.5*big*Math.exp(-((big/.5)**2))),g=Math.exp(-cut);
      for(let j=0;j<3;j++)o[i*4+j]=px[i*4+j]*g}
    return o}
  function finish(c,power,size=600){
    const o=power>0?iron(c,power):new Uint8ClampedArray(c.px),{a,w,h,box:[l,t,r,b]}=c,n=w*h;
    // edge pixels carry some of the background: borrow colour from just inside
    const solid=Float32Array.from(a,v=>v>.97?1:0),sw=blur(solid,w,h,3);for(let k=0;k<3;k++){const q=blur(solid.map((s,i)=>s*o[i*4+k]),w,h,3);for(let i=0;i<n;i++)if(a[i]>0&&a[i]<=.97&&sw[i]>.01)o[i*4+k]=q[i]/sw[i]}
    for(let i=0;i<n;i++)o[i*4+3]=a[i]*255;
    const s=canvas(w,h);s.getContext('2d').putImageData(new ImageData(o,w,h),0,0);
    const d=canvas(size,size),x=d.getContext('2d'),z=size*.94/Math.max(r-l,b-t),dw=(r-l)*z,dh=(b-t)*z;x.fillStyle='#f4f4f4';x.fillRect(0,0,size,size);x.imageSmoothingQuality='high';x.drawImage(s,l,t,r-l,b-t,(size-dw)/2,(size-dh)/2,dw,dh);return d}
  return{cut,finish}})();
