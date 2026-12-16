import {teaStall} from './tea.js';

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
    const item={key,mesh,model,mode,radius,bob,center:[model[12],model[13]+radius*.37,model[14]]};
    addFootprint(item,world);
    items.push(item);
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

export function drawMarket(G,items,visible,eye,mirrored,t,light,target) {
  for(const item of items) {
    if(item.underway || !visible(item) || (mirrored && light && !item.bob)) continue;
    const {mesh,model,mode,center,bob,radius}=item;
    const d2=(center[0]-eye[0])**2+(center[2]-eye[2])**2;
    // A close orbit can move inside a weeping canopy. Dissolve those
    // branches before the nearest leaves fill the view.
    let alpha=item.key==='willow' && !mirrored ?
      Math.max(0,Math.min(1,(Math.sqrt(d2)-radius*.48)/(radius*.24))) : 1;
    if(target && !mirrored && item.key==='willow' && d2<1900**2) {
      const x=target[0]-eye[0],z=target[2]-eye[2];
      const u=center[0]-eye[0],v=center[2]-eye[2];
      const t=(u*x+v*z)/(x*x+z*z||1);
      if(t>0 && t<1) {
        const gap=Math.hypot(u-t*x,v-t*z)/radius;
        const fade=Math.min(1,t*6,(1-t)*6);
        alpha*=1-fade*Math.max(0,Math.min(1,(.71-gap)*3.4));
      }
    }
    if(!alpha) continue;
    if(d2>(mirrored ? 2150 : 4300)**2) continue;
    if(bob) model[13]=1.3*Math.sin(t*1.28+bob);
    if(light && d2>2170**2 && !item.block && !item.deck && !item.landmark && item.key!=='riverside') continue;
    const shade=item.shade ?? (item.key==='parasol' && center[0]<18500 ? 2 : 1);
    G.draw(mesh,{mode,model,shade,alpha});
  }
}

// Each district only requests the meshes it uses. The GLB loader shares
// requests with the painted subjects, even for a second placement.
export const districtProps = {
  road:['willow','piles','wattle','cottage','hampers'],
  willow:['willow','wattle','cottage','hampers','teatable','parasol'],
  end:['willow','wellhead','herbstand','parasol','hampers','teatable','riverside','lanterns'],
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
  for(const [x,z,a,k] of [teaStall.table,[4780,294,.1,1],
      [3854,255,3.32,.72],[3624,-361,-.3,1],[3410,-513,-.6,1],[5440,203,-.2,.84]]) {
    place('teatable',x,z,a,k);
  }
  for(const [x,z,a] of [[4310,315,.1],[4986,-418,.11],[5536,229,.6],[3918,309,.9]]) place('hampers',x,z,a,.84);
  for(const [x,z,k] of [teaStall.parasol,[4846,329,1.22],[4990,-472,1.36],[5478,259,1.25]]) {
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

function road(place,trees) {
  // Midpoint and bearing of the surveyed 400 x 134 plank deck.
  place('piles',36209.1,254.3,-5*Math.PI/180,1,140);
  for(const [x,z,a,k] of [[35199,843,.21,1.09],[35602,1067,.29,.9],[35947,1353,-.23,1.18],
    [36685,1414,.06,.87],[37129,1337,-.18,1.08],[34907,-222,.12,1.03]]) place('cottage',x,z,a,k);
  for(const [x,z,a] of [[35477,860,.2],[35932,1007,.16],[36167,1047,.17],[36405,1080,.1],
    [36907,954,-.29],[37139,889,-.26],[35694,-50,-.32],[35466,23,-.27]]) place('wattle',x,z,a,1);
  for(const [x,z,a] of [[36577,302,.3],[35644,891,-.2],[35831,97,.24]]) place('hampers',x,z,a,.76);
  trees([[35644,121,.81],[35340,582,.93],[35861,1122,1.12],[36277,1108,.84],
    [36844,118,.82],[36952,871,1.21],[36493,842,.62],[34986,725,1.05],
    [35905,-466,.91],[37040,-576,.87],[35432,1268,1.03],[36243,1547,1.19]]);
}

function willow(place,trees) {
  // The first cottage replaces the traced farmhouse on its existing plot.
  for(const [x,z,a,k] of [[30172,-3,-.07,1],[29340,1666,.28,1.04],[29644,2140,.1,.95],
    [30116,2196,-.33,1.1],[30666,2011,-.4,.9],[31147,1450,-.52,1.13],
    [29268,754,.23,.87],[30460,186,.16,.82]]) place('cottage',x,z,a,k);
  for(const [x,z,a] of [[29548,1543,.84],[29746,1906,-.25],[30195,1863,-.23],
    [30424,1794,-.32],[30686,1591,-.44],[29650,681,.34],[29875,760,.33],
    [30277,344,.28],[30053,276,.29],[29544,1327,.72]]) place('wattle',x,z,a,1);
  place('teatable',29817,943,.28,.96);
  place('parasol',29793,1006,.07,1.17);
  for(const [x,z,a] of [[29701,909,.68],[30322,249,.04],[30279,1739,2.8]]) place('hampers',x,z,a,.83);
  trees([[29611,1028,1.15],[29587,1930,.96],[30108,1771,.84],[30393,1418,1.2],
    [30660,1047,1.13],[30880,745,.78],[30890,1343,1.04],[29543,382,.89],
    [29290,1302,1.03],[30790,1819,1.21],[30002,1925,.79],[30383,-403,1.04],
    [31348,283,1.07],[30688,323,.78],[30488,1305,.71]]);
}

function end(place,trees,bank) {
  place('wellhead',1726,444,0,1);
  for(const [x,z,a,k] of [[1963,413,.4,1.53],[2182,394,-.2,1.43],[803,244,-.31,1.41],
    [2312,-213,.2,1.35]]) place('parasol',x,z,a,k);
  for(const [x,z,a,k] of [[1143,316,.08,.86],[1390,321,-.09,.84],[1980,327,-.19,.8],
    [2523,306,.12,.91]]) place('herbstand',x,z,a,k);
  for(const x of [854,1267,2562]) place('lanterns',x,320,0,1.02,bank+183);
  for(const [x,z,a] of [[814,293,.13],[2173,329,.11],[2309,-269,.13]]) place('teatable',x,z,a,.98);
  for(const [x,z,a] of [[1503,349,.35],[1907,297,.37],[2736,282,.21],[1652,-271,-.2]]) place('hampers',x,z,a,.91);
  for(const [x,z,a] of [[1234,1641,.1],[2384,1780,-.14],[3105,917,-.45],[296,-492,2.97]]) place('riverside',x,z,a,.83);
  trees([[1014,781,.81],[1949,701,1.11],[2257,733,.74],[2820,466,1.06],
    [612,-284,.8],[899,-679,.81],[2051,-818,.99],[2801,-495,.84],
    [685,1489,1.18],[1685,1310,.96],[2647,1144,1.09]]);
}

const layouts={gate,tavern,grain,road,willow,end};
// Collision and visible geometry use the same local-to-world transform.
const footprints={
  cottage:[145,105,214],wattle:[122,9,61],herbstand:[69,25,102],
  rampart:[111,210,365],teatable:[68,27,79],sacks:[72,38,110],hampers:[51,28,54],
  'shop-4':[191,92,238],riverside:[412,234,520]
};
function rectangle(m,w,front,back) {
  return [[-w,front],[w,front],[w,back],[-w,back]].map(([u,v])=>
    [m[12]+u*m[0]+v*m[8],m[14]+u*m[2]+v*m[10]]);
}

function addFootprint(item,world) {
  const dims=footprints[item.key==='market-shop'?'shop-4':item.key];
  if(!dims) return;
  const [w,d,h]=dims,m=item.model;
  item.block=rectangle(m,w,-d,d);
  if(h>200) world.solids.push({pts:item.block,lo:m[13],hi:m[13]+h*m[5]});
}

export function districtMarket(id,studies,world,bank) {
  if(id==='bridge') return riverMarket(studies,world,bank);
  const layout=layouts[id];
  if(!layout) return;
  const items=[];
  const reach={cottage:307,piles:325,wattle:154,wellhead:217,herbstand:129,
    willow:460,parasol:182,riverside:630,'shop-4':353,barge:356,
    rampart:370,teatable:100,sacks:122,pier:356,pennant:319,lanterns:178,hampers:78};
  function place(key,x,z,angle,scale,y=bank) {
    if(world.city && key==='lanterns' && y>bank+350) y=bank+(y-bank)*1.29;
    if(world.city && id==='gate' && z<0 && (key==='rampart'||key==='pennant')) return;
    // A single skyline behind the traced shops in the two overlaps.
    if(world.city && ((id==='gate' && ((key==='shop-4' && x<6000) || x===5491)) ||
       (id==='end' && key==='riverside' && (x===3105 || x===2384)) ||
       (id==='tavern' && key==='shop-4' && (x===5805 || x===5274)))) return;
    const mesh=studies.get('prop/'+key);
    if(!mesh) return;
    const model=transform(x,y,z,angle,scale);
    const radius=reach[key]*scale;
    const offset=key==='lanterns'?-42:key==='pier'||key==='piles'?-47:radius*.37;
    const item={key,mesh,model,mode:key==='willow'?17:18,radius,bob:key==='barge'?x*.045:0,
      center:[x,y+offset,z]};
    if(!(id==='willow' && key==='cottage' && x===30172)) addFootprint(item,world);
    if(key==='pier') item.deck={poly:rectangle(model,91,-300,0),y};
    if(key==='piles' || key==='wellhead' || (id==='willow' && x===30172)) item.landmark=true;
    if(key==='willow') world.street.trunks.push({root:[x,bank,z],r:19*scale});
    if(key==='parasol') item.shade=items.length%3===0?2:1;
    items.push(item);
  }
  const trees=points=>points.forEach(([x,z,h],i)=>place('willow',x,z,(i*2.4)%tau,h,bank-3));
  layout(place,trees,bank);
  if(world.city) approaches(id,place,trees);
  return items;
}


// Inferred placements between detailed tracings. The southern shop fronts
// turn towards the street, the northern landing keeps a clear towpath.
function approaches(id,place,trees) {
  if(id==='gate') {
    for(const [x,z,a,k] of [[9410,430,-.18,1.1],[10200,1040,-.09,.88],[11000,884,.23,.93],
        [11810,1070,.11,1.13],[12825,-619,3.02,.94],[14336,-714,3.07,.89],[15857,-775,3.22,1.16]])
      place('riverside',x,z,a,k);
    for(const [x,z,a,k] of [[9620,-534,3.32,1.04],[10170,-420,3.24,.9],[10612,-310,3.31,1.16],
        [11318,-197,3.2,.86],[11860,-230,3.14,1.12],[12342,721,-.32,.9],[13117,517,-.26,1.19],
        [13556,485,-.11,.93],[14772,284,.04,.79],[15221,231,-.06,1.03],[16070,203,.05,.84]])
      place('shop-4',x,z,a,k);
    for(const [x,z,a] of [[9860,250,-.18],[10898,491,.1],[12117,-67,3.07],[13786,244,.16],[14983,-399,3.02],[15564,116,.1]]) {
      place('parasol',x,z,a,1.11);place('teatable',x+37,z-32,a,.93);place('hampers',x-122,z-33,a,.84);
    }
    trees([[9125,-486,1.08],[10046,560,1.19],[10491,416,.9],[10916,-253,.84],[11470,697,1.15],
      [12210,726,.92],[12600,519,1.18],[13396,-239,.97],[14036,296,1.19],[14127,334,.76],
      [14566,254,.93],[15351,-491,1.18],[15760,268,1.25],[16327,310,.92]]);
  } else if(id==='grain') {
    for(const [x,z,a,k] of [[21400,2496,.02,1.12],[22230,2510,.05,.87],[22900,2440,-.35,1.1],
        [23740,1970,-.38,.79],[24512,1510,-.29,.91],[25457,1604,.17,1.08]]) place('riverside',x,z,a,k);
    for(const [x,z,a] of [[22562,2260,-.27],[23782,1600,-.55],[24950,1283,-.12],[25490,1192,.23]]) {
      place('shop-4',x,z,a,.87);place('hampers',x+46,z-143,a,.87);
    }
    for(const [x,z,a] of [[21488,1833,.14],[22204,1817,-.04],[24407,666,-.28],[25204,590,.17]]) {
      place('sacks',x,z,a,.86);place('hampers',x+122,z-21,a,.91);
    }
    for(const [x,z,a,k] of [[21450,1220,.06,.95],[22680,1270,-.29,.87],[23982,268,-.34,.79],[25196,18,-.12,.94]])
      place('barge',x,z,a,k,0);
    trees([[20963,1793,.8],[21633,2256,.91],[22061,2287,1.15],[23111,1603,.88],[23458,1811,1.22],
      [24067,911,.93],[24675,688,1.19],[25082,1534,.98],[25648,583,1.17],[25800,657,.81]]);
  } else if(id==='willow') {
    for(const [x,z,a,k] of [[31600,1425,.28,.87],[32004,1559,-.25,1.04],[32948,1620,.24,.89],
        [33628,1515,-.28,1.14],[34407,1326,.08,1.01],[33968,-255,-.05,.81]]) {
      place('cottage',x,z,a,k);place('wattle',x-74,z-242,a,.93);
    }
    trees([[31431,974,1.12],[31967,431,.96],[32517,642,1.26],[32601,540,.75],[32472,1331,.93],
      [33050,667,1.13],[33408,1214,1.05],[33598,651,.76],[34093,693,.93],[34606,1057,1.12],[34738,592,.8]]);
  }
}
