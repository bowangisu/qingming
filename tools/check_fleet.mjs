import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {places} from '../src/stories.js';
import {neighbors} from '../src/neighbors.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT||'playwright');
const base=process.argv[2]||'http://127.0.0.1:8176';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--mute-audio','--enable-unsafe-swiftshader']});
try {
  const mobile=process.argv.includes('--mobile');
  const page=await browser.newPage({viewport:mobile?{width:390,height:780}:{width:1120,height:710},isMobile:mobile,hasTouch:mobile});
  const errors=[];
  page.on('pageerror',e=>{console.log(e.message,e.stack?.slice(0,160));errors.push(e.message)});
  page.on('response',r=>{if(r.url().startsWith(base)&&r.status()>=400)errors.push(r.url())});
  await page.route('https://**',r=>r.abort());
  await page.addInitScript(()=>localStorage.setItem('qm-voice','off'));
  const click=selector=>mobile?page.tap(selector):page.click(selector);
  await page.goto(base+'/world.html?scene=road&shot&meet&fleet');
  await page.waitForFunction(()=>window.__world?.state);
  await page.waitForSelector('#rides[open]');
  await click('#rides-close');
  const bad=[];
  let count=0;
  for(const scene of places) {
    await click('#activities');
    // Browsing another district must not transport the player.
    const before=await page.evaluate(()=>__world.info().scene);
    await page.selectOption('#fleet-scene',scene);
    assert.equal(await page.evaluate(()=>__world.info().scene),before);
    const vehicles=await page.evaluate(scene=>{
      __world.manual=true;
      return __world.vehicles().filter(v=>v.district===scene);
    },scene);
    count+=vehicles.length;
    console.log(scene,vehicles.length);
    assert.ok(vehicles.length);
    assert.equal(await page.locator('[data-vehicle]').count(),vehicles.length);
    await click('#rides-close');
    // Approach a rider and an unattended horse without opening Activities.
    if(scene==='gate'||scene==='bridge'){
      const id=scene==='gate'?'gate/rider':'street-horse';
      const near=await page.evaluate(id=>{
        const w=__world;
        w.tick(0,1);
        const v=w.vehicles().find(v=>v.id===id);
        for(let a=0;a<6.28;a+=.2){
          const x=v.x+Math.sin(a)*94,z=v.z+Math.cos(a)*94;
          if(w.ground(x,z)===null) continue;
          w.set({x,z,p:1});
          w.tick(0,1);
          if(!document.querySelector('#mount').hidden) return true;
        }
        return false;
      },id);
      assert.ok(near);
      if(mobile) await click('#mount'); else await page.keyboard.press('f');
      if(scene==='gate') {
        assert.equal(await page.innerText('#speaker'),'Groom');
        await click('#replies button:last-child');
      } else {
        assert.equal(await page.evaluate(()=>__world.vehicles().find(v=>v.active)?.id),id);
        await click('#leave-ride');
        await page.evaluate(()=>{for(let i=0;i<23;i++) __world.tick(1/30,1+i/30,[],i===22)});
      }
    }
    for(const v of vehicles) {
      if(v.id.startsWith('route-')) continue;
      const selector='[data-vehicle="'+v.id+'"]';
      await click('#activities');await page.selectOption('#fleet-scene',scene);await click(selector);
      if(v.owner) {
        assert.equal(await page.innerText('#speaker'),neighbors[scene][v.owner][0]);
        await click('#replies button:last-child');
        assert.equal(await page.evaluate(()=>__world.vehicles().some(x=>x.active)),false);
        await click('#activities');await page.selectOption('#fleet-scene',scene);await click(selector);
        await click('#replies button:first-child');
      }
      const result=await page.evaluate(()=>{
        const w=__world;
        const tick=(n,keys=[])=>{for(let i=0;i<n;i++)w.tick(1/30,w.clock=(w.clock||1)+1/30,keys,i===n-1);return w.state};
        const a=tick(23),b=tick(30,['up']),c=tick(9,['right']);
        return [a.rideId,Math.round(a.x),Math.round(a.z),Math.round(Math.hypot(a.x-b.x,a.z-b.z)),c.heading!==b.heading,document.getElementById('gl').getContext('webgl2').getError()];
      });
      console.log(v.id,...result);
      if(result[0]!==v.id || result[3]<25 || !result[4] || result[5]) bad.push([scene,v.id,result]);
      if(!result[0]) continue;
      if(process.env.FLEET_SHOTS) await page.screenshot({path:process.env.FLEET_SHOTS+'/'+scene+'-'+v.id+'.jpg',quality:83});
      await click('#leave-ride');
      const exit=await page.evaluate(id=>{
        const w=__world;
        for(let i=0;i<22;i++)w.tick(1/30,w.clock+=1/30,[],i===21);
        return [w.state.vehicle,w.ground(w.state.x,w.state.z)===w.state.y,w.vehicles().find(v=>v.id===id).detached];
      },v.id);
      assert.equal(exit[0],null);assert.ok(exit[1]);if(v.owner) assert.equal(exit[2],false);
    }
    await page.evaluate(()=>__world.manual=false);
  }
  assert.equal(count,44);
  // Talk to a real owner on foot, without the transport menu.
  await page.goto(base+'/world.html?scene=willow&meet&voice=zh');
  await page.waitForFunction(()=>document.querySelector('#talk-label').textContent.includes('Wayfarer'),null,{timeout:8000});
  await click('#talk');
  await page.getByRole('button',{name:/May I borrow/}).click();
  assert.match(await page.innerText('#speech-zh'),/柳树/);
  await click('[data-language="en"]');
  assert.equal(await page.isVisible('#speech-zh'),false);
  await click('#replies button:first-child');
  await page.waitForFunction(()=>__world.state.rideId==='horse');
  await click('#leave-ride');
  await page.waitForFunction(()=>!__world.state.vehicle);
  await click('#journey');
  assert.ok(await page.isVisible('#journal'));
  assert.deepEqual(errors,[]);
  assert.deepEqual(bad,[]);
}finally{await browser.close()}
