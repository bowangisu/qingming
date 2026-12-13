// Run with Node 22.2+ to rebake the seamless, linear-data maps. No runtime
// noise generation or external assets. RG = tangent normal XY, B = perceptual
// roughness, A = local albedo modulation (0.5 represents the original colour).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';
const dir = new URL('../assets/materials/', import.meta.url);
mkdirSync(dir,{recursive:true});
const tau=2*Math.PI, {sin,cos,exp,floor,max,min,abs}=Math;
const frac=x=>x-floor(x);
const hash=(x,y)=>{
  let n=Math.imul(x,1597334677)^Math.imul(y,3812015801);
  n=Math.imul(n^(n>>>16),0x7feb352d);
  n=Math.imul(n^(n>>>15),0x846ca68b);
  return ((n^(n>>>16))>>>0)/4294967296-.5;
};
const smooth=x=>x*x*(3-2*x);
const mix=(a,b,t)=>a+(b-a)*t;
function noise(x,y,w,h=w) {
  x=frac(x)*w; y=frac(y)*h;
  const i=floor(x),j=floor(y),k=(i+1)%w,l=(j+1)%h,u=smooth(x-i);
  return mix(mix(hash(i,j),hash(k,j),u),mix(hash(i,l),hash(k,l),u),smooth(y-j));
}
function wear(u,v) {
  return noise(u,v,6)+.63*noise(u,v,17)+.45*noise(u,v,43)+.29*noise(u,v,110)+.18*noise(u,v,248);
}
const edge=x=>abs(frac(x+.5)-.5);
const bell=x=>exp(-x*x);
function wood(u,v) {
  let y=v+.021*noise(u,v,3,6)+.009*sin(tau*(u*2+v*3));
  let knots=0;
  for(const [x0,y0] of [[.27,.39],[.76,.81],[.63,.12]]) {
    const x=edge(u-x0), d=frac(v-y0+.5)-.5, r=Math.hypot(8*x,17*d);
    y+=d*.89*bell(r*.71);
    knots+=bell(r*2)*(.78+.22*cos(31*r));
  }
  const band=y*26+noise(u,y,4,15)*.59;
  const late=bell(edge(band)*11);
  const fibres=noise(u,y,13,180)+.55*noise(u,y,33,398);
  const split=max(0,-.24-noise(u,y,9,216))*3.6;
  const tone=.081*cos(tau*band)-.18*late+.25*fibres+.28*noise(u,y,4,27)-.39*split-.51*knots;
  return [tone+.31*fibres,.58-tone*.31+.15*wear(u,v),tone];
}
function stone(u,v) {
  const n=wear(u,v), grit=noise(u,v,407);
  const h=v*16+n*.14, a=u*8+.5*(floor(h)%2)+.042*wear(v,u);
  const joint=bell(min(edge(h),edge(a)*2)*11);
  const mineral=hash(floor(a)%8,floor(h+16)%16);
  const pit=max(0,-n-.23);
  return [.24*n+.1*grit-.46*joint-.43*pit,.81+.17*n+.1*joint,
    .34*mineral+.26*n+.13*grit-.21*joint-.32*pit];
}
function tile(u,v) {
  const n=wear(u,v), a=u*8, h=v*12+.026*n;
  const pan=.28*cos(tau*a)+.72*bell(edge(a)*6);
  const lip=bell(edge(h)*11), line=bell((edge(a)-.2)*24);
  const fired=hash(floor(a),floor(h+12)%12);
  return [pan+.24*frac(h)-.14*lip-.11*line+.067*n,.54-.12*pan+.24*n+.12*lip,
    .27*fired+.29*n+.18*pan-.23*lip-.21*line+.13*(frac(h)-.5)];
}
function linen(u,v) {
  const x=u*42+.12*noise(u,v,38,4),y=v*42+.12*noise(u,v,4,38);
  const over=.5+.5*cos(x*Math.PI)*cos(y*Math.PI);
  const thread=mix(cos(tau*y),cos(tau*x),over);
  const slub=noise(u,v,5,95)+noise(u,v,77,4);
  return [.19*thread+.17*slub,.87+.09*slub-.08*thread,.17*thread+.23*slub+.1*wear(u,v)];
}

function word(n) {const b=Buffer.alloc(4); b.writeUInt32BE(n); return b;}
function chunk(key,data) {
  const raw=Buffer.concat([Buffer.from(key),data]);
  return Buffer.concat([word(data.length),raw,word(crc32(raw))]);
}
function bake(name,fn,strength,size=512) {
  const pixels=Array.from({length:size*size},(_,i)=>fn((i%size)/size,floor(i/size)/size));
  const height=(x,y)=>pixels[(x+size)%size+size*((y+size)%size)][0];
  const data=Buffer.alloc(size*(size*4+1));
  const byte=x=>Math.round(255*max(0,min(1,x)));
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const [,rough,tone]=pixels[y*size+x];
    const dx=(height(x-1,y)-height(x+1,y))*strength,dy=(height(x,y-1)-height(x,y+1))*strength;
    const length=Math.hypot(dx,dy,1);
    data.set([byte(.5+.5*dx/length),byte(.5+.5*dy/length),byte(rough),byte(.5+tone*.68)],y*(size*4+1)+1+x*4);
  }
  const header=Buffer.concat([word(size),word(size),Buffer.from([8,6,0,0,0])]);
  writeFileSync(new URL(name+'.png',dir),Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',header),chunk('IDAT',deflateSync(data)),chunk('IEND',Buffer.alloc(0))]));
}
bake('wood',wood,.84);
bake('stone',stone,1.25);
bake('tile',tile,2.6);
bake('linen',linen,.94,256);
