// Run with a local server, as for check_world.mjs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {trips,parked,drive,riderHeading} from '../src/transport.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT||'playwright');
const base=process.argv[2]||'http://127.0.0.1:8176';
for(const kind of Object.keys(trips)) {
  const v=parked(kind),ground=()=>110;
  const start=v.angle;
  drive(v,.4,{forward:0,steer:1},ground);
  assert.ok(v.angle>start);
  drive(v,.8,{forward:1,steer:0,fast:true},ground);
  assert.ok(v.speed>v.spec.speed);
  const before=v.speed;
  drive(v,.1,{forward:0,steer:0},ground);
  assert.ok(v.speed<before && v.speed>0);
  drive(v,2,{forward:-1,steer:0},ground);
  assert.ok(v.speed<0);
  const edge=Object.assign(parked(kind),{x:0,z:0,angle:kind==='boat'?Math.PI:0});
  const wall=x=>x<180?110:null;
  drive(edge,2,{forward:1,steer:0,fast:true},wall);
  assert.ok(edge.blocked && edge.x<180 && edge.speed===0,kind+' crossed an obstacle');
  const stop=edge.x;
  drive(edge,1,{forward:-1,steer:0},wall);
  assert.ok(edge.x<stop,kind+' could not back away');
  if(kind!=='boat') {
    const ride=Object.assign(parked(kind),{x:0,z:0,angle:0});
    const walker=[{x:79,z:0,radius:39}];
    drive(ride,.4,{forward:1,steer:0},ground,walker);
    assert.ok(ride.blocked && ride.x===0);
    drive(ride,.4,{forward:-1,steer:0},ground,walker);
    assert.ok(ride.x<0,kind+' trapped by a pedestrian');
  }
}
// A walker who enters from the side used to pin all seven contact points.
for(const forward of [-1,1]) {
  const horse=Object.assign(parked('horse'),{x:0,z:0,angle:0});
  drive(horse,1.6,{forward,steer:0},()=>110,[{x:13,z:10,radius:39}]);
  assert.ok(horse.x*forward>100 && !horse.blocked);
}
// Skim a shoulder, then pivot beside a wall without moving through either.
{
  const horse=Object.assign(parked('horse'),{x:0,z:0,angle:0});
  const walker={x:125,z:41,radius:39};
  for(let i=0;i<60;i++) {
    drive(horse,1/30,{forward:1,steer:0},()=>110,[walker]);
    assert.ok(Math.hypot(horse.x-walker.x,horse.z-walker.z)>=walker.radius);
  }
  assert.ok(horse.x>210 && horse.z<0);
  Object.assign(horse,{x:0,z:0,angle:0,speed:0});
  drive(horse,.5,{forward:0,steer:1},(_,z)=>z<15.31?110:null);
  assert.ok(horse.angle>.5 && horse.z<0);
}
// With the bow pointing east, the oarsman looks west. Both forward input
// and tapping a spot in front of him must move west without turning the hull.
for(const tap of [false,true]) {
  const boat=Object.assign(parked('boat'),{x:0,z:0,angle:0,target:tap?[-400,0]:null});
  drive(boat,1,{forward:tap?0:1,steer:0},()=>true);
  assert.ok(boat.x<-60 && Math.abs(boat.angle)<.001);
  drive(boat,3,{forward:-1,steer:0},()=>true);
  assert.ok(boat.x>0 && boat.speed<0);
}
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,
  args:['--mute-audio','--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
try {
  const mobile=process.argv.includes('--mobile');
  const page=await browser.newPage({viewport:mobile?{width:390,height:790}:{width:1024,height:700},hasTouch:mobile,isMobile:mobile});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)errors.push(r.url())});
  await page.route('https://**',r=>r.abort());
  const click=selector=>mobile?page.tap(selector):page.click(selector);
  await page.goto(base+'/world.html?scene=gate&shot&meet');
  await page.waitForFunction(()=>window.__world?.ready);
  async function choose(character) {
    const before=await page.evaluate(()=>[__world.info().scene,__world.state.vehicle]);
    await click('#character-open');
    await page.waitForSelector('#characters canvas[data-ready]');
    await click('[data-character="'+character+'"]');
    assert.deepEqual(await page.evaluate(()=>[__world.info().scene,__world.state.vehicle]),before);
    assert.equal(await page.evaluate(()=>__world.info().character),character);
    assert.equal(await page.evaluate(()=>localStorage.getItem('qm-character')),character);
  }
  await choose('female');
  const steps=(n,keys=[])=>page.evaluate(({n,keys})=>{
    const w=__world;
    for(let i=0;i<n;i++) w.tick(1/30,w.clock+=1/30,keys,i===n-1);
    if(document.getElementById('gl').getContext('webgl2').getError()) throw Error('WebGL');
    return w.state;
  },{n,keys});
  for(const kind of ['horse','cart','boat']){
    await click('#activities');
    assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#routes img')].every(img=>img.naturalWidth>0)));
    await click('[data-ride="'+kind+'"]');
    await page.waitForFunction(k=>__world.state?.vehicle===k,kind,{timeout:30000});
    await page.evaluate(()=>{__world.manual=true;__world.clock=0});
    const start=await steps(30);
    assert.equal(await page.evaluate(()=>__world.info().character),'female');
    await choose('male');await steps(1);
    await choose('female');await steps(1);
    if(kind==='horse') {
      if(mobile) await click('#horse-run'); else await page.keyboard.press('r');
      assert.equal(await page.getAttribute('#horse-run','aria-pressed'),'true');
      const run=await steps(22,['up']);
      assert.ok(run.vel>trips.horse.speed && run.vel<=trips.horse.run);
      await page.keyboard.down('Shift');
      assert.equal(await page.getAttribute('#boost','aria-pressed'),'true');
      await page.keyboard.up('Shift');
      assert.equal(await page.getAttribute('#horse-run','aria-pressed'),'true');
    } else assert.equal(await page.isVisible('#horse-run'),false);
    await click('#boost');
    assert.equal(await page.getAttribute('#boost','aria-pressed'),'true');
    assert.equal(await page.getAttribute('#horse-run','aria-pressed'),'false');
    const moving=await steps(37,['up']);
    assert.ok(moving.vel>(trips[kind].run||trips[kind].speed),kind+' could not accelerate');
    const angle=riderHeading(parked(kind));
    assert.ok((moving.x-start.x)*Math.cos(angle)+(moving.z-start.z)*Math.sin(angle)>92,JSON.stringify({start,moving,angle}));
    assert.ok(Math.hypot(start.x-moving.x,start.z-moving.z)>92);
    for(let i=0;i<100;i++){
      const state=await steps(3,['up']);
      if(state.complete) break;
      if(state.blocked) console.log(kind,'blocked at',state.x,state.z);
    }
    const stop=await steps(18);
    console.log(kind,stop.x,stop.z,stop.complete);
    assert.equal(stop.complete,true);
    assert.equal(await page.evaluate(k=>localStorage.getItem('qm-trip-'+k),kind),'done');
    await click('#leave-ride');
    const foot=await steps(24);
    assert.equal(foot.vehicle,null);
    assert.equal(await page.evaluate(()=>__world.ground(__world.state.x,__world.state.z)),foot.y);
    assert.ok(await page.isVisible('#mount'));
    if(mobile) await click('#mount');else await page.keyboard.press('f');
    const again=await steps(24);
    assert.equal(again.vehicle,kind);
    const turn=await steps(15,['right']);
    assert.ok(turn.heading<again.heading,'steering '+kind);
    await page.evaluate(()=>{__world.manual=false});
  }
  // Real browser input after switching districts. Keep this distinct from
  // the fixed time steps used to measure arrival at each destination.
  await click('#activities');await click('[data-ride="horse"]');
  await page.waitForFunction(()=>__world.state.vehicle==='horse');
  const before=await page.evaluate(()=>__world.state.x);
  if(mobile) {
    const pad=await page.locator('#pad').boundingBox();
    const cdp=await page.context().newCDPSession(page);
    const move=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints});
    const x=pad.x+pad.width/2;
    await move('touchStart',[{x,y:pad.y+pad.height/2}]);
    await move('touchMove',[{x,y:pad.y+1}]);
    await page.waitForFunction(x=>__world.state.x<x-45,before,{timeout:6000});
    await move('touchEnd',[]);
    await click('#leave-ride');
  } else {
    await page.keyboard.down('w');
    await page.waitForFunction(x=>__world.state.x<x-45,before,{timeout:6000});
    await page.keyboard.up('w');
    await page.keyboard.press('f');
  }
  await page.waitForFunction(()=>!__world.state.vehicle);
  assert.ok(await page.isVisible('#mount'));
  await click('#journey');
  assert.ok(await page.isVisible('#journal'));
  assert.deepEqual(errors,[]);
  console.log('Activity switching, acceleration, steering, completion, exits and remounts passed');
}finally{await browser.close()}
