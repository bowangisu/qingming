// Decode the actual Blender exports and check their placement against game data.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {districtStudies} from '../src/landmarks.js';
import {decodeStudy} from '../src/studies.js';
import {shopWalls} from '../src/construction.js';
import {districtMarket, districtProps, wharfRoute} from '../src/morning.js';

function checkDistrict(id,meshes,scene) {
  const {river}=scene;
  function water(x,z) {
    if(!river) return false;
    let inside=false;
    for(let i=0,j=river.length-1;i<river.length;j=i++) {
      const [a,b]=river[j], [c,d]=river[i];
      if((b>z)!==(d>z) && x<a+(c-a)*(z-b)/(d-b)) inside=!inside;
    }
    return inside;
  }
  const street={trunks:[]};
  const sh={at:()=>[0,0,0],deck:()=>0,W:0};
  const market=districtMarket(id,meshes,{street,bridge:{sh},solids:[]},scene.bank);
  assert.equal(market.length,{bridge:29,gate:49,tavern:42,grain:41,road:30,willow:38,end:34}[id]);
  assert.equal(street.trunks.length,{bridge:15,gate:12,tavern:12,grain:11,road:12,willow:15,end:11}[id]);
  for(const key of districtProps[id]||[]) assert.ok(market.some(item=>item.key===key),'unused '+key);
  for(const item of market) {
    assert.ok(item.model.every(Number.isFinite) && item.radius>0,item.key);
    if(item.block) for(const [x,z] of item.block) assert.ok(!water(x,z),item.key+' in water '+[x,z]);
    if(item.deck) {
      assert.ok(item.deck.poly.slice(0,2).every(pt=>water(...pt)),'pier misses river');
      assert.ok(item.deck.poly.slice(2).every(pt=>!water(...pt)),'pier misses bank');
    }
  }
  for(const {root:[x,,z],r} of street.trunks) {
    for(let i=0;i<12;i++) assert.ok(!water(x+r*Math.cos(i*Math.PI/6),z+r*Math.sin(i*Math.PI/6)), 'willow at '+[x,z]);
  }
  if(id==='grain') for(const loop of scene.walks.loops) {
    const name=loop.who[0].standee;
    if(!name.startsWith('porter-')) continue;
    const [x,,z]=scene.trees.find(t=>t.id===name).p;
    const dz=-loop.dir[1]/scene.map.s, dx=loop.dir[0]-scene.map.a*dz;
    const length=Math.hypot(dx,dz);
    const route={...loop,d:[dx/length,0,dz/length]};
    let previous;
    for(let i=0;i<600;i++) {
      const {off,alpha}=wharfRoute(route,i/30,1);
      assert.equal(alpha,1);
      assert.ok(!water(x+off[0],z+off[2]),name+' left bank');
      if(previous) {
        const step=Math.hypot(off[0]-previous[0],off[2]-previous[2]);
        assert.ok(Math.abs(step-loop.speed/30)<.001,name+' discontinuous route');
      }
      previous=off;
    }
  }
  for(const {key,mesh,model:m} of market) {
    if(key!=='barge') continue;
    const v=mesh.vertices;
    for(let i=0;i<v.length;i+=8) {
      const x=m[0]*v[i]+m[8]*v[i+2]+m[12], z=m[2]*v[i]+m[10]*v[i+2]+m[14];
      assert.ok(water(x,z),'barge at '+[m[12],m[14]]+' crosses the bank at '+[x,z]);
    }
  }
}

const read=path=>readFileSync(new URL('../'+path,import.meta.url));
const scenes={bridge:16,grain:17,gate:15,tavern:14,road:5,willow:6,end:11};
for(const [id,count] of Object.entries(scenes)) {
  const scene=JSON.parse(read('assets/world/'+id+'/scene.json'));
  const loaded=new Set();
  let bytes=0;
  const meshes=new Map(await districtStudies(id,scene,false,async name=>{
    assert.ok(!loaded.has(name),'duplicate request for '+name);
    loaded.add(name);
    const file=read('assets/studies/refined/'+name+'.glb');
    bytes+=file.byteLength;
    return decodeStudy(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength));
  }));
  assert.equal(meshes.size,count);
  checkDistrict(id,meshes,scene);
  assert.ok(bytes<11*1024*1024);
  for(const [key,m] of meshes) {
    const building=scene.models.find(b=>b.id===key);
    const bounds=[[Infinity,-Infinity],[Infinity,-Infinity],[Infinity,-Infinity]];
    const finishes=new Set();
    for(let i=0;i<m.vertices.length;i+=8) {
      for(let d=0;d<3;d++) {
        const value=m.vertices[i+d];
        bounds[d][0]=Math.min(bounds[d][0],value);
        bounds[d][1]=Math.max(bounds[d][1],value);
      }
      finishes.add(m.surface[i/2+2]);
      if(building) assert.equal(m.vertices[i+4],0);
    }
    assert.ok(bounds.flat().every(Number.isFinite));
    assert.ok([...finishes].every(f=>f>=21 && f<=36));
    if(building) {
      assert.ok(finishes.has(32));
      assert.ok(Math.abs(bounds[1][0]-scene.bank)<8,key+' foundation');
      assert.ok(Math.abs(bounds[1][1]-building.arch.y[2])<80,key+' ridge');
      for(const [x,z] of building.foot.pts) {
        assert.ok(x>=bounds[0][0] && x<=bounds[0][1] && z>=bounds[2][0] && z<=bounds[2][1]);
      }
      if(building.open) {
        const walls=shopWalls(building);
        const [a,b,,d]=building.foot.pts;
        const bays=Math.min(5,Math.round(Math.hypot(a[0]-b[0],a[1]-b[1])/building.arch.bay));
        const flip=key==='thatched-shed';
        function blocked(u,v) {
          const [x,z]=a.map((p,i)=>p+(b[i]-p)*(flip?1-u:u)+(d[i]-p)*(flip?1-v:v));
          return walls.some(poly=>{
            // All four edges of these oriented rectangles wind in the same direction.
            const sides=poly.map(([px,pz],j)=>{
              const [qx,qz]=poly[(j+1)%4];
              return Math.sign((qx-px)*(z-pz)-(qz-pz)*(x-px));
            });
            return sides.every(n=>n===sides[0]);
          });
        }
        const entry=(Math.floor(bays/2)+.5)/bays;
        for(let i=-2;i<=6;i++)assert.ok(!blocked(entry,i/10),key+' aisle');
        assert.ok(blocked(.5/bays,0),key+' counter');
        assert.ok(blocked(entry,.9),key+' shelves');
      }
    }
    if(key==='bridge') {
      // Both outer top edges of the planks should follow the walkable curve.
      const {feet:[[x,z],[u,v]],L,rise,deck_power}=scene.bridge;
      const stations=new Set();
      for(let i=0;i<m.vertices.length;i+=8) {
        const t=((m.vertices[i]-x)*(u-x)+(m.vertices[i+2]-z)*(v-z))/(L*L);
        if(t<0||t>1) continue;
        const h=scene.bank+rise*Math.sin(t*Math.PI)**deck_power;
        if(Math.abs(h-m.vertices[i+1])<2) stations.add(Math.round(t*90));
      }
      assert.ok(stations.size>=89);
    }
    if(key==='boat') {
      assert.ok(bounds[1][0]<0 && bounds[1][1]<=161 && bounds[1][1]>=157);
      assert.ok(bounds[0][0]<0 && bounds[0][1]>790);
    }
  }
  if(id==='gate') assert.equal(meshes.get('camel-a'),meshes.get('camel-c'));
  if(id==='grain') assert.equal(meshes.get('boat-left'),meshes.get('boat-3'));
  if(id==='bridge') {
    assert.equal(meshes.get('street-horse'),meshes.get('wine-horse'));
    for(const key of ['willow','parasol','market-shop','barge','riverside']) assert.ok(meshes.get(key)?.indices.length,key);
  }
  console.log(id,meshes.size,'placements',loaded.size,'files',bytes,'bytes');
}
