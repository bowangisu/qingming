import {places,names,residents,roles,tales,journal} from './stories.js';
import {brushCase} from './quest.js';
import {lanes,detour} from './routes.js';

const get=id=>document.getElementById(id);
const distance=(p,q)=>Math.hypot(p.x-q[0],p.z-q[1]);
const key='qingming-journey-1';
export function journey(porter,cam,ground,cross,stop,face) {
  const book=get('journal'), status=get('guidance'), entries=get('districts'), stories=get('tales');
  let save={coins:2,steps:[0,0],branch:[false,false],visits:[],stage:'idle',tasted:false};
  try { Object.assign(save,JSON.parse(sessionStorage.getItem(key))); } catch {}
  const persist=()=>{try {sessionStorage.setItem(key,JSON.stringify(save));}catch{}};
  let index,road,contact,city,bodyHeight,destination=null,queue=[],returnSide=null,heading=null,following=false;
  const quest=brushCase(save,persist,()=>index,to=>go(to,true,true),()=>{stop();cancel()});
  const signs=[get('back-road'),get('onward')];
  const log=journal(save,(i,done)=>{
    persist();
    get('receipt').textContent=done?tales[i].title+' · Complete · +'+(i?1:2)+' coins':'Next · '+log.current(i)[1]+' at '+names[log.current(i)[0]];
  });
  let anchor,delay=0,visit=null;
  function cancel(keepSpeaker=false) {
    anchor=null;delay=0;visit=null;
    queue=[]; destination=null; if(!keepSpeaker) heading=null; following=false;
    status.hidden=true;
  }
  function plan() {
    const local=destination===index;
    const stop=city?.find(p=>p.id===places[destination]);
    const target=stop ? following ? road.beside(stop.contact,bodyHeight) : stop.home : local ? following ? road.beside(contact,bodyHeight) : road.home : road.ends[Number(destination>index)];
    queue=road.path([porter.x,porter.z],visit?.approach??target);
    status.textContent='Walking to '+(visit?.label??(following?roles[destination]:names[destination]))+'  ·  Stop';
    status.hidden=false;
  }
  function go(to,story=false,resume=false,guest=null) {
    if(book.open) book.close();
    stop(); cancel();
    if(to!==index) returnSide=null;
    destination=to; following=story; visit=guest;
    cam.pTarget=1; cam.held=false; cam.focus=null; cam.dist=Math.min(cam.dist,820);
    // A player entering the story halfway along the scroll can reach the
    // first witness without retracing several unrelated districts.
    if(resume && !city?.some(p=>p.id===places[to]) && Math.abs(to-index)>1) cross(places[to],Number(to<index));
    else plan();
  }
  function drawBook() {
    get('case').hidden=true; get('travel').hidden=false;
    book.classList.remove('playing-story');
    get('journal-title').textContent='A porter’s journey';
    quest.refresh();
    entries.replaceChildren(); stories.replaceChildren();
    get('balance').textContent=save.coins+' coins'+(save.stage==='back'?' · Tea flask':'')+
      (save.steps[0]>0 && save.steps[0]<6?' · '+(save.steps[0]<3?'Half tally':'Matched tally'):'');
    places.forEach((id,i)=>{
      const b=document.createElement('button'); b.type='button';
      b.innerHTML='<img alt="" src="assets/world/'+id+'/thumb.webp"><span>'+names[i]+'</span><small></small>';
      b.querySelector('small').textContent=i===index?'You are here':save.visits.includes(i)?'Walk back':'Walk here';
      if(i===index) b.setAttribute('aria-current','step');
      b.onclick=()=>go(i);
      entries.append(b);
    });
    tales.forEach(({title,seal,stages},i)=>{
      const step=log.current(i),card=document.createElement('section');
      card.innerHTML='<span class="seal">'+seal+'</span><div><h3>'+title+'</h3><p></p></div>';
      card.querySelector('p').textContent=step ?
        (save.steps[i]+1)+' / '+stages.length+' · '+step[1]+' · '+names[step[0]]:
        i===0?'Delivered by '+(save.branch[i]?'cart':'pack animal')+' · +2 coins':
          'You credited the '+(save.branch[i]?'crew':'crowd')+' · +1 coin';
      if(step) {
        const walk=document.createElement('button');
        walk.textContent='Find '+roles[step[0]];
        walk.onclick=()=>go(step[0],true);
        card.append(walk);
      }
      stories.append(card);
    });
  }
  get('journey').onclick=()=>{stop();cancel();drawBook();book.showModal()};
  get('close-book').onclick=()=>book.close();
  status.onclick=()=>{cancel();stop()};
  signs.forEach((b,i)=>b.onclick=()=>go(index+i*2-1));
  return {
    save,persist,cancel,log,quest,walkTo:id=>{if(places.includes(id)) go(places.indexOf(id))},follow:to=>go(to,true),
    visit:guest=>go(places.indexOf(guest.district),false,false,guest),
    get index(){return index},
    get moving(){return destination!==null},
    get preferred(){return heading},
    get home(){return city?.find(p=>p.id===places[index])?.home || road.home},
    get ends(){return road.ends},
    get path(){return queue},
    enter(id) {
      const here=city.find(p=>p.id===id);
      index=places.indexOf(id);contact=here.contact;
      if(!save.visits.includes(index)) save.visits.push(index);
      persist();quest.refresh();
      get('journey-count').textContent=(index+1)+' / 7';
      signs.forEach((b,i)=>{b.hidden=true;b.textContent='↗ '+(names[index+i*2-1]||'')});
    },
    setup(id,position,height,side,locations) {
      city=locations;
      index=places.indexOf(id);
      contact=position; bodyHeight=height;
      road=lanes(index,[porter.x,porter.z],ground,!!city);

      returnSide=side;
      if(side!=null) {
        const [x,z]=road.ends[side];
        Object.assign(porter,{x,z,y:ground(x,z),vx:0,vz:0,target:null});
        const angle=Math.atan2(road.home[1]-z,road.home[0]-x);
        porter.hx=Math.cos(angle); porter.hz=Math.sin(angle);
        cam.yaw=angle-Math.PI/2; cam.pitch=.38; cam.dist=height*6.3;
        cam.p=cam.pTarget=1; cam.snap=true; cam.eff=undefined;
        if(destination===null) destination=index;
        plan();
      }
      if(!save.visits.includes(index)) save.visits.push(index);
      persist();
      quest.refresh();
      get('journey-count').textContent=(index+1)+' / 7';
      signs.forEach((b,i)=>{b.hidden=true;b.textContent='↗ '+(names[index+i*2-1]||'')});
    },
    project(view,show) {
      signs.forEach((b,i)=>{
        const pt=road.ends[i];
        if(city || !show || !pt || returnSide===i || distance(porter,pt)>1150) { b.hidden=true; return; }
        const [x,z]=pt,y=ground(x,z)+105,m=view.vp;
        const w=m[3]*x+m[7]*y+m[11]*z+m[15];
        const u=(.5+.5*(m[0]*x+m[4]*y+m[8]*z+m[12])/w)*innerWidth;
        const v=(.5-.5*(m[1]*x+m[5]*y+m[9]*z+m[13])/w)*innerHeight;
        b.hidden=w<1 || u<70 || u>innerWidth-70 || v<115 || v>innerHeight-148;
        if(!b.hidden) b.style.transform='translate('+u+'px,'+v+'px) translate(-50%,-50%)';
      });
    },
    steer(dt,manual,bodies) {
      if(manual) cancel();
      if(returnSide!=null && distance(porter,road.ends[returnSide])>112) returnSide=null;
      for(const [i,p] of road.ends.entries()) {
        if(city || !p || returnSide===i || distance(porter,p)>52) continue;
        const dir=i*2-1;
        if(destination!==null && Math.sign(destination-index)!==dir) continue;
        queue=[]; status.hidden=true;
        cross(places[index+dir],1-i);
        return [0,0];
      }
      if(destination===null) return null;
      while(queue.length && distance(porter,queue[0])<1) queue.shift();
      if(city && queue.length) {
        if(!anchor || distance(porter,anchor)>24) { anchor=[porter.x,porter.z];delay=0; }
        else if((delay+=dt)>.52) {
          if(queue.length===1 && distance(porter,queue[0])<32) queue.shift();
          else detour(porter,queue,bodies,ground);
          delay=0;
        }
      }
      if(!queue.length) {
        const meet=following, guest=visit;
        cancel();
        porter.vx=porter.vz=0;
        if(guest) { heading=guest.id; face(guest.pos); }
        else if(meet) { heading=residents[index]; face(contact); }
        return [0,0];
      }
      const [x,z]=queue[0],d=distance(porter,queue[0]);
      const dx=(x-porter.x)/d,dz=(z-porter.z)/d;
      const yaw=Math.atan2(-dx,dz)-cam.yaw;
      cam.yaw+=Math.atan2(Math.sin(yaw),Math.cos(yaw))*Math.min(1,dt*3);
      cam.pitch=.41;
      const speed=Math.min(144,d/Math.max(dt,.00001));
      porter.vx=dx*speed; porter.vz=dz*speed;
      return [porter.vx/80,porter.vz/80];
    }
  };
}
