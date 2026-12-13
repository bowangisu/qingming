// Serve the project root and pass its URL, as for check_world.mjs.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const base=process.argv[2]||'http://127.0.0.1:8091';
const browser=await chromium.launch({args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
try {
  const mobile=process.argv.includes('--mobile');
  const page=await browser.newPage({viewport:mobile?{width:390,height:760}:{width:704,height:456}});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await page.route('https://**',r=>r.abort());
  // Effect cues should decay to silence. NPC recordings play once.
  await page.addInitScript(()=>{
    window.loopedSources=0;
    const start=AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start=function(...args) {
      if(this.loop) window.loopedSources++;
      return start.apply(this,args);
    };
  });
  await page.goto(base+'/world.html?scene=bridge&meet&shot');
  await page.waitForFunction(()=>window.__world?.ready,null,{timeout:60000});
  await page.evaluate(()=>{__world.manual=true; __world.testTime=0});
  const tick=async(n=1)=>page.evaluate(n=>{
    const w=__world;
    for(let i=0;i<n;i++)w.tick(.125,w.testTime+=.125,[],i===n-1);
    const gl=document.getElementById('gl').getContext('webgl2');
    if(gl.getError()) throw Error('WebGL error');
    return [w.state.s,document.querySelector('#talk-label').textContent,w.sound.probe()];
  },n);
  const click=name=>page.getByRole('button',{name,exact:true}).click({timeout:45000});
  const snap=async name=>{
    if(process.env.CAPTURES) await page.screenshot({timeout:90000,path:process.env.CAPTURES+'/'+name+'.png'});
  };
  const talk=async role=>{
    if(mobile) await page.locator('#speaker-mark').click();
    else await page.keyboard.press('e');
    assert.equal(await page.locator('#speaker').innerText(),role);
  };
  await tick();
  await click('Sound off');
  await page.waitForFunction(()=>__world.sound.probe()?.rms>.00001);
  await page.waitForFunction(()=>__world.sound.probe().rms<1e-7,null,{timeout:10000});
  const speaking=()=>page.waitForSelector('#voice.speaking',{timeout:10000});
  await click('Music off');
  await talk('Boatman');
  await speaking();
  await click('Voice on');
  assert.equal(await page.locator('#replay').isDisabled(),true);
  await click('Voice off');
  await speaking();
  await click('Replay');
  await speaking();
  await click('Find the tea seller');
  await speaking();
  await click('Walk to tea seller');
  assert.equal(await page.locator('#voice.speaking').count(),0);
  const [s,who,mix]=await tick(27);
  console.log('out',s,who,mix);
  await snap('walk');
  assert.ok(Math.abs(s-505)<18 && mix.steps>=5 && mix.lastSurface==='wood' && mix.markets>0);
  await talk('Tea seller');
  await speaking();
  await click('Buy tea · 1 coin');
  await speaking();
  await tick(6); await snap('tea');
  assert.equal(await page.locator('#purse').innerText(),'1 coin');
  assert.equal(await page.getByText('Buy tea · 1 coin').count(),0);
  await click('Carry tea to the boatman');
  await click('Walk to boatman');
  const [back,role]=await tick(31);
  console.log('back',back,role);
  await snap('return');
  assert.ok(Math.abs(back-267)<18);
  await talk('Boatman');
  assert.match(await page.locator('#speech').innerText(),/smell the tea/);
  await click('Deliver the tea');
  await tick(6);await snap('done');
  assert.equal(await page.locator('#purse').innerText(),'2 coins');
  assert.equal(await page.getByText('Deliver the tea').count(),0);
  await click('Farewell');
  await tick();
  await click('Sound on');
  await click('Music on');
  assert.equal(await page.evaluate(()=>window.loopedSources),0,'Unexpected loop in sound effects or speech');
  assert.deepEqual(errors,[]);
  console.log('Tea trade, delivery, sound and movement ok');
} finally {await browser.close()}
