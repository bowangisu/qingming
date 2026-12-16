// Ground coordinates use the same scale as the local character models.
// A rounded margin around the actual wall edges preserves angled streets
// and open doorways. Cache bounds because route building queries every cell.
export function footprint(points,pad) {
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  const x0=Math.min(...xs)-pad,x1=Math.max(...xs)+pad;
  const z0=Math.min(...zs)-pad,z1=Math.max(...zs)+pad;
  const edges=points.map(([x,z],i)=>{
    const [u,v]=points[(i+1)%points.length],dx=u-x,dz=v-z;
    return {x,z,v,dx,dz,inv:1/(dx*dx+dz*dz||1)};
  });
  return (x,z)=>{
    if(x<x0||x>x1||z<z0||z>z1) return false;
    let inside=false;
    for(const e of edges) {
      const a=x-e.x,b=z-e.z;
      if((e.z>z)!==(e.v>z) && a<e.dx*b/e.dz) inside=!inside;
      const t=Math.max(0,Math.min(1,(a*e.dx+b*e.dz)*e.inv));
      if((a-e.dx*t)**2+(b-e.dz*t)**2<pad*pad) return true;
    }
    return inside;
  };
}

// Circles along the long axis approximate a mount or wagon. Only nearby
// bodies on this level matter. Keep the bridge deck separate from its boats.
export function nearbyBodies(actors,porter,height,range=350) {
  const bodies=[];
  for(const a of actors) {
    if(a.alpha<.28) continue;
    const [x,y,z]=a.pos;
    if(Math.abs(x-porter.x)>range || Math.abs(z-porter.z)>range ||
       Math.abs(y-porter.y)>height*.78) continue;
    function add(offset,r) {
      const radius=r*a.scale+height*.19;
      bodies.push({id:a.npc??a.source??a.key,x:x+offset*a.scale*Math.cos(a.angle),z:z+offset*a.scale*Math.sin(a.angle),radius});
    }
    if(a.pedestrian || a.key==='seated') add(0,19);
    else if(a.mount) for(const d of [-43,0,43]) add(d,25);
    else if(['festival','sedan','baskets','logs','basket-handcart','covered-handcart','cart','ox-wagon'].includes(a.key))
      for(const d of [-57,0,57]) add(d,36);
  }
  return bodies;
}

// Project motion onto contact tangents, then try the two axes for wall
// sliding. Short steps prevent tunnelling even during a long sprint frame.
export function walk(body,dx,dz,bodies,ground,bounded=false) {
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/4));
  function attempt(x,z) {
    const y=ground(x,z);
    if(y===null || Math.abs(y-body.y)>14) return false;
    for(const b of bodies) {
      const d2=(x-b.x)**2+(z-b.z)**2;
      // If a walker has stepped into us, always allow a step back out.
      if(d2<b.radius*b.radius-.001 && d2<(body.x-b.x)**2+(body.z-b.z)**2-.001) return false;
    }
    body.x=x;body.y=y;body.z=z;
    return true;
  }
  for(let i=0;i<n;i++) {
    let u=dx/n,v=dz/n;
    const {x,z}=body;
    for(const b of bodies) {
      const a=x+u-b.x,c=z+v-b.z,d2=a*a+c*c;
      if(d2>=b.radius*b.radius) continue;
      const d=Math.sqrt(d2);
      if(d<.001) continue;
      const push=Math.min(4,b.radius-d);
      u+=push*a/d;v+=push*c/d;
    }
    // Several people can contact a basket at once. Keep the tangent
    // direction without adding all of their pushes to the walking speed.
    if(bounded) {
      const maxStep=Math.hypot(dx,dz)/n,step=Math.hypot(u,v);
      if(step>maxStep) { u*=maxStep/step;v*=maxStep/step; }
    }
    if(!attempt(x+u,z+v) && !attempt(x+u,z)) attempt(x,z+v);
  }
}

// The baskets hang at (-3 ± 12, ±52) in the 100-unit figure's local
// ground plane. Turn the shoulder pole and hands together near a jamb,
// leaving foot direction alone. Hysteresis prevents flipping sides.
export function shoulderTurn(body,height,ground,bodies,previous,dt) {
  const {x,z,hx,hz,vx,vz}=body,scale=height/100;
  function score(angle) {
    const c=Math.cos(angle),s=Math.sin(angle);
    const u=(hx*c-hz*s)*scale,v=(hz*c+hx*s)*scale;
    let cost=angle*angle+.42*(angle-previous)**2;
    for(const side of [-1,1]) {
      const a=x+u*(side*12-3)-v*52*side,b=z+v*(side*12-3)+u*52*side;
      if(ground(a,b)===null) cost+=8;
      if(ground(a+.17*vx,b+.17*vz)===null) cost+=4;
      for(const p of bodies) {
        const d2=(a-p.x)**2+(b-p.z)**2;
        if(d2<p.radius**2) cost+=8*(1-d2/(p.radius*p.radius));
      }
    }
    return cost;
  }
  let target=0,best=score(0);
  if(best>.001) for(let i=1;i<=6;i++) for(const side of [-1,1]) {
    const angle=i*side*.19,value=score(angle);
    if(value<best) {best=value;target=angle;}
  }
  return previous+Math.max(-dt*4,Math.min(dt*4,target-previous));
}
