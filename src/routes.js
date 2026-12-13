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

export function lanes(index,start,ground) {
  const pitch=24, cells=new Map();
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
  const ends=verges[index].map(p=>p && points[closest(p)]);
  function path(from,to) {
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
      let i=result.findIndex(pt=>clear(from,pt));
      if(i<0) i=result.length-1;
      from=result[i]; smooth.push(from); result.length=i;
    }
    return smooth;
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
