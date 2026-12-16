// Close camera for the tea stall. Units, attributes and poses follow street.js.
// The game pauses while this small stage uses its own depth and shadow targets.
import {loadStudy} from './studies.js';
import {playerScale} from './porter.js';
import {sculpture} from './street.js';
import {skinning,fabricMotion,stridePose,clothMotion,silkPrint,eyeShading,poseUniforms} from './skeleton.js';
import {arm,person} from './figures.js';

const tau=2*Math.PI,{sin,cos}=Math;
const sat=x=>Math.max(0,Math.min(1,x));
const smooth=(a,b,t)=>{const s=sat((t-a)/(b-a));return s*s*(3-2*s)};
const mix=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k);
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const move=([x,y,z]=[0,0,0],yaw=0,tilt=0,k=1)=>{
  const u=cos(yaw)*k,v=sin(yaw)*k,s=sin(tilt),c=cos(tilt);
  return [u,0,v,0,-s*v,c*k,s*u,0,-v*c,-s*k,u*c,0,x,y,z,1];
};
const pt=(m,[x,y,z])=>[0,1,2].map(i=>m[i]*x+m[i+4]*y+m[i+8]*z+m[12+i]);
function camera(target,yaw,pitch,d,aspect,ortho=false) {
  const c=cos(yaw),s=sin(yaw),h=sin(pitch),v=cos(pitch);
  const back=[v*c,h,v*s],eye=add(target,back.map(x=>x*d));
  const right=[-s,0,c],up=[-h*c,v,-h*s];
  const dot=a=>a.reduce((q,x,i)=>q-x*eye[i],0);
  const scale=ortho?1/119:2.78;
  const row=(x,y,z)=>[x*scale/aspect,y*scale,ortho?-z/250:-1.004*z,-z*Number(!ortho)];
  const vp=[...row(right[0],up[0],back[0]),...row(0,v,h),...row(right[2],up[2],back[2]),
    dot(right)*scale/aspect,dot(up)*scale,ortho?-(dot(back)+d)/250:-1.004*dot(back)-2.004,ortho?1:-dot(back)];
  return {vp,eye,back};
}

const vs=`#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec2 pigment;
layout(location=2) in vec3 normal;
layout(location=3) in vec4 fiber;
uniform mat4 vp,model;
uniform float time,look,blink,talk;
uniform highp int kind;
out vec3 P,N,C,Q;
out float mat;
out vec2 eyeCoord;
flat out float silkPart;
#define aPos position
${skinning}
${fabricMotion}
void main(){
  vec3 p=position,n=normal;
  uint c=uint(abs(pigment.x));
  C=vec3(c>>16u,(c>>8u)&255u,c&255u)/255.;
  eyeCoord=fiber.xy;
  mat=fiber.z;silkPart=abs(pigment.y);
  Q=p;
  if(uRig==1 && (kind==1 || kind==2)) {
    float joint=abs(pigment.y),side=sign(pigment.y);
    mat4 b=skin(joint,side,p.y);
    p.y+=fiber.w*uBlink;
    p=(b*vec4(p,1.)).xyz;
    n=mat3(b)*n;
    drape(p,n,position,joint,side);
  } else if(kind==1 || kind==2) {
    if(pigment.y==6.){
      p.y+=fiber.w*blink;
      if(kind==1 && p.x>5.2) p.y-=talk*(1.-smoothstep(84.45,84.65,p.y))*max(0.,1.-abs(p.z)*.5)*.52;
      float a=kind==1?-.35*look-.015*sin(time*3.):.095*sin(time*.92)-.12;
      mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));
      p.xy=r*(p.xy-vec2(0.,81.))+vec2(0.,81.);
      n.xy=r*n.xy;
    }
    p.y+=smoothstep(57.,77.,p.y)*.27*sin(time*2.2+model[3].z);
  }
  if(kind==8) p.z+=sin(time*1.3+p.y*.08+p.x)*.71;
  P=(model*vec4(p,1.)).xyz;
  N=mat3(model)*n;
  gl_Position=vp*vec4(P,1.);
}`;
const fs=`#version 300 es
precision highp float;
precision highp sampler2DShadow;
in vec3 P,N,C,Q;
in float mat;
in vec2 eyeCoord;
${eyeShading}
${silkPrint}
uniform vec3 eye,sun;
uniform mat4 light;
uniform sampler2DShadow depth;
uniform float time,froth,stir,focus;
uniform highp int kind;
out vec4 outColor;
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float grain(vec2 p){vec2 a=floor(p),d=fract(p);d=d*d*(3.-2.*d);return mix(mix(hash(a),hash(a+vec2(1,0)),d.x),mix(hash(a+vec2(0,1)),hash(a+1.),d.x),d.y);}
void main(){
  vec3 n=normalize(N),l=sun,v=normalize(eye-P);
  if(dot(v,n)<0.) n=-n;
  float nd=max(0.,dot(n,l));
  vec3 uv=(light*vec4(P+n*.068,1.)).xyz*.5+.5;
  float lit=0.;
  for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++)
    lit+=texture(depth,uv+vec3(vec2(a,b)/1536.,-.00029));
  lit/=9.;
  if(any(lessThan(uv,vec3(0)))||any(greaterThan(uv,vec3(1))))lit=1.;
  float glint=max(0.,dot(normalize(l+v),n)),rim=pow(1.-max(0.,dot(n,v)),3.);
  vec3 base=C;
  float spec=.026;
  if(kind==3){
    vec2 q=abs(n.x)>.68?Q.yz:Q.xz;
    q.x+=grain(q*.16)*.95;
    base*=.80+.26*grain(q*vec2(3.8,.11))+.08*sin(q.x*18.)+.05*hash(floor(q*14.));
    spec=.072;
  } else if(kind==4){
    spec=.46;
    base+=vec3(.3,.29,.24)*rim+.026*grain(Q.xy*6.);
    base+=.21*smoothstep(.9,.998,abs(dot(reflect(-v,n),normalize(vec3(.6,.27,-.52)))));
  } else if(kind==5){
    vec2 q=Q.xz;
    float r=length(q),a=atan(q.y,q.x)+time*stir*1.7+r*1.5;
    float cloud=grain(vec2(cos(a),sin(a))*r*1.3);
    vec2 cells=q*7.+cloud*.24;
    float bubbles=smoothstep(.21,.49,length(fract(cells)-.5))*hash(floor(cells));
    float foam=smoothstep(.04,.96,froth*1.07+cloud*.31-.13);
    base=mix(vec3(.31,.34,.098),vec3(.944,.925,.778)-bubbles*.37,foam);
    base*=.84+.17*cloud+.06*hash(floor(q*36.));
    spec=.12;
  } else if(kind==6) {
    base*=.78+.25*step(.47,fract(Q.z*2.7))+.12*step(.45,fract(Q.x*4.));
  } else if(kind==1||kind==2) {
    if(mat==1.||mat==21.) {
      base=brocade(base,Q)*(.985+.012*sin(37.*Q.y)+.012*sin(25.*(Q.z+Q.x)));
      spec=.055;
    }
    if(mat==22.||mat==2.){base+=vec3(.041,.016,.008);spec=.073;}
    if(mat==24.)spec=.42;
    if(mat==4.){base=shadeEye(base,eyeCoord);spec=.11;}
  }
  vec3 color=base*(vec3(.54,.5,.46)+.18*(.5+n.y*.5)+vec3(.68,.57,.41)*lit*nd);
  color+=vec3(1.,.84,.56)*(lit*spec*pow(glint,kind==4?78.:32.)+.089*rim);
  if(kind==7)color=base*(1.1+.16*sin(Q.y*4.));
  if(kind==9)color=mix(base,vec3(.99,.95,.79),.32+.48*rim);
  color=mix(color,vec3(.95,.863,.667),smoothstep(120.,355.,-P.x)*.54);
  float coc=abs(length(eye-P)-focus)/max(focus,32.);
  outColor=vec4(color,smoothstep(.17,.78,coc));
}`;
const screen=`#version 300 es
out vec2 uv;
void main(){
  uv=vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  gl_Position=vec4(2.*uv-1.,0,1);
}`;
const grade=`#version 300 es
precision highp float;
in vec2 uv;
out vec4 frag;
uniform sampler2D image;
uniform vec2 steam,span;
uniform float time;
void main(){
  vec4 f=texture(image,uv);
  vec3 c=f.rgb;
  float w=1.;
  if(f.a>.03)for(int i=0;i<16;i++){
    float a=float(i)*2.39996;
    vec4 q=texture(image,uv+vec2(cos(a),sin(a))*sqrt(float(i))*(1.3*f.a)/vec2(textureSize(image,0)));
    c+=q.rgb*q.a;w+=q.a;
  }
  c/=w;
  if(span.y>0.){
    vec2 p=(uv-steam)/span;
    if(p.y>0.&&p.y<1.) for(int i=0;i<4;i++){
      float k=float(i);
      float x=p.x+.13*sin(p.y*7.+k-time*1.6)+.054*sin(p.y*12.-time*2.)+.18*(k-1.5);
      c+=vec3(1.,.93,.8)*.14*exp(-x*x/(.003+p.y*.018))*sin(p.y*3.14)*(1.-p.y);
    }
  }
  c=c*(1.12-.33*dot(uv-.5,uv-.5))-.023;
  c+=.018*(fract(dot(gl_FragCoord.xy,vec2(.754878,.56984)))-.5);
  frag=vec4(c,1.);
}`;

function renderer(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:false,antialias:false});
  if(!gl) throw Error('WebGL 2 is unavailable');
  function program(vertex,fragment) {
    const p=gl.createProgram();
    for(const [type,src] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p,s);gl.deleteShader(s);
    }
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    const uniform={};
    for(let i=0;i<gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i++){
      const name=gl.getActiveUniform(p,i).name;
      uniform[name]=gl.getUniformLocation(p,name);
    }
    return {p,pose:poseUniforms(gl,p),...uniform};
  }
  const main=program(vs,fs),shadow=program(vs,'#version 300 es\nvoid main(){}'),finish=program(screen,grade);
  const tex=gl.TEXTURE_2D;
  function buffer(shadow) {
    const fb=gl.createFramebuffer(),t=gl.createTexture();
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.bindTexture(tex,t);
    for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(tex,k,gl.LINEAR);
    for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(tex,k,gl.CLAMP_TO_EDGE);
    if(shadow) {
      gl.texStorage2D(tex,1,gl.DEPTH_COMPONENT24,1536,1536);
      gl.texParameteri(tex,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,tex,t,0);
      gl.drawBuffers([gl.NONE]);gl.readBuffer(gl.NONE);
    } else {
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,tex,t,0);
    }
    return {fb,t};
  }
  const sun=buffer(true),scene=buffer(false),z=gl.createRenderbuffer();
  gl.bindRenderbuffer(gl.RENDERBUFFER,z);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,z);
  let width=0,height=0;
  function upload(m,part) {
    const vao=gl.createVertexArray();gl.bindVertexArray(vao);
    function bind(values) {
      const buf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buf);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);
      return buf;
    }
    const vb=bind(m.vertices);
    for(const [i,n,d] of [[0,3,0],[1,2,12],[2,3,20]]) {
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,n,gl.FLOAT,false,32,d);
    }
    if(m.surface?.length) {
      const data=new Float32Array(m.vertices.length/2);data.set(m.surface);bind(data);
      gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.FLOAT,false,16,0);
    }
    const ix=part?m.indices.filter(i=>part(m.vertices[i*8+4])):m.indices;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint32Array(ix),gl.STATIC_DRAW);
    return {vao,vb,n:ix.length};
  }
  const light=camera([8,52,0],-.97,.85,210,1,true);
  function draw(list,cam,t,look,talk,foam,stir,bowl,rig=null) {
    const k=Math.min(1.8,devicePixelRatio||1,1500/Math.max(canvas.clientWidth,canvas.clientHeight));
    const w=Math.max(1,Math.round(canvas.clientWidth*k)),h=Math.max(1,Math.round(canvas.clientHeight*k));
    if(w!==width||h!==height){
      canvas.width=width=w;canvas.height=height=h;
      gl.bindTexture(tex,scene.t);gl.texImage2D(tex,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
    }
    const {vp,eye}=camera(cam.slice(0,3),cam[3],cam[4],cam[5],w/h);
    gl.enable(gl.DEPTH_TEST);
    for(const pass of [shadow,main]){
      const depth=pass===shadow;
      gl.useProgram(pass.p);pass.pose(rig);gl.bindFramebuffer(gl.FRAMEBUFFER,depth?sun.fb:scene.fb);
      gl.viewport(0,0,depth?1536:w,depth?1536:h);
      gl.clearColor(.96,.88,.71,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(pass.vp,false,depth?light.vp:vp);
      gl.uniform1f(pass.time,t);gl.uniform1f(pass.look,look);
      gl.uniform1f(pass.blink,Math.max(0,1-Math.abs((t+.13)%3.64-1.9)*10));gl.uniform1f(pass.talk,talk);
      if(!depth){
        gl.uniformMatrix4fv(main.light,false,light.vp);gl.uniform3fv(main.sun,light.back);
        gl.uniform3fv(main.eye,eye);gl.uniform1f(main.froth,foam);gl.uniform1f(main.stir,stir);
        gl.uniform1f(main.focus,cam[5]);gl.bindTexture(tex,sun.t);
      }
      let active=rig;
      for(const [mesh,kind,model,actor=rig] of list) {
        if(actor!==active) {pass.pose(actor);active=actor}
        if(depth && (kind===7||kind===8))continue;
        gl.uniform1i(pass.kind,kind);gl.uniformMatrix4fv(pass.model,false,model);
        gl.bindVertexArray(mesh.vao);gl.drawElements(gl.TRIANGLES,mesh.n,gl.UNSIGNED_INT,0);
      }
    }
    gl.bindVertexArray(null);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.disable(gl.DEPTH_TEST);
    gl.useProgram(finish.p);gl.bindTexture(tex,scene.t);
    const q=[0,1,3].map(i=>vp[i]*bowl[0]+vp[4+i]*(bowl[1]+4)+vp[8+i]*bowl[2]+vp[12+i]);
    gl.uniform2f(finish.steam,.5+.5*q[0]/q[2],.5+.5*q[1]/q[2]);
    gl.uniform2f(finish.span,15*h/w/q[2],t>9?26/q[2]:0);
    gl.uniform1f(finish.time,t);gl.drawArrays(gl.TRIANGLES,0,3);
  }
  function update(mesh,m) {
    gl.bindBuffer(gl.ARRAY_BUFFER,mesh.vb);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,new Float32Array(m.vertices));
  }
  return {upload,draw,update};
}

// Counter and open gallery overlooking the stalls on Tavern Street.
function shelter(upload) {
  const list=[],wood=sculpture(),room=sculpture(),paper=sculpture(),leaves=sculpture(),pottery=sculpture();
  const timber=0x693820,ink=0x34241d,gilt=0xbe883e,reed=0xbb9153;
  let seed=9721;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const box=(...p)=>wood.box(...p);
  for(let i=-12;i<=12;i++)box(0,-1.8,i*14,340,3.3,13.8,i%2?0x805638:0x91643e);
  for(const s of [-1,1]){
    for(const x of [-88,-29,68]) {
      wood.rod([x,0,s*101],[x,162,s*101],5.4,timber,5.4,20);
      for(const y of [5,8,123,131])wood.rod([x,y,s*101],[x,y+2,s*101],5.8,ink,5.8,20);
    }
    box(-84,76,s*134,5,179,102,0xa08055);
    for(let j=0;j<13;j++)box(-79,79,s*(92+j*5),3,160,1.6,ink);
    for(let j=0;j<18;j++)box(-77,6+j*8,s*125,2,1.5,77,timber);
    for(let j=0;j<6;j++)box(-85,5+j*5,s*43,6,4.9,89,timber);
    for(let j=-4;j<5;j++)box(-85,44,s*45+j*10,3,26,2.3,timber);
    box(-84,57,s*45,8,3.4,92,ink);
    box(-84,152,s*62,14,18,141,timber);
    // Store jars and bundled scrolls on two deep shelves.
    for(let i=0;i<3;i++) {
      box(-62,31+i*23,s*82,23,2,58,ink);
      for(let j=0;j<4;j++){
        const x=-61,z=s*(62+13*j),y=32+i*23;
        pottery.form(x,y,z,[[0,3.7],[2,5.4],[11,5.9],[14,3.1],[15,3]],j%2?0x728b7d:0x663728,18);
        wood.form(x,y+15,z,[[0,3.3],[1.4,3.3],[1.71,1]],timber,14);
      }
    }
    for(const h of [39,105])box(-62,h,s*83,4,4,61,ink);
    for(const z of [54,111])box(-54,58,s*z,3.1,105,3.1,timber);
    // Ribbed silk lamps and tassels.
    for(const [x,z,y,r] of [[-33,48,112,8.5],[-69,73,120,7],[43,93,122,10]]) {
      const a=(z+8)*s;
      paper.form(x,y,a,[[-12,r*.48],[-10,r*.78],[-6,r],[6,r],[10,r*.78],[12,r*.48]],0xc04b20,32);
      for(let j=-5;j<=5;j++) {
        const b=r*(1-.27*Math.max(0,Math.abs(j)-3)/2);
        wood.form(x,y+2*j,a,[[0,b+.06],[.19,b+.06]],0x81311c,28);
      }
      for(const h of [-13,11])wood.form(x,y+h,a,[[0,r*.61],[2,r*.61]],ink,18);
      wood.rod([x,y,a],[x,154,a],.37,ink);
      wood.rod([x,y-13,a],[x,y-24,a],.47,gilt,1.2);
    }
  }
  // Across the lane, shop counters alternate with shuttered bays. Keep
  // the centre open for the silhouettes of people passing the railing.
  room.box(-182,-5,0,198,6,720,0xb7996c);
  for(let i=-3;i<=3;i++) {
    const z=i*112;
    box(-293,85,z,7,186,112,i%2?0x806044:0x3d2b21);
    for(const a of [-55,55]) box(-227,82,z+a,7,168,6,timber);
    box(-233,22,z,19,44,105,0x77422b);
    box(-231,45,z,24,3,111,ink);
    box(-232,118,z,18,11,113,ink);
    for(let j=-4;j<=4;j++) {
      box(-222,21,z+j*11,1.4,37,1.8,ink);
      box(-285,87,z+j*11,3,60,2,timber);
      if(j%2) {
        const h=9+rand()*10;
        pottery.form(-230,47,z+j*11,[[0,5],[h*.43,7],[h*.84,4.7],[h,4]],j>0?0x59817b:0xa46639,12);
      }
    }
    const cloth=i%2?0x8d3827:0x465859;
    wood.face(cloth,[-250,136,z-56],[-196,114,z-56],[-196,114,z+56],[-250,136,z+56]);
    for(let j=-3;j<=3;j++)box(-196,108,z+j*16,1.2,12+rand()*3,15.8,cloth);
    box(-195,114,z,2,2,112,gilt);
    paper.form(-197,91,z+43,[[-10,4],[-7,8],[6,8],[10,4]],0xb23e1c,16);
    box(-197,106,z+43,.9,12,.9,timber);
  }
  for(let i=0;i<14;i++) {
    const x=-96-rand()*10,z=(i%2?1:-1)*(74+rand()*26),lean=rand()*29-15;
    const c=[0x768352,0x596640,0x9c9d57,0x404e32][i%4];
    leaves.rod([x,0,z],[x,211,z+lean],1.26,c,.36);
    for(let y=20;y<199;y+=12+rand()*24) {
      const pos=z+lean*y/211;
      leaves.rod([x,y,pos],[x,y+1,pos],1.39,0xa6995a,1.36);
      for(let j=0;j<6;j++) {
        const d=(10+rand()*19)*(j%2?1:-1),dy=rand()*27-10;
        leaves.face(c,[x,y,pos],[x+1,y+dy*.54+3,pos+d*.56],[x,y+dy,pos+d],[x,y+dy*.54,pos+d*.55]);
      }
    }
  }
  // Joinery of the service table. The serving surface is exactly 49.
  for(const s of [-1,1]){
    for(const x of [15,47]) {
      box(x,23,53*s,4,46,4,timber);
      box(x,6,s*53,4.7,3,4.7,ink);
    }
    box(31,15,s*53,35,3,3,timber);
    box(31,42,s*53,36,7,3,timber);
  }
  for(const x of [15,47])box(x,43,0,3,7,109,timber);
  for(let j=0;j<5;j++)box(15+7.8*j,47.5,0,7.77,3,119,j%2?0x784328:0x85492a);
  box(50.4,47,0,.3,.4,119,gilt);
  const mat=sculpture();
  mat.box(30,49.11,0,35,.22,69,reed);
  for(const s of [-1,1]){
    for(const z of [30.8,31.5,33,34])box(30,49.25,s*z,35,.1,.32,ink);
    for(const x of [13,14,46])box(x,49.25,s*15,.33,.1,30,ink);
    pottery.form(19,49,s*43,[[0,3.7],[1,4.6],[9,5.2],[10.2,3.1],[11,3]],0x59796e,26);
    wood.form(19,60,s*43,[[0,3.5],[1.3,3],[1.6,.81],[2.4,1]],timber,22);
    for(let i=0;i<3;i++) {
      const z=s*(41+4*i);
      pottery.form(39-i*3,49+i*1.7,z,[[0,2],[2,3.5],[3.7,4],[3.7,3.6],[.8,1.6]],0xb9bea1,24);
    }
  }
  // Plum sprig at the far end of the table.
  pottery.form(28,49,54,[[0,3.8],[5,5.1],[9,3.4],[15,1.82],[18,2.21]],0xa9ad8c,28);
  for(let i=-2;i<=2;i++){
    let a=[28,64,54];
    for(let j=0;j<6;j++){
      const b=[a[0]+rand()*4-2,a[1]+rand()*4+2,a[2]+i*1.4+rand()*3+.42];
      wood.rod(a,b,.44-j*.06,ink,.34-j*.05);
      if(j>1)for(let k=0;k<5;k++)room.oval(b[0],b[1]+.82*cos(k*1.257),b[2]+.82*sin(k*1.257),.51,.71,.69,j%2?0xfadab5:0xe8927c,6);
      a=b;
    }
  }
  // Stone tea trough, rollers, utensils and a cake of compressed tea.
  for(const s of [-1,1]) {
    room.box(32+s*2.37,51,-15,1.65,3.3,18,0x645a4c);
    wood.rod([32,50.9,-15+s*8.6],[32,55,-15+s*10],3.11,timber,2.58);
  }
  box(32,49.85,-15,6.7,1.17,20,timber);
  room.form(44,49.4,-18,[[0,5],[.55,5.3],[1.5,5.1]],0x564828,28);
  for(let i=0;i<155;i++){
    const a=rand()*tau,r=4.6*Math.sqrt(rand());
    room.rod([44+r*cos(a),50.9,-18+r*sin(a)],[44+r*cos(a)+.55,51,-18+r*sin(a)+.19],.14,i%2?0x453d23:0x797038);
  }
  for(let i=0;i<3;i++)wood.rod([44,49.61,5+i],[41,50,20+i],.27,0x6a4223,.34);
  pottery.form(24,49.25,13,[[0,6.1],[1.1,6.35],[1.6,6.42],[1.6,5.95],[.72,4]],0x4b352b,28);
  for(const [m,kind] of [[wood,3],[room,0],[mat,6],[paper,7],[leaves,8],[pottery,4]])list.push([upload(m),kind,move()]);
  return list;
}

// Solve an elbow on the intersection of two spheres, with the bend
// directed down and outward. The hand shares the tool's attachment point.
function sleeves(m,hands) {
  for(const side of [-1,1]) {
    const shoulder=[0,73,side*10.6],hand=hands[side<0?0:1];
    const d=hand.map((v,i)=>v-shoulder[i]),len=Math.hypot(...d);
    const n=d.map(x=>x/len),pole=[-.67,-1,.71*side];
    const dot=n.reduce((r,x,i)=>r+x*pole[i],0);
    const axis=pole.map((v,i)=>v-n[i]*dot);
    const bend=Math.sqrt(Math.max(1,18.4**2-(len/2)**2))/Math.hypot(...axis);
    const elbow=add(mix(shoulder,hand,.5),axis.map(v=>v*bend));
    arm(m,shoulder,elbow,hand,[0,1,0],0xab5238,0xc98d68,true,0);
  }
}

function studio(m) {
  for(let j=-31;j<=31;j++) m.box(100,-2,j*7.2,330,3.9,7.16,0x805238);
  m.box(-38,123,0,3,254,460,0xbda880);
  for(let i=-12;i<=12;i++)m.box(-36,123,17*i,2,254,1.6,0x73432b);
  for(const y of [5,8,109,115,145,201])m.box(-35,y,0,2,1.4,453,0x57331f);
}

// Render the cards once from the same rig as the street, without loading
// the ceremony assets or keeping a third WebGL context alive during play.
export function characterPortraits(cards) {
  const canvas=document.createElement('canvas');
  canvas.style.cssText='position:fixed;left:-2000px;top:0;width:500px;height:550px';
  document.body.append(canvas);
  try {
    const {upload,draw}=renderer(canvas);
    const backdrop=sculpture();
    studio(backdrop);
    const room=upload(backdrop);
    for(const [i,card] of cards.entries()) {
      const model=sculpture();
      person(model,i?4:0,'traveller');
      const matrix=move([0,0,0],i?-.31:.31);
      matrix[5]=playerScale.vertical/playerScale.horizontal;
      draw([[room,3,move()],[upload(model),2,matrix]],[3,78,0,0,.028,107],.4,0,0,0,0,[0,0,0]);
      card.getContext('2d').drawImage(canvas,0,0,card.width,card.height);
      card.dataset.ready='true';
    }
  } finally {
    canvas.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext();
    canvas.remove();
  }
}

export async function teaScene(canvas) {
  const [host,kit]=await Promise.all([loadStudy('willow-host'),loadStudy('diancha')]);
  const {upload,update,draw}=renderer(canvas),stage=shelter(upload);
  stage.push([upload(host,k=>Math.abs(k)!==2),1,move()]);
  const [cup,pot,whisk,sieve]=[1,2,3,4].map(id=>upload(kit,k=>k===id));
  const guests=[6,14].map(v=>{const m=sculpture();person(m,v);return upload(m)});
  const mesh=make=>{const m=sculpture();make(m);return upload(m)};
  const wheel=mesh(m=>{
    m.rod([-1.13,0,0],[1.13,0,0],4.88,0x52483e,4.88,36);
    m.rod([-6,0,0],[7,0,0],.93,0x85502e,.93,16);
    m.rod([1.14,0,0],[1.26,0,0],2,0xbd8644,2,16);
  });
  const powder=mesh(m=>m.form(0,0,0,[[0,3.8],[.61,3.77],[1.33,.43]],0x898136,32));
  const drop=mesh(m=>m.oval(0,0,0,.064,.073,.06,0xac984b,6));
  const liquid=mesh(m=>m.form(0,0,0,[[-.35,3.88],[0,3.98],[.1,3],[.13,.15]],0xc4b97b,60));
  const arms=mesh(m=>sleeves(m,[[18,53,-16],[18,53,16]]));
  const silhouettes=[upload(host),...guests,mesh(m=>person(m,0,'hero')),mesh(m=>person(m,1,'labourer')),mesh(m=>person(m,18))];
  const platform=mesh(studio);
  // Reuse the street skeleton and the wardrobe meshes for the passers.
  const passers=[silhouettes[4],guests[1],silhouettes[5]].map((mesh,i)=>({
    mesh,x:[-128,-176,-128][i],start:[164,192,424][i],speed:[42,-36,42][i],last:0
  }));
  const stream=mesh(m=>m.rod([0,0,0],[0,1,0],.245,0xd9c99b,.16,10));
  return (t,foam,energy,talk,reduced,outfit)=>{
    if(outfit) {
      const {index,angle,near}=outfit;
      const width=canvas.clientWidth/canvas.clientHeight;
      const cam=near?[1,78,0,0,.05,79]:[1,52,0,0,.04,177];
      if(width<1.35)cam[5]*=Math.max(1,(index===3?1.26:.77)/width);
      if(width>1.12 && !near)cam[5]*=1.06;
      if(width>1.12)cam[2]=-Math.min(width,2)*cam[5]*(index===3?.044:.069);
      if(width<.88)cam[1]-=cam[5]*.033;
      const model=move([0,0,0],angle);
      const items=[[platform,3,move()],[silhouettes[index],index===0?1:2,model]];
      const {dt,clock,phase,gait}=outfit;
      const stride=sin(phase)*gait,passing=cos(phase)*gait;
      const bones=stridePose(stride,passing,index===3,[.07*stride,-.07*stride],clock,0,0,0,index===3?{step:32}:null);
      const cloth=clothMotion(outfit,dt,stride,passing,0);
      const blink=gait*Math.max(0,1-Math.abs(clock%3.64-1.9)*10);
      draw(items,cam,.53,0,0,0,0,[0,0,0],{bones,cloth,blink});
      return;
    }
    const seq=(a,b)=>smooth(a,b,t);
    const arc=(a,b,c,d)=>seq(a,b)-seq(c,d);
    const scene=stage.slice();
    const put=(mesh,kind,model)=>scene.push([mesh,kind,model]);
    const grind=arc(4.7,5.5,8,8.7),shake=arc(14,14.5,17,17.6);
    const scoop=arc(13,14.1,17.6,18.8),pour=arc(19,20.6,22.3,23.9);
    const stir=arc(24.9,25.6,31,31.9);
    const offer=seq(33.7,36.3),warm=seq(10.1,12.4);
    const wheelZ=-15+sin(t*6.3)*4.45*grind;
    put(wheel,0,move([32,55.4,wheelZ],0,wheelZ/4.88));
    const vessel=[19+4*pour,49.32+12*pour,-27+8*pour];
    const potPose=move(vessel,0,.99*pour);
    put(pot,4,potPose);
    const bowl=[24-warm+7*offer,50.17-.82*warm+5*sin(Math.PI*warm)+11*offer,13*(1-warm)];
    put(cup,4,move(bowl));
    const sift=[17+6*scoop,49.4+9.1*scoop,22*(1-scoop)+1.42*shake*sin(t*19)];
    put(sieve,0,move(sift));
    if(t<17.5)put(powder,0,move(add(sift,[0,.39,0]),0,0,.94-.9*seq(14,17.5)));
    if(shake>0)for(let i=0;i<72;i++){
      const f=(t*2.96+i*.618)%1;
      put(drop,0,move([23+2.1*cos(i*8),58.6-f*6.8,2.44*sin(i*6.74)],0,0,shake));
    }
    const fill=seq(20.3,22.6);
    if(t>14 && t<22.5) put(powder,0,move(add(bowl,[0,1.24,0]),0,0,.69*seq(14,17.5)));
    if(fill>0)put(liquid,5,move(add(bowl,[0,1.84+fill*1.87+foam*.39,0]),0,0,.55+.45*fill));
    if(pour>.92) {
      const tip=pt(potPose,[0,15.4,12]),h=tip[1]-bowl[1]-1.9-1.8*fill;
      const m=move([tip[0],tip[1]-h,tip[2]],0,0,smooth(.92,1,pour));
      m[5]=h;m[13]-=.08;put(stream,9,m);
    }
    const take=arc(23.9,25,31.9,33.2);
    const beat=stir*(.23+.77*energy),a=t*29;
    const whiskPose=move([32-9*take+.56*beat*sin(a*.5),49.95+1.64*take+7*sin(Math.PI*take),
      20*(1-take)+beat*sin(a)],-.43*(1-take),1.48*(1-take)+take*(.57+.091*sin(a)*beat));
    put(whisk,0,whiskPose);
    let left=[15,52.6,-7],right=[16,52.6,7];
    left=mix(left,[27.8,55.4,wheelZ],arc(4,4.7,8.6,9.6));
    left=mix(left,pt(potPose,[0,10,-9.27]),arc(18.1,19,23.9,24.7));
    right=mix(right,pt(move(sift),[0,1.32,9]),arc(12.42,13,18.8,19.65));
    right=mix(right,pt(whiskPose,[0,10,0]),arc(23.3,23.9,33.2,33.88));
    const hold=arc(9.3,10.1,12.4,13)+seq(33,33.71);
    left=mix(left,add(bowl,[-1,2,-5.1]),hold);
    right=mix(right,add(bowl,[-1,2,5.1]),hold);
    const moving=sculpture();sleeves(moving,[left,right]);update(arms,moving);
    put(arms,1,move());
    for(const [i,guest] of guests.entries()){
      const s=i?1:-1;
      put(guest,2,move([2,0,s*47],-s*(.92+.055*sin(t+i)),0,i?.94:1.01));
    }
    if(!reduced) for(const p of passers) {
      const z=(p.start+Math.abs(p.speed)*t)%520-260;
      // One step covers 22 local units, just as on the main street.
      const angle=Math.sign(p.speed)*Math.PI/2;
      const phase=t*Math.abs(p.speed)*Math.PI/22;
      const stride=sin(phase),passing=cos(phase);
      const bones=stridePose(stride,passing,false,[0,0],t);
      const cloth=clothMotion(p,Math.min(.1,Math.max(0,t-p.last)),stride,passing,angle);
      p.last=t;
      scene.push([p.mesh,2,move([p.x,-2,Math.sign(p.speed)*z],angle),{bones,cloth}]);
    }
    // Camera poses are [focus X,Y,Z, azimuth, elevation, distance].
    const overview=[8,67,0,-.12,.158,161];
    let cam=overview;
    for(const [lo,hi,next] of [
      [1.1,4.8,[30,56,-14,-.74,.64,61]],
      [8.4,10.1,[23,56,5,.32,.63,81]],
      [12.8,14.8,[23,55,0,.49,.53,46]],
      [17.4,19.6,[22,60,-8,-.25,.47,65]],
      [22.65,25.4,[23,54,0,.32,1.06,34]],
      [30.8,34.4,[14,73,0,-.28,.18,98]],
      [36.3,39,[29,63,0,.1,.41,49]]
    ]) cam=mix(cam,next,seq(lo,hi));
    if(reduced)cam=[15,70,0,-.1,.31,123];
    const aspect=canvas.clientWidth/canvas.clientHeight;
    cam[5]*=Math.max(1,1.05/aspect)**.68;
    draw(scene,cam,t,arc(1.3,4,33.8,36),talk,foam,beat,bowl);
  };
}
