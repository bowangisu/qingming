import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
import {places,tales,roles} from '../src/stories.js';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const base=process.argv[2] || 'http://127.0.0.1:8174';
const browser=await chromium.launch({args:['--ignore-gpu-blocklist','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:694,height:510}});
  const errors=[];
  const reverse=process.argv.includes('--reverse');
  page.on('pageerror',e=>{console.log(e.message,e.stack?.slice(0,340));errors.push(e.message)});
  page.on('console',msg=>{ if(msg.type()==='error') console.log(msg.text().slice(0,210)) });
  await page.route('https://**',route=>route.abort());
  await page.goto(base+'/world.html?scene='+(reverse?'end':'road')+'&meet&shot');
  await page.waitForFunction(()=>window.__world?.ready,null,{timeout:60000});
  await page.evaluate(()=>{__world.manual=true;__world.time=1});
  async function follow(which) {
    const state=await page.evaluate(async which=>{
      const $=id=>document.getElementById(id);
      $('journey').click();
      if(which<0) $('districts').children[-which-1].click();
      else document.querySelectorAll('#tales section')[which].querySelector('button').click();
      const w=__world;
      for(let i=0;i<2700 && (!$('guidance').hidden || !$('crossing').hidden);i++) {
        if(!$('crossing').hidden) {
          await new Promise(r=>setTimeout(r,100));
        } else w.tick(.1,w.time+=.1,[],false);
      }
      w.tick(.02,w.time+=.02);
      const gl=$('gl').getContext('webgl2');
      return [w.info().scene,$('talk-label').textContent,$('talk').hidden,$('guidance').hidden,gl.getError(),w.state.x,w.state.z];
    },which);
    console.log(state);
    return state;
  }
  if(reverse) {
    for(let i=5;i>=0;i--) {
      const [id,,,idle,error]=await follow(-i-1);
      assert.equal(id,places[i]);
      assert.ok(idle && !error);
      await page.evaluate(()=>document.querySelector('#compare').click());
      await page.waitForFunction(()=>document.querySelector('#comparison').open && document.getElementById('scan').style.opacity==='1');
      const count=await page.evaluate(()=>{
        const pixels=id=>document.getElementById(id).getContext('2d').getImageData(0,0,960,768).data;
        for(const id of ['scan','model']) {
          const data=pixels(id),values=new Set();
          for(let i=0;i<data.length;i+=128)values.add(data[i]);
          if(values.size<12) throw Error(id+' is blank');
        }
        document.querySelector('#comparison').close();
        return document.querySelectorAll('#subject option').length;
      });
      console.log('Compared',count,'subjects available in',id);
    }
  } else for(let place=0;place<7;place++) {
    const [id,name,hidden,idle,error]=await follow(place===6?1:0);
    assert.equal(id,places[place]);
    assert.ok(idle && !hidden && name.endsWith(roles[place]) && !error);
    const lines=await page.evaluate(place=>{
      const $=id=>document.getElementById(id);
      $('talk').click();
      const buttons=()=>Array.from(document.querySelectorAll('#replies .activity'));
      const options=buttons().map(b=>b.textContent);
      $('bye').click();
      return options;
    },place);
    console.log(lines);
    for(const tale of tales) {
      const step=tale.stages.find(s=>s[0]===place);
      if(!step) continue;
      const answer=await page.evaluate(label=>{
        const $=id=>document.getElementById(id);
        __world.tick(.05,__world.time+=.05);
        $('talk').click();
        const button=Array.from(document.querySelectorAll('#replies button')).find(b=>b.textContent===label);
        if(!button) return 'missing '+label;
        button.click();
        const text=$('speech').textContent;
        $('bye').click();
        return text;
      },step[4]||step[2]);
      assert.equal(answer,step[5]||step[3]);
    }
  }
  assert.deepEqual(errors,[]);
  if(!reverse) {
    const progress=await page.evaluate(()=>JSON.parse(sessionStorage.getItem('qingming-journey-1')));
    assert.deepEqual(progress.steps,[6,4]);
    assert.equal(progress.coins,5);
  }
  console.log(reverse?'Reverse route and comparisons passed':'Completed both stories');
} finally {await browser.close()}
