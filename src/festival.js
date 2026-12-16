import {teaStall} from './tea.js';
import { sculpture } from './street.js';

// Small props, signs and their breeze. The crossbars are anchored at the
// fitted front posts, so the signs work from either side of a shop.
export function festival(G,S) {
  const posts=sculpture(), vertices=[], indices=[];
  const sheet=document.createElement('canvas');
  sheet.width=768;sheet.height=512;
  const ctx=sheet.getContext('2d');
  for(const [i,glyph] of ['茶','酒','市'].entries()) {
    const x=i*256;
    ctx.fillStyle=['#943e29','#374e56','#d3b47c'][i];
    ctx.fillRect(x,0,256,512);
    ctx.strokeStyle=ctx.fillStyle=i===2?'#733421':'#edd7a1';
    ctx.lineWidth=5;
    ctx.strokeRect(x+13,18,230,470);
    ctx.strokeRect(x+23,32,210,442);
    ctx.font='176px "Ma Shan Zheng", "Kaiti SC", "Noto Serif SC", serif';
    ctx.textAlign='center'; ctx.textBaseline='middle';
    ctx.fillText(glyph,x+128,237,195);
    for(const y of [94,390]){
      ctx.beginPath();ctx.arc(x+128,y,20,0,2*Math.PI);ctx.stroke();
      ctx.fillRect(x+121,y-7,14,14);
    }
  }
  for(const m of S.models) {
    if(!m.foot?.pts || !(m.arch?.style==='shop'||m.kind==='awning'||m.id==='sun-tavern')) continue;
    const [a,b,,d]=m.foot.pts;
    const length=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(length<141) continue;
    const dx=(b[0]-a[0])/length,dz=(b[1]-a[1])/length;
    const out=Math.sign((d[0]-a[0])*dz-(d[1]-a[1])*dx);
    const h=Math.min(170,m.arch.y[1]-m.foot.y-9), y=m.foot.y+h;
    const at=(u,v,w)=>[a[0]+dx*u-dz*w*out,y-v,a[1]+dz*u+dx*w*out];
    const w=Math.min(50,h*.32);
    posts.rod(at(0,0,0),at(0,0,28),2.6,0x64402a,2.6);
    posts.rod(at(-6,0,25),at(w+13,0,25),2.3,0x66452f);
    posts.rod(at(0,30,0),at(0,0,24),1.5,0x845c35);
    const kind=/tea|awning/.test(m.id)?0:/tavern|inn|restaurant/.test(m.id)?1:2;
    banner(at,w,kind,[-dz*out,0,dx*out]);
  }
  // Suspend a tea banner from the street side of the parasol. The
  // shop's wine signs remain on the building behind the counter.
  if(S.models.some(m=>m.id==='sun-tavern')) {
    const [x,z,k]=teaStall.parasol,y=S.bank+111*k;
    const at=(u,v,w)=>[x+u,y-v,z-w];
    posts.rod(at(0,0,0),at(0,0,40),2,0x64402a);
    posts.rod(at(-3,0,39),at(48,0,39),1.7,0x64402a);
    banner((u,v,w)=>at(u,v,w+14),39,0,[0,0,-1]);
  }
  function banner(at,w,kind,normal) {
    for(let i=0;i<=18;i++) for(let j=0;j<=8;j++) {
      const s=j/8,t=i/18,k=vertices.length/8;
      const p=at(4+w*s,1+2*w*t+t*t*2*Math.sin(s*7),25+2*Math.sin(s*9)*t);
      vertices.push(...p,(kind+.006+s*.988)/3,t,...normal);
      if(i && j) indices.push(k-10,k-1,k,k,k-9,k-10);
    }
  }
  let tablet;
  const zhao=S.models.find(m=>m.id==='zhao-shop');
  if(zhao) {
    const board=document.createElement('canvas');
    board.width=768; board.height=192;
    const g=board.getContext('2d');
    g.fillStyle='#543726';g.fillRect(0,0,768,192);
    g.strokeStyle='#d8ab69';g.lineWidth=5;g.strokeRect(9,9,750,174);
    g.font='bold 142px "Kaiti SC", "STKaiti", "Noto Serif CJK TC", serif';
    g.fillStyle='#f1d599';g.textAlign='center';g.textBaseline='middle';
    for(const [i,c] of [...'趙太丞家'].entries()) g.fillText(c,648-i*176,101,161);
    const [a,,c]=zhao.foot.pts,x=(a[0]+c[0])/2,z=a[1]-119,y=zhao.arch.y[1]-16;
    posts.box(x,y-26,z+5,216,56,9,0x563822);
    for(const dx of [-95,95]) posts.rod([x+dx,y-4,z],[x+dx,y+7,z+56],3,0x64402a);
    tablet={ink:G.texture(board),corners:[[x-104,y,z],[x+104,y,z],[x-104,y-52,z],[x+104,y-52,z]]};
  }
  const cup=sculpture(),flask=sculpture();
  cup.form(0,0,0,[[0,2.2],[1,2.4],[2,3.5],[4.7,5.1],[5,5.15],[5,4.63],[4.3,4.4]],0xadc3ac,24);
  cup.rod([0,4.4,0],[0,4.55,0],4.6,0x854820,4.6,24);
  cup.form(0,0,0,[[4.78,5.23],[5,5.23],[5,4.62]],0xe5d5a9,24);
  flask.form(0,0,0,[[0,4.8],[2,6.5],[9,6.8],[12,4.4],[14,3.4],[15,3.5]],0x8aa498,20);
  flask.rod([0,14.8,0],[0,16,0],4.2,0x73452a);
  flask.rod([0,16,0],[0,18,0],1.8,0xa67a44);
  flask.rod([0,10,0],[0,12,0],6.6,0x9f3924,4.8,20);
  const upload=m=>G.mesh(m.vertices,m.indices);
  return {cup:upload(cup),flask:upload(flask),
    signs:indices.length && {fabric:G.mesh(vertices,indices),poles:upload(posts),ink:G.texture(sheet),tablet}};
}

// In the local +X facing frame, track the porter or the approaching bow.
// Limit head rotation and let shoulders take some of a steep turn.
export function react(a,porter,bow,alarm,time,phase,nod=0) {
  if(a.speaking || !a.npc || !a.pedestrian) return;
  const witness=bow && a.npc.startsWith('deck-') && alarm>0;
  const [x,y,z]=a.pos;
  const dx=(witness?bow[0]:porter.x)-x,dz=(witness?bow[2]:porter.z)-z;
  const distance=Math.hypot(dx,dz);
  if(!witness && (distance>210 || Math.abs(y-porter.y)>90)) return;
  const turn=Math.atan2(dz,dx)-a.angle;
  const delta=Math.atan2(Math.sin(turn),Math.cos(turn));
  const weight=witness?alarm:Math.min(1,(210-distance)/103)*Math.max(0,Math.min(1,2.55-Math.abs(delta)));
  const pulse=Math.sin(time*3.8+phase);
  a.attention=weight*Math.max(-1.28,Math.min(1.28,delta));
  a.look=weight*(witness?-.41:Math.atan2(porter.y-y,Math.max(distance,85))*.47+.065*pulse);
  if(!witness && nod && distance<145) a.look-=.38*nod*weight;
  a.gesture=weight*(witness ? .93+.19*pulse : .36*Math.max(0,pulse));
  a.expression=weight*(witness ? .66+.32*pulse : 0);
  a.brow=weight*(witness?1:.34);
}

// Time and phase follow the same gust across the trees, reeds, robe hems
// and shop signs. A zero clock is the undisturbed bind pose.
export const windShader=`
float breeze(vec2 p){
  if(uWind==0.) return 0.;
  float f=dot(p,vec2(.006,.003));
  return (.64+.28*sin(f-uWind*1.2))*(.71+.42*sin(2.1*uWind-f*1.3)+.16*sin(uWind*4.7-f*3.));
}
`;

// Ripple strips follow the submerged row of the actual bank mesh.
export const riverShader=`
vec3 wetEdge() {
  float d=vUV.y,s=vUV.x;
  float patchiness=noise(vec2(s*.041-uTime*.41,d*.07));
  float wave=sin(.38*d+uTime*2.4+2.1*sin(s*.035-uTime*.47)+1.7*patchiness);
  float crest=smoothstep(.68,.99,wave);
  float alpha=(1.-smoothstep(0.,85.,d))*(.09+.56*crest)*(.27+.73*patchiness);
  return vec3(alpha,crest,patchiness);
}
vec3 boatWake(vec3 c,vec2 p,float movement) {
  vec2 rel=p-uHull.xy;
  float along=dot(rel,uHull.zw);
  float side=abs(dot(rel,vec2(-uHull.w,uHull.z)));
  if(along<0. || along>1450. || side>500.) return c;
  float broken=noise(p*.056-uTime*.47);
#ifdef MORNING
  // Foam curls around the shoulder of the hull. The beam at the
  // waterline is narrower than the deck above it.
  float w=clamp(along/790.,0.,1.);
  float shoulder=43.+52.*pow(max(sin(3.14159*w),0.),.57)+9.*w;
  float crest=side-shoulder-6.*broken;
  float turbulent=noise(vec2(along*.176-uTime*1.6,side*.34+broken*1.9));
  float lace=exp(-abs(crest)*.109)*smoothstep(.24,.83,turbulent);
  c=mix(c,vec3(.78,.826,.732),lace*(.43+.51*movement)*(1.-smoothstep(142.,652.,along)));
#endif
  float bow=side-42.-.36*along;
  float stern=side-53.-.27*(along-765.);
  float ripple=sin(bow*.33+uTime*2.9+broken*2.);
  float bowLine=exp(-abs(bow)*.024)*smoothstep(15.,115.,along)*(1.-smoothstep(420.,1200.,along));
  float trail=smoothstep(715.,795.,along)*(1.-smoothstep(850.,1450.,along));
  float sternLine=exp(-abs(stern)*.031)*trail;
  float froth=trail*(1.-smoothstep(12.,90.,side))*noise(vec2(along*.055-uTime*1.8,side*.13));
  float marks=bowLine*smoothstep(.38,.99,ripple)+sternLine*smoothstep(.42,.96,sin(stern*.36+uTime*3.+broken))+froth*.81;
  return mix(c,vec3(.93,.87,.68),clamp((.21+.59*movement)*marks*(.33+.87*broken),0.,.84));
}
`;
