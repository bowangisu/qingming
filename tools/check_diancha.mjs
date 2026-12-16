// Usage: node tools/check_diancha.mjs http://127.0.0.1:8176 [--mobile]
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT||'playwright');
const base=process.argv[2]||'http://127.0.0.1:8176';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--mute-audio','--enable-unsafe-swiftshader']});
try {
  const mobile=process.argv.includes('--mobile');
  const page=await browser.newPage({viewport:mobile?{width:390,height:820}:{width:1180,height:740},isMobile:mobile,hasTouch:mobile});
  const errors=[];
  page.setDefaultTimeout(60000);
  await page.route('https://**',r=>r.abort());
  await page.addInitScript(()=>{
    localStorage.setItem('qm-music','off');
  });
  const narration=(key,zh=false)=>page.waitForResponse(r=>r.url().endsWith('/voices/'+(zh?'zh/':'')+'tavern-street-tea-host-'+key+'.mp3'));
  page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)});
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))});
  const click=s=>mobile?page.tap(s):page.click(s);
  const photo=async name=>{
    if(process.env.TEA_SHOTS)await page.screenshot({path:process.env.TEA_SHOTS+'/'+(mobile?'phone-':'')+name+'.jpg',quality:94});
  };
  await page.goto(base+'/world.html?scene=tavern&meet=tea-host');
  await page.waitForFunction(()=>window.__world?.state?.p===1);
  assert.ok(await page.evaluate(()=>__world.info().studies.includes('tea-host')));
  await page.waitForSelector('#talk:not([hidden])');
  assert.equal(await page.innerText('#talk-label'),'Talk · Tavern Street tea host');
  await click('#talk');
  await page.waitForSelector('#conversation[open]');
  await photo('street');
  const welcome=narration('welcome');
  await page.getByRole('button',{name:/Watch Song tea/}).click();
  assert.ok((await welcome).ok());
  await page.waitForSelector('#tea-stage:not([hidden])');
  await click('#tea-play');
  const state=await page.evaluate(()=>[__world.walker(),document.querySelector('#tea-progress').value]);
  await photo('welcome');
  await page.waitForTimeout(250);
  assert.deepEqual(await page.evaluate(()=>[__world.walker(),document.querySelector('#tea-progress').value]),state);
  await click('#tea-play');
  const chinese=narration('welcome',true);
  await click('#tea-lang');
  assert.ok((await chinese).ok());
  assert.match(await page.innerText('#tea-caption'),/茶末/);
  await click('#tea-lang');await click('#tea-join');
  const practice=narration('practice'),result=narration('winning');
  await click('#tea-sound');
  assert.equal(await page.getAttribute('#tea-sound','aria-pressed'),'true');
  const at=t=>page.waitForFunction(t=>document.getElementById('tea-progress').value>=t,t);
  for(const [t,name] of [[6,'grind'],[11,'warm'],[15.8,'sieve'],[21,'pour']]) {
    await at(t);await photo(name);
  }
  await page.waitForSelector('#tea-stroke:not([hidden])');
  for(let i=0;i<18;i++) {
    if(mobile) await click('#tea-stroke');else await page.keyboard.press('Space');
    await page.waitForTimeout(145);
  }
  await photo('whisk');
  assert.ok((await practice).ok());
  await at(39);
  await photo('served');
  assert.ok((await result).ok());
  console.log('Foam',await page.evaluate(()=>document.querySelector('#tea-foam').value));
  assert.match(await page.innerText('#tea-caption'),/winning bowl/);
  assert.equal(await page.evaluate(()=>document.querySelector('#tea-scene').getContext('webgl2').getError()),0);
  await click('#tea-join');await page.waitForSelector('#tea-stroke:not([hidden])');
  await click('#tea-exit');
  await click('#activities');await click('#dress-visit');
  await page.waitForSelector('#wardrobe:not([hidden])');
  assert.equal(await page.locator('#dress-list button').count(),6);
  const mode=await page.textContent('#dress-walk');
  await click('#dress-walk');
  assert.notEqual(await page.textContent('#dress-walk'),mode);
  await click('#dress-walk');
  for(let i=1;i<=6;i++){
    await click('#dress-list button:nth-child('+i+')');await photo('look-'+i);
    await click('#dress-zoom');
    if(i===1)await photo('detail');
    await page.focus('#dress-turn');await page.keyboard.press('ArrowRight');
    assert.equal(await page.inputValue('#dress-turn'),'-21');
  }
  await page.keyboard.press('Escape');await page.waitForSelector('#diancha',{state:'hidden'});
  await click('#activities');await click('#tea-visit');await page.waitForSelector('#tea-stage:not([hidden])');
  await click('#tea-exit');
  assert.equal(await page.evaluate(()=>__world.info().scene),'tavern');
  if(!mobile) {
    // Walk from the normal spawn through moving traffic, then talk across
    // the counter without having to cycle through the surrounding crowd.
    await page.goto(base+'/world.html?scene=tavern');
    await page.waitForFunction(()=>window.__world?.state?.p===1);
    await click('#activities');await click('#tea-walk');
    await page.waitForFunction(()=>document.querySelector('#guidance').hidden);
    await page.waitForFunction(()=>document.querySelector('#talk-label').textContent==='Talk · Tavern Street tea host');
    await click('#talk');
    assert.equal(await page.innerText('#speaker'),'Tavern Street tea host');
    await click('#bye');
  }
  assert.deepEqual(errors,[]);
  console.log('Tea host, bilingual voice selection, timing, whisking, return and six garments passed');
} finally {await browser.close()}
