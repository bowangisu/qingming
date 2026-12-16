// A shared ensemble, with a separate playhead for each part of the scroll.
const tracks={
  willow:'willow-shade', road:'willow-shade', end:'willow-shade',
  gate:'market-steps', tavern:'market-steps'
};
const KEY='qm-music';
let mode='mountains-water', district, track, want=false, level=.52;
try { if(localStorage.getItem('qm-score')==='scene') mode='scene'; } catch {}
const selection=()=>mode==='scene' ? tracks[district] || 'along-the-river' : mode;
try { want=localStorage.getItem(KEY)==='on'; } catch {}
let audio, ctx, gain, pauseTimer;
const listeners=new Set();

function prepare() {
  if(audio) return;
  audio=new Audio('assets/music/'+track+'.mp3');
  audio.loop=true;
  const key=()=>'qm-music-at-'+track;
  audio.addEventListener('loadedmetadata',()=>{
    try {
      const at=Number(sessionStorage.getItem(key()));
      if(at>0 && at<audio.duration) audio.currentTime=at;
    } catch {}
  });
  window.addEventListener('pagehide',()=>{
    try { sessionStorage.setItem(key(),String(audio.currentTime)); } catch {}
  });
  // The audio clock keeps fades smooth even during slow WebGL frames.
  ctx=new (window.AudioContext || window.webkitAudioContext)();
  gain=ctx.createGain();
  gain.gain.value=0;
  ctx.createMediaElementSource(audio).connect(gain).connect(ctx.destination);
  audio.onplaying=audio.onpause=show;
}
function ramp(value,time) {
  const now=ctx.currentTime;
  gain.gain.cancelScheduledValues(now);
  gain.gain.setTargetAtTime(value,now,time);
}
function unlock() {
  if(want && !document.hidden && audio && (audio.paused || ctx.state!=='running')) start();
}
function start() {
  if(document.hidden) return;
  clearTimeout(pauseTimer);
  prepare();
  ctx.resume().catch(()=>{});
  audio.play().catch(()=>{}); // Autoplay may need another user gesture.
  ramp(level,.48);
}
function stop() {
  if(!audio) return;
  ramp(0,.1);
  pauseTimer=setTimeout(()=>{ if(!want) audio.pause(); },550);
}
function show() {
  document.querySelectorAll('[data-music]').forEach(b=>{
    b.setAttribute('aria-pressed',String(want));
    const s=b.querySelector('.state') || b;
    s.textContent=(b.dataset.musicLabel ? b.dataset.musicLabel+' ' : '')+(want?'on':'off');
    b.classList.toggle('playing',!!audio && !audio.paused);
  });
  listeners.forEach(f=>f(want));
}

export const music={
  get on(){return want},
  toggle() {
    want=!want;
    try { localStorage.setItem(KEY,want?'on':'off'); } catch {}
    if(want) start(); else stop();
    show();
    return want;
  },
  level(value) {
    if(value===level) return;
    const time=value<level ? .042 : .42;
    level=value;
    if(audio && want) ramp(value,time);
  },
  onChange(f){listeners.add(f)},
  district(scene) {
    district=scene;
    const next=selection();
    if(track===next) return;
    if(audio) {
      try { sessionStorage.setItem('qm-music-at-'+track,String(audio.currentTime)); } catch {}
      audio.pause();
      gain.gain.cancelScheduledValues(ctx.currentTime);
      gain.gain.value=0;
      audio.src='assets/music/'+next+'.mp3';
    }
    track=next;
    if(want) start();
  },
  setup(scene) {
    district=scene;
    track=selection();
    const picker=document.querySelector('[data-score]');
    picker.value=mode;
    const label=()=>picker.title=picker.selectedOptions[0].textContent;
    label();
    picker.addEventListener('change',()=>{
      mode=picker.value;
      try { localStorage.setItem('qm-score',mode); } catch {}
      label();
      music.district(district);
    });
    document.addEventListener('click',e=>{ if(e.target.closest('[data-music]')) music.toggle(); });
    for(const event of ['pointerdown','keydown','touchend']) addEventListener(event,unlock,true);
    document.addEventListener('visibilitychange',()=>{
      if(document.hidden) audio?.pause();
      else if(want) start();
    });
    show();
    if(want) start();
  }
};
