// Local coordinates follow a standing, 100-unit figure facing +X.
// A negative colour distinguishes cloth and skin from timber in mixed meshes.
const tau = Math.PI*2;
const add = (a,b,k=1) => a.map((v,i)=>v+b[i]*k);
const sub = (a,b) => add(a,b,-1);
const mix = (a,b,t) => add(a,sub(b,a),t);
const cross = ([x,y,z],[a,b,c]) => [y*c-z*b,z*a-x*c,x*b-y*a];
const unit = a => { const d=Math.hypot(...a)||1; return a.map(v=>v/d); };
export const tint = (c,f) => Math.min(255,Math.round((c>>16)*f))*65536+
  Math.min(255,Math.round(((c>>8)&255)*f))*256+Math.min(255,Math.round((c&255)*f));
const ink=0x312a28, hair=0x2b231f, ivory=0xdac59f, straw=0xc09a62, umber=0x62432e;
export const complexions=[0xbf8258,0xd4a27b,0xbb805e,0xc38d67,0xd4a077,0xae7553,0xd5a780];
const cloth=[0x78755d,0x536667,0xac855b,0x815447,0xb3a68b,0x6d5553,0x77795e];

// Rows of points around the body or across a patch. Average the tangents
// through each vertex so folds and facial planes catch a continuous light.
export function surface(m,rows,loop=true) {
  const n=rows[0].length, base=m.vertices.length/8;
  // Surface kinds are 1 cloth, 2 skin, 3 hair, 4 eye, 5 wood.
  // Unwrap the seam on woven surfaces and measure both directions along
  // the mesh. The same rest coordinates are shared by every walking pose.
  const material=m.finish || 1;
  const wrap=loop && (material===1 || material===5), stride=n+Number(wrap);
  const data=m.surface ??= [];
  while(data.length<base*4) data.push(0,0,0,0);
  const lengths=new Float32Array(stride);
  for(let j=0;j<rows.length;j++) {
    const row=rows[j], below=rows[j-1]||row, above=rows[j+1]||row;
    let width=0;
    for(let k=0;k<stride;k++) {
      const i=k%n, next=(i+1)%n;
      const [p,c,u,v,blink=0]=row[i];
      if(k) width+=Math.hypot(...sub(p,row[k-1][0]));
      lengths[k]+=Math.hypot(...sub(p,below[i][0]));
      data.push(u??width,v??lengths[k],material,blink);
      const across=sub(row[loop?next:Math.min(i+1,n-1)][0],row[loop?(i+n-1)%n:Math.max(0,i-1)][0]);
      const normal=unit(cross(across,sub(above[i][0],below[i][0])));
      m.vertices.push(...p,-c,m.part,...normal);
      if(j && (k+1<stride || (loop && !wrap))) {
        const a=base+j*stride+k, b=base+j*stride+(k+1)%stride;
        m.indices.push(a-stride,b-stride,b,b,a,a-stride);
      }
    }
  }
}

function ring(n,point) {
  return Array.from({length:n},(_,i)=>{
    const a=tau*i/n;
    return point(Math.cos(a),-Math.sin(a),a);
  });
}

function form(m,at,sections,color,n=12) {
  surface(m,sections.map(([y,r,w=r,x=0,z=0,shade=1])=>
    ring(n,(c,s)=>[at(x+c*r,y,z+s*w),tint(color,shade)])));
}

// A variable radius along a limb, a cord, or a lock of hair.
export function sweep(m,points,color,n=8) {
  // A closed strap ends where it starts. Use its first tangent in that case.
  const chord=sub(points.at(-1)[0],points[0][0]);
  const dir=unit(Math.hypot(...chord)>1e-6?chord:sub(points[1][0],points[0][0]));
  let u=unit(cross(dir,Math.abs(dir[1])>.88?[1,0,0]:[0,1,0]));
  surface(m,points.map(([p,r,f=1,w=r],i)=>{
    const axis=unit(sub((points[i+1]||points[i])[0],(points[i-1]||points[i])[0]));
    const v=unit(cross(axis,u));
    u=cross(v,axis);
    return ring(n,(c,s)=>[add(add(p,u,c*r),v,-s*w),tint(color,f)]);
  }));
}

function stroke(m,at,color,points,n=5) {
  sweep(m,points.map(([x,y,z,r,f])=>[at(x,y,z),r,f]),color,n);
}

// In profile, chin through cheekbone, brow and crown. The front surface
// also positions the eyelids, eyebrows and lips. Heights start at the chin.
const skull=[
  [0,1.25,1.7,3.35,.68],[.5,2.55,2.8,2.5,.86],[1.25,3.93,3.72,1.27,.92],
  [2.1,4.58,4.16,.86,.94],[3.2,5.46,4.64,.13,.94],[4.1,5.9,4.97,-.36,.99],
  [5.2,6.32,5.16,-.7,1.04],[5.8,6.36,5.09,-.74,.97],[6.55,6.28,5.01,-.78,.87],
  [7.25,6.5,5.1,-.71,1.02],[7.85,6.63,5.14,-.73,1.04],[8.9,6.59,5.1,-.9,1],
  [10,6.25,4.91,-1,.97],[11.3,5.61,4.65,-1.1,.9],[12.6,4.36,3.86,-1.21,.92],
  [13.5,2.5,2.2,-1.2,.92],[13.9,.1,.1,-1.2,.94]
];
// A continuous profile avoids facets at the jaw, cheekbones and forehead.
function profile(y) {
  let i=1;
  while(i<skull.length-1 && skull[i][0]<y) i++;
  const a=skull[i-1], b=skull[i], t=(y-a[0])/(b[0]-a[0]);
  const lo=skull[i-2]||a, hi=skull[i+1]||b;
  return a.map((_,j)=>{
    const m=(b[j]-lo[j])*(b[0]-a[0])/(b[0]-lo[0]);
    const n=(hi[j]-a[j])*(b[0]-a[0])/(hi[0]-a[0]);
    return a[j]+t*(m+t*(3*(b[j]-a[j])-2*m-n+t*(2*(a[j]-b[j])+m+n)));
  });
}
const bell=x=>Math.exp(-x*x);
function faceX(y,z,shape=0) {
  const [,r,w,x]=profile(y), v=Math.abs(z), front=Math.sqrt(Math.max(0,1-(z/w)**2));
  const bump=(h,k,dy,dz)=>bell((y-h)/dy)*bell((v-k)/dz);
  const plane=.46*bump(5.12,2.93,1.18,1.71)-.41*bump(6.51,2.19,.63,1.57)
    +.19*bump(7.42,2.1,.45,1.95)+.32*bump(2.7,0,1.2,2.8)+.22*bump(.93,0,.67,1.75)
    -.09*bump(3.26,0,.33,.18)-.16*bump(3.31,1.54,.49,.28)
    +shape*.23*bump(3.6,3,1.55,1.15);
  // Bridge, alae and rounded tip blended into the cheek.
  const nose=(1+.09*shape)*(.88*bump(5.63,0,1.63,.65)+1.28*bump(4.35,0,.59,.66)
    +.66*bump(4.16,.82,.36,.42)+.33*bump(3.94,0,.37,.27));
  return x+front*(r+plane+nose);
}

export function head(m,place,variant,style,detail=true,hero=false) {
  const coiffure=style==='coiled';
  const skin=complexions[variant%7], beard=!coiffure && (variant%3===2||style==='wrap');
  const shape=[.7,-.85,1,-.6,.35,-.24,.9][variant%7];
  const yaw=style==='wrap'?-.07:(variant%3-1)*.17;
  const tilt=style==='wrap' ? -.035:(variant%4-1)*.035;
  const at=(x,y,z)=>{
    const jaw=1+(shape*.078-(coiffure?.105:0))*bell((y-2.3)/2.4);
    const X=x*Math.cos(tilt)+y*Math.sin(tilt), Z=z*jaw*(.99+.034*shape);
    return place(X*Math.cos(yaw)-Z*Math.sin(yaw),y*Math.cos(tilt)-x*Math.sin(tilt),Z*Math.cos(yaw)+X*Math.sin(yaw));
  };
  const front=(h,v)=>faceX(h,v,shape);
  m.finish=2;
  const levels=detail ? Array.from({length:48},(_,i)=>profile(i*.235)) : skull.slice(0,13);
  surface(m,levels.map(([y,r,w,x,f=1])=>ring(detail?72:24,(c,s)=>{
    const z=w*s,v=Math.abs(z), facing=Math.max(0,c);
    const socket=bell((y-6.74)/.66)*bell((v-2.32)/1.64);
    const blush=bell((y-4.83)/1.16)*bell((v-3.05)/1.58);
    const stubble=beard ? .21*bell((y-.85)/1.31)+.09*bell((y-2.7)/1.1)*bell(v/2.08):0;
    const occlusion=.15*socket+.22*bell((y-3.85)/.19)*bell(v/1.15)+.09*bell((y-1.86)/.25)*bell(v/1.32);
    const shade=(.57+.43*f)*(1-.14*s*s)*(1-stubble)*(1-facing*occlusion);
    const base=skin-Math.floor((coiffure?24:14)*blush+5*socket)*257;
    return [at(c>0?front(y,z):x+c*r,y,z),tint(base,shade)];
  })));
  for(const s of [-1,1]) {
    const z=s*5.03;
    form(m,at,[[3.38,.18,.19,.12,z,.85],[3.71,.56,.34,.08,z],[4.5,.79,.58,0,z,.89],
      [5.33,1.03,.77,-.16,z,.91],[6.25,1.1,.81,-.24,z],[6.79,.77,.54,-.18,z],[7,.16,.19,-.19,z]],skin,detail?16:8);
    const line=(color,pts)=>stroke(m,at,color,pts.map(([v,h,r,lift=.075])=>[front(h,v)+lift,h,v*s,r]));
    if(detail) {
      stroke(m,at,tint(skin,.57),[[.38,4.32,z*1.08,.08],[.12,4.97,z*1.14,.27],[-.48,5.78,z*1.15,.26],[.28,6.41,z*1.09,.07]]);
      stroke(m,at,tint(skin,1.07),[[.22,4.08,z*1.07,.06],[-.54,4.93,z*1.14,.12],[-.94,5.81,z*1.12,.16],[-.71,6.52,z*1.11,.14],[.12,6.77,z*1.1,.09],[.63,6.33,z*1.12,.058]],7);
      line(0x603529,[[.31,3.93,.024],[.48,3.97,.089],[.69,4.01,.097],[.88,4.04,.032]]);
      line(tint(skin,.72),[[.95,3.93,.019],[1.16,4.18,.035],[1,4.48,.01]]);
      line(tint(skin,.82),[[1.12,4.03,.012],[1.43,3.42,.034],[2.04,2.41,.017]]);
      line(tint(skin,1.07),[[.22,3.68,.023],[.32,3.24,.06],[.48,2.94,.03]]);
    }
    m.finish=3;
    const arch=(variant%4)*.067;
    if(coiffure) line(0x452e27,[[.65,7.6,.03],[1.36,7.72,.126],[2.16,7.82+arch,.139],[2.96,7.76+arch,.12],[3.5,7.53,.08],[4,7.31,.01]]);
    else line(0x382421,[[.71,7.48,.04],[1.34,7.58,.156],[2.12,7.69+arch,.188],[2.86,7.73+arch,.156],[3.56,7.56,.11],[4.11,7.27,.017]]);
    if(detail) {
      for(let i=0;i<13;i++){
        const t=i/13, v=.78+t*2.97,h=7.47+(.25+arch)*Math.sin(t*3.12);
        line(i%2?0x513527:0x30201e,[[v,h-.07,.02,.17],[v+.19,h+.12,.045,.17],[v+.43,h+.15-t*.21,.008,.13]]);
      }
      // The convex eye and both lids share a closing curve. The fourth
      // surface coordinate is a signed displacement for the blink.
      const row=(fraction,lid,color)=>Array.from({length:25},(_,i)=>{
        const t=(s>0?24-i:i)/24, v=.96+t*2.58;
        const arc=Math.sin(Math.PI*t), center=6.31+t*(.16+shape*.06);
        const y=center+fraction*arc*.86, depth=.128+arc*(.18-.27*fraction*fraction);
        const p=at(front(y,v)+depth,y,v*s);
        const delta=lid ? 0 : (-.105-fraction)*arc*.86;
        return [p,color,(v-2.19)*s,y-6.47,delta];
      });
      m.finish=4;
      surface(m,[-.26,-.13,.03,.18,.33,.42].map(f=>row(f,false,f>.25?0x836250:0xc4ac91)),false);
      m.finish=2;
      surface(m,[row(.397,false,0x2d1c17),row(.49,false,0x472a20),row(.56,false,tint(skin,.82)),row(.74,true,tint(skin,.97)),row(.82,true,tint(skin,.68))],false);
      surface(m,[row(-.53,true,tint(skin,.79)),row(-.41,true,skin),row(-.31,false,tint(skin,1.08)),row(-.25,false,tint(skin,.67))],false);
      line(tint(skin,.83),[[1.45,5.81,.015],[2.28,5.72,.03],[3.21,5.99,.017]]);
      if(beard) {
        line(tint(skin,.72),[[3.31,6.48,.016],[3.73,6.42,.025],[4.07,6.29,.013]]);
        line(tint(skin,.83),[[.02,8.36,.012],[1.26,8.45,.019],[2.68,8.37,.011]]);
      }
    } else line(0x452c21,[[1,6.38,.07],[2.13,6.52,.25],[3.47,6.61,.09]]);
    if(beard) {
      m.finish=3;
      for(let j=0;j<(detail?6:1);j++) {
        const d=j*.062;
        line(j%2?0x513629:hair,[[.11+d,3.31-d,.04],[.68+d,3.19-d,detail?.082:.21],[1.41+d,2.97-d,.107],[2.02+d,2.48-d,.068],[2.37+d,2.04-d,.012]]);
      }
    }
  }
  m.finish=2;
  // A shallow cupid's bow and a fuller, separately lit lower lip.
  surface(m,[[ -.38,0x945947],[-.22,0xc2826a],[-.04,0x794435],[0,0x4d2924],[.081,0x814437],[.24,0xa95b4c],[.36,0x985545]].map(([h,color])=>
    Array.from({length:detail?29:9},(_,i)=>{
      const t=1-i/(detail?14:4), z=t*1.86;
      const y=2.45+(h+.068*bell((Math.abs(z)-.5)/.32))*(1-t*t)+shape*.07*t*t;
      return [at(front(y,z)+.05+(.24-Math.abs(h)*.55)*(1-t*t),y,z),color];
    })),false);
  m.finish=3;
  if(beard && detail) for(let i=-10;i<=10;i++) {
    const h=style==='wrap'?1.15:4.41;
    stroke(m,at,i%2?0x362721:0x483328,[[4.91+.45*bell(i/6),1.04+.23*Math.sin(i*5),i*.174,.046],[5.29-.53*(i/10)**2,.21,i*.144,.128],
      [4.96,-.55*h,i*.106,.112],[4.4,-h*(1-Math.abs(i)*.056+.12*Math.sin(i)),i*.078,.02]]);
  }
  if(beard) form(m,at,[[-(style==='wrap'?1.11:4.3),.08,.11,4.36],[-.5,.79,1.32,4.38],[.42,.88,1.72,4.54],[1.4,.21,.72,5.14]],hair,10);
  // Hair dips behind each ear, then rises above the forehead.
  surface(m,[0,.15,.48,.77,1].map(t=>ring(detail?24:12,(c,s)=>{
    const h=6.21+3.71*c-1.32*Math.cos(4*Math.atan2(s,c))*.21;
    const y=h+(14.14-h)*t, r=Math.sqrt(Math.max(.001,1-((y-7.1)/7.05)**2));
    return [at(-1.04+7.43*c*r,y,5.89*s*r),tint(hair,.87+.19*t)];
  })));
  m.finish=1;
  if(coiffure) {
    hairpins(m,at,variant,detail);
  } else if(style==='straw') {
    form(m,at,[[9.6,5],[9.1,14,14,0,0,.62],[9.7,14.1],[13.2,8],[16.3,2],[16.6,.1]],straw,24);
    if(detail) for(let j=0;j<24;j++) {
      const c=Math.cos(j*tau/24), s=Math.sin(j*tau/24);
      stroke(m,at,0x8c643a,[[14*c,9.69,14*s,.083],[8*c,13.28,8*s,.09],[2*c,16.33,2*s,.06]],4);
    }
  } else if(style==='wrap'||style==='cap') {
    const wrap=style==='wrap', fabric=wrap?0x423936:0x322e2b;
    const levels=[[0,6.71,5.52,.55],[.36,6.96,5.65,1.21],[1,7.1,5.8,.89],[1.3,7.07,5.8,1.17],
      [2.3,6.99,5.86,.77],[3.1,7.2,6,1.15],[4.24,6.7,5.84,.97],[5.3,5.51,5.03,.88],[5.95,.1,.1,1]];
    surface(m,levels.map(([h,r,w,f])=>ring(28,(c,s,a)=>{
      const crinkle=.22*Math.cos(a*11+h*.93)+.17*Math.sin(a*7-h);
      return [at(-1.3+c*(r+crinkle),8.12+h+c*1.18+Math.max(0,h-3)*.32+s*Math.sin(h)*.44,(w+crinkle)*s),
        tint(hero && h>=1 && h<=2.3 ? 0xba4c30:fabric,f+crinkle*.59)];
    })));
    if(wrap) {
      // A tied square of cloth, with the corners flattened back into folds.
      form(m,at,[[10,1.24,1.3,-6],[11.6,2.31,2.24,-6.75],[13.8,1.41,1.81,-6.64],[14,.12,.19,-6.51]],fabric);
      for(const sign of [-1,1]) {
        const rows=[[0,1,1],[.38,2.22,.81],[.66,1.85,1.08],[1,.47,.68]];
        surface(m,(sign<0?rows:rows.reverse()).map(([t,w,b])=>ring(12,(c,s,a)=>{
          const fold=Math.sin(a*3+t*2);
          return [at(-6+1.75*t+c*w,11.83+2.15*t+.52*sign*t+s*w*.47+fold*.32,
            sign*(1+t*7.26)),tint(fabric,b+.32*fold)];
        })));
      }
    }
  } else {
    form(m,at,[[12,2.5,2.3,-2],[13.7,2.9,2.8,-2],[14,2.93,2.8,-2,0,1.55],[15.7,3.05,2.7,-2],[16.6,2.4,2,-2],[17,.12,.1,-2]],hair);
    stroke(m,at,umber,[[-1,14,-4,.17],[-2,14,4,.22]]);
  }
}

// The lapels and sash follow the same shaped cross sections as the robe.
export function tunic(m,at,color,hem,variant,detail=true) {
  m.finish=1;
  const folds=(a,y)=>Math.cos(a*9+Math.sin(y*.17)*.63+variant)*.61+Math.cos(a*14-y*.1)*.42+
    .58*Math.sin(y*1.07+Math.cos(a*3)*2)*Math.exp(-(((y-59)/7)**2));
  const sections=[[hem,11.02,14.7,.95,.55],[hem+.6,11.14,14.9,.95,.81],[hem+1.43,10.98,14.76,.95,1.04],
    [hem+4,10.72,14.2,.9,.89],[(hem+51)/2,10,13.35,.76,1],[49,8.3,10.85,.48,.86],
    [53,7.73,10.28,.18,.65],[56,8.31,10.63,.26,.76],[57.4,9.07,11.62,.5,.99],
    [59,8.66,11.52,.64,.8],[61,8.8,11.8,.51,.95],[63,8.84,11.93,.55,.98],[66,9,12.5,.51,.92],[68,8.9,12.91,.45,1.04],[70,9,13.15,.39,1.03],
    [74,7.74,13.91,.32,.97],[77.7,5.92,10.83,.21,1],[80.2,4.81,5.74,.08,.66]];
  // Stripes, piping and exposed lining are separate cloth panels. Press
  // wrinkles into the waist and fan diagonal folds out from the overlap.
  const edging=[0x38443d,0x273a42,0x503729,0x602e25,0x554338,0x382935,0x485033,0x383a36][variant%8];
  const thread=[0xbc9d6a,0x9db2ae,0xc49259,0xd5a261,0xa78c63,0xc1a389,0xb4ac7f,0xbba47a][variant%8];
  const n=detail?64:20;
  const layers=[];
  for(let i=0;i<sections.length;i++) {
    const a=sections[i],b=sections[i+1];
    layers.push(a);
    if(!detail || !b) continue;
    const steps=Math.ceil((b[0]-a[0])/1.12);
    for(let j=1;j<steps;j++) layers.push(mix(a,b,j/steps));
  }
  function cut(c,s,a,y,r,w,f) {
    const diagonal=(y-56)*1.55-5.4*s+variant;
    const tension=bell((y-59)/7.1);
    const gather=Math.cos(diagonal+.75*Math.sin(3*a))*tension;
    const tuck=bell((y-71+s*5)/1.18)*.67-bell((y-72+s*5)/.91)*.49;
    const fold=folds(a,y)*f+.69*gather+tuck*c*c;
    const p=at(c*(r+fold),y+.23*s*Math.sin(y*.3),s*(w+fold));
    return [p,fold];
  }
  const banded=[1,3,4,6,7].includes(variant);
  surface(m,layers.map(([y,r,w,f,b])=>ring(n,(c,s,a)=>{
    const [p,fold]=cut(c,s,a,y,r+(hem<29?2.8*bell((y-29)/11):0),w,f);
    const base=banded && y<hem+2 ? (y===hem+.6 ? thread:edging) : color;
    const value=(b+fold*.19)*(1-.27*s*s)*(1-.19*bell((y-76)/3));
    return [p,tint(base,value),a*11,y];
  })));
  // Inner shirt peeks through the crossed collar.
  const inner=tint(ivory,variant===7?.81:.93);
  form(m,at,[[75,6.5,7.21],[79,5.63,6.26],[80.9,4.83,5.25],[81.18,4.04,4.53]],inner,n);
  form(m,at,[[79.9,5.44,5.74],[80.42,5.26,5.59],[80.55,5.12,5.36]],tint(inner,.79),n);
  function lapel(side,end) {
    const rows=[], steps=detail?52:12;
    const path=(t,d)=>{
      const y=80.6+(end-80.6)*t;
      const j=sections.findIndex(row=>row[0]>=y);
      const lo=sections[j-1],hi=sections[j]||sections.at(-1);
      const [,r,w]=j<0 ? hi : mix(lo,hi,(y-lo[0])/(hi[0]-lo[0]));
      const z=side*(3.34-(end===56?11.12:3.4)*t**1.14)+d*(variant===7?1.85:1.59);
      const x=r*Math.sqrt(Math.max(.02,1-(z/w)**2))+.87+.34*Math.cos(d*1.57)-(side<0?1.63*t**6:0)+(side===1?.56:.08);
      return at(x+.73*bell((y-59)/3)+.46*bell((y-71)/3),y,z);
    };
    const trim=[[-1,ink],[-.92,inner],[-.67,inner],[-.61,ink],[-.46,thread],[-.37,edging],
      [.62,tint(edging,1.2)],[.7,thread],[.78,edging],[1,ink]];
    for(let i=0;i<=steps;i++) {
      const t=i/steps;
      rows.push(trim.map(([d,col])=>[path(t,d),col,d*1.7,t*(81-end)]));
    }
    surface(m,rows,false);
    if(detail) {
      const stitches=Math.round((81-end)*1.26);
      for(let i=0;i<stitches;i++) {
        const a=path((i+.16)/stitches,.38),b=path((i+.77)/stitches,.38);
        sweep(m,[[a,.054],[b,.054]],tint(thread,.84),4);
      }
    }
  }
  lapel(-1,72);
  lapel(1,56);
  const belt=variant===7?0x543b2d:[0x543c2c,0x473834,0x603a29,0x39332d][variant%4];
  form(m,at,[[50.3,8.77,11.49,0,0,.69],[50.92,9.08,11.76],[52,8.91,11.53],
    [54.7,8.71,11.28,0,0,.81],[56.12,9.01,11.26,0,0,1.2],[56.56,8.78,11.04]],belt,n);
  if(detail) {
    if(variant===7 || variant===1 || variant===3) {
      // Gathered purse on a knotted cord. A short jacket leaves its
      // drawstring and tassels exposed below the sash.
      const pouch=(u,v,w)=>at(7.41+u,v,9.19+w);
      stroke(m,pouch,thread,[[0,55,0,.23],[.46,52,.4,.21],[2,49,.68,.25]]);
      form(m,pouch,[[39,.13,.18,2],[39.75,1.89,2.35,2],[41.5,2.45,3.41,2],[45,2.42,3.13,1.9],
        [48.26,1.3,1.68,1.7],[49.2,1.17,1.45,1.7],[50,1.7,2,1.7]],variant===7?0x784734:edging,16);
      form(m,pouch,[[47.89,1.59,1.99,1.78],[48.32,1.55,1.86,1.78]],thread,16);
      for(let j=0;j<4;j++) stroke(m,pouch,thread,[[3,48,0,.108],[4,46,j*.32,.13],[4.8,43,j*.44,.043]]);
    }
    stroke(m,at,belt,[[7,55,-6,1.16],[8.47,53,-5.36,1.73],[10.1,47,-5.88,1.31],[12,39,-7,.73]],8);
    stroke(m,at,tint(belt,1.23),[[7,53,-7,.76],[9,51,-5,.98],[10.24,46,-2,.81],[11,43,-1,.43]]);
    stroke(m,at,tint(color,.67),[[8,51,-4,.39],[10,43,-2,.28],[11.3,hem+.5,1,.54]]);
  }
}

// Short sleeves for the crew. Keep the same ring count throughout their
// stroke so the rig can stream just the vertex data each frame.
export function workingArm(m,shoulder,elbow,grip,coat,skin) {
  m.finish=1;
  const q=t=>mix(elbow,grip,t);
  sweep(m,[[mix(shoulder,elbow,-.13),2.5,.77],[mix(shoulder,elbow,.15),4.53],
    [mix(shoulder,elbow,.73),4.37,.83],[elbow,4.88],[q(.24),4.29,.76],[q(.49),4.49],
    [q(.54),4.55,1.18],[q(.59),3.97,.84],[q(.6),2.31,.6]],coat,7);
  m.finish=2;
  sweep(m,[[q(.52),2.32,.71],[q(.83),1.84],[grip,2.7],[q(1.14),.67]],skin,7);
}

function hand(m,wrist,grip,axis,skin,detail) {
  const d=unit(sub(grip,wrist)), u=unit(cross(d,axis)), v=cross(u,d);
  const p=(a,b,c)=>add(add(add(grip,d,a),u,b),v,c);
  sweep(m,[[add(wrist,d,-.77),1.92,.88],[wrist,1.89,.98],[p(-1.51,0,0),2.16,1,2.24],[p(.12,0,0),2.01,.92,2.2],[p(1,0,0),.8]],skin,12);
  if(detail) {
    for(let i=0;i<4;i++) {
      const z=(i-1.5)*1.06;
      const knuckle=i===3?.73:i===0?.91:1;
      sweep(m,[[p(-1.74,1.53,z*.8),.31,.93],[p(-.51,1.72,z*.95),.49],[p(.31,1.66,z),.54,1.03],[p(.81,1.27,z),.46]],skin,7);
      sweep(m,[[p(-1,.7,z),.6,.88],[p(.79,1.3,z),.607,1.06],[p(1.81*knuckle,.63,z),.552,.92],[p(1.9*knuckle,.07,z),.57,1],
        [p(1.61*knuckle,-1.37,z),.46,.8],[p(1.25*knuckle,-1.7,z),.26]],skin,6);
    }
    sweep(m,[[p(-2,0,-1.43),1],[p(-.5,-1.5,-1.61),.8],[p(.46,-1.79,-.94),.43]],skin);
  }
}

function arm(m,shoulder,elbow,grip,axis,color,skin,detail,variant) {
  m.finish=1;
  const p=t=>mix(shoulder,elbow,t), q=t=>mix(elbow,grip,t);
  const wrist=add(grip,unit(sub(elbow,grip)),3.43);
  sweep(m,[[p(-.21),1.92,.66],[p(-.13),3.24,.89],[p(-.04),4.63],[p(.14),5.21,1.07],[p(.27),4.99,.81],[p(.36),5.13,1.04],[p(.41),4.88,.85],
    [p(.51),5.1],[p(.58),4.8,.72],[p(.7),5.33],
    [p(.8),5.41],[elbow,5.19,.71],[q(.17),5.55,.94],[q(.25),5.11,.77],[q(.35),5.37],
    [q(.51),5.41,.81],[q(.62),5.7,1.09],[q(.68),5.04,.6],[q(.71),2.31,.63]],color,detail?14:8);
  if (detail || m.medium) {
    const trim=variant===7?0x3f4644:tint(color,.61);
    sweep(m,[[q(.46),5.55,.58],[q(.52),5.84],[q(.54),5.89,.77],[q(.61),6.03],[q(.66),5.81],[q(.704),5.57,.69],[q(.71),4.1,.42]],trim,22);
    for(const t of [.52,.636]) sweep(m,[[q(t),6.05],[q(t+.016),6.08]],tint(ivory,.83),22);
    sweep(m,[[q(.69),4.55,.65],[q(.75),4.72],[q(.79),4.43],[q(.79),2.47,.42]],tint(ivory,.87),22);
  }
  m.finish=2;
  sweep(m,[[q(.66),2.77,.58],[q(.74),2.24,.79],[wrist,1.89]],skin,12);
  hand(m,wrist,grip,axis,skin,detail);
}

function legs(m,at,robe,seated,riding,carrying) {
  for(const s of [-1,1]) {
    m.moving(seated?0:s);
    const off=s*(riding?20:5.46), h=seated?14:0, x=seated?10:carrying?s*3.8:1.6*s;
    const foot=(u,v,w)=>at(x+u,h+v,off+w+s*u*.11);
    const knee=at(seated?16:x*.5+2,29,off);
    const low=(t)=>mix(foot(0,4,0),knee,t);
    sweep(m,[[low(.94),3.84],[knee,5.89],[at(seated?10:2,39,s*(riding?15:6)),6.13],[at(0,49,s*5),5.74,.67]],tint(robe,.79));
    sweep(m,[[low(0),2.48,.68],[low(.17),2.54],[low(.48),3.29],[low(.79),4.02],[knee,3.83,.79]],0xb9a482);
    if(!m.distant) {
      for(const t of [.14,.54,.79,.88]) {
        const r=2.51+t*2;
        sweep(m,[[low(t),r,.7],[low(t+.032),r]],t>.7?umber:0x947452);
      }
      for(const sign of [-1,1])
        stroke(m,foot,umber,[[3,4,sign*2.3,.43],[4.6,4.4,0,.51],[5.9,2,-sign*2.27,.42]]);
    }
    form(m,foot,[[.1,6.77,2.85,2,0,.6],[1.03,7.42,3.06,2],[1.54,7.36,3.04,2]],ink);
    form(m,foot,[[1.45,7.16,2.97,2],[2.43,6.52,2.94,2.22],[3.25,4.7,2.61,.77],[5.23,2.88,2.46]],carrying?0x946444:0x47362c);
  }
  m.moving(0);
}

// Lidded woven panniers suspended from the ends of a bowed shoulder pole.
function load(m,at,s,hero,delivery) {
  m.finish=5;
  m.moving(7);
  const pole=t=>at(-3+12*t,79-5*t*t,52*t);
  const anchor=pole(s);
  sweep(m,[[pole(0),1.68],[pole(.43*s),1.52],[pole(.8*s),1.28],[anchor,1.28],[pole(1.09*s),1.04]],umber);
  if(!m.distant) for(const t of [.23,.3,.87,.97,1,1.03]) {
    const r=t<.5?1.65:1.39;
    sweep(m,[[pole(t*s),r],[pole((t+.019)*s),r]],t<.9?0x492e1e:0xa67843,9);
  }
  m.moving(3*s);
  const center=add(anchor,[0,-53,0]);
  const basket=(x,y,z)=>add(center,[x,y,z]);
  const n=m.distant?10:36;
  const radius=h=>12.45+h*.112+1.04*Math.sin(h*.153);
  const bands=m.distant?[0,8,16,24]:Array.from({length:25},(_,i)=>i);
  form(m,basket,bands.map(h=>[h,radius(h),radius(h)*.96,0,0,h%2 ? .82:1.07]),straw,n);
  form(m,basket,[[24,15],[25,14],[27.5,10],[29,.26]],0xa68152,n);
  if(!m.distant) for(let j=0;j<6;j++) {
    const r=1.65+j*2.21,h=29-.14*r-.32*Math.max(0,r-10);
    form(m,basket,[[h-.11,r+.4],[h+.19,r],[h-.12,r-.32]],0x886032,n);
  }
  for(const h of [1,20.8,23.2,24.65]) {
    const r=radius(h)+.44;
    form(m,basket,[[h-.51,r],[h+.42,r]],h>22?umber:0x91663c,n);
  }
  for(let i=0;i<16;i++) {
    const a=tau*i/16, c=Math.cos(a), d=Math.sin(a);
    const p=h=>basket(c*(radius(h)+.3),h,d*(radius(h)+.3)*.96);
    if(i%4===0) sweep(m,[[p(0),.62],[p(14),.65],[p(25),.7],[anchor,.51]],umber,5);
    else if(!m.distant) sweep(m,[[p(0),.31],[p(14),.39],[p(24),.35]],0x956b43,4);
  }
  if(hero) {
    // Each parcel and its bindings swing on the same bone as the lid.
    m.finish=1;
    const dye=s<0 ? 0x98412b : 0x476059;
    form(m,basket,[[27,10,9],[29,11,10],[32,9,8],[33,9.6,8.5],
      [35,7,6],[36,3,3],[37,.1,.1]],dye,16);
    for(const side of [-1,1]) {
      stroke(m,basket,0xe0be80,[[side*12,26,0,.52],[side*10,31,0,.61],
        [side*7,35,0,.58],[0,37,0,.6],[0,35,side*6,.58],
        [0,31,side*9.6,.61],[0,26,side*12,.52]]);
      stroke(m,basket,0xd6b277,[[0,36,0,.6],[side*3,39,1,.62],[side*4,37,2,.54],[0,36,0,.53]]);
    }
    form(m,basket,[[12,radius(12)+.6,radius(12)*.96+.6],
      [14,radius(14)+.6,radius(14)*.96+.6]],dye,n);
  }
  if(delivery && s<0) {
    // The brush tube rides across the back of the left pannier. Its two
    // loops, brass collars and silk tassel follow the same pendulum.
    const tube=(x,y,z)=>basket(-17+x,y+14+z*.25,z);
    m.finish=5;
    stroke(m,tube,0x8f3521,[[0,0,-18,.15],[0,0,-17.8,3.6],[0,0,17.8,3.6],[0,0,18,.15]],16);
    stroke(m,tube,0xd89749,[[0,0,-13,3.66],[0,0,12,3.66]],16);
    for(const z of [-17,-13,12,14,17]) stroke(m,tube,0xeac176,[[0,0,z-.49,3.8],[0,0,z+.49,3.8]],16);
    m.finish=1;
    for(const z of [-8,8]) stroke(m,tube,0x4a3830,[[7,7,z,.81],[-2,4,z,.78],
      [-4.2,1,z,.75],[-4,-2,z,.75],[-1,-4,z,.81],[7,-6,z,.78]]);
    stroke(m,tube,0xa23121,[[0,0,-18,.43],[0,-4,-19,.63],[0,-5,-19,1.35],
      [0,-6,-19,.82],[-1,-12,-20,1.87]],9);
  }
  m.moving(0);
}

function travelClothes(m,at) {
  const madder=0xa63e29, silk=0xeac58a;
  m.finish=1;
  // A striped sash tied behind the left hip, with two fluted ends.
  form(m,at,[[50,9,11.8],[51,9.35,12.05],[53,9.17,11.84,0,0,.74],
    [55,9.05,11.79],[56.55,9.12,11.66],[57,8.9,11.4]],madder,32);
  for(const h of [51.4,55.4]) form(m,at,[[h,9.39,12.14],[h+.47,9.39,12.14]],silk,32);
  for(const sign of [-1,1]) {
    form(m,at,[[34+sign*3,.18,1.25,-13,-5+sign*5],[39,1.05,2.63,-12,-5+sign*4],
      [46,.88,2.02,-10,-5+sign*2],[53,1.36,1.84,-9,-5]],sign<0?0x893529:madder);
  }
  form(m,at,[[50,1,1,-9,-5],[52,2.64,3,-9,-5],[55,2.8,2.75,-9,-5],[56,1,1,-9,-5]],madder);
  // A stoppered double gourd slung from a cord.
  const hip=(x,y,z)=>at(x-4,y,z+14);
  stroke(m,hip,umber,[[1,56,-4,.55],[0,51,0,.52],[0,46,1,.5]]);
  m.finish=5;
  form(m,hip,[[33,.3],[34,2.9],[37,4.15],[39,3.74],[41,1.67],[43,2.65],[45,2.37],[46,1.24],[48,1.16]],0xc28440,16);
  form(m,hip,[[47,1.55],[49,1.59],[49.2,.12]],umber);
  form(m,hip,[[40.4,2.56],[41.5,2.34]],madder);
  m.finish=1;
  m.moving(7);
  form(m,at,[[76,7.5,9.6],[78,7.26,8.45],[79,7.48,8.6,0,0,.75],
    [80.7,6.86,7.44],[82,5.8,5.94]],madder,24);
  // The scarf folds across the chest and tucks behind the crossed lapel.
  form(m,at,[[64,.38,1.7,9,6],[65,.67,2.7,9.25,5.8],
    [68,.98,2.8,9.65,4.7],[72,1.11,2.46,9.39,3.1, .8],
    [76,1.87,2.9,8,1.2],[79,1.56,3.15,6.5,.2]],madder,16);
  form(m,at,[[76,1.88,2.7,6.8],[78.6,2.8,3.23,6.6],[80.4,1.4,2,5.9]],0x923726);
  m.moving(0);
}

// Jacket, pleated skirt, sash and hair ornament. The same combinations
// and silhouettes are kept on the small meshes used across the river.
const dresses=[
  [0xc98060,0x394f54,0xe1b36c,0xf5ce82],
  [0x527875,0xa84b38,0xd9b985,0xe9b397],
  [0xb45440,0x64506a,0xecd2a2,0xffdfbd],
  [0xd7b87f,0x485f73,0x993c2c,0xe98367],
  [0x8c5862,0x5a6651,0xe4b875,0xdca263],
  [0x7a988e,0x754534,0xebca99,0xf3d7ae],
  [0x8f5062,0x465e5b,0x49383a,0xf4dd9c]
];
function hairpins(m,at,v,detail) {
  m.finish=3;
  if(v===6) {
    form(m,at,[[1,1,1,-6],[5,3.6,4,-6],[9,1,2,-6]],hair,10);
    m.finish=1;
    form(m,at,[[10,6],[10,14],[10.5,14],[16.5,1]],straw,18);
    return;
  }
  const accent=dresses[v][3], n=detail?20:9, low=v%3===0;
  const x=low?-6.4:-2.9, y=low?11.7:15.3;
  form(m,at,[[y-4,2,3,x],[y-2,4.7,5.2,x],[y+.7,4.4,4.8,x-.5],
    [y+2.3,4.25,4.61,x-.45],[y+3.7,3.2,3.7,x],[y+4.45,1.94,2.21,x],[y+4.7,.1,.15,x]],hair,n);
  stroke(m,at,0xe1b862,[[x,y-1,-7.5,.22],[x,y+1,8,.32]],6);
  for(const s of [-1,1]){
    stroke(m,at,hair,[[4.6,10,1*s,.65],[2,9,4.7*s,1.25],[-1,7.6,5.31*s,1.4],[-6,6,3*s,2],[x,y,0,1.4]],n);
    if(detail) {
      stroke(m,at,0xc19550,[[.2,4.1,5.43*s,.12],[.4,2.2,5.68*s,.15]]);
      form(m,at,[[1.4,.05,.05,.4,5.67*s],[1.95,.39,.4,.4,5.67*s],[2.5,.12,.12,.4,5.67*s]],ivory,8);
      for(let j=0;j<6;j++) stroke(m,at,j%2?0x42312a:0x241e1d,
        [[3.8,10+j*.35,2.6*s,.1],[.1,10+j*.47,(5.8-j*.29)*s,.145],[-4,10+j*.56,4.4*s,.14],[x,y+1,2*s,.05]]);
    }
    if(s<0 && v%2) continue;
    for(let j=0;j<(m.distant?1:5);j++){
      const a=j*tau/5,p=x+1.7+Math.cos(a)*1.33,h=y+.8+1.33*Math.sin(a),r=m.distant?1.91:1.09;
      form(m,at,[[h-r,.2,.2,p,5*s],[h-.55*r,.84*r,.65,p,5*s],[h,r,.87,p,5*s],
        [h+.64*r,.85*r,.68,p,5*s],[h+r,.22,.15,p,5*s]],accent,8);
    }
  }
}

function woman(m,v) {
  const [coat,skirt,sash]=dresses[v],skin=complexions[v];
  const detail=!m.medium&&!m.distant, n=detail?64:m.distant?14:32;
  const at=(x,y,z)=>[x+.034*Math.max(0,y-55),y,z];
  const fitted=(x,y,z)=>at(x*.94,y,z*.91);
  const hem=v===0||v===5?15:9;
  if(m.distant) {
    for(const s of [-1,1]) {
      m.moving(s);
      stroke(m,at,0xb09877,[[1.6*s,3,5.46*s,2.8],[1,25,5.46*s,4]],6);
      stroke(m,at,ink,[[-3,3,5.46*s,2.4],[8,3,5.46*s,2.35]],6);
    }
    m.moving(0);
    form(m,fitted,[[46,10,12],[58,8,11],[72,9,14],[77,7,12],[81,5,6]],coat,10);
    stroke(m,fitted,ivory,[[5,80,5,1.38],[10,68,-1,1.12],[9,58,-7,.78]]);
  } else {
    legs(m,at,skirt,false,false,false);
    tunic(m,fitted,coat,42,v,detail);
  }
  m.finish=1;
  const bands=[[hem,.48],[hem+.85,1.05],[hem+2,.87],[hem+4,1],[hem+5,.83],[26,.94],[39,1],[49,.89],[55,.67],[58,.96]];
  surface(m,bands.map(([y,b],j)=>ring(n,(c,s,a)=>{
    const f=(58-y)/(58-hem), fold=.76*Math.cos(a*13+.11*Math.sin(y*.12))+.28*Math.sin(6*a+v);
    const r=fold*(.4+.65*f);
    return [at((9.3+7.5*f+r)*c,y+.32*f*Math.cos(4*a),(11.8+6.2*f+r)*s),
      tint(j===1||j===3?sash:skirt,b*(.94+.18*fold-.13*s*s)),a*15,y];
  })));
  form(m,at,[[51.8,10.7,13.91],[53,11.1,14.03],[56,10.74,13.4],[58.8,10.29,13.2]],sash,n);
  for(const s of [-1,1]) stroke(m,at,sash,[[9.4,57,2,1.25],[11.4,51,2+s*2,1.7],[13.5,40,3+s*3,1.15],[14.8,32+s*3,3+s*4,.72]]);
  m.finish=2;
  form(m,at,[[77,4.4],[81,3.5],[86,3.7,3.6,1.4]],skin,9);
  m.moving(6);
  const face=(x,y,z)=>at(1.8+.95*x,82.3+y,.97*z);
  if(m.distant){
    form(m,face,[[0,3,3,2],[4,6.1,5.25],[9,6.1,5],[12,3.4]],skin,9);
    form(m,face,[[5,4,5,-2],[9,7,6,-.7],[13,5.3,4.9,-1],[14,2]],hair,9);
    hairpins(m,face,v,false);
  } else head(m,face,v,'coiled',detail);
  for(const s of [-1,1]){
    const shoulder=at(0,73,s*10),elbow=at(2,56,s*15),grip=at(8,41,16*s);
    m.moving(2*s);
    if(m.distant){
      stroke(m,at,coat,[[0,76,9*s,4],[2,56,15*s,6],[6.8,44,16*s,5]],7);
      stroke(m,at,skin,[[7,45,16*s,2.5],[8,40,16*s,2.1]]);
    } else arm(m,shoulder,elbow,grip,[0,0,1],coat,skin,detail,v);
    if(s===-1 && (v===2 || v===5)) {
      // Spring sprays sit in the hand and follow the forearm bone.
      for(let j=-1;j<2;j++) {
        const a=22+j*6,h=56-j*j*3;
        stroke(m,at,0x66632c,[[4,36,-16,.55],[9,42,-17,.57],[a,h,-19+j,.34]]);
        for(let k=0;k<3;k++){
          const u=a+1.45*Math.sin(k*2.1),v=h+1.54*Math.cos(k*2.1);
          form(m,at,[[v-1.6,.43,.4,u,-19+j],[v,1.91,1.4,u,-19+j],[v+1.6,.24,.2,u,-19+j]],j===0?0xd37854:0xffdeab,6);
        }
      }
    }
  }
  m.moving(0);
}

export const carterGrip={x:34,y:57,z:16};
export function person(m,variant,role='',x=0,y=0,z=0) {
  if(variant>=10 && variant<10+dresses.length) return woman(m,variant-10);
  if(variant===17) {
    // Shorter limbs and a larger head on the child beside the counter.
    person(m,3);
    for(let i=0;i<m.vertices.length;i+=8) {
      const head=m.vertices[i+4]===6;
      m.vertices[i]*=head?1.36:1.06;
      m.vertices[i+2]*=head?1.36:1.04;
      if(head) m.vertices[i+1]=82+(m.vertices[i+1]-82)*1.34;
    }
    return;
  }
  const carrying=['hero','courier','porter'].includes(role),riding=role==='rider'||role==='mounted';
  const seated=riding||role==='seated'||role==='oarsman';
  const hero=['hero','courier','mounted','oarsman','driver','traveller'].includes(role);
  const pushing=role==='carter'||role==='driver';
  const lean=pushing ? .33:carrying ? .19:variant%2 ? .042:.08;
  const at=(u,v,w)=>[x+u+lean*Math.max(0,v-53),y+v,z+w];
  const skin=complexions[variant%7], robe=hero?0x345865:carrying?0x746951:cloth[variant%7];
  const detail=!m.distant && !m.medium;
  if(m.distant && !carrying && !hero) return distantPerson(m,variant,role,at,skin,robe);
  legs(m,at,robe,seated,riding,carrying);
  tunic(m,at,robe,seated?39:carrying?37:variant%3===0?18:31,carrying?7:variant,detail);
  m.finish=2;
  form(m,at,[[77,4.53,4.57,0,0,.56],[81,3.71,3.68,0,0,.8],[85,3.83,3.84,1.15,0,.68],[88,4.18,3.85,1.75]],skin);
  const style=carrying||hero?'wrap':variant%4===1?'straw':variant%3===2?'cap':'bun';
  m.moving(6);
  head(m,(u,v,w)=>at(1.9+u,82.6+v,w),variant,style,detail,hero);
  if(hero) travelClothes(m,at);
  m.moving(0);
  for(const s of [-1,1]) {
    const shoulder=at(0,73.4,s*10.77);
    if(pushing) {
      // Grip the transverse bar with both palms. The spine and both
      // sleeves stay in the cart frame while the pelvis follows the legs.
      m.moving(7);
      arm(m,shoulder,at(16,58,16*s),[x+carterGrip.x,y+carterGrip.y,z+s*carterGrip.z],
        [0,0,1],robe,skin,detail,variant);
      m.moving(0);
      continue;
    }
    const elbow=carrying?at(6+s*5,60,19.24*s):at(seated?8:2,56,14*s);
    const folded=variant===4||variant===6;
    const grip=carrying?at(-3+5.15*s,78.06,22.4*s):seated?at(21,52,9*s):folded?at(14,58+s*1.9,s*2):at(8,41,14*s);
    m.moving(role==='oarsman'?14*s:carrying?7:seated||folded?0:s*2);
    const sleeve=hero?0xb88b57:carrying?0x85836e:variant===2?0xbb956e:variant===4?0xbeb498:robe;
    arm(m,shoulder,elbow,grip,carrying?[.23,0,1]:[0,0,1],sleeve,skin,detail,carrying?7:variant);
    m.moving(0);
    if(carrying) load(m,at,s,hero,role==='courier');
  }
}

// At street distance, preserve the same silhouette, headwear and colour
// breaks without spending triangles on individual facial features.
function distantPerson(m,variant,role,at,skin,robe) {
  const seated=role==='seated'||role==='rider', broad=role==='rider';
  const hem=seated?39:variant%3===0?18:31;
  const shape=(rows,color)=>form(m,at,rows,color,7);
  shape([[hem,11,14.7,0,0,.68],[hem+3,10.7,14.3],[54,7.7,10.4,0,0,.81],
    [70,8.94,13],[76,7,13],[80,4.77,6]],robe);
  shape([[50,9.2,11.8],[56.5,9,11.5]],umber);
  stroke(m,at,ivory,[[4,80,4,1.3],[10,68,-1,1.06],[8,57,-6,.7]],4);
  shape([[77,3.94],[83,3.68,3.44,2],[85,5.42,4.31,2],[89,6.15,5.3,1.4],[93,5,4.7,1]],skin);
  shape([[89,5.35,5.14,-.4],[92,6.77,5.63,1],[96,5,4.4,1],[97,.4]],hair);
  if(variant%4===1) shape([[92,5],[92,14],[99,2]],straw);
  else if(variant%3===2) {
    shape([[91,7,5.95,.5],[96,6.3,5.82],[98,.45]],ink);
    shape([[79,.41,.5,6],[84,1.22,1.92,6.21]],hair);
  } else shape([[95,2.22],[98,3.11],[100,.41]],hair);
  const folded=variant===4||variant===6;
  for(const s of [-1,1]) {
    m.moving(seated?0:s);
    const z=s*(broad?20:5.46), y=seated?14:0, x=seated?10:s*1.6;
    const knee=at(seated?16:2,29,z),foot=at(x,y+4,z);
    sweep(m,[[foot,2.7],[knee,4.15]],0xb9a482,5);
    sweep(m,[[knee,5.16],[at(1,47,6*s),6.41]],tint(robe,.72),5);
    sweep(m,[[at(x-4,y+2,z),2.6],[at(x+8,y+2,z),2.4]],ink,5);
    if(role==='carter') {
      m.moving(7);
      const hand=[carterGrip.x,carterGrip.y,carterGrip.z*s];
      sweep(m,[[at(0,74,11*s),5],[at(16,58,16*s),5.6],[mix(at(16,58,16*s),hand,.8),4],[hand,2.6]],robe,6);
      m.oval(...hand,3,2.7,3,skin);
      m.moving(0);
      continue;
    }
    m.moving(seated||folded?0:s*2);
    const hand=seated?at(21,52,9*s):folded?at(14,58+s*2,s*2):at(8,41,14*s);
    const elbow=at(seated?8:2,56,14*s);
    sweep(m,[[at(0,77,s*10),3],[at(0,71,s*11),5],[elbow,5.91],[mix(elbow,hand,.7),5.21]],robe,6);
    sweep(m,[[mix(elbow,hand,.68),2.37],[hand,2.32]],skin,5);
    m.moving(0);
  }
}
