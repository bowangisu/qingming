// Working animals in the same 100-unit human scale as the street figures.
// Profiles run from rump to chest (+X), and from the sole to the hip (+Y).
import { surface, sweep, tint, person } from './figures.js';

const mane=0x2c211e, hide=0x4c3022, horn=0xe2c99a, brass=0xc39148, cord=0xa87c4c;
const coats={horse:0xa05a35,donkey:0x796e62,camel:0xc18b50,ox:0x664633};
const tau=Math.PI*2;
const blend=(a,b,t)=>[16,8,0].reduce((c,k)=>c+(Math.round(((a>>k)&255)*(1-t)+((b>>k)&255)*t)<<k),0);
const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i/n,i));

// Interpolate section centres and radii together so knees, poll and muzzle
// retain their landmarks when distant meshes skip the intermediate sections.
function refine(rows) {
  return rows.flatMap((a,i)=>{
    const b=rows[i+1];
    if(!b) return [a];
    const l=rows[i-1]||a,r=rows[i+2]||b;
    return [a,a.map((v,k)=>(9*(v+b[k])-l[k]-r[k])/16)];
  });
}

export function animal(m,type,rider=false) {
  const camel=type==='camel', ox=type==='ox', donkey=type==='donkey';
  const far=m.distant, fine=!far&&!m.medium, coat=coats[type];
  const strands=camel?0x85512c:mane, n=far?8:fine?24:14;
  // 6 and 7 are short and long hair. 3 is also used for matte leather.
  const fur=camel?7:6;
  m.moving(13);
  function loft(rows,fn,material=fur,count=n,rounded=fine) {
    m.finish=material;
    surface(m,(rounded?refine(rows):rows).map(row=>series(count,t=>
      fn(row,Math.cos(t*tau),Math.sin(t*tau)))));
  }
  function line(points,color,mat=3,steps=5) {
    m.finish=mat;
    sweep(m,points.map(([x,y,z,r])=>[[x,y,z],r]),color,far?4:steps);
  }
  function oval(x,y,z,a,b,d,color,mat=3) {
    loft([[-1,.03],[-.7,.72],[0,1],[.7,.72],[1,.03]],([h,w],c,s)=>
      [[x+a*w*c,y+b*h,z-d*w*s],color],mat,far?5:fine?12:8,false);
  }
  // Top line, belly line, half breadth and extra height along the spine.
  const body=camel ? [
    [-52,92,87,2,0],[-49,104,77,11,0],[-43,111,70,17,1],[-35,113,69,20,7],
    [-27,113,70,21,19],[-21,112,69,21,24],[-15,111,67,22,21],[-7,110,66,23,6],
    [1,110,65,23,2],[9,111,65,22,10],[16,112,66,21,23],[22,111,68,21,26],
    [29,109,68,20,19],[37,104,70,18,5],[44,98,73,13,0],[49,90,80,6,0],[50,86,84,1,0]
  ] : [
    [-52,78,70,3,0],[-50,86,65,11,0],[-45,91,60,16,0],[-37,94,57,19,0],
    [-28,94,56,19,0],[-18,91,56,18,0],[-9,89,53,20,0],[2,89,50,21,0],
    [13,91,49,21,0],[22,94,49,20,0],[30,96,50,19,0],[39,91,53,17,0],
    [46,82,60,12,0],[49,74,66,7,0],[50,71,70,1,0]
  ];
  const height=camel?90:73;
  loft(body,([x,top,base,w,ridge],c,s)=>{
    const hump=Math.max(0,c)**3;
    const y=(top+base+(top-base)*c)/2+ridge*hump;
    const z=s*(w+(ox?2:0))*(1-.09*c);
    let pigment=blend(coat,donkey?0xeee1be:camel?0xedd2a3:0xc89166,Math.max(0,-c)**3*.83);
    if(camel) pigment=blend(pigment,strands,hump*ridge*.033);
    return [[x,y,z],tint(pigment,.92+.13*c+.06*Math.sin(x*.14))];
  },fur,far?10:fine?36:20);

  // The fore knee bends back and the stifle projects forward over the hock.
  // Each row measures height, fore/aft centre and the two cross-section radii.
  for(const side of [-1,1]) for(const front of [true,false]) {
    m.moving(side*((camel?10:8)+(front?0:1)));
    const anchor=front?32:-36;
    const lift=camel?1.28:1;
    const limb=front?[
      [4,1,2.7,2.6],[8,-.5,2.3,2.2],[11,-1,3.2,2.8],[14,-1,2.55,2.25],
      [24,-.5,2.3,2.1],[30,0,3.22,2.9],[33,0,3.56,3.05],[36,0,3,2.7],
      [44,-.7,5.2,4],[51,-1.7,6.7,5.3],[57,-2.1,8.3,6],[67,0,12,8],
      [76,1,11,8.6],[85,0,7.1,5.1],[90,-1,1,1]
    ]:[
      [4,1,2.86,2.4],[8,-.5,2.4,2.05],[11,-1.5,3.13,2.9],[14,-1,2.51,2.3],
      [26,-2,2.46,2.3],[32,-3,3.72,3],[35,-3.7,4.1,3.12],[38,-2.3,3.92,3.14],
      [44,1,6.78,4.2],[51,4.2,8.5,5.8],[58,4.6,11,7.8],[66,2,14,9.6],
      [75,0,14.3,10],[85,0,10,7],[90,1,3,2.5]
    ];
    const track=side*(ox?12:10.6);
    const start=m.vertices.length;
    loft(limb,([h,dx,r,w],c,s)=>{
      const dark=camel?0x77492e:donkey?0xc4b496:0x372621;
      let color=blend(coat,dark,Math.min(1,Math.max(0,(47-h)/27)));
      if(!camel&&!ox&&!donkey && ((!front&&side<0)||(front&&side>0))) {
        color=blend(color,0xd8bf99,Math.min(1,Math.max(0,(16+3*c+2*s-h)/4)));
      }
      const muscle=1+(ox?.21:0)-(camel?.09:0);
      return [[anchor+dx+c*r*muscle,h*lift,track-s*w*muscle],
        tint(color,.90-.1*side*s+.065*c-.08*Math.cos(h*.56))];
    },fur,far?6:fine?16:10);
    // Soften the seam where the upper limb blends into the flank.
    for(let j=start;j<m.vertices.length;j+=8) {
      const y=m.vertices[j+1]/lift;
      const f=.78*Math.min(1,Math.max(0,(y-50)/18));
      const nx=m.vertices[j+5]*(1-f),ny=m.vertices[j+6]*(1-f)+f*(y-74)*.041;
      const nz=m.vertices[j+7]*(1-f)+f*side;
      const k=Math.hypot(nx,ny,nz)||1;
      m.vertices[j+5]=nx/k; m.vertices[j+6]=ny/k; m.vertices[j+7]=nz/k;
    }
    // Padded, paired toes for camels, split hooves for oxen, solid horn for equids.
    const split=camel||ox;
    for(const toe of split?[-1,1]:[0]) {
      const foot=camel?[[0,2,5.9,2.15],[1.2,2.1,6.3,2.45],[2.3,1.9,5.5,2.25],[4.8,.5,3,1.9],[7,0,1,1]]:
        [[0,2.3,4.7,3.75],[.65,2.3,4.86,3.9],[2,2,4.4,3.68],[4.85,1,3.34,3.18],[6,.85,2.58,2.4]];
      loft(foot,([h,dx,r,w],c,s)=>[[anchor+dx+r*c,h,track+toe*(camel?1.9:1.73)-s*w*(ox?.53:1)],
        tint(camel?0x523726:0x3b302a,.73+h*.077)],3,far?6:12,false);
    }
  }
  m.moving(13);
  // The camel's throat hangs low before rising into a narrow, recurved neck.
  const neck=camel?[
    [70,40,2,3],[73,44,10,9],[77,47,14,12],[84,49,18,14],[91,52,17,14],
    [99,57,13,11],[110,61,10,9],[122,62,8.5,7.5],[133,61,8,7.3],[141,60,7,6.4],[146,61,4,4]
  ]:ox?[[48,40,2,2],[55,41,7,7],[63,43,13,12],[73,43,17,15],[83,43,14,13],[91,43,9,8],[94,45,3,3]]:
    [[55,36,3,4],[60,39,9,9],[69,39,13,13],[78,38,17,15],[87,38,18.6,14],
    [95,40,16.8,11.6],[102,43,15.6,9.8],[109,47,12,8.3],[114,51,9,7.3],[118,54,6,5.6],[120,55,2,2]];
  loft(neck,([y,x,r,w],c,s)=>[[x+r*c,y,-w*s],
    tint(coat,.93-.09*c+.09*Math.cos(y*.12+c*2))]);
  // Tail switch and overlapping locks. All widths taper to hair tips.
  m.moving(12);
  const root=camel?101:84;
  const tail=donkey||ox||camel;
  line([[-44,root,0,4],[-52,root-4,0,tail?2:4.6],[-56,root-16,0,tail?1.3:5],
    [-58,root-38,1,tail?1.4:4.3],[-56,root-54,2,3.4],[-54,root-66,3,.2]],tail?coat:mane,7,10);
  if(!far) for(let i=0;i<(fine?20:7);i++) {
    const a=i*2.4,c=Math.cos(a),s=Math.sin(a), drop=tail?37:5;
    line([[-(tail?58:51),root-drop,tail?1:0,1.9],[-58+c*3,root-43,s*3,1.75],
      [-57+c*4,root-56,2+s*4,1.34],[-55+c*5,root-63-8*Math.sin(i*7),3+s*5,.07]],
      tint(strands,1+.28*c),7);
  }
  m.moving(13);
  if(!ox&&!camel) {
    line([[18,92,0,3],[25,98,0,4],[34,109,0,4],[43,117,0,3.7],[53,120,0,3]],mane,7,9);
    for(const [t,i] of series(far?8:fine?62:18,(t,i)=>[t,i])) {
      const x=19+35*t, y=94+26*Math.sin(t*1.57)+.53*Math.cos(i*13), side=i%2?1:-1;
      const length=donkey?5:13+2.6*Math.sin(i*1.93)+1.9*Math.cos(i*.81);
      line([[x,y,0,2.3],[x-1,y+3,side*2,2.25],
        [x-3,y+(donkey?5:-2),side*(donkey?1:6),2.45],
        [x-6+Math.cos(i*7),y+(donkey?6+Math.sin(i): -length),side*(donkey?1:11-3*t),.12]],tint(mane,1+.23*Math.sin(i*8)),7);
    }
  }
  if(!camel&&!ox&&!donkey&&fine) {
    // Flyaway hair follows the crest and breaks up the lower mane edge.
    for(let i=0;i<94;i++) {
      const t=i/94,x=21+32*t,y=94+26*Math.sin(t*1.57),s=i%2?1:-1;
      line([[x,y+1,s*2,.75],[x-1,y-2,s*7,.64],
        [x-4,y-10,s*(10-2*t),.47],[x-6,y-17+3*Math.sin(i*4),s*(12-2*t),.04]],tint(mane,1.29+.43*Math.cos(i*3)),7,4);
    }
  }
  if(camel&&!far) {
    // Stagger the fringe under the jaw. Embed roots within the throat,
    // then comb the tips downwards with a little uneven lateral spread.
    const locks=fine?192:54;
    for(let i=0;i<locks;i++) {
      const t=(i+.5)/locks, y=87+53*t;
      const z=5.8*Math.sin(i*2.4), depth=Math.cos(i*1.73);
      const x=68+3.4*Math.sin(t*3.14)-.09*z*z;
      const r=fine?.77:1.22;
      line([[x-7,y,z*.64,r],[x-1.6,y-4,z,r],[x+.7+depth,y-9,z,r*.88],
        [x+1.1+depth,y-14,z+.4,r*.62],[x+depth*1.8,y-19+4*Math.sin(i*3.5),z+depth,.04]],
        tint(strands,1.06+.24*Math.sin(i*4.1)),7,4);
    }
    for(const x of [-21,22]) for(let i=-8;i<=8;i++) {
      const y=(x<0?135:136)-i*i*.084;
      line([[x+i,y-7,0,2.1],[x+i,y,0,1.23],[x+i-2,y+1.5+1.2*Math.sin(i*3.7),1,.05]],strands,7);
    }
  }

  // Work in a tilted frame along the nasal bone. One set of coordinates
  // locates facial markings, eyelids, bit and noseband on the same profile.
  const angle=camel?.18:ox?1.01:donkey?.79:.91;
  const co=Math.cos(angle),sn=Math.sin(angle);
  const origin=camel?[64,141]:ox?[53,82]:[56,111];
  const head=(d,h,z)=>[origin[0]+d*co+h*sn,origin[1]-d*sn+h*co,z];
  const trace=(points,color,mat=3,rings=5)=>line(points.map(([d,h,z,r])=>[...head(d,h,z),r]),color,mat,rings);
  const length=camel?21:ox?22:donkey?24:27;
  const face=camel?[
    [-9,0,1,1],[-7,0,6.6,6],[-3,0,8.6,7],[2,-.3,8.8,7.1],[6,-1,7.3,6.2],
    [10,-1.2,5.9,5.1],[15,-.5,5.4,5.1],[19,.2,4.9,5.3],[21,.6,4.3,4.6],[22,.7,2.5,3.3],[22.4,.7,.2,.2]
  ]:[
    [-10,1,1,1],[-8,0,6.2,6],[-4,-1,10,8.2],[1,-1.4,11.6,8.9],[6,-1.35,10.6,8.25],
    [10,-.65,8.4,6.6],[14,0,6.85,5.45],[19,0,6.2,5.18],[23,0,6.48,5.96],
    [26,.18,5.98,5.67],[28,.4,4.23,4.6],[29,.7,2.04,2.76],[29.2,.7,.1,.2]
  ].map(([d,h,r,w])=>[d*length/27,h,r*(ox?1.08:1),w*(ox?1.25:1)]);
  const muzzle=donkey?0xe5d2ad:camel?0x94633f:ox?0xbfa48a:0x443635;
  loft(face,([d,h,r,w],c,s)=>{
    let pigment=blend(coat,muzzle,Math.max(0,Math.min(1,(d/length-.62)*3.4)));
    if(!donkey&&!ox&&!camel&&d>1&&d<24) {
      const stripe=Math.max(0,1-(1-c)*(d<9?14:57));
      pigment=blend(pigment,0xeed9b7,stripe);
    }
    return [head(d,h+r*c,w*s),tint(pigment,.94+.12*c)];
  },fur,far?10:fine?36:20);
  const bit=length*.77;
  for(const s of [-1,1]) {
    const [ex,ey]=head(-5,camel?5:7,0);
    const ear=donkey?16:camel?6:ox?5:9, tilt=ox?12:camel?5:donkey?6:3;
    loft([[0,2.25],[.32,3.05],[.67,2.29],[.9,1.18],[1,.13]],([t,w],c,v)=>
      [[ex-(3+s*2.4)*t+c*w*.66,ey+t*ear,s*(5+t*tilt)-v*w],
        c>.33&&t>.22?tint(0x754433,.96-.4*c):tint(coat,1-.6*t*t)],fur,far?6:12);
    if(ox) line([[ex,ey,s*8,4],[ex-3,ey+2,s*16,3.2],[ex-5,ey+7,s*22,2],
      [ex,ey+13,s*24,.25]],horn,3,10);
    const z=(camel?6.93:ox?10.92:8.38)*s, eye=camel?1.3:3;
    oval(...head(3,eye,z),1.94,1.33,.89,0x211816);
    if(!far) {
      oval(...head(3,eye,z+s*.54),1.38,1.14,.51,0x110e0c);
      oval(...head(2.91,eye+.46,z+s*1.02),.31,.26,.16,0xffedcc);
      trace([[.6,eye-.9,z*.99,.18],[1.9,eye+.65,z*1.05,.48],
        [3.1,eye+1.44,z*1.02,.61],[4.4,eye+1.42,z,.48],[5.5,eye+.62,z*.94,.13]],mane);
      trace([[.7,eye-.87,z,.21],[2.8,eye-1.4,z*1.02,.38],[5.15,eye+.22,z,.13]],tint(coat,.68));
      const nose=length-2, nz=s*(camel?4.7:ox?6.85:5.32);
      trace([[nose-2,2.4,nz*.96,.5],[nose,1.84,nz,.99],[nose+1.45,.13,nz,.27]],0x211813);
      trace([[nose-2.3,2.75,nz,.22],[nose,2.75,nz,.36],[nose+1.9,1,nz,.18]],tint(muzzle,1.17));
      trace([[length-6,-3,nz*.93,.13],[length-2,-2.8,nz*.99,.31],
        [length,-2.3,nz*.87,.23],[length+1,-2,0,.19]],0x2c1b17);
      // Headstall, cheekpieces and brass rings at the corners of the mouth.
      trace([[-6,7,s*5,.72],[-5,2,z*1.03,.69],[-4,-2,z*1.06,.8],
        [5,-3,z*1.08,.72],[bit,-3,s*6,.62]],hide);
      oval(...head(-4,-1.8,z*1.1),1.03,1.03,.56,brass);
      oval(...head(bit,-3,s*6),1.26,1.26,.49,brass);
    }
    if(!ox) {
      const [x,y]=head(bit,-3,0);
      const [tx,ty,tz]=rider?[21,108,9]:[9,height+20,17];
      const segments=far?4:16;
      line(Array.from({length:segments+1},(_,i)=>{
        const t=i/segments,sag=4*t*(1-t);
        return [x+(tx-x)*t,y+(ty-y)*t-sag*(camel?15:11),
          s*(6+(tz-6)*t+sag*(rider?11:8)),.5];
      }),rider?hide:cord);
    }
  }
  const strap=series(far?10:24,t=>[bit,Math.cos(t*tau)*(camel?5.7:6.65)-.1,Math.sin(t*tau)*(ox?7.1:5.7),.85]);
  trace([...strap,strap[0]],hide);
  if(!camel&&!ox&&!far) for(let i=-4;i<=4;i++) {
    trace([[-7,6,i,1.68],[-3,10,i*.84,1.4],[2,10.7,i*.82,1.05],[5+2*Math.sin(i),9.6,i*.67,.05]],mane,7);
  }

  // A shaped saddlecloth, narrow contrasting selvedge and load-bearing girth.
  const pad=camel?114:94;
  if(!ox) {
    for(const s of [-1,1]) {
      const drape=[[0,0],[11,-1],[18,-6],[21,-14],[22,-22],[22.5,-28],[22.6,-29],[22.8,-31],[23,-32]];
      const edge=(x,y,z)=>[x,pad+y+.005*x*x,s*(z-.007*x*x)];
      m.finish=1;
      const patch=drape.map(([z,y])=>[-23,-21,-19,-10,0,10,19,21,23].map(x=>
        [edge(x,y,z),Math.abs(x)===21||y===-29?0xd4aa69:y===-32||Math.abs(x)===23?hide:donkey?0x535a56:0x863e2c]));
      surface(m,s===1?patch.reverse():patch,false);
      line([[15,pad-5,16*s,1.5],[15,pad-18,21.7*s,1.55],[15,pad-32,22*s,1.57],
        [15,height-19,14*s,1.5],[15,height-25,0,1.5]],hide);
      if(rider) {
        line([[0,96,15*s,1.2],[6,89,22*s,1.25],[10,74,23*s,1]],hide);
        line([[10,74,23*s,.76],[5,69,23*s,.71],[6,68,23*s,.74],[15,68,23*s,.77],[15,70,23*s,.72],[10,74,23*s,.76]],brass);
      } else {
        const bag=camel?0xbb925f:donkey?0x57524a:0x756044;
        const y=pad-17;
        // Soft-sided panniers and a rolled cloth lashed over the top.
        loft([[-13,13,3],[-11,19,7],[-5,20,9],[4,19,9],[9,18,7],[11,14,2],[11.1,1,.2]],
          ([dy,w,b],c,v)=>[[w*c,y+dy,26*s-b*v],tint(bag,.94+dy*.013+.04*Math.sin(13*c))],1,far?8:18,false);
        line([[-19,y+12,24*s,4.6],[-15,y+12,24*s,5.2],[14,y+12,24*s,5.2],[19,y+12,24*s,4.6]],camel?0x896041:0xa58c68,1,12);
        for(const x of [-11,11]) {
          line([[x,pad-1,14*s,.98],[x,y+17,24*s,.95],[x,y+14,29*s,.86],
            [x,y+3,34*s,1],[x,y-6,34*s,1],[x,y-12,31*s,.9],[x,y-13,25*s,.85]],cord);
          if(!far) oval(x,y+7,32.6*s,1.52,1.44,.83,hide);
        }
      }
    }
    if(rider) {
      oval(0,95,0,17,4.5,16,hide);
      if(rider!=='saddled') person(m,1,'rider',0,55,0);
    }
  }
  if(camel||ox) {
    const x=camel?61:44,y=camel?92:51;
    for(const s of [-1,1]) line(camel?[[47,108,0,1.25],[51,105,s*10,1.2],[60,101,s*12,1.18],
      [69,98,s*9,1.2],[73,96,0,1.22]]:[[x-14,y+14,s*10,1.24],[x,y+5,s*12,1.2],[x+5,y,0,1.18]],hide);
    if(camel) line([[73,96,0,.75],[74,89,0,.75]],hide);
    oval(camel?74:x+5,y-2,0,2.37,2.8,2.37,brass);
    oval(camel?74:x+5,y-4.5,0,2.9,.76,2.9,0x71411c);
  }
  m.moving(0);
}

// Joint ids ±8/9 identify front/rear legs, ±10/11 their taller camel
// equivalents. 12 follows the tail and 13 carries the body and tack.
// Compute each foot once for the visible mesh, shadow map and contact patch.
export function poseAnimal(actor,distance,walking,variation) {
  const phase=distance/58+variation;
  const step=actor.step=new Float32Array(8);
  actor.pose=[0,walking?1.7*Math.sin(2*tau*phase):0,walking?5.4*Math.sin(tau*phase):0,variation];
  if(!walking) return;
  for(let i=0;i<4;i++) {
    const clock=phase+i*.25;
    const t=clock-Math.floor(clock);
    // During stance the planted foot tracks the road at exactly walking speed.
    const swing=Math.max(0,(t-.59)/.41);
    step[2*i]=58*(.295-t+swing*swing*(3-2*swing));
    step[2*i+1]=Math.sin(Math.PI*swing);
  }
}

export function contacts(a) {
  const points=[];
  for(let i=0;i<4;i++) {
    const x=(i%2?34:-34)+a.step[i*2],z=(i<2?-1:1)*(a.key==='ox'?12:10.6);
    const m=a.matrix, lift=a.step[i*2+1];
    points.push({pos:[m[12]+m[0]*x+m[8]*z,m[13],m[14]+m[2]*x+m[10]*z],
      width:(a.key==='camel'?23:19)*a.scale*(1-.85*lift*lift)});
  }
  return points;
}

export const animalSkinning=`
uniform vec2 uHoof[4];
vec3 animalPose(vec3 p,float joint,float side) {
  if (joint<12.) {
    bool front=joint==8. || joint==10.;
    float height=p.y*(joint>=10. ? .78125 : 1.);
    vec2 foot=uHoof[(side>0. ? 2 : 0)+(front ? 1 : 0)];
    float weight=1.-smoothstep(9.,62.,height);
    float bend=smoothstep(9.,32.,height)*(1.-smoothstep(32.,59.,height));
    p.x+=weight*foot.x+(front ? 6. : -4.)*foot.y*bend;
    p.y+=foot.y*foot.y*weight*8.;
  } else if (joint==12.) {
    p.z+=(1.-smoothstep(16.,79.,p.y))*uPose.z;
  } else {
    p.y+=smoothstep(30.,65.,p.x)*smoothstep(60.,98.,p.y)*uPose.y;
  }
  return p;
}
`;
