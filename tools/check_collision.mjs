// Standalone movement regressions. No renderer or game server required.
import assert from 'node:assert/strict';
import {footprint, nearbyBodies, shoulderTurn, walk} from '../src/collision.js';

const level=()=>110;
const start=()=>({x:0,y:110,z:0,hx:1,hz:0,vx:80,vz:0});
const wall=footprint([[90,-100],[92,-100],[92,100],[90,100]],17);
const street=(x,z)=>wall(x,z)?null:110;
assert.ok(wall(76,107) && !wall(76,114),'rounded exterior corner');
const angled=footprint([[0,20],[20,0],[22,2],[2,22]],4);
assert.ok(angled(8,8) && !angled(6,6),'diagonal wall margin');
let porter=start();
walk(porter,200,0,[],street);
assert.ok(porter.x<=73 && porter.x>=69,'long frame passed through a thin wall');
walk(porter,40,60,[],street);
assert.ok(porter.x<=73 && porter.z>59,'could not slide alongside wall');
walk(porter,-30,0,[],street);
assert.ok(porter.x<45,'could not back away from wall');

porter=start();
const person={pedestrian:true,alpha:1,npc:'witness',scale:1,angle:0,pos:[80,110,0]};
const crowd=nearbyBodies([person,{...person,pos:[20,0,0]},{...person,alpha:0}],porter,100);
assert.equal(crowd.length,1,'a hidden person or boat blocked the deck');
walk(porter,210,0,crowd,level);
assert.ok(Math.abs(porter.x-42)<.01,'ran through a stationary person');
walk(porter,20,65,crowd,level);
assert.ok(porter.z>50 && Math.hypot(porter.x-80,porter.z)>=38,'could not slip past a shoulder');
const horse=nearbyBodies([{...person,pedestrian:false,mount:true,angle:Math.PI/2}],porter,100);
assert.equal(horse.length,3);
assert.ok(horse[0].z<0 && horse[2].z>0,'mount colliders did not turn with rider');

porter=start();
const curb=(x,z)=>Math.abs(z)>43?null:110;
let turn=0;
for(let i=0;i<20;i++) turn=shoulderTurn(porter,100,curb,[],turn,1/30);
for(const side of [-1,1]) {
  const z=(side*12-3)*Math.sin(turn)+side*52*Math.cos(turn);
  assert.ok(curb(0,z)!==null,'basket hit an alley wall');
}
for(let i=0;i<20;i++) turn=shoulderTurn(porter,100,level,[],turn,1/30);
assert.equal(turn,0,'pole stayed twisted on the open road');
console.log('Wall clearance, sliding, people, mounts, vertical separation and basket turns passed');
