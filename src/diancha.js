import {teaHost,teaNarration} from './tea.js';
import {mandarin} from './mandarin.js';

// A condensed demonstration, followed by an optional timed foam challenge.
export const steps=[
  [0,'点茶','Tea on Tavern Street','welcome'],
  [4,'碾茶','Grind the cake','grind'],
  [9,'温盏','Warm the bowl','warm'],
  [13,'罗茶','Sift the tea','sift'],
  [18.5,'调膏','Mix a paste','paste'],
  [23.8,'击拂','Whisk the tea','whisk'],
  [32.3,'奉茶','Offer the bowl','serve'],
  [39,'品茗','A bowl of spring','enjoy']
];
const garments=[
  ['Tea host','茶娘','A straight-front beizi opens over a light inner shirt and a pleated skirt. Narrow cuffs leave the hands free to whisk.'],
  ['Merchant','商贾','A long round-collared robe with a band above the hem. The folded black headcloth has short trailing ends.'],
  ['Visitor','游人','A blue beizi falls open over a blush shirt. Watch the two silk ties swing across the pleated skirt.'],
  ['Porter','担夫','A short crossed jacket, bound calves and straw-coloured shoes keep the legs free beneath a loaded pole.'],
  ['Dockhand','脚夫','A tied headcloth and short jacket leave the trousers visible. Compare the hem with the merchant’s long robe.'],
  ['Scholar','书生','A jade-green outer robe frames an ivory crossed collar. The long sleeves hang in folds below the hands.']
];
const $=id=>document.getElementById(id);
export function diancha(speech,sound,reduced) {
  const panel=$('diancha'),canvas=$('tea-scene'),play=$('tea-play'),join=$('tea-join'),tap=$('tea-stroke');
  const progress=$('tea-progress'),voice=$('tea-voice'),lang=$('tea-lang'),meter=$('tea-foam');
  let request=0,outfit,draw,pending,frameId,previous,t,phase,paused,practice,strokes,energy,lastTap,lastX,lastFx;
  let zh=$('voice-language').value==='zh',spoken=speech.enabled;
  function cue() {
    if(practice && phase===5)return 'practice';
    if(practice && phase>=6)return strokes>=16?'winning':'broken';
    return steps[phase][3];
  }
  function say() {
    if(spoken && (!paused || phase===7))
      speech.narrate(teaHost,cue(),zh?'zh':'en');
  }
  function labels() {
    $('tea-sound').textContent=sound.on?'Sound on':'Sound off';
    $('tea-sound').setAttribute('aria-pressed',String(sound.on));
    voice.textContent=spoken?'Voice on':'Voice off';
    voice.setAttribute('aria-pressed',String(spoken));
    lang.textContent=zh?'English':'中文';
    play.textContent=t>=39?'Replay':paused?'Play':'Pause';
    join.textContent=t>=39?'Try whisking':practice?'Watch instead':'Join the whisking';
    join.hidden=t>=23.8 && t<39;
    join.setAttribute('aria-pressed',String(practice));
    tap.hidden=meter.hidden=!(practice && phase===5);
    $('tea-step').textContent=steps[phase][1];
    $('tea-name').textContent=steps[phase][2];
    $('tea-caption').textContent=(zh?mandarin[teaHost]:teaNarration)[cue()];
    $('tea-caption').lang=zh?'zh-Hans':'en';
    $('tea-chapter').textContent=phase===7?'7 / 7':(phase+1)+' / 7';
    $('tea-stage').dataset.step=phase;
  }
  function pause() {
    paused=true;speech.stop();cancelAnimationFrame(frameId);labels();
  }
  function paint(now) {
    const dt=Math.max(0,Math.min(.18,(now-previous)/1000));previous=now;
    if(!panel.open || !draw) return;
    if(outfit) {
      cancelAnimationFrame(frameId);
      outfit.dt=dt;
      outfit.clock+=dt;
      outfit.gait+=(Number(outfit.walk)-outfit.gait)*(1-Math.exp(-9*dt));
      outfit.phase+=dt*5.35;
      draw(0,0,0,0,reduced,outfit);
      if(outfit.walk||outfit.gait>.0001)frameId=requestAnimationFrame(paint);
      return;
    }
    if(!paused)t=Math.min(39,t+dt);
    const next=steps.findLastIndex(row=>t>=row[0]);
    if(phase!==next){
      phase=next;
      if(phase===7)paused=true;
      labels();
      if(practice && phase===5) tap.focus({preventScroll:true});
      // A practice result stays on screen through the final frame.
      if(!practice || phase!==7)say();
    }
    if(!paused && t-lastFx>(phase===5 ? .21 : .45)){
      const fx=t>4.84 && t<8.48?'grind':t>12.35 && t<12.75?'clink':
        t>20.4 && t<22?'pour':t>25 && t<31.6 && (!practice||energy>.37)?'whisk':null;
      if(fx){sound.teaSound(fx);lastFx=t}
    }
    energy=Math.max(0,energy-dt*1.4);
    const foam=practice?Math.min(1,strokes/16):Math.min(1,Math.max(0,(t-25)/5.8));
    meter.value=foam;progress.value=t;
    draw(t,foam,practice?energy:1,speech.expression(),reduced);
    if(!paused)frameId=requestAnimationFrame(paint);
  }
  function start(time=0,interactive=false) {
    cancelAnimationFrame(frameId);speech.stop();t=time;phase=-1;practice=interactive;paused=false;
    strokes=energy=0;lastTap=lastFx=-5;previous=performance.now();
    paint(previous);
  }
  function stroke() {
    if(outfit||!practice||phase!==5||paused||t-lastTap<.115)return;
    lastTap=t;strokes++;energy=1;
  }
  function dress(index) {
    const walk=outfit?.walk??!reduced;
    outfit={index,angle:-.38,near:false,walk,clock:0,gait:0,phase:0};
    $('dress-walk').textContent=walk?'Stand still':'Walk';
    const [role,zh,description]=garments[index];
    $('dress-role').textContent=role;
    $('dress-name').textContent=zh;
    $('dress-notes').textContent=description;
    $('dress-zoom').textContent='Look closer';
    $('dress-turn').value=-22;
    Array.from($('dress-list').children).forEach((b,i)=>b.setAttribute('aria-pressed',String(i===index)));
    paint(previous);
  }
  for(const [i,[role]] of garments.entries()) {
    const b=document.createElement('button');b.textContent=role;b.onclick=()=>dress(i);$('dress-list').append(b);
  }
  $('dress-walk').onclick=e=>{
    outfit.walk=!outfit.walk;
    e.target.textContent=outfit.walk?'Stand still':'Walk';
    previous=performance.now();
    paint(previous);
  };
  $('dress-turn').oninput=e=>{outfit.angle=Number(e.target.value)*Math.PI/180;paint(previous)};
  $('dress-zoom').onclick=e=>{
    outfit.near=!outfit.near;e.target.textContent=outfit.near?'Full length':'Look closer';paint(previous);
  };
  async function open(wardrobe=false) {
    if(panel.open)return;
    const ticket=++request;
    outfit=null;
    panel.setAttribute('aria-label',wardrobe?'Dress in the Northern Song':'Song tea on Tavern Street');
    panel.showModal();
    $('wardrobe').hidden=true;
    $('tea-loading').textContent=wardrobe?'Unfolding the garments…':'Setting the tea table…';
    $('tea-loading').hidden=false;
    $('tea-stage').hidden=true;
    try {
      pending??=import('./tea-scene.js').then(m=>m.teaScene(canvas));
      draw=await pending;
      if(ticket!==request || !panel.open)return;
      $('tea-loading').hidden=true;
      if(wardrobe) {
        $('wardrobe').hidden=false;
        const role=new URLSearchParams(location.search).get('outfit');
        paused=true;previous=performance.now();
        dress(Math.max(0,garments.findIndex(([name])=>name.toLowerCase()===role)));
        return;
      }
      $('tea-stage').hidden=false;
      zh=$('voice-language').value==='zh';
      spoken=speech.enabled;
      start();
    } catch(error) {
      pending=null;console.error(error);
      $('tea-loading').textContent='Could not set the tea table. Close and try again.';
    }
  }
  panel.onclose=()=>{request++;cancelAnimationFrame(frameId);speech.stop();paused=true;outfit=null};
  $('tea-exit').onclick=()=>panel.close();
  play.onclick=()=>{
    if(t>=39)start();
    else if(!paused)pause();
    else {paused=false;previous=performance.now();labels();paint(previous)}
  };
  join.onclick=()=>{if(t>=39)start(23.8,true);else {practice=!practice;labels()}};
  lang.onclick=()=>{zh=!zh;labels();say()};
  $('tea-sound').onclick=()=>{$('sound').click();labels()};
  voice.onclick=()=>{
    spoken=!spoken;
    if(spoken && !$('speak-lines').checked)$('speak-lines').click();
    labels();
    if(spoken)say();else speech.stop();
  };
  tap.onclick=stroke;
  canvas.onpointerdown=e=>{lastX=e.clientX;canvas.setPointerCapture(e.pointerId);stroke()};
  canvas.onpointermove=e=>{
    if(!canvas.hasPointerCapture(e.pointerId))return;
    if(outfit) {
      outfit.angle+=.014*(e.clientX-lastX);lastX=e.clientX;
      $('dress-turn').value=Math.atan2(Math.sin(outfit.angle),Math.cos(outfit.angle))*180/Math.PI;
      paint(previous);
    } else if(Math.abs(e.clientX-lastX)>16){lastX=e.clientX;stroke()}
  };
  window.addEventListener('keydown',e=>{
    if(panel.open && !outfit && e.code==='Space' && practice && phase===5){e.preventDefault();if(!e.repeat)stroke()}
  });
  document.addEventListener('visibilitychange',()=>{if(panel.open && draw && !outfit && document.hidden)pause()});
  new ResizeObserver(()=>{if(panel.open&&paused&&draw)paint(previous)}).observe(canvas);
  return open;
}
