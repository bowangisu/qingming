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

// At street scale the finest lines vanish between pixels. Use a denser
// arc at the nose and broad strokes across the cheek planes for the lids,
// brow and lips. Keep the same chin, hairline and head joint as nearby.
function streetFace(m,at,skin,shape,beard) {
  m.finish=2;
  const levels=[0,2.1,4.1,5.2,6.55,7.85,10,11.3].map(profile);
  surface(m,levels.map(([y,r,w,x,shade])=>ring(12,(c,s)=>{
    const z=w*s;
    return [at(c>0?faceX(y,z,shape):x+r*c,y,z),tint(skin,shade*(1-.19*s*s))];
  })));
  for(const side of [-1,1]) {
    m.finish=2;
    form(m,at,[[3.6,.2,.35,0,side*5],[5.4,1,.88,0,side*5],[6.8,.34,.36,0,side*5]],skin,5);
    const mark=(c,pts)=>stroke(m,at,c,pts.map(([z,y,r])=>[faceX(y,z,shape)+.21,y,z*side,r]),4);
    m.finish=3;
    mark(0x39241d,[[.77,7.51,.13],[2.1,7.82,.31],[3.37,7.69,.25],[4,7.36,.06]]);
    m.finish=4;
    // Paint a single dark iris across the eye at this resolution.
    const eye=[1,1.68,2.25,2.97,3.6];
    if(side>0) eye.reverse();
    surface(m,[-1,0,1].map(h=>eye.map(v=>{
      const y=6.4+.1*(v-2)+h*.54*Math.sin((v-1)*1.2);
      return [at(faceX(y,v,shape)+.37,y,v*side),0x291d17,0,0,-h*.45];
    })),false);
    m.finish=2;
    mark(0x74402b,[[.28,3.91,.1],[.68,3.98,.16],[1,4.1,.06]]);
    mark(beard?hair:0x80392e,[[0,2.44,.32],[.79,2.5,.33],[1.89,2.41,.07]]);
  }
  m.finish=3;
  if(beard) form(m,at,[[-3.4,.15,.24,4.4],[.5,.82,1.53,4.6],[1.4,.3,1,5]],hair,6);
}

function portraitFace(m,at,skin,shape,beard,coiffure,variant,style,detail,front) {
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
    }
    {
      // The convex eye and both lids share a closing curve. The fourth
      // surface coordinate is a signed displacement for the blink.
      const segments=detail?24:8;
      const row=(fraction,lid,color)=>Array.from({length:segments+1},(_,i)=>{
        const t=(s>0?segments-i:i)/segments, v=.96+t*2.58;
        const arc=Math.sin(Math.PI*t), center=6.31+t*(.16+shape*.06);
        const y=center+fraction*arc*.86, depth=.128+arc*(.18-.27*fraction*fraction);
        const p=at(front(y,v)+depth+(detail?0:.15),y,v*s);
        const delta=lid ? 0 : (-.105-fraction)*arc*.86;
        return [p,color,(v-2.19)*s,y-6.47,delta];
      });
      m.finish=4;
      surface(m,[-.26,-.13,.03,.18,.33,.42].map(f=>row(f,false,f>.25?0x836250:0xc4ac91)),false);
      m.finish=2;
      surface(m,[row(.397,false,0x2d1c17),row(.49,false,0x472a20),row(.56,false,tint(skin,.82)),row(.74,true,tint(skin,.97)),row(.82,true,tint(skin,.68))],false);
      surface(m,[row(-.53,true,tint(skin,.79)),row(-.41,true,skin),row(-.31,false,tint(skin,1.08)),row(-.25,false,tint(skin,.67))],false);
      if(detail) line(tint(skin,.83),[[1.45,5.81,.015],[2.28,5.72,.03],[3.21,5.99,.017]]);
      if(beard && detail) {
        line(tint(skin,.72),[[3.31,6.48,.016],[3.73,6.42,.025],[4.07,6.29,.013]]);
        line(tint(skin,.83),[[.02,8.36,.012],[1.26,8.45,.019],[2.68,8.37,.011]]);
      }
    }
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
  if(m.distant) streetFace(m,at,skin,shape,beard);
  else portraitFace(m,at,skin,shape,beard,coiffure,variant,style,detail,front);
  m.finish=3;
  // Hair dips behind each ear, then rises above the forehead.
  surface(m,[0,.15,.48,.77,1].map(t=>ring(detail?24:12,(c,s)=>{
    const h=6.21+3.71*c-1.32*Math.cos(4*Math.atan2(s,c))*.21;
    const y=h+(14.14-h)*t, r=Math.sqrt(Math.max(.001,1-((y-7.1)/7.05)**2));
    return [at(-1.04+7.43*c*r,y,5.89*s*r),tint(hair,.87+.19*t)];
  })));
  m.finish=1;
  if(coiffure) {
    hairpins(m,at,variant,detail);
  } else if(hero) {
    travellerKnot(m,at);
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
        tint(fabric,f+crinkle*.59)];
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
  const n=detail?64:m.distant?10:20;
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
    const flare=Math.max(0,(42-y)/34)**2;
    const p=at(c*(r+fold+flare*5.3),y+.23*s*Math.sin(y*.3)+flare*(1.5*c+.55*Math.sin(a*5)),s*(w+fold+flare*3.7));
    if(variant===7) {
      const loose=Math.max(0,(51-y)/(51-hem))**1.5;
      p[0]+=loose*(1.7*c-1.1);
      p[1]+=loose*(3.5*c-1.4+5*bell(c/.18)+.73*Math.sin(6*a));
      p[2]+=loose*1.15*s;
    }
    return [p,fold];
  }
  m.moving(hem>=30?27:20);
  const banded=[1,3,4,6,7].includes(variant);
  surface(m,layers.map(([y,r,w,f,b])=>ring(n,(c,s,a)=>{
    const [p,fold]=cut(c,s,a,y,r+(hem<29?2.8*bell((y-29)/11):0),w,f);
    const base=variant===8 && y>=hem+3 && y<=hem+6?tint(color,.68):banded && y<hem+2 ? (y===hem+.6 ? thread:edging) : color;
    const value=(b+fold*.19)*(1-.27*s*s)*(1-.19*bell((y-76)/3));
    return [p,tint(base,value),a*11,y];
  })));
  m.moving(0);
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
  if(variant===8) {
    // Round collar, a narrow binding and the transverse lower robe band.
    for(const [y,r,w,c] of [[77.2,7.1,10.1,0x49382b],[78,6.9,9,0x816041],[79,6.1,7.5,0x4a382c]])
      form(m,at,[[y,r,w],[y+1.05,r-.38,w-.79]],c,n);

  } else {
    lapel(-1,72);
    lapel(1,56);
  }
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

export function arm(m,shoulder,elbow,grip,axis,color,skin,detail,variant) {
  const anchor=m.part;
  if(Math.abs(anchor)===2) m.moving(23*Math.sign(anchor));
  if(anchor===7 && variant===7) m.moving(28*Math.sign(shoulder[2]));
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
  m.moving(anchor);
  m.finish=2;
  sweep(m,[[q(.66),2.77,.58],[q(.74),2.24,.79],[wrist,1.89]],skin,12);
  hand(m,wrist,grip,axis,skin,detail);
}

function legs(m,at,robe,seated,riding,carrying,covered=false) {
  for(const s of [-1,1]) {
    m.moving(seated?0:s);
    const off=s*(riding?20:5.46), h=seated?14:0, x=seated?10:carrying?s*3.8:1.6*s;
    const foot=(u,v,w)=>at(x+u,h+v,off+w+s*u*.11);
    const knee=at(seated?16:x*.5+2,29,off);
    const low=(t)=>mix(foot(0,4,0),knee,t);
    // Under ankle-length clothing only the shoes and shins can be seen.
    // Omit the hidden trouser volume so bent knees cannot pierce silk.
    if(!covered) sweep(m,[[low(.94),3.84],[knee,5.89],[at(seated?10:2,39,s*(riding?15:6)),6.13],[at(0,49,s*5),5.74,.67]],tint(robe,.79));
    if(covered) sweep(m,[[low(0),2.48,.68],[low(.2),2.64],[low(.56),3.21]],0xb9a482);
    else sweep(m,[[low(0),2.48,.68],[low(.17),2.54],[low(.48),3.29],[low(.79),4.02],[knee,3.83,.79]],0xb9a482);
    if(carrying && !m.distant) {
      for(const sign of [-1,1]) {
        const cord=[];
        for(let i=0;i<=36;i++) {
          const t=.13+i*.019, a=sign*i*.53, r=2.7+t*1.94;
          cord.push([add(low(t),[r*Math.cos(a),0,r*Math.sin(a)]),.255]);
        }
        sweep(m,cord,0x705036,5);
      }
      for(let j=-4;j<=4;j++) stroke(m,foot,0xc3985d,[[-3,1.8,j*.54,.21],[4,1.94,j*.58,.23],[9,1.73,j*.37,.21]],4);
    }
    if(!m.distant) {
      for(const t of covered?[.14]:[.14,.54,.79,.88]) {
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

function travelClothes(m,at,carrying,female) {
  m.moving(0);
  const madder=female?0xaa3b3a:0xb13521, silk=0xf4ce85;
  m.finish=1;
  // A striped sash tied behind the left hip, with two fluted ends.
  form(m,at,[[50,9,11.8],[51,9.35,12.05],[53,9.17,11.84,0,0,.74],
    [55,9.05,11.79],[56.55,9.12,11.66],[57,8.9,11.4]],madder,32);
  for(const h of [51.4,55.4]) form(m,at,[[h,9.39,12.14],[h+.47,9.39,12.14]],silk,32);
  for(const sign of [-1,1]) {
    m.moving(25*sign);
    const strip=[];
    for(let j=0;j<=18;j++) {
      const f=j/18, roll=sign*.69*Math.sin(4*f);
      const z=-5+sign*6*f, x=-9.5-6*f+.52*Math.sin(f*8);
      strip.push([-1,-.9,0,.9,1].map(d=>[
        at(x+d*roll+.28*Math.cos(d*2.1),53-((female?35:29)-3*sign)*f+f*d*sign,z+d*(1.57+.55*Math.sin(f*3))),
        j===17||Math.abs(d)===1?silk:tint(sign<0?0x91382f:madder,1+.19*Math.sin(f*13+d))]));
    }
    surface(m,strip.reverse(),false);
  }
  m.moving(0);
  form(m,at,[[50,1,1,-9,-5],[52,2.64,3,-9,-5],[55,2.8,2.75,-9,-5],[56,1,1,-9,-5]],madder);
  // Gilt frame and inset stone at the front of the travel sash.
  form(m,at,[[51.3,.65,2.6,9.1],[52,1.04,3.4,9.2],[55,1.18,3.2,9.1],[56,.5,2.5,9.1]],silk,16);
  form(m,at,[[52,.31,.35,10],[53.7,.94,1.76,10],[55,.32,.39,10]],female?0x3b887b:0x26414c,12);
  // A stoppered double gourd slung from a cord.
  const hip=(x,y,z)=>at(x-4,y,z+14);
  stroke(m,hip,umber,[[1,56,-4,.55],[0,51,0,.52],[0,46,1,.5]]);
  m.finish=5;
  form(m,hip,[[33,.3],[34,2.9],[37,4.15],[39,3.74],[41,1.67],[43,2.65],[45,2.37],[46,1.24],[48,1.16]],0xc28440,16);
  form(m,hip,[[47,1.55],[49,1.59],[49.2,.12]],umber);
  form(m,hip,[[40.4,2.56],[41.5,2.34]],madder);
  m.finish=1;
  m.moving(7);
  // A narrow brocade border traces the shoulders, cut away at the neck
  // to leave the carrying pole and scarf in front of the cloth.
  const facing=female?0x1e5b5c:0x183553;
  for(const side of [-1,1]) {
    const rows=[];
    for(let j=0;j<=10;j++) {
      const f=j/10;
      const row=[];
      for(let i=0;i<=28;i++) {
        const u=i/28,a=.93+u*(Math.PI-.93);
        const fold=.32*Math.sin(9*a+2*f);
        const y=79-f*(9.8+1.5*Math.cos(4*a)+1.7*Math.max(0,-Math.cos(a)));
        const x=(7.3+3.5*f+fold)*Math.cos(a);
        const z=(10+9.2*Math.sqrt(f)+fold)*Math.sin(a)*side;
        const c=j===9||i===1?silk:j===10||i===0?0x553d2f:facing;
        row.push([at(x,y,z),tint(c,.96+.23*fold)]);
      }
      rows.push(side===1?row:row.reverse());
    }
    surface(m,rows.reverse(),false);
  }
  form(m,at,[[76,7.5,9.6],[78,7.26,8.45],[79,7.48,8.6,0,0,.75],
    [80.7,6.86,7.44],[82,5.8,5.94]],madder,24);
  if(carrying) {
    // Leave one end free behind the yoke, clear of the basket ropes.
    m.moving(26);
    const scarf=[];
    for(let j=0;j<=22;j++) {
      const f=j/22, row=[];
      for(let i=-6;i<=6;i++) {
        const d=i/6, fold=Math.sin(d*5+3*f);
        row.push([at(-7.5-6.4*f-1.6*Math.sin(f*Math.PI)+fold*.36,79-(female?25:22)*f+f*d*2,1+4*f+d*(3+f)),
          j===20||Math.abs(i)===6?silk:tint(madder,.89+.16*fold)]);
      }
      scarf.push(row);
    }
    surface(m,scarf.reverse(),false);
    m.moving(7);
  }
  // The scarf folds across the chest and tucks behind the crossed lapel.
  form(m,at,[[64,.38,1.7,9,6],[65,.67,2.7,9.25,5.8],
    [68,.98,2.8,9.65,4.7],[72,1.11,2.46,9.39,3.1, .8],
    [76,1.87,2.9,8,1.2],[79,1.56,3.15,6.5,.2]],madder,16);
  form(m,at,[[76,1.88,2.7,6.8],[78.6,2.8,3.23,6.6],[80.4,1.4,2,5.9]],0x923726);
  const stone=female?0x8ccec1:0x993c2a;
  form(m,at,[[73.6,.2,.2,10],[75.3,1.06,1.79,10],[77.1,.13,.18,10]],silk);
  form(m,at,[[74.2,.18,.16,10.6],[75.3,.9,1.1,10.6],[76.4,.13,.15,10.6]],stone);
  if(female) {
    stroke(m,at,silk,[[10,74,-.65,.14],[11.05,71,-1,.15],[10.93,68.7,-1.3,.15]]);
    form(m,at,[[66.9,.12,.18,11,-1.3],[68,.78,.72,11,-1.3],[69,.14,.16,11,-1.3]],stone);
  }
  m.moving(0);
}

// Jacket, pleated skirt, sash and hair ornament. The same combinations
// and silhouettes are kept on the small meshes used across the river.
const dresses=[
  [0xc98060,0x394f54,0xe1b36c,0xf5ce82],
  [0x527875,0xa84b38,0xd9b985,0xe9b397],
  [0xb45440,0x64506a,0xecd2a2,0xffdfbd],
  [0xc34e38,0xaac1a4,0xa22e2a,0xe98367],
  [0x91b5c7,0xf1dfc9,0x56849c,0xda7056],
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
    if(v===4) stroke(m,at,hair,[[3.7,10,2*s,.82],[1,10.5,4*s,1.59],
      [-2,11,4.1*s,1.49],[-4.4,11.2,3.3*s,1.4],[x,y,0,1.6]],n);
    stroke(m,at,hair,[[4.6,10,1*s,.65],[2,9,4.7*s,1.25],[-1,7.6,5.31*s,1.4],[-6,6,3*s,2],[x,y,0,1.4]],n);
    if(detail) {
      stroke(m,at,0xc19550,[[.2,4.1,5.43*s,.12],[.4,2.2,5.68*s,.15]]);
      form(m,at,[[1.4,.05,.05,.4,5.67*s],[1.95,.39,.4,.4,5.67*s],[2.5,.12,.12,.4,5.67*s]],ivory,8);
      for(let j=0;j<6;j++) stroke(m,at,j%2?0x42312a:0x241e1d,
        [[3.8,10+j*.21,2.6*s,.1],[.1,10+j*.27,(5.5-j*.25)*s,.135],[-4,10+j*.28,4.1*s,.14],[x,y+1,2*s,.05]]);
    }
    if(detail && v===4) {
      for(let k=0;k<4;k++) {
        const u=x+3.4+.21*k, h=y+1.2-.75*k, z=s*(3.6+.97*k);
        stroke(m,at,0xd8ac61,[[x,y,2*s,.17],[u,h,z,.12],[u,h-k,z,.11]]);
        form(m,at,[[h-k-.51,.13,.14,u,z],[h-k,.52,.54,u,z],[h-k+.52,.13,.14,u,z]],0xffe7be,8);
      }
    }
    if(s<0 && v%2) continue;
    for(let j=0;j<(m.distant?1:5);j++){
      const a=j*tau/5,p=x+1.7+Math.cos(a)*1.33,h=y+.8+1.33*Math.sin(a),r=m.distant?1.91:1.09;
      form(m,at,[[h-r,.2,.2,p,5*s],[h-.55*r,.84*r,.65,p,5*s],[h,r,.87,p,5*s],
        [h+.64*r,.85*r,.68,p,5*s],[h+r,.22,.15,p,5*s]],accent,8);
    }
  }
}

// Each half has its own selvedge, lining and cut. Ease increases below
// the hip, and the rear train drops lower than the open front corners.
function beizi(m,at,color,edge,hem,detail) {
  m.finish=1;
  const n=detail?54:m.distant?9:22, levels=detail?44:m.distant?7:17;
  for(const side of [-1,1]) {
    m.moving(side*21);
    const rows=[];
    for(let i=0;i<=levels;i++) {
      const u=i/levels,y=hem+u*(80-hem), t=Math.max(0,(57-y)/50);
      const neck=Math.pow(u,15);
      const gap=.48+.39*t+.14*t*Math.sin(7*t+side)+neck*.34;
      const r=11.2+10*t-5.9*neck, w=14.6+9*t-8*neck;
      const row=[];
      for(let k=0;k<=n;k++) {
        const a=gap+(Math.PI-gap)*k/n;
        const fold=(.56*Math.cos(13*a+.9*Math.sin(5*u+a))+.26*Math.sin(21*a+3*u))*(.75+t);
        const vent=Math.max(0,43-y)*.78*bell((a-1.57)/.14);
        const drop=(1-u)**3*(3.2*Math.cos(a)+.83*Math.sin(6*a)+side*Math.sin(a));
        const p=at(Math.cos(a)*(r+fold)-1.4*t,y+vent+drop,side*Math.sin(a)*(w+fold));
        const band=k/n<.069;
        const c=k===0?0xf5dbad:band?edge:color;
        row.push([p,tint(c,(i===0?.78:1)*(.98+.16*fold-.12*Math.sin(a)**2)),a*13,y]);
      }
      rows.push(side===-1?row:row.reverse());
    }
    surface(m,rows,false);
    if(!m.distant) {
      for(const j of [0,Math.ceil(n*.069)]) sweep(m,rows.map(row=>[row[side===-1?j:n-j][0],.145]),0xf0d5a1,5);
    }
  }
  m.moving(0);
}

// Broad sleeves fall from a bent arm. Their upper edge follows the
// wrist while the underside hangs freely, with a turned-in cuff.
function hangingSleeves(m,at,color,edge,skin,detail,deep=false) {
  for(const s of [-1,1]) {
    const h=57+1.7*s, low=deep?30:35;
    m.moving(24*s);
    m.finish=1;
    const path=[
      [17,4,h+2,h-2,2.1,ivory],[17,5,h+3,h-4,3,ivory],
      [16,7,h+2,low+4,3,tint(edge,.45)],[16,7,h+5,low+1,5,edge],
      [16,7.4,h+5.1,low+.7,5.1,ivory],[16,7.8,h+5,low+.6,5.2,edge],
      [15.7,9,h+5,low,5.3,edge],[15.5,9.4,h+5,low,5.35,ivory],
      [15.2,10,h+5,low,5.5,color],[14.8,11,h+5,low+.5,5.9,color],
      [13.7,13,h+5,low+1,6.1,color],[11.5,14.5,h+5,low+1.6,6.6,color],
      [8,16,64,low+3,7.3,color],[4,16.5,66,low+6,7.4,color],
      [2,16,68,low+11,7.4,color],[1,15,71,low+19,7,color],
      [.4,14,74,61,6.6,color],[0,12.5,76.5,68,6.1,color],
      [0,10,77.7,72,5,color],[0,7,78,75,2.4,color]
    ];
    const rows=path.map(([x,z,top,bottom,r,c],i)=>ring(detail?44:16,(a,b,phi)=>{
      const theta=Math.min(1,Math.max(0,(i-7)/6))*1.36;
      const fold=.52*Math.sin(6*phi+i*.21)+.24*Math.cos(9*phi-i*.29);
      const fall=(1-a)*.5;
      const breadth=(r+fold)*b;
      return [at(x+Math.sin(theta)*breadth-3*fall+.64*fold,top+(bottom-top)*fall+.43*fold,
        z*s+Math.cos(theta)*breadth+s*fall*2.95),tint(c,.95+.18*fold-.13*fall)];
    }));
    surface(m,s===1?rows:rows.reverse());
    m.moving(7);
    m.finish=2;
    const wrist=at(17,h,4.8*s);
    hand(m,wrist,at(17.7,h,1.64*s),[0,1,0],skin,detail);
  }
  m.moving(0);
}

function ties(m,at,color,detail) {
  for(const s of [-1,1]) {
    m.moving(22*s);
    const rows=[],steps=detail?28:10;
    for(let j=0;j<=steps;j++) {
      const f=j/steps,a=f*7+s;
      const z=s*(1+4*f+1.4*Math.sin(4*f));
      const x=11.2+8.6*f+.6*Math.sin(a);
      rows.push([-1,-.83,0,.83,1].map(d=>[
        at(x+.42*d*Math.sin(a)+.21*(1-d*d),55-f*(34+4*s)+d*f,z-d*(1.02+.35*Math.cos(a))),
        Math.abs(d)===1?0xf3dba6:tint(color,1+.16*Math.cos(1.5*a+d))]));
    }
    surface(m,rows.reverse(),false);
  }
  m.moving(0);
  form(m,at,[[53,.3,.5,11],[54,1.4,2.1,11],[56,1.7,2.3,11],[57,.3,.6,11]],0xd4a45e,12);
}

function woman(m,v) {
  const [coat,skirt,sash]=dresses[v],skin=complexions[v];
  const detail=!m.medium&&!m.distant, n=detail?96:m.distant?14:40;
  const at=(x,y,z)=>[x+.034*Math.max(0,y-55),y,z];
  const fine=v===1||v===3||v===4;
  const hem=v===0||v===5?13:5.6;
  if(m.distant) {
    for(const s of [-1,1]) {
      m.moving(s);
      stroke(m,at,0xb09877,[[1.6*s,3,5.46*s,2.8],[1,25,5.46*s,4]],6);
      stroke(m,at,ink,[[-3,3,5.46*s,2.4],[8,3,5.46*s,2.35]],6);
    }
    m.moving(0);
  } else legs(m,at,skirt,false,false,false,true);
  m.finish=1;
  if(fine) {
    form(m,at,[[52,9,11],[60,8.8,11],[69,9.3,12.5],[73,8.6,13],[77,6,11],[80,4.8,6]],0xeee0c4,n);
    for(const side of [-1,1]) {
      stroke(m,at,0xc79061,[[4.7,80,3*side,.58],[7.5,76,2*side,.66],[9.5,71,0,.52]]);
      stroke(m,at,0xffedca,[[4.7,80,4*side,.94],[7.5,76,3*side,.97],[9.3,71,side,.85]]);
    }
    form(m,at,[[56,9.2,12],[61,9.6,12],[68,9.95,13],[70,9.7,13]],v===4?0xe4a294:skirt,n);
    form(m,at,[[69,9.95,13.1],[70,9.78,13.1]],0xf3ce96,n);
  } else tunic(m,(x,y,z)=>at(x*.94,y,z*.91),coat,42,v,detail);
  m.moving(20);
  const steps=detail?30:m.distant?6:14;
  surface(m,Array.from({length:steps+1},(_,j)=>ring(n,(c,s,a)=>{
    const f=1-j/steps,y=58-(58-hem)*f;
    const pleat=(detail?22:13)*a+.78*Math.sin(4*f+a)+.4*Math.cos(6*a);
    const fold=(.7*Math.cos(pleat)+.23*Math.sin(2*pleat)+.39*Math.cos(7*a-f*2))*(.48+.67*f);
    const flare=6*f+3.1*f**3;
    return [at((9.3+flare+fold)*c,y+f**3*(2*c+.67*Math.cos(5*a+v)),(11.6+.89*flare+fold)*s),
      tint(skirt,(j===0?.76:1)*(.96+.19*fold-.12*s*s)),a*15,y];
  })));
  m.moving(0);
  form(m,at,[[51.8,10.7,13.5],[53,11.1,13.6],[56,10.74,13.1],[58.8,10.29,12.7]],sash,n);
  ties(m,at,sash,detail);
  if([0,1,3,4,5].includes(v)) beizi(m,at,coat,v===4?0x50778a:tint(skirt,.77),fine?14+v:29,detail);
  m.finish=2;
  form(m,at,[[77,4.4],[81,3.5],[86,3.7,3.6,1.4]],skin,9);
  m.moving(6);
  const face=(x,y,z)=>at(1.8+.95*x,82.3+y,.97*z);
  head(m,face,v,'coiled',detail);
  if(fine && !m.distant) return hangingSleeves(m,at,coat,v===4?0x50778a:sash,skin,detail);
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

// Gold-edged panels fall behind the thighs. Leave the front open so
// the legs can stride and the mounted pose clears the saddle.
function travelPanels(m,at,female) {
  const cloth=female?0x276965:0x253f58;
  m.finish=1;
  for(const side of [-1,1]) {
    m.moving(21*side);
    const rows=[];
    for(let j=0;j<=14;j++) {
      const f=1-j/14,row=[];
      for(let i=0;i<=22;i++) {
        const u=i/22,a=1.14+u*(Math.PI-1.14);
        const fold=.63*Math.cos(a*11+f*2.5+side*.6)*f;
        const length=(female?28:23)+4*Math.sin(Math.PI*u)-6*(1-u)**4;
        row.push([at((9.3+6.7*f+fold)*Math.cos(a)-1.9*f,53-length*f,
          side*(12.2+6*f+fold)*Math.sin(a)),i===0||j===1?0xe9bf76:
          tint(cloth,.96+.21*fold-.23*(i===1||j===0))]);
      }
      rows.push(side===1?row.reverse():row);
    }
    surface(m,rows,false);
  }
  m.moving(0);
}

// A high knot bound in indigo, held with a pin over a narrow headband.
function travellerKnot(m,at) {
  m.finish=3;
  form(m,at,[[11,2.7,3,-2],[13,4.1,3.5,-2],[15.5,3.75,3.4,-2.3],
    [17.4,3.01,2.8,-2.2],[18,.26,.23,-2.3]],hair,20);
  m.finish=1;
  form(m,at,[[12.7,4.12,3.72,-2],[13.1,4.3,3.88,-2],[14.6,4.13,3.69,-2.2]],0x20364b,18);
  form(m,at,[[13.9,4.35,3.96,-2.1],[14.26,4.28,3.91,-2.1]],0xd2a75c,18);
  stroke(m,at,0xcd9e54,[[-2,14,-6.3,.18],[-2,14.9,6.4,.36],[-2,14.98,7,.53]],7);
  surface(m,[[0,0x392920],[.22,0xc38345],[.43,0x6e2920],[1.35,0x9d3223],[1.61,0x402721]].map(([v,c])=>
    ring(36,(a,b)=>[at(-.54+6.85*a,8.2+v+1.09*a,5.9*b),c])));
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
  // Both playable silhouettes share joint locations and equipment grips.
  const female=hero && variant===4;
  const pushing=role==='carter'||role==='driver';
  const lean=pushing ? .33:carrying ? .19:variant%2 ? .042:.08;
  const at=(u,v,w)=>{
    const rise=Math.max(0,v-53);
    const posture=hero && carrying ? Math.min(21,rise)*lean : lean*rise;
    const shoulder=hero?(female?-.04:.095)*bell((v-72)/8)*Math.max(0,Math.min(1,(20-Math.abs(w))/6)):0;
    // On a vehicle the feet, seat and handgrips are in its local frame.
    // Raise the torso above the grips without stretching the equipment.
    const lift=hero && (seated||pushing)?Math.min(1,Math.max(0,(v-58)/22))*6:0;
    return [x+u+posture,y+v+lift,z+w*(1+shoulder)];
  };
  const skin=complexions[variant%7], robe=hero?(female?0x508f84:0x284e70):carrying?0x746951:cloth[variant%7];
  const detail=!m.distant && !m.medium;
  const scholar=variant===18;
  const merchant=!role && variant===6;
  const worker=role==='labourer'||(!role && variant===1);
  if(m.distant && !carrying && !hero) return distantPerson(m,variant,role,at,skin,scholar?0x79948e:robe);
  legs(m,at,robe,seated,riding,carrying,scholar||merchant);
  tunic(m,at,scholar?0xece3ce:robe,scholar?6:seated?39:carrying?37:worker?39:merchant?10:variant%3===0?18:31,carrying?7:merchant?8:variant,detail);
  m.finish=2;
  form(m,at,[[77,4.53,4.57,0,0,.56],[81,3.71,3.68,0,0,.8],[85,3.83,3.84,1.15,0,.68],[88,4.18,3.85,1.75]],skin);
  const style=hero?(female?'coiled':'bun'):merchant?'cap':carrying||role==='labourer'?'wrap':variant%4===1?'straw':variant%3===2?'cap':'bun';
  m.moving(6);
  const face=(u,v,w)=>at(1.9+u,82.6+v*(hero?.96:1),w*(female?.96:1));
  head(m,face,variant,style,detail,hero);
  if(merchant) {
    // Soft black folded headcloth with short, trailing tabs.
    form(m,at,[[94,6.63,5.84,-.5],[98,6.26,5.49,-1.6],[100,4.3,4.88,-2.4],[100.5,.2,.1,-2]],0x292628,18);
    for(const s of [-1,1]) stroke(m,at,ink,[[-6,94,s*3,.94],[-9,92,s*5,1.18],[-10,85,s*6,.74]],7);
  }
  if(scholar) {
    stroke(m,at,0xc79859,[[-1,96,-6,.17],[-.5,97,6,.38]],7);
    beizi(m,at,0x79948e,0x344954,10,detail);
    return hangingSleeves(m,at,0x79948e,0x344954,skin,detail,true);
  }
  if(hero) {
    if(carrying || role==='traveller') travelPanels(m,at,female);
    travelClothes(m,at,carrying,female);
  }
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
    const folded=!hero && (variant===4||variant===6);
    const grip=carrying?at(-3+5.15*s,78.06,22.4*s):seated?at(21,52,9*s):folded?at(14,58+s*1.9,s*2):at(8,41,14*s);
    m.moving(role==='oarsman'?14*s:carrying?7:seated||folded?0:s*2);
    const sleeve=hero?(female?0xeee1c9:0xbe904f):carrying?0x85836e:variant===2?0xbb956e:variant===4?0xbeb498:robe;
    arm(m,shoulder,elbow,grip,carrying?[.23,0,1]:[0,0,1],sleeve,skin,detail,carrying?7:variant);
    m.moving(0);
    if(carrying) load(m,at,s,hero,role==='courier');
  }
}

// At street distance, preserve the same silhouette, headwear and colour
// breaks without spending triangles on individual facial features.
function distantPerson(m,variant,role,at,skin,robe) {
  const seated=role==='seated'||role==='rider', broad=role==='rider';
  const hem=variant===18?9:seated||role==='labourer'||variant===1?39:variant===6?10:variant%3===0?18:31;
  const shape=(rows,color)=>form(m,at,rows,color,7);
  m.moving(20);
  shape([[hem,11,14.7,0,0,.68],[hem+3,10.7,14.3],[54,7.7,10.4,0,0,.81],
    [70,8.94,13],[76,7,13],[80,4.77,6]],robe);
  m.moving(0);
  shape([[50,9.2,11.8],[56.5,9,11.5]],umber);
  stroke(m,at,ivory,[[4,80,4,1.3],[10,68,-1,1.06],[8,57,-6,.7]],4);
  shape([[77,4.53],[81,3.71],[85,3.83,3.84,1.15]],skin);
  const style=variant===6?'cap':role==='labourer'?'wrap':variant%4===1?'straw':variant%3===2?'cap':'bun';
  m.moving(6);
  head(m,(u,v,w)=>at(1.9+u,82.6+v,w),variant,style,false);
  m.moving(0);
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
