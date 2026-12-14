// Game units per metre are shared with the Blender camera and object library.
const tau=2*Math.PI;

// Two straight runs joined by semicircles. Parameterising by distance
// keeps foot speed and the direction of the shoulder pole continuous.
export function wharfRoute({dist,speed,phase,d},time,lift) {
  const radius=13, straight=dist-2*radius, half=straight+Math.PI*radius;
  const distance=time*speed, s=(distance+phase*half)%(2*half);
  const side=s<half?1:-1, along=s%half;
  const angle=Math.max(0,along-straight)/radius;
  const u=side*(Math.min(along,straight)-straight/2+radius*Math.sin(angle));
  const v=-side*radius*Math.cos(angle);
  return {
    off:[lift*(d[0]*u-d[2]*v),0,lift*(d[2]*u+d[0]*v)],
    turn:angle+(side<0?Math.PI:0),alpha:1,walked:distance*lift,gait:distance/22
  };
}
function transform(x,y,z,angle,width,height=width,depth=width) {
  const c=Math.cos(angle),s=Math.sin(angle);
  return new Float32Array([width*c,0,width*s,0, 0,height,0,0, -depth*s,0,depth*c,0, x,y,z,1]);
}

// Instances share the buffers already used by the shops and boat district.
// Keep stalls clear of the player's crossing and the mast's moving envelope.
export function riverMarket(studies,world,bank) {
  const items=[];
  function place(key,model,radius,mode=18,bob=0) {
    const mesh=studies.get(key);
    if(!mesh) return;
    items.push({key,mesh,model,mode,radius,bob,center:[model[12],model[13]+radius*.37,model[14]]});
  }
  const sh=world.bridge.sh;
  for(const [s,scale] of [[416,.85],[814,.78]]) {
    const [x,y,z]=sh.at(s,sh.W-5,sh.deck(s));
    place('parasol',transform(x,y-6,z,s,scale,1.09,scale),176);
  }
  // The unpainted continuation of the market is behind the annotated row.
  // Modest changes in footprint, roof height and direction break up repetition.
  for(const [x,z,angle,w,h] of [
    [17580,2490,-.14,1.32,1.31],[19188,2540,-.19,1.36,1.55],
    [16945,2440,.08,1.19,1.29],[16346,2440,-.055,1.16,1.34]
  ]) place('market-shop',transform(x,bank-6,z,angle,w,h,1.13),460);
  for(const [x,z,angle,h] of [[18364,2515,-.13,.98],[16530,2930,-.18,.86],[20440,2540,.18,.83]]) {
    place('riverside',transform(x,bank-7,z,angle,.86,h,.74),610);
  }
  for(const [i,[x,z,h]] of [
    [18116,705,1.14],[17930,1250,.84],[18550,246,.87],[19023,284,.91],
    [18214,2042,1.14],[18769,1966,.85],[17550,1937,1.06],[17220,1847,.94],
    [17028,1942,1.12],[19117,2267,1.24],[19714,2164,1.2],[19800,177,.87],
    [18620,2185,1.19],[16851,2005,.88],[18076,2320,1.25]
  ].entries()) {
    place('willow',transform(x,bank-3,z,(i*2.4)%tau,h),452*h,17);
    if(studies.has('willow')) world.street.trunks.push({root:[x,bank,z],r:h*19});
  }
  for(const [x,z,angle,scale] of [
    [18186,1715,-.24,.82],[17702,1599,-.18,.69],[16985,1367,.44,.89],
    [18670,676,-.45,.59],[20078,627,-.17,.95]
  ]) place('barge',transform(x,0,z,angle,scale),356*scale,18,x*.045);
  return items;
}

export function drawMarket(G,items,visible,eye,mirrored,t,light) {
  for(const item of items) {
    if(!visible(item) || (mirrored && light && !item.bob)) continue;
    const {mesh,model,mode,center,bob}=item;
    const d2=(center[0]-eye[0])**2+(center[2]-eye[2])**2;
    if(d2>(mirrored ? 2150 : 4300)**2) continue;
    if(bob) model[13]=1.3*Math.sin(t*1.28+bob);
    if(light && d2>2170**2 && !item.block && !item.deck && item.key!=='riverside') continue;
    const shade=item.shade ?? (item.key==='parasol' && center[0]<18500 ? 2 : 1);
    G.draw(mesh,{mode,model,shade});
  }
}

// Each district only requests the meshes it uses. The GLB loader shares
// requests with the painted subjects, even for a second placement.
export const districtProps = {
  gate:['willow','parasol','riverside','shop-4','rampart','pennant','sacks','teatable','hampers'],
  tavern:['willow','parasol','riverside','shop-4','teatable','lanterns','hampers'],
  grain:['willow','parasol','riverside','shop-4','barge','sacks','pier','teatable','hampers'],
};

function gate(place,trees,bank) {
  // The stair runs down the south face at x=6937. The wall joins the
  // platform to its west, keeping both ends of the through road open.
  for(const side of [-1,1]) for(let i=0;i<5;i++) {
    const z=35+side*(508+i*420);
    place('rampart',6724,z,0,1);
    if(i%2===0) place('pennant',6724,z,1.1,.78,bank+296);
  }
  for(const z of [-220,301]) place('pennant',7285,z,1.16,.91,516);
  // Cargo waiting for entry and a wayside drink stand beside the cart.
  for(const [x,z,a,k] of [[7515,-410,.24,.86],[7850,639,-.24,1],
      [8680,192,.23,.88],[5850,196,-.14,.83]]) place('sacks',x,z,a,k);
  for(const [x,z,a] of [[7624,-403,.7],[8500,131,-.4],[8580,202,.05],[6102,252,.4]]) place('hampers',x,z,a,.95);
  for(const [x,z] of [[8318,112],[6204,276]]) {
    place('teatable',x,z,.11,1.1);
    place('parasol',x-8,z+49,.2,1.36);
  }
  for(const [x,z,a,k] of [[5780,1030,.06,1.08],[6220,975,-.08,.94],[5802,-869,3,.76],
      [7660,1015,-.07,1.08],[8205,1066,.07,1.04]]) place('shop-4',x,z,a,k);
  place('riverside',5975,1558,-.15,.87);
  place('riverside',8660,1490,-.12,.69);
  trees([[7280,-605,1.03],[7550,-746,.69],[7955,-971,.9],[8734,409,1.14],
    [8541,715,.87],[7404,701,.78],[7142,986,1.23],[6378,493,.83],
    [6339,-408,.81],[5491,775,.7],[6150,1253,1.09],[8370,482,.71]]);
}

function tavern(place,trees,bank) {
  // Leave the draft animal and the cart room beside the south parasol.
  for(const [x,z,k] of [[3825,285,1.51],[3625,-422,1.69],[3380,-646,1.89]]) {
    place('parasol',x,z,.2,k);
  }
  // Lantern ropes fixed to the projecting upper eaves and the galleries.
  for(const x of [4193,4476,4759]) place('lanterns',x,334,0,1.23,bank+400);
  for(const x of [4156,4796]) place('lanterns',x,333,0,.81,bank+183);
  for(const [x,z,a,k] of [[4056,245,-.25,.92],[4780,294,.1,1],
      [3854,255,3.32,.72],[3624,-361,-.3,1],[3410,-513,-.6,1],[5440,203,-.2,.84]]) {
    place('teatable',x,z,a,k);
  }
  for(const [x,z,a] of [[4310,315,.1],[4986,-418,.11],[5536,229,.6],[3918,309,.9]]) place('hampers',x,z,a,.84);
  for(const [x,z,k] of [[4109,285,1.28],[4846,329,1.22],[4990,-472,1.36],[5478,259,1.25]]) {
    place('parasol',x,z,.5,k);
  }
  for(const [x,z,a,k] of [[2904,861,.08,1.06],[4232,1276,-.13,1],[4770,1232,.12,1.09],
      [5274,969,.07,1.03],[5805,953,-.08,.89],[3200,-1009,3,.91]]) place('shop-4',x,z,a,k);
  place('riverside',3198,1600,.04,.93);
  place('riverside',5100,1735,.1,.93);
  trees([[3063,398,1.06],[3972,735,.89],[4902,985,.82],[5156,1270,1.02],
    [3927,1520,1.25],[2910,-417,.94],[3815,-473,.73],[4848,-488,.81],
    [5600,-344,.76],[5950,795,.86],[5330,758,.65],[2602,440,.92]]);
}

function grain(place,trees) {
  // Planks meet the actual north bank, in the gaps between the four
  // painted boats. Leave a clear route down the middle of both landings.
  place('pier',27570,489,0,1);
  place('pier',26806,479,0,1);
  for(const [x,z,a,k] of [[27394,548,.04,1],[27062,527,.06,.85],
      [26721,625,.24,.89],[26545,654,.21,.99],[28072,713,-.12,.83],
      [28324,593,-.66,1.04],[28659,326,-.68,1]]) place('sacks',x,z,a,k);
  for(const [x,z,a] of [[27235,527,2.9],[27170,585,-.26],[27940,690,.12],[28452,502,-.68],
    [28514,436,.14],[26943,558,.33]]) place('hampers',x,z,a,1);
  for(const [x,z,a,k] of [[26998,659,-.22,.93],[28399,731,.2,1.08]]) {
    place('teatable',x,z,a,k);
    place('parasol',x-34,z+40,a,1.28);
  }
  for(const [x,z,a,k] of [[27187,204,.06,.83],[27350,-278,-.39,.89],[26672,-326,.07,1],
      [28790,-1111,-.82,.79]]) place('barge',x,z,a,k,0);
  for(const [x,z,a,k] of [[26080,1390,-.2,1.1],[27292,1160,-.1,.79],[27876,1645,.08,1.21],
      [28660,1356,-.23,1.03],[29089,953,-.57,1.15]]) place('shop-4',x,z,a,k);
  place('riverside',28308,2036,-.06,.88);
  place('riverside',26400,2040,-.15,.81);
  trees([[26304,657,1.08],[27126,963,.81],[27457,1374,.96],[27599,1532,.76],
    [28334,1056,1.09],[28555,695,.68],[28876,-94,1.19],[29276,-369,.85],
    [28094,1371,.73],[26913,2004,.85],[26150,1010,1.15]]);
}

const layouts={gate,tavern,grain};
// Collision and visible geometry use the same local-to-world transform.
const footprints={
  rampart:[111,210,365],teatable:[68,27,79],sacks:[72,38,110],hampers:[51,28,54],
  'shop-4':[191,92,238],riverside:[412,234,520]
};
export function districtMarket(id,studies,world,bank) {
  if(id==='bridge') return riverMarket(studies,world,bank);
  const layout=layouts[id];
  if(!layout) return;
  const items=[];
  const reach={willow:460,parasol:182,riverside:630,'shop-4':353,barge:356,
    rampart:370,teatable:100,sacks:122,pier:356,pennant:319,lanterns:178,hampers:78};
  function place(key,x,z,angle,scale,y=bank) {
    const mesh=studies.get('prop/'+key);
    if(!mesh) return;
    const model=transform(x,y,z,angle,scale);
    const radius=reach[key]*scale;
    const offset=key==='lanterns'?-42:key==='pier'?-47:radius*.37;
    const item={key,mesh,model,mode:key==='willow'?17:18,radius,bob:key==='barge'?x*.045:0,
      center:[x,y+offset,z]};
    function rectangle(w,front,back) {
      return [[-w,front],[w,front],[w,back],[-w,back]].map(([u,v])=>
        [x+u*model[0]+v*model[8],z+u*model[2]+v*model[10]]);
    }
    if(footprints[key]) {
      const [w,d,h]=footprints[key];
      item.block=rectangle(w,-d,d);
      if(h>200) world.solids.push({pts:item.block,lo:y,hi:y+h*scale});
    }
    if(key==='pier') item.deck={poly:rectangle(91,-300,0),y};
    if(key==='willow') world.street.trunks.push({root:[x,bank,z],r:19*scale});
    if(key==='parasol') item.shade=items.length%3===0?2:1;
    items.push(item);
  }
  const trees=points=>points.forEach(([x,z,h],i)=>place('willow',x,z,(i*2.4)%tau,h,bank-3));
  layout(place,trees,bank);
  return items;
}
