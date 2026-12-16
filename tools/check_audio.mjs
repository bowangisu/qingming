// Serve the project root, then run node tools/check_audio.mjs http://127.0.0.1:8174
import {createRequire} from 'node:module';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT || 'playwright');
const base=process.argv[2] || 'http://127.0.0.1:8091';
const browser=await chromium.launch({executablePath:process.env.CHROMIUM,args:['--mute-audio']});
try {
  const page=await browser.newPage();
  // Exercise the same conversation markup and audio modules without starting WebGL.
  await page.route('**/src/world.js*',route=>route.fulfill({contentType:'text/javascript',body:''}));
  await page.route('https://**',route=>route.abort());
  await page.goto(base+'/world.html');
  // Exercise the actual conversation menus with one visible resident at
  // a time. Keep audio silent here and check the audio files below.
  const checked=await page.evaluate(async()=>{
    const {conversations,people,scripts}=await import('./src/conversations.js');
    const {places,residents,roles}=await import('./src/stories.js');
    const get=id=>document.getElementById(id);
    const check=(ok,message)=>{if(!ok) throw Error(message)};
    const noop=()=>{}, spoken=new Set();
    const voice={stop:noop,say(role,lines,text){
      check(lines===scripts[role] && Object.values(lines).includes(text),role+' missing clip for '+text);
    }};
    const view={vp:[.01,0,0,0,0,.03,0,0,0,0,0,0,0,0,0,10]};
    for(const [index,scene] of places.entries()) {
      const trip={index,save:{stage:'idle',coins:2},persist:noop,log:{menu:noop},quest:{offer:noop,nearby:noop}};
      const make=()=>conversations(scene,{yaw:0},{x:0,y:0,z:0},100,true,()=>false,noop,noop,noop,voice,trip);
      const chat=make();
      check(people[scene][residents[index]][0]===roles[index],scene+' quest speaker');
      const actor=(npc,x=0)=>({npc,pos:[x,0,110],scale:1,alpha:1,angle:0});
      const visit=(chat,npc)=>{
        chat.update([actor(npc)],view,true,.02);
        chat.talk();
        check(get('conversation').open && get('speaker').textContent===people[scene][npc][0],scene+' '+npc);
      };
      for(const [npc,[name,,hello,q,a,q2,a2,again]] of Object.entries(people[scene])) {
        for(const line of [hello,a,a2,again]) {
          check(line && !spoken.has(line),'Duplicate exchange: '+line);
          spoken.add(line);
        }
        visit(chat,npc);
        check(get('speech').textContent===hello,name+' greeting');
        const choices=()=>[...get('replies').querySelectorAll('button')];
        check(choices().some(b=>b.textContent.startsWith('Buy tea'))===['Innkeeper','Street vendor','Tea seller'].includes(name),name+' trade');
        for(const [question,answer] of [[q,a],[q2,a2]]) {
          choices().find(b=>b.textContent===question).click();
          check(get('speech').textContent===answer,name+' answer');
        }
        get('bye').click();
      }
      const back=make();
      for(const [npc,lines] of Object.entries(people[scene])) {
        visit(back,npc);
        check(get('speech').textContent===lines[7],npc+' return greeting');
        get('bye').click();
      }
      if(scene==='tavern') {
        back.update([actor('listener-1'),actor('listener-2',22)],view,true,.02);
        get('cycle-speaker').click();
        check(get('talk-label').textContent.endsWith(people.tavern['listener-2'][0]),'Cycle nearby');
        get('cycle-speaker').click();
        back.tap(innerWidth*.511,innerHeight*.39);
        check(get('speaker').textContent===people.tavern['listener-2'][0],'Overlapping listeners');
        get('bye').click();
      }
    }
    return spoken.size/4;
  });
  assert.equal(checked,168);
  console.log(checked,'individual menus and repeat visits passed');
  const summary=await page.evaluate(async()=>{
    const {scripts,cast}=await import('./src/conversations.js');
    const {mandarin}=await import('./src/mandarin.js');
    const {steps}=await import('./src/diancha.js');
    const {teaHost}=await import('./src/tea.js');
    const slots=new Map(steps.slice(0,-1).map(([t,,,key],i)=>[key,steps[i+1][0]-t]));
    slots.set('practice',slots.get('whisk'));
    slots.set('winning',slots.get('serve'));
    slots.set('broken',slots.get('serve'));
    const ctx=new OfflineAudioContext(1,1,24000);
    const clips=[];
    let seconds=0;
    for(const [role,lines] of Object.entries(scripts)) {
      for(const key in lines) {
        if(!mandarin[role]?.[key]?.match(/\p{Script=Han}/u)) throw Error(role+' '+key+' untranslated');
        if(!cast[role] || cast[role]==='local') throw Error(role+' missing Kokoro voice');
        const file=role.toLowerCase().replaceAll(' ','-')+'-'+key+'.mp3';
        for(const folder of ['','zh/']) clips.push({path:'assets/voices/'+folder+file,role,key});
      }
    }
    const count=clips.length;
    async function decode() {
      while(clips.length) {
        const {path,role,key}=clips.pop();
        const response=await fetch(path);
        if(!response.ok) throw Error(path);
        const clip=await ctx.decodeAudioData(await response.arrayBuffer());
        const samples=clip.getChannelData(0);
        const rms=Math.sqrt(samples.reduce((p,x)=>p+x*x,0)/samples.length);
        const minimum=role===teaHost && key==='enjoy' ? .8 : 1;
        if(clip.duration<minimum || !(rms>.015 && rms<.35)) throw Error(path);
        // Playback starts 75 ms after decoding. Leave space for the next cue.
        if(role===teaHost && slots.has(key) && clip.duration+.075>slots.get(key))
          throw Error('Tea narration overlaps the next step in '+path);
        seconds+=clip.duration;
      }
    }
    await Promise.all(Array.from({length:4},decode));
    return {roles:Object.keys(scripts).length,count,seconds};
  });
  console.log(summary);
  assert.equal(summary.roles,168);
  assert.equal(summary.count,714*2);
  await page.evaluate(async()=>{
    document.body.classList.add('ready');
    document.getElementById('about').hidden=false;
    const {scripts}=await import('./src/conversations.js');
    const {dialogue}=await import('./src/dialogue.js');
    window.voiceTest=dialogue(playing=>window.focusVoice=playing);
    window.say=key=>voiceTest.say('Wayfarer',scripts.Wayfarer,scripts.Wayfarer[key]);
  });
  await page.uncheck('#speak-lines');
  await page.evaluate(()=>say('hello'));
  assert.equal(await page.evaluate(()=>voiceTest.enabled),false);
  await page.check('#speak-lines');
  await page.evaluate(()=>{
    document.getElementById('conversation').showModal();
    say('hello');
    say('again');
  });
  await page.waitForFunction(()=>voiceTest.expression()>.05,null,{timeout:8000});
  assert.equal(await page.evaluate(()=>focusVoice),true);
  await page.waitForFunction(()=>!voiceTest.playing,null,{timeout:6000});
  assert.equal(await page.evaluate(()=>focusVoice),false);
  await page.route('**/wayfarer-first.mp3',route=>route.abort());
  await page.evaluate(()=>say('first'));
  await page.waitForFunction(()=>document.getElementById('voice-status').textContent);
  await page.unroute('**/wayfarer-first.mp3');
  await page.click('#replay');
  await page.waitForFunction(()=>voiceTest.playing);
  await page.click('#voice');
  assert.equal(await page.evaluate(()=>voiceTest.playing),false);
  assert.equal(await page.isChecked('#speak-lines'),false);
  assert.equal(await page.evaluate(()=>localStorage.getItem('qm-voice')),'off');
  await page.click('[data-language="zh"]');
  assert.equal(await page.locator('#voice-language').inputValue(),'zh');
  assert.equal(await page.evaluate(()=>voiceTest.enabled),false);
  assert.match(await page.innerText('#speech-zh'),/柳/);
  const loaded=page.waitForResponse(r=>r.url().endsWith('/zh/wayfarer-first.mp3'));
  await page.click('#voice');
  assert.ok((await loaded).ok());
  await page.waitForFunction(()=>voiceTest.expression()>.05);
  const english=page.waitForResponse(r=>r.url().endsWith('/voices/wayfarer-first.mp3'));
  await page.click('[data-language="en"]');
  assert.ok((await english).ok());
  assert.ok(await page.isHidden('#speech-zh'));
  await page.evaluate(()=>{voiceTest.stop();document.querySelector('#conversation').close()});
  await page.selectOption('#voice-language','zh');
  assert.equal(await page.evaluate(()=>localStorage.getItem('qm-voice-language')),'zh');
  await page.reload();
  await page.evaluate(async()=>{(await import('./src/dialogue.js')).dialogue(()=>{})});
  assert.equal(await page.locator('[data-language="zh"]').getAttribute('aria-pressed'),'true');
  console.log('Both languages, captions, mouth movement, replay, retry, mute and saved preferences passed');
} finally { await browser.close(); }
