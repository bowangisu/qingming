// Source rectangles are always in master-scan pixels. Use the original annotations
// for people, since their positions in the animated scene change as they walk.
import {neighbors} from './neighbors.js';

function bounds(points) {
  const x=points.map(p=>p[0]),y=points.map(p=>p[1]);
  return [Math.min(...x),Math.min(...y),Math.max(...x),Math.max(...y)];
}
function title(id) {
  return id.replaceAll('-',' ').replace(/^./,s=>s.toUpperCase());
}
export function catalogue(id,s,world,life,actors) {
  const items=[];
  const add=(group,key,name,box,center,size,notes='')=>{
    if(!center?.every(Number.isFinite) || !box.every(Number.isFinite) || !Number.isFinite(size)) return;
    items.push({group,key,name,box,center,size,notes});
  };
  const arch='Architecture', traffic='Boats', figures='People and street life';
  if(world.bridge) {
    const sh=world.bridge.sh;
    add(arch,'bridge','Rainbow Bridge',bounds(life.bridge.poly),sh.at(sh.L/2,sh.W/2,230),1380);
    add(traffic,'boat','Grain boat at the arch',bounds(life.boat.poly),[world.boat.mid[0],146,world.boat.mid[2]],1160);
  }
  for(const m of s.models) {
    if(!m.pos.length || !m.uv.length) continue;
    const center=[],span=[];
    for(let axis=0;axis<3;axis++) {
      const a=m.pos.filter((_,i)=>i%3===axis),lo=Math.min(...a),hi=Math.max(...a);
      center.push((lo+hi)/2);span.push(hi-lo);
    }
    const uv=[];
    for(let i=0;i<m.uv.length;i+=2)
      if(m.uv[i]>s.region[0]-500 && m.uv[i]<s.region[2]+500) uv.push(m.uv.slice(i,i+2));
    if(uv.length) add(arch,m.id,title(m.id),bounds(uv),center,Math.max(95,Math.hypot(span[0],span[2]),span[1]*1.2));
  }
  for(const b of world.boats) {
    const row=life.boats?.find(r=>r.id===b.spec.id);
    if(!row) continue;
    const box=bounds([...row.waterline,...row.gunwale]);
    box[1]-=row.cabin?130:40;
    add(traffic,row.id,title(row.id),box,[b.mid[0],65,b.mid[2]],Math.max(200,box[2]-box[0])*1.25);
  }
  function person(key,box) {
    const actor=actors.find(a=>a.source===key || a.npc===key);
    if(!actor) return;
    const [x,y,z]=actor.pos, boat=['grain','barge'].includes(actor.key);
    const scale=actor.scale;
    const label=neighbors[id]?.[key]?.[0] ?? title(key);
    if(actor.mount) {
      // The whole animal, including ears, baggage and any rider, in profile.
      const tall=actor.key==='camel'||actor.key==='rider';
      const center=[x+8*actor.matrix[0],y+(tall?77:61)*scale,z+8*actor.matrix[2]];
      add(figures,key,label,box,center,(tall?201:176)*scale);
      return;
    }
    add(boat?traffic:figures,key,label,box,[x,y+(boat?105:54)*scale,z],Math.max(158,actor.sw*1.6)*scale);
  }
  for(const t of life.standees||[]) if(t.poly) person(t.id,bounds(t.poly));
  if(id==='end') {
    person('mother',[1473,709,1601,901]);
    person('aunt',[1539,700,1657,903]);
  }
  for(const group of life.people||[]) {
    const people=s.people.filter(p=>p.group===group.id);
    group.heads.forEach(([u,v])=>{
      const original=people.find(p=>p.u===u);
      if(original) person(original.sprite,[u-36,v-20,u+36,v+99]);
    });
  }
  return items;
}

const $=id=>document.getElementById(id);
export const tileIndex=()=>fetch('assets/tiles/tiles.json').then(r=>r.json());
async function original(index,box,ratio,zoom) {
  const [a,b,c,d]=box;
  const w=Math.min(index.master.width,Math.max(100,c-a,(d-b)*ratio)*1.2/zoom);
  const h=w/ratio, x=Math.max(0,Math.min(index.master.width-w,(a+c-w)/2));
  const y=h>1800?(1800-h)/2:Math.max(0,Math.min(1800-h,(b+d-h)/2));
  return paintedRegion(index,x,y,w,h);
}

export async function paintedRegion(index,x,y,w,h,width=960) {
  const tiles=index.levels[0].tiles.filter(t=>t.x1>x && t.x0<x+w);
  const page=document.createElement('canvas');
  page.width=width;page.height=Math.round(width*h/w);
  const ctx=page.getContext('2d');
  ctx.fillStyle='#d8bd8b';ctx.fillRect(0,0,page.width,page.height);
  const scale=page.width/w;
  await Promise.all(tiles.map(async tile=>{
    const img=new Image();
    img.src='assets/tiles/'+tile.file;
    await img.decode();
    const width=tile.x1-tile.x0;
    ctx.drawImage(img,tile.x0-tile.ax,0,width,img.height,(tile.x0-x)*scale,-y*scale,width*scale,img.height*scale);
  }));
  return page;
}

export function comparison(getItems,capture,stop) {
  const panel=$('comparison'),select=$('subject'),message=$('compare-note'),scan=$('scan'),model=$('model');
  let items=[],index,serial=0,picking=false;
  const wipe=$('wipe'),split=$('split'),pair=panel.querySelector('.pair');
  function slide(on) {
    pair.classList.toggle('sliding',on);
    wipe.setAttribute('aria-pressed',String(on));
    wipe.textContent=on?'Side by side':'Slide to compare';
    split.hidden=!on;
    pair.style.setProperty('--split',split.value+'%');
  }
  wipe.onclick=()=>slide(split.hidden);
  split.oninput=()=>pair.style.setProperty('--split',split.value+'%');
  panel.addEventListener('close',()=>{serial++;slide(false)});
  function pick(active) {
    picking=active;
    $('pick-hint').textContent='Tap a person, boat or building · Cancel';
    $('pick-hint').hidden=!active;
    document.body.classList.toggle('picking',active);
  }
  async function show() {
    const item=items[select.selectedIndex],id=++serial;
    if(!item) return;
    wipe.hidden=!item.survey;
    if(wipe.hidden) slide(false);
    const zoom=Number($('magnify').value);
    message.textContent='Loading the painted detail…';
    scan.style.opacity=0;
    try {
      await capture(item,model,zoom,()=>serial===id);
      if(serial!==id) return;
      index??=await tileIndex();
      const [x,y]=item.box;
      const width=item.size/zoom;
      const detail=item.survey ? await paintedRegion(index,x+(item.size-width)/2,y+(item.size-width)*.4,width,width*.8)
        : await original(index,item.box,model.width/model.height,zoom);
      if(serial!==id) return;
      scan.getContext('2d').drawImage(detail,0,0);
      scan.style.opacity=1;
      const cm=(38414-(item.box[0]+item.box[2])/2)*528.7/38414;
      message.textContent=item.survey?'Same scroll coordinates · '+Math.round(x+(item.size-width)/2)+'–'+Math.round(x+(item.size+width)/2)+' px · Depth and hidden walls are inferred.':cm.toFixed(1)+' cm from the right edge · The 3D view interprets scale, colour and hidden surfaces.';
    } catch {
      if(serial===id) message.textContent='Could not load the original. Select another detail or try again.';
    }
  }
  async function open(subject) {
    pick(false); stop();
    try { items=await getItems(); }
    catch {
      message.textContent='Could not load the scroll index. Close and try again.';
      panel.showModal();
      return;
    }
    const groups=new Map();
    select.replaceChildren();
    for(const item of items) {
      if(!groups.has(item.group)) {
        const g=document.createElement('optgroup');
        g.label=item.group;select.append(g);groups.set(item.group,g);
      }
      const option=new Option(item.name,item.key);
      groups.get(item.group).append(option);
    }
    items=Array.from(select.options,o=>items.find(i=>i.key===o.value));
    select.selectedIndex=Math.max(0,items.findIndex(i=>i.key===subject));
    $('magnify').value=1;
    if(!panel.open) panel.showModal();
    show();
  }
  $('compare').onclick=()=>open();
  $('close-compare').onclick=()=>panel.close();
  $('pick').onclick=()=>{panel.close();pick(true)};
  $('pick-hint').onclick=()=>pick(false);
  select.onchange=()=>{ $('magnify').value=1; show(); };
  $('magnify').oninput=show;
  for(const [button,n] of [['earlier',-1],['later',1]]) $(button).onclick=()=>{
    select.selectedIndex=(select.selectedIndex+n+items.length)%items.length;
    select.onchange();
  };
  window.addEventListener('keydown',e=>{ if(e.key==='Escape') pick(false); });
  return {open,get picking(){return picking},tap(x,y,project) {
    if(!picking) return false;
    let best,score=Infinity;
    for(const item of items) {
      if(item.survey) continue;
      const [u,v,r]=project(item);
      if(r<=0) continue;
      const d=Math.hypot(u-x,v-y);
      if(d>Math.max(27,r)) continue;
      const s=d/Math.max(22,r)+Math.min(r,800)*.0012;
      if(s<score){score=s;best=item}
    }
    if(best) open(best.key);
    else $('pick-hint').textContent='Tap closer to a subject · Cancel';
    return true;
  }};
}
