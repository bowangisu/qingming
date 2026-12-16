import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT||'playwright');
const base=process.argv[2]||'http://127.0.0.1:8176';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--mute-audio','--enable-unsafe-swiftshader']});
try {
  for(const riding of [false,true]) {
    const page=await browser.newPage({viewport:riding?{width:375,height:780}:{width:1280,height:800},isMobile:riding,hasTouch:riding});
    const errors=[];
    page.on('pageerror',e=>{console.log(e.message);errors.push(e.message)});
    await page.route('https://**',r=>r.abort());
    await page.addInitScript(()=>localStorage.setItem('qm-voice','off'));
    await page.goto(base+'/world.html?scene='+(riding?'road&activity=horse':'willow&meet'));
    await page.waitForFunction(()=>window.__world?.state?.p===1);
    const click=k=>riding?page.tap(k):page.click(k);
    const shot=async name=>{
      if(process.env.MAP_SHOTS) await page.screenshot({path:process.env.MAP_SHOTS+'/'+name+'.jpg',quality:91});
    };
    await click('#map');
    await page.waitForSelector('#atlas[open]');
    await shot(riding?'mobile':'atlas');
    assert.equal(await page.locator('#atlas-places button').count(),7);
    assert.equal(await page.isVisible('#atlas-walk'),!riding);
    assert.ok(await page.evaluate(()=>document.getElementById('atlas').scrollWidth<=document.getElementById('atlas').clientWidth));
    const start=await page.evaluate(()=>__world.walker());
    assert.equal(await page.innerText('#atlas-zoom'),'Around me');
    await click('#atlas-zoom');
    assert.equal(await page.innerText('#atlas-zoom'),'Full scroll');
    await click('#atlas-zoom');
    await click('#atlas-places button:nth-child(4)');
    await click('#atlas-zoom');
    await shot(riding?'mobilezoom':'atlaszoom');
    assert.deepEqual(await page.evaluate(()=>__world.walker()),start);
    if(riding) {
      await click('#atlas-close');
      assert.equal(await page.evaluate(()=>__world.state.vehicle),'horse');
    } else {
      await page.keyboard.press('Escape');
      await page.keyboard.press('m');
      await page.waitForSelector('#atlas[open]');
      await click('#atlas-places button:nth-child(4)');
      await click('#atlas-walk');
      await page.waitForSelector('#guidance:not([hidden])');
      assert.match(await page.innerText('#guidance'),/Rainbow Bridge/);
    }
    assert.ok(!await page.isVisible('#atlas'));
    assert.deepEqual(errors,[]);
    console.log(riding?'Mounted mobile map passed':'Walking map and guidance passed');
    await page.close();
  }
} finally {await browser.close()}
