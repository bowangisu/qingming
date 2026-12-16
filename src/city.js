// The district bakes use master-scroll pixels in one oblique projection.
// Cut only the texture atlas at the joins. Roads and geometry remain continuous.
export const cityIds=['end','tavern','gate','bridge','grain','willow','road'];
export const districtAt=x=>x<2900?'end':x<5790?'tavern':x<12650?'gate':x<23400?'bridge':x<29400?'grain':x<33650?'willow':'road';
// Both rivers leave the visible scroll. Close the three banks beyond the
// walkable area, so the water shader, footsteps and boat hulls agree.
function waterways(parts) {
  const b=parts.bridge.river,g=parts.grain.river,r=parts.road.river;
  const south=[[9650,6000],[10080,2770],[11200,2050],[11990,1620],[12820,1110],
    [13740,690],...b.slice(0,23),[24000,-2040],[24350,-6000]];
  const north=[[31000,-6000],...g.slice(2),[24400,540],[23500,970],
    ...b.slice(24),[12540,2490],[11740,3070],[11060,6000]];
  const stream=[[31920,305],...r.slice(0,20),[41000,-2180],[41000,-1415],
    ...r.slice(22),[31920,305]];
  const banks=[[[-3200,-6000],...south.slice().reverse(),[-3200,6000]]];
  // The stream is a notch in the east bank, not a second land layer.
  banks[1]=[...north.slice().reverse(),[41000,-6000],...stream.slice(0,21).reverse(),...stream.slice(21).reverse().slice(1),[41000,6000]];
  return {banks,edges:[south,north,stream],water:[...south,...north]};
}
export const isCity=id=>cityIds.includes(id);
// The near rooflines must leave the painted roadway visible. A move
// towards the viewer lowers a roof by .5px and shifts it left by .7px
// per unit of Z. Correct X separately and move the footprint with it.
const shifts={
  'south-gable':[317,-428],'south-long':[100,-510],'sw-hall':[53,-340],
  'south-hall':[320,-285],'market-shed':[283,-186],
  // The inn and east hall shared a parcel in the two bakes. The scan
  // shows the inn's roof above the hall, behind the foreground shop.
  inn:[-335,750]
};
const rise={'gate-tower':1.29,'sun-tavern':1.29,'shop-a':1.17,'shop-b':1.17,
  'zhao-shop':1.22,'zhao-west':1.22,restaurant:1.17,'restaurant-upper':1.12};
function fit(m) {
  const [dx,dz]=shifts[m.id]||[0,0],scale=rise[m.id]||1;
  if(!dx && !dz && scale===1) return;
  const floor=m.arch.y[0],lift=h=>floor+(h-floor)*scale;
  for(const arr of [m.pos,m.edges,m.plain?.pos]) if(arr)
    for(let i=0;i<arr.length;i+=3) {
      arr[i]+=dx;arr[i+1]=lift(arr[i+1]);arr[i+2]+=dz;
    }
  for(const p of m.foot.pts) {p[0]+=dx;p[1]+=dz}
  m.arch.y=m.arch.y.map(lift);
}
export function fitLandmarks(studies) {
  // The two landmark GLBs have baked elevations. Shop meshes already use
  // their fitted arch levels when placed by districtStudies.
  for(const [key,floor] of [['gate-tower',516],['sun-tavern',110]]) {
    const vertices=studies.get(key)?.vertices;
    if(!vertices) continue;
    for(let i=1;i<vertices.length;i+=8) vertices[i]=floor+(vertices[i]-floor)*rise[key];
  }
}
export const cityViews=[
  ['road','Country crossing',36450,938,1710],
  ['grove','Country lanes',33900,900,2170],
  ['willow','Willow path',30700,900,2130],
  ['grain','Grain wharf',27750,900,2140],
  ['quay','River market',24780,900,2100],
  ['bridge','Rainbow Bridge',19540,874,2130],
  ['approach','Road to the city',11800,900,2200],
  ['gate','Gate and caravan',6990,840,2200],
  ['shops','Camel train and shops',5840,890,1720],
  ['tavern','Sun Tavern',4670,827,2050],
  ['crossroads','Market crossroads',3050,878,1710],
  ['end','Dr. Zhao’s shop and well',1840,860,1760]
];
export function alignedViews(x,z) {
  const u=Math.round(x+.7*z),v=Math.round(1190-.5*z);
  const views=[['here','Where you are',Math.max(1640,Math.min(36650,u)),Math.max(640,Math.min(1160,v-240)),1600],...cityViews];
  return views.map(([id,name,cx,cy,size])=>({
    group:'Along the scroll',key:'city-'+id,name,
    box:[cx-size/2,cy-size*.4,cx+size/2,cy+size*.4],size,
    center:[cx,0,0],survey:true
  }));
}

// Direct scroll-to-clip matrix. Meshes still use depth testing, sunlight,
// normal maps and shadows. No scan or perspective camera in the 3D panel.
export function surveyView(box,aspect) {
  const [x,y,r,b]=box,cu=(x+r)/2,cv=(y+b)/2;
  const w=Math.max(r-x,(b-y)*aspect),h=w/aspect;
  const z=(1190-cv)*2,tgt=[cu-.7*z,110,z];
  const vp=[2/w,0,-.7/12000,0, 0,2/h,-.5/12000,0, 1.4/w,1/h,1/12000,0,
    -2*cu/w,2*(cv-1300)/h,(.7*tgt[0]+55-z)/12000,1];
  const eye=[tgt[0]+1190,960,z-1700];
  return {vp,tgt,eye,right:[1,0,.7],bb:[1,0],yaw:Math.atan(.7),pitch:.39,fov:.65};
}

export function joinCity(parts,start) {
  const models=new Map(),trees=[],loops=[],rects={...parts.bridge.sprites.rects},locations=[];
  for(const id of cityIds) {
    const s=parts[id];
    if(s.bank!==110 || s.map.a!==.7 || s.map.s!==.5 || s.map.c!==1300) throw Error('Different city projection');
    for(const m of s.models) {
      fit(m);
      if(!models.has(m.id)) models.set(m.id,{...m,district:id});
    }
    for(const [i,t] of s.trees.entries()) {
      // Both annotations trace the very same camel, handler and street tree.
      if(id==='tavern' && ['camel-a','gate-walker','city-tree'].includes(t.id)) continue;
      const sprite=id+'/'+t.sprite;
      rects[sprite]=s.sprites.rects[t.sprite];
      trees.push({...t,district:id,variant:i,sprite});
    }
    for(const loop of s.walks.loops) loops.push({...loop,district:id});
    const [u,v]=Array.isArray(s.walk.start)?s.walk.start:[19500,700],z=(1190-v)*2;
    // The common character has wider shoulders than the original rural
    // sprite. Leave enough room at the tea table and the wharf.
    const homes={bridge:[null,null],grain:[27724,699],gate:[8080,-102],willow:[29925,901]};
    locations.push({id,home:homes[id]||[u-.7*z,z]});
  }
  const curr=parts[start],bridge=parts.bridge,terrain=waterways(parts);
  return {...curr,city:{parts,locations,terrain},trees,models:[...models.values()],bank:110,
    walks:{loops,haul:bridge.walks.haul},sprites:{rects},walker:parts.grain.walker,region:[0,0,38414,1800],
    people:bridge.people,bridge:bridge.bridge,water:bridge.water,boat:bridge.boat,boats:bridge.boats,
    river:terrain.water,decks:parts.road.decks,
    walk:{...curr.walk,centre:[19207,1190],reach:19800},
    depth:{...curr.depth,range:[-1000,20500]}};
}

const canvas=(w,h)=>{
  const c=document.createElement('canvas');c.width=w;c.height=h;return c;
};
export async function cityTextures(parts,bitmap) {
  const raw={premultiplyAlpha:'none',colorSpaceConversion:'none'};
  const [preview,slices]=await Promise.all([
    Promise.all([0,1,2,3,4].map(i=>bitmap('assets/tiles/L2/'+i+'.webp'))),
    Promise.all(cityIds.map(async id=>{
      const s=parts[id],base='assets/world/'+id+'/';
      return Promise.all([s.masks,s.depth,s.tone].map(a=>bitmap(base+a.file,raw)));
    }))
  ]);
  const paint=canvas(4096,384),ctx=paint.getContext('2d');
  for(const [i,img] of preview.entries()){
    const n=Math.min(8192,38414-i*8192),k=paint.width/38414;
    ctx.drawImage(img,i?8:0,0,n/4,450,Math.round(i*8192*k),0,Math.round((i*8192+n)*k)-Math.round(i*8192*k),384);
    img.close();
  }
  const depth=canvas(4096,900),tone=canvas(2048,450),dc=depth.getContext('2d',{willReadFrequently:true});
  dc.imageSmoothingEnabled=false;
  const tc=tone.getContext('2d');
  tc.fillStyle='#977b57';tc.fillRect(0,0,2048,225);tc.fillStyle='#a68b65';tc.fillRect(0,225,2048,225);
  const masks={width:4096,height:900,pieces:[],close(){this.pieces.forEach(p=>p.bitmap.close())}};
  for(const [i,id] of cityIds.entries()) {
    const s=parts[id],[mask,d,t]=slices[i],a=s.region[0],b=s.region[2];
    const to=Math.round(a/38414*4096),w=Math.round(b/38414*4096)-to;
    masks.pieces.push({x:to,bitmap:await createImageBitmap(mask,{...raw,resizeWidth:w,resizeHeight:900})});
    tc.drawImage(t,Math.round(to/2),0,Math.ceil(w/2),450);
    dc.drawImage(d,to,0,w,900);
    const image=dc.getImageData(to,0,w,900),pixels=image.data,[lo,hi]=s.depth.range;
    for(let j=0;j<pixels.length;j+=4) {
      const stored=pixels[j]*256+pixels[j+1];
      if(!stored) continue;
      const value=1+Math.round(((lo+1000)*65534+(stored-1)*(hi-lo))/21500);
      pixels[j]=value>>8;pixels[j+1]=value&255;
    }
    dc.putImageData(image,to,0);
    slices[i].forEach(a=>a.close());
  }
  return [paint,{width:4096,height:3600,pieces:[]},masks,tone,depth];
}

// One 2x2 atlas of original scan strips. Evict the strip four columns away
// and keep the low resolution panorama until the incoming pixels are ready.
export function cityStream(gl,tex,bitmap,alive) {
  const pending=new Map(),ready=new Set(),slots=[-1,-1,-1,-1],wanted=slots.slice();
  function request(i) {
    const slot=i%4;
    wanted[slot]=i;
    if(slots[slot]===i) return;
    if(pending.has(i)) return pending.get(i);
    const task=bitmap('assets/tiles/L0/'+i+'.webp').then(async img=>{
      const tile=await createImageBitmap(img,i?8:0,0,Math.min(2048,38414-i*2048),1800);
      img.close();
      if(alive() && wanted[slot]===i) {
        const unit=gl.getParameter(gl.ACTIVE_TEXTURE);
        gl.activeTexture(gl.TEXTURE6);
        gl.bindTexture(gl.TEXTURE_2D,tex.paint2);
        gl.texSubImage2D(gl.TEXTURE_2D,0,(slot%2)*2048,(slot>>1)*1800,gl.RGBA,gl.UNSIGNED_BYTE,tile);
        gl.generateMipmap(gl.TEXTURE_2D);gl.activeTexture(unit);
        ready.delete(slots[slot]);slots[slot]=i;ready.add(i);
      }
      tile.close();
    }).catch(err=>console.warn('Keeping scroll preview',err)).finally(()=>pending.delete(i));
    pending.set(i,task);return task;
  }
  return {ready,slots,near(u,radius=2600) {
    const work=[];
    for(let i=Math.max(0,Math.floor((u-radius)/2048));i<=Math.min(18,Math.floor((u+radius)/2048));i++) {
      const p=request(i);if(p)work.push(p);
    }
    return work;
  }};
}

// Traffic shares the through lane. Let pedestrians and animal teams step
// to the verge before the rider reaches them. They still participate in
// collision detection at their new positions, including inside the arch.
export const laneZ=-102;
export function giveWay(actors,porter,ground) {
  for(const a of actors) {
    if((!a.pedestrian && !a.mount) || a.cart || a.ride) continue;
    const [x,y,z]=a.pos;
    const d=Math.abs(x-porter.x);
    if(d>555 || Math.abs(z-laneZ)>165) continue;
    const portal=x>6380 && x<7560;
    const side=portal||z>laneZ?1:-1;
    const gap=portal?115:Math.max(124,84+29*a.scale);
    const shift=side*Math.max(0,gap-side*(z-laneZ));
    const t=Math.min(1,(555-d)/277);
    const dz=shift*t*t*(3-2*t);
    if(!dz || ground(x,z+dz)!==y) continue;
    a.pos=[x,y,z+dz];a.center[2]+=dz;a.matrix[14]+=dz;
  }
}
