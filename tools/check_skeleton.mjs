// Exercise both ankles, the yoke attachments and elbow hierarchy throughout
// a walk cycle, independently of rasterization or the camera.
import assert from 'node:assert/strict';
import { playerScale, advance, begin, newMotion, stepDistance, swingLoads, turn } from '../src/porter.js';
import { stridePose, clothMotion } from '../src/skeleton.js';
import { sculpture } from '../src/street.js';
import { person } from '../src/figures.js';

for (const carrying of [false,true]) {
  for (let frame=0;frame<=80;frame++) {
    const phase=frame*Math.PI/40, stride=Math.sin(phase), passing=Math.cos(phase);
    const bones=stridePose(stride,passing,carrying,[.16,-.21],phase);
    assert.equal(bones.length,15*16);
    assert.ok(bones.every(Number.isFinite));
    const position=(id,[x,y,z])=>[0,1,2].map(k=>{
      const i=id*16+k;
      return bones[i]*x+bones[i+4]*y+bones[i+8]*z+bones[i+12];
    });
    const connected=(parent,child,point)=>{
      const a=position(parent,point),b=position(child,point);
      assert.ok(Math.hypot(...a.map((v,j)=>v-b[j]))<.0001,'separated joint');
    };
    connected(0,1,[0,51,0]);
    connected(1,2,[carrying?7:3,82,0]);
    for(const s of [-1,1]) {
      const i=s<0?3:9, x=s*(carrying?3.8:1.6);
      connected(0,i,[0,49,s*5]);
      connected(i,i+1,[x*.5+2,29,s*5.46]);
      connected(i+1,i+2,[x,4,s*5.46]);
      connected(1,i+3,[0,73.4,s*10.77]);
      connected(i+3,i+4,[2,56,s*14]);
      connected(1,i+5,[1+12*s,74,52*s]);
      const ankle=position(i+2,[x,4,s*5.46]);
      const error=Math.abs(ankle[1]-4-6.8*Math.max(0,s*passing));
      assert.ok(error<.0001,'ankle height error '+error);
    }
  }
}
for (const role of ['porter','hero','courier','']) {
  const m=sculpture();
  person(m,0,role);
  assert.equal(m.surface.length,m.vertices.length/2);
  assert.ok(m.surface.every(Number.isFinite));
  const materials=new Set(),blink=[];
  for(let k=0;k<m.surface.length;k+=4) {
    materials.add(m.surface[k+2]);
    if(m.surface[k+2]===4) blink.push(m.surface[k+3]);
  }
  for (const kind of [1,2,3,4]) assert.ok(materials.has(kind));
  assert.ok(Math.max(...blink)>0 && Math.min(...blink)<0);
}
console.log('Walk cycle, attachments, material coordinates and eyelids ok');

// Turning and pointing should change the head and hand without moving
// the feet. A conversation takes precedence over the passing crowd.
const {react}=await import('../src/festival.js');
const witness={npc:'deck-3',angle:0,pedestrian:true,pos:[10,200,30]};
const porter={x:60,y:200,z:55};
react(witness,porter,null,0,1,0);
assert.ok(witness.attention>0);
react(witness,porter,[200,75,-100],1,1,0);
assert.ok(witness.attention<0 && witness.look<0 && witness.gesture>.65 && witness.expression>0);
const alarmPose=stridePose(0,0,false,[0,0],1,witness.look,witness.attention,witness.gesture);
const restPose=stridePose(0,0,false,[0,0],1);
assert.ok(alarmPose.every(Number.isFinite));
for (const id of [5,11]) assert.deepEqual(alarmPose.slice(16*id,16*id+16),restPose.slice(16*id,16*id+16));
for (const id of [2,13]) assert.notDeepEqual(alarmPose.slice(16*id,16*id+16),restPose.slice(16*id,16*id+16));
const speaker={...witness,speaking:true,look:0,gesture:.5};
react(speaker,porter,[200,75,-100],1,1,0);
assert.equal(speaker.gesture,.5);
console.log('Proximity, attention, gestures and planted feet ok');

// One takeoff, one touchdown and a planted recovery even across slow frames.
for(const dt of [1/120,1/30,.05,.125]) {
  const m=newMotion();
  assert.ok(begin(m,'jump'));
  let peak=0, landings=0;
  while(m.action) {
    assert.ok(!begin(m,'jump') && !begin(m,'bow'));
    if(advance(m,dt,1.8,88)) landings++;
    assert.ok(m.height>=0 && m.elapsed<1.3);
    peak=Math.max(peak,m.height);
    const pose=stridePose(Math.sin(m.elapsed*11),Math.cos(m.elapsed*11),true,[.13,-.17],m.elapsed,0,0,0,m);
    assert.ok(pose.every(Number.isFinite));
    for(const s of [-1,1]) {
      const anchor=[1+s*12,74,52*s,1];
      const at=(bone,k)=>anchor.reduce((v,x,i)=>v+x*pose[bone*16+i*4+k],0);
      for(const k of [0,1,2]) assert.ok(Math.abs(at(1,k)-at(s<0?8:14,k))<.0001);
    }
  }
  assert.equal(landings,1);
  assert.ok(peak>30 && peak<=88*.36);
  assert.equal(m.height,0);
  assert.equal(m.dip,0);
}
const greeting=newMotion();
assert.ok(begin(greeting,'bow'));
advance(greeting,.46,0,88);
assert.equal(greeting.bow,1);
assert.ok(greeting.nod<greeting.bow);
const neighbor={...witness};
react(neighbor,porter,null,0,1,0,1);
assert.ok(neighbor.look<-.2);
advance(greeting,.8,0,88);
assert.equal(greeting.bow+greeting.nod,0);
assert.ok(begin(greeting,'jump'));
console.log('Porter jump, load pivots, recovery and greeting ok');

// At steady speed each contact must stay fixed in world space. Test heel,
// sole and toe separately so the angle of the shoe cannot disguise skating.
for(const height of [88,104,116,120,104*playerScale.horizontal,120*playerScale.horizontal]) for(const speed of [1,1.4,1.8]) {
  const m=newMotion();
  advance(m,2,speed,height);
  const distance=stepDistance(m,height)*100/height;
  const drops=[];
  const planted=new Map();
  let flight=0;
  for(let j=0;j<=400;j++) {
    const phase=j/200;
    const b=stridePose(Math.sin(phase*Math.PI),Math.cos(phase*Math.PI),true,[.06,-.07],1,0,0,0,m);
    const at=(id,x,y,z)=>[0,1,2].map(k=>{
      const i=16*id+k;
      return b[i]*x+b[i+4]*y+b[i+8]*z+b[i+12];
    });
    assert.ok(b.every(Number.isFinite));
    drops.push(-b[13]);
    let contacts=0;
    for(const side of [-1,1]) {
      const i=side<0?3:9,x=side*3.8,z=side*5.46;
      const ankle=at(i+2,x,4,z);
      const shin=at(i+1,x,4,z);
      assert.ok(Math.hypot(...ankle.map((v,k)=>v-shin[k]))<.0001,'ankle separated');
      const heel=at(i+2,x-4.77,.1,z),toe=at(i+2,x+8.77,.1,z);
      const contact=heel[1]<toe[1]?heel:toe;
      assert.ok(contact[1]>.099,'shoe under floor');
      if(contact[1]>.1001) {planted.delete(side); continue}
      contacts++;
      const origin=phase*distance+contact[0]-(contact===heel?-4.77:8.77);
      assert.ok(Math.abs(contact[2]-z)<.0001,'sideways slide');
      if(planted.has(side)) assert.ok(Math.abs(origin-planted.get(side))<.001,'shoe sliding forward');
      planted.set(side,origin);
    }
    if(!contacts) flight++;
  }
  if(speed===1) assert.equal(flight,0);
  if(speed===1.8) assert.ok(flight>40 && flight<110);
  assert.ok(Math.max(...drops)-Math.min(...drops)<4,'excessive bounce');
  for(let j=2;j<drops.length;j++) {
    assert.ok(Math.abs(drops[j]-2*drops[j-1]+drops[j-2])<.02,'pelvis hitch');
  }
}
const body={hx:1,hz:0,phase:0,swingL:0,swingR:0,swingLv:0,swingRv:0};
turn(body,-1,0,1/60);
assert.ok(body.hx>.9 && body.hx<1);
for(let i=0;i<24;i++) turn(body,-1,0,1/60);
assert.ok(body.hx<-.999);
swingLoads(body,1/60,15,0);
assert.ok(body.swingL<0 && body.swingR<0,'loads should lag acceleration');
for(let i=0;i<90;i++) swingLoads(body,1/60,0,0);
assert.ok(Math.abs(body.swingL)<.001);
console.log('Player contacts, weight transfer, turning and load recovery ok');

// Loose layers must remain independent at every frame rate. A turn
// across +/-pi is a small impulse, and an idle actor inherits no motion.
for(const rate of [24,60,120]) {
  const id={},dt=1/rate;
  let last;
  for(let i=0;i<rate*2;i++) {
    const phase=i*dt*5.35;
    last=clothMotion(id,dt,Math.sin(phase),Math.cos(phase),i<rate?3.14:-3.14);
    assert.ok(last.every(v=>Number.isFinite(v)&&Math.abs(v)<1.5));
  }
  assert.ok(Math.abs(last[0]-last[2])>.1);
  assert.deepEqual([...clothMotion({},dt,0,0,0)],[0,0,0,0]);
  assert.ok(clothMotion(id,dt,0,0,-3.14)[3]>.6);
  for(let i=0;i<rate*2;i++) last=clothMotion(id,dt,0,0,-3.14);
  assert.ok(last.every(v=>Math.abs(v)<.001));
}
for(const [key,role,layers] of [[14,'',[20,21,22,24]],[18,'',[20,21,24]],[0,'hero',[25,26,27,28]]]) {
  for(const medium of [false,true]) {
    const m=sculpture();
    m.medium=medium;
    person(m,key,role);
    const tags=new Set();
    for(let i=4;i<m.vertices.length;i+=8)tags.add(m.vertices[i]);
    assert.ok(m.vertices.every(Number.isFinite));
    assert.equal(m.surface.length,m.vertices.length/2);
    for(const layer of layers) {
      assert.ok(tags.has(layer));
      if(![20,26,27].includes(layer))assert.ok(tags.has(-layer));
    }
  }
}
console.log('Garment layers, cloth lag, turn wrap and settling ok');

// Even the smallest pedestrian must keep a face on the head joint.
// Check the eye patches on both sides, including their blink weights.
for(const key of [0,1,2,3,4,5,6,10,11,12,13,14,15,16,17,18]) {
  for(const distant of [true,false]) {
    const m=sculpture(distant);
    m.medium=!distant;
    person(m,key);
    const eyes=new Set();
    for(let i=0;i<m.surface.length;i+=4) {
      if(m.surface[i+2]!==4 || !m.surface[i+3]) continue;
      assert.equal(m.vertices[i*2+4],6);
      eyes.add(Math.sign(m.vertices[i*2+2]));
    }
    assert.ok(eyes.has(-1) && eyes.has(1),'Missing eyes for '+key);
  }
}
console.log('Distant and midrange faces keep both eyes and the head joint');
