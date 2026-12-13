import {timberFrame,dressModel} from './construction.js';
import {studies} from './studies.js';

// The baseline reuses the district's actual geometry, joinery and wall painting.
// Convert the two draw formats into one buffer for the isolated turntable.
export async function originalHall() {
  const root=new URL('../assets/world/tavern/',import.meta.url);
  const {models,region,paint}=await (await fetch(new URL('scene.json',root))).json();
  const {origin,subject}=studies.tavern;
  const frame=timberFrame();
  const hall=dressModel(models.find(m=>m.id===subject),frame.beam);
  const {vertices,indices,surface}=frame;
  const base=vertices.length/8;
  for(let j=0;j<base;j++){
    const i=j*8;
    const value=vertices[i+3];
    vertices[i+3]=-(Math.round(201*value)*65536+Math.round(150*value)*256+Math.round(103*value));
    vertices[i+4]=0;
    surface[j*4+2]=31;
  }
  for(let j=0;j<hall.pos.length;j+=3) {
    vertices.push(...hall.pos.slice(j,j+3),-0xffffff,0,...hall.nrm.slice(j,j+3));
    const k=j/3*2;
    surface.push((hall.uv[k]-region[0])/paint.size[0],(hall.uv[k+1]-region[1])/paint.size[1],-1,0);
  }
  for(let j=0;j<vertices.length;j+=8)
    for(let k=0;k<3;k++)vertices[j+k]-=origin[k];
  for(const i of hall.idx)indices.push(i+base);
  const image=document.createElement('canvas');
  [image.width,image.height]=paint.size;
  const ctx=image.getContext('2d');
  const halves=await Promise.all(paint.files.map(async path=>createImageBitmap(await (await fetch(new URL(path,root))).blob())));
  halves.forEach((b,i)=>{ctx.drawImage(b,i*image.width/2,0);b.close()});
  return {vertices,indices,surface,image};
}
