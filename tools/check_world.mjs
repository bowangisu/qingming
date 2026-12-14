// Serve the project root, then run node tools/check_world.mjs [base URL].
// Uses the same Playwright installation as make_thumbs.mjs.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const base = process.argv[2] || 'http://127.0.0.1:8091';
const browser = await chromium.launch({ executablePath:process.env.CHROMIUM, args: ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 300 } });
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route('https://fonts.**', route => route.abort());
  for (const scene of ['gate', 'bridge', 'road', 'grain', 'end', 'tavern', 'willow']) {
    const painted = process.argv.includes('--painted');
    await page.goto(`${base}/world.html?scene=${scene}&shot&flat${painted ? '&painted' : ''}`);
    try {
      await page.waitForFunction(() => window.__world?.ready, null, { timeout: 30000 });
    } catch (error) {
      if (errors.length) throw new Error(scene + ' ' + errors.join('\n'));
      throw error;
    }
    await page.evaluate(() => { __world.manual = true; });
    const result = await page.evaluate(({scene,painted}) => {
      const w = window.__world;
      const canvas = document.querySelector('#gl'), gl = canvas.getContext('webgl2');
      const check = (ok, message) => { if (!ok) throw new Error(scene + ' ' + message); };
      const draw = opts => {
        w.set(opts); w.tick(0, 20);
        check(gl.getError() === gl.NO_ERROR, 'WebGL error');
        check([w.state.x, w.state.y, w.state.z].every(Number.isFinite), 'invalid porter position');
      };
      draw({ p: 0 });
      const painting = canvas.toDataURL();
      draw({ p: .45 });
      draw({ p: 1 });
      check(painting !== canvas.toDataURL(), 'did not lift');
      check(w.state.y > 0 && w.ground(w.state.x,w.state.z) === w.state.y, 'invalid walking start');
      draw({ yaw: 145, pitch: 15 });
      const atlas = performance.getEntriesByType('resource').some(entry => entry.name.includes('/sprites.'));
      check(atlas === painted, 'unexpected sprite texture load');
      if (scene === 'gate') {
        if(!painted) check(w.ground(6724,-648)===null,'walked through rampart');
        check((w.ground(7660,346) === null) === !painted, 'willow trunk collision');
        check(w.ground(7740,346) === 110, 'path beside the willow');
        const frame = canvas.toDataURL();
        w.tick(.12,21,['up']);
        check(canvas.toDataURL() !== frame, 'street did not animate');
        const x = 6937;
        // Ascend from the street, test the rail, then walk through the passage below.
        let y = 110;
        for (let z = -830; z <= -252; z += 2) {
          const next = w.ground(x, z);
          check(next >= y && next-y < 3, 'discontinuous stair at ' + z);
          y = next;
        }
        check(y === 516 && w.ground(x+50,-400) === null, 'landing or guard rail');
        draw({ x, z: -262 });
        check(w.state.y === 516, 'porter did not reach the landing');
        for (let i=6500; i<=7500; i+=10) check(w.ground(i,-74) === 110, 'passage blocked');
        draw({ x, z: -74 });
        check(w.state.y === 110, 'passage height');
      }
      if (scene === 'road') {
        for(const z of [38,147,380]) check(w.ground(36200,z)===null,'river is walkable '+z);
        for(let i=0;i<=100;i++) {
          const x=35950+5*i,z=254-(x-36209)*.0875;
          check(w.ground(x,z)!==null,'gap in plank bridge '+x);
        }
        for (const [x,z,y] of [[35984,274,120],[36001,273,130],[36200,250,140],[36417,236,130],[36434,235,120]]) {
          check(w.ground(x,z) === y, 'plank approach at ' + x);
        }
        draw({x:35945,z:277,yaw:-95-w.info().home.yaw,pitch:18,dist:640});
        for(let i=0;i<133;i++) w.tick(.05,21+i*.05,['up'],i===132);
        check(w.state.x>36435 && w.state.y===110,'could not walk across the river');
      }
      if (scene === 'tavern') {
        if(!painted) check(w.ground(4056,245)===null,'walked through tea table');
        check(w.ground(4410,375) === null, 'shopfront posts');
        for (let x=3500; x<5900; x+=20) check(w.ground(x,75) === 110, 'market street at ' + x);
      }
      if (scene==='grain' && !painted) {
        const {x,z}=w.state;
        for(const px of [26806,27570]) {
          for(let pz=503;pz>=191;pz-=4) check(w.ground(px,pz)===110,'gap in pier at '+[px,pz]);
          for(const dx of [-112,112]) check(w.ground(px+dx,290)===null,'walked off pier');
          check(w.ground(px,162)===null,'walked past pier end');
          draw({x:px,z:510,yaw:-w.info().home.yaw,pitch:21,dist:410});
          for(let i=0;i<95;i++) w.tick(.05,21+i*.05,['down'],i===94);
          check(w.state.z<196 && w.state.z>170 && w.state.y===110,'pier walk failed '+w.state.z);
        }
        draw({x,z});
      }
      if (scene === 'bridge') {
        const { L, boat } = w.info();
        if (!painted) {
          draw({ s: L*.22, dist: 86, yaw: 105, pitch: 8 });
          const feet = [w.state.x,w.state.y,w.state.z], head = [...feet];
          head[1] += 77;
          const [x,y] = w.project(head);
          check(x>0 && x<innerWidth && y>0 && y<innerHeight, 'portrait framing');
          draw({ s: L*.22, off: 120, dist: 405, yaw: -1, pitch: 16 });
          const panel = document.querySelector('#conversation');
          check(!document.querySelector('#talk').hidden, 'nearby conversation');
          document.dispatchEvent(new KeyboardEvent('keydown', { key: 'e', bubbles: true }));
          check(panel.open, 'start conversation');
          const words = document.querySelector('#speech'), greeting = words.textContent;
          document.querySelector('#replies button').click();
          check(words.textContent && words.textContent !== greeting, 'answer question');
          document.querySelector('#bye').click();
          check(!panel.open, 'end conversation');
          draw({ dist: 720 });
        }
        check(boat.crew === (painted ? 0 : 13), 'crew count');
        const view = document.querySelector('#boat-view');
        check(view.hidden === painted, 'boat view availability');
        if (!painted) {
          view.click();
          w.tick(.016, 20);
          check(view.getAttribute('aria-pressed') === 'true', 'enter boat view');
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
          check(view.getAttribute('aria-pressed') === 'false', 'leave boat view');
        }
        for (let i=0; i<40; i++) {
          const [x,y,z] = w.bridgeAt((i+.5)*L/40,120);
          check(Math.abs(w.ground(x,z)-y)<.001, 'deck height');
        }
        if(!painted) {
          // Same tap and start pose as the scroll-to-3D shot. Include
          // simulation-only steps so recording and play see the same crowd.
          w.set({s:L*.22,off:120,dir:1,target:[18720,1540]});
          let seen=false;
          for(let i=0;i<170;i++) {
            w.tick(1/30,32+i/30,[],i===169);
            const {x,z}=w.walker();
            for(const b of w.bodies()) {
              if(b.id==='deck-1') seen=true;
              check(Math.hypot(x-b.x,z-b.z)>=b.radius-.05,'overlap with '+b.id);
            }
          }
          check(seen && w.state.s>640,'could not pass spectators on the deck');
        }
        w.drama(true, 0);
        for (const t of [1,8,12,14,17,19,26,31]) w.tick(.016,t);
        check(gl.getError() === gl.NO_ERROR, 'near miss');
      }
      return w.info().scene;
    }, {scene,painted});
    assert.equal(result, scene);
    assert.deepEqual(errors, []);
    console.log(scene, 'ok');
  }
} finally {
  await browser.close();
}
