import {names,residents,roles} from './stories.js';
import {chapters,premise,ending} from './letter.js';
import {tileIndex,paintedRegion} from './compare.js';

const get=id=>document.getElementById(id);
const count=chapters.length;
const inside=([l,t,r,b],x,y)=>x>=l && x<=r && y>=t && y<=b;
const center=([l,t,r,b])=>[(l+r)/2,(t+b)/2];
function button(text,action,primary=false) {
  const b=document.createElement('button');
  b.type='button'; b.textContent=text; b.onclick=action;
  if(primary) b.className='vermilion';
  return b;
}

async function painting(index,chapter,width) {
  const [x,y,w]=chapter.crop;
  return paintedRegion(index,x,y,w,w*.6,width);
}

// The main story has its own progress. Older journals and the optional
// delivery, tea and boat stories keep their own flags and coin balances.
export function brushCase(save,persist,location,follow,stop) {
  const state=save.brush??={step:0,started:false,heard:false,crowd:false,delivered:false};
  const book=get('journal'), panel=get('case'), openButton=get('story-open');
  const ready=()=>state.heard && state.step===location();
  const next=()=>ready()?'Search the painting':'Find '+roles[state.step];
  let renderId=0,atWitness=false;
  function nearby(npc) {
    const here=state.started && state.step<count && location()===state.step && npc===residents[state.step];
    if(here!==atWitness) {atWitness=here;refresh()}
  }
  function refresh() {
    const title=state.delivered?'View keepsake':state.step===count?'Deliver the case':
      !state.started?'Play story':atWitness && !state.heard?'Talk · '+roles[state.step]:next();
    openButton.textContent=state.started && state.step<count ? (state.step+1)+'/7 · '+title : title;
    get('story-card').querySelector('small').textContent=state.step+' of 7 seals · '+title;
  }
  function commit() {atWitness=false;persist();refresh()}
  function walk() {
    if(!state.started) {state.started=true;commit()}
    if(ready()) search();
    else follow(state.step);
  }
  function frame(title,kicker) {
    renderId++;
    get('travel').hidden=true; panel.hidden=false;
    book.classList.add('playing-story');
    get('journal-title').textContent=title;
    panel.innerHTML='<div class="marks"></div><div class="chapter"></div><section></section><div class="quest-actions"></div>';
    panel.querySelector('.chapter').textContent=kicker;
    const marks=panel.querySelector('.marks');
    marks.setAttribute('aria-label',state.step+' of 7 seals');
    chapters.forEach(({seal,landmark},i)=>{
      const mark=document.createElement('span');
      mark.title=i<state.step?landmark:names[i];
      mark.textContent=i<state.step?seal:i+1;
      mark.className=i<state.step?'stamped':i===state.step?'current':'';
      marks.append(mark);
    });
    if(!book.open) book.showModal();
    book.scrollTop=0;
    return [panel.querySelector('section'),panel.querySelector('.quest-actions')];
  }
  function open() {
    stop();
    if(state.delivered) return album();
    if(state.step===count) return handover();
    const i=state.step,c=chapters[i];
    if(ready()) return search();
    const [body,actions]=frame('The brush case',state.started?'Mark '+(i+1)+' · '+names[i]:'A story in seven seals · Bianjing');
    body.innerHTML='<div class="story-art"><span lang="zh">筆</span></div><p></p><p class="small"></p>';
    const banner=body.querySelector('.story-art');
    tileIndex().then(index=>painting(index,chapters[state.started?i:3],1200)).then(art=>{
      art.setAttribute('aria-hidden','true');
      banner.prepend(art);
    }).catch(()=>{}); // The miniature scroll remains visible offline.
    body.querySelector('p').textContent=state.started ? (i?chapters[i-1][i===4 && state.crowd?'alternate':'found']:premise) : premise;
    body.querySelector('.small').textContent=state.started ?
      'Meet the '+roles[i].toLowerCase()+' at '+names[i]+'. Choose “Show the brush case” when you talk.':
      'Follow the porter in 3D. Talk to witnesses, then find their clues in the original painting. Each discovery adds a seal to your map.';
    actions.append(button(state.started?next():'Begin · Find the drover',walk,true),button('Explore freely',()=>book.close()));
  }
  function offer(npc,option,reply,end) {
    const i=state.step;
    if(!state.started || i>=count || i!==location() || npc!==residents[i]) return;
    if(state.heard) option('Search the painting',()=>{end();open()},true);
    option(state.heard?'Hear the clue again':'Show the brush case',()=>{
      state.heard=true;commit();reply(chapters[i].line);
    },true);
  }
  async function search() {
    const i=state.step,c=chapters[i];
    const [body,actions]=frame(c.title,'Mark '+(i+1)+' · '+names[i]+' · Original scroll');
    const id=renderId;
    body.innerHTML='<p class="task"></p><div class="painting-window"><div class="fragment"></div></div><p class="feedback" role="status">Unrolling the painting…</p>';
    const task=body.querySelector('.task'),field=body.querySelector('.fragment'),feedback=body.querySelector('.feedback');
    task.textContent=c.task;
    let art;
    try { art=await painting(await tileIndex(),c,1080); }
    catch {
      if(id!==renderId) return;
      feedback.textContent='The painting could not be loaded. Your place is saved.';
      actions.append(button('Try again',search,true));
      return;
    }
    if(id!==renderId || !book.open) return;
    field.append(art);
    art.setAttribute('aria-label',names[i]+' in the original handscroll');
    feedback.textContent=c.answers?'Study the painting, then choose below.':'Tap the painting or use the arrow keys and Enter.';
    function ring(x,y,kind) {
      const el=document.createElement('span');
      el.className='ink-ring '+kind;
      el.style.left=x+'%';el.style.top=y+'%';
      field.append(el);
      return el;
    }
    function hint() {
      feedback.textContent=c.hint;
      if(field.querySelector('.suggest')) return;
      ring(...center(c.target),'suggest');
      if(c.other) ring(...center(c.other),'suggest');
    }
    function answer(ok,choice=false) {
      if(i!==state.step || id!==renderId) return;
      if(!ok) {
        feedback.textContent='Look again. '+c.hint;
        return;
      }
      if(c.other) state.crowd=choice;
      state.step++;state.heard=false;commit();
      field.classList.remove('large');
      field.querySelectorAll('span').forEach(el=>el.remove());
      art.onclick=art.onkeydown=null;art.removeAttribute('tabindex');
      ring(...center(choice?c.other:c.target),'found');
      const mark=panel.querySelectorAll('.marks span')[i];
      mark.classList.add('imprint');
      mark.textContent=c.seal; mark.classList.replace('current','stamped');
      mark.title=c.landmark;
      panel.querySelector('.marks').setAttribute('aria-label',state.step+' of 7 seals');
      task.textContent='Seal '+state.step+' of 7 · '+c.landmark;
      feedback.classList.add('discovery');
      feedback.textContent=choice?c.alternate:c.found;
      actions.replaceChildren();
      const proceed=state.step===count?button('Meet Mei',handover,true):
        button('Find '+roles[state.step]+' · '+names[state.step],walk,true);
      actions.append(proceed,button('Return to the street',()=>book.close()));
      proceed.focus({preventScroll:true});
      proceed.scrollIntoView({block:'nearest'});
    }
    if(c.answers) {
      c.answers.forEach((text,n)=>actions.append(button(text,()=>answer(n===c.correct))));
    } else {
      function tap(x,y) {
        const crowd=!!c.other && inside(c.other,x,y);
        const ok=crowd || inside(c.target,x,y);
        if(!ok) {
          const miss=ring(x,y,'miss');
          setTimeout(()=>miss.remove(),650);
        }
        answer(ok,crowd);
      }
      art.tabIndex=0;
      art.onclick=e=>{
        const rect=art.getBoundingClientRect();
        tap((e.clientX-rect.left)*100/rect.width,(e.clientY-rect.top)*100/rect.height);
      };
      let x=50,y=50,cursor;
      art.onkeydown=e=>{
        if(e.key==='Enter' || e.key===' ') {e.preventDefault();tap(x,y);return}
        const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];
        if(!dir) return;
        e.preventDefault();cursor?.remove();
        x=Math.min(99,Math.max(1,x+dir[0]*3));y=Math.min(99,Math.max(1,y+dir[1]*3));
        cursor=ring(x,y,'cursor');
      };
    }
    actions.append(button('Hint',hint));
    const zoom=button('Enlarge',()=>{
      const large=field.classList.toggle('large');
      zoom.textContent=large?'Fit painting':'Enlarge';
      zoom.setAttribute('aria-pressed',String(large));
    });
    actions.append(zoom);
  }
  function handover() {
    if(location()!==count-1) {
      const [body,actions]=frame('The last delivery','Seven seals · Return to the well');
      body.textContent='The water carrier has found Mei. Bring the case to the well.';
      actions.append(button('Walk to the well',()=>follow(count-1),true));
      return;
    }
    const [body,actions]=frame('A knock at the window','Seven seals · Dr. Zhao’s well');
    body.innerHTML='<p>Mei reaches for the case, then draws back her ink-stained hands. “All this way from the charcoal road? What did my father send?”</p>';
    actions.append(button('Place the case in her hands',()=>{
      if(state.delivered) return;
      state.delivered=true;commit();album();
    },true));
  }
  async function album() {
    const [body,actions]=frame('A painter’s first gift','Complete · Seven seals collected');
    const id=renderId;
    const p=document.createElement('p');p.textContent=ending(state.crowd);body.append(p);
    const download=button('Preparing map…',()=>{},true);download.disabled=true;
    actions.append(download,button('Explore freely',()=>book.close()),button('Play again',()=>{
      actions.replaceChildren(button('Restart this story',()=>{
        Object.assign(state,{step:0,started:false,heard:false,crowd:false,delivered:false});commit();open();
      },true),button('Keep my map',album));
    }));
    try {
      const map=await keepsake(state.crowd);
      if(id!==renderId) return;
      body.prepend(map);
      download.disabled=false;download.textContent='Save map · PNG';
      download.onclick=()=>{
        const a=document.createElement('a');
        a.download='Mei-'+(state.crowd?'bridge':'boat')+'.png';
        a.href=map.toDataURL();a.click();
      };
    } catch {
      download.disabled=false;download.textContent='Retry map';download.onclick=album;
    }
  }
  get('story-card').onclick=open;
  openButton.onclick=()=>atWitness && !state.heard && !get('talk').hidden ? get('talk').click() : open();
  return {refresh,open,offer,nearby,get carrying(){return state.started && !state.delivered}};
}

// The keepsake uses the player's actual choice at Rainbow Bridge.
// Like the original scroll, the itinerary begins on the right.
async function keepsake(crowd) {
  const index=await tileIndex();
  const canvas=document.createElement('canvas');
  canvas.width=1750;canvas.height=700;canvas.className='keepsake';
  canvas.setAttribute('aria-label','Mei’s seven landmarks, starting on the right');
  const g=canvas.getContext('2d');
  g.fillStyle='#ecd8b2';g.fillRect(0,0,1750,700);
  g.strokeStyle='#9f7748';g.lineWidth=3;g.strokeRect(20,20,1710,660);
  g.fillStyle='#39281e';g.font='55px Georgia,serif';g.fillText('The brush case',65,100);
  g.textAlign='right';g.fillStyle='#794124';g.font='31px Georgia,serif';
  g.fillText('Mei’s map   ·   Along the River   ←   Begin at the right',1684,96);
  for(let i=0;i<count;i++) {
    const c=chapters[i], art=await painting(index,c,960);
    const [px,py]=center(i===3 && crowd?c.other:c.target);
    const x=1460-i*232, sx=Math.max(0,Math.min(630,px*9.6-165));
    const sy=Math.max(0,Math.min(112,py*5.76-232));
    g.drawImage(art,sx,sy,330,464,x,142,222,312);
    g.textAlign='center';g.fillStyle='#a13522';g.fillRect(x+78,416,66,66);
    g.fillStyle='#fff2d8';g.font='44px serif';g.fillText(c.seal,x+111,466);
    g.fillStyle='#39281e';g.font='25px Georgia,serif';
    g.fillText(i===3?(crowd?'Bridge crowd':'Boat crew'):c.landmark,x+111,531);
  }
  g.font='italic 32px Georgia,serif';
  g.fillText('“For my daughter Mei, painter.”   ·   Old Shen',875,624);
  return canvas;
}
