// Relative to the painted pedestrian scale. Use the horizontal factor
// for stride length and basket clearance, the vertical one for framing.
export const playerScale={horizontal:1.12,vertical:1.23};

// Travel stays on the walkable surface. Air and compression are offsets from
// that surface, so a landing follows the deck even on the slope of the arch.
const gather=.09, flight=.64, settle=.24, greeting=1.15;
const smooth=t=>t*t*(3-2*t);

export function newMotion() {
  return {action:'', yoke:0, elapsed:0, air:0, dip:0, bow:0, nod:0, run:0, gait:0, step:32, height:0};
}

export function begin(m,action) {
  if(m.action) return false;
  m.action=action;
  m.elapsed=0;
  return true;
}

export function advance(m,dt,speed,height) {
  // Blend on real progress along the ground, including slides along walls.
  // Short speed variations at route corners shouldn't snap the pose upright.
  const blend=1-Math.exp(-dt*16);
  m.gait+=(Math.min(1,speed*1.18)-m.gait)*blend;
  m.run+=(smooth(Math.max(0,Math.min(1,(speed-1)/.76)))-m.run)*blend;
  // Local rig units per footfall. The porter is 88–120 world units tall
  // depending on the district, so a fixed world stride would skid.
  m.step=(32+12*m.run)*Math.sqrt(100/height);
  if(!m.action) return false;
  const prev=m.elapsed;
  const t=m.elapsed+=dt;
  if(m.action==='bow') {
    m.bow=smooth(Math.max(0,Math.min(1,t/.43,(greeting-t)/.49)));
    m.nod=smooth(Math.max(0,Math.min(1,(t-.36)/.35,(greeting-t)/.38)));
    if(t>=greeting) m.action='';
    return false;
  }
  // Gather, take off, then absorb the impact with bent knees.
  const u=Math.max(0,Math.min(1,(t-gather)/flight));
  m.air=4*u*(1-u);
  m.height=height*.36*m.air;
  const recovery=Math.max(0,Math.min(1,(t-gather-flight)/settle));
  m.dip=t<gather ? .75*Math.sin(Math.PI*t/gather) :
    6.75*recovery*(1-recovery)**2;
  if(recovery===1) m.action='';
  return prev<gather+flight && t>=gather+flight;
}

// Phase counts alternating heel strikes. From contact to push-off the shoe
// retreats exactly one unit per unit travelled, rolling about heel then toe.
// During recovery the heel comes up behind the body before the knee leads.
const ramp=t=>smooth(Math.max(0,Math.min(1,t)));
export function footfall(phase,side,run,length) {
  const t=(phase+(side>0?1.5:2.5))%2;
  const stance=1.09-.29*run;
  const swing=Math.max(0,(t-stance)/(2-stance));
  const strike=.14-.07*run, push=.34+.18*run;
  const pitch=t<stance ?
    strike*(1-ramp(t/.18))-push*ramp((t/stance-.67)/.33) :
    -push-.23*run*Math.sin(Math.PI*ramp(swing/.58))+(push+strike)*ramp((swing-.22)/.65);
  const pivot=pitch>0?-4.77:8.77;
  const rollX=pivot*(1-Math.cos(pitch))-3.9*Math.sin(pitch);
  const rollY=-pivot*Math.sin(pitch)+3.9*(Math.cos(pitch)-1);
  // Ease the recovery in before the toe clears the body and out before
  // landing. Both endpoints have the same velocity as the stance foot.
  const recovery=2*smooth(swing)-6*swing**6*(1-swing)**2;
  const reach=length*(stance*.5-.025-.069*run-t+recovery);
  const clearance=(4.6+5.6*run)*Math.sin(Math.PI*swing)**2*(1+.44*run*Math.cos(Math.PI*swing));
  return {x:reach+rollX,y:clearance+rollY,pitch,planted:t<stance};
}

export function stepDistance(m,height) {
  return m.step*height*.01*Math.max(.38,m.gait);
}

// A sudden reversal should turn the shoulders over a few frames instead of
// flipping both panniers across the screen in one frame.
export function turn(body,dx,dz,dt) {
  const angle=Math.atan2(body.hx*dz-body.hz*dx,body.hx*dx+body.hz*dz);
  const limit=dt*13;
  const heading=Math.atan2(body.hz,body.hx)+Math.max(-limit,Math.min(limit,angle));
  body.hx=Math.cos(heading); body.hz=Math.sin(heading);
}

// The load lags behind acceleration. Integrate in short substeps so the
// same push has a similar result at low and high frame rates.
export function swingLoads(body,dt,deltaV,gait) {
  if(dt<=0) return;
  const count=Math.ceil(dt*90), h=dt/count;
  const lag=Math.max(-.23,Math.min(.23,-deltaV/dt*.00042));
  const rock=.064*gait*Math.sin(body.phase*Math.PI);
  for(const side of ['L','R']) {
    const a='swing'+side, v=a+'v';
    const target=lag+(side==='L'?rock:-rock);
    for(let i=0;i<count;i++) {
      body[v]+=((target-body[a])*36-body[v]*6.2)*h;
      body[a]+=body[v]*h;
    }
  }
}
