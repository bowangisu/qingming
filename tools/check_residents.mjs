// Exercise both language choices with real Kokoro clips and street prompts.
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
  const speakers=new Set(['basket-maker','reed-binder','garland-maker','tea-host','mother','aunt']);
  const loaded=url=>page.waitForResponse(r=>r.url().endsWith('/voices/'+url));
  for(const scene of ['road','willow','tavern','end']) for(const [id,[role,,,hello]] of Object.entries(neighbors[scene])) {
    if(!speakers.has(id)) continue;
    const file=role.toLowerCase().replaceAll(' ','-')+'-hello.mp3';
    await page.goto(base+'/world.html?scene='+scene+'&meet='+id+'&voice=zh');
    await page.waitForFunction(()=>window.__world?.state?.p>.95);
    await page.waitForSelector('#talk',{timeout:5000});
    for(let i=0;i<6 && !(await page.innerText('#talk-label')).endsWith(role);i++) {
      if(!await page.isVisible('#cycle-speaker'))break;
      await page.click('#cycle-speaker');
    }
    assert.equal(await page.innerText('#talk-label'),'Talk · '+role);
    const chinese=loaded('zh/'+file);
    await page.keyboard.press('e');
    await page.waitForSelector('#conversation[open]');
    assert.equal(await page.innerText('#speaker'),role);
    assert.equal(await page.innerText('#speech'),hello);
    assert.ok((await chinese).ok());
    assert.equal(await page.innerText('#speech-zh'),mandarin[role].hello);
    await page.waitForSelector('#voice.speaking');
    const english=loaded(file);
    await page.click('[data-language="en"]');
    assert.ok((await english).ok());
    await page.waitForSelector('#voice.speaking');
    await page.click('#bye');
    await page.waitForSelector('#voice.speaking',{state:'hidden'});
    speakers.delete(id);
    console.log(role,'prompt, captions, voice selection and dismissal passed');
  }
  assert.equal(speakers.size,0);
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
