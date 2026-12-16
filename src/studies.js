// Subjects shared by the study turntable and the playable districts.
export const studies = {
  tavern:{name:'Sun family tavern',scene:'tavern',subject:'sun-tavern',origin:[4476,110,655]},
  horse:{name:'Pack horse',scene:'bridge',subject:'street-horse'},
  camel:{name:'Bactrian camel',scene:'gate',subject:'camel-c'},
  seller:{name:'Tea seller',scene:'bridge',subject:'deck-5'}
};

// Narrow glTF 2.0 profile for build_studies.py. The single primitive has
// baked transforms, linear vertex colours and game-specific deformation tags.
// Reject other layouts instead of silently dropping transforms or skinning.
export function decodeStudy(buffer) {
  const data=new DataView(buffer);
  const u32=i=>data.getUint32(i,true);
  if(buffer.byteLength<28 || u32(0)!==0x46546c67 || u32(4)!==2 ||
     u32(8)!==buffer.byteLength || u32(16)!==0x4e4f534a) throw Error('Invalid GLB header');
  const size=u32(12), bin=28+size;
  if(bin>data.byteLength || u32(bin-4)!==0x004e4942 || u32(bin-8)+bin!==buffer.byteLength)
    throw Error('Missing GLB binary chunk');
  const g=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,size)));
  const node=g.nodes[0],p=g.meshes[0].primitives[0];
  if(g.asset.version!=='2.0' || g.nodes.length!==1 || node.mesh!==0 ||
    ['matrix','translation','rotation','scale','skin'].some(k=>k in node) ||
    g.meshes[0].primitives.length!==1 || (p.mode??4)!==4) throw Error('Expected one baked triangle mesh');
  function read(id,vec) {
    const a=g.accessors[id],v=g.bufferViews[a.bufferView];
    const Type=vec ? Float32Array : a.componentType===5123 ? Uint16Array : Uint32Array;
    const start=a.byteOffset??0, offset=bin+(v.byteOffset??0)+start, length=a.count*(vec?3:1);
    if(v.buffer!==0 || v.byteStride || a.sparse || a.normalized ||
       (vec ? a.type!=='VEC3'||a.componentType!==5126 : a.type!=='SCALAR'||![5123,5125].includes(a.componentType)) ||
       !Number.isSafeInteger(length) || length<=0 || length>6000000 ||
       start<0 || offset<bin || start+length*Type.BYTES_PER_ELEMENT>v.byteLength)
      throw Error('Unsupported GLB accessor');
    return new Type(buffer,offset,length);
  }
  const [pos,norm,col,tag]=['POSITION','NORMAL','COLOR_0','_QING'].map(k=>read(p.attributes[k],true));
  const indices=read(p.indices,false), count=pos.length/3;
  if([norm,col,tag].some(a=>a.length!==pos.length) || indices.length%3 || indices.some(i=>i>=count))
    throw Error('Inconsistent GLB geometry');
  const vertices=new Float32Array(count*8),surface=new Float32Array(count*4);
  const srgb=x=>Math.round(255*Math.min(1,Math.max(0,x<=.0031308?12.92*x:1.055*x**(1/2.4)-.055)));
  for(let i=0;i<count;i++) {
    const j=i*3,k=i*8,t=i*4;
    for(let d=0;d<3;d++) {
      vertices[k+d]=pos[j+d]*60;
      vertices[k+5+d]=norm[j+d];
    }
    const rgb=(srgb(col[j])<<16)|(srgb(col[j+1])<<8)|srgb(col[j+2]);
    vertices[k+3]=-Math.max(1,rgb);
    vertices[k+4]=tag[j];
    surface[t]=vertices[k]+vertices[k+2]*.81;
    surface[t+1]=vertices[k+1]+vertices[k+2]*.31;
    surface[t+2]=tag[j+1];
    surface[t+3]=tag[j+2];
  }
  if(!vertices.every(Number.isFinite)||!surface.every(Number.isFinite)) throw Error('Invalid GLB vertex');
  return {vertices,indices,surface,bytes:buffer.byteLength};
}

export async function loadStudy(name,original=false) {
  const landmark=/^(rainbow|gate|freighter|grain|barge|willow|parasol|riverside|shop-[2-5]|rampart|pennant|teatable|lanterns|sacks|pier|hampers|piles|cottage|wellhead|herbstand|wattle|tea-vendor|willow-host|diancha)$/.test(name);
  if(!Object.hasOwn(studies,name) && !(landmark && !original)) throw Error('Unknown study');
  const response=await fetch(new URL('../assets/studies/'+(original?'':'refined/')+name+'.glb',import.meta.url));
  if(!response.ok) throw Error('Cannot load '+name+' GLB ('+response.status+')');
  return decodeStudy(await response.arrayBuffer());
}
