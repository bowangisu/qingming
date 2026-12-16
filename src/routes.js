// Targets in the districts' ground coordinates, ordered countryside to city.
// Snap to the reachable side of each verge using the same collision test as the porter.
const verges=[
  [null,[35370,470]],
  [[31240,540],[29690,815]],
  [[29070,290],[26460,700]],
  [[20000,1940],[17460,140]],
  [[8410,-190],[5460,-85]],
  [[5870,-165],[3050,-130]],
  [[2720,-110],null]
];
const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);

export function lanes(index,start,ground,continuous=false) {
  const pitch=continuous?42:24, cells=new Map();
  function clear(a,b) {
    const n=Math.ceil(distance(a,b)/7);
    for(let i=1;i<n;i++)
      if(ground(a[0]+(b[0]-a[0])*i/n,a[1]+(b[1]-a[1])*i/n)===null) return false;
    return true;
  }
  const points=[start], links=[[]];
  cells.set(0,0);
  const moves=[[1,0],[0,1],[-1,0],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]];
  for(let i=0;i<points.length;i++) {
    for(const [dx,dz] of moves) {
      const x=points[i][0]+dx*pitch,z=points[i][1]+dz*pitch;
      const key=Math.round((x-start[0])/pitch)*1000+Math.round((z-start[1])/pitch);
      let j=cells.get(key);
      if(j===-1 || j<i) continue;
      if(j===undefined && ground(x,z)===null) { cells.set(key,-1); continue; }
      const pt=[x,z];
      if(!clear(points[i],pt)) continue;
      if(j===undefined) {
        j=points.length;
        cells.set(key,j); points.push(pt); links.push([]);
      }
      links[i].push(j); links[j].push(i);
    }
  }
  function closest(p,score=distance) {
    let best=Infinity,at=0;
    points.forEach((q,i)=>{const s=score(q,p); if(s<best) {best=s;at=i;}});
    return at;
  }
  const ends=continuous?[null,null]:verges[index].map(p=>p && points[closest(p)]);
  function segment(from,to) {
    const first=closest(from,(a,b)=>distance(a,b)+(distance(a,b)<64 && !clear(a,b)?100:0));
    const last=closest(to),queue=[first],previous=new Int32Array(points.length).fill(-1);
    previous[first]=first;
    for(let k=0;k<queue.length && previous[last]===-1;k++) {
      for(const next of links[queue[k]]) if(previous[next]===-1) {
        queue.push(next);
        previous[next]=queue[k];
      }
    }
    const result=[];
    for(let n=last;n!==first;n=previous[n]) result.push(points[n]);
    result.push(points[first]);
    // Keep corners at obstacles, walk in a straight line across open ground.
    const smooth=[];
    while(result.length) {
      // Limit smoothing to the local road. Testing sightlines to the far
      // end of the scroll at every corner would grow quadratically.
      let i=-1;
      for(let k=continuous?Math.max(0,result.length-42):0;k<result.length;k++) if(clear(from,result[k])) {i=k;break}
      if(i<0) i=result.length-1;
      from=result[i]; smooth.push(from); result.length=i;
    }
    return smooth;
  }
  // Take the street bends through the gaps between tracings instead of
  // following the shortest grid path along a roof or the river's edge.
  const bends=[[10400,104],[11550,246],[13600,43],[15700,-158],[17480,-117],
    [19040,2040],[21240,2040],[22700,1980],[24160,1130],[25600,870],
    [31600,760],[33200,939],[34700,822]];
  function path(from,to) {
    if(!continuous) return segment(from,to);
    const waypoints=bends.filter(([x])=>x>Math.min(from[0],to[0])+370 && x<Math.max(from[0],to[0])-370);
    if(from[0]>to[0]) waypoints.reverse();
    const route=[];
    for(const dest of [...waypoints,to]) {
      const leg=segment(from,dest);
      route.push(...leg);
      from=leg.at(-1);
    }
    return route;
  }
  function beside([x,y,z],height) {
    return points[closest([x,z],(q,p)=>{
      const d=distance(q,p);
      if(d>height*2.25 || d<height*.8) return 5000+d;
      return Math.abs(d-height*1.25)+Math.abs(ground(...q)-y)*2+
        (clear(q,p)?0:500)+Math.abs(q[1]-z+height*.83)*.25;
    })];
  }
  return {ends,path,beside,home:start};
}

// A delivery route is planned against buildings and water. When a moving
// queue blocks a corner, find a short way around the actual people and
// wagons. Rejoin the existing path beyond them without moving the player.
export function detour(porter,path,bodies,ground) {
  const start=[porter.x,porter.z],pitch=14;
  const goals=[];
  let a=start,travel=0;
  for(const [i,b] of path.entries()) {
    const len=distance(a,b);
    for(let s=32;s<len && travel+s<=300;s+=32)
      goals.push({i,p:[a[0]+(b[0]-a[0])*s/len,a[1]+(b[1]-a[1])*s/len]});
    travel+=len;
    if(travel>300) break;
    goals.push({i:i+1,p:b});
    a=b;
  }
  goals.reverse();
  function clear(a,b) {
    const n=Math.ceil(distance(a,b)/4);
    let y=ground(...a);
    for(let k=1;k<=n;k++) {
      const x=a[0]+(b[0]-a[0])*k/n,z=a[1]+(b[1]-a[1])*k/n;
      const h=ground(x,z);
      if(h===null || Math.abs(h-y)>14) return false;
      for(const actor of bodies) {
        const r=actor.radius+3;
        const d=(x-actor.x)**2+(z-actor.z)**2;
        if(d<r*r && d<=(a[0]-actor.x)**2+(a[1]-actor.z)**2) return false;
      }
      y=h;
    }
    return true;
  }
  const queue=[{p:start}],seen=new Set([0]);
  for(let i=0;i<queue.length;i++) {
    const cell=queue[i],{p}=cell;
    for(const goal of goals) {
      if(distance(start,goal.p)<32 && goal.i!==path.length) continue;
      if(distance(p,goal.p)>142 || !clear(p,goal.p)) continue;
      const route=[goal.p];
      let last=goal.p;
      for(let c=cell;c.parent;c=c.parent) {
        if(!clear(c.parent.p,last)) {route.push(c.p);last=c.p;}
      }
      path.splice(0,goal.i,...route.reverse());
      return;
    }
    for(let i=-1;i<=1;i++) for(let j=-1;j<=1;j++) {
      const q=[p[0]+pitch*i,p[1]+pitch*j];
      const key=Math.round(q[0]-start[0])*1000+Math.round(q[1]-start[1]);
      if(seen.has(key) || distance(q,start)>270 || !clear(p,q)) continue;
      seen.add(key);queue.push({p:q,parent:cell});
    }
  }
}
