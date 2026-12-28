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
    if(t.tone==='blue'&&!['white','grey','dark','beige'].includes(p.tone))return false;
    if(t.tone==='light'&&p.tone==='white'&&o.tone==='light')return false;
  }else if(t.tone==='light'&&p.tone==='white'&&!BUSY.has(t.id))return false;
  return true;
}
// how much two outfits look alike, 0 to 1
function alike(a,b){
  const x=a.o||a.t,y=b.o||b.t;let s=0;
  if(!!a.o===!!b.o)s+=3;if(x.kind===y.kind)s+=2;if(fam(x)===fam(y))s+=2.5;if(BUSY.has(x.id)===BUSY.has(y.id))s+=1.5;if(BRIGHT.has(x.id)===BRIGHT.has(y.id))s+=1;
  if(cut(a.p)===cut(b.p))s+=2;if(fam(a.p)===fam(b.p))s+=2;if(a.p.id===b.p.id)s+=.5;if(x.id===y.id)s+=.5;if(a.o&&b.o&&fam(a.t)===fam(b.t))s+=1;
  return s/(a.o&&b.o?16:15);
}
const lookKey=l=>[l.o||'',l.t,l.p].join('|'),heroOf=l=>l.o||l.t;
// favs, passed: outfits as {t,p,o} items; recent: looks of the last 7 days as {l,ago}; have: today's other looks
function style({tops,pants,layers,favs,passed,recent,have,seed}){
  const seen=new Set(recent.map(x=>lookKey(x.l))),own=new Set(favs.map(f=>lookKey({o:f.o&&f.o.id,t:f.t.id,p:f.p.id})));for(const l of have)seen.add(lookKey(l));
  const heroes=new Set(recent.map(x=>heroOf(x.l))),usedP=new Set(have.map(l=>l.p)),lastP=new Set(recent.filter(x=>x.ago<=1).map(x=>x.l.p)),anchors=recent.map(x=>x.l.like).filter(Boolean);
  for(const l of have){heroes.add(heroOf(l));if(l.like)anchors.unshift(l.like)}
  // each suggestion follows one favourite, the one followed longest ago comes first
  const turn=f=>{const n=anchors.indexOf(f.id);return n<0?1e3:n};
  const order=[...favs].sort((a,b)=>turn(b)-turn(a)||rnd(seed+a.id)-rnd(seed+b.id));
  const all=[];for(const p of pants){for(const t of tops)if(matches(t,p))all.push({t,p});for(const o of layers)for(const t of tops)if(t.id!==o.id&&matches(t,p,o))all.push({t,p,o})}
  const base=all.map(c=>{const key=lookKey({o:c.o&&c.o.id,t:c.t.id,p:c.p.id});return{c,key,hero:(c.o||c.t).id}}).filter(x=>!seen.has(x.key)&&!own.has(x.key));
  for(const strict of[2,1,0])for(const f of order){
    let best=null,top=-1;
    for(const x of base){
      if(strict&&heroes.has(x.hero)||usedP.has(x.c.p.id)||strict>1&&lastP.has(x.c.p.id))continue;
      const near=alike(x.c,f);if(near<(strict?.62:.4))continue;
      let s=near*2+rnd(seed+x.key)*.5;if(s+.6<=top)continue;
      let w=0;for(const g of favs){const v=alike(x.c,g);if(v>w&&g!==f)w=v}let n=0;for(const g of passed){const v=alike(x.c,g);if(v>.93)n++}
      s+=w*.6-Math.min(n,3)*.12;if(s>top){top=s;best=x}
    }
    if(best)return{t:best.c.t.id,p:best.c.p.id,...(best.c.o?{o:best.c.o.id}:{}),like:f.id};
  }
  return null;
}
