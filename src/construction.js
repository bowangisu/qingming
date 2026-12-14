// Relief for the painted meshes. All distances use the baker's master pixels.
// Pack the solid timbers into one static mesh per scene. UV.x is the value of
// the wood relative to the silk, UV.y is distance along the grain.
const add = (a, b, k = 1) => a.map((v, i) => v + b[i] * k);
const sub = (a, b) => add(a, b, -1);
const mix = (a, b, t) => add(a, sub(b, a), t);
const unit = a => { const l = Math.hypot(...a); return a.map(x => x / l); };
const cross = ([x,y,z], [u,v,w]) => [y*w-z*v, z*u-x*w, x*v-y*u];
const up = [0, 1, 0];
const lift = (p, y) => add(p, up, y);
const point = (m, i) => m.pos.slice(3 * i, 3 * i + 3);

export function timberFrame() {
  const vertices = [], indices = [], surface = [];
  function beam(a, b, width, height = width, value = .52, across = null) {
    const d = sub(b, a), length = Math.hypot(...d);
    if (length < .01) return;
    const axis = unit(d), side = unit(cross(axis, Math.abs(axis[1]) > .99 ? [0, 0, 1] : up));
    const top = cross(side, axis);
    const ring = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y]) => add((across || side).map(v => v * x * width / 2), top, y * height / 2));
    const lo = ring.map(r => add(a, r)), hi = ring.map(r => add(b, r));
    function quad(p, q, r, s, n, end = false) {
      const i = vertices.length / 8;
      vertices.push(...p, value, 0, ...n, ...q, value, 0, ...n,
        ...r, value, end ? 0 : length, ...n, ...s, value, end ? 0 : length, ...n);
      // Non-repeating offsets per timber, grain parallel to its axis.
      const u=a[0]*.71+a[2]*.23, v=a[1]+i*.71;
      const acrossFace=Math.hypot(...sub(q,p)), alongFace=Math.hypot(...sub(s,p));
      surface.push(u,v,0,0, u,v+acrossFace,0,0, u+alongFace,v+acrossFace,0,0, u+alongFace,v,0,0);
      indices.push(i, i+1, i+2, i, i+2, i+3);
    }
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      quad(lo[i], lo[j], hi[j], hi[i], unit(add(ring[i], ring[j])));
    }
    quad(...lo, axis.map(x => -x), true);
    quad(...hi, axis, true);
  }
  return { vertices, indices, beam, surface };
}

// tools/world_models.py traces two trapezoids and two end triangles. Keep
// their painted coordinates, including mirrored slopes. The four patches
// share the same profile at their hips. Leave the wall and collision data alone.
function curvedRoof(m, beam) {
  const [, eave, ridge] = m.arch.y, rise = ridge - eave;
  const major = m.id === 'gate-tower' || m.id === 'sun-tavern';
  const kick = rise * (major ? .19 : .115), dip = rise * .16;
  const n = major ? 16 : 8, rows = 6;
  const out = { ...m, pos: m.pos.slice(), uv: m.uv.slice(), nrm: m.nrm.slice(), idx: m.idx.slice(18), paintDepth: m.paintDepth.slice() };
  // The straight diagonal ink strokes would float above the new slopes.
  out.edges = [];
  for (let i = 0; i < m.edges.length; i += 6) {
    if (Math.max(m.edges[i+1], m.edges[i+4]) <= eave) out.edges.push(...m.edges.slice(i, i+6));
  }
  for (const start of [0, 4, 8, 11]) {
    const ids = [start, start+1, start+2, start < 8 ? start+3 : start+2];
    const pos = ids.map(i => point(m, i)), uv = ids.map(i => m.uv.slice(2*i, 2*i+2));
    const depth = ids.map(i => [m.paintDepth[i]]);
    const normal = m.nrm.slice(3*start, 3*start+3);
    const base = out.pos.length / 3;
    const at = (u, v) => {
      const interp = ([a,b,c,d]) => mix(mix(a,b,u), mix(d,c,u), v);
      const dy = kick * (2*u-1)**4 * (1-v)**3 - dip * 4*v*(1-v);
      return [lift(interp(pos), dy), interp(uv), interp(depth)[0]];
    };
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i <= n; i++) {
        const [p, t, z] = at(i/n, j/rows);
        out.paintDepth.push(z);
        out.pos.push(...p); out.uv.push(...t); out.nrm.push(...normal);
        if (!i || !j) continue;
        const k = base + j*(n+1) + i;
        out.idx.push(k-n-2, k-n-1, k);
        if (j < rows || start < 8) out.idx.push(k-n-2, k, k-1);
      }
    }
    // Close the raised corners down to the original fascia.
    for (let i = 0; i < n; i++) {
      const a = at(i/n, 0)[0], b = at((i+1)/n, 0)[0];
      const k = out.pos.length / 3;
      const fascia = unit(cross(up, sub(pos[1],pos[0])));
      for (const [j,p] of [a,b].entries()) {
        const t = 2*(base+i+j);
        out.pos.push(p[0], eave-1, p[2]); out.uv.push(out.uv[t], out.uv[t+1]);
        out.nrm.push(...fascia); out.paintDepth.push(out.paintDepth[t/2]);
      }
      out.idx.push(base+i, k, k+1, base+i, k+1, base+i+1);
      beam(a, b, 9, 7, .38);
    }
    if (start < 8) for (const u of [0, 1]) {
      for (let j = 0; j < rows; j++) {
        beam(lift(at(u, j/rows)[0], 4), lift(at(u, (j+1)/rows)[0], 4), major ? 14 : 9, 9, .47);
      }
    }
  }
  const a = point(m, 3), b = point(m, 2);
  beam(lift(a, 6), lift(b, 6), 15, major ? 19 : 12, .4);
  if (major) for (const p of [a,b]) {
    const outward = unit(sub(p, mix(a,b,.5)));
    beam(lift(p, 4), lift(add(p, outward, 12), 34), 17, 18, .43);
    beam(lift(add(p, outward, 12), 30), lift(add(p, outward, 4), 45), 13, 13, .46);
  }
  return out;
}

function storefrontDepth(m) {
  if (m.open || m.kind !== 'traced') return 0;
  return m.id === 'sun-tavern' ? 66 : m.arch.style === 'shop' ? 23 : 0;
}

// Include the outside line of posts when testing the walker and camera.
export function wallPlan(m) {
  const [a,b,c,d] = m.foot.pts, depth = storefrontDepth(m);
  if (!depth) return m.foot.pts;
  const out = unit(sub(a,d));
  return [add(a,out,depth), add(b,out,depth), c, d];
}

// The four inner corners of the soffits sit on the posts, even for
// buildings where the footprint follows the roof instead of the walls.
function frameHall(m, beam) {
  const [g, e] = m.arch.y, h = e-g;
  const tower = m.id === 'gate-tower', tavern = m.id === 'sun-tavern';
  const walls = [17,25,33,41].map(i => point(m,i));
  const center = mix(mix(walls[0], walls[2], .5), mix(walls[1], walls[3], .5), .5);
  const scale = Math.min(1.7, Math.max(.65, h/215));
  for (let i = 0; i < 4; i++) {
    const a = walls[i], b = walls[(i+1)%4], along = unit(sub(b,a));
    let out = cross(up, along);
    if (Math.hypot(...sub(add(a,out),center)) < Math.hypot(...sub(a,center))) out = out.map(x => -x);
    const bays = Math.max(1, Math.round(Math.hypot(...sub(b,a)) / m.arch.bay));
    const at = (u, y, d=0) => add(lift(mix(a,b,u), y),out,d);
    beam(at(0,-12*scale),at(1,-12*scale),15*scale,13*scale,.42);
    if (!m.open) beam(at(0,-h+9),at(1,-h+9),15,17,.64);
    for (let j = 0; j <= bays; j++) {
      const p = at(j/bays, 0);
      if (j < bays && (!m.open || i%2 === 0 || j === 0)) {
        beam(lift(p,-h),p,9*scale,9*scale,.51);
        beam(lift(p,-h),lift(p,-h+13),14*scale,14*scale,.78);
      }
      const cap = lift(p,-24*scale);
      beam(add(cap,out,-3),add(cap,out,13*scale),10*scale,10*scale,.57);
      if (tower || tavern || m.open) {
        const q = add(lift(cap,7*scale),out,10*scale);
        beam(add(q,along,-16*scale),add(q,along,16*scale),8*scale,7*scale,.69);
        for (const sign of [-1,1]) {
          const r = add(q,along,sign*13*scale);
          beam(r,add(lift(r,11*scale),out,6*scale),6*scale,7*scale,.46);
        }
      }
    }
    // A covered shopfront has a recessed door behind the outer line of posts.
    const projection = storefrontDepth(m);
    if (!i && projection) {
      const lintel = tavern ? -h + Math.round(h*.49) - 10 : -15;
      const front = (u, y) => at(u, y, projection);
      beam(front(0,lintel),front(1,lintel),13,14,.47);
      for (let j=0; j<=bays; j++) {
        const u = j/bays;
        beam(front(u,-h),front(u,lintel),11,11,.55);
        beam(front(u,-h),front(u,-h+12),17,17,.79);
        beam(front(u,lintel),at(u,lintel),10,12,.47);
      }
      // Shallow counters either side of an entrance at least one bay wide.
      for (let j=0; j<bays; j++) {
        if (Math.abs(j+.5-bays/2) < .75) continue;
        const left = j/bays, right = (j+1)/bays;
        beam(at(left,-h+46,13),at(right,-h+46,13),28,6,.74);
        beam(at(left,-h+24,9),at(right,-h+24,9),14,40,.47);
      }
    }
    if ((tower || tavern) && (i === 0 || i === 2)) {
      const floor = Math.round(h * (tower ? .31 : .49));
      const level = -h + floor, depth = tower ? 44 : 72;
      beam(at(0,level,depth/2),at(1,level,depth/2),depth,13,.52);
      for (let j=0; j<=bays; j++) {
        beam(at(j/bays,level-40),at(j/bays,level-5,depth-6),10,10,.45);
      }
      const rail = (u,y) => at(u,level+y,depth-3);
      const segments = bays*3;
      for (let j=0; j<=segments; j++) {
        if (tower && !i && Math.abs(j/segments-.5)<.09) continue;
        const w = j%3 ? 4 : 7;
        beam(rail(j/segments,4),rail(j/segments,j%3 ? 49 : 57),w,w,.53);
      }
      for (const y of [20,48]) {
        const ranges = tower && !i ? [[0,.41],[.59,1]] : [[0,1]];
        for (const [u,v] of ranges) beam(rail(u,y),rail(v,y),7,6,.68);
        for (const u of [0,1]) beam(rail(u,y),at(u,level+y),7,6,.58);
      }
      if (tower && !i) {
        const steps = Math.round(floor/9), rise = (floor+6)/steps, run = 13;
        for (let j=0; j<steps; j++) {
          const y = -h + (j+.5)*rise, d = depth + (steps-.5-j)*run;
          beam(at(.41,y,d),at(.59,y,d),run+.3,rise+.3,.77);
        }
        for (const u of [.41,.59]) {
          for (const y of [-9,42]) beam(at(u,-h+y,depth+steps*run),at(u,level+y,depth),9,y<0?22:8,.5);
          for (const t of [0,.5,1]) {
            const p = at(u,-h+floor*t,depth+steps*run*(1-t));
            beam(lift(p,-10),lift(p,52),9,9,.59);
          }
        }
      }
    }
  }
}

// The deck is rotated in plan. Extend both long edges along their own axis.
export function plankSteps(m) {
  const [a,b,c,d] = m.foot.pts, [bank,top] = m.arch.y;
  const steps = [], run = 17;
  for (const [left,right,other] of [[a,d,b],[b,c,a]]) {
    const axis = unit(sub(left,other));
    const at = (p,i) => add(p,axis,i*run);
    for (let i=0; i<2; i++) {
      const poly = [at(left,i),at(left,i+1),at(right,i+1),at(right,i)];
      steps.push({poly, run, y: bank+(top-bank)*(2-i)/3});
    }
  }
  return steps;
}

function plankDeck(m, beam) {
  const [a,b,c,d] = [0,1,2,3].map(i => point(m,i));
  const at = (u,v,y) => lift(mix(mix(a,b,u),mix(d,c,u),v),y);
  const h = m.arch.y[1]-m.arch.y[0];
  for (const v of [.08,.92]) {
    beam(at(0,v,-9), at(1,v,-9), 9, 13, .43);
    for (const u of [.04,.35,.65,.96]) beam(at(u,v,-m.arch.y[1]-10), at(u,v,-7), 11, 11, .52);
  }
  // Low stepped approaches at each end lead onto the plank surface.
  const length = Math.hypot(...sub(a,b));
  for (const {poly,run,y} of plankSteps(m)) {
    const rise = y-m.arch.y[0];
    const mid = ([x,z]) => [x,y-rise/2,z];
    beam(mid(mix(poly[0],poly[1],.5)),mid(mix(poly[2],poly[3],.5)),run,rise,.74);
  }
  const count = Math.max(1, Math.round(length/16));
  const across = unit(sub(b,a)), width = Math.hypot(...sub(a,b))/count;
  for (let i=0; i<count; i++) {
    const u = (i+.5)/count;
    beam(at(u,0,-2), at(u,1,-2), width-.8, 6, .79+.07*Math.sin(i*13.4), across);
  }
}

export function dressModel(m, beam) {
  // A traced roof with soffits starts with 14 slope vertices, followed
  // by four pairs of quads (soffit, fascia). Ignore roof-only models.
  if (m.kind === 'traced' && m.pos.length >= 46*3 && m.nrm[14*3+1] === -1) {
    frameHall(m, beam);
    return curvedRoof(m, beam);
  }
  if (m.id === 'well') {
    // A timber curb around the square well, with a dark recess below its lip.
    const rim = [0,1,6,7].map(i => point(m,i));
    const width = Math.hypot(...sub(rim[0],rim[1]));
    beam(mix(rim[0],rim[3],.5),mix(rim[1],rim[2],.5),width-6,2,.23);
    for (let i=0; i<4; i++) {
      const a = rim[i], b = rim[(i+1)%4];
      beam(lift(a,5),lift(b,5),19,15,.56);
      beam(lift(a,-25),lift(b,-25),12,9,.44);
      beam(lift(a,-30),lift(a,10),17,17,.61);
    }
  }
  if (m.kind === 'awning' || m.kind === 'table') {
    const corners = [0,1,2,3].map(i => point(m,i));
    if (m.id === 'plank-bridge') plankDeck(m, beam);
    else for (let i=0; i<4; i++) {
      const p = corners[i], q = corners[(i+1)%4];
      beam(lift(p,-3),lift(q,-3),5,6,.54);
      beam([p[0],m.foot.y,p[2]],p,5,5,.58);
    }
    return m;
  }
  if (m.kind === 'umbrella') {
    const apex = point(m,0);
    for (let i=0; i<m.pos.length/3; i+=3) {
      const a = point(m,i+1), b = point(m,i+2);
      beam(apex,a,2,2,.61);
      beam(a,b,3,5,.49);
      if (i%6 === 0) beam(lift(apex,-m.foot.r*.52),mix(apex,a,.63),2.4,2.4,.56);
    }
    beam(lift(apex,-8),lift(apex,9),7,7,.44);
  }
  return m;
}

// The walking surface stays on the analytic arch. Follow it with open
// balustrades, cross beams projecting past the deck, and interlocking braces.
export function frameBridge(sh, beam) {
  const { L, W, deck, soffit, rail, at } = sh;
  const bays = 24;
  const p = (i, off, y=0) => at(L*i/bays,off,deck(L*i/bays)+y);
  const rib = (i, off) => at(L*i/bays,off,soffit(L*i/bays)+5);
  for (let i=0; i<=bays; i++) {
    beam(p(i,-14,-10),p(i,W+14,-10),11,12,.48);
    for (const [edge,dir] of [[0,-1],[W,1]]) {
      beam(p(i,edge,-13),p(i,edge,rail+6),7,7,.49);
      beam(p(i,edge,rail+4),p(i,edge,rail+9),10,10,.72);
      if (i === bays) continue;
      for (const y of [rail,rail*.42,-3]) beam(p(i,edge,y),p(i+1,edge,y),7, y<0 ? 9 : 5,.58);
      beam(p(i+.5,edge,0),p(i+.5,edge,rail),4,4,.6);
      beam(rib(i,edge+dir*3),rib(i+1,edge+dir*3),12,13,.48);
      if (i%2 === 0) {
        beam(rib(i,edge+dir*6),p(i+2,edge+dir*6,-16),7,10,.63);
        beam(p(i,edge+dir*5,-16),rib(i+2,edge+dir*5),8,9,.51);
      }
    }
    if (i>0 && i<bays) beam(rib(i,-11),rib(i,W+11),12,15,.55);
    if (i<bays) for (const off of [.18,.39,.61,.82]) beam(rib(i,W*off),rib(i+1,W*off),13,19,.49);
  }
}

// The baker emits three quads around each mouth. Take the sill corners
// from the piers and the head corners from the masonry above the opening.
function gatePortals(base, beam) {
  for (const [out, a, b, c, d] of [[-1,25,28,32,33], [1,14,19,23,22]]) {
    const [near, far, headNear, headFar] = [a,b,c,d].map(i => point(base,i));
    const h = headNear[1] - near[1];
    // Continue the batter up through the cap. Offset the jambs away
    // from the road so even their broad feet stay outside the passage.
    const at = (side, y, depth, inset) => {
      const [x, level, z] = side < 0 ? mix(near,headNear,y/h) : mix(far,headFar,y/h);
      return [x + out*depth, level, z + side*inset];
    };
    for (const s of [-1,1]) {
      beam(at(s,0,6,19),at(s,h+3,6,19),20,20,.45);
      beam(at(s,0,7,19),at(s,24,7,19),27,27,.73);
      beam(at(s,h-17,9,19),at(s,h+2,9,19),27,27,.55);
    }
    for (const [y,overhang,depth,height,tone] of [[12,36,30,24,.4],[27,42,37,7,.65],[35,49,46,10,.46]]) {
      const end = s => at(s,h+y,depth/2-5,overhang);
      beam(end(-1),end(1),depth,height,tone);
    }
  }
}

// The long flight ends on the outer lip of the masonry. Stop there so the
// street under the tower retains its own, unambiguous walking height.
export function gateStair(models, beam) {
  const base = models.find(m => m.id === 'gate-platform');
  const tower = models.find(m => m.id === 'gate-tower');
  if (!base || !tower) return null;
  gatePortals(base, beam);
  const [g, top] = base.arch.y;
  const [left,,front] = point(base, 0), [right,,back] = point(base, 6);
  const x = (tower.foot.pts[0][0] + tower.foot.pts[1][0])/2;
  const count = Math.ceil((top-g)/10), run = 13, rise = (top-g)/count;
  const landing = front-24, foot = landing-count*run;
  const step = (i, dx, dy) => [x+dx, g+i*rise+dy, foot+i*run];
  for (let i=0; i<count; i++) {
    const p = step(i,0,rise/2);
    beam([x-52,p[1],p[2]+run/2], [x+52,p[1],p[2]+run/2], run+.3, rise+.3, .8);
  }
  beam([x-52,top-6,front-12], [x+52,top-6,front-12], 25, 12, .8);
  for (const sign of [-1,1]) {
    const dx = sign*52;
    for (const y of [-8,21,47]) {
      beam(step(0,dx,y),step(count,dx,y),11,y<0 ? 34 : 8,.53);
      beam(step(count,dx,y), [x+dx,top+y,front],11,y<0 ? 27 : 8,.53);
    }
    for (let i=0; i<=count; i+=4) beam(step(i,dx,-18),step(i,dx,57),10,10,.63);
    const edge = sign < 0 ? left : right;
    for (const [a,b] of [[[edge,top,front],[x+dx,top,front]],[[edge,top,front],[edge,top,back]]]) {
      const bays = Math.ceil(Math.hypot(...sub(a,b))/56);
      for (const y of [3,21,47]) beam(lift(a,y),lift(b,y),y===3 ? 18 : 7,8,.64);
      for (let j=0; j<=bays; j++) {
        const p = mix(a,b,j/bays);
        beam(p,lift(p,55),7,7,.53);
        beam(lift(p,53),lift(p,58),11,11,.71);
      }
    }
  }
  return { top, pts: [[x-52,foot],[x+52,foot],[x+52,front],[x-52,front]], height(px,z) {
    if (z < foot || z > front || Math.abs(px-x) > 60) return undefined;
    if (Math.abs(px-x) > 39) return null;
    return Math.min(top, g+(z-foot)*rise/run);
  } };
}

// A walk-in river shop has a clear central aisle and a projecting counter
// on either side. Use the same local coordinates as build_landmarks.shop.
export function shopWalls(m) {
  const [a,b,,d]=m.foot.pts;
  const w=Math.hypot(...sub(b,a));
  const bays=Math.min(5,Math.max(2,Math.round(w/m.arch.bay)));
  const half=48*bays, door=96*Math.floor(bays/2)+48-half;
  const sign=m.id==='thatched-shed' ? -1 : 1;
  const point=(x,z)=>add(add(a,sub(b,a),.5+sign*x/(2*half)),sub(d,a),.5+sign*z/180);
  const box=(x,z,u,v)=>[point(x,z),point(u,z),point(u,v),point(x,v)];
  const walls=[box(-half,54,half,95),box(-half-5,-97,-half+12,90),box(half-12,-97,half+5,90)];
  if(door-24>-half) walls.push(box(-half,-108,door-21,-67));
  if(door+48<half) walls.push(box(door+21,-108,half,-67));
  return walls;
}
