// Serve the root folder. Run with --metal on a Mac to verify actual GPU use.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {renderQuality} from '../src/quality.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT||'playwright');
const base=process.argv[2]||'http://127.0.0.1:8176';
const metal=process.argv.includes('--metal');
const quality=renderQuality(new URLSearchParams('quality=auto'));
const pixels=()=>quality.pixels(1280,720,2);
const initial=pixels();
for(let i=0;i<150;i++) quality.sample(46);
assert.ok(pixels()<initial && quality.light);
for(let i=0;i<900;i++) quality.sample(16.7);
assert.equal(pixels(),initial);
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,
  args:['--ignore-gpu-blocklist','--mute-audio',...(metal?['--enable-gpu','--use-angle=metal']:['--enable-unsafe-swiftshader'])]});
try {
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://**',r=>r.abort());
  const outskirts=process.argv.includes('--outskirts');
  const districts=outskirts || process.argv.includes('--districts');
  const cases=outskirts ? [['road','auto',5,30],['willow','auto',6,38],['end','auto',10,34]]
    : districts ? [['gate','auto',13,49],['tavern','auto',12,42],['grain','auto',11,41]]
    : [['bridge','original',7,0],['bridge','auto',11,29],['bridge','light',11,29]];
  for(const [scene,mode,count,placements] of cases) {
    await page.goto(base+'/world.html?district&scene='+scene+(districts?'&flat':'&river')+'&quality='+mode);
    await page.waitForFunction(()=>window.__world?.ready && window.__world.state,null,{timeout:90000});
    const info=await page.evaluate(async()=>{
      const el=document.querySelector('#gl'), gl=el.getContext('webgl2'), w=window.__world;
      const device=gl.getExtension('WEBGL_debug_renderer_info');
      const gpu=device?gl.getParameter(device.UNMASKED_RENDERER_WEBGL):'unavailable';
      const files=performance.getEntriesByType('resource').filter(e=>e.name.endsWith('.glb'));
      // The game's own rAF loop does all the rendering. Rotate around the
      // moving crowd for several passes, excluding initial compilation.
      const frame=()=>new Promise(r=>requestAnimationFrame(r));
      const samples=gpu.includes('SwiftShader')?4:600;
      const warmup=samples===4?2:25;
      const dt=[];
      const {yaw,pitch}=w.state;
      const azimuth=yaw*180/Math.PI-w.info().home.yaw, elevation=pitch*180/Math.PI;
      let last=await frame(), minWidth=el.width;
      for(let i=-warmup;i<samples;i++) {
        w.set({p:1,yaw:azimuth+16*Math.sin(i*.032),pitch:elevation+5*Math.sin(i*.037)});
        const now=await frame();
        if(i>=0) dt.push(now-last);
        last=now;
        minWidth=Math.min(minWidth,el.width);
      }
      const elapsed=dt.reduce((a,b)=>a+b);
      dt.sort((a,b)=>a-b);
      return {gpu,scene:w.info().scene,mode:w.info().quality,instances:w.info().market,crew:w.info().boat?.crew,
        files:files.length,bytes:files.reduce((n,e)=>n+e.decodedBodySize,0),minWidth,
        width:el.width,height:el.height,samples,fps:+(1000*dt.length/elapsed).toFixed(1),
        p95ms:+dt[Math.floor(dt.length*.95)].toFixed(1),error:gl.getError()};
    });
    console.log(info);
    assert.equal(info.error,0);
    assert.equal(info.mode,mode);
    assert.equal(info.scene,scene);
    if(scene==='bridge') assert.equal(info.crew,13);
    assert.equal(info.files,count);
    assert.equal(info.instances,placements);
    if(metal) assert.ok(info.gpu.includes('Metal'));
  }
  await page.setViewportSize({width:390,height:760});
  await page.click('#about-btn');
  await page.selectOption('#graphics','high');
  await page.click('#about-btn');
  assert.equal(await page.evaluate(()=>__world.info().quality),'high');
  const pos=await page.evaluate(()=>[__world.state.x,__world.state.z]);
  await page.keyboard.down('w');
  await page.waitForFunction(([x,z])=>Math.hypot(__world.state.x-x,__world.state.z-z)>12,pos);
  await page.keyboard.up('w');
  assert.equal(await page.evaluate(()=>document.querySelector('#gl').getContext('webgl2').getError()),0);
  assert.deepEqual(errors,[]);
  console.log('Graphics selection, resize and walking passed');
} finally {await browser.close()}
