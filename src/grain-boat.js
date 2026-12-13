// The large boat at Rainbow Bridge. Local X runs from the bow to the stern,
// Y is height above water and negative Z is the side facing the painter.
import { sculpture, basket } from './street.js';
import { head, tunic, complexions, workingArm } from './figures.js';

const ink=0x392b23, tar=0x4c372a, oak=0x805337, elm=0x9b6946, buff=0xc69b65;
const ropeBrown=0x886039, woodDark=0x69442f;
const cord=0xb18a56, iron=0x453c32;
const planks=[0x916344,0x9f714f,0x956749,0x895d40,0xa77652];
const plus=(a,b,t=1)=>a.map((x,i)=>x+t*b[i]);
const minus=(a,b)=>plus(a,b,-1);
const mix=(a,b,t)=>plus(a,minus(b,a),t);
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0);
const unit=a=>a.map(v=>v/(Math.hypot(...a)||1));
const tau=Math.PI*2;
const up=[0,1,0];
const deck=68, roof=157, length=790;
const hinge=[203,104,0], mastLength=543, rake=49*Math.PI/180;
const winch=[546,roof,0];
const half=x=>56+52*Math.pow(Math.max(0,Math.sin(Math.PI*x/length)),.57)+9*x/length;
const sheer=x=>deck+12+19*(1-x/length)**9+73*(x/length)**11;

function chain(m,path,r,color,n=4) {
  for(let i=1;i<path.length;i++) m.rod(path[i-1],path[i],r,color,r,n);
}

function coil(m,x,y,z,r,count) {
  const pts=[];
  for(let i=0;i<=count*16;i++) {
    const a=tau*i/16, w=r-i*.145;
    pts.push([x+Math.cos(a)*w,y+1.25,z+Math.sin(a)*w*.84]);
  }
  chain(m,pts,1.28,cord);
}

function hull(m) {
  // Sloping strakes narrow to the keel. A deep wale and the inner bulwark
  // follow the sheer independently of the level working deck.
  const n=42;
  const point=(x,f,s)=>[x,-11+(sheer(x)+11)*f,s*(half(x)-19*(1-f)**2)];
  const rails=[.17,.31,.46,.61,.76,.89,1];
  for(const side of [-1,1]) {
    for(let i=0;i<n;i++) {
      const a=length*i/n, b=length*(i+1)/n;
      const p=(x,f)=>point(x,f,side);
      let last=0;
      for(const [j,f] of rails.entries()) {
        m.face(j===0?tar:planks[(j+Math.floor((i+j*3)/9))%5],p(a,last),p(b,last),p(b,f),p(a,f));
        const thick=j===1||j===5;
        m.rod(p(a,f),p(b,f),thick?3.3:.82,thick?tar:0x65402c,thick?3.3:.82,thick?6:4);
        last=f;
      }
      const edge=x=>[x,deck,side*half(x)];
      const top=x=>[x,sheer(x),side*half(x)];
      m.face(oak,edge(a),edge(b),top(b),top(a));
      m.rod(top(a),top(b),4,ink,4,7);
      m.rod(plus(top(a),up,2.6),plus(top(b),up,2.6),2.4,elm);
      if(i%2===1) {
        const foot=p(a,.22);
        m.rod(foot,plus(top(a),up,5),3.6,oak,3.6,6);
        for(const f of [.33,.8]) m.oval(...plus(p(a,f),[0,0,side],3.6),1.6,1.6,1.2,iron,4);
      }
    }
    // Short ladder-like fenders bound with straw at the rubbing strake.
    for(const x of [120,319,480,679]) {
      const z=side*(half(x)+6);
      const a=[x-8,10,z], b=[x,sheer(x)+5,z];
      m.rod(a,b,5.4,woodDark,5.4,7);
      for(let j=1;j<10;j++) m.rod(mix(a,b,j/11),mix(a,b,j/11+.04),6,j%4===0?tar:ropeBrown,6,7);
    }
  }
  for(const x of [0,length]) {
    const s=x===0?-1:1;
    for(let i=0;i<7;i++) {
      const a=point(x,i/7,-1), b=point(x,(i+1)/7,-1);
      m.face(planks[i%5],a,b,[x,b[1],-b[2]],[x,a[1],-a[2]]);
      m.rod(b,[x,b[1],-b[2]],i===6?4:1,tar);
    }
    for(const z of [-34,0,34]) m.box(x+2*s,sheer(x)/2,z,6,sheer(x)+6,8,tar);
  }
  // Individual cross planks over a dark seam layer.
  for(let i=0;i<n;i++) {
    const a=length*i/n, b=length*(i+1)/n;
    const corners=(x,h)=>[[x,h,-half(x)],[x,h,half(x)]];
    const [p,q]=corners(a,deck-.8),[r,s]=corners(b,deck-.8);
    m.face(tar,p,q,s,r);
    const [u,v]=corners(a+.55,deck),[w,t]=corners(b-.55,deck);
    m.face([0xb68a5e,0xb98e65,0xc29a6c,0xab7c53][i%4],u,v,t,w);
  }
  for(const x of [27,151,708,765]) for(const s of [-1,1]) {
    const z=s*(half(x)-14);
    m.box(x,86,z,9,40,9,tar);
    m.box(x,103,z,21,6,9,oak);
    for(let i=0;i<3;i++) m.rod([x,89+3*i,z],[x,91+3*i,z],7,cord);
  }
}

function steering(m) {
  // Through-bolts and a transverse beam on the inside of the bow.
  m.box(8,91,0,11,9,104,woodDark);
  for(const z of [-39,-20,0,20,39]) m.rod([-1,91,z],[-5,91,z],2.2,iron);
  coil(m,57,deck,-47,17,5);
  coil(m,160,deck,57,19,5);
  // Raised steering stage, tiller, rudder blade and stern steps.
  for(let i=0;i<4;i++) m.box(648+13*i,deck+5+i*5,0,13,10+10*i,72,oak);
  m.box(734,deck+19,0,108,38,116,woodDark);
  for(let i=0;i<8;i++) m.box(687+i*13.5,108,0,13,4,118,planks[i%5]);
  m.box(807,26,0,25,86,10,oak);
  m.rod([814,-11,0],[793,169,0],6,tar,5,8);
  m.rod([793,169,0],[684,154,-12],4,elm,3.5,8);
  for(let i=0;i<5;i++) m.rod([792,153+i*3,0],[792,155+i*3,0],6,cord);
}

function cabin(m) {
  const a=248, b=644;
  // Timber-framed bays with dark recesses, sliding screens and rolled blinds.
  m.box(446,106,0,392,76,100,0x372a23);
  for(const s of [-1,1]) {
    const z=64*s;
    for(let i=0;i<=6;i++) {
      const x=a+i*66;
      m.box(x,110,z,6,84,7,tar);
      m.box(x,128,z,8,6,10,elm);
      if(i===6) break;
      const shut=[0,2,3,5].includes(i);
      m.box(x+33,82,z,60,27,4,planks[i%5]);
      m.box(x+33,96,z,64,4,7,tar);
      if(shut) {
        m.box(x+33,116,z,60,35,3,0xc4a475);
        for(let k=1;k<=7;k++) m.box(x+k*8,116,z+s*2,2,36,2,oak);
        for(const y of [106,125]) m.box(x+33,y,z+s*3,61,2,2,woodDark);
      } else {
        for(let j=0;j<4;j++) m.rod([x+4,137-j*3,z],[x+62,137-j*3,z],1.9,buff);
      }
      // Slatted mat eaves leave a narrow walk on either side.
      for(let j=0;j<10;j++) {
        const u=x+j*6.6;
        const p=t=>[t,148,z], q=t=>[t,130,s*84];
        m.face(j%2?0xb9915f:0xc59e68,p(u),q(u),q(u+6.6),p(u+6.6));
        m.rod(p(u),q(u),.66,woodDark,.66,4);
      }
      m.rod([x,130,s*84],[x+66,130,s*84],2.3,woodDark);
      m.rod([x,112,z],[x,130,s*84],2,oak);
    }
    m.box(446,144,z,405,9,10,woodDark);
    // Sliding panel frames and projecting feet on the gangway.
    for(let j=0;j<6;j++) {
      const x=a+j*66;
      for (const h of [72,91]) m.box(x+33,h,z+3*s,62,2,3,woodDark);
      for (const u of [x+5,x+33,x+61]) m.box(u,82,z+3*s,2,18,3,woodDark);
      m.box(x,72,z,10,8,11,elm);
    }
    for(let j=0;j<6;j++) {
      const x=a+33+66*j;
      m.box(x,151,s*68,64,8,5,elm);
    }
  }
  // Solid roof planks support the crew. The centre passage is left clear
  // for the heel of the spar and the running rigging.
  m.box(446,149,0,403,10,139,tar);
  for(let i=0;i<27;i++) m.box(251+i*15,155,0,14.3,4,143,i%3?0xad8158:0xb78a5d);
  for(const x of [a,b]) {
    const sign=x===a?-1:1;
    for(const s of [-1,1]) {
      for(let j=0;j<4;j++) m.box(x,107,s*(24+j*11),5,78,10.5,planks[j]);
      m.box(x+sign*3,109,s*20,6,78,5,tar);
    }
    m.box(x+4*sign,141,0,7,9,127,tar);
    m.box(x+4*sign,73,0,7,7,45,elm);
  }
}

function deckGear(m) {
  // A pair of rolled mats tied down beside the roof walk.
  for(const x of [447,464]) {
    m.rod([x,165,-63],[x,165,-12],8.1,buff,8.1,10);
    for(const z of [-58,-23]) m.rod([x,165,z],[x,165,z+3],8.7,woodDark,8.7,10);
    m.rod([x,165,-63],[x,165,-64],4,tar);
  }
  // A ladder from the foredeck and lashings around the cabin.
  for(const z of [29,53]) m.rod([216,68,z],[245,164,z],2.6,woodDark);
  for(let j=1;j<=7;j++) {
    const t=j/7.5;
    m.rod([216+29*t,68+96*t,29],[216+29*t,68+96*t,53],2,elm);
  }
  for(const x of [264,390,524,632]) {
    for(const s of [-1,1]) {
      chain(m,[[x+11,72,s*(half(x)-4)],[x,130,s*86],[x,159,s*72],[x,159,0]],1.7,ropeBrown);
    }
  }
}

function rigFittings(m) {
  // Mast partners hold the pivot clear of the working deck.
  for(const s of [-1,1]) {
    const z=s*12;
    m.box(203,91,z,16,46,8,woodDark);
    m.rod([170,deck,z],[202,107,z],3.8,oak);
    m.rod([203,104,0],[203,104,z*1.65],4.6,iron);
  }
  m.box(203,72,0,71,7,38,tar);
  // Vertical windlass with crossed handspikes.
  const [x,y]=winch;
  m.rod(winch,[x,y+49,0],11,woodDark,10,12);
  for(let i=0;i<6;i++) m.rod([x,y+10+i*4,0],[x,y+13+i*4,0],12,cord,12,12);
  for(const h of [5,40,52]) m.rod([x,y+h,0],[x,y+h+4,0],14,tar,14,12);

  coil(m,477,roof,32,21,6);
  // Bundled poles and bags under a pair of lashings.
  for(let i=0;i<4;i++) m.rod([292,163,-58+6*i],[430,163,-58+6*i],3.2,i%2?buff:cord);
  for(const x of [319,399]) chain(m,[[x,roof,-65],[x,168,-61],[x,168,-36],[x,roof,-32]],1.4,tar);
  for(const x of [289,333,377]) {
    m.oval(x,170,44,23,14,17,x===333?0xb48a58:buff);
    m.rod([x,181,44],[x,186,44],3.8,woodDark,5);
  }
  basket(m,208,deck,-58,15,21);
  basket(m,675,deck,-49,14,26);
  basket(m,120,deck,46,12,18);
}

const robes=[0x64747a,0xcab995,0xa78160,0x9b694c,0x797961,0x635750];

// A sailor's hands are specified in boat space so both hands can follow
// the same pole. Bend the elbows down and out, keeping the grip fixed.
function arms(m,worker,hands) {
  const {at,coat,skin}=worker;
  for(const [i,hand] of hands.entries()) {
    const s=i?1:-1, shoulder=at(0,56,s*10);
    const delta=minus(hand,shoulder), axis=unit(delta);
    const bend=minus(at(-.2,-1,s*.7),at(0,0,0));
    const normal=unit(plus(bend,axis,-dot(axis,bend)));
    const elbow=plus(mix(shoulder,hand,.5),normal,Math.sqrt(Math.max(1,13.6**2-dot(delta,delta)/4)));
    workingArm(m,shoulder,elbow,hand,coat,skin);
  }
}

function sailor(m,shadow,faces,feet,angle,variant,lean,low=0) {
  const dir=[Math.cos(angle),0,Math.sin(angle)], side=[-dir[2],0,dir[0]];
  const coat=robes[variant%robes.length];
  const at=(x,h,z)=>plus(plus(plus(feet,up,h-low),dir,x+lean*Math.max(0,h-35)),side,z);
  const skin=complexions[variant%7], worker={at,coat,skin};
  const line=(a,b,r,col,end=r)=>m.rod(at(...a),at(...b),r,col,end);
  for(const s of [-1,1]) {
    const foot=at(s*9,3+low,s*7);
    const knee=at(s*6+low*.7,20+low*.44,s*7);
    const hip=at(0,35,s*5);
    m.rod(hip,knee,5.4,ink,4.3);
    m.rod(knee,foot,3.9,0x846b55,2.8);
    m.rod(plus(foot,dir,-3),plus(foot,dir,6),3,tar,2.5);
    shadow.rod(hip,foot,4,ink,3,4);
  }
  // Sailors use the same features and layered clothing as street figures,
  // in a shorter stance with their knees bent against the moving deck.
  const fit=(x,h,z)=>at(x*.8,h*.78,z*.8);
  tunic(m,fit,coat,32,variant,false);
  line([0,60,0],[0,68,0],3.25,skin);
  const style=variant===4||variant===8?'straw':variant===0?'wrap':variant===5?'cap':'bun';
  const place=(x,y,z)=>fit(x+1.9,82.6+y,z);
  head(faces.near,place,variant,style,true);
  head(faces.far,place,variant,style,false);
  shadow.rod(at(0,26,0),at(0,67,0),10,ink,8,5);
  return worker;
}

function crew(m,shadow,faces) {
  let count=0;
  function work(...args) {
    count++;
    return sailor(m,shadow,faces,...args);
  }
  const poles=[
    work([57,deck,-22],Math.PI,0,.42,6),
    work([87,deck,30],Math.PI,1,.35,8)
  ];
  const lookout=work([157,deck,-25],Math.PI,2,.19);
  const hauler=work([292,roof,-5],Math.PI,3,.4,6);
  const lineHand=work([420,roof,19],Math.PI,1,.24,4);
  const sailorAtWheel=work([508,roof,-21],Math.PI/2,5,.38,9);
  const far=work([569,roof,32],Math.PI,2,.27,6);
  const aft=work([591,roof,-24],Math.PI/2,4,.36,7);
  const helm=work([718,110,10],-Math.PI/2,1,.25,5);
  arms(m,helm,[[705,157,-10],[730,160,-7]]);
  // A pair of oars at the side walk. Hands, fulcrum and blade share a line.
  const rowers=[];
  for(const [x,s] of [[364,-1],[475,1]]) {
    const center=[x,deck,s*84];
    const rower=work(center,Math.PI/2*s,s>0?0:4,.26,12);
    const lock=[x+9,102,s*(half(x)+3)];
    m.rod([x+9,77,s*half(x)],lock,3,woodDark);
    rowers.push({x,s,lock,rower});
  }
  const bowHand=work([119,deck,-64],Math.PI,5,.49,17);
  arms(m,bowHand,[[97,94,-75],[100,93,-60]]);
  const watch=work([626,roof,22],Math.PI,0,.1);
  arms(m,watch,[watch.at(11,38,-13),watch.at(17,41,12)]);
  return {poles,lookout,hauler,lineHand,rowers,sailorAtWheel,far,aft,count};
}

function tackle(m,team,angle,targets,t,pressure) {
  const mast=[Math.sin(angle),Math.cos(angle),0];
  const spar=d=>plus(hinge,mast,d);
  m.rod(hinge,spar(mastLength),7.3,oak,3.6,10);
  for(const h of [30,46,204,340,479,515,535]) {
    const r=8.1-h*.006;
    m.rod(spar(h-4),spar(h+4),r,tar,r,8);
    m.rod(spar(h-2),spar(h+1),r+.55,cord,r+.55,8);
  }
  const top=spar(mastLength);
  m.oval(...top,5.5,5.5,5.5,tar,6);
  // Running lines drape between fastenings as the mast pivots.
  function line(a,b,sag,r=1.15,color=tar) {
    const path=Array.from({length:11},(_,i)=>plus(mix(a,b,i/10),up,-sag*Math.sin(Math.PI*i/10)));
    chain(m,path,r,color);
  }
  for(const s of [-1,1]) {
    const pulley=plus(spar(478),[0,0,s*6]);
    m.rod(spar(478),pulley,3.4,iron);
    m.oval(...pulley,3.8,6.2,3.8,woodDark,6);
    line(pulley,[151,95,s*(half(151)-14)],21);
    line(plus(spar(341),[0,0,s*4]),[390,159,s*70],17,1.2,woodDark);
    line(spar(514),[708,96,s*(half(708)-14)],22);
  }
  // The line being hauled runs through the sailors' hands to the drum.
  const pull=Math.sin(2.8*t)*3.4;
  const a=[271+pull,213,-6], b=[402+pull,213,9];
  line(spar(203),a,10,1.7,ropeBrown);
  line(a,b,4,1.7,ropeBrown);
  line(b,[540,181,10],5,1.7,ropeBrown);
  arms(m,team.hauler,[mix(a,b,.1),a]);
  arms(m,team.lineHand,[mix(b,[540,181,10],.085),b]);
  // Drive the handspikes through a short arc, with each pair of hands
  // constrained to a grip on the bar. The crew heave together.
  const turn=.17*Math.sin(t*2.8);
  const handle=d=>plus(winch,[d*Math.cos(turn),46,-d*Math.sin(turn)]);
  const crossbar=d=>plus(winch,[d*Math.sin(turn),49,d*Math.cos(turn)]);
  m.rod(handle(-54),handle(54),2.6,elm);
  m.rod(crossbar(-51),crossbar(51),2.5,elm);
  arms(m,team.sailorAtWheel,[handle(-46),handle(-24)]);
  arms(m,team.far,[crossbar(21),crossbar(42)]);
  arms(m,team.aft,[handle(54),handle(35)]);
  for(const {s,lock,rower} of team.rowers) {
    const phase=1.52*t+s*.54;
    const shaft=unit([.45+.31*Math.sin(phase),-.68-.1*Math.cos(phase),s*.87]);
    const grip=plus(lock,shaft,-17);
    const blade=plus(lock,shaft,227);
    m.rod(plus(lock,shaft,-38),blade,2.1,woodDark,2.6,7);
    m.rod(plus(lock,shaft,169),blade,3,oak,6.5,7);
    arms(m,rower,[plus(grip,shaft,-8*s),plus(grip,shaft,8*s)]);
  }
  const wave=Math.sin(t*3)*4;
  const {lookout}=team;
  arms(m,lookout,[lookout.at(19,59+wave, -14),lookout.at(9,78,12)]);
  // Two boatmen rotate their poles up to the underside of the arch.
  // The lower grip stays planted. The forward hand follows the shaft.
  for(const [i,worker] of team.poles.entries()) {
    const base=worker.at(13,54,-4);
    const rest=unit([-.87,.36+.06*Math.sin(t+i),i?.31:-.38]);
    const reach=minus(targets[i],base), k=pressure[i];
    const axis=unit(mix(rest,unit(reach),k));
    const span=213+(Math.hypot(...reach)-213)*k;
    const tip=plus(base,axis,span);
    m.rod(plus(tip,axis,-(i?302:279)),tip,2.6,elm,2.1,7);
    m.rod(plus(tip,axis,-6),tip,2.5,iron,2.5,6);
    arms(m,worker,[plus(base,axis,-6),plus(base,axis,9)]);
  }
}

// Fit a straight keel between the ends of the painted waterline. The
// near edge in the scroll includes the curve of the hull in perspective.
export function buildGrainBoat(G,spec,map,castHull=true,blender=null) {
  const unproject=([u,v])=>{const z=(map.c-v)/map.s;return [u-map.a*z,0,z];};
  const bow=unproject(spec.waterline[0]), stern=unproject(spec.waterline.at(-1));
  const along=unit(minus(stern,bow)), across=[-along[2],0,along[0]];
  const origin=plus(bow,across,half(0));
  const frame=[...along,0,...up,0,...across,0,...origin,1];
  const world=([x,y,z])=>plus(plus(plus(origin,along,x),up,y),across,z);
  const axis=[along[0],along[2]], perp=[across[0],across[2]];
  const beam=t=>2*half(t*length);
  const P=(k,w,y)=>world([k/56*length,y,w-beam(k/56)/2]);
  const st=Array.from({length:57},(_,k)=>{
    const t=k/56, [x,,z]=P(k,0,0);
    return {x,z,t,h:sheer(t*length)};
  });
  const m=sculpture(), shadow=sculpture();
  if (!blender) { hull(m); cabin(m); }
  steering(m); deckGear(m); rigFittings(m);
  const faces={near:sculpture(),far:sculpture(true)};
  const team=crew(m,shadow,faces);
  const faceMesh=f=>G.mesh(f.vertices,f.indices,false,false,f.surface);
  const heads=faceMesh(faces.near), smallHeads=faceMesh(faces.far);
  if (castHull) {
    // Inset the silhouette below the planks so it shades the water and
    // the narrow side walk without darkening the roof or the deck.
    shadow.box(445,109,0,386,76,119,tar);
    for (let i=0; i<12; i++) {
      const x=(i+.5)*length/12;
      shadow.box(x,31,0,length/12,62,2*half(x)-17,tar);
    }
  }
  const mesh=G.mesh(m.vertices,m.indices,false,false,m.surface);
  // Only the lines, spar, working poles and moving arms need new positions.
  // Their topology stays the same for the whole sequence.
  let rig;
  function update(t,lowering,targets,pressure) {
    const angle=rake*lowering;
    const gear=sculpture();
    tackle(gear,team,angle,targets,t,pressure);
    if (!rig) rig=G.mesh(gear.vertices,gear.indices,true,false,gear.surface);
    else G.update(rig,gear.vertices);
    return rig;
  }
  const shade={corners:[[0,-1],[length,-1],[0,1],[length,1]].map(([x,s])=>world([x,.5,s*103]))};
  return {frame,mesh,blender,heads,smallHeads,update,crewCount:team.count,shadow:G.mesh(shadow.vertices,shadow.indices),
    axis,perp,mid:world([length/2,0,0]),P,beam,st,shade,len:length,
    mb:world(hinge),top:world(plus(hinge,[Math.sin(rake),Math.cos(rake),0],mastLength)),
    masthead:k=>world(plus(hinge,[Math.sin(rake*k),Math.cos(rake*k),0],mastLength))};
}
