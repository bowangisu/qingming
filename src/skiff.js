// A shallow, clinker-built ferry. Bow is +X and the waterline is y=0.
const pitch=0x493326, rail=0x97643a, straw=0xd5ae70, iron=0x412f24;
export function skiff(m) {
  const sides=m.distant?12:28;
  const rib=(i,k,side)=>{
    const u=i/sides*2-1, flare=1-.74*Math.pow(Math.abs(u),2.7);
    return [u*(122+k*10),-11+46*k+(u>0?15:9)*u*u*u*u,side*flare*(23+k*15)];
  };
  for(const side of [-1,1]) for(let i=0;i<sides;i++) {
    for(let j=0;j<5;j++) {
      const a=j/5,b=(j+1)/5;
      const p=rib(i,a,side),q=rib(i+1,a,side);
      m.face([pitch,0x603e27,0x714931,0x805235,0x873f29][j],p,q,rib(i+1,b,side),rib(i,b,side));
      if(j>1||!m.distant) m.rod(p,q,.67,pitch);
    }
    m.rod(rib(i,1,side),rib(i+1,1,side),2.3,rail);
    if(i%2===0) m.rod(rib(i,.4,side),rib(i,1,side),1.6,pitch);
  }
  for(const i of [0,sides])m.face(rail,rib(i,0,-1),rib(i,0,1),rib(i,1,1),rib(i,1,-1));
  for(let j=-11;j<=11;j++) m.box(j*10,7,0,9.7,4,55*(1-.71*Math.abs(j/12)**2.7),j%2?0x926640:0x855937);
  for(const x of [-80,13,80]) m.box(x,32,0,18,5,Math.abs(x)>50?58:74,rail);
  for(const s of [-1,1]) {
    m.rod([-3,30,s*37],[-3,40,s*37],2,iron);
    m.rod([94,26,15*s],[123,37,10*s],2.3,rail);
  }
  // Coiled line, brass-capped mooring posts and a covered cargo bundle.
  for(const x of [-111,110]) {
    m.box(x,38,0,6,34,6,pitch);m.box(x,55,0,7,2,7,straw);
  }
  const loop=(r,a)=>[80+r*Math.cos(a),35,r*Math.sin(a)];
  for(const r of [4,6,8])for(let i=0;i<16;i++)m.rod(loop(r,i*.393),loop(r,(i+1)*.393),1.16,straw);
  m.oval(-86,42,1,19,12,14,0xb48a55);
  for(const x of [-95,-79]) m.rod([x,47,-12],[x,47,14],1.2,pitch);
}
export function oars(m) {
  for(const side of [-1,1]) {
    m.moving(side*15);
    const q=z=>[-8+(z-9)*5/28,46-(z-9)*11/28,side*z];
    m.rod(q(3),q(103),1.55,rail,2.1,8);
    m.rod(q(4),q(15),1.7,straw);
    const edge=(z,w)=>{const p=q(z);p[0]+=w;return p};
    m.face(rail,edge(91,-2),edge(126,-5.5),edge(126,5.5),edge(91,2));
    m.rod(q(91),q(126),1.76,pitch,.82);
  }
  m.moving(0);
}

// Rotate both blades about the locks. Sleeve weights fall to zero at
// the shoulders. The hand at z=9 follows the inboard end of the shaft.
export const rowingShader=`
vec3 rowStroke(vec3 p,float joint,float side) {
  float w=joint==15. ? 1. : 1.-smoothstep(-6.,13.,p.x);
  vec3 pivot=vec3(-3.,35.,37.*side),q=p-pivot;
  float sweep=uPose.x+.17*uPose.z*side, dip=uPose.y;
  float x=q.x*cos(sweep)+q.z*side*sin(sweep);
  float z=q.z*cos(sweep)-q.x*side*sin(sweep);
  return mix(p,pivot+vec3(x,q.y*cos(dip)-z*side*sin(dip),z*cos(dip)+q.y*side*sin(dip)),w);
}`;
