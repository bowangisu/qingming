// Check the baked, walkable geometry independently of the browser and original scan.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = path => JSON.parse(readFileSync(new URL('../'+path, import.meta.url)));
const plans = read('life/world-layout.json').models;
const used = new Set();

// For two rectangular footprints, a separating axis must be normal to one of their edges.
function separate(a, b) {
  for (const poly of [a,b]) for (let i=0; i<2; i++) {
    const [x,z] = poly[i], [u,v] = poly[i+1];
    const project = ([px,pz]) => (px-x)*(z-v) + (pz-z)*(u-x);
    const p = a.map(project), q = b.map(project);
    if (Math.max(...p) <= Math.min(...q) || Math.max(...q) <= Math.min(...p)) return true;
  }
  return false;
}

for (const scene of ['road','willow','grain','bridge','gate','tavern','end']) {
  const {models} = read('assets/world/'+scene+'/scene.json');
  const boxes = [];
  for (const m of models) {
    const id = m.id === 'gate-platform-back' ? 'gate-platform' : m.id;
    const plan = plans[id];
    assert.ok(plan, 'Missing plan for '+id);
    used.add(id);
    const count = m.pos.length/3;
    assert.equal(m.uv.length, count*2, id);
    assert.equal(m.paintDepth?.length ?? 0, count, id);
    assert.ok([...m.pos,...m.uv,...(m.paintDepth ?? [])].every(Number.isFinite), id);
    if (m.foot.kind !== 'box') continue;
    const {pts,y} = m.foot;
    const [a,b,c,d] = pts;
    const len = ([x,z],[u,v]) => Math.hypot(u-x,v-z);
    assert.ok(Math.abs(len(a,c)-len(b,d)) < .3, id+' skewed corners');
    assert.ok(Math.abs(len(a,b)-plan.size[0]) < .2, id+' frontage');
    // The gate's two halves each cover only a portion of its depth.
    if (m.kind !== 'block') assert.ok(Math.abs(len(a,d)-plan.size[1]) < .2, id+' depth');
    const top = y+plan.size[2];
    for (const other of boxes) {
      if (other.top <= y || top <= other.y) continue;
      assert.ok(separate(pts,other.pts), scene+' overlap between '+m.id+' and '+other.id);
    }
    boxes.push({id:m.id, pts, y, top});
  }
  console.log(scene, boxes.length, 'rectangular footprints checked');
}
assert.deepEqual([...used].sort(), Object.keys(plans).sort());
