import { mandarin } from './mandarin.js';

// Only the selected line is fetched. Its actual waveform drives the speaker's face.
export function dialogue(onChange) {
  const toggle=document.getElementById('voice'), replay=document.getElementById('replay');
  const status=document.getElementById('voice-status');
  const setting=document.getElementById('speak-lines');
  document.getElementById('voice-setting').hidden=false;
  const languages=document.querySelectorAll('[data-language]');
  const selector=document.getElementById('voice-language');
  const caption=document.getElementById('speech-zh');
  const panel=document.getElementById('conversation');
  let enabled=true, language='en', ctx, meter, samples, current, line, request=0;
  try {
    enabled=localStorage.getItem('qm-voice')!=='off';
    if(localStorage.getItem('qm-voice-language')==='zh') language='zh';
  } catch {}
  const preview=new URLSearchParams(location.search).get('voice');
  if(preview==='zh'||preview==='en') language=preview;
  function showLanguage() {
    selector.value=language;
    for(const button of languages) {
      button.setAttribute('aria-pressed',String(button.dataset.language===language));
    }
    const translation=language==='zh' && line && (line.translation || mandarin[line.role]?.[line.key]);
    caption.textContent=translation || '';
    caption.hidden=!translation;
  }
  function show() {
    setting.checked=enabled;
    toggle.setAttribute('aria-pressed',String(enabled));
    toggle.querySelector('span').textContent=enabled?'Voice on':'Voice off';
    replay.disabled=!enabled;
    toggle.classList.toggle('speaking',!!current);
    onChange(!!current);
  }
  function stop() {
    request++;
    if(current) {
      const {source,gain,utterance}=current;
      current=null;
      if(utterance) {
        utterance.onend=utterance.onerror=null;
        speechSynthesis.cancel();
        show();
        return;
      }
      source.onended=null;
      gain.gain.setTargetAtTime(0,ctx.currentTime,.006);
      source.stop(ctx.currentTime+.03);
      show();
    }
  }
  async function play() {
    stop();
    status.textContent='';
    if(!enabled || document.hidden) return;
    const id=request;
    try {
      if(!line?.key && !line?.translation) throw Error('No voice line');
      // Only ad hoc permission replies lack a recording key. The tea
      // stage has its own language switch independent of the street.
      const spoken=line.language||language;
      if(!line.key) {
        const voice=new SpeechSynthesisUtterance(spoken==='zh'?line.translation:line.text);
        voice.lang=spoken==='zh'?'zh-CN':'en-US';
        const voices=speechSynthesis.getVoices().filter(v=>v.localService && v.lang.replace('_','-')===voice.lang);
        const preferred=spoken==='zh'?/Tingting|Meijia|Xiaoxiao|Flo/i:/Samantha|Victoria|Karen|Zira|Flo/i;
        const choice=voices.find(v=>preferred.test(v.name))||voices[0];
        if(choice) voice.voice=choice;
        voice.rate=.94;
        voice.onend=voice.onerror=event=>{
          if(id!==request) return;
          if(event.type==='error') status.textContent='Voice unavailable. Try Replay.';
          current=null; show();
        };
        speechSynthesis.speak(voice);
        current={utterance:voice};
        show();
        return;
      }
      const folder=spoken==='zh'?'assets/voices/zh/':'assets/voices/';
      const url=folder+line.role.toLowerCase().replaceAll(' ','-')+'-'+line.key+'.mp3';
      if(!ctx) {
        ctx=new (window.AudioContext || window.webkitAudioContext)();
        meter=ctx.createAnalyser();
        meter.fftSize=1024;
        samples=new Float32Array(meter.fftSize);
        meter.connect(ctx.destination);
      }
      // Resume inside the gesture, before waiting for the file.
      const [,response]=await Promise.all([ctx.resume(),fetch(url)]);
      if(!response.ok) throw Error(response.statusText);
      const clip=await ctx.decodeAudioData(await response.arrayBuffer());
      if(id!==request) return;
      const source=ctx.createBufferSource(),gain=ctx.createGain();
      source.buffer=clip;
      source.connect(gain).connect(meter);
      source.onended=()=>{
        if(id!==request) return;
        current=null;
        show();
      };
      source.start(ctx.currentTime+.075);
      current={source,gain};
      show();
    } catch {
      if(id===request) status.textContent='Voice unavailable. Try Replay.';
    }
  }
  function setEnabled(value) {
    enabled=value;
    try { localStorage.setItem('qm-voice',enabled?'on':'off'); } catch {}
    if(!enabled) stop();
    show();
    if(panel.open) play();
  }
  function setLanguage(value) {
    language=value;
    try { localStorage.setItem('qm-voice-language',language); } catch {}
    // A preview link can start in either language. Subsequent choices win.
    const url=new URL(location.href);
    if(url.searchParams.has('voice')) {
      url.searchParams.delete('voice');
      history.replaceState(history.state,'',url);
    }
    showLanguage();
    if(panel.open) play();
  }
  selector.onchange=()=>setLanguage(selector.value);
  for(const button of languages) button.onclick=()=>setLanguage(button.dataset.language);
  toggle.onclick=()=>setEnabled(!enabled);
  setting.onchange=()=>setEnabled(setting.checked);
  replay.onclick=play;
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) stop(); });
  window.addEventListener('pagehide',stop);
  showLanguage();
  show();
  return {
    stop,
    narrate(role,key,language) {
      line={role,key,language};
      play();
    },
    say(role,lines,text,translation) {
      const key=Object.keys(lines).find(k=>lines[k]===text);
      line={role,key,text,translation};
      showLanguage();
      play();
    },
    get playing(){return !!current},
    get enabled(){return enabled && !status.textContent},
    expression() {
      if(!current) return 0;
      if(current.utterance) return speechSynthesis.speaking ? .45+.32*Math.sin(performance.now()*.032) : 0;
      meter.getFloatTimeDomainData(samples);
      let power=0;
      for(const x of samples) power+=x*x;
      return Math.min(1,Math.sqrt(power/samples.length)*5);
    }
  };
}
