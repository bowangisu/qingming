import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {decodeStudy,studies} from '../src/studies.js';
import {sculpture} from '../src/street.js';
import {person} from '../src/figures.js';
import {animal} from '../src/animals.js';

for(const [name,{scene,subject,origin}] of Object.entries(studies)) {
  for(const version of origin?['refined/']:['','refined/']) check(name,scene,subject,origin,version);
}
function check(name,scene,subject,origin,version) {
  const file=readFileSync(new URL('../assets/studies/'+version+name+'.glb',import.meta.url));
  const data=file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength);
  const {vertices,indices,surface}=decodeStudy(data);
  const actor=JSON.parse(readFileSync(new URL('../assets/world/'+scene+'/scene.json',import.meta.url)));
  const finishes=new Set();
  for(let j=2;j<surface.length;j+=4)finishes.add(surface[j]);
  if(version)assert.ok([...finishes].every(k=>k>=21&&k<=36));
  if(origin) {
    const hall=actor.models.find(m=>m.id===subject);
    const [a,,c]=hall.foot.pts;
    assert.deepEqual(origin,[(a[0]+c[0])/2,hall.foot.y,(a[1]+c[1])/2]);
    const bounds=[Infinity,-Infinity,Infinity,-Infinity,Infinity,-Infinity];
    for(let j=0;j<vertices.length;j+=8) {
      assert.equal(vertices[j+4],0);
      for(let d=0;d<3;d++) {
        bounds[2*d]=Math.min(bounds[2*d],vertices[j+d]);
        bounds[2*d+1]=Math.max(bounds[2*d+1],vertices[j+d]);
      }
    }
    assert.ok(Math.abs(bounds[2])<.01&&Math.abs(bounds[3]-600)<8);
    assert.ok(bounds[0]<-480&&bounds[1]>480&&bounds[4]<-300&&bounds[5]>300);
    for(let k of [30,31,32,33,34,35,36]) assert.ok(finishes.has(k));
    console.log(name,{triangles:indices.length/3,bytes:file.length,bounds});
    return;
  }
  if(version)for(let k of [21,24,28])assert.ok(finishes.has(k));
  assert.ok([...actor.trees,...(actor.people||[])].some(q=>q.id===subject||q.sprite===subject));
  const base=sculpture(),human=name==='seller',camel=name==='camel';
  if(human)person(base,5);else animal(base,name);
  let min=Infinity,max=-Infinity;
  const parts=new Set(),soles=new Set(),back=[0,0,0];
  let blink=false;
  for(let j=0;j<vertices.length;j+=8){
    const [x,y,z,c,k,nx,ny,nz]=vertices.subarray(j,j+8);
    assert.ok(c<0&&c>=-0xffffff&&Number.isInteger(c));
    assert.ok(Math.abs(Math.hypot(nx,ny,nz)-1)<.001);
    assert.ok(Number.isInteger(k));
    parts.add(k);
    min=Math.min(min,y); max=Math.max(max,y);
    if(Math.abs(y)<.001)soles.add(k);
    if(surface[j/2+3]!==0)blink=true;
    if(camel && Math.abs(z)<3 && Math.abs(x)<32) {
      // Measure the saddle between the humps independently of their slopes.
      if(Math.abs(x)>4 && Math.abs(x)<12) continue;
      const region=x<=-12?0:x>=12?2:1;
      back[region]=Math.max(y,back[region]);
    }
  }
  assert.ok(Math.abs(min)<.001);
  assert.ok(Math.abs(max-(camel?154:human?100:130))<6);
  if(camel)assert.ok(back[1]>100 && Math.min(back[0],back[2])>back[1]+10);
  assert.deepEqual(parts,new Set(human?[0,1,-1,2,-2,6]:camel?[10,-10,11,-11,12,13]:[8,-8,9,-9,12,13]));
  assert.deepEqual(soles,new Set(human?[1,-1]:camel?[10,-10,11,-11]:[8,-8,9,-9]));
  assert.equal(blink,human);
  assert.throws(()=>decodeStudy(data.slice(0,100)));
  assert.throws(()=>decodeStudy(new ArrayBuffer(32)));
  console.log(version+name,{current:base.indices.length/3,blender:indices.length/3,download:file.length,
    bufferBytes:vertices.byteLength+surface.byteLength+4*indices.length});
}
