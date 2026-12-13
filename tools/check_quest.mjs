// Run with the preview server active. Drive the player via the actual journal,
// movement simulation, conversation menus, and original scan fragments.
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {places,roles} from '../src/stories.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const base=process.argv[2] || 'http://127.0.0.1:8174';
const mobile=process.argv.includes('--mobile');
const browser=await chromium.launch({args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:mobile?{width:390,height:760}:{width:920,height:710}});
  const errors=[];
  page.on('pageerror',e=>{console.log(e.message,e.stack?.slice(0,300));errors.push(e.message)});
  await page.route('https://**',r=>r.abort());
  page.setDefaultTimeout(90000);
  const snap=async name=>{if(process.env.CAPTURES) await page.screenshot({path:process.env.CAPTURES+'/brush-'+name+'.png'})};
  await page.goto(base+(mobile?'/world.html?scene=bridge&porter&shot':'/world.html?scene=road&meet&story&shot'));
  if(mobile) await page.locator('#story-open').click();
  const pause=()=>page.evaluate(()=>{__world.manual=true;__world.time=1});
  await page.waitForSelector('#case .story-art');
  await pause();
  await snap('start');
  const click=text=>page.getByRole('button',{name:text,exact:true}).click();
  await click('Begin · Find the drover');
  const solutions=[[68,63],[53,70],[54,31],mobile?[42,17]:[61,51],'Two',[73,31],'Two by two'];
  for(let i=0;i<7;i++) {
    const result=await page.evaluate(async()=>{
      const $=id=>document.getElementById(id),w=__world;
      for(let n=0;n<2700 && (!$('guidance').hidden || !$('crossing').hidden);n++) {
        if(!$('crossing').hidden) await new Promise(r=>setTimeout(r,100));
        else w.tick(.1,w.time+=.1,[],false);
      }
      w.tick(.02,w.time+=.02);
      return [w.info().scene,$('talk-label').textContent,$('talk').hidden,$('gl').getContext('webgl2').getError()];
    });
    console.log(result);
    assert.deepEqual(result,[places[i],'Talk · '+roles[i],false,0]);
    if(i===1) await snap('carrying');
    if(i===1) {
      assert.match(await page.locator('#story-open').innerText(),/Talk · Wayfarer/);
      await page.locator('#story-open').click();
    } else await page.locator('#talk').click();
    await click('Show the brush case');
    await click('Search the painting');
    const art=page.locator('#case canvas');
    await art.waitFor();
    if(i===0) {
      await art.click({position:{x:6,y:6}});
      assert.equal(await page.locator('.marks .stamped').count(),0);
      await click('Hint');
      await snap('hint');
      await click('Enlarge');
      assert.ok(await page.locator('.fragment.large').count());
      await click('Fit painting');
      await page.reload();
      if(mobile) await page.locator('#story-open').click();
      await page.waitForSelector('#case canvas');
      await pause();
    }
    if(i===3 || i===6) await snap('painting-'+i);
    const point=solutions[i];
    if(typeof point==='string') await click(point);
    else {
      const {width,height}=await art.boundingBox();
      await art.click({position:{x:width*point[0]/100,y:height*point[1]/100}});
    }
    assert.equal(await page.locator('.marks .stamped').count(),i+1);
    await page.locator('#case .vermilion').click();
  }
  await click('Place the case in her hands');
  await page.waitForSelector('canvas.keepsake');
  await snap('complete');
  const download=page.waitForEvent('download');
  await click('Save map · PNG');
  assert.equal((await download).suggestedFilename(),mobile?'Mei-bridge.png':'Mei-boat.png');
  const state=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('qingming-journey-1')));
  assert.equal(state.brush.delivered,true);
  assert.equal(state.brush.crowd,mobile);
  assert.deepEqual(state.steps,[0,0]);
  assert.equal(state.coins,2);
  await click('Play again');await click('Restart this story');
  assert.equal(await page.locator('.marks .stamped').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Seven marks, resume, ending, download and replay passed');
} finally {await browser.close()}
