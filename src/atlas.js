// The full scroll is long and narrow. Show a compressed east-west overview,
// then switch to equal ground scales for a closer look around a landmark.
import {names,places} from './stories.js';
import {trails} from './landscape.js';

const get=id=>document.getElementById(id);
export function bindAtlas(snapshot,walk) {
  const panel=get('atlas'),canvas=get('atlas-plan'),list=get('atlas-places');
  const zoom=get('atlas-zoom'),go=get('atlas-walk');
  let selected,local=false,here=false,data,pins=[];
  const buttons=places.map((id,index)=>{
    const b=document.createElement('button');
    b.type='button';
    b.innerHTML='<span>'+(index+1)+'</span>'+names[index];
    b.onclick=()=>{selected=index;here=false;draw()};
    list.prepend(b);
    return b;
  });
  function draw() {
    if(!panel.open) return;
    const {scene,city,x,z,blocks,decks,trunks,vehicles,route,mounted}=data;
    const stops=places.map(id=>city.locations.find(p=>p.id===id).home);
    const [cx,cz]=here?[x,z]:stops[selected];
    const w=canvas.clientWidth,h=canvas.clientHeight,ratio=Math.min(2,devicePixelRatio||1);
    canvas.width=w*ratio;canvas.height=h*ratio;
    const g=canvas.getContext('2d');
    g.scale(ratio,ratio);
    const scale=local?Math.min(w/3800,h/2650):(w-30)/38414;
    const vertical=local?scale:(h-20)/6250;
    const project=([u,v])=>[w/2+(u-(local?cx:19207))*scale,h/2-(v-(local?cz:630))*vertical];
    const path=(points,stroke,width,fill)=>{
      g.beginPath();
      for(const pt of points) g.lineTo(...project(pt));
      if(fill) {g.closePath();g.fillStyle=fill;g.fill()}
      if(stroke) {g.lineWidth=width;g.strokeStyle=stroke;g.stroke()}
    };
    const dot=([u,v],r,color)=>{
      g.beginPath();g.arc(u,v,r,0,Math.PI*2);g.fillStyle=color;g.fill();
    };
    g.lineJoin=g.lineCap='round';
    const {water,edges}=city.terrain;
    for(const river of [water,edges[2]]) {
      path(river,'#576e64',1.1,'#98af9d');
      g.save();g.clip();
      g.strokeStyle='#efe4bf80';g.lineWidth=.8;
      for(let i=0;i<w*h/380;i++) {
        const a=i*157.39%w,b=(i*43.5+Math.sin(i)*9)%h;
        g.beginPath();g.moveTo(a,b);g.quadraticCurveTo(a+6,b-1.6,a+14,b);g.stroke();
      }
      g.restore();
    }
    const roadWidth=local?Math.max(4,scale*133):Math.max(2,scale*175);
    for(const [ink,extra] of [['#b6925d',1.6],['#fff1cb',0]])
      for(const road of trails.city) path(road,ink,roadWidth+extra);
    for(const d of decks) path(d.poly,'#644a32',1,'#c78c5e');
    for(const pts of blocks) path(pts,'#68452b99',.6,'#90664b9c');
    for(const {root:[u,,v],r} of trunks) {
      const pos=project([u,v]);
      dot(pos,Math.max(1.6,r*scale*4),'#51603e9c');
      dot(pos,Math.max(.8,r*scale*2),'#b3aa6d');
    }
    if(route.length) {
      g.setLineDash([5,4]);path([[x,z],...route],'#8e3421',2.4);g.setLineDash([]);
    }
    if(local) for(const v of vehicles) {
      if(v.active || v.alpha<.4) continue;
      const p=project([v.x,v.z]);
      dot(p,4.5,'#fff2ce');dot(p,3.3,v.owner?'#aa701c':'#305b69');
    }
    pins=[];
    stops.forEach((p,i)=>{
      if(local && i!==selected) return;
      const [a,b]=project(p),active=i===selected;
      if(a<0 || a>w || b<0 || b>h) return;
      const py=Math.min(h-16,Math.max(16,b+(i%2?-1:1)*(w<550?30:38)));
      pins.push({x:a,y:py,i});
      const ink=active?'#a0351d':'#423022';
      g.beginPath();g.moveTo(a,b);g.lineTo(a,py);g.lineWidth=1.4;g.strokeStyle=ink;g.stroke();
      dot([a,b],3.5,ink);
      dot([a,py],active?14:12,'#fff1cb');dot([a,py],active?12.5:10.5,ink);
      g.textAlign='center';g.textBaseline='middle';g.font='bold 13px Georgia';
      g.fillStyle='#fff3cf';g.fillText(i+1,a,py+.8);
    });
    const pos=project([x,z]);
    dot(pos,11,'#b3362144');dot(pos,7.5,'#fff4cf');dot(pos,5.5,'#c3321d');
    buttons.forEach((b,i)=>{
      b.setAttribute('aria-pressed',String(i===selected));
      if(places[i]===scene) b.setAttribute('aria-current','location');
      else b.removeAttribute('aria-current');
    });
    zoom.textContent=local?'Full scroll':here?'Around me':'Look closer';
    go.hidden=mounted;
    go.textContent='Walk to '+names[selected];
    get('atlas-here').textContent=names[places.indexOf(scene)];
    get('atlas-key').textContent=local?'Gold · Ask owner     Blue · Available':'Select a numbered stop to explore';
    get('atlas-note').hidden=!mounted;
  }
  canvas.onclick=e=>{
    const r=canvas.getBoundingClientRect();
    const d=p=>Math.hypot(e.clientX-r.left-p.x,e.clientY-r.top-p.y);
    const pin=pins.sort((a,b)=>d(a)-d(b)).find(p=>d(p)<22);
    if(pin) {selected=pin.i;here=false;draw()}
  };
  zoom.onclick=()=>{local=!local;draw()};
  go.onclick=()=>{panel.close();walk(places[selected])};
  get('atlas-close').onclick=()=>panel.close();
  get('map-open').onclick=()=>{
    data=snapshot();
    if(!data) return;
    selected=places.indexOf(data.scene);local=false;here=true;
    panel.showModal();draw();
  };
  new ResizeObserver(draw).observe(canvas);
}
