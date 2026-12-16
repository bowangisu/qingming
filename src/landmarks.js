// The static shadow pass consumes world positions. Place each structure once
// on upload, leaving the boat rig and the street actors in their local frames.
import {studies, loadStudy} from './studies.js';
import {districtProps} from './morning.js';

function place(model, [x,y,z], c=1, s=0, width=1, depth=1, levels=null) {
  const vertices=model.vertices.slice();
  for(let i=0;i<vertices.length;i+=8) {
    const u=vertices[i]*width, v=vertices[i+2]*depth, h=vertices[i+1];
    const sy=levels ? h>150 ? (levels[2]-levels[1])/66 : (levels[1]-levels[0])/150 : 1;
    vertices[i]=x+c*u-s*v;
    vertices[i+1]=levels && h>150 ? levels[1]+(h-150)*sy : y+h*sy;
    vertices[i+2]=z+s*u+c*v;
    const nx=vertices[i+5]/width, ny=vertices[i+6]/sy, nz=vertices[i+7]/depth;
    const mag=Math.hypot(nx,ny,nz)||1;
    vertices[i+5]=(c*nx-s*nz)/mag;
    vertices[i+6]=ny/mag;
    vertices[i+7]=(s*nx+c*nz)/mag;
  }
  return {...model,vertices};
}

function plan(id,scene,first,morning) {
  const jobs=[];
  for(const [name,item] of Object.entries(studies)) {
    if(item.scene!==id || (first && item.origin)) continue;
    jobs.push([name==='seller' && morning?'tea-vendor':name,item.subject,item.origin && [item.origin]]);
  }
  if(first) return jobs;
  if(morning && id==='tavern') jobs.push(['willow-host','tea-host']);
  // The tavern already has a painted subject called "parasol".
  if(morning) for(const name of districtProps[id]||[]) jobs.push([name,'prop/'+name]);
  if(scene.bridge) {
    const {feet:[[x,z],[u,v]],L}=scene.bridge;
    jobs.push(['rainbow','bridge',[[x,0,z],(u-x)/L,(v-z)/L]]);
    jobs.push(['freighter','boat'],['horse','wine-horse']);
    if(morning) {
      for(const name of ['parasol','willow','barge','riverside']) jobs.push([name,name]);
      jobs.push(['shop-4','market-shop']);
    }
  }
  if(id==='gate') jobs.push(['gate','gate-tower',[[6937,516,115]]],['camel','camel-a'],['camel','camel-b']);
  if(id==='tavern') jobs.push(['camel','camel-a']);
  if(id==='grain') {
    jobs.push(['grain','grain-boat']);
    for(const key of ['boat-2','boat-3','boat-left']) jobs.push(['barge',key]);
  }
  if(!['bridge','grain','gate','tavern'].includes(id) && !(morning && id==='end')) return jobs;
  for(const m of scene.models) {
    if(m.arch?.style!=='shop' && !(id==='grain' && ['tea-shed','upper-shed','hall'].includes(m.id))) continue;
    const [[x,z],[u,v],[a,b],[p,q]]=m.foot.pts;
    const w=Math.hypot(u-x,v-z), d=Math.hypot(p-x,q-z);
    const bays=Math.min(5,Math.max(2,Math.round(w/m.arch.bay)));
    // The shed on the opposite bank looks north onto the river.
    const dir=m.id==='thatched-shed' ? -1 : 1;
    jobs.push(['shop-'+bays,m.id,[[(x+a)/2,m.foot.y,(z+b)/2],
      dir*(u-x)/w,dir*(v-z)/w,w/(96*bays),d/180,m.arch.y]]);
  }
  return jobs;
}

export async function districtStudies(id,scene,first=false,load=loadStudy,morning=!first) {
  const assets=new Map();
  const results=await Promise.allSettled(plan(id,scene,first,morning).map(async ([name,key,transform])=>{
    if(!assets.has(name)) assets.set(name,load(name,first));
    const mesh=await assets.get(name);
    return [key,transform ? place(mesh,...transform) : mesh];
  }));
  for(const r of results) if(r.status==='rejected') console.warn('Procedural fallback',r.reason);
  return results.filter(r=>r.status==='fulfilled').map(r=>r.value);
}
