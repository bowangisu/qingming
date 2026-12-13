import assert from 'node:assert/strict';
import { sculpture } from '../src/street.js';
import { animal, contacts, poseAnimal } from '../src/animals.js';

for(const key of ['horse','rider','camel','donkey','ox']) {
  let last=Infinity;
  for(const level of ['near','medium','far']) {
    const mesh=sculpture(level==='far');
    mesh.medium=level==='medium';
    animal(mesh,key==='rider'?'horse':key,key==='rider');
    const {vertices,indices,surface}=mesh;
    assert.equal(vertices.length/2,surface.length);
    assert.ok(vertices.every(Number.isFinite) && surface.every(Number.isFinite));
    assert.ok(indices.length>0 && indices.length<last);
    last=indices.length;
    assert.ok(indices.every(i=>Number.isInteger(i)&&i>=0&&i<vertices.length/8));
    const soles=new Set();
    const humps=[0,0,0];
    for(let i=0;i<vertices.length;i+=8) {
      const [x,y,z,color,part,nx,ny,nz]=vertices.slice(i,i+8);
      if(Math.abs(part)<8) continue; // rider
      assert.ok(Number.isInteger(color)&&color<0&&color>=-0xffffff);
      assert.ok(Math.abs(Math.hypot(nx,ny,nz)-1)<1e-5);
      assert.ok(y>=0);
      if(y===0) soles.add(part);
      if(key==='camel' && part===13 && Math.abs(z)<3 && Math.abs(x)<30) {
        const j=x< -10?0:x>10?2:1;
        humps[j]=Math.max(humps[j],y);
      }
    }
    const id=key==='camel'?10:8;
    assert.deepEqual(soles,new Set([id,-id,id+1,-id-1]));
    if(key==='camel') assert.ok(Math.min(humps[0],humps[2])>humps[1]+8);
  }
}

// Test foot contact on an oblique route, with non-unit scale. Advancing the
// actor and its leg animation must leave all weight-bearing feet stationary.
const scale=1.32, c=scale*Math.cos(.7), s=scale*Math.sin(.7);
const a={key:'camel',scale,matrix:[c,0,s,0,0,scale,0,0,-s,0,c,0,0,110,0,1]};
let prev;
for(let i=0;i<=232;i++) {
  const d=i/4;
  a.matrix[12]=d*c;
  a.matrix[14]=d*s;
  poseAnimal(a,d,true,.37);
  const feet=contacts(a);
  let planted=0;
  for(const [j,{pos}] of feet.entries()) {
    assert.ok(pos.every(Number.isFinite));
    if(a.step[j*2+1]!==0) continue;
    planted++;
    if(prev?.[j].width===feet[j].width)
      assert.ok(Math.hypot(...pos.map((x,k)=>x-prev[j].pos[k]))<.00001);
  }
  assert.ok(planted>=2);
  prev=feet;
}
poseAnimal(a,0,false,.37);
assert.ok(a.step.every(t=>t===0));
console.log('Animal anatomy, detail levels, gait and ground contacts ok');
