import {surfaceTools} from './materials.js';
import {originalHall} from './study-hall.js';
import {studies,loadStudy} from './studies.js';
import {sculpture} from './street.js';
import {person} from './figures.js';
import {animal,animalSkinning,poseAnimal} from './animals.js';
import {skinning,stridePose} from './skeleton.js';

const vs=`#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aPart;
layout(location=2) in vec3 aNormal;
layout(location=3) in vec4 aSurface;
uniform vec4 uPose;
uniform vec3 center;
uniform vec2 scale,heading;
out vec3 normal,color,rest,vPos;
uniform float pitch;
out vec4 surface;
${skinning}
${animalSkinning}
void main() {
  float part=abs(aPart.y),side=sign(aPart.y);
  vec3 p=aPos, n=aNormal;
  if(uRig==1) {
    mat4 bone=skin(part,side,p.y);
    p.y+=aSurface.w*uBlink;
    p=(bone*vec4(p,1.)).xyz;
    n=mat3(bone)*n;
  } else if(part>=8.) p=animalPose(p,part,side);
  uint c=uint(abs(aPart.x));
  color=vec3(c>>16u,(c>>8u)&255u,c&255u)/255.;
  surface=aSurface;
  rest=aPos;
  vec3 right=vec3(heading.x,0.,heading.y), eye=vec3(heading.y,0.,-heading.x);
  mat3 basis=transpose(mat3(right,vec3(0.,cos(pitch),0.)-eye*sin(pitch),eye*cos(pitch)+vec3(0.,sin(pitch),0.)));
  normal=basis*n; vPos=basis*p;
  vec3 local=basis*(p-center);
  gl_Position=vec4(local.xy*scale,-local.z*.0008,1.);
}`;
const fs=`#version 300 es
precision highp float;
in vec3 normal,color,rest,vPos;
uniform sampler2D paint;
${surfaceTools}
in vec4 surface;
out vec4 result;
float hash(vec2 v) {
  v=fract(v*vec2(.11369,.13787));
  v+=dot(v,v.yx+19.19);
  return fract(v.x*v.y*91.);
}
void main(){
  vec3 N=normal/max(length(normal),.00001);
  vec3 L=normalize(vec3(.51,.83,.72)),V=vec3(0,0,1);
  vec3 base=color;
  float kind=surface.z;
  float rough=.6,f0=.024;
  if(kind<0.)base=texture(paint,surface.xy).rgb;
  if(kind>19.5) {
    studyFinish(kind,rest,N,base,rough,f0);
  }else if(kind>3.5&&kind<4.5){
    // Reproduce the procedural figure's iris in the same lighting as the GLB.
    float d=length(surface.xy);
    base=mix(vec3(.21,.11,.05),base*.8,smoothstep(.37,.45,d));
    base*=.37+.63*smoothstep(.09,.24,d);
    base+=vec3(.72)*(1.-smoothstep(.051,.105,length(surface.xy-vec2(-.106,.099))));
  }
  vec2 uv=rest.xy+rest.z*vec2(.54,.63);
  if(kind>5.5) uv=kind>6.5 ? uv*vec2(6.3,1.1) : vec2(uv.x*1.1,(uv.y-.4*uv.x)*6.);
  else uv*=6.;
  vec2 f=fract(uv),i=floor(uv);
  f=f*f*(3.-2.*f);
  float grain=mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
    mix(hash(i+vec2(0.,1.)),hash(i+vec2(1.)),f.x),f.y)-.5;
  if(kind<19.5)base*=1.+grain*(kind>5.5?.15:.055)*(1.-smoothstep(.44,2.7,length(fwidth(uv))));
  float lit=max(0.,dot(N,L));
  float rim=pow(1.-clamp(dot(N,V),0.,1.),3.);
  vec3 irradiance=vec3(.49,.485,.482)+vec3(.18,.2,.225)*N.y+
    vec3(.73,.68,.57)*lit+vec3(.27,.17,.1)*max(0.,-N.y);
  float spec=pow(max(dot(N,normalize(L+V)),0.),29.);
  vec3 light=sqrt(max(vec3(0.),base*base*irradiance))+.046*spec+
    (.038+.07*lit)*rim*vec3(1.,.84,.68);
  if(kind>19.5) {
    vec3 sheen=specularBRDF(N,L,V,rough,f0);
    vec3 bounce=vec3(.029,.033,.04)*pow(rim,.74);
    light+=min(vec3(.33),sheen*.94)+bounce;
    if(kind==22.) light+=vec3(.041,.013,.006)*max(0.,1.-2.*lit);
    if(kind>=26. && kind<=28.) light+=vec3(.093,.074,.052)*rim*(.25+lit);
  }
  result=vec4(light,1.);
}`;

const $=id=>document.getElementById(id);
const status=$('status'), gallery=$('gallery'), yaw=$('yaw');
const canvases=[...document.querySelectorAll('canvas')];
function renderer(canvas) {
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
  if(!gl) throw Error('This comparison needs a browser with WebGL 2.');
  const program=gl.createProgram();
  for(const [type,source] of [[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]) {
    const shader=gl.createShader(type);
    gl.shaderSource(shader,source); gl.compileShader(shader);
    if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
    gl.attachShader(program,shader);
  }
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  const u=Object.fromEntries(['center','scale','pitch','heading','uPose','uHoof[0]','uRig','uBlink','uBones[0]']
    .map(k=>[k,gl.getUniformLocation(program,k)]));
  const paint=gl.createTexture();
  gl.uniform1i(gl.getUniformLocation(program,'paint'),4);
  gl.activeTexture(gl.TEXTURE4);gl.bindTexture(gl.TEXTURE_2D,paint);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(4));
  const maps=['wood','stone','tile','linen'].map((name,i)=>{
    gl.uniform1i(gl.getUniformLocation(program,'u'+name[0].toUpperCase()+name.slice(1)),i);
    gl.activeTexture(gl.TEXTURE0+i);
    const tex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,tex);
    return tex;
  });
  function bindMaps(images) {
    images.forEach((image,i)=>{
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,maps[i]);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
      gl.generateMipmap(gl.TEXTURE_2D);
    });
  }
  const buf=[gl.createBuffer(),gl.createBuffer(),gl.createBuffer()];
  let count=0;
  function upload(m) {
    if(m.image){
      gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D,paint);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,m.image);
      gl.generateMipmap(gl.TEXTURE_2D);
    }
    const v=new Float32Array(m.vertices),s=new Float32Array(m.surface),i=new Uint32Array(m.indices);
    for(const [j,a] of [v,s,i].entries()) {
      const target=j===2?gl.ELEMENT_ARRAY_BUFFER:gl.ARRAY_BUFFER;
      gl.bindBuffer(target,buf[j]);gl.bufferData(target,a,gl.STATIC_DRAW);
      if(!j) for(const [loc,size,off] of [[0,3,0],[1,2,12],[2,3,20]]) {
        gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,32,off);
      }
      if(j===1) {gl.enableVertexAttribArray(3);gl.vertexAttribPointer(3,4,gl.FLOAT,false,16,0)}
    }
    count=i.length;
    return {triangles:count/3,bytes:v.byteLength+s.byteLength+i.byteLength};
  }
  function render(key,angle,detail,clock,walking) {
    const human=key==='seller', camel=key==='camel';
    const hall=key==='tavern';
    const center=hall ? (detail?[0,195,-270]:[0,263,0]) : detail ? human?[2,88.5,0]:camel?[68,137,0]:[62,106,0] :
      human?[0,50,0]:[8,camel?77:64,0];
    const height=hall ? (detail?354:876) : detail ? human?23:camel?53:59 : human?121:camel?191:162;
    const span=Math.max(height,(hall?(detail?421:1190):detail?height:human?60:174)*canvas.height/canvas.width);
    const ground=Math.round(canvas.clientHeight*(.5+center[1]/span));
    if(!detail && canvas.parentNode.style.getPropertyValue('--ground')!==ground+'px')
      canvas.parentNode.style.setProperty('--ground',ground+'px');
    gl.viewport(0,0,canvas.width,canvas.height);
    gl.uniform1f(u.pitch,hall?(detail?.107:.345):.06);
    gl.uniform2f(u.heading,Math.cos(angle),Math.sin(angle));
    gl.uniform2f(u.scale,2/span*canvas.height/canvas.width,2/span);
    gl.uniform3fv(u.center,center);
    gl.uniform1i(u.uRig,Number(human));
    if(human) {
      const t=clock*4.1;
      gl.uniformMatrix4fv(u['uBones[0]'],false,stridePose(walking?Math.sin(t):0,
        walking?Math.cos(t):0,false,[0,0],clock));
      gl.uniform1f(u.uBlink,walking?Math.max(0,1-Math.abs(clock%3.6-2)*8):0);
    } else {
      const a={};
      poseAnimal(a,clock*35,walking,.32);
      gl.uniform2fv(u['uHoof[0]'],a.step);gl.uniform4fv(u.uPose,a.pose);
    }
    draw();
  }
  function draw(){
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLES,count,gl.UNSIGNED_INT,0);
  }
  const pixel=new Uint8Array(4);
  function time(){
    const t=performance.now();
    draw();
    gl.readPixels(canvas.width>>1,canvas.height>>1,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel);
    if(gl.getError()!==gl.NO_ERROR)throw Error('WebGL draw failed');
    return performance.now()-t;
  }
  return {upload,render,time,bindMaps};
}

let pair,key,serial=0,walking=false,detail=false,clock=0,request=0,last,measuring=false;
function redraw(){
  if(!key||measuring)return;
  $('angle').textContent=yaw.value+'°';
  for(const r of pair) r.render(key,Number(yaw.value)*Math.PI/180,detail,clock,walking||clock>0);
}
function resize(){
  if(measuring)return;
  for(const c of canvases) {
    const d=Math.min(2,devicePixelRatio);
    c.width=Math.round(c.clientWidth*d); c.height=Math.round(c.clientHeight*d);
  }
  redraw();
}
function frame(t){
  clock+=Math.min(.06,(t-last)/1000);last=t;
  redraw();
  if(walking) request=requestAnimationFrame(frame);
}
function walk(on){
  cancelAnimationFrame(request);walking=on;
  $('walk').textContent=on?'Pause':clock?'Resume':'Walk';
  $('walk').setAttribute('aria-pressed',on);
  last=performance.now();
  if(walking) request=requestAnimationFrame(frame);
  else redraw();
}
function zoom(close){
  detail=close;
  gallery.dataset.mode=detail?'detail':'full';
  $('full').setAttribute('aria-pressed',!close);
  $('detail').setAttribute('aria-pressed',close);
  redraw();
}

const initialYaw=id=>id==='seller'?69:id==='tavern'?22:17;
let mapsReady;
async function choose(id){
  const stamp=++serial;
  status.textContent='Loading models…';
  clock=0;walk(false);
  $('test').disabled=true;
  try {
    const hall=id==='tavern', first=$('baseline').value==='first';
    const [model,old]=await Promise.all([loadStudy(id),hall?originalHall():first?loadStudy(id,true):sculpture(),mapsReady]);
    if(stamp!==serial)return;
    if(!hall&&!first){
      if(id==='seller')person(old,5);else animal(old,id);
    }
    $('baseline').parentElement.hidden=hall;
    $('walk').hidden=hall;
    $('full').textContent=hall?'Full building':'Full figure';
    $('detail').textContent=hall?'Storefront':'Portrait';
    $('before').textContent=hall?'Original game':first?'Blender I':'Procedural';
    const item=studies[id];
    key=id;clock=0;gallery.dataset.key=id;
    $('scene').href='world.html?scene='+item.scene+'&blender&compare='+item.subject;
    $('title').textContent=item.name;
    document.querySelectorAll('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.id===id));
    for(const [i,m] of [old,model].entries()) {
      const {triangles,bytes}=pair[i].upload(m);
      document.querySelectorAll('.stats')[i].textContent=triangles.toLocaleString('en-US')+' triangles · '+
        (bytes/1048576).toFixed(2)+' MiB buffers'+(m.bytes?' · '+(m.bytes/1048576).toFixed(2)+' MiB GLB':'');
    }
    yaw.value=initialYaw(id);
    zoom(false);
    status.textContent='Same camera, scale and lighting. Drag either figure to rotate both.';
    $('test').disabled=false;
    history.replaceState(null,'','#'+key);
  } catch(e) {status.textContent=e.message;console.error(e)}
}

// Fixed-size isolated mesh draws. Read back one pixel to include GPU completion,
// alternate order each round, discard startup samples and report the median.
async function measure(){
  if(!key||measuring)return;
  walk(false);
  const controls=document.querySelectorAll('button,input,select');
  controls.forEach(c=>c.disabled=true);
  const saved=[yaw.value,detail,clock];
  try {
    yaw.value=initialYaw(key);
    clock=0;zoom(false);
    for(const c of canvases){c.width=640;c.height=560}
    redraw();measuring=true;
    status.textContent='Measuring both models…';
    const times=[[],[]];
    for(let j=0;j<14;j++) {
      await new Promise(resolve=>requestAnimationFrame(resolve));
      for(const i of j%2?[1,0]:[0,1]){
        const ms=pair[i].time();
        if(j>=3)times[i].push(ms);
      }
    }
    const [a,b]=times.map(t=>t.sort((x,y)=>x-y)[5].toFixed(2));
    status.textContent='Median of 11 draws at 640 × 560, including pixel readback. '+$('before').textContent+' '+a+' ms · Blender II '+b+' ms.';
  }catch(e){status.textContent=e.message;console.error(e)}
  finally {
    measuring=false;
    [yaw.value,detail,clock]=saved;
    controls.forEach(c=>c.disabled=false);
    resize();zoom(detail);
  }
}

try {
  pair=canvases.map(renderer);
  mapsReady=Promise.all(['wood','stone','tile','linen'].map(async name=>{
    const response=await fetch('assets/materials/'+name+'.png');
    return createImageBitmap(await response.blob(),{colorSpaceConversion:'none'});
  })).then(images=>{
    pair.forEach(r=>r.bindMaps(images));
    images.forEach(b=>b.close());
  });
  $('baseline').onchange=()=>choose(key);
  document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>choose(b.dataset.id));
  $('walk').onclick=()=>walk(!walking);
  $('test').onclick=measure;
  $('full').onclick=()=>zoom(false);$('detail').onclick=()=>zoom(true);
  yaw.oninput=redraw;
  for(const c of canvases){
    let start,angle;
    c.onpointerdown=e=>{start=e.clientX;angle=Number(yaw.value);c.setPointerCapture(e.pointerId)};
    c.onpointermove=e=>{
      if(!c.hasPointerCapture(e.pointerId)||measuring)return;
      yaw.value=Math.round(((angle+(e.clientX-start)*.56+540)%360)-180);redraw();
    };
  }
  window.addEventListener('resize',resize);resize();
  const id=location.hash.slice(1);
  choose(Object.hasOwn(studies,id)?id:'horse');
} catch(e){status.textContent=e.message;console.error(e)}
