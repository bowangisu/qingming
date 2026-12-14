// Adapt pixel work only. Keep controls, collision, the NPC clock and the
// actual geometry independent of the display refresh rate.
export function renderQuality(params) {
  const levels=['auto','high','light','original'];
  let requested=params.get('quality');
  if(!requested) try {requested=localStorage.getItem('qm-graphics')}catch{}
  let mode=levels.includes(requested)?requested:'auto';
  let factor=1, times=[], good=0;
  function set(value) {
    if(!levels.includes(value)) return;
    mode=value;factor=1;times=[];good=0;
    try { localStorage.setItem('qm-graphics',mode); } catch {}
  }
  return {
    set,
    get mode(){return mode},
    get light(){return mode==='light'||(mode==='auto'&&factor<.85)},
    pixels(width,height,dpr) {
      const limit=mode==='auto'?1760000:mode==='light'?850000:mode==='high'?3700000:Infinity;
      return Math.min(2,dpr,Math.sqrt(limit/(width*height)))*factor;
    },
    sample(ms) {
      if(mode!=='auto'||!Number.isFinite(ms)||ms<=0) return false;
      times.push(ms);
      if(times.length<75) return false;
      // Ignore isolated shader compilation, loading and GC stalls.
      const median=times.sort((a,b)=>a-b)[37];
      times=[];
      const prior=factor;
      good=median<21?good+1:0;
      if(median>36) factor=Math.max(.66,factor-.12);
      else if(good>=3) {factor=Math.min(1,factor+.08);good=0}
      return prior!==factor;
    }
  };
}
