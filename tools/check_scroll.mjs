// Usage: node tools/check_scroll.mjs http://127.0.0.1:8176
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {places} from '../src/stories.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT||'playwright');
const base=process.argv[2]||'http://127.0.0.1:8176';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--mute-audio','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:860,height:520}});
  const errors=[],loads=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url().endsWith('/scene.json'))loads.push(r.url())});
  await page.route('https://**',r=>r.abort());
  await page.addInitScript(()=>localStorage.setItem('qm-voice','off'));
  await page.goto(base+'/world.html?scene=road&walk=end&shot');
  await page.waitForFunction(()=>window.__world?.ready && !document.querySelector('#guidance').hidden);
  await page.evaluate(()=>{__world.manual=true;__world.time=1;window.startWorld=__world});
  assert.equal(loads.length,7);
  for(const reverse of [false,true]) {
    if(reverse) {
      await page.click('#journey');
      await page.click('#districts button:first-child');
    }
    const result=await page.evaluate(()=>{
      const w=window.startWorld,seen=new Set(),steps=[];
      const gl=document.querySelector('#gl').getContext('webgl2');
      let maxStep=0,last=w.walker(),deck=false;
      for(let i=0;i<3500 && !document.querySelector('#guidance').hidden;i++) {
        w.tick(.1,w.time+=.1,[],i%85===0);
        if(w!==window.__world || !document.querySelector('#crossing').hidden) throw Error('Scene transition');
        const p=w.walker();
        const step=Math.hypot(p.x-last.x,p.z-last.z);
        maxStep=Math.max(maxStep,step);
        if(step>14.401 || w.ground(p.x,p.z)===null) throw Error('Step '+step+' at '+p.x+' '+p.z);
        if(p.x>18100 && p.x<19100 && p.y>180) deck=true;
        last=p;
        const id=new URL(location.href).searchParams.get('scene');
        if(!seen.has(id)) {seen.add(id);steps.push(i);}
      }
      w.tick(.02,w.time+=.02);
      return {seen:[...seen],steps,maxStep,deck,x:last.x,z:last.z,finished:document.querySelector('#guidance').hidden,gl:gl.getError()};
    });
    console.log(result);
    assert.deepEqual(result.seen,reverse?[...places].reverse():places);
    assert.ok(result.finished && result.deck && !result.gl);
    assert.ok(reverse?result.x>36300:result.x<1450);
    assert.equal(loads.length,7);
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
