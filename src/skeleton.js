import {footfall} from './porter.js';

// Bind-space transforms for a 100-unit pedestrian facing +X. A child is
// rotated about its rest joint, then inherits the parent's transform.
// Palette: pelvis, spine, head, then thigh/shin/shoe/arm/forearm/load per side.
const count=15;
const {cos,sin,atan2,hypot,acos,max,min}=Math;
function bone(out,id,parent,x,y,z,pitch=0,yaw=0,dx=0,dy=0,dz=0) {
  const c=cos(pitch),s=sin(pitch),a=cos(yaw),b=sin(yaw);
  const local=[c*a,s,c*b,0,-s*a,c,-s*b,0,-b,0,a,0,
    x+dx-(c*x-s*y)*a+b*z,y+dy-s*x-c*y,z+dz-(c*x-s*y)*b-a*z,1];
  if(parent<0) {out.set(local,16*id); return;}
  for(let j=0;j<16;j+=4) for(let k=0;k<4;k++){
    const p=parent*16+k;
    out[id*16+j+k]=out[p]*local[j]+out[p+4]*local[j+1]+out[p+8]*local[j+2]+out[p+12]*local[j+3];
  }
}

// Tilt an existing transform around the fore-aft axis through a posed joint.
function roll(out,id,y,z,angle) {
  const c=cos(angle),s=sin(angle),base=16*id;
  for(let j=base;j<base+16;j+=4) {
    const v=out[j+1],w=out[j+2];
    out[j+1]=c*v-s*w;
    out[j+2]=s*v+c*w;
  }
  out[base+13]+=y*(1-c)+z*s;
  out[base+14]+=z*(1-c)-y*s;
}

export function stridePose(stride,passing,porter,swings,time,look=0,attention=0,gesture=0,motion=null) {
  const {air=0,bow=0,dip=0,run=0}=motion || {};
  const phase=motion ? atan2(stride,passing)/Math.PI : 0;
  const weight=min(1,hypot(stride,passing))*(1-air);
  stride*=1-air;
  passing*=1-air;
  const out=new Float32Array(count*16);
  const spread=porter?3.8:1.6;
  // A loaded runner absorbs weight at mid-stance, then extends into
  // push-off. In a walk the pelvis instead rises over the standing leg.
  const walkDrop=2.8-1.28*cos(2*Math.PI*phase);
  const runDrop=4.35+1.88*cos(2*Math.PI*(phase+.09));
  let drop=motion ? weight*(walkDrop+(runDrop-walkDrop)*run) : 2.55*stride*stride;
  const legs=[];
  for(const side of [-1,1]) {
    const x=side*spread,knee=x*.5+2;
    const lift=max(0,passing*side);
    const l1=hypot(knee,20),l2=hypot(x-knee,25);
    const foot=motion && footfall(phase,side,run,motion.step);
    const dx=foot ? x*(1-weight)+weight*foot.x+side*10*air : x+side*stride*(porter?14:11);
    const up=foot ? weight*foot.y+(13+side*4)*air : 6.8*lift;
    const pitch=foot ? weight*foot.pitch-.42*air : -.18*lift;
    // Both legs share the pelvis. Leave a little bend at full extension
    // to prevent a knee from snapping straight on the next frame.
    const length=l1+l2-(motion ? .45*weight : 0);
    const limit=45-Math.sqrt(length*length-dx*dx)-up;
    // Round the transition into the reach limit during a long stride.
    const margin=motion ? .5*weight : 0;
    const overlap=max(0,margin-Math.abs(limit-drop));
    drop=max(drop,limit)+(overlap ? overlap*overlap/(4*margin) : 0);
    legs.push({side,x,knee,l1,l2,lift,dx,up,pitch});
  }
  drop+=8*dip+3*bow;
  const lean=.074*run+.12*air+.19*dip+.56*bow;
  const twist=motion ? .041*stride+(motion.yoke||0) : -.068*stride;
  // Shift toward the supporting leg. The opposite shoulder leads, with
  // a small rotation so the pole stays steady and both hands stay on it.
  const sway=motion ? -.86*passing : .93*passing;
  bone(out,0,-1,0,0,0,0,0,0,-drop,sway);
  // A carter braces against a rigid crossbar. Anchor the upper body to
  // that bar while the hips descend and shift between planted feet.
  if(motion?.pushing) bone(out,1,-1,0,0,0);
  else bone(out,1,0,0,51,0,-lean+.012*sin(time*1.92),twist+.27*attention);
  bone(out,2,1,porter?7:3,82,0,look+.57*lean-.42*bow+.027*sin(time*1.31)+.019*passing,
    .73*attention-.8*twist+.103*sin(time*.79)*cos(time*.34)*(motion ? 1-.83*weight : 1));
  for(const {side,x,knee,l1,l2,lift,dx,up,pitch} of legs) {
    const i=side<0?3:9;
    const vertical=45-drop-up;
    // Incline the leg from the hip to absorb pelvic sway. The ankle stays
    // on its own track instead of moving sideways under a planted shoe.
    const offset=side*.46;
    const dy=motion ? Math.sqrt(vertical*vertical+sway*(sway-2*offset)) : vertical;
    const d=min(l1+l2,hypot(dx,dy));
    const bend=acos(min(1,max(-1,(d*d-l1*l1-l2*l2)/(2*l1*l2))));
    const thigh=atan2(dx,dy)+atan2(l2*sin(bend),l1+l2*cos(bend));
    const rest=atan2(knee,20), lower=atan2(x-knee,25);
    bone(out,i,0,0,49,side*5,thigh-rest);
    bone(out,i+1,i,knee,29,side*5.46,rest-lower-bend);
    bone(out,i+2,i+1,x,4,side*5.46,lower-thigh+bend+pitch);
    if(motion) {
      const angle=atan2(offset,dy)-atan2(offset-sway,vertical);
      roll(out,i,49-drop,side*5+sway,angle);
      roll(out,i+1,49-drop,side*5+sway,angle);
      // The foot orientation remains level. Only its origin moves with the shin.
      out[(i+2)*16+13]+=dy-vertical;
      out[(i+2)*16+14]-=sway;
    }
    const reachOut=side===1 && !porter ? gesture : 0;
    bone(out,i+3,1,0,73.4,side*10.77,-.33*side*stride+.48*reachOut);
    bone(out,i+4,i+3,2,56,side*14,.16*lift+.07*stride*stride+1.02*reachOut);
    bone(out,i+5,1,1+side*12,74,side*52,swings[side>0?0:1]+lean);
  }
  if(motion && !motion.pushing) {
    // Keep the arms, yoke and suspension points together. A small tilt
    // balances the load as weight transfers from one leg to the other.
    const tilt=.014*passing;
    for(const id of [1,2,6,7,8,12,13,14]) roll(out,id,51-drop,sway,tilt);
  }
  return out;
}

// Two damped responses per actor. Cloth follows the change of support
// and the turn of the hips, then settles after the feet have stopped.
const drapes=new WeakMap();
export function clothMotion(id,dt,stride,passing,angle,run=0) {
  let d=drapes.get(id);
  if(!d) {
    d={angle,lag:0,velocity:0,drag:0,speed:0,values:new Float32Array(4)};
    drapes.set(id,d);
  }
  const effort=min(1,hypot(stride,passing))*(1+.44*run);
  const turn=atan2(sin(angle-d.angle),cos(angle-d.angle));
  d.angle=angle;
  d.velocity+=max(-8,min(8,turn*15))*effort;
  const n=max(1,Math.ceil(dt*96)),h=dt/n;
  for(let i=0;i<n;i++) {
    d.velocity+=((stride-d.lag)*103-12.8*d.velocity)*h;
    d.lag+=h*d.velocity;
    d.speed+=((effort-d.drag)*54-10.2*d.speed)*h;
    d.drag+=h*d.speed;
  }
  d.values.set([stride,passing,d.lag,d.drag]);
  return d.values;
}

// Separate skirt (20), open coat (21), ties (22), hanging sleeves
// (23/24), back streamers (25), scarf (26), short jackets (27)
// and yoke sleeves (28). Tags are shared by GLB and JS meshes.
// Sample the posed shins at the height of a row, rather than rotating
// the entire row with a thigh. The lower edge trails the lifted knee.
export const fabricMotion=`
uniform vec4 uCloth;
void drape(inout vec3 p,inout vec3 normal,vec3 rest,float joint,float side) {
  if(joint<20.) return;
  float stepX=uCloth.x, rise=uCloth.y, lag=uCloth.z, travel=uCloth.w;
  if(joint==26.) {
    float tail=1.-smoothstep(58.,78.,rest.y);
    p+=tail*vec3(-3.*travel-1.6*rise,1.6*travel,4.*lag-1.5*rise);
    return;
  }
  if(joint==28.) {
    float elbow=1.-smoothstep(56.,71.,rest.y);
    p+=elbow*vec3(-.94*travel,.56*side*lag,side*.68*travel);
    return;
  }
  if(joint==23. || joint==24.) {
    float w=1.-smoothstep(34.,65.,rest.y);
    p.x-=w*(1.9*travel+side*2.6*(lag-stepX));
    p.z+=side*w*(1.15*travel+.76*rise);
    p.y+=w*abs(lag)*1.1;
    return;
  }
  bool tie=joint==22. || joint==25.;
  float w=1.-smoothstep(tie?18.:6.,tie?56.:53.,rest.y);
  if(joint==27.) {
    float hem=1.-smoothstep(28.,51.,rest.y);
    float flank=clamp(rest.z/12.,-1.,1.);
    p.x+=hem*(flank*stepX*4.6-3.4*travel+lag);
    p.y+=hem*(1.7*abs(rise)+.65*lag*flank);
    p.z+=hem*(2.5*lag-1.6*rise+flank*travel);
    normal.y+=hem*normal.x*.27*flank*stepX;
    return;
  }
  if(w<=0.) return;
  float lateral=clamp(rest.z/14.,-1.,1.);
  float front=clamp(rest.x/12.,-1.,1.);
  float phase=rest.y*.088+rest.z*.115;
  float wave=lag*cos(phase)+rise*sin(phase);
  float sweep=travel*(joint==21.?5.5:2.8);
  if(joint==25.) {
    p.x-=w*(8.*travel+2.5*wave);
    p.z+=w*(6.*lag+side*2.*rise);
    p.y+=w*(2.*travel+abs(wave));
    return;
  }
  vec4 samplePoint=vec4(1.,rest.y,0.,1.);
  float shin=1.-smoothstep(23.,34.,rest.y);
  float l=(blendBone(3,4,shin)*samplePoint).x-1.;
  float r=(blendBone(9,10,shin)*samplePoint).x-1.;
  float thigh=mix(l,r,smoothstep(-9.,9.,rest.z));
  float push=mix(min(l,r),max(l,r),smoothstep(-6.,6.,rest.x));
  float billow=(1.-abs(front))*(.8*travel+1.7*wave);
  float follow=mix(thigh,push,.41+.24*abs(front));
  p.x+=w*(follow*.76-sweep*(.58-.42*front)+1.9*lateral*lag);
  p.z+=w*(2.8*lag-1.7*rise+lateral*billow);
  p.y+=w*(.94*abs(thigh)*.19+1.6*abs(wave)+travel*(1.-front));
  if(joint==21.) {
    float openEdge=side*w*smoothstep(0.,10.,abs(rest.z));
    p.z+=openEdge*(1.8*travel+1.5*wave);
    p.x+=openEdge*1.35*rise;
  }
  if(tie) {
    p.x+=w*(1.2*travel+wave*1.4);
    p.z+=w*(5.*lag+2.4*side*rise);
    p.y+=w*abs(lag)*2.;
  }
  p.y=max(1.25,p.y);
  normal.y+=w*(normal.x*(follow*.027-.08*travel)+normal.z*.16*wave);
  normal.z+=w*normal.x*.14*wave;
}
`;

// Repeat a five-petal motif on the unposed silk. Attenuate details
// smaller than a pixel to keep small moving figures from sparkling.
export const silkPrint=`
flat in float silkPart;
vec3 brocade(vec3 color,vec3 q) {
  if(silkPart!=21. && silkPart!=24.)return color;
  float u=silkPart==21.?atan(abs(q.z),q.x)*15.:q.x+.57*abs(q.z);
  vec2 st=vec2(u,q.y+.85*sin(u*.31))/7.2;
  float scale=length(fwidth(st));
  st.x+=.5*mod(floor(st.y),2.);
  vec2 p=fract(st)-.5;
  float r=length(p), a=atan(p.y,p.x);
  float petals=.165+.064*cos(5.*a+st.y*.26);
  float ink=1.-smoothstep(.0,.026+scale*.46,abs(r-petals));
  ink+=.62*(1.-smoothstep(.02,.085+scale*.4,r));
  ink+=.58*(1.-smoothstep(.01,.055+scale*.36,length(abs(p)-vec2(.31,.3))));
  return mix(color,vec3(1.,.87,.62),ink*.4*(1.-smoothstep(.074,.28,scale)));
}
`;

// The street and the tea close-up share the same iris scale and glint.
export const eyeShading=`
vec3 shadeEye(vec3 col, vec2 st) {
  float d=length(st), aa=clamp(fwidth(d)*.5,.012,.17);
  float iris=1.-smoothstep(.433-aa,.433+aa,d);
  vec3 brown=mix(vec3(.069,.042,.036),vec3(.286,.156,.069),
    smoothstep(.15,.26,d)*(1.-smoothstep(.27,.395,d)));
  col=mix(col*.77,brown,iris);
  float catchlight=1.-smoothstep(.055,.098+aa,length(st-vec2(-.106,.099)));
  col+=vec3(.61,.57,.53)*catchlight;
  return col;
}
`;

export const skinning = `
uniform int uRig;
uniform mat4 uBones[${count}];
uniform float uBlink;
uniform vec2 uExpression;
mat4 blendBone(int a, int b, float w) { return (1.-w)*uBones[a]+w*uBones[b]; }
mat4 skin(float joint, float side, float y) {
  if(joint==23.) joint=2.;
  if(joint==24. || joint==26. || joint==28.)return uBones[1];
  if(joint>=20. && y<46.) return uBones[0];
  int i=side<0. ? 3 : 9;
  if (joint==1.) {
    if(y<15.) return blendBone(i+2,i+1,smoothstep(4.,10.,y));
    if(y>40.) return blendBone(i,0,smoothstep(41.,50.,y));
    return blendBone(i+1,i,smoothstep(23.,34.,y));
  }
  if (joint==2.) return y>67. ? blendBone(i+3,1,smoothstep(68.,77.,y))
                              : blendBone(i+4,i+3,smoothstep(50.,62.,y));
  if (joint==3.) return uBones[i+5];
  if (joint==6.) return uBones[2];
  if (joint==7.) return uBones[1];
  if (y>79.) return blendBone(1,2,smoothstep(79.,85.,y));
  if (y<46.) return blendBone(0,aPos.z<0.?3:9,.58*(1.-smoothstep(22.,46.,y))*smoothstep(0.,6.,abs(aPos.z)));
  return blendBone(0,1,smoothstep(46.,61.,y));
}
`;

// The colour and shadow passes consume the same palette.
export function poseUniforms(gl,program) {
  const enabled=gl.getUniformLocation(program,'uRig');
  const bones=gl.getUniformLocation(program,'uBones[0]');
  const cloth=gl.getUniformLocation(program,'uCloth'),still=new Float32Array(4);
  const expression=gl.getUniformLocation(program,'uExpression');
  const blink=gl.getUniformLocation(program,'uBlink');
  return actor=>{
    gl.uniform1i(enabled,actor?.bones ? 1 : 0);
    if (actor?.bones) {gl.uniformMatrix4fv(bones,false,actor.bones);gl.uniform4fv(cloth,actor.cloth||still);}
    gl.uniform1f(blink,actor?.blink || 0);
    gl.uniform2f(expression,actor?.expression || 0,actor?.brow || 0);
  };
}
