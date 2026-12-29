'use strict';
// Daily outfits in the style of the favourites. Runs on the phone: no server, no AI service.
const ids=s=>new Set(s.split(' ').map(x=>'w'+x));
const BUSY=ids('14 20 23 24 25 26 28 29 30 34 35 38 39 45 46 47 50 51 53 55 57 59 63 73 76 80 83 85 96 103 104 106'); // pattern all over
const BRIGHT=ids('62 71 75 77 86 88 100 101 110 40 72 93');
const UNDER=ids('113 94 89 97 99 90 85');            // plain tees that work under an open layer
const JACKET_UNDER=ids('61 62 68 88 93');            // more daring ones, only under the black denim jacket
const SAND=ids('36 43');
const WIDE=ids('1 2 4 6 54 56');
const FAMILY={dark:'dark',light:'light',blue:'blue',green:'green',red:'warm',yellow:'warm',earth:'earth',mixed:'mixed',grey:'grey',indigo:'blue','mid jeans':'blue','light jeans':'pale',navy:'blue',olive:'green',beige:'earth',brown:'brown',white:'light'};
const NEUTRAL=['dark','white','grey','indigo','beige','light jeans'];
const NO={blue:['mid jeans','navy','light jeans','indigo','brown'],green:['olive'],red:['olive','brown','mid jeans'],yellow:['beige','olive','brown'],earth:['grey'],light:[],dark:['brown'],mixed:['olive','brown','mid jeans','light jeans']};
const fam=i=>FAMILY[i.tone]||'mixed',cut=p=>p.short?'short':WIDE.has(p.id)?'wide':'slim';
// does this outfit follow the basic colour rules?
function matches(t,p,o){
  const hero=o||t;
  if((NO[hero.tone]||[]).includes(p.tone))return false;
  if((BUSY.has(hero.id)||BRIGHT.has(hero.id))&&!NEUTRAL.includes(p.tone))return false;
  if(t.kind==='hoodie'&&p.short)return false;
  if(SAND.has(hero.id)&&p.tone==='beige')return false; // sand on sand has no contrast
  if(o){
    if(!(UNDER.has(t.id)||o.id==='w52'&&JACKET_UNDER.has(t.id)))return false;
    if(BUSY.has(t.id)&&(BUSY.has(o.id)||o.id==='w71'))return false;
    if(t.tone===o.tone&&!(o.id==='w52'))return false;     // the layer must stand out from what is under it
    if(o.kind==='jacket'&&p.short)return false;
    if(t.tone==='dark'&&p.tone==='navy')return false;     // black on navy looks like a mistake
    if(t.tone==='blue'&&!['white','grey','dark','beige'].includes(p.tone))return false;
    if(t.tone==='light'&&p.tone==='white'&&o.tone==='light')return false;
  }else if(t.tone==='light'&&p.tone==='white'&&!BUSY.has(t.id))return false;
  return true;
}
// Colours measured on the catalog pictures: lightness, red-green, yellow-blue, share in percent. Added items fall back on their tone.
const COL={"w64":[[38,8,19,100]],"w67":[[12,4,-8,52],[16,24,5,45]],"w73":[[20,23,3,52],[16,4,-10,47]],"w76":[[80,1,10,76],[61,-3,4,14]],"w78":[[69,11,3,99]],"w80":[[85,1,5,66],[61,5,8,34]],"w83":[[29,4,-26,94],[63,0,-14,6]],"w84":[[17,6,-20,97]],"w85":[[76,3,16,69],[88,0,7,31]],"w86":[[81,6,74,100]],"w88":[[32,48,21,100]],"w89":[[6,0,0,100]],"w90":[[8,0,0,100]],"w92":[[86,-1,7,87],[57,-1,5,7]],"w93":[[74,-20,1,100]],"w94":[[92,-1,6,100]],"w95":[[23,9,8,95],[41,9,6,5]],"w96":[[18,2,-4,49],[91,-1,2,40],[46,0,-6,8]],"w97":[[16,5,-17,100]],"w98":[[79,-4,-9,73],[62,-4,-19,27]],"w99":[[82,0,5,100]],"w100":[[30,1,-33,92]],"w101":[[59,54,12,89],[47,41,9,8]],"w102":[[34,-1,17,91]],"w103":[[29,19,18,94],[51,20,23,6]],"w105":[[74,-1,0,100]],"w106":[[16,0,-1,98]],"w107":[[77,-6,-18,98]],"w109":[[73,11,9,98]],"w110":[[78,4,55,99]],"w112":[[36,0,12,99]],"w113":[[91,1,-2,100]],"w20":[[53,26,49,21],[64,15,34,21],[43,15,33,16],[48,1,16,13]],"w45":[[54,33,39,30],[40,23,22,22],[30,15,11,18],[19,0,-8,15]],"w14":[[75,0,-1,76],[59,8,-7,24]],"w23":[[14,2,1,75],[27,11,10,16],[38,3,9,8]],"w24":[[71,-2,9,71],[73,8,11,28]],"w25":[[55,5,8,40],[87,-1,3,23],[18,5,6,15],[28,13,14,13]],"w26":[[80,1,3,52],[76,10,26,33],[80,5,15,15]],"w27":[[69,-5,-12,99]],"w28":[[87,2,5,49],[67,24,13,48]],"w29":[[51,4,8,63],[77,1,7,37]],"w30":[[38,12,2,73],[63,8,2,26]],"w31":[[21,10,11,97]],"w32":[[89,0,0,100]],"w33":[[11,0,0,100]],"w34":[[84,1,5,59],[64,5,9,30],[70,0,-4,5]],"w35":[[41,1,-6,39],[86,-1,3,32],[64,0,-2,17],[16,4,-11,12]],"w36":[[75,0,15,100]],"w37":[[90,-1,5,99]],"w38":[[76,3,12,99]],"w39":[[44,3,21,58],[30,2,12,42]],"w40":[[81,19,6,97]],"w41":[[45,-2,-26,98]],"w42":[[88,-9,13,99]],"w43":[[67,10,27,99]],"w44":[[28,0,0,100]],"w46":[[88,-1,5,39],[81,0,21,24],[55,1,-1,16],[48,1,19,7]],"w47":[[43,-1,-14,57],[63,-1,-9,43]],"w48":[[42,-3,-24,98]],"w49":[[42,0,-19,98]],"w50":[[88,-1,-4,53],[72,-4,-12,30],[50,0,-17,9],[32,4,-27,8]],"w51":[[81,-3,5,54],[68,-11,6,45]],"w53":[[55,0,-9,68],[27,3,-17,32]],"w55":[[25,2,-17,39],[35,3,3,30],[29,17,-4,16],[40,26,16,8]],"w57":[[80,-3,-6,100]],"w58":[[82,-6,-12,99]],"w59":[[80,3,11,45],[63,14,19,31],[55,4,8,24]],"w60":[[14,3,-10,100]],"w63":[[88,-1,2,72],[14,0,0,20],[48,0,1,7]],"w104":[[19,2,2,41],[82,-1,5,26],[47,0,3,25],[39,10,16,8]],"w87":[[23,7,-27,100]],"w91":[[90,0,0,100]],"w61":[[85,0,3,95]],"w62":[[86,-22,76,99]],"w65":[[74,7,-3,99]],"w66":[[88,0,6,98]],"w79":[[83,1,7,98]],"w68":[[86,0,4,98]],"w69":[[7,0,0,96]],"w70":[[12,0,0,100]],"w81":[[12,0,0,100]],"w72":[[73,-25,3,99]],"w74":[[79,-3,-5,99]],"w75":[[41,5,-45,99]],"w77":[[70,12,72,97]],"w82":[[33,-11,0,98]],"w52":[[13,1,-2,99]],"w71":[[40,61,35,84],[8,4,1,6]],"w2":[[79,-3,-5,100]],"w5":[[12,0,0,100]],"w7":[[31,-1,-22,100]],"w8":[[16,1,-1,100]],"w9":[[77,2,15,100]],"w10":[[80,1,15,100]],"w13":[[60,0,0,100]],"w17":[[20,1,-15,100]],"w18":[[45,-4,-22,100]],"w19":[[73,-5,-6,100]],"w21":[[89,-1,6,100]],"w22":[[49,-5,18,100]],"w1":[[39,1,18,99]],"w3":[[24,4,3,100]],"w4":[[9,0,0,100]],"w6":[[37,-1,17,99]],"w54":[[81,1,12,100]],"w56":[[85,0,11,100]],"w11":[[17,2,-15,96]],"w12":[[15,1,-2,100]],"w15":[[92,-1,2,100]],"w16":[[69,-4,-12,100]]};
// How well do the colours go together? Worked out from the real colours in the catalog pictures, 0 (weak) to 1 (strong).
const TONE={dark:[12,0,0],light:[89,0,3],blue:[38,0,-24],green:[45,-14,8],red:[42,40,18],yellow:[76,8,58],earth:[55,8,18],mixed:[60,4,4],grey:[60,0,0],indigo:[20,1,-15],'mid jeans':[38,-3,-21],'light jeans':[75,-4,-6],navy:[18,2,-15],olive:[40,-2,17],beige:[80,1,13],brown:[24,4,3],white:[90,0,3]};
const colours=i=>i.c||COL[i.id]||[[...(TONE[i.tone]||TONE.mixed),100]];
const chroma=c=>Math.hypot(c[1],c[2]),hue=c=>Math.atan2(c[2],c[1])*180/Math.PI,ramp=(v,a,b)=>Math.max(0,Math.min(1,(v-a)/(b-a)));
const apart=(a,b)=>Math.hypot((a[0]-b[0])*.6,a[1]-b[1],a[2]-b[2]);
function pair(A,B){
  const a=colours(A),b=colours(B),light=c=>c.reduce((s,q)=>s+q[0]*q[3],0)/c.reduce((s,q)=>s+q[3],0),m=b[0],dl=Math.abs(light(a)-light(b));
  let s=.55*ramp(dl,6,38),fit=0,n=0,echo=0;
  for(const c of a){
    const sat=Math.min(ramp(chroma(c),9,38),1)*ramp(chroma(m),9,24);let d=Math.abs(hue(c)-hue(m));d=Math.min(d,360-d);
    const h=d<35?.8:d<65?.45:d<130?.15:.75;                   // neighbours and opposites work, in between clashes
    fit+=c[3]*(1-sat*(1-h));n+=c[3];
  }
  s+=.35*fit/n;
  for(const c of a.slice(1))if(apart(c,m)<13&&c[3]>=5)echo=1;  // the bottom picks up a second colour of the pattern
  s+=.1*echo;
  if(dl<16&&apart(a[0],m)<20)s-=light(a)<20&&light(b)<20?-.3:.3; // almost the same is a miss, black on black is a look
  if(chroma(a[0])>40)s+=chroma(m)<8?.1:-.1;                   // a loud colour wants a quiet partner
  return Math.max(0,Math.min(.9,s)); // everything above .9 is equally good
}
const colour=(t,p,o)=>o?pair(o,p)*.45+pair(o,t)*.35+pair(t,p)*.2:pair(t,p);
// how much two outfits look alike, 0 to 1
const close=(x,y)=>Math.max(fam(x)===fam(y)?.6:0,1-ramp(apart(colours(x)[0],colours(y)[0]),6,34));
function alike(a,b){
  const x=a.o||a.t,y=b.o||b.t;let s=0;
  if(!!a.o===!!b.o)s+=3;if(x.kind===y.kind)s+=2;s+=2.5*close(x,y);if(BUSY.has(x.id)===BUSY.has(y.id))s+=1.5;if(BRIGHT.has(x.id)===BRIGHT.has(y.id))s+=1;
  if(cut(a.p)===cut(b.p))s+=2;s+=2*close(a.p,b.p);if(a.p.id===b.p.id)s+=.5;if(x.id===y.id)s+=.5;if(a.o&&b.o)s+=close(a.t,b.t);
  return s/(a.o&&b.o?16:15);
}
const lookKey=l=>[l.o||'',l.t,l.p].join('|'),heroOf=l=>l.o||l.t;
// favs, passed: outfits as {t,p,o} items; recent: looks of the last 7 days as {l,ago}; have: today's other looks
function style({memo=new Map(),ban=[],firm=false,shoes,tops,pants,layers,favs,passed,recent,have,seed}){
  const seen=new Set(recent.map(x=>lookKey(x.l))),own=new Set(favs.map(f=>lookKey({o:f.o&&f.o.id,t:f.t.id,p:f.p.id})));for(const l of[...have,...ban])seen.add(lookKey(l));
  const heroes=new Set(recent.map(x=>heroOf(x.l))),usedP=new Set(have.map(l=>l.p)),lastP=new Set(recent.filter(x=>x.ago<=1).map(x=>x.l.p)),anchors=recent.map(x=>x.l.like).filter(Boolean);
  for(const l of have){heroes.add(heroOf(l));if(l.like)anchors.unshift(l.like)}
  // each suggestion follows one favourite, the one followed longest ago comes first
  const turn=f=>{const n=anchors.indexOf(f.id);return n<0?1e3:n};
  const order=[...favs].sort((a,b)=>turn(b)-turn(a)||rnd(seed+a.id)-rnd(seed+b.id));
  const all=[];for(const p of pants){for(const t of tops)if(matches(t,p))all.push({t,p});for(const o of layers)for(const t of tops)if(t.id!==o.id&&matches(t,p,o))all.push({t,p,o})}
  const by=k=>pants.find(p=>p.id===k),hueP=have.map(l=>by(l.p)).filter(Boolean),hueT=have.map(l=>[...layers,...tops].find(i=>i.id===heroOf(l))).filter(Boolean);
  const base=[];for(const c of all){
    const key=lookKey({o:c.o&&c.o.id,t:c.t.id,p:c.p.id});if(seen.has(key)||own.has(key))continue;
    const foot=shoes(c.t,c.o);if(foot<0)continue;           // no shoes for this shirt
    let m=memo.get(key);if(!m)memo.set(key,m={col:colour(c.t,c.p,c.o)});
    base.push({c,key,m,hero:(c.o||c.t).id,col:m.col,foot});
  }
  // liked: close to several favourites and not close to what was looked at and left without a heart
  const top3=(c,list)=>{let a=0,b=0,d=0;for(const g of list){const v=alike(c,g);if(v>a){d=b;b=a;a=v}else if(v>b){d=b;b=v}else if(v>d)d=v}const n=Math.min(3,list.length);return n?(a+b+d)/n:0};
  for(const strict of firm?[3,2,1]:[3,2,1,0])for(const f of order){
    let best=null,top=-1;
    for(const x of base){
      if(strict&&heroes.has(x.hero)||usedP.has(x.c.p.id)||strict>1&&lastP.has(x.c.p.id))continue;
      if(x.col<[.3,.45,.6,.72][strict])continue;             // only pairings whose colours really work
      const near=alike(x.c,f);if(near<(strict?.62:.4))continue;
      let s=near*1.6+x.col*1.6+rnd(seed+x.key)*.3;if(s+1<=top)continue;
      if(x.m.like===undefined)x.m.like=top3(x.c,favs)-.5*top3(x.c,passed);
      s+=x.m.like+x.foot*.4;                                    // a shirt that has shoes to go with it
      if(hueP.some(p=>close(p,x.c.p)>.55))s-=.35;            // three different looks in a day
      if(hueT.some(t=>close(t,x.c.o||x.c.t)>.55))s-=.35;
      if(s>top){top=s;best=x}
    }
    if(best)return{t:best.c.t.id,p:best.c.p.id,...(best.c.o?{o:best.c.o.id}:{}),like:f.id};
  }
  return null;
}
