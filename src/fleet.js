// Scene ids are also used by the painting comparison and the conversation cast.
// An owner id adds a loan to that person's normal conversation. No owner means
// the item is available on the spot.
import {parked,point,fits} from './transport.js';

const titles={
  willow:{horse:['Procession horse','walker-3'],'rider-1':['Chestnut of the east road','walker-b1'],'rider-2':['Travelling horse','walker-b2']},
  gate:{rider:['Gate horse','passer-1'],cart:['Gate wagon','passer-3']},
  end:{rider:['Wellside horse','walker-1'],cart:['Covered cart']},
  tavern:{'ox-cart':['Ox cart','passer-2'],'xroad-cart':['Crossroads cart']},
  grain:{'grain-boat':['Grain carrier','talker-3'],'boat-2':['Reed cabin boat','boatman'],
    'boat-3':['Upstream barge'],'boat-left':['West landing barge']},
  bridge:{
    'wine-horse':['Wine shop horse','street-28'],'street-horse':['Street horse'],
    'timber-cart':['Timber cart','street-south-40'],'basket-cart':['Market cart','street-south-41'],
    'far-bank-cart':['North bank cart'],'moored-boat':['Cabin ferry','deck-20'],
    skiff:['Open skiff'],'loading-boat':['Cargo lighter','boat-porters-27'],
    'far-right-boat':['East bank ferry'],'far-long-boat-1':['Long ferry'],'far-long-boat-2':['West ferry'],
    'far-covered-boat':['Covered ferry'],'far-boat-3':['Willow ferry'],
    'east-sampan':['East sampan'],'east-covered-boat':['East cabin boat']
  }
};
const moorings={
  bridge:['North quay','Willow shade','West bend','Bridge foot','East quay'],
  grain:['Pier side','Rice market','Lower wharf','Upper wharf']
};
const keys={horse:'horse',rider:'horse',logs:'cart','basket-handcart':'cart',baskets:'cart',cart:'cart','ox-wagon':'cart',grain:'boat',barge:'boat'};

export function districtFleet(scene,S,world) {
  const list=new Map();
  if(!world.street) return list;
  function add(source,kind,x,z,angle,scale,model,district=scene) {
    const id=S.city && ['cart','rider'].includes(source)?district+'/'+source:source;
    const [name,owner]=titles[district]?.[source]||[source];
    const v={...parked(kind),id,x,z,angle,name,owner,model,free:true};
    v.spec={...v.spec,scene:district,scale,goal:null,camera:kind==='boat'?750:v.spec.camera*Math.max(1,scale)};
    if(kind==='cart') {
      v.model=model==='logs'?'logs':model==='cart'||model==='ox-wagon'?'covered-handcart':'basket-handcart';
      if(model==='logs') {
        v.handle=149;
        v.trace=[[-149,0],[-108,0],[-90,29],[-90,-29],[0,46],[0,-46],[0,0],[88,34],[88,-34],[88,0]];
      }
    }
    if(kind==='boat') {
      v.spec.enter='Take helm';
      v.spec.speed=108;v.spec.fast=160;v.spec.turn=.76;
      v.half=287*scale;v.beam=85*scale;v.roof=(model==='grain'?380:193)*scale;
      v.helm=[-220*scale,0,72*scale];
    }
    list.set(id,v);
    return v;
  }
  for(const route of ['horse','cart','boat'].map(parked)) {
    if(!S.city && route.spec.scene!==scene) continue;
    route.id='route-'+route.kind;
    route.name={boat:'Rowing skiff',cart:'Basket delivery',horse:'Saddled horse'}[route.kind];
    list.set(route.id,route);
  }
  for(const [i,fig] of world.street.figures.entries()) {
    const kind=keys[fig?.key];
    if(!kind) continue;
    const {id,p}=S.trees[i];
    const v=add(id,kind,p[0],p[2],fig.angle,fig.scale,fig.key,S.trees[i].district);
    v.source=id;S.trees[i].vehicleId=v.id;
  }
  for(const hull of world.boats) {
    const id=hull.spec.id;
    if(id===S.walks?.haul?.boat) continue;
    const [x,,z]=hull.mid,angle=Math.atan2(hull.axis[1],hull.axis[0]);
    const v=add(id,'boat',x,z,angle,1,'painted','bridge');
    v.hull=hull;
    v.half=hull.len*.5;v.beam=hull.beam(.5)*.5;
    const c=hull.spec.cabin,steps=hull.st.length-1;
    // Cabins drawn right up to the stern leave no space for a pilot.
    // Lay a short plank over the transom on these narrow vessels.
    v.platform=!!c && c.from*hull.len<47;
    const k=Math.round(steps*(v.platform?0:id==='skiff' ? .36 : .06));
    const [u,y,w]=hull.P(k,hull.beam(k/steps)/2,hull.st[k].h-4);
    v.helm=[(u-x)*hull.axis[0]+(w-z)*hull.axis[1]-(v.platform?17:0),
      (u-x)*hull.perp[0]+(w-z)*hull.perp[1],y+(v.platform?10:0)];
    v.roof=Math.max(y+108,...hull.st.map(p=>p.h+(c?c.wall+c.arch:0)));
  }
  const berthCounts={};
  for(const item of world.market||[]) if(item.key==='barge') {
    const m=item.model;
    const district=item.district||scene;
    const index=berthCounts[district]||0;
    berthCounts[district]=index+1;
    const id=(S.city?district+'/':'')+'berth-'+index;
    const v=add(id,'boat',m[12],m[14],Math.atan2(m[2],m[0]),m[5],'barge',district);
    v.name=(moorings[district]?.[index]||'Quayside '+(index+1))+' barge';
    v.market=item;v.asset=district==='grain'?'prop/barge':'barge';
  }
  for(const v of list.values()) {
    if(!v.half) continue;
    v.spec.camera=Math.max(635,v.half*3.45);
    v.trace=[];
    for(let j=-5;j<=5;j++) {
      const w=v.beam*(1-.62*(j/5)**4);
      for(const side of [-1,0,1]) v.trace.push([v.half*j/5/v.spec.scale,w*side/v.spec.scale]);
    }
  }
  return list;
}

// Distance from the player to the nearest point on the hull, including
// the end of a long boat moored perpendicular to the quay.
export function distanceTo(v,x,z) {
  const dx=x-v.x,dz=z-v.z;
  if(!v.half) return Math.hypot(dx,dz);
  const c=Math.cos(v.angle),s=Math.sin(v.angle);
  return Math.hypot(Math.max(0,Math.abs(dx*c+dz*s)-v.half),Math.max(0,Math.abs(dz*c-dx*s)-v.beam));
}

// Some of the painted hulls overlap the shoreline, and some loop paths
// start beyond the walking area. Find a clear spot to cast off, including
// a short stretch ahead. Leave the original in place when no launch fits.
export function launch(v,valid,bodies) {
  const {x,z,angle}=v,boat=v.kind==='boat';
  const test={...v};
  const headings=[0,Math.PI,1,-1,2,-2,.45,-.45];
  const step=boat?47:30;
  const clearance=v.kind==='horse'?[27,56,86,116,146,176,206]:[27,56,86];
  let fallback;
  for(let ring=0;ring<=34;ring++) {
    if(fallback && ring>fallback.ring+3) return fallback.start;
    const n=ring?Math.min(36,ring*6):1;
    for(let i=0;i<n;i++) {
      const a=angle+2*Math.PI*i/n;
      const px=x+ring*step*Math.cos(a),pz=z+ring*step*Math.sin(a);
      if(!valid(px,pz)) continue;
      for(const turn of headings) {
        test.angle=angle+turn;
        test.x=px;test.z=pz;
        if(!fits(test,valid,bodies)) continue;
        let ok=true;
        const start={x:px,z:pz,y:boat?0:valid(px,pz),angle:test.angle};
        for(const dist of clearance) {
          test.x=px+dist*Math.cos(test.angle);test.z=pz+dist*Math.sin(test.angle);
          if(!fits(test,valid,bodies)){ok=false;break}
          if(dist===86) fallback??={ring,start};
        }
        if(ok) return start;
      }
    }
  }
  return fallback?.start??null;
}

export function freeWater(v,list,world,water,span) {
  const obstacles=[];
  function add(x,z,r) {obstacles.push([x,z,r*r])}
  for(const b of [world.boat,...world.boats].filter(Boolean)) {
    if(b===v.hull || list.get(b.spec?.id)?.detached) continue;
    const last=b.st.length-1;
    for(let k=0;k<=last;k+=4) {
      const w=b.beam(k/last),[x,,z]=b.P(k,w/2,0);
      add(x,z,w*.5+12);
    }
  }
  for(const o of list.values()) {
    if(o.kind!=='boat'||o===v||(o.hull&&!o.detached)) continue;
    const length=o.half||107;
    for(let i=-4;i<=4;i++) add(...point(o,i*length*.21),(o.beam||32)*.89+10);
  }
  return (x,z)=>{
    if(!water(x,z)) return false;
    if(world.bridge) {
      const {s,off}=span(x,z),sh=world.bridge.sh;
      if(off>-28 && off<sh.W+28 && (s<0 || s>sh.L || sh.soffit(s)<v.roof+12)) return false;
    }
    for(const [u,w,r] of obstacles) if((u-x)**2+(w-z)**2<r) return false;
    return true;
  };
}

// New exchanges use installed voices, so both languages work without
// requesting recordings that don't exist in the painting's audio library.
export const loanLines={
  'walker-3':['Go ahead. Keep close to the willows and let the procession pass. I’ll take the reins when you get down.',
    '骑去吧，靠柳树边走，让迎亲的队伍先过。你下马后我来接。'],
  'walker-b1':['You may. Give the chestnut a little rein on the open road. I’ll lead him back.',
    '可以。路宽的时候把缰绳放松些，我会把这匹栗色马牵回来。'],
  'walker-b2':['Take a turn in the saddle. Leave some room between us, or we’ll both be eating dust.',
    '你也骑一程吧。离我远些，不然咱们两个都得吃灰。'],
  'passer-1':['Yes. Go slowly through the gate. The echo of hooves can startle him.',
    '可以，过城门时慢一点。马蹄的回声会惊着它。'],
  'walker-1':['Of course. Walk him past the well before you run. The water carriers need room.',
    '好啊，过了井边再跑，给挑水的人留条路。'],
  'street-28':['Yes, take him out for a stretch. I’ll come for him when you dismount.',
    '好，骑出去遛一遛吧。你下马时我来牵它。'],
  'passer-3':['I’ll unhitch the ox. Push the wagon gently and listen for that squeaky wheel.',
    '我来卸下牛套。慢慢推，听听哪个车轮在响。'],
  'passer-2':['You can push it while the ox rests. Take the corners wide so the baskets stay put.',
    '让牛歇一歇，你来推吧。拐弯时绕大些，别把筐颠下来。'],
  'street-south-40':['Yes. Keep both hands on the bar and mind the timber sticking out in front.',
    '好，双手握稳车把，当心前面伸出来的木头。'],
  'street-south-41':['Please do. Watch the left basket, the lid has come loose.',
    '请帮我推一程吧。左边那个筐的盖子松了，留点神。'],
  'talker-3':['Take the helm. She rides low with all that grain, so stay in deep water.',
    '你来掌舵吧。粮食装得多，船吃水深，要往水深处走。'],
  boatman:['I’ll loose the line. Keep the cabin clear of the pier as you turn.',
    '我来解缆。转弯时小心，别让船篷碰到码头。'],
  'deck-20':['Take the ferry out. Watch the current near the arch. I’ll bring her back when you land.',
    '你来开渡船吧。桥洞附近水急，上岸后我来把船泊回去。'],
  'boat-porters-27':['The last bundle is aboard. You can steer now. Give the crew time to find their footing.',
    '最后一包货也上船了。你来掌舵，等伙计们站稳再走。']
};
