import { neighbors } from './neighbors.js';
import { roles, storyScripts } from './stories.js';
import { teaRound, teaLines, teaStall, teaHost, teaNarration } from './tea.js';
import { loanLines } from './fleet.js';

// A role owns its own clips. Only the actual quest witnesses receive
// the extra lines for deliveries, trades and story chapters.
export const cast={}, scripts={}, people={};
for(const [scene,rows] of Object.entries(neighbors)) {
  const residents=people[scene]={};
  for(const [id,[name,seal,actor,...lines]] of Object.entries(rows)) {
    if(scripts[name]) throw Error('Duplicate speaker '+name);
    const [hello,,first,,second,again]=lines;
    residents[id]=[name,seal,...lines];
    cast[name]=actor;
    scripts[name]={hello,first,second,again};
  }
}
const {flask,thanks,ready,lid,ask,taste,carry,coin}=teaLines;
Object.assign(scripts[teaHost],teaNarration);
Object.assign(scripts.Boatman,{flask,thanks,ask,coin});
Object.assign(scripts['Tea seller'],{ready,lid,taste,carry});
scripts.Innkeeper.taste=scripts['Street vendor'].taste=taste;

storyScripts(scripts);

export function voice(scene,id) {
  return people[scene]?.[id];
}

const angle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const get=id=>document.getElementById(id);
const blend=(a,b,t)=>a+(b-a)*t;

export function conversations(scene,cam,porter,height,reduced,blocked,stop,walk,sound,dialogue,trip,loans,showTea,playerHeight=height) {
  const tea=teaRound(scene,walk,sound,trip);
  const prompt=get('talk'), label=get('talk-label'), mark=get('speaker-mark');
  const cycle=get('cycle-speaker');
  const panel=get('conversation'), words=get('speech'), choices=get('replies');
  const visits=trip.save.met??={};
  const met=new Set(visits[scene]), delays=new Map();
  let nearby=[], selected=null, active=null, lastTime=0, returning=null;
  const role=a=>voice(a.district||scene,a.npc);

  function option(text,fn,activity=false) {
    const button=document.createElement('button');
    if(activity) button.className='activity';
    button.type='button'; button.textContent=text;
    button.addEventListener('click',fn);
    choices.append(button);
  }
  function permission(v) {
    const [text,zh]=loanLines[v.owner];
    active.spoke=lastTime;
    active.duration=text.length*.055;
    words.textContent=text;
    dialogue.say(role(active)[0],{},text,zh);
    choices.replaceChildren();
    option(v.spec.enter+' · '+v.name,()=>{end();loans.take(v)},true);
    option('No, thank you',end);
    panel.scrollTop=0;
    choices.firstElementChild.focus({preventScroll:true});
  }
  function page(index,reply,next) {
    active.spoke=lastTime;
    const lines=role(active);
    const hello=tea.greeting(active.npc) ?? (met.has(active.npc)?lines[7]:lines[2]);
    words.textContent=reply ?? (index===2?hello:lines[index]);
    dialogue.say(lines[0],scripts[lines[0]],words.textContent);
    active.duration=Math.min(5,words.textContent.length*.055);
    choices.replaceChildren();
    if(showTea && (active.npc==='tea-host' || lines[0]==='Tea seller'))
      option('Watch Song tea making · 点茶',()=>{end();showTea()},true);
    trip.quest.offer(active.npc,option,line=>page(0,line),end);
    for(const v of loans?.list||[]) if(v.owner===active.npc && v.spec.scene===scene)
      option('May I borrow the '+v.name.toLowerCase()+'?',()=>permission(v),true);
    if(next!=null) option('Continue to '+roles[next],()=>{end();trip.follow(next)},true);
    const offer=()=>trip.log.menu(trip.index,active,option,(line,to)=>page(0,line,to));
    if(trip.preferred) offer();
    const actions=()=>tea.menu(active,lines[0],(text,fn)=>option(text,fn,true),line=>page(0,line),end);
    if(!index || tea.target===active.npc) actions();
    if(index) for(const i of [3,5]) if(i+1!==index) option(lines[i],()=>page(i+1));
    if(index && tea.target!==active.npc) actions();
    if(!trip.preferred) offer();
    if(!index) option('Ask a question',()=>page(2));
    if(index!==2 && scene==='bridge' && !tea.target) option('Watch the near miss',()=>{end();get('watch').click()});
    option('Farewell',end);
    panel.scrollTop=0;
    if(panel.open) choices.firstElementChild.focus({preventScroll:true});
  }
  function begin(target,loan=null) {
    if(!target || active) return;
    get('receipt').textContent='';
    stop();
    const {npc,pos}=target.actor,dx=pos[0]-porter.x,dz=pos[2]-porter.z;
    const separation=Math.hypot(dx,dz)||1;
    const side=Math.sign(dz*Math.sin(cam.yaw)+dx*Math.cos(cam.yaw))||1;
    // Look across their shoulders, favouring the speaker's face.
    const yaw=Math.atan2(side*dz-.37*dx,side*dx+.37*dz);
    const save={yaw:cam.yaw,pitch:cam.pitch,dist:cam.dist,focus:cam.focus,hx:porter.hx,hz:porter.hz};
    const eyeDelta=pos[1]+89*target.actor.scale-porter.y-playerHeight*.89;
    const gaze=Math.max(-.32,Math.min(.32,Math.atan2(eyeDelta,separation)));
    active={npc,pos,at:lastTime,save,yaw,separation,gaze,turn:target.actor.angle,remote:!!loan,district:loan?.spec.scene};
    porter.hx=dx/separation; porter.hz=dz/separation;
    returning=null;
    nearby=[]; selected=null; tea.update(false);
    prompt.hidden=mark.hidden=cycle.hidden=true;
    get('speaker').textContent=role(active)[0];
    get('speaker-seal').textContent=role(active)[1];
    document.body.classList.add('talking');
    if(loan) permission(loan);else page(2);
    panel.showModal();
    choices.firstElementChild.focus({preventScroll:true});
  }
  function end() {
    if(!active) return;
    const {npc,at,save,turn}=active;
    delays.set(npc,(delays.get(npc)||0)+lastTime-at);
    dialogue.stop();
    if(!active.remote && !met.has(npc)) {
      met.add(npc);
      visits[scene]=[...met];
      trip.persist();
    }
    returning=active.remote?null:{npc,turn};
    active=null;
    Object.assign(cam,{yaw:save.yaw,pitch:save.pitch,dist:save.dist,focus:save.focus,eff:undefined,snap:true});
    porter.hx=save.hx; porter.hz=save.hz;
    document.body.classList.remove('talking');
    panel.close();
  }
  function frame(dt,t) {
    lastTime=t;
    if(!active || active.remote) return;
    const {pos,yaw,separation}=active;
    const k=reduced?1:1-Math.exp(-dt*8);
    cam.yaw+=angle(yaw-cam.yaw)*k;
    cam.pitch=blend(cam.pitch,.19,k);
    const aspect=innerWidth/innerHeight;
    cam.dist=blend(cam.dist,Math.max(2.46*height,(separation+height*1.15)/(aspect*(aspect<1?.91:.68))),k);
    cam.focus=[blend(porter.x,pos[0],.58),blend(porter.y,pos[1],.58)+.42*height+.5*(playerHeight-height),blend(porter.z,pos[2],.58)];
  }
  function update(actors,view,show,dt) {
    if(active?.remote) return;
    if(active||returning) {
      const state=active||returning;
      const a=actors.find(a=>a.npc===state.npc);
      if(a) {
        const want=active?Math.atan2(porter.z-a.pos[2],porter.x-a.pos[0]):a.angle;
        state.turn+=angle(want-state.turn)*(reduced?1:1-Math.exp(-dt*9));
        const c=Math.cos(state.turn)*a.scale,s=Math.sin(state.turn)*a.scale;
        a.matrix[0]=c; a.matrix[2]=s; a.matrix[8]=-s; a.matrix[10]=c;
        a.angle=state.turn;
        if(active) {
          a.pose[0]=0; a.passing=0;
          const elapsed=lastTime-active.spoke;
          const speaking=dialogue.enabled?dialogue.playing:elapsed>=0 && elapsed<active.duration;
          a.speaking=true;
          a.cup=active.cup;
          const gesture=a.cup?1:speaking ? .42+.22*Math.sin(4*elapsed) : .08;
          active.reach=blend(active.reach||0,gesture,1-Math.exp(-dt*9));
          a.gesture=active.reach;
          a.expression=dialogue.enabled?dialogue.expression():speaking? .5+.37*Math.sin(elapsed*23)+.13*Math.sin(elapsed*37):0;
          a.look=-active.gaze-.12*Math.sin(Math.min(1,elapsed/.62)*Math.PI);
        }
        else if(Math.abs(angle(want-state.turn))<.01) returning=null;
      }
      if(active) {
        // A passer walking between the lens and the conversation can cover
        // a face entirely. Clear the triangle formed by both speakers and
        // the lens, keeping the rest of the crowd moving behind them.
        const [ex,,ez]=view.eye;
        for(const other of actors) {
          if(other===a || !other.pedestrian) continue;
          const [x,y,z]=other.pos;
          if(Math.abs(y-porter.y)>height*1.5) continue;
          for(const t of [0,.25,.5,.75,1]) {
            const dx=blend(porter.x,active.pos[0],t)-ex;
            const dz=blend(porter.z,active.pos[2],t)-ez;
            const reach=Math.hypot(dx,dz)||1;
            const depth=((x-ex)*dx+(z-ez)*dz)/reach;
            if(depth<0 || depth>reach+height*.22) continue;
            const gap=Math.abs((x-ex)*dz-(z-ez)*dx)/reach;
            if(gap<height*.59) other.alpha=Math.min(other.alpha,Math.max(0,(gap/height-.48)/.11));
          }
        }
        return;
      }
    }
    const m=view.vp;
    function project(x,y,z) {
      const w=m[3]*x+m[7]*y+m[11]*z+m[15];
      if(w<8) return null;
      return [(.5+.5*(m[0]*x+m[4]*y+m[8]*z+m[12])/w)*innerWidth,
        (.5-.5*(m[1]*x+m[5]*y+m[9]*z+m[13])/w)*innerHeight];
    }
    nearby=[];
    const atCounter=scene===teaStall.district &&
      Math.hypot(porter.x-teaStall.approach[0],porter.z-teaStall.approach[1])<height*.7;
    if(show) for(const a of actors) {
      if(!a.npc || !role(a) || a.alpha<.64) continue;
      const [x,y,z]=a.pos,d=Math.hypot(x-porter.x,z-porter.z);
      if(d>height*2.85 || d<height*.62 || Math.abs(y-porter.y)>height*.98) continue;
      const head=project(x,y+97*a.scale,z),foot=project(x,y,z);
      if(!head||!foot||head[0]<8||head[0]>innerWidth-8||head[1]<56||head[1]>innerHeight-130) continue;
      if(blocked(a.pos,view.eye)) continue;
      const r=Math.min(49,Math.max(14,(foot[1]-head[1])*.19));
      // Favour the stationary witnesses on the bridge over passing traffic.
      const passing=scene==='bridge' && a.npc.startsWith('passer-') ? height*.86 : 0;
      const priority=a.npc===trip.preferred?8:a.npc===tea.target?4:atCounter && a.npc===teaStall.id?2:0;
      nearby.push({actor:a,head,foot,r,d:d-priority*height+passing+Math.abs(head[0]/innerWidth-.5)*height});
    }
    nearby.sort((a,b)=>a.d-b.d);
    // Keep a manual selection while that person remains within reach.
    if(trip.moving || !nearby.some(p=>p.actor.npc===selected)) selected=null;
    present(show);
  }
  const current=()=>nearby.find(p=>p.actor.npc===selected) || nearby[0];
  function present(show) {
    const target=current();
    cycle.hidden=nearby.length<2;
    if(!cycle.hidden) {
      const n=nearby.indexOf(target);
      const text=(n+1)+'/'+nearby.length+' ›';
      if(cycle.textContent!==text) cycle.textContent=text;
    }
    tea.update(show,target?.actor.npc);
    trip.quest.nearby(target?.actor.npc);
    prompt.hidden=mark.hidden=!target;
    if(!target) return;
    const text='Talk · '+role(target.actor)[0];
    if(label.textContent!==text) label.textContent=text;
    mark.style.transform='translate('+target.head[0]+'px,'+(target.head[1]-9)+'px)';
  }
  cycle.onclick=()=>{
    if(nearby.length<2) return;
    const i=nearby.indexOf(current());
    selected=nearby[(i+1)%nearby.length].actor.npc;
    present(true);
  };
  prompt.onclick=mark.onclick=()=>begin(current());
  panel.oncancel=e=>{e.preventDefault();end()};
  get('bye').onclick=end;
  return {
    frame,update,
    request(v) {
      const target=v.spec.scene===scene && nearby.find(p=>p.actor.npc===v.owner);
      if(target) {begin(target);permission(v)}
      else begin({actor:{npc:v.owner,pos:[v.x,v.y,v.z],angle:v.angle,scale:1}},v);
    },
    get errand(){return tea.target},
    get carrying(){return tea.carrying},
    get open(){return !!active},
    get look(){return active?.gaze},
    paused:id=>active?.npc===id,
    time:(id,t)=>(active?.npc===id?active.at:t)-(delays.get(id)||0),
    tap(x,y) {
      // In a listening crowd several projected bodies overlap. Honour
      // the tapped figure even if a different person has the talk prompt.
      let target,best=Infinity;
      for(const person of nearby) {
        const {head,foot,r}=person;
        if(y<head[1]-r || y>foot[1]+4) continue;
        const t=Math.max(0,Math.min(1,(y-head[1])/Math.max(1,foot[1]-head[1])));
        const dx=Math.abs(x-blend(head[0],foot[0],t));
        const score=dx/r+.18*t;
        if(dx<r && score<best) {best=score;target=person}
      }
      if(target) begin(target);
      return !!target;
    },
    talk(){begin(current())}
  };
}
