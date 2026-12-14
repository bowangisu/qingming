// Run with the server at the project root, as for check_world.mjs.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {studies} from '../src/studies.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT||'playwright');
const base=process.argv[2]||'http://127.0.0.1:8176';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,
  args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader','--mute-audio']});
try {
  const page=await browser.newPage({viewport:{width:600,height:410}});
  const errors=[],requests=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>{if(r.url().endsWith('.glb'))requests.push(r.url())});
  await page.route('https://fonts.**',r=>r.abort());
  const checks=[
    ['bridge','',['bridge','boat','teahouse',studies.horse.subject,studies.seller.subject],11],
    ['gate','',['gate-tower','shop-a','camel-a',studies.camel.subject],13],
    ['grain','',['grain-boat','boat-2','tea-shed'],11],
    ['tavern','&blender',[studies.tavern.subject],11],
    ['gate','&blender=off',['camel-c'],0],
    ['gate','&blender=first',['camel-c'],1],
    ['gate','&fallback',['camel-c','gate-tower'],13]
  ];
  for(const [scene,query,subjects,count] of checks) {
    if(query==='&fallback') await page.route('**/camel.glb',r=>r.fulfill({status:404,body:''}));
    requests.length=0;
    await page.goto(base+'/world.html?shot&scene='+scene+'&compare='+subjects[0]+query);
    for(const subject of subjects) {
      if(subject!==subjects[0]) await page.selectOption('#subject',subject);
      await page.waitForFunction(()=>document.getElementById('comparison').open&&document.getElementById('scan').style.opacity==='1',null,{timeout:90000});
      const loaded=await page.evaluate(()=>{
        const gl=document.getElementById('gl').getContext('webgl2');
        return {ids:window.__world.info().studies,error:gl.getError(),
          size:document.getElementById('model').toDataURL().length,subject:document.getElementById('subject').value};
      });
      assert.equal(loaded.subject,subject);
      assert.equal(loaded.error,0);
      assert.ok(loaded.size>18000);
      const fallback=query==='&fallback' && subject==='camel-c';
      assert.equal(loaded.ids.includes(subject),!!count && !fallback,subject);
      console.log(scene,query,subject,'ok');
    }
    assert.equal(requests.length,count);
    assert.equal(new Set(requests).size,count);
    assert.ok(requests.every(url=>url.includes('refined/')===(query!=='&blender=first')));
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
