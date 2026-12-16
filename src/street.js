import {teaStall} from './tea.js';
import { skiff, oars } from './skiff.js';
import { animal } from './animals.js';
import { person, carterGrip } from './figures.js';

// Painted wood, woven straw and cloth. Figures use a 100-unit standing height,
// with +X forward, +Y up. The last UV component identifies a moving part.
const tau = 2 * Math.PI;
const ink = 0x382d27, wood = 0x795338, straw = 0xc3985d, rope = 0x976f46;
const hair = 0x312821, linen = 0xd1ba91, rust = 0x994f37;
const add = (a,b,k=1) => a.map((x,i) => x+k*b[i]);
const sub = (a,b) => add(a,b,-1);
const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x];
const unit = p => { const d = Math.hypot(...p)||1; return p.map(x=>x/d); };
const circle = (i,n) => [Math.cos(tau*i/n),Math.sin(tau*i/n)];

// Additional speakers placed beside a group painted as a single cutout.
// Offsets also identify the individual voices within each group.
export const companions={
  talkers:[-49], 'east-group':[-49], 'pole-pair':[-49],
  'landing-crowd':[-95,-46,47,92], 'shed-crowd':[-95,-46,47,92]
};

// Costumes follow the speaker as the camera moves through all three
// detail levels. Keys also cover companions and passing pedestrians.
// Named traders and clerks retain their cut and headwear at every distance.
export const tradeDress={
  grain:{'passer-3':6,'passer-5':6},
  bridge:{'passer-8':18,'deck-17':6,'boat-porters-22':1,'boat-porters-23':1,'boat-porters-25':1},
  gate:{'passer-6':6},tavern:{'passer-6':6,'listener-2':18},end:{'shed-crowd':6,'passer-1':18}
};
export const women={
  road:{'reed-binder':11,'basket-maker':12},
  willow:{'walker-2':12,'garland-maker':15},
  grain:{'passer-1':10,'passer-2':13,'passer-4':14},
  bridge:{'deck-5':16,'deck-9':13,'deck-13':10,'deck-18':14,'boat-porters-24':15,
    'street-29':12,'street-32':10,'street-34':11,'street-south-39':14,'passer-2':13,'passer-5':12,'passer-9':15},
  gate:{'traveller-4':11,'passer-2':13,'passer-4':10},
  tavern:{'tea-host':10,'shop-man':12,'listener-4':10,fan:13,'walker-4':15,'passer-1':11,'passer-3':14,'passer-8':13},
  end:{mother:14,aunt:13,vendor:11,'walker-shop':12,'walker-1':14,'shed-crowd-95':13,'shed-crowd47':11,'east-group-49':15,'passer-2':10,'passer-4':12}
};
// The two women at Zhao's counter share a single detail in the scroll.
// Additional country neighbours have no cut-outs in the comparison.
const residents={
  road:[['reed-binder',35881,157,.27],['basket-maker',36541,363,2.58]],
  tavern:[[teaStall.id,...teaStall.host]],
  willow:[['garland-maker',30254,1661,-1.86]],
  end:[['mother',1235,282,.65],['aunt',1298,285,2.55]]
};

export function sculpture(distant=false) {
  const vertices = [], indices = [];
  let part = 0;
  function face(color,a,b,c,d) {
    const base = vertices.length/8, normal = unit(cross(sub(b,a),sub(c,a)));
    for (const p of d ? [a,b,c,d] : [a,b,c]) vertices.push(...p,color,part,...normal);
    indices.push(base,base+1,base+2);
    if (d) indices.push(base,base+2,base+3);
  }
  function join(a,b,color,cap=true) {
    const n = a.length;
    for (let i=0;i<n;i++) {
      const j = (i+1)%n;
      face(color,a[i],a[j],b[j],b[i]);
      if (cap && i>0 && j) {
        face(color,a[0],a[j],a[i]);
        face(color,b[0],b[i],b[j]);
      }
    }
  }
  function rod(a,b,r,color,end=r,n=6) {
    const axis = unit(sub(b,a));
    const u = unit(cross(axis,Math.abs(axis[1])>.9 ? [1,0,0] : [0,1,0])), v = cross(axis,u);
    if (n<=4 && r<=3) {
      // Crossed, tapering strokes for the thinnest twigs and cord.
      for (const side of [u,v]) face(color,add(a,side,r),add(a,side,-r),add(b,side,-end),add(b,side,end));
      return;
    }
    if (distant) n=4;
    const ring = (p,w) => Array.from({length:n},(_,i)=>{
      const [x,y] = circle(i,n);
      return add(add(p,u,w*x),v,w*y);
    });
    join(ring(a,r),ring(b,end),color,n>=5 && r>=2);
  }
  function box(x,y,z,w,h,d,color) {
    const ring = t => [[x-w/2,t,z-d/2],[x-w/2,t,z+d/2],[x+w/2,t,z+d/2],[x+w/2,t,z-d/2]];
    join(ring(y-h/2),ring(y+h/2),color);
  }
  // Elliptical sections, e.g. the hem, waist, shoulders and neck of a robe.
  function form(x,y,z,sections,color,n=8) {
    if (distant) n=5;
    let prev;
    for (const [dy,w,d=w,dx=0] of sections) {
      const ring = Array.from({length:n},(_,i)=>{
        const [c,s] = circle(i,n);
        return [x+dx+c*w,y+dy,z-s*d];
      });
      if (prev) join(prev,ring,color,false);
      prev = ring;
    }
    for (let i=1;i<n-1;i++) face(color,prev[0],prev[i],prev[i+1]);
  }
  function oval(x,y,z,w,h,d,color,n=8) {
    if (distant) {
      if (w<2) return;
      form(x,y,z,[[-h,w*.55,d*.55],[0,w,d],[h,w*.53,d*.53]],color,5);
      return;
    }
    form(x,y,z,[[-h,w*.3,d*.3],[-h*.52,w*.86,d*.86],[0,w,d],[h*.65,w*.78,d*.78],[h,w*.32,d*.32]],color,n);
  }
  return {face,rod,box,form,oval,join,vertices,indices,distant, get part() { return part; }, moving(id) { part=id; }};
}

export function basket(m,x,y,z,r,h) {
  m.form(x,y,z,[[0,r*.72],[h,r]],straw,12);
  for (const t of m.distant?[.98]:[.06,.28,.5,.72,.98]) {
    const w = r*(.72+t*.28)+.5;
    m.rod([x,y+t*h-1,z],[x,y+t*h+.45,z],w,t===.98?wood:rope,w,12);
  }
  if (!m.distant) for (let i=0;i<8;i++) {
    const [a,b]=circle(i,8);
    m.rod([x+a*r*.72,y,z+b*r*.72],[x+a*r,y+h,z+b*r],.65,wood,.6,4);
  }
  m.rod([x,y+h,z],[x,y+h+.6,z],r*.91,ink,r*.91,12);
}

// Positions are measured from the axle along the cart's local +X axis.
// Parked carts have no team. Long logs need more room behind the tailboard.
const handcarts={
  logs:{bar:-115,worker:'timber-worker'},
  'basket-handcart':{bar:-87,worker:'basket-worker'},
  'covered-handcart':{bar:-87,worker:'basket-worker'}
};
const carters={'timber-worker':1,'basket-worker':3};
const barY=carterGrip.y;

function wagon(m,load) {
  const {rod,box,moving} = m;
  const team=handcarts[load];
  box(0,51,0,132,9,81,wood);
  if(team) {
    const x=team.bar;
    rod([x,barY,-34],[x,barY,34],1.85,wood,1.85,10);
    for(const side of [-1,1]) {
      rod([-24,48,side*33],[x,barY,side*28],3.2,wood,2.4);
      rod([x,barY,side*25],[x,barY,side*31],2.9,rope);
      for(const z of [12,20]) rod([x,barY,side*(z-1)],[x,barY,side*(z+1)],2.1,ink);
    }
  }
  rod([0,41,-56],[0,41,56],6,ink);
  for (const s of [-1,1]) {
    if(!team) box(69,49,32*s,171,5,5,wood);
    box(0,66,38*s,132,21,4,rope);
    for (let i=-60;i<=60;i+=30) box(i,67,40*s,4,27,5,wood);
    moving(4);
    const point=(i,r)=>{const [a,b]=circle(i,24);return [r*a,41+r*b,48*s];};
    for(let i=0;i<24;i++) {
      rod(point(i,38),point(i+1,38),3.5,ink,3.5,5);
      rod(point(i,36),point(i+1,36),2.6,wood,2.6,5);
      if(i%2===0) rod(point(0,0),point(i,36),2.2,wood,1.6,4);
    }
    rod([0,41,42*s],[0,41,55*s],8,rope,7);
    moving(0);
  }
  if(load==='logs') {
    for (let i=0;i<3;i++) for(let j=i;j<5;j++) {
      const z=14*(j-i/2-2), y=73+i*13;
      rod([-93-j,y,z],[88,y,z],7,wood,7,8);
      rod([-94-j,y,z],[-93-j,y,z],6,straw);
    }
  } else if(load==='baskets'||load==='basket-handcart') {
    for (const i of [-1,0,1]) for (const j of [-1,1]) basket(m,39*i,56,18*j,17,37);
  } else {
    box(0,94,0,119,49,70,straw);
    for (const s of [-1,1]) for(let i=-60;i<=60;i+=32) box(i,86,36*s,4,54,4,wood);
    rod([-64,108,0],[64,108,0],38,straw,38,14);
    for (let i=-64;i<=64;i+=32) rod([i,108,0],[i+3,108,0],39,wood,39,14);
    box(65,94,0,3,54,46,ink);
  }
}

function chair(m,festival) {
  const {box,rod,oval}=m;
  for(const a of [-1,1]) {
    box(0,74,a*24,205,4,4,wood);
    for (const b of [-1,1]) box(31*b,89,24*a,4,86,4,wood);
    box(0,88,a*23,62,77,2,festival?0x718071:rust);
    box(0,103,a*25,40,31,2,wood);
    box(0,103,a*26,35,26,1,0x4b3931);
    for (let k=-15;k<=15;k+=6) box(k,103,27*a,1.5,27,1.5,rope);
    box(32*a,88,0,3,78,44,rope);
    person(m,a===1?2:4,'',a*82,0,12);
  }
  box(0,50,0,72,7,55,wood);
  box(0,129,0,82,6,66,ink);
  m.form(0,131,0,[[0,48,38],[12,29,25],[20,6,6]],wood,8);
  oval(0,154,0,4,6,4,straw);
  if(festival) for(const s of [-1,1]) {
    for(const y of [51,55,82,122,126,131]) box(0,y,27*s,73,2.8,3,y===55||y===122?straw:rust);
    for(let j=-1;j<=1;j++) box(0,103+j*9,27*s,35,1.3,1.6,rope);
    for(const t of [-1,1]) {
      const x=t*34;
      rod([x,49,s*26],[x,130,s*26],2.2,ink);
      rod([x,74,s*25],[x,130,s*25],1.3,rope);
      oval(x,117,s*30,3,4.1,3,straw,7);
      rod([x,114,s*30],[x,97,s*30],1.5,rust,3);
      rod([x,130,s*28],[t*5,150,0],1.9,straw);
    }
  }
  if(festival) for(let i=0;i<18;i++) {
    const [x,z]=circle(i,18), tip=[x*36,161+i%5*3,z*29];
    rod([0,145,0],tip,1.6,0x59613a,.5);
    oval(...tip,5,6,5,i%3?0x777947:rust,5);
  }
}

// River barges have a broad middle, narrow ends and a sheer that rises at both ends.
function barge(m,covered) {
  const {rod,box,join}=m;
  const hull = (x,w,h) => [[x,h,-w],[x,0,-w*.74],[x,-22,0],[x,0,w*.74],[x,h,w]];
  let prev;
  for(let i=-7;i<=7;i++) {
    const t=i/7,w=89-62*t**4, h=63+32*t**4, ring=hull(i*42,w,h);
    if(prev) {
      join(prev,ring,i%2?0x785438:0x825b40,false);
      for(const j of [0,4]) rod(prev[j],ring[j],5,wood);
      m.face(rope,prev[0],prev[4],ring[4],ring[0]);
    }
    prev=ring;
  }
  for(const x of [-294,294]) box(x,39,0,5,104,52,wood);
  if(covered) {
    box(0,91,0,332,56,133,straw);
    rod([-174,115,0],[174,115,0],69,straw,69,14);
    for(let x=-174;x<=174;x+=29) rod([x,115,0],[x+4,115,0],71,wood,71,14);
  } else {
    for(let i=-3;i<=3;i++) for(const z of [-51,0,51]) {
      m.oval(i*54,88,z,30,27,25,(i+z)%2?straw:0xad8150);
      if(Math.abs(i)<3) m.oval(i*54+9,126,z,26,26,25,straw);
    }
    rod([-182,65,0],[-182,369,0],7,wood,4);
    rod([-230,312,-70],[-130,312,70],4,wood);
    for(const z of [-1,1]) {
      rod([-182,359,0],[184,68,z*66],1.9,wood);
      rod([-182,359,0],[-263,90,z*33],1.8,wood);
    }
  }
}

function tree(m,root,h,kind,random) {
  const {rod,face}=m, pine=kind==='pine', willow=kind==='willow';
  const bark=0x5b4533, moss=0x68663d, twig=0x4e4030;
  const at=(p,x,y,z)=>add(p,[x,y,z],h);
  let stem=root;
  for(let i=0;i<7;i++) {
    const [x,z]=circle(i,7);
    rod(at(root,0,.056,0),at(root,x*.092,-.006,z*.092),h*.028,bark,h*.006,5);
  }
  // Short, overlapping tapered limbs avoid gaps at each crook in the trunk.
  const drift=random()-.5;
  for(let i=0;i<6;i++) {
    const next=at(stem,drift*.056+.066*(random()-.5),i===0 ? .25 : .112,.074*(random()-.5));
    const radius=.043-i*.006;
    rod(stem,next,radius*h,bark,(radius-.006)*h,9);
    for(let k=0;k<7;k++) {
      const [dx,dz]=circle(k,7);
      const line=(p,r)=>at(p,dx*r,0,dz*r);
      rod(line(stem,radius*.95),line(next,(radius-.006)*.96),.0029*h,k%2?wood:ink,.0011*h,3);
    }
    stem=next;
    if(!i) continue;
    for(let branch=0;branch<3;branch++) {
      const angle=i*2.4+branch*tau/3+random()*.63;
      const reach=(.23+.16*random())*(1-.095*(i-1));
      const point=(p,a,l,y)=>at(p,l*Math.cos(a),y,l*Math.sin(a));
      const elbow=point(stem,angle,reach*.49,.07+.08*random());
      rod(stem,elbow,h*(.019-i*.002),bark,h*.007,6);
      for(const side of [-1,1]) {
        const angle2=angle+side*(.26+random()*.51);
        const tip=point(elbow,angle2,reach*.53,pine ? .035 : .06+.115*random());
        rod(elbow,tip,h*.008,bark,h*.0033,5);
        for(let j=0;j<4;j++) {
          const a=angle2+random()*2-1;
          const base=add(tip,sub(elbow,tip),random()*.66);
          const end=point(base,a,.045+.075*random(),pine ? .03 : random()*.092);
          rod(base,end,h*.0034,twig,h*.001,4);
          if(willow) {
            // Narrow leaf sprays, growing out of the twigs and trailing in arcs.
            for(let k=0;k<3;k++) {
              const length=.095+random()*.26, color=[0x707042,0x89905a,0x9c965e,0x686a43][Math.floor(random()*4)];
              let last=end;
              const dir=a+k*2;
              for(let l=1;l<=7;l++) {
                const f=l/7;
                const q=point(end,dir,.046*Math.sin(f*2.1),-length*f*f+.019*Math.sin(f*4));
                const w=.006*(1-.63*f);
                const wing=(p,r)=>point(p,dir+1.5,r,0);
                face(color,wing(last,-w),wing(last,w),wing(q,w*.64),wing(q,-w*.64));
                face(color,q,wing(last,w*.36),point(q,dir+l*3,.021,-.026));
                last=q;
              }
            }
          } else if(pine) {
            m.oval(...end,h*.072,h*.028,h*.064,j%2?0x515941:moss,6);
          } else {
            for(const k of [-1,1]) {
              const bud=point(end,a+k*.68,.045,random()*.058);
              rod(end,bud,.0018*h,twig,h*.0006,3);
              rod(bud,point(bud,a+k*.15,.038,.026),h*.0011,twig,h*.00035,3);
            }
          }
        }
      }
    }
  }
}

// The scroll compresses distant trees and overlaps neighbouring crowns.
// Move their roots clear of roofs, the plank approaches and walking lanes.
const roots = {
  'willow-e1':[7660,346,685], 'willow-e2':[7926,513,515], 'willow-e3':[8310,271,372],
  'city-tree':[5450,310,471], 'grove-m':[7760,-1170,338],
  'trees-w':[35520,207,617], 'trees-b':[35950,-192,546], 'tree-c':[36335,861,476],
  'trees-d':[36690,766,550], 'willow-mid':[30865,306,530],
  'willow-tl':[29300,1030,540], 'willow-top':[29630,1840,432],
  'willow-r1':[31660,-430,850], 'willow-r2':[32200,-505,720],
  'willow-n1':[29580,-805,625], 'willow-n2':[29990,-1120,690],
  'big-east-willow':[21570,-382,620],
  'far-willow':[19438,1950,316], 'big-pine':[1705,810,490]
};
const berths = {
  'grain-boat':[27985,-178,.99,2.13], 'boat-2':[28500,-405,.82,2.16],
  'boat-3':[29020,-926,.97,2.27], 'boat-left':[26430,265,.86,-.05]
};

const playable=new Set(['hero','courier','traveller','driver','mounted','oarsman','pilot','stern-pilot']);
function model(key,distant=false,variant=0) {
  const m=sculpture(distant);
  switch(key) {
    case 'saddle': animal(m,'horse','saddled');break;
    case 'stern-pilot': case 'pilot':
      if(key==='stern-pilot') {
        for(let j=0;j<5;j++) m.box(-17+10*j,-2,0,9.5,4,47,wood);
        for(const side of [-1,1]) m.rod([-20,-3,side*16],[28,-18,side*16],3,wood);
      }
      person(m,variant,'driver');
      m.rod([34,57,-24],[34,57,29],2.5,wood);
      m.moving(16);
      m.rod([34,57,27],[-103,-64,85],2.6,wood,3.1);
      m.rod([-80,-44,75],[-126,-84,93],5,wood,7);
      m.moving(0);
      break;
    case 'ferry': skiff(m);break;
    case 'mounted': case 'driver': case 'traveller': person(m,variant,key);break;
    case 'oarsman':
      person(m,variant,key,0,-6);
      // The rower faces the stern. Forward controls follow this orientation.
      for(let j=0;j<m.vertices.length;j+=8) {
        m.vertices[j]=13-m.vertices[j];m.vertices[j+2]*=-1;
        m.vertices[j+5]*=-1;m.vertices[j+7]*=-1;
        m.vertices[j+4]=Math.abs(m.vertices[j+4])===14?-m.vertices[j+4]:0;
      }
      oars(m);break;
    case 'labourer':
      person(m,1,'labourer');
      m.oval(-10,77,-10,12,12,19,straw);
      m.rod([-10,66,-9],[-10,89,-9],2,rope);
      break;
    case 'courier': case 'hero': case 'porter': person(m,variant,key); break;
    case 'seated': person(m,4,'seated'); break;
    case 'sedan': case 'festival': chair(m,key==='festival'); break;
    case 'timber-worker': case 'basket-worker':
      person(m,carters[key],'carter'); break;
    case 'cart': case 'logs': case 'covered-handcart': case 'basket-handcart': case 'baskets': case 'ox-wagon':
      wagon(m,key);
      if (key==='ox-wagon') {
        for (const side of [-1,1]) {
          m.rod([145,48,32*side],[176,95,30*side],3,wood);
          m.rod([176,95,23*side],[181,64,16*side],2,rope);
        }
        m.rod([176,95,-35],[176,95,35],4,wood);
      }
      break;
    case 'grain': case 'barge': barge(m,key==='barge'); break;
    case 'camel': case 'horse': case 'donkey': case 'ox': animal(m,key); break;
    case 'rider': animal(m,'horse',true); break;
    case 'fence':
      for(let x=-270;x<=270;x+=54) m.box(x,26,0,6,52,6,wood);
      for(const y of [18,47]) m.box(0,y,0,550,5,5,wood);
      break;
    case 'gateway':
      for(const x of [-98,98]) {
        m.box(x,142,0,10,284,10,wood);
        m.rod([x,277,0],[x,336,0],4,rust);
        for(const y of [145,202,259]) m.oval(x,y,0,16,21,16,rust);
      }
      for(const y of [273,295]) m.box(0,y,0,250,10,10,wood);
      for(let i=-3;i<=3;i++) m.box(i*26,247,0,22,52,4,i%2?straw:rust);
      break;
    default: person(m,key);
  }
  return m;
}

function subject(id,scene,variant) {
  if (berths[id]) return id==='grain-boat'?'grain':'barge';
  if (id==='moat-railing') return 'fence';
  if (id==='wine-gateway') return 'gateway';
  if (id.startsWith('sedan')) return scene==='willow'?'festival':'sedan';
  if (id==='timber-cart') return 'logs';
  if (id==='basket-cart') return 'basket-handcart';
  if (id==='far-bank-cart'||id==='ox-cart') return 'baskets';
  if (id==='cart' && scene==='gate') return 'ox-wagon';
  if (id.includes('cart')) return 'cart';
  if (id==='ox') return 'ox';
  if (id.includes('donkey')) return 'donkey';
  if (id.startsWith('camel')) return 'camel';
  if (id.startsWith('rider')||id==='horse') return 'rider';
  if (id.includes('horse')) return 'horse';
  if (id.includes('porter')) return id==='basket-porter'||id==='pole-porter'?'porter':'labourer';
  if (id==='seated'||id==='boatman') return 'seated';
  return variant%7;
}

// At shadow-map resolution a hand, a face or a wheel spoke is only a pixel.
// Keep the large moving masses and their joints in a much simpler mesh.
function silhouette(key,variant) {
  if(['ferry','oarsman','mounted'].includes(key)) return model(key,true,variant);
  const m=sculpture();
  function body(x,z) {
    m.box(x,55,z,19,50,28,ink);
    m.box(x,89,z,15,19,15,ink);
    for(const side of [-1,1]) {
      m.moving(side);
      m.box(x,18,z+side*6,9,36,9,ink);
    }
    m.moving(0);
  }
  if (['grain','barge'].includes(key)) m.box(0,64,0,465,130,136,ink);
  else if (['sedan','festival'].includes(key)) {
    m.box(0,94,0,68,95,53,ink);
    for(const s of [-1,1]) body(82*s,12);
  } else if (['cart','logs','covered-handcart','basket-handcart','baskets','ox-wagon'].includes(key)) {
    m.box(0,75,0,135,74,82,ink);
    for(const s of [-1,1]) m.box(0,37,46*s,68,74,8,ink);
  } else if (key==='gateway'||key==='fence') return model(key);
  else {
    body(0,0);
    if(key==='porter'||key==='hero'||key==='courier') {
      m.box(1,77,0,4,3,107,ink);
      for(const s of [-1,1]) { m.moving(3*s); m.box(1+12*s,33,52*s,28,25,28,ink); }
    }
  }
  return m;
}

// Trees live in world space so the same meshes also cast static shadows.
// Figures share local meshes across the scene.

export function buildStreet(S,scene,G,random,character=()=>'male') {
  const trees=[], trunks=[], cache=new Map();
  const goods=sculpture();
  // Rest each display directly on the fitted counter or tabletop.
  for (const m of S.models) {
    const shop=m.arch?.style==='shop'||m.id==='sun-tavern';
    if (!shop && m.kind!=='table') continue;
    const [a,b,,d]=m.foot.pts;
    const along=unit(sub(b,a)), back=unit(sub(d,a));
    const inset=shop ? -13 : Math.hypot(...sub(d,a))/2;
    const surface=shop ? m.foot.y+49 : m.arch.y[1];
    for (const side of [a,b]) for (let j=0;j<(shop?3:2);j++) {
      const offset=(side===a?1:-1)*(shop?18+j*23:10+j*12);
      const [x,z]=add(add(side,along,offset),back,inset);
      const r=shop?8.4:5.3, h=shop?22+j%2*7:12;
      goods.form(x,surface,z,[[0,r*.68],[h*.23,r],[h*.69,r],[h*.9,r*.5],[h,r*.5]],j%2?0x818067:wood);
      goods.rod([x,surface+h,z],[x,surface+h+2,z],r*.62,ink);
      if (shop) goods.rod([x,surface+h+2,z],[x,surface+h+5,z],r*.64,rust,r*.3);
    }
  }
  const displays = goods.indices.length ? G.mesh(goods.vertices,goods.indices) : null;
  const figures = S.trees.map((t,index)=>{
    const id=t.id,i=t.variant??index;
    const district=t.district??scene;
    if (t.sway) {
      const [x,z,h]=roots[id] || [t.p[0],t.p[2],Math.max(265,Math.min(598,t.anchor[1]*.85))];
      const kind=id.includes('willow')?'willow':id.includes('pine')||id==='grove-w'?'pine':'bare';
      const root=[x,S.bank,z];
      t.p=root;
      const forest=sculpture();
      tree(forest,root,h,kind,random);
      trees.push({mesh:G.mesh(forest.vertices,forest.indices),center:add(root,[0,.55*h,0]),radius:.83*h});
      trunks.push({root,r:h*.044+8});
      return null;
    }
    // Both bearers are part of the chair, with the poles aligned to their shoulders.
    if(id.startsWith('bearer-')) return null;
    const key=women[district]?.[id]??tradeDress[district]?.[id]??subject(id,district,i);
    if(berths[id]) {
      const [x,z,scale,angle]=berths[id];
      t.p=[x,0,z];
      return {key,scale,angle};
    }
    if(id==='wine-gateway') {
      const roof=S.models.find(m=>m.id==='wine-gate-roof');
      t.p=[(roof.pos[6]+roof.pos[9])/2,roof.arch.y[2],roof.pos[8]];
    }
    if(id==='boatman') t.p=[27850,53,41];
    if(district==='gate' && id==='rider') t.p=[8180,S.bank,-367];
    if(district==='gate' && id==='cart') t.p=[8540,S.bank,-238];
    if(district==='gate' && id==='porter-2') t.p=[8040,S.bank,-634];
    if(district==='willow' && id==='horse') t.p=[29882,S.bank,1635];
    if(district==='willow' && id==='pole-porter') t.p=[30230,S.bank,1525];
    if(id==='ox') t.p=[3525,S.bank,-507];
    // Keep the outer wheel and shafts clear of the tethered wine-shop horse.
    if(id==='timber-cart') t.p=[18158,S.bank,-683];
    if(id==='ox-cart') t.p=[3350,S.bank,-507];
    const angle=id.startsWith('listener') ? Math.atan2(383-t.p[2],3345-t.p[0]) :
      id==='storyteller'?-.65:id.includes('cart')||id==='ox'||key==='fence'||key==='gateway'?0:2.4+i*2.39;
    const ratio=key==='donkey' ? .74 : key==='camel' ? 1.1 : id==='boy' ? .73 : id==='boatman' ? .86 : 1;
    return {key,angle,scale:S.walker.height*.01*ratio};
  });

  function actor(key,pos,scale,angle,gait=0,walked=0,alpha=1,lean=0,swings=[0,0]) {
    const variant=playable.has(key) && character()==='female'?4:0;
    const id=variant?'female/'+key:key;
    if(!cache.has(id)) {
      const m=model(key,false,variant), small=model(key,true,variant);
      const mount=['camel','horse','donkey','ox','rider','saddle'].includes(key);
      const upload=f=>G.mesh(f.vertices,f.indices,false,false,f.surface);
      const mesh=upload(m);
      // Retain cuffs, folded sleeves and shoes when facial details and
      // individual stitches are already smaller than a screen pixel.
      let medium=mesh;
      if (typeof key==='number' || (mount && key!=='saddle') || carters[key]) {
        const mid=sculpture();
        mid.medium=true;
        if(mount) animal(mid,key==='rider'?'horse':key,key==='rider');
        else if(carters[key]) person(mid,carters[key],'carter');
        else person(mid,key);
        medium=upload(mid);
      }
      const low=upload(small);
      cache.set(id,{mesh,medium,small:low,mount,shadow:mount?low:upload(silhouette(key,variant))});
    }
    const c=Math.cos(angle)*scale,s=Math.sin(angle)*scale;
    const matrix=[c,0,s,0, lean*c,scale,lean*s,0, -s,0,c,0, ...pos,1];
    const width=({grain:560,barge:560,logs:188,'basket-handcart':155,baskets:155,cart:155,'ox-wagon':155,sedan:174,festival:174,
      'covered-handcart':155,ferry:266,saddle:148,camel:154,horse:148,donkey:144,ox:132,rider:148,porter:86,hero:86,courier:86,fence:0,gateway:0})[key]??39;
    const radius = Math.max(width*.9,key==='gateway'||key==='fence'?320:145)*scale;
    const carrying=key==='hero'||key==='courier'||key==='porter';
    const pedestrian=typeof key==='number'||carrying||key==='labourer'||!!carters[key]||key==='driver'||key==='traveller';
    const modelData=cache.get(id);
    const pose=[gait,walked/scale/41,...swings];
    return {...modelData,key,pedestrian,carrying,scale,center:[pos[0],pos[1]+60*scale,pos[2]],radius,matrix,pose,pos,alpha,sw:width*scale,angle};
  }
  // Build the worker or ox from the very same transform and odometer as
  // the wagon, including fades at the loop seam and reduced-motion views.
  function cartTeam(cart,walked,moving) {
    const team=handcarts[cart.key];
    if(!team && cart.key!=='ox-wagon') return null;
    const offset=team ? team.bar-carterGrip.x : 150;
    const {matrix:m,scale,angle,alpha}=cart;
    const pos=[m[12]+offset*m[0],m[13],m[14]+offset*m[2]];
    const step=24,phase=Math.PI*walked/(scale*step);
    const partner=actor(team?.worker??'ox',pos,scale,angle,moving?Math.sin(phase):0,walked,alpha);
    partner.cart=cart;
    if(team) {
      partner.passing=moving?Math.cos(phase):0;
      partner.push={step,pushing:true};
    }
    return partner;
  }
  const neighbors=(S.city?Object.keys(S.city.parts):[scene]).flatMap(district=>
    (residents[district]||[]).map(([id,x,z,angle])=>({id,district,pos:[x,S.bank,z],angle,key:women[district][id]})));
  return {trees,trunks,figures,actor,cartTeam,displays,neighbors};
}
