// Validate the 3D street meshes without a WebGL context.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { people } from '../src/conversations.js';
import { buildStreet, companions, sculpture, women } from '../src/street.js';
import { person } from '../src/figures.js';

// Both versions use the same feet, grips and attachment points. In
// particular the pole must stay on the shoulders when the baskets swing.
for (const distant of [false,true]) {
  const porter = sculpture(distant);
  person(porter,0,'porter');
  const parts = new Map();
  for (let i=0; i<porter.vertices.length; i+=8) {
    const [x,y,z,color,part,nx,ny,nz] = porter.vertices.slice(i,i+8);
    assert.ok(Number.isInteger(color) && color<0 && color>=-0xffffff);
    assert.ok(Math.hypot(nx,ny,nz)<=1.00001);
    if (!parts.has(part)) parts.set(part,[]);
    parts.get(part).push([x,y,z]);
  }
  for (const s of [-1,1]) {
    assert.ok(parts.get(s).some(([,y])=>y<.2));
    const anchor = ([x,y,z])=>Math.hypot(x-1-12*s,y-74,z-52*s)<1.6;
    assert.ok(parts.get(7).some(anchor) && parts.get(3*s).some(anchor));
    assert.ok(parts.get(3*s).every(([,y,z])=>y>0 && s*z>30));
  }
}

function inside([x,,z],polygon) {
  let result = false;
  for (let i=0; i<polygon.length; i++) {
    const [a,b]=polygon[i], [c,d]=polygon[(i+1)%polygon.length];
    if ((b>z)!==(d>z) && x<a+(c-a)*(z-b)/(d-b)) result=!result;
  }
  return result;
}

for (const name of ['road','willow','grain','bridge','gate','tavern','end']) {
  const scene = JSON.parse(readFileSync(new URL('../assets/world/'+name+'/scene.json',import.meta.url)));
  const street = buildStreet(scene,name,{
    mesh(vertices,indices,dynamic,painted,surface) {
      assert.equal(vertices.length%8,0);
      assert.ok(vertices.every(Number.isFinite));
      if (surface) {
        assert.ok(surface.length<=vertices.length/2 && surface.length%4===0);
        assert.ok(surface.every(Number.isFinite));
      }
      assert.ok(indices.length>0 && indices.length%3===0);
      assert.ok(indices.every(i=>Number.isInteger(i) && i>=0 && i<vertices.length/8));
      return indices.length;
    }
  },()=>.48);
  assert.ok(street.trees.length);
  const speakers=new Set(scene.people?.map(p=>p.sprite));
  for(const {id,key,pos} of street.neighbors) {
    assert.ok(!scene.river || !inside(pos,scene.river),id+' in water');
    assert.equal(women[name][id],key);
    speakers.add(id);
  }
  for(const [id,key] of Object.entries(women[name])) {
    assert.ok(people[name][id],name+' '+id+' missing dialogue');
    const actor=street.actor(key,[0,110,0],1,0);
    assert.ok(actor.pedestrian && actor.small<actor.medium && actor.medium<actor.mesh,id);
  }
  if(scene.crowd) for(let i=0;i<(scene.crowd.n??11);i++) speakers.add('passer-'+i);
  for (const [i,t] of scene.trees.entries()) {
    if (scene.river) assert.equal(inside(t.p,scene.river), t.p[1]<scene.bank, name+' '+t.id+' river placement');
    for (const m of scene.models) {
      if (m.foot.pts && !m.open && m.kind!=='awning' && t.p[1]===scene.bank) {
        assert.ok(!inside(t.p,m.foot.pts),t.id+' inside '+m.id);
      }
    }
    const f=street.figures[i];
    if (!f) continue;
    const actor = street.actor(f.key,t.p,f.scale,f.angle);
    if(actor.pedestrian || f.key==='seated') speakers.add(t.id);
    for(const dx of companions[t.id]||[]) speakers.add(t.id+dx);
    assert.ok(actor.matrix.every(Number.isFinite) && actor.pose.every(Number.isFinite));
    assert.ok(actor.small<=actor.medium && actor.medium<=actor.mesh && actor.shadow<=actor.mesh,t.id);
  }
  for (const key of ['porter',0,1,2,3,4,5,6]) street.actor(key,[0,110,0],1,0);
  assert.deepEqual(speakers,new Set(Object.keys(people[name])),name+' speaker coverage');
  console.log(name,speakers.size,'speakers ok');
}
