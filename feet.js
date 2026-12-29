'use strict';
// Shoes on the feet. The photo is barefoot; every pair is a layer that covers the feet. Pairs added later are fitted with three taps.
const K=1080/1360,fx=x=>(x-95)*K,fy=y=>(y-220)*K,BOX=[322,1080,412,196];   // the part of the photo with the feet
const barefoot=()=>pack.version>=6;
function feetOf(i){if(!i||!barefoot())return null;if(i.feet)return[i.feet,i.feetAt];const s=i.fit&&(pack.shoes||[]).find(s=>s.name===i.fit);return s?[s.feet,s.feetAt]:null}
const shoesOf=l=>(l.f&&by(l.f))||all().find(i=>i.kind==='shoes'&&i.photo);
// pairs that were cut and fitted in the wardrobe file take the place of the rough cut-outs, matched by name
function adoptShoes(){
  if(!pack||!barefoot())return;let hit=false;
  st.added=st.added.map(i=>{if(i.kind!=='shoes'||i.fit||i.feet||i.own)return i;const n=i.name.trim().toLowerCase(),s=(pack.shoes||[]).find(s=>n.startsWith(s.name.toLowerCase()));if(!s)return i;hit=true;return{...i,img:s.img,fit:s.name}});
  if(hit)save();
}
function affine(s,d){ // canvas transform that takes three points to three others
  const[[a,b],[c,e],[f,g]]=s,q=a*(e-g)+c*(g-b)+f*(b-e),r=j=>{const[u,v,w]=d.map(p=>p[j]);return[(u*(e-g)+v*(g-b)+w*(b-e))/q,(u*(f-c)+v*(a-f)+w*(c-a))/q,(u*(c*g-f*e)+v*(f*b-a*g)+w*(a*e-c*b))/q]};
  const x=r(0),y=r(1);return[x[0],y[0],x[1],y[1],x[2],y[2]];
}
async function cutShoe(i){ // the shoe without the light grey tile behind it
  const im=await load(i.img),n=420,c=el('canvas',{width:n,height:n}),x=c.getContext('2d',{willReadFrequently:true});x.imageSmoothingQuality='high';x.fillStyle='#f4f4f4';x.fillRect(0,0,n,n);x.drawImage(im,0,0,n,n);
  const p=x.getImageData(0,0,n,n),d=p.data,out=new Uint8Array(n*n),q=[],bg=k=>Math.abs(d[k*4]-244)<7&&Math.abs(d[k*4+1]-244)<7&&Math.abs(d[k*4+2]-244)<7;
  for(let k=0;k<n*n;k++)if((k%n===0||k%n===n-1||k<n||k>=n*n-n)&&bg(k)){out[k]=1;q.push(k)}
  while(q.length){const k=q.pop();for(const r of[k-1,k+1,k-n,k+n])if(r>=0&&r<n*n&&!out[r]&&bg(r)){out[r]=1;q.push(r)}}
  // the outermost pixels are mixed with the tile, so they go too
  for(let k=0;k<n*n;k++){let m=0;const y=k/n|0,z=k%n;if(!out[k])for(let u=-2;u<3;u++)for(let v=-2;v<3;v++){const a=y+u,b=z+v;if(a<0||b<0||a>=n||b>=n||out[a*n+b])m++}else m=25;d[k*4+3]=255*Math.max(0,Math.min(1,1-(m-3)/9))}
  for(let k=0;k<n*n;k++){d[k*4]*=.97;d[k*4+1]*=.936;d[k*4+2]*=.873}        // the warm light of the photo
  x.putImageData(p,0,0);return c;
}
// a picture often shows the pair: keep only the shoe that was tapped
function oneShoe(cut,toe,heel,L,nx,ny,off,top){
  const n=420,c=el('canvas',{width:n,height:n}),x=c.getContext('2d');x.drawImage(cut,0,0);const p=x.getImageData(0,0,n,n),d=p.data,dx=(toe[0]-heel[0])/L,dy=(toe[1]-heel[1])/L,on=new Uint8Array(n*n),q=[],up=top?L*.26:Math.abs(off)+L*.14,down=top?L*.26:L*.16,sg=off<0?-1:1;
  const inside=k=>{const a=k%n-heel[0],b=(k/n|0)-heel[1],t=(a*dx+b*dy)/L,h=(a*nx+b*ny)*sg;return t>-.07&&t<1.05&&h>-down&&h<up&&d[k*4+3]>8};
  for(let t=.1;t<.95;t+=.05){const k=Math.round(heel[1]+dy*L*t+ny*sg*L*.05)*n+Math.round(heel[0]+dx*L*t+nx*sg*L*.05);if(inside(k)&&!on[k]){on[k]=1;q.push(k)}}
  while(q.length){const k=q.pop();for(const r of[k-1,k+1,k-n,k+n])if(r>=0&&r<n*n&&!on[r]&&inside(r)){on[r]=1;q.push(r)}}
  for(let k=0;k<n*n;k++)if(!on[k])d[k*4+3]=0;x.putImageData(p,0,0);return c;
}
// marks: toe tip, back of the heel, middle of the opening, on a picture 420 wide
async function wearShoe(cut,[toe,heel,mouth]){
  const c=el('canvas',{width:BOX[2],height:BOX[3]}),x=c.getContext('2d');x.imageSmoothingQuality='high';
  const L=Math.hypot(toe[0]-heel[0],toe[1]-heel[1]),nx=-(toe[1]-heel[1])/L,ny=(toe[0]-heel[0])/L,off=(mouth[0]-heel[0])*nx+(mouth[1]-heel[1])*ny,high=Math.abs(off)/L,top=high<.2;
  let src,dst;
  if(top){ // seen from above: the opening lies between heel and toe, so the width is measured at the ball of the foot
    const a=cut.getContext('2d').getImageData(0,0,420,420).data,bx=heel[0]+.66*(toe[0]-heel[0]),by_=heel[1]+.66*(toe[1]-heel[1]);let w=0;while(w<L*.45){const u=Math.round(bx+nx*w),v=Math.round(by_+ny*w);if(u<0||v<0||u>419||v>419||a[(v*420+u)*4+3]<90)break;w++}
    w=Math.max(w,L*.12);src=[toe,heel,[bx+nx*w,by_+ny*w]];dst=[[562,1800],[645,1674],[548,1757]];
  }else{src=[toe,heel,mouth];dst=[[548,1791],[667,1717],[629,1717-Math.max(50,Math.min(92,high*165))]]}
  cut=oneShoe(cut,toe,heel,L,nx,ny,off,top);
  const floor=await load(pack.floor.src),skin=await load(pack.skin.src);x.drawImage(floor,pack.floor.at[0]-BOX[0],pack.floor.at[1]-BOX[1]);
  for(const side of[0,1]){
    const D=dst.map(([a,b])=>[fx(side?1529-a:a)-BOX[0],fy(side?b+(b>1740?8:3):b)-BOX[1]]),T=affine(src,D);
    x.save();x.shadowColor='rgba(45,32,20,.6)';x.shadowBlur=8;x.shadowOffsetY=3;x.setTransform(...T);x.drawImage(cut,0,0);x.restore();
    if(top){ // ankle and instep show in the opening
      x.save();x.beginPath();x.setTransform(...T);const r=Math.max(.12,1.02*Math.hypot(mouth[0]-heel[0],mouth[1]-heel[1])/L-.03)*L,w=Math.hypot(src[2][0]-heel[0]-.66*(toe[0]-heel[0]),src[2][1]-heel[1]-.66*(toe[1]-heel[1]))*.62;
      x.ellipse(mouth[0],mouth[1],r,w,Math.atan2(toe[1]-heel[1],toe[0]-heel[0]),0,7);x.setTransform(1,0,0,1,0,0);
      const m=T[1]*mouth[0]+T[3]*mouth[1]+T[5];x.rect(side?BOX[2]/2:0,0,BOX[2]/2,m);x.clip();x.drawImage(skin,pack.skin.at[0]-BOX[0],pack.skin.at[1]-BOX[1]);x.restore();
    }
  }
  return c;
}
async function fitShoes(i,done){
  const steps=['Tap the tip of the toe','Tap the back of the heel','Tap the middle of the opening, where your foot goes in'],cut=await cutShoe(i),pts=[];let result=null;
  const pic=el('canvas',{width:420,height:420,className:'fitpic',role:'img','aria-label':i.name}),say=el('p',{className:'fitsay',role:'status'}),view=el('canvas',{width:540,height:300,className:'fitview',hidden:true}),x=pic.getContext('2d'),im=await load(i.img);
  const paint=()=>{x.fillStyle='#f4f4f4';x.fillRect(0,0,420,420);x.drawImage(im,0,0,420,420);pts.forEach(([a,b],n)=>{x.beginPath();x.arc(a,b,11,0,7);x.fillStyle='#e8344e';x.fill();x.fillStyle='#fff';x.font='700 14px system-ui';x.textAlign='center';x.fillText(n+1,a,b+5)});say.textContent=steps[pts.length]||'Does it look right? If not, start again.';ok.disabled=!result;view.hidden=!result;pic.hidden=!!result};
  const ok=el('button',{type:'button',className:'main',textContent:'Save',async onclick(){const v={feet:result.toDataURL('image/webp',.9),feetAt:BOX.slice(0,2),fit:null};const old=st.added;st.added=st.added.map(y=>y.id===i.id?{...y,...v}:y);try{await save()}catch(e){st.added=old;return toast('No storage left on this phone')}d.close();show();toast('Shoes fitted');if(done)done()}});
  pic.onclick=async e=>{if(pts.length>2)return;const b=pic.getBoundingClientRect();pts.push([(e.clientX-b.left)*420/b.width,(e.clientY-b.top)*420/b.height]);
    if(pts.length===3){if(Math.hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1])<60){pts.length=0;paint();return toast('Toe and heel are too close together')}
      try{result=await wearShoe(cut,pts);const v=view.getContext('2d'),base=await load(pack.base);v.drawImage(base,BOX[0]-64,BOX[1]-104,540,300,0,0,540,300);v.drawImage(result,64,104)}catch(e){pts.length=0;result=null;toast('That did not work, try again')}}paint()};
  const d=sheet('Put them on your feet',say,pic,view,el('div',{className:'btns'},el('button',{type:'button',textContent:'Start again',onclick(){pts.length=0;result=null;paint()}}),ok));
  paint();
}
