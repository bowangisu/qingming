// All station coordinates use the same X,Z plane as the walking routes.
export const trips={
  horse:{scene:'road',start:[36664,214],goal:[35952,276],from:[36665,135],
    title:'Charcoal Road',objective:'Cross the plank bridge',done:'Across the stream',
    enter:'Mount horse',leave:'Dismount',boost:'Gallop',scale:.9,speed:174,run:233,fast:298,turn:1.85,camera:510},
  boat:{scene:'bridge',start:[19260,600],goal:[18075,1280],from:[19260,377],
    title:'Rainbow Bridge',objective:'Row beneath the arch',done:'Under Rainbow Bridge',
    enter:'Board skiff',leave:'Go ashore',boost:'Row harder',scale:.88,speed:134,fast:198,turn:1.05,camera:615},
  cart:{scene:'tavern',start:[5210,-58],goal:[4410,-58],from:[5400,-69],
    title:'Sun Tavern',objective:'Deliver the baskets',done:'Baskets delivered',
    enter:'Push cart',leave:'Let go',boost:'Hurry',scale:1.06,speed:78,fast:115,turn:1.5,camera:560}
};

const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const delta=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b));
// The oarsman sits facing the stern. The hull and oar locks stay in
// bow coordinates, but the player steers in the direction they look.
const seatOffset=kind=>kind==='boat'?Math.PI:0;
export const riderHeading=v=>v.half?v.angle:v.angle-seatOffset(v.kind);
export function parked(kind) {
  const spec=trips[kind], [x,z]=spec.start;
  return {kind,spec,x,z,y:kind==='boat'?0:110,angle:Math.atan2(spec.goal[1]-z,spec.goal[0]-x)+seatOffset(kind),
    stride:0,run:false,fast:false,
    speed:0,travel:0,active:false,elapsed:0,turn:0,blocked:false,complete:false,target:null};
}

export function point(v,forward,side=0) {
  const c=Math.cos(v.angle),s=Math.sin(v.angle);
  return [v.x+forward*c-side*s,v.z+forward*s+side*c];
}

// Keep the skiff within the actual river polygon. Approximate each moored
// hull with a row of discs along its keel, leaving room for the oars.
export function channel(world,water,span,fleet=new Map()) {
  const obstacles=[];
  for(const b of [world.boat,...world.boats]) {
    if(fleet.get(b.spec?.id)?.detached) continue;
    for(let k=0;k<=56;k+=4) {
      const width=b.beam(k/56), [x,,z]=b.P(k,width/2,0);
      obstacles.push([x,z,width*.49+34]);
    }
  }
  for(const a of world.market||[]) if(a.key==='barge' && !a.underway) {
    const m=a.model;
    for(let i=-200;i<=200;i+=50)
      obstacles.push([m[12]+i*m[0],m[14]+i*m[2],48*Math.hypot(m[0],m[2])+34]);
  }
  for(const v of fleet.values()) if(v.half && v.detached)
    for(let i=-4;i<=4;i++) obstacles.push([...point(v,i*v.half*.21),v.beam*.89+28]);
  return (x,z)=>{
    if(x<17385 || x>20100 || !water(x,z)) return false;
    const {s,off}=span(x,z),sh=world.bridge.sh;
    if(off>-48 && off<sh.W+48 && (s<0 || s>sh.L || sh.soffit(s)<152)) return false;
    return !obstacles.some(([a,b,r])=>(x-a)**2+(z-b)**2<r*r);
  };
}

// The axle, the hands behind it and both wheels must clear a turn.
// Sample the full hull as it pivots, even when the boat is coasting.
const traces={
  horse:[[-54,0],[0,0],[58,0],[26,17],[26,-17],[-32,17],[-32,-17]],
  cart:[[-121,0],[-77,0],[-52,38],[-52,-38],[0,-46],[0,46],[0,0],[57,36],[57,-36],[62,0]],
  boat:[[-126,0],[126,0],[0,0],...[-86,-42,0,42,86].flatMap(x=>[[x,33],[x,-33]])]
};
// Riders meet people along a single rounded spine. A person can step
// between two of the terrain probes. In that case testing each probe for
// separation independently would forbid both forward and reverse motion.
function spineDistance(p,b,k) {
  const c=Math.cos(p.angle),s=Math.sin(p.angle),x=b.x-p.x,z=b.z-p.z;
  const along=clamp(x*c+z*s,-44*k,48*k);
  return (x-along*c)**2+(z-along*s)**2;
}
export function fits(v,valid,bodies=[],previous=null) {
  if(v.kind==='horse') {
    const k=v.spec.scale;
    for(const b of bodies) {
      const d=spineDistance(v,b,k);
      if(d<(b.radius+10*k)**2 && (!previous || d+1e-6<spineDistance(previous,b,k))) return false;
    }
  }
  for(const [u,w] of v.trace||traces[v.kind]) {
    const [x,z]=point(v,u*v.spec.scale,w*v.spec.scale);
    if(!valid(x,z)) return false;
    if(v.kind==='cart') for(const b of bodies) {
      const d2=(x-b.x)**2+(z-b.z)**2;
      if(d2>=b.radius**2) continue;
      // A passerby may have walked into a stationary vehicle. Allow a
      // turn or reverse that takes the contact point away from them.
      if(!previous) return false;
      const [px,pz]=point(previous,u*v.spec.scale,w*v.spec.scale);
      if(d2<(px-b.x)**2+(pz-b.z)**2) return false;
    }
  }
  return true;
}

// At a post, try turning around a planted forefoot or hind foot when a
// centre pivot would drive the other end through the obstacle.
function pivot(v,old,valid,bodies) {
  const k=v.spec.scale;
  for(const offset of [58,-54,26,-32]) {
    const arm=offset*k;
    v.x=old.x+arm*(Math.cos(old.angle)-Math.cos(v.angle));
    v.z=old.z+arm*(Math.sin(old.angle)-Math.sin(v.angle));
    if(fits(v,valid,bodies,old)) return true;
  }
  v.x=old.x;v.z=old.z;
  return false;
}

// Project a glancing step onto a clear direction. Always test the full
// footprint and shorten the stride in proportion to the lost forward motion.
function glance(v,old,dist,steer,valid,bodies) {
  const first=steer<0?-1:1;
  for(const bend of [.32,.65,1.04]) for(const side of [first,-first]) {
    const angle=v.angle+side*bend,step=dist*Math.cos(bend);
    v.x=old.x+Math.cos(angle)*step;
    v.z=old.z+Math.sin(angle)*step;
    if(fits(v,valid,bodies,old)) return step;
  }
  return 0;
}

export function drive(v,dt,control,valid,bodies=[]) {
  const {spec,kind}=v,boat=kind==='boat';
  const max=control.fast?spec.fast:control.run && spec.run?spec.run:spec.speed;
  let {forward,steer}=control;
  if(forward||steer) v.target=null;
  if(v.target) {
    const x=v.target[0]-v.x,z=v.target[1]-v.z,d=Math.hypot(x,z);
    const err=delta(Math.atan2(z,x),riderHeading(v));
    if(d<27) v.target=null;
    else {
      steer=clamp(err*2,-1,1);
      forward=clamp((d-15)/(boat?148:69),0,1)*Math.max(0,Math.cos(err));
    }
  }
  v.blocked=false;
  const n=Math.max(1,Math.ceil(dt*90)),h=dt/n;
  for(let i=0;i<n;i++){
    v.turn+=(steer-v.turn)*(1-Math.exp(-h*(boat?4:10)));
    const wanted=forward*(forward<0?(kind==='horse'?spec.speed:max)*.48:max);
    v.speed+=(wanted-v.speed)*(1-Math.exp(-h*(boat?1.75:kind==='horse'?5:7)));
    if(Math.abs(v.speed)<.5 && !forward) v.speed=0;
    const rotation=v.turn*spec.turn*h;
    let dist=v.speed*h;
    const old={x:v.x,z:v.z,angle:v.angle};
    v.angle+=rotation;
    if(rotation && !fits(v,valid,bodies,old) &&
       !(kind==='horse' && pivot(v,old,valid,bodies))) v.angle=old.angle;
    old.angle=v.angle;old.x=v.x;old.z=v.z;
    if(!dist) continue;
    [v.x,v.z]=point(v,boat&&!v.half?-dist:dist);
    if(!fits(v,valid,bodies,old)) {
      dist=kind==='horse' ? glance(v,old,dist,steer,valid,bodies) : 0;
    }
    if(!dist) {
      v.x=old.x;v.z=old.z;v.speed=0;v.blocked=!!forward;
      if(!steer) v.target=null;
    } else {
      v.travel+=dist;
      if(kind==='horse') v.stride+=dist/(spec.scale*horseGait(spec,v.speed).length);
    }
  }
  if(!boat) v.y=valid(v.x,v.z);
  if(!spec.goal) return null;
  const remaining=Math.hypot(spec.goal[0]-v.x,spec.goal[1]-v.z);
  if(remaining<95) v.complete=true;
  return remaining;
}

// Carry the stride phase through speed changes so a hoof never jumps
// from the end of one step to the middle of another.
function horseGait(spec,speed) {
  const run=clamp((speed-spec.speed)/(spec.run-spec.speed),0,1);
  const gallop=clamp((speed-spec.run)/(spec.fast-spec.run),0,1);
  return {run,gallop,length:74+20*run+14*gallop};
}

// Passenger and vehicle are separate meshes so boarding can follow an
// arc, with the horse, hull or wheels still resting on the ground.
export function team(v,actor,t,still,poseAnimal) {
  const {kind,spec,angle,active,travel,speed}=v,k=spec.scale;
  const distance=travel/k,walking=active && !still && Math.abs(speed)>1;
  const y=v.y+(kind==='boat'&&!still?1.4*Math.sin(t*1.9):0);
  const key=kind==='horse'?'saddle':v.model||(kind==='boat'?'ferry':'basket-handcart');
  const frame=v.hull?null:actor(key,
    [v.x,y,v.z],k,angle,0,travel);
  if(frame && v.half) frame.source=v.asset||v.source;
  if(kind==='horse') {
    poseAnimal(frame,distance,walking,.54);
    if(walking) {
      const {run,gallop,length}=horseGait(spec,speed);
      // Diagonal pairs at a trot, three beats at a run, four at a gallop.
      const offsets=[0,.5+.16*run+.09*gallop,.5-.17*run-.17*gallop,.33*run+.19*gallop];
      const stance=.5-.08*run-.04*gallop;
      for(let i=0;i<4;i++) {
        const phase=v.stride+offsets[i],u=phase-Math.floor(phase);
        const swing=Math.max(0,(u-stance)/(1-stance));
        frame.step[2*i]=length*(stance/2-u+swing*swing*(3-2*swing));
        frame.step[2*i+1]=Math.sin(Math.PI*swing);
      }
      const cycle=v.stride*2*Math.PI;
      frame.pose[1]=1.7*(1-run)*Math.sin(2*cycle)+(2.4*run+.8*gallop)*Math.sin(cycle);
      frame.pose[2]=5.4*Math.sin(cycle);
    }
  }
  if(!active) return {frame};
  const phase=distance*Math.PI/24;
  const [x,z]=v.helm?point(v,v.helm[0],v.helm[1]):point(v,kind==='cart'?-(v.handle||121)*k:0);
  const seat=v.helm?v.helm[2]:kind==='horse'?55*k:0;
  const progress=still?1:Math.min(1,v.elapsed/.64);
  const f=progress*progress*(3-2*progress),start=v.board;
  const rise=kind==='cart'?0:Math.sin(progress*Math.PI)*k*29;
  const bounce=kind==='horse'&&walking?frame.pose[1]*k:0;
  const pos=[start[0]+(x-start[0])*f,start[1]+(y+seat-start[1])*f+rise+bounce,start[2]+(z-start[2])*f];
  const role=v.platform?'stern-pilot':v.helm?'pilot':{horse:'mounted',boat:'oarsman',cart:'driver'}[kind];
  const rider=actor(progress<.48?'traveller':role,pos,v.helm ? .9 : k,angle,0,travel);
  if(v.helm) {
    rider.pose=still?[0,0,0,0]:[.23*Math.sin(distance/43)*Math.min(1,Math.abs(speed)/42),0,v.turn,0];
  }
  if(rider.key==='driver') {
    rider.push={step:24,pushing:true};
    rider.pose[0]=walking?Math.sin(phase):0;
    rider.passing=walking?Math.cos(phase):0;
  }
  if(rider.key==='oarsman') {
    const weight=still?0:Math.min(1,Math.abs(speed)/56);
    rider.pose=[.48*Math.sin(distance/27)*weight,.21*Math.cos(distance/27)*weight-.10,still?0:v.turn,0];
  }
  return {frame,rider};
}
