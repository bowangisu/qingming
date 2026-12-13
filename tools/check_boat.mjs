// Check the boat's local frame and the animated vertex buffer without WebGL.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildGrainBoat } from '../src/grain-boat.js';

const scene = JSON.parse(readFileSync(new URL('../assets/world/bridge/scene.json', import.meta.url)));
const boat = buildGrainBoat({
  mesh(vertices, indices, dynamic, painted, surface) {
    assert.ok(vertices.length && vertices.length % 8 === 0 && vertices.every(Number.isFinite));
    if (surface) {
      assert.ok(surface.length<=vertices.length/2 && surface.length%4===0);
      assert.ok(surface.every(Number.isFinite));
    }
    assert.ok(indices.length && indices.length % 3 === 0);
    assert.ok(indices.every(i => Number.isInteger(i) && i >= 0 && i < vertices.length / 8));
    return { size: vertices.length, dynamic };
  },
  update(mesh, vertices) {
    assert.ok(mesh.dynamic);
    assert.equal(vertices.length, mesh.size);
    assert.ok(vertices.every(Number.isFinite));
  },
}, scene.boat, scene.map);

assert.equal(boat.crewCount, 13);
assert.ok(boat.heads.size>boat.smallHeads.size);
const distance = (a,b) => Math.hypot(...a.map((v,i) => v-b[i]));
const keel = k => boat.P(k, boat.beam(k/56)/2, 0);
assert.ok(Math.abs(distance(keel(0),keel(56))-boat.len) < 1e-6);
assert.ok(distance(keel(28),boat.mid) < 1e-6);
const targets = [[-81,271,-57],[-46,303,93]];
const rig = boat.update(0,0,targets,[0,0]);
const mastLength = distance(boat.mb,boat.masthead(0));
let height = boat.masthead(0)[1];
for (let i=1; i<=32; i++) {
  const k = i/32;
  const tip = boat.masthead(k);
  assert.ok(tip[1] < height);
  assert.ok(Math.abs(distance(boat.mb,tip)-mastLength) < 1e-6);
  height = tip[1];
  assert.equal(boat.update(i/2,k,targets,[k,k*k]),rig);
}
assert.ok(distance(boat.top,boat.masthead(1)) < 1e-6);
console.log('Grain boat, crew and rig ok');
