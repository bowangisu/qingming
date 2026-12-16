// Usage: node tools/check_city.mjs http://127.0.0.1:8176 [--mobile]
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT||'playwright');
const base=process.argv[2]||'http://127.0.0.1:8176',mobile=process.argv.includes('--mobile');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--mute-audio','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:mobile?{width:390,height:790}:{width:1280,height:800},hasTouch:mobile,isMobile:mobile});
  const errors=[];
  page.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  page.on('response',r=>{if(r.url().startsWith(base) && r.status()>=400)errors.push(r.url())});
  await page.route('https://**',r=>r.abort());
  await page.addInitScript(()=>localStorage.setItem('qm-voice','off'));
  const click=id=>mobile?page.tap(id):page.click(id);
  for(const mode of ['walk','guided','gate/rider','gate/cart']){
    await page.goto(base+'/world.html?scene=gate&city&shot');
    await page.waitForFunction(()=>window.__world?.state?.p===1);
    assert.ok(await page.evaluate(()=>__world.info().city));
    await page.evaluate(()=>{__world.manual=true;__world.clock=2});
    if(mode==='guided') {await click('#journey');await click('#districts button:last-child')}
    if(mode.includes('/')){
      await click('#activities');await click('[data-vehicle="'+mode+'"]');
      await click('#replies button:first-child');await click('#boost');
    }
    const traverse=async(reverse=false)=>page.evaluate(({mode,reverse})=>{
      const w=__world,canvas=document.querySelector('#gl'),ctx=canvas.getContext('webgl2');
      const scenes=new Set(),keys=mode==='guided'?[]:['up'];
      let maxDelta=0,prev;
      for(let t=0;t<115*30;t++) {
        w.tick(1/30,w.clock+=1/30,keys,t%24===0);
        const x=w.walker().x;
        if(t>0) maxDelta=Math.max(maxDelta,Math.abs(prev-x));
        prev=x;
        if(!document.querySelector('#crossing').hidden || w!==__world)throw Error('Interrupted crossing');
        if(t%24===0){
          scenes.add(w.info().scene);
          if(mode.includes('/') && w.state.rideId!==mode) throw Error('Lost control');
          if((reverse?x>7830:x<1710) && (mode!=='guided'||document.querySelector('#guidance').hidden)) break;
        }
      }
      return {names:[...scenes],maxDelta,x:Math.round(prev),gl:ctx.getError(),z:Math.round(w.walker().z)};
    },{mode,reverse});
    const result=await traverse();
    console.log(mode,result);
    assert.deepEqual(result.names,['gate','tavern','end']);
    assert.ok(result.maxDelta<12 && result.x<1710 && !result.gl);
    if(mode==='guided') {
      await click('#journey');await click('#districts button:nth-child(5)');
      const back=await traverse(true);
      console.log('back',back);
      assert.deepEqual(back.names,['end','tavern','gate']);
      assert.ok(back.x>7830 && back.maxDelta<12);
    }
    if(mode.includes('/')){
      await click('#leave-ride');
      await page.evaluate(()=>{for(let i=0;i<24;i++) __world.tick(1/30,__world.clock+=1/30,[],i===23)});
      assert.ok(await page.evaluate(()=>!__world.state.vehicle && __world.state.x<2000));
    }
  }
  await click('#compare');
  for(const key of ['here','road','grove','willow','grain','quay','bridge','approach','gate','shops','tavern','crossroads','end']){
    await page.selectOption('#subject','city-'+key);
    await page.waitForFunction(()=>document.querySelector('#scan').style.opacity==='1',null,{timeout:8000});
    assert.ok(await page.evaluate(()=>document.querySelector('#model').getContext('2d').getImageData(380,250,200,150).data.some((v,i)=>i%4===0&&v>32)));
  }
  await click('#wipe');
  await page.focus('#split');await page.keyboard.press('ArrowRight');
  assert.equal(await page.inputValue('#split'),'51');
  assert.ok(await page.evaluate(()=>document.querySelector('.pair').getBoundingClientRect().width<=innerWidth));
  await click('#close-compare');
  assert.equal(await page.evaluate(()=>__world.info().detail.length),4);
  assert.deepEqual(errors,[]);
  console.log('Twelve landmarks, current location, streaming and comparison slider passed');
}finally{await browser.close()}
