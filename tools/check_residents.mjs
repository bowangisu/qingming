// Exercise real game prompts, with a deterministic speech queue for headless browsers.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {neighbors} from '../src/neighbors.js';
import {mandarin} from '../src/mandarin.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT||'playwright');
const base=process.argv[2]||'http://127.0.0.1:8176';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--mute-audio','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1120,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('https://**',route=>route.abort());
  await page.addInitScript(()=>{
    window.spoken=[];
    Object.defineProperty(window,'speechSynthesis',{value:{
      getVoices(){return []}, speak(u){window.spoken.push([u.text,u.lang])}, cancel(){window.spoken.push(null)}
    }});
  });
  for(const scene of ['road','willow','end']) for(const [id,[role,,voice,hello]] of Object.entries(neighbors[scene])) {
    if(voice!=='local') continue;
    await page.goto(base+'/world.html?scene='+scene+'&meet='+id+'&voice=zh');
    await page.waitForFunction(()=>window.__world?.state?.p>.95);
    await page.waitForSelector('#talk',{timeout:5000});
    for(let i=0;i<6 && !(await page.innerText('#talk-label')).endsWith(role);i++) {
      if(!await page.isVisible('#cycle-speaker'))break;
      await page.click('#cycle-speaker');
    }
    assert.equal(await page.innerText('#talk-label'),'Talk · '+role);
    await page.keyboard.press('e');
    await page.waitForSelector('#conversation[open]');
    assert.equal(await page.innerText('#speaker'),role);
    assert.equal(await page.innerText('#speech'),hello);
    assert.deepEqual(await page.evaluate(()=>spoken.at(-1)),[mandarin[role].hello,'zh-CN']);
    await page.click('[data-language="en"]');
    assert.deepEqual(await page.evaluate(()=>spoken.at(-1)),[hello,'en-US']);
    await page.click('#bye');
    assert.equal(await page.evaluate(()=>spoken.at(-1)),null);
    console.log(role,'prompt, captions, voice selection and dismissal passed');
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
