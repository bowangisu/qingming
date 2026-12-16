// Inferred tracks in world coordinates. Leave the painted UV projection and
// the walkable outlines alone. Only the relief outside each shoreline moves.
import { sculpture } from './street.js';

export const trails={
  city:[[[140,320],[1180,45],[1750,80],[2560,60],[3470,66],[4510,-35],[5510,-45],[6540,-75],[7400,-75],[8050,-165],[9210,-135]],
    [[1840,1460],[1880,150],[1680,-1050]],[[3200,1470],[3100,450],[3160,-1150]],[[4480,1700],[4440,340],[4620,-1230]]],
  bridge:[
    [[15900,-220],[17470,-130],[18160,-330],[19350,-320],[20900,-520]],
    [[18020,-370],[18290,150],[18410,625]],
    [[18860,1800],[18600,2050],[17650,2230],[16400,2160]],
    [[18920,1790],[19300,1970],[19840,2320],[20820,2180]]
  ],
  grain:[[[24900,940],[26900,790],[27600,740],[28040,641],[28530,10],[30200,-960]]],
  willow:[[[28300,2070],[29600,1650],[30060,1240],[30700,780],[31360,420],[32800,120]],
    [[29900,1060],[30620,70],[30800,-610],[32000,-1320]]],
  road:[[[34100,1220],[35670,802],[36110,589],[36530,420],[38110,-350]],
    [[35400,510],[36000,273],[36440,230],[37600,-30]]],
  tavern:[[[2620,165],[3490,210],[4450,70],[5500,80],[6310,2]],[[4500,1800],[4430,370],[4640,-1220]]],
  gate:[[[4530,-440],[5840,-180],[6560,-74],[7360,-74],[7930,-150],[9180,-115]]],
  end:[[[0,520],[940,100],[1720,136],[2380,106],[3380,62]],[[1810,1350],[1890,160],[1600,-1130]]]
};
// Streets between the measured districts, shared by pedestrians and the ground wash.
export const roads=[
  [[9210,-135],[10200,60],[11620,275],[12840,100],[14400,10],[15600,-170],[16500,-160]],
  [[21000,2010],[22200,1990],[22900,1910],[23900,1250],[24900,940],[25900,865]],
  [[31000,664],[32000,800],[33100,965],[34500,800]]
];
trails.city.push(...trails.bridge,...trails.grain,...trails.willow,...trails.road,...roads,
  [[20820,2180],[21000,2010]],[[34500,800],[35100,1020]]);
const tau=Math.PI*2;
const mix=(a,b,t)=>a+(b-a)*t;
const near=(x,z,[a,b])=>Math.hypot(x-a,z-b);
const sat=x=>Math.min(1,Math.max(0,x));

// A single small mask for grass, worn earth and the two wheel ruts. Its
// feathered margins get broken up by the same wash as the ground shader.
function pathMask(G,paths,center,trees,edges,city) {
  const sheet=document.createElement('canvas');
  sheet.width=city?4096:1024;sheet.height=1024;
  const ctx=sheet.getContext('2d');
  ctx.fillStyle='#000'; ctx.fillRect(0,0,sheet.width,1024);
  ctx.scale(city ? .1 : .2,.2); ctx.translate((city?20480:2560)-center[0],2560-center[1]);
  ctx.lineCap='round';ctx.lineJoin='round';
  ctx.globalCompositeOperation='lighter';
  function line(points,width,color) {
    ctx.beginPath();
    for(const [x,z] of points) ctx.lineTo(x,z);
    ctx.lineWidth=width; ctx.strokeStyle=color; ctx.stroke();
  }
  for(const [x,z] of trees) {
    const g=ctx.createRadialGradient(x,z,15,x,z,138);
    g.addColorStop(0,'#00e000');g.addColorStop(1,'#000');
    ctx.fillStyle=g; ctx.fillRect(x-140,z-140,280,280);
  }
  for(const edge of edges) for(let j=0;j<9;j++) line(edge,36+19*j,'#001900');
  for(const path of paths) {
    for(let j=0;j<15;j++) line(path,102+j*13,'#110000');
    for(const side of [-1,1]) {
      const track=path.map(([x,z],i)=>{
        const a=path[Math.max(0,i-1)],b=path[Math.min(path.length-1,i+1)];
        const dx=b[0]-a[0],dz=b[1]-a[1],k=side*39/Math.hypot(dx,dz);
        return [x+dz*k,z-dx*k];
      });
      for(const width of [6,10,17,26]) line(track,width,'#000038');
    }
  }
  return G.texture(sheet);
}

export function landscape(G,scene,S,world,center,random) {
  const paths=trails[scene], edges=world.edges||[], B=S.bank;
  const trunks=world.street.trunks.map(({root:[x,,z]})=>[x,z]);
  const field=pathMask(G,paths,center,trunks,edges,S.city);
  const cover=sculpture(), stakes=sculpture(), foliage=sculpture();
  const vertices=[], indices=[],shore=[],waves=[],drift=[];
  // A separate stream keeps foliage placement and the original bank intact.
  let seed=71;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const pick=list=>list[Math.floor(random()*list.length)];
  const range=(a,b)=>mix(a,b,random());
  // A chipped stone with an irregular shoulder, half buried in the silt.
  function stone(x,y,z,r) {
    const tone=pick([0x8e7d66,0x7d7561,0xa3977d,0x797261,0x675e50,0x928570]);
    const h=r*range(.33,.92), a=range(0,tau);
    const rim=Array.from({length:6},(_,i)=>{
      const t=a+i*tau/6, w=r*range(.73,1.16);
      return [x+w*Math.cos(t),y+h*range(.08,.52),z+w*Math.sin(t)];
    });
    const cap=rim.map(([u,,v])=>[mix(x,u,.64),y+h*range(.7,1.1),mix(z,v,.64)]);
    const foot=rim.map(([u,,v])=>[u,y-h-.7,v]);
    cover.join(foot,rim,tone,false);
    cover.join(rim,cap,tone,false);
    for(let i=0;i<6;i++) cover.face(tone,cap[i],[x,y+h,z],cap[(i+1)%6]);
  }
  function tuft(x,y,z,h,reeds=false) {
    const count=reeds?11:7;
    const tint=pick(reeds?[0x72773e,0x8a8348,0xa49255]:[0x777444,0x81784a,0x6d7346,0x858553,0xa29562]);
    for(let i=0;i<count;i++){
      const f=tau*i/count+random(),dx=Math.cos(f),dz=Math.sin(f),l=h*range(.48,1.21);
      const w=range(.65,1.42)*Math.min(1.7,h/13),r=range(.13,.66)*l;
      const blade=(t,v)=>[x+dx*r*(.25+t*t)+v*dz*w,y+l*t,z+dz*r*(.25+t*t)-v*dx*w];
      const left=blade(.62,-.68),right=blade(.62,.68);
      const start=foliage.vertices.length;
      foliage.face(tint,blade(-.19,-1),blade(-.19,1),right,left);
      foliage.face(i%3?tint:0xb2a169,left,right,blade(1,0));
      for(let k=start;k<foliage.vertices.length;k+=8)
        foliage.vertices[k+4]=sat((foliage.vertices[k+1]-y)/l);
      if(reeds && i===1) {
        foliage.rod(blade(0,0),blade(1.12,0),.68,0x8d7c42,.38,3);
        foliage.rod(blade(1.07,0),blade(1.32,0),1.21,0x79552f,.92,4);
      }
    }
  }
  function patch(x,z,r,count) {
    for(let i=0;i<count;i++) {
      const a=random()*tau, d=random()*r,u=x+Math.cos(a)*d,v=z+Math.sin(a)*d;
      if(random()<.28) stone(u,B,v,range(2,9));
      else tuft(u,B,v,range(6,22));
    }
  }
  for(const [x,z] of trunks) patch(x,z,102,47);
  for(const route of paths) for(let i=1;i<route.length;i++) {
    const [x,z]=route[i-1],[u,v]=route[i],len=Math.hypot(x-u,z-v);
    for(let k=0;k<len;k+=range(39,127)) {
      const t=k/len, off=pick([-1,1])*range(96,223);
      const a=mix(x,u,t)+(z-v)*off/len,b=mix(z,v,t)+(u-x)*off/len;
      if((!S.city && near(a,b,center)>2350) || (S.river && inside(a,b,S.river)) || (S.city && inside(a,b,edges[2]))) continue;
      patch(a,b,range(13,61),scene==='road'||scene==='willow'?12:4);
    }
  }

  // Thin planted verges in the open fields, leaving the rural path and
  // the far bank of the stream clear of buildings.
  if(S.city) for(const [x,z,len,tilt] of [
    [31240,-830,1480,.12],[31840,-485,1210,.04],[33070,-870,1780,.1],
    [33350,-530,1210,.1],[31570,1990,1180,-.06],[32890,2110,1710,.07],
    [34240,1760,1270,.16],[34870,-721,1280,-.08]
  ]) {
    for(let d=0;d<len;d+=range(21,54)) {
      const u=x+d,v=z+d*tilt+range(-13,13);
      if(!inside(u,v,edges[2])) patch(u,v,26,4);
    }
  }

  // Vary the batter of the bank between working quays and sloping earth.
  // The first row penetrates the existing land and the last sinks below
  // the water. Both passes see the same edge, including its reflection.
  for(const edge of edges) {
    const stations=[];
    let run=0;
    for(let j=1;j<edge.length;j++) {
      const [x,z]=edge[j-1],[u,v]=edge[j],len=Math.hypot(u-x,v-z);
      const count=Math.ceil(len/22);
      for(let k=0;k<count;k++) {
        const t=k/count;
        stations.push([mix(x,u,t),mix(z,v,t),run+len*t]);
      }
      run+=len;
    }
    const rows=7;
    let last=-1;
    for(let i=1;i<stations.length-1;i++){
      const [x,z,s]=stations[i],a=stations[i-1],b=stations[i+1];
      if(S.city ? Math.abs(z)>3000 || x>37900 : near(x,z,center)>3150) {last=-1;continue;}
      const len=near(b[0],b[1],a)||1, nx=(a[1]-b[1])/len,nz=(b[0]-a[0])/len;
      const at=(d,h,along=0)=>[x+nx*d+nz*along,h,z+nz*d-nx*along];
      const approach=S.bridge && S.bridge.feet.some(p=>near(x,z,p)<299);
      const wharf=scene==='grain'||S.city && x>25300 && x<30500?sat((Math.abs(x-27650)-360)/180):
        sat((Math.min(near(x,z,[19215,1780]),near(x,z,[18400,650]))-185)/233);
      const stream=scene==='road'||S.city && x>31500;
      const wild=stream?1:approach?0:sat(.39+.51*Math.sin(s*.009)+.36*Math.sin(s*.021))*wharf;
      const bulge=stream?23+8*Math.sin(s*.033)+range(-4,5):wild*(68+29*Math.sin(s*.032)+range(-9,10)),rim=range(2,6)+wild*range(3,17);
      const height=B+range(1,4)+wild*range(0,11);
      const base=vertices.length/8;
      const row=shore.length/8;
      for(const d of [-4,86]) shore.push(...at(rim+bulge+d,.42),s,d,0,1,0);
      if(last>=0) waves.push(row-2,row-1,row,row,row-1,row+1);
      if(rand()<.19 && near(x,z,center)<2300) {
        const r=rim+bulge+55+rand()*162;
        for(let k=0;k<4;k++){
          const [u,,v]=at(r+rand()*64,0,rand()*88);
          drift.push([u,v,rand()*6.28,3+rand()*5]);
        }
      }
      const profile=[[-range(13,34),B-1,1],[0,height,1],[rim,height-range(1,4),.77],
        [rim+bulge*.21,B*.79,.45],[rim+bulge*.63,B*.38,.47],[rim+bulge,B*.093,.78],[rim+bulge+range(1,9),-5,.91]];
      for(let j=0;j<rows;j++) {
        const [d,h,up]=profile[j];
        vertices.push(...at(d,h),wild,s,nx*(1-up),up,nz*(1-up));
        if(last>=0 && j) indices.push(last+j-1,base+j-1,base+j,base+j,last+j,last+j-1);
      }
      last=base;
      if(!S.city && near(x,z,center)>2410) continue;
      const endOfBridge=stream ? Math.abs(x-36208)<212 && Math.abs(z-254)<97 : S.bridge && S.bridge.feet.some(p=>near(x,z,p)<105);
      const green=.47+.38*Math.sin(s*.041)+.17*Math.sin(s*.113);
      if(!endOfBridge && green>.42) {
        for(let j=0;j<4;j++) tuft(...at(range(-8,rim),height-2,range(-13,13)),range(12,33));
        if(random()<.45) stone(...at(1,height-4),range(5,15));
      }
      if(wild>.32 || (!endOfBridge && green>.66)) {
        const foot=rim+bulge;
        stone(...at(foot,2),range(11,32));
        if(wild>.58) stone(...at(rim+.62*bulge,36),range(16,35));
        if(green>.59) for(let j=0;j<3;j++) tuft(...at(foot+range(5,25),0,range(-14,14)),range(29,62),true);
      } else if(i%5===0 && !endOfBridge) {
        const h=height+range(4,19);
        stakes.rod(at(rim+4,-3),at(rim+3,h),7,0x72482f,6,8);
        for(const y of [h-9,h-6,h-3]) stakes.rod(at(rim+3,y),at(rim+3,y+2),6.7,0xb19160,6.7,8);
      }
    }
  }
  // A second, lower skyline between the walkable patch and the silhouettes
  // in the mist. Group canopies in uneven clumps with open sky in between.
  const hills=sculpture();
  const rural=scene==='road'||scene==='willow';
  function canopy(m,x,y,z,r,h,tone) {
    const start=m.vertices.length;
    const angle=range(0,tau), n=7;
    const rim=(k,dy)=>Array.from({length:n},(_,i)=>{
      const a=angle+i*tau/n,l=r*k*range(.76,1.15);
      return [x+l*Math.cos(a),y+h*(dy+range(-.13,.13)),z+l*Math.sin(a)];
    });
    const low=rim(.72,-.38),mid=rim(1,.07),top=rim(.57,.44);
    m.join(low,mid,tone,false);m.join(mid,top,tone,false);
    for(let i=0;i<n;i++) {
      m.face(tone,top[i],[x,y+h*.54,z],top[(i+1)%n]);
      m.face(tone,low[i],low[(i+1)%n],[x,y-h*.5,z]);
    }
    // Radial normals give a continuous wash across the crown. Tag leaves
    // separately from the rafters and bare trunks in the same batch.
    const v=m.vertices;
    for(let i=start;i<v.length;i+=8) {
      v[i+4]=6;
      v[i+5]=(v[i]-x)/r;
      v[i+6]=(v[i+1]-y)*2/h;
      v[i+7]=(v[i+2]-z)/r;
    }
  }
  function grove(x,z,h) {
    const tone=pick([0x6f7650,0x636f51,0x5d6952,0x8a8854,0x838061]);
    const fork=[x+range(-.06,.06)*h,B+h*.41,z];
    hills.rod([x,B-6,z],fork,h*.036,0x544332,h*.021,5);
    for(let j=0;j<6;j++) {
      const f=j*2.4, d=h*range(.09,.29),p=[x+d*Math.cos(f),B+h*range(.62,.93),z+d*Math.sin(f)];
      hills.rod(fork,p,h*.018,0x564a38,h*.008,4);
      const r=h*range(.13,.24);
      canopy(hills,...p,r,r*1.73,tone);
    }
  }
  function house(x,z) {
    const w=range(184,395),d=w*range(.46,.8),h=range(95,194);
    const roof=pick([0x55514a,0x635f57,0x756959]);
    hills.box(x,B+h*.5,z,w,h,d,0xae9271);
    for(const side of [-1,1]){
      const front=z+side*d*.505;
      const a=[x-w*.6,B+h+12,z+side*d*.65],b=[x+w*.6,a[1],a[2]];
      hills.face(roof,a,b,[x+w*.37,B+h+68,z],[x-w*.37,B+h+68,z]);
      hills.face(roof,[x+side*w*.6,B+h+12,z-d*.65],[x+side*w*.6,B+h+12,z+d*.65],[x+side*w*.37,B+h+68,z]);
      hills.rod(a,b,7,0x534232,7,5);
      for(let i=-2;i<=2;i++) hills.box(x+i*w*.22,B+h*.43,front,w*.13,h*.77,5,0x604e40);
    }
    hills.rod([x-w*.41,B+h+68,z],[x+w*.41,B+h+68,z],6,0x554437,6,6);
  }
  const beyond=S.walk.reach+110;
  // Leave room behind the new eaves. The distant painted houses should
  // never project through the solid, walkable market.
  const backdrop=world.market?.filter(m=>m.key==='shop-4'||m.key==='riverside'||m.key==='rampart');
  // Place the near skyline beyond the playable banks (-1160 to 2730).
  // The two river mouths stay open, with quieter, wooded farm edges east
  // of the landing. All of these silhouettes share one static mesh.
  const outsideWater=(x,z)=>!inside(x,z,edges[2]) && !inside(x,z,S.river);
  for(let i=0;i<(S.city?156:63);i++) {
    const f=tau*i/63+range(-.045,.045);
    const dist=beyond+range(0,720);
    const x=S.city ? Math.floor(i/2)*490+range(-130,130) : center[0]+dist*Math.cos(f);
    const z=S.city ? i%2?range(3040,3500):range(-2030,-1490) : center[1]+dist*Math.sin(f);
    if(S.city ? ![x-240,x,x+240].every(u=>outsideWater(u,z)) : S.river && inside(x,z,S.river)) continue;
    if(backdrop?.some(({center:[u,,v],radius})=>Math.hypot(x-u,z-v)<radius+100)) continue;
    if(!rural && random()<(S.city && x>29000 ? .12 : .47)) house(x,z);
    else {
      for(let j=0;j<3;j++) grove(x+range(-100,100),z+range(-66,66),range(139,385));
    }
    for(let j=0;j<8;j++) canopy(hills,x+range(-164,164),B+19,z+range(-140,140),range(42,95),range(68,130),pick([0x777748,0x6b7144,0x888057]));
  }
  // In the gap behind the teahouse the boundary of the source painting is
  // much closer than the radial limit of the walking map.
  if(scene==='bridge') for(let j=0;j<14;j++) {
    const x=17100+j*238,z=range(2520,2820);
    if(j%3) house(x,z);
    grove(x-117,z-92,range(250,388));
    for(let i=0;i<8;i++) canopy(hills,x+range(-164,164),B+29,z+range(-226,-133),range(49,86),range(78,151),0x73784e);
  }
  const mesh=m=>m.indices.length?G.mesh(m.vertices,m.indices):null;
  function leaves(time) {
    return drift.map(([x,z,p,r])=>{
      const t=time*.16+p,theta=p+.63*Math.sin(t)+.37*Math.sin(2.53*t);
      const u=x+57*Math.sin(t)+8*Math.cos(t*2.3),v=z+13*Math.cos(t)+3*Math.sin(t*4.3);
      const c=r*Math.cos(theta),s=r*Math.sin(theta);
      const at=(a,b)=>[u+c*a-s*b,.92+.28*Math.sin(t*10),v+s*a+c*b];
      return {corners:[at(-1,-.48),at(1,-.48),at(-1,.48),at(1,.48)]};
    });
  }
  return {field,leaves,shore:waves.length?G.mesh(shore,waves):null,groves:mesh(hills),slope:indices.length?G.mesh(vertices,indices):null,
    stones:mesh(cover),reeds:mesh(foliage),posts:mesh(stakes)};
}

function inside(x,z,polygon) {
  let hit=false;
  for(let i=0,j=polygon.length-1;i<polygon.length;j=i++) {
    const [a,b]=polygon[i], [c,d]=polygon[j];
    if((b>z)!==(d>z) && x<(c-a)*(z-b)/(d-b)+a) hit=!hit;
  }
  return hit;
}

export const earthShader=`
uniform vec2 uFieldCenter;
uniform float uFieldWidth;
vec3 earth(vec3 pigment) {
  vec2 p=vPos.xz;
  float grain=noise(p*.39);
  float stain=fbm(p*.014);
  float flecks=noise(p*.118);
  vec2 warp=vec2(stain-.5,noise(p*.024)-.5);
  vec3 paths=texture(uTex,.5+(p-uFieldCenter+warp*29.)/vec2(uFieldWidth,5120.)).rgb;
  float worn=smoothstep(.08,.94,paths.r+.37*warp.x);
  float grass=smoothstep(.32,.87,.62*paths.g+stain+.18*flecks-.45*worn);
  vec3 dirt=mix(pigment,vec3(.727,.599,.435),.24*worn);
  dirt=mix(dirt,dirt*vec3(.66,.83,.59),grass*.85);
  float chips=smoothstep(.84,.98,grain)*smoothstep(.49,.74,flecks);
  return dirt*(.98+.46*warp.x+.15*(flecks-.5)+.11*(grain-.5)+.076*worn
              -.19*paths.b*(.35+stain)+.13*chips);
}
vec3 bankFace() {
  float h=clamp(vPos.y/uShade,0.,1.), s=vUV.y;
  float mottling=fbm(vec2(s*.032,vPos.y*.059));
  float grain=noise(vec2(s*.043,vPos.y*1.23));
  float rows=abs(fract((vPos.y+2.5*mottling)/18.)-.5);
  vec3 boards=vec3(.475,.334,.215)*(.72+.29*grain+.28*mottling-.3*smoothstep(.4,.5,rows));
  vec3 clay=mix(vec3(.325,.263,.209),vec3(.664,.544,.399),mottling);
  float sod=smoothstep(.72,1.05,h+.24*(mottling-.5));
  clay=mix(clay,vec3(.43,.446,.225)*(.76+.53*mottling),sod);
  vec3 colour=mix(boards,clay,smoothstep(.12,.58,vUV.x+.18*mottling));
  colour=mix(colour,vec3(.53,.45,.313)*(.62+.72*mottling),smoothstep(.932,1.02,h));
  return colour*(.48+.52*smoothstep(.01,.37,h+.08*mottling));
}
`;
