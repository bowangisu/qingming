// A scene of the scroll rebuilt in 3D, as a small world you can walk round (world.html?scene=<id>, the Rainbow Bridge
// by default). The painting is read as an oblique view of that world (tools/make_world.py): a point (X, Y, Z) is
// painted at u = X + a·Z, v = c − s·Z − Y, with any river at Y = 0 and the land raised to Y = bank. So the ground needs
// no texture of its own: every fragment of it looks up the painting at its own painted position, and seen from the
// painter's direction the ground is the scroll exactly. Where the painting shows something that is rebuilt here (a
// building, a boat, the bridge) or a strip it never shows (the water behind a bank), the ground is filled with the
// painting's blank water or silk in the tone around it. The Rainbow Bridge is a designed arch whose faces are the
// painted bridge, stretched between its curves; the porter and the crowd walk in world space. The scene
// opens as the painting, flat, and lifts into 3D.

import { diancha } from './diancha.js';
import { bindAtlas } from './atlas.js';
import { dressModel, frameBridge, gateStair, plankSteps, timberFrame, shopWalls, wallPlan } from './construction.js';
import { buildGrainBoat } from './grain-boat.js';
import { animalSkinning, poseAnimal, contacts } from './animals.js';
import { parked, trips, channel, drive, team, riderHeading } from './transport.js';
import { rowingShader } from './skiff.js';
import { buildStreet, companions, women, tradeDress } from './street.js';
import { footprint, nearbyBodies, walk, shoulderTurn } from './collision.js';
import { renderQuality } from './quality.js';
import { districtMarket, drawMarket, wharfRoute } from './morning.js';
import { daylight, sunSlope, morningSlope, drawSky, buildHorizon } from './daylight.js';
import { festival, react, windShader, riverShader } from './festival.js';
import { catalogue,comparison } from './compare.js';
import { journey } from './journey.js';
import { names,residents,places } from './stories.js';
import { seller, teaStall } from './tea.js';
import { districtFleet, distanceTo, launch, freeWater } from './fleet.js';
import { conversations, voice } from './conversations.js';
import { landscape, earthShader, roads } from './landscape.js';
import { materials } from './materials.js';
import { playerScale, advance, begin, newMotion, stepDistance, swingLoads, turn } from './porter.js';
import { stridePose, skinning, poseUniforms, clothMotion, fabricMotion, silkPrint, eyeShading } from './skeleton.js';
import { dialogue } from './dialogue.js';
import { isCity, cityIds, laneZ, giveWay, cityTextures, cityStream, districtAt, joinCity, fitLandmarks, alignedViews, surveyView } from './city.js';
import { music } from './music.js';

const params = new URLSearchParams(location.search);
const PAINTED = params.has('painted'); // retain the cut-paper interpretation for comparison
const DAYLIGHT = !PAINTED && !params.has('classic');
const BLENDER = DAYLIGHT && params.get('blender')!=='off';
const quality=renderQuality(params);
const MORNING=BLENDER && params.get('blender')!=='first' && quality.mode!=='original';
const REDUCED = matchMedia('(prefers-reduced-motion: reduce)').matches || params.has('still');
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = t => t * t * t * (t * (t * 6 - 15) + 10);
const rad = d => d * Math.PI / 180;
const $ = s => document.querySelector(s);
const connected=!PAINTED && !params.has('district');
// Preserve bookmarks to the original wayside demonstration.
if(params.get('scene')==='willow' && (params.get('meet')===teaStall.id || params.get('activity')==='tea')) {
  params.set('scene',teaStall.district);
  history.replaceState(null,'','?'+params+location.hash);
}
let character='male';
try {if(localStorage.getItem('qm-character')==='female')character='female'}catch {}
// The connected world uses the wharf's 104-unit walker for all districts.
// Keep horizontal stride and basket reach distinct from standing height.
const playerHeight=()=>S.walker.height*(world.street?playerScale.vertical:1);
const playerWidth=()=>S.walker.height*(world.street?playerScale.horizontal:1);
let SCENE = /^[a-z]{1,20}$/.test(params.get('scene') || '') ? params.get('scene') : 'bridge';


// ------------------------------------------------------------------------------------------------------- shaders
const VS = `#version 300 es
in vec3 aPos; in vec2 aUV; in vec3 aNrm; in float aPaintDepth;
uniform mat4 uVP, uModel;
uniform highp int uMode;
uniform vec4 uPose;
uniform float uWind;
uniform vec3 uFooting; // world-space deck grade and signed foot lift for the porter
in vec4 aSurface;
out vec4 vSurface; out vec3 vRest;
out vec3 vPigment;
flat out float silkPart;
uniform int uLine;          // 1: an ink line, a ribbon a few px wide: aPos one end, aNrm the other, aUV.x the side
uniform vec2 uViewport;     // half the canvas, px
uniform float uLineW;
out vec3 vPos; out vec2 vUV; out vec3 vNrm; out float vPaintDepth;
${skinning}
${fabricMotion}
${animalSkinning}
${rowingShader}
${windShader}
void main() {
  vec3 local = aPos, normal=aNrm;
  silkPart=uMode==16?abs(aUV.y):0.;
  vRest=aPos; vSurface=aSurface;
  vPigment = vec3(0.);
  if(uMode==24) {
    float v=aUV.y, flow=breeze(aPos.xz);
    float fold=sin(aUV.x*61.+v*5.-uWind*3.4);
    local.xz+=v*v*flow*(vec2(18.,7.)+aNrm.xz*6.*fold);
    local.y+=v*v*flow*(3.+1.7*fold);
    normal=normalize(aNrm+vec3(0.,v*flow*(.33+.21*fold),0.));
  }
  if (uMode == 16 || uMode == 17 || uMode == 18 || uMode==22 || uMode==23) {
    uint c = uint(abs(aUV.x));
    vPigment = vec3(c >> 16u, (c >> 8u) & 255u, c & 255u) / 255.;
    float joint = abs(aUV.y), side = sign(aUV.y);
    if (uMode==22) {
      local.xz+=aUV.y*vec2(5.4,2.3)*breeze(aPos.xz)*(1.+.33*sin(aPos.y*.18-uWind*4.));
    } else if (uMode==16 && uRig==1) {
      mat4 bone=skin(joint,side,aPos.y);
      if (aSurface.z>0.) local.y+=aSurface.w*uBlink;
      if(joint==6.) {
        // Jaw, lip corners and eyebrows have independent expression weights.
        float mouth=1.-smoothstep(1.1,2.75,abs(aPos.z));
        float jaw=(1.-smoothstep(84.7,85.09,aPos.y))*smoothstep(2.,6.,aPos.x);
        local.y-=uExpression.x*jaw*mouth*.91;
        local.y+=uExpression.y*smoothstep(4.,6.,aPos.x)*max(0.,1.-abs(aPos.y-90.25))*.49;
      }
      local=(bone*vec4(local,1.)).xyz;
      normal=mat3(bone)*normal;
      drape(local,normal,aPos,joint,side);
    } else if (uMode==18 && joint==7.) {
      float weight=smoothstep(0.,165.,local.x);
      float phase=uWind*2.9-local.x*.068+uModel[3].z*.033;
      local.z+=weight*13.*sin(phase);
      local.y+=weight*6.*cos(phase*.76);
      normal.x+=weight*.42*cos(phase);
    } else if (uMode == 17) {
      if (aUV.y==1.) {
        vec2 q=local.xz+uModel[3].xz;
        local.xz+=vec2(7.,3.)*breeze(q)*sin(.026*local.y-uWind*1.52);
      }
      float extent = smoothstep(170.,750.,local.y);
      local.xz += extent * vec2(14.,6.) * breeze(local.xz+uModel[3].xz)*(1.+.37*sin(local.y*.028-uWind*2.8));
    } else if (uMode==16 && joint==16.) {
      // Pivot the steering sweep at the pilot's grip.
      vec2 d=local.xz-vec2(34.,27.);
      float a=uPose.x-.21*uPose.z;
      local.xz=vec2(34.,27.)+mat2(cos(a),sin(a),-sin(a),cos(a))*d;
    } else if (uMode==16 && (joint==14. || joint==15.)) {
      local=rowStroke(local,joint,side);
    } else if (uMode==16 && joint>=8. && joint<=13.) {
      local=animalPose(local,joint,side);
      if (aSurface.z>5.5) vPigment*=mix(vec3(.73,.69,.66),vec3(1.13,1.10,1.05),uPose.w);
    } else if (joint == 4. || joint == 3.) {
      vec2 pivot = joint == 4. ? vec2(0.,41.) : vec2(1.+side*12.,74.);
      float a = joint == 4. ? -uPose.y : (side > 0. ? uPose.z : uPose.w);
      local.xy = pivot + mat2(cos(a),sin(a),-sin(a),cos(a))*(local.xy-pivot);
    } else if (joint > 0. && joint<=5.) {
      float stride = side * uPose.x;
      float weight = 1.-smoothstep(3.,joint==5.?69.:47.,aPos.y);
      if (joint == 2.) local.x -= stride * (72.-local.y)*.32;
      else {
        local.x += stride*weight*(joint==5.?14.:12.);
        if (joint == 1. && aUV.x < 0.) {
          local.y += weight * max(side*uFooting.z,0.);
          local.x += sin(weight*3.14159)*max(side*uFooting.z,0.)*.62;
        } else local.y += weight*stride*stride*2.;
      }
    }
  }
  if (uMode == 16 && uRig==0 && aUV.x < 0.) {
    float bend = smoothstep(12.,55.,local.y);
    local.y -= (abs(aUV.y)==3. ? 1. : bend) * min(2.2,1.65*uPose.x*uPose.x);
  }
  vec4 p = uModel * vec4(local, 1.);
  if (uMode == 16 && abs(aUV.y)==1. && aUV.x < 0.) {
    p.y += dot(p.xz-uModel[3].xz,uFooting.xy)*(1.-smoothstep(6.,40.,aPos.y));
  }
  if(uMode==16 && uRig==1 && aUV.y==0. && aUV.x<0. && aPos.y<46.) {
    float loose=(1.-smoothstep(28.,46.,aPos.y))*smoothstep(7.,12.,length(aPos.xz));
    p.xz+=loose*vec2(2.8,1.2)*breeze(uModel[3].xz)*(.8+.26*sin(aPos.z*.42-uWind*4.));
  }
  vPaintDepth = aPaintDepth; vPos = p.xyz; vUV = aUV; vNrm = mat3(uModel) * normal;
  if (uMode == 18) vUV = vec2(aPos.x + aPos.z*.17, aPos.y + aPos.z*.84);
  if ((uMode == 16 || uMode == 18) && aUV.x < 0.) {
    vPaintDepth = -1.;
    vUV = vec2(aPos.x + aPos.z*.77, aPos.y + aPos.z*.13);
  }
  vec4 c = uVP * p;
  if (uLine == 1) {
    vec4 c1 = uVP * (uModel * vec4(aNrm, 1.));
    vec2 a = c.xy / c.w * uViewport, b = c1.xy / c1.w * uViewport;
    vec2 d = normalize(b - a + vec2(1e-4, 0.));
    c.xy += vec2(-d.y, d.x) * aUV.x * uLineW / uViewport * c.w;
    c.z -= .00012 * c.w;                 // just in front of the surface it outlines
  }
  gl_Position = uMode==19 ? vec4(aUV*vec2(2.,-2.)+vec2(-1.,1.),1.,1.) : c;
}`;

const FS = `#version 300 es
precision highp float;
in vec3 vPigment;
${silkPrint}
${eyeShading}
in vec3 vPos; in vec2 vUV; in vec3 vNrm; in float vPaintDepth;
uniform highp int uMode;        // 0 river, 1 bank, 2 revetment, 3 textured mesh, 4 cut-out, 5 soft shadow, 6 marker, 7 flat colour,
                          // 8 the painting, flat, 9 painted surface (vUV holds the painting px it shows), 10 painted post
uniform vec3 uMap;        // a, s, c
uniform vec4 uRegion;     // the painting px the paint texture covers
uniform sampler2D uPaint, uMasks, uTone, uSilk, uWater, uTex, uPaint2;   // the painting in two halves
uniform vec2 uSilkSize, uWaterSize;
uniform vec3 uEye, uHome; // the camera; the direction back toward the painter's own view
uniform vec3 uMist;
uniform highp sampler2DShadow uSun, uMoving;
uniform mat4 uSunVP;
uniform float uLift;
uniform bool uReflection;
uniform vec4 uFog;        // distance fog start, end; fade round the scene's centre, start, end
uniform vec2 uCenter;
uniform float uTime, uAlpha, uShade;
uniform vec4 uSkiff;
uniform vec4 uHull; // bow and longitudinal axis in the water plane
uniform vec4 uColor;
uniform sampler2D uRefl;  // the scene mirrored in the water's plane, at half size
uniform float uReflK;
uniform vec2 uViewport;
uniform int uArch;        // how a building is drawn where the painting shows nothing of it: 0 not at all (boats), 1 plaster
                          // and timber with lattice windows, 2 a shop front, 3 brick, 4 thatch, 5 mat, 6 boards
uniform vec4 uArchY;      // its ground, eave and ridge heights, its bay width
uniform sampler2D uDepth; // what the painter saw at each point: how near the nearest rebuilt surface (RG), a cut-out (B)
uniform vec2 uDepthRange;
out vec4 fragColor;

float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p), u = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) { float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 17.1; a *= .5; } return v / .9375; }

${BLENDER && params.get('blender')!=='first' ? '#define STUDY_DETAIL' : ''}
${MORNING ? '#define MORNING' : ''}
${materials}
${daylight}
${earthShader}
${riverShader}
uniform float uSurge;
vec2 painted(vec3 p) { return vec2(p.x + uMap.x * p.z, uMap.z - uMap.y * p.z - p.y); }
vec2 inRegion(vec2 q) { return (q - uRegion.xy) / (uRegion.zw - uRegion.xy); }
uniform vec4 uStrips;
vec3 paintAt(vec2 uv) {
  if(uRegion.z>38000.) {
    float u=clamp(uv.x,0.,.999999)*38414./2048.;
    int tile=int(floor(u)), slot=tile%4;
    vec2 local=vec2(fract(u),uv.y);
    vec2 coord=(vec2(slot%2,slot/2)+clamp(local,.0004,.9996))*.5;
    vec3 detail=textureGrad(uPaint2,coord,dFdx(vec2(u,uv.y))*.5,dFdy(vec2(u,uv.y))*.5).rgb;
    return mix(texture(uPaint,uv).rgb,detail,float(uStrips[slot]==float(tile)));
  }
             // both halves sampled, so mip levels stay right across the seam
  vec2 a = vec2(uv.x * 2., uv.y), b = vec2(uv.x * 2. - 1., uv.y);
  return mix(texture(uPaint, a).rgb, texture(uPaint2, b).rgb, step(.5, uv.x));
}
vec3 tone(vec2 uv, float land) {      // the tone texture holds the water's tone above the land's
  return texture(uTone, vec2(uv.x, clamp(uv.y, .004, .996) * .5 + land * .5)).rgb;
}
vec3 weave(sampler2D t, vec2 q, vec2 size) { return texture(t, q / size).rgb * 2.; }

// lines w units wide every period units along x, antialiased
float grid(float x, float period, float w) {
  float d = abs(fract(x / period + .5) - .5) * period, aa = fwidth(x) * .8 + .02;
  return 1. - smoothstep(w * .5 - aa, w * .5 + aa, d);
}
// a building as a painter of the time would build it up, in the tones of the silk round it: grey tiles in courses with
// their rolls running down the slope, a dark ridge and eave; timber posts and lintels over plaster with lattice
// windows, or a shop front of plank doors under a lattice; brick in courses; thatch; woven mat; rafters under the eaves
vec3 archAt(vec3 p, vec3 N, vec3 silk) {
  float y0 = uArchY.x, ye = uArchY.y, yr = uArchY.z, bay = uArchY.w;
  vec3 ink = silk * vec3(.3, .25, .21), timber = silk * vec3(.56, .43, .33), plaster = silk * 1.03;
  if (N.y < -.5) {                                    // under the eaves, or a passage's vault
    if (uArch == 3) return mix(silk * vec3(.62, .58, .53), ink, max(grid(p.x, 18., 1.3), grid(p.z, 9., 1.3)) * .4);
    return mix(timber * .62, ink, max(grid(p.x + p.z * .3, 11., 3.5), grid(p.z - p.x * .3, 11., 3.5)) * .5);
  }
  if (abs(N.y) > (uArch == 3 ? .9 : .3)) {                                // a roof
    vec3 ds = normalize(vec3(0., -1., 0.) + N * N.y + vec3(1e-4, 0., 0.)), ac = normalize(cross(N, ds));
    float a = dot(p, ac), b = dot(p, ds);
    if (uArch == 3) return mix(silk * vec3(.82, .78, .72), ink, max(grid(p.x, 26., 1.4), grid(p.z, 26., 1.4)) * .35);   // paving
    if (uArch == 4) {                                 // thatch: straw in long strokes down the slope
      float s = noise(vec2(a * .45, b * .035)) * .6 + noise(vec2(a * 1.3, b * .08)) * .4;
      return mix(silk * vec3(.8, .72, .58), ink, smoothstep(.55, .95, s) * .55 + grid(b, 22., 2.) * .2);
    }
    if (uArch == 6) return mix(timber * (1.05 + .12 * noise(vec2(floor(a / 12.), 4.))), ink, grid(a, 12., 1.4) * .6);   // planks
    if (uArch == 5) {                                 // woven mat
      float w = step(.5, fract((a + b) / 9.)) == step(.5, fract((a - b) / 9.)) ? 1. : 0.;
      return mix(silk * vec3(.88, .82, .7), ink, w * .16 + grid(a + b, 9., .8) * .18 + grid(a - b, 9., .8) * .18);
    }
    float pan = abs(fract(a / 13.) - .5) * 2.;
    vec3 c = silk * vec3(.64, .62, .6) * (.88 + .14 * pan);
    c = mix(c, ink, grid(a, 13., 3.4) * .55 + grid(b, 9.5, 1.1) * .3);
    c = mix(c, ink, (1. - smoothstep(ye + 1., ye + 7., p.y)) * .65 + smoothstep(yr - 8., yr - 2., p.y) * .7);
    return c;
  }
  vec2 tg = normalize(vec2(-N.z, N.x));
  float a = dot(p.xz, tg), h = p.y - y0, H = ye - y0;
  if (uArch == 3) {                                   // brick, in staggered courses
    float row = floor(h / 9.), off = mod(row, 2.) * 9.;
    vec3 c = silk * vec3(.8, .76, .7) * (.93 + .12 * noise(vec2(floor((a + off) / 18.), row) * 1.7));
    return mix(c, ink, max(grid(h, 9., 1.4), grid(a + off, 18., 1.4)) * .42);
  }
  if (uArch >= 4) return mix(timber, ink, grid(a, 7., 1.) * .3);
  if (h > H + 1.) return mix(mix(plaster, timber, grid(h - H, 36., 5.)), timber, grid(a, 46., 5.) * .8);   // a gable
  float u = fract(a / bay) * bay;
  vec3 c = plaster;
  if (uArch == 2) {                                   // plank doors below, a lattice over them
    vec3 boards = mix(plaster * vec3(.86, .82, .77) * (.97 + .06 * noise(vec2(a * .3, 2.))), ink, grid(a, 10., 1.3) * .45);
    vec3 lat = mix(plaster * .94, ink, max(grid(a, 7., 1.1), grid(h, 7., 1.1)) * .5);
    c = h < H * .62 ? boards : lat;
  } else {                                            // a lattice window in each bay
    float win = step(abs(u - bay * .5), bay * .27) * step(H * .36, h) * step(h, H * .74);
    c = mix(c, mix(plaster * .9, ink, max(grid(a, 6., 1.), grid(h, 6., 1.)) * .55), win);
    c = mix(c, timber, step(abs(h - H * .33), 3.) * .9);                             // a rail under the windows
  }
  c = mix(c, timber, max(grid(a, bay, 8.), step(H - 14., h)));                       // posts and the lintel
  c = mix(c, silk * vec3(.72, .7, .66), step(h, 12.));                               // a stone plinth
  return c * (1. - .24 * smoothstep(H - 70., H - 10., h) - .1 * (1. - smoothstep(0., 30., h)));   // shade under the eaves
}

float light(vec3 n) {                 // a soft wash: faces turned from the light a little darker, never black
  n = normalize(n);
  return .84 + .16 * clamp(dot(n, normalize(vec3(.35, .8, -.55))) * .5 + .5, 0., 1.);
}
float fogf() {
  return max(smoothstep(uFog.x, uFog.y, length(uEye - vPos)), smoothstep(uFog.z, uFog.w, length(vPos.xz - uCenter)));
}
// Filter a fixed sun view of the architecture. The moving figures and boats
// still cast their own contact shadows, but pass through the buildings' shade.
float sunlight() {
  vec3 t = (uSunVP * vec4(vPos, 1.)).xyz * .5 + .5;
  float edge = max(abs(t.x-.5), abs(t.y-.5));
  if (edge >= .5) return 1.;
  t.z -= .0035;
  // LINEAR comparison filtering combines four neighbouring depth tests.
  float lit = texture(uSun, t);
  if (uDay>0.) {
    // Four bilinear comparisons, with a small bias on steep surfaces.
    vec2 px = vec2(.64,.33)/vec2(textureSize(uSun,0));
    vec2 py = vec2(-px.y,px.x);
    t.z -= .002*(1.-clamp(abs(vNrm.y),0.,1.));
    lit = .25*(texture(uSun,t+vec3(px,0))+texture(uSun,t-vec3(px,0))+
               texture(uSun,t+vec3(py,0))+texture(uSun,t-vec3(py,0)));
  }
  if (uMode != 16) {
    float moving = texture(uMoving,t);
    if (uDay>0.) {
      vec2 dx = vec2(.72,0.)/vec2(textureSize(uMoving,0));
      moving = (moving*2.+texture(uMoving,t+vec3(dx,0.))+texture(uMoving,t-vec3(dx,0.))+
                texture(uMoving,t+vec3(dx.yx,0.))+texture(uMoving,t-vec3(dx.yx,0.)))/6.;
    }
    lit = min(lit,moving);
  }
  return mix(lit, 1., smoothstep(.46,.5,edge));
}
vec3 mist(vec3 col, float a) {
#ifdef MORNING
  // Distortion and minification remove the high-frequency finish from
  // reflections. Shade silhouettes without a second material / shadow pass.
  if(uReflection) {
    vec3 N=vNrm/max(length(vNrm),.0001);
    vec3 lit=col*(vec3(.53,.57,.61)+vec3(.54,.44,.32)*max(0.,dot(N,sunDir)));
    return mix(lit,vec3(.77,.789,.78),fogf());
  }
#endif
  float sun = uLift > .01 ? sunlight() : 1.;
  vec3 shadow = mix(vec3(.68,.7,.75), vec3(1.), sun);
  vec3 lit = col * mix(vec3(1.), shadow * vec3(1.11,1.13,1.16), uLift);
  vec3 original = mix(lit, uMist * a, fogf());
  if (uDay<=0.) return original;
  vec3 ray = vPos-uEye;
  float d = length(ray);
  vec3 air = horizon(ray/d);
  float haze = max(fogf(),1.-exp(-.000091*max(0.,d-310.)));
#ifdef MORNING
  float depth=max(0.,d-max(540.,uFog.x-1580.));
  float veil=1.-exp(-.000000065*depth*depth);
  haze=max(fogf(),veil);
  air=mix(air,vec3(.754,.786,.799),.32*smoothstep(60.,590.,vPos.y));
#endif
  if (uMode<=2) haze=max(haze,smoothstep(2070.,3530.,length(vPos.xz-uCenter)));
  if(uMode==23) {
    // Soften distant architecture and keep it behind the camera on zoom-out.
    if(dot(ray.xz,vPos.xz-uCenter)<0.) discard;
#ifdef MORNING
    haze=max(haze,.31+.55*smoothstep(640.,3400.,d));
#else
    haze=max(haze,.32+.43*smoothstep(350.,2650.,d));
#endif
    if(vUV.y>5.5) {
      vec3 N=normalize(vNrm);
      vec2 uv=vec2(vPos.x+.72*vPos.z,vPos.y-.39*vPos.z);
      float dab=.63*noise(uv*vec2(.074,.12))+.37*noise(uv*.22);
      float edge=abs(dot(N,ray/d));
      if(dab+.42*edge<.51) discard;
      float wash=fbm(uv*.025);
      col=vPigment*(.46+.16*N.y+.47*wash+.52*dab);
#ifdef MORNING
      // Break up distant foliage with gaps at the tips of the branches.
      if(dab+.56*edge<.658+.06*wash) discard;
      col*=vec3(.61,.705,.689);
#endif
      return mix(col,air,haze);
    }
  }
  vec3 exposed=daylightAt(col,sun);
#ifdef MORNING
  // Mix atmospheric scattering in linear light so the morning veil is
  // strongest on distant silhouettes and spares highlights.
  return mix(original,sqrt(mix(exposed*exposed,air*air*a,haze)),uDay);
#else
  return mix(original,mix(exposed,air*a,haze),uDay);
#endif
}

void main() {
  vec3 col; float a = 1.;
  if (uMode==20) {
    vec3 ray=vPos-uEye;
    // At long zoom the camera can back through a distant grove.
    if (dot(ray.xz,vPos.xz-uCenter)<0.) discard;
    float distanceToEye=length(ray);
    float h=vPos.y-uShade;
    float strength=uDay*(.03+.37*smoothstep(0.,275.,h))*(1.-.42*vUV.y);
    strength*=smoothstep(650.,1770.,distanceToEye)*(1.-smoothstep(5800.,8600.,distanceToEye));
    vec3 haze=mix(uMist,horizon(ray/distanceToEye),uDay);
    // Fade the skyline into the air at its base and retain a little of
    // the silk's broken colour in the groups of trees.
    float wash=.89+.21*noise(vPos.xy*.04+vPos.z*.031);
    fragColor=vec4(mix(haze,vec3(.175,.281,.313),strength*vUV.x*wash),1.);
    return;
  }
  if (uMode==19) {
    fragColor=vec4(mix(uMist,sky(normalize(vPos)),uDay),1.);
    return;
  }
  if(uMode==24) {
    vec2 uv=vUV;
    if(dot(vNrm,uEye-vPos)<0.) uv.x=(2.*floor(uv.x*3.)+1.)/3.-uv.x;
    float weave=.93+.11*noise(uv*vec2(390.,245.));
    col=texture(uTex,uv).rgb*weave;
  } else if(uMode==27) {
    // Steam rises from the bowl in two thin curling strands.
    float h=1.-vUV.y;
    float x=vUV.x-.5-.15*h*sin(9.*h-uTime*2.7);
    float w=.025+.071*h;
    float veil=exp(-pow(abs(x+.105)/w,2.))+exp(-pow(abs(x-.086+.08*sin(h*13.-uTime*3.))/w,2.));
    float alpha=.46*veil*vUV.y*smoothstep(0.,.12,h);
    fragColor=vec4(vec3(1.,.95,.82)*alpha,alpha);
    return;
  } else if(uMode==25) {
    vec3 ripple=wetEdge();
    float alpha=ripple.x*uAlpha*(1.-fogf());
    fragColor=vec4(mix(vec3(.27,.39,.32),vec3(.94,.85,.64),ripple.y)*alpha,alpha);
    return;
  } else if(uMode==26) {
    vec2 p=vUV*2.-1.;
    float vein=p.y-.22*sin(p.x*3.14);
    if(abs(vein)>.78*(1.-p.x*p.x)) discard;
    col=mix(vec3(.49,.42,.12),vec3(.85,.64,.24),smoothstep(-.1,.06,vein));
    col*=1.-.37*(1.-smoothstep(.01,.087,abs(vein)));
  } else if (uMode==21) {
    col=bankFace();
  } else if (uMode <= 2) {
    vec2 q = painted(vPos);
    float n = 0.;
    if (uMode == 0) {                 // the painted water lines sway a little
      n = fbm(q * .004 + uTime * .05);
      float ph = q.x * .021 + q.y * .006 + n * 6.;
      q += vec2(sin(ph - uTime * 1.1) * 2. + sin(q.y * .09 + uTime * 1.7) * .8, sin(q.x * .015 + uTime * .8 + q.y * .03) * 1.4);
    }
    vec2 uv = inRegion(q);
    bool inside = uv.x > 0. && uv.y > 0. && uv.x < 1. && uv.y < 1.;
    vec2 out2 = max(uRegion.xy - q, q - uRegion.zw);
    float beyond = smoothstep(0., 260., max(max(out2.x, out2.y), 0.));    // past the painting's edge, into mist
    vec4 m = inside ? texture(uMasks, uv) : vec4(0.);
    vec3 paint = paintAt(uv);
    if (uMode == 0) {
      vec3 fill = weave(uWater, q, uWaterSize) * tone(uv, 0.);
      col = mix(fill, paint, m.r);
      col *= 1. + .03 * sin(q.x * .05 - uTime * 1.6 + n * 9.);
      if (uDay>0.) col = mix(col,riverLight(col,n),uDay);
      else if (uReflK > 0.) {                // what stands over the water, mirrored in it and broken up by the ripples
        vec2 su = gl_FragCoord.xy / (uViewport * 2.);
        su += vec2(sin(q.y * .045 + uTime * 1.3 + n * 4.) * .004, sin(q.x * .02 + uTime * .9) * .0015);
        vec4 r = texture(uRefl, su);
        col = mix(col, mix(col, r.rgb / max(r.a, 1e-3), .75), r.a * uReflK);
      }
      // Moving V and paired eddies from the skiff's two blades.
      if(dot(uSkiff.zw,uSkiff.zw)>.0001) {
        vec2 d=vPos.xz-uSkiff.xy;
        float speed=length(uSkiff.zw);
        vec2 axis=uSkiff.zw/speed;
        float trail=88.-dot(d,axis),side=abs(dot(d,vec2(-axis.y,axis.x)));
        if(trail>0. && trail<490. && side<225.) {
          float r=side-16.-trail*.34;
          float crest=sin(r*.42+uTime*3.+n*11.);
          float eddy=length(vec2(trail-125.,side-100.));
          float wash=(1.-smoothstep(10.,42.,abs(r)))*smoothstep(.39,.99,crest)
            + (1.-smoothstep(6.,46.,eddy))*smoothstep(.4,1.,sin(.51*eddy-uTime*8.+n*3.));
          col=mix(col,vec3(1.,.92,.73),.65*speed*wash*(1.-smoothstep(86.,490.,trail)));
        }
      }
      // Short bands of broken wash follow the moving waterline.
      if (uHull.z != 0.) {
        col=mix(col,boatWake(col,vPos.xz,uSurge),uDay);
        vec2 d = vPos.xz-uHull.xy;
        float x = dot(d,uHull.zw), z = abs(dot(d,vec2(-uHull.w,uHull.z)));
        if (x > -45. && x < 885. && z < 200.) {
          float f = clamp(x/790.,0.,1.);
          float width = 43.+52.*pow(max(0.,sin(f*3.14159)),.57)+9.*f;
          float r = length(vec2(x-f*790., max(0.,z-width)));
          float crest = sin(.54*r + 1.8*sin(.044*x+uTime) + n*9. - uTime*2.);
          float edge = (1.-smoothstep(1.,46.,r))*smoothstep(.0,5.,r);
          col = mix(col,vec3(.92,.8,.56),.48*edge*smoothstep(.58,1.,crest));
        }
      }
    } else if (uMode == 1) {
      vec3 fill = weave(uSilk, q, uSilkSize) * tone(uv, 1.);
      // things standing up that are only painted on the ground fade, seen from far round the side
      float side = 1. - smoothstep(.78, .95, dot(normalize(uEye - vPos), uHome));
      col = mix(fill, paint, m.g * (1. - side * (.45 + .5 * m.a)) * (1. - .53 * uLift * m.a));
    } else {
      // the revetment: as painted where the painter could see it, timber where he could not
      vec3 base = tone(uv, 1.) * (.8 + .1 * fbm(vUV * vec2(.01, .05)));
      float wob = fbm(vec2(vUV.x * .02, vPos.y * .05)) * 3.;
      float plank = smoothstep(.86, 1., abs(fract((vPos.y + wob) / 18.) - .5) * 2.) * (.5 + .5 * noise(vec2(vUV.x * .03, floor(vPos.y / 18.))));
      float post = smoothstep(.9, 1., abs(fract(vUV.x / 110.) - .5) * 2.);
      float wet = 1. - smoothstep(0., 22., vPos.y);
      vec3 timber = base * weave(uSilk, vUV * vec2(1., 1.6), uSilkSize) * (1. - .16 * wet);
      timber = mix(timber, vec3(.3, .24, .18), max(plank * .3, post * .38));
      float seen = smoothstep(.1, .45, dot(normalize(vNrm), uHome));
      col = mix(timber, mix(weave(uSilk, q, uSilkSize) * tone(uv, 1.), paint, m.g), seen * float(inside));
      if (uDay>0.) {
        float row=floor(vPos.y/19.);
        float joint=grid(vPos.y,19.,1.2);
        float pile=grid(vUV.x,112.,11.);
        float fibres=noise(vUV*vec2(.032,.54));
        float varied=noise(vec2(floor(vUV.x/224.),row));
        vec3 oak=vec3(.494,.37,.245)*(.84+.27*fibres+.17*varied);
        oak*=1.-.55*joint;
        oak=mix(oak,vec3(.337,.23,.149)*(.76+.36*noise(vUV*vec2(.55,.05))),pile);
        oak*=1.-.46*wet;
        col=mix(col,oak,uDay*.82);
      }
    }
    col = mix(col,uMist,beyond*.92*(1.-uDay));
    if (uMode==1 && uDay>0.) {
      col=mix(col,earth(col),uDay);
    }
  } else if (uMode == 3) {
    vec4 c = texture(uTex, vUV);
    if (c.a < .5) discard;
    col = c.rgb / max(c.a, 1e-3) * uShade * light(vNrm);
    if (uDay>0. && vNrm.y>.5) {
      // Bridge planks are laid across the arch. UV.x is measured along
      // the curve so the joins follow it over the full span.
      float x = vUV.x*512., board = floor(x/18.);
      float grain = noise(vec2(x*.76,vUV.y*9.));
      float join = grid(x,18.,.94);
      float bevel = grid(x-1.05,18.,.72);
      float peg = grid(x-8.,18.,1.8)*grid(vUV.y*240.+14.,60.,2.);
      float patina = .89+.13*hash(vec2(board,17.))+.13*grain;
      col *= mix(vec3(1.),vec3(1.03,.958,.846)*(patina-.4*join+.17*bevel-.38*peg),uDay);
    }
  } else if (uMode == 4) {
    vec4 c = texture(uTex, vUV);
    if (c.a < .01) discard;
    fragColor = vec4(mist(c.rgb, c.a), c.a) * uAlpha;
    return;
  } else if (uMode == 5) {          // a soft round shadow
    float r = length((vUV - .5) * 2.);
    float s = .3 * (1. - smoothstep(.15, 1., r)) * uAlpha * (1. - fogf());
    fragColor = vec4(0., 0., 0., s);
    return;
  } else if (uMode == 12) {         // a soft shadow under a footprint, darkest inside it, fading out past its edges
    vec2 e = min(vUV, 1. - vUV);
    float s = .26 * smoothstep(0., .32, e.x) * smoothstep(0., .32, e.y) * uAlpha * (1. - fogf());
    fragColor = vec4(0., 0., 0., s);
    return;
  } else if (uMode == 14) {         // where a tap sent him: a thin ring on the ground
    float r = length((vUV - .5) * 2.);
    float k = smoothstep(.6, .7, r) * (1. - smoothstep(.84, .94, r)) * uAlpha;
    fragColor = vec4(uColor.rgb * k, k);
    return;
  } else if (uMode == 13) {         // an ink line: soft at its sides, its weight wavering along it like a brush
    float k = (1. - smoothstep(.3, 1., abs(vUV.x))) * (.55 + .45 * noise(vec2(vUV.y * .035, 7.))) * uAlpha * (1. - fogf());
    fragColor = vec4(uColor.rgb * k, k);
    return;
  } else if (uMode == 6) {
    vec2 q = abs((vUV - .5) * 2.);
    float d = q.x + q.y * 1.35;
    if (d > 1.) discard;
    fragColor = vec4(d > .72 ? vec3(.97, .93, .82) : vec3(.76, .26, .17), 1.) * uAlpha;
    return;
  } else if (uMode == 7) {
    col = uColor.rgb * (.82 + .18 * clamp(dot(normalize(vNrm), normalize(vec3(.3, 1., -.4))), 0., 1.));
  } else if (uMode == 16 || uMode == 17 || uMode == 18 || uMode==22 || uMode==23) {
    // Ordered coverage keeps depth writes and reflections correct as a route loops.
    if (uAlpha < 1. && fract(dot(gl_FragCoord.xy,vec2(.754878,.56984))) > uAlpha) discard;
    vec3 N = vNrm/max(length(vNrm),.0001);
    float sun = dot(N, normalize(vec3(.35,.8,-.55)));
    float edge = abs(dot(N,normalize(uEye-vPos)));
    float grain = noise(painted(vPos)*.48);
    col = vPigment * mix(.80 + .28*max(sun,0.) + .12*grain,.94+.1*grain,uDay) * (.80+.20*smoothstep(.0,.38,edge));
    if (vPaintDepth < 0.) {
      // Cloth and faces use soft skylight and warm ground bounce. Fine
      // surface variation stays attached to the figure while walking.
      float diffuse = smoothstep(-.45,1.,sun);
      float fibres = noise(vUV*8.3) - .5;
      vec3 H = normalize(normalize(vec3(.35,.8,-.55))+normalize(uEye-vPos));
      float sheen = pow(max(dot(H,N),0.),22.);
      col = vPigment * (vec3(.63,.58,.552) + .596*diffuse + .102*N.y + .089*fibres)
          + vec3(.067,.047,.034)*sheen + .036*pow(1.-min(edge,1.),3.);
      col = mix(col,vPigment*(1.01+.048*fibres),uDay);
      col=brocade(col,vRest);
      if (vSurface.z>3.5 && vSurface.z<4.5) col=shadeEye(col,vSurface.xy);
#ifdef MORNING
      if(uMode==18 && uShade>1.5 && vSurface.z==35. && vPigment.r>vPigment.g*1.8)
        col=vec3(.88,.694,.423);
#endif
    } else if (uMode == 18) {
      float streaks = noise(vUV*vec2(.045,1.35));
      col *= (.9 + .18*streaks) * (.63+.37*smoothstep(0.,36.,vPos.y));
    }
  } else if (uMode == 15) {          // built timbers: silk, grain along the beam and a wash of ink
    vec3 N = normalize(vNrm);
    vec2 q = painted(vPos);
    vec3 base = weave(uSilk, q, uSilkSize) * tone(inRegion(q), 1.);
    float grain = noise(vec2(vUV.y * .026, dot(vPos, vec3(.19, .27, .13))));
    float sun = max(0., dot(N, normalize(vec3(.35, .8, -.55))));
    col = base * vec3(1.05, .94, .81) * vUV.x * mix(.78+.44*sun+.15*grain,.91+.21*grain,uDay);
  } else if (uMode == 10) {          // a post: the painting along it, darkened toward timber
    vec3 p = paintAt(inRegion(vUV));
    col = mix(p * .9, uColor.rgb, .18) * light(vNrm);
  } else if (uMode == 9) {
    vec2 uv = inRegion(vUV);
    vec2 o = max(uRegion.xy - vUV, vUV - uRegion.zw);
    float beyondPx = max(max(o.x, o.y), 0.);
    float past = smoothstep(0., 6., beyondPx);                               // beyond the painting: its blank silk,
    vec3 silk = weave(uSilk, vUV, uSilkSize) * tone(uv, 1.);
    col = mix(paintAt(uv), silk, past);
    vec3 N = normalize(vNrm);
    if (uArch > 0) {
      // the painting where it shows something of this face: where its brushwork is dense, the painter could see the
      // face (nothing rebuilt nearer him there) and no figure or tree, stood up on its own, was painted over it. The
      // building as drawn above where the painting is blank or shows something else; on a face the painter never saw,
      // a roof mostly wears its opposite slope, mirrored, a wall only a little of its opposite wall
      float busy = beyondPx > 0. ? 0. : texture(uMasks, uv).a, seen = step(.02, dot(N, uHome));
      // Visibility belongs to the painted trace, independent of the fitted floor plan.
      vec4 D = texture(uDepth, uv);
      float stored = D.r * 65280. + D.g * 255.;
      float front = stored < .5 ? 1. : step(mix(uDepthRange.x, uDepthRange.y, (stored - 1.) / 65534.) - 9., vPaintDepth);
      float k = clamp(busy * 1.35 - .1, 0., .95) * (seen > .5 ? front : abs(N.y) > .3 ? .75 : .25) * (1. - .7 * D.b) * step(-.5, N.y);
      // Keep the tile courses continuous through occluded patches and avoid projecting trees onto masonry.
      if (uArch == 3) k *= .32;
      else if (N.y > .3 && uArch <= 2) k *= .42;
      col = mix(archAt(vPos, N, silk), col, k);
      col *= uShade * (.74 + .3 * clamp(dot(N, normalize(vec3(.35, .8, -.55))) * .5 + .5, 0., 1.));
    } else col *= uShade * light(vNrm) * (1. - .14 * (1. - smoothstep(0., 16., vPos.y)));
    // An unseen roof still has solid tiles, even if its source UV is beyond the silk.
    if (uArch == 0) col = mix(col, uMist, smoothstep(0., 160., beyondPx) * .92);
  } else {
    vec2 q = painted(vPos), uv = inRegion(q);
    // its edges, and the scan's pale top edge, melt into the mist round it
    vec2 e = min(q - uRegion.xy - vec2(0., 24.), uRegion.zw - q);
    float k = smoothstep(0., 120., min(e.x, e.y));
    fragColor = vec4(mix(uMist, paintAt(uv), k), 1.) * uAlpha;
    return;
  }
  fragColor = vec4(mist(col, 1.), 1.);
}`;

// ------------------------------------------------------------------------------------------------------------ GL
function createGL(canvas) {
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, premultipliedAlpha: true, preserveDrawingBuffer: params.has('shot') });
  if (!gl) throw new Error('WebGL2 is not available in this browser');
  // Keep the context, main shader and reusable quad across district boundaries.
  const resources=new Map();
  function own(kind,object) {
    resources.set(object,kind);
    return object;
  }
  function release() {
    for(const [object,kind] of resources) gl['delete'+kind](object);
    resources.clear(); bm=null; cap=0; bv=null; movingPass=null;
    gl.activeTexture(gl.TEXTURE0);
  }
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.bindAttribLocation(prog, 4, 'aSurface');
  gl.bindAttribLocation(prog, 0, 'aPos'); gl.bindAttribLocation(prog, 1, 'aUV'); gl.bindAttribLocation(prog, 2, 'aNrm'); gl.bindAttribLocation(prog, 3, 'aPaintDepth');
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const setRig=poseUniforms(gl,prog);
  const U = {};
  for (let i = 0, n = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i < n; i++) { const a = gl.getActiveUniform(prog, i); U[a.name] = gl.getUniformLocation(prog, a.name); }
  ['uPaint', 'uMasks', 'uTone', 'uSilk', 'uWater', 'uTex', 'uPaint2', 'uRefl', 'uDepth', 'uSun', 'uMoving', 'uSkyDepth', 'uWood', 'uStone', 'uTile', 'uLinen'].forEach((k, i) => gl.uniform1i(U[k], i));
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  function texture(bmp, { mip = true, repeat = false, nearest = false } = {}) {
    const t = own('Texture',gl.createTexture()), wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.bindTexture(gl.TEXTURE_2D, t);
    if(bmp.pieces) {
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,bmp.width,bmp.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
      for(const p of bmp.pieces) gl.texSubImage2D(gl.TEXTURE_2D,0,p.x,0,gl.RGBA,gl.UNSIGNED_BYTE,p.bitmap);
    } else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, bmp);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, nearest ? gl.NEAREST : gl.LINEAR);
    if (nearest) gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    else if (mip) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
    else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    const ext = gl.getExtension('EXT_texture_filter_anisotropic');
    if (ext && mip) gl.texParameterf(gl.TEXTURE_2D, ext.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(ext.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  }
  // a mesh: interleaved x y z u v nx ny nz, and triangle indices
  function mesh(verts, idx, dynamic = false, painted = false, surface = null) {
    const vao = own('VertexArray',gl.createVertexArray()); gl.bindVertexArray(vao);
    const vb = own('Buffer',gl.createBuffer()); gl.bindBuffer(gl.ARRAY_BUFFER, vb);
    gl.bufferData(gl.ARRAY_BUFFER, verts instanceof Float32Array ? verts : new Float32Array(verts), dynamic ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    const attrs = [[0, 3, 0], [1, 2, 12], [2, 3, 20]];
    if (painted) attrs.push([3, 1, 32]);
    for (const [loc, n, off] of attrs) {
      gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, gl.FLOAT, false, painted ? 36 : 32, off);
    }
    if (surface?.length) {
      const buffer=own('Buffer',gl.createBuffer());
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      const exact=surface instanceof Float32Array && surface.length===verts.length/2;
      const values=exact ? surface : new Float32Array(verts.length/2);
      if(!exact) values.set(surface);
      gl.bufferData(gl.ARRAY_BUFFER,values,gl.STATIC_DRAW);
      gl.enableVertexAttribArray(4);
      gl.vertexAttribPointer(4,4,gl.FLOAT,false,0,0);
    }
    const ib = own('Buffer',gl.createBuffer()); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(idx), gl.STATIC_DRAW);
    gl.bindVertexArray(null);
    return { vao, vb, n: idx.length };
  }
  function update(m,vertices) {
    gl.bindBuffer(gl.ARRAY_BUFFER,m.vb);
    gl.bufferSubData(gl.ARRAY_BUFFER,0,new Float32Array(vertices));
  }
  const I4 = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  function draw(m, o = {}) {
    gl.uniform1i(U.uMode, o.mode ?? 3); gl.uniform1f(U.uAlpha, o.alpha ?? 1); gl.uniform1f(U.uShade, o.shade ?? 1);
    gl.uniformMatrix4fv(U.uModel, false, o.model || I4);
    gl.uniform1i(U.uLine, o.line ? 1 : 0);
    if (o.color) gl.uniform4fv(U.uColor, o.color);
    if (o.tex) { gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, o.tex); }
    gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, o.count ?? m.n, gl.UNSIGNED_INT, 0);
  }
  // many quads in one draw (shadows): items of { corners: [tl, tr, bl, br], uv? }
  let cap = 0, bm = null, bv = null;
  function batch(items, o = {}) {
    if (!items.length) return;
    if (items.length > cap) {
      cap = Math.max(256, items.length * 2);
      const idx = []; for (let i = 0; i < cap; i++) idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
      bm = mesh(new Array(cap * 32).fill(0), idx, true); bv = new Float32Array(cap * 32);
    }
    const uv0 = [[0, 0], [1, 0], [0, 1], [1, 1]];
    items.forEach((q, k) => (q.corners).forEach((c, i) => { const j = (k * 4 + i) * 8; bv.set(c, j); bv.set((q.uv || uv0)[i], j + 3); bv.set([0, 1, 0], j + 5); }));
    gl.bindBuffer(gl.ARRAY_BUFFER, bm.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, bv, 0, items.length * 32);
    draw(bm, { ...o, count: items.length * 6 });
  }
  // ink lines: segments [[a, b], ...] become ribbons the vertex shader widens on screen
  function lines(segs) {
    const v = [], idx = []; let along = 0;
    for (const [a, b] of segs) {
      const k = v.length / 8, l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      v.push(...a, -1, along, ...b, ...a, 1, along, ...b, ...b, 1, along + l, ...a, ...b, -1, along + l, ...a);
      idx.push(k, k + 1, k + 2, k, k + 2, k + 3); along += l;
    }
    return mesh(v, idx);
  }
  let movingPass;
  // Static orthographic shadow projections with height as the depth axis.
  function bakeSun(meshes, [cx, cz], radius, instances=[]) {
    const size = S.city && !quality.light && gl.getParameter(gl.MAX_TEXTURE_SIZE)>=4096 ? 4096 : 2048;
    function projection(dx,dz) {
      return new Float32Array([
        1/radius, 0, 0, 0, -dx/radius, -dz/radius, -1/800, 0,
        0, 1/radius, 0, 0, -cx/radius, -cz/radius, .9, 1,
      ]);
    }
    const slope=MORNING ? morningSlope(SCENE) : DAYLIGHT ? sunSlope : [.4375,-.6875];
    const vp = projection(...slope);
    function depthTarget(unit,resolution) {
      const depth = own('Texture',gl.createTexture()), fb = own('Framebuffer',gl.createFramebuffer());
      gl.activeTexture(unit); gl.bindTexture(gl.TEXTURE_2D, depth);
      gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT16, resolution, resolution);
      for (const key of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, key, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, depth, 0);
      gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
      gl.viewport(0, 0, resolution, resolution);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      return fb;
    }
    const fb = depthTarget(gl.TEXTURE9,size);
    const pass = own('Program',gl.createProgram());
    // Reuse the vertex poses for the moving silhouettes, without the colour fragment shader.
    const vs = sh(gl.VERTEX_SHADER, VS);
    gl.bindAttribLocation(pass,0,'aPos'); gl.bindAttribLocation(pass,1,'aUV');
    gl.bindAttribLocation(pass,2,'aNrm');
    const fs = sh(gl.FRAGMENT_SHADER, `#version 300 es
      void main() {}`);
    gl.attachShader(pass, vs); gl.attachShader(pass, fs); gl.linkProgram(pass);
    if (!gl.getProgramParameter(pass, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pass));
    const loc = name => gl.getUniformLocation(pass,name);
    const poseShadow=poseUniforms(gl,pass);
    const foot=loc('uFooting'), hoof=loc('uHoof[0]');
    const model = loc('uModel'), pose = loc('uPose');
    gl.useProgram(pass);
    const lightVP = loc('uVP');
    gl.uniformMatrix4fv(model,false,I4);
    const cast = matrix => {
      gl.uniformMatrix4fv(lightVP,false,matrix);
      for (const m of meshes) if (m) {
        gl.bindVertexArray(m.vao); gl.drawElements(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0);
      }
      for(const item of instances) {
        if(S.city && Math.abs(item.center[0]-cx)>radius+900) continue;
        gl.uniformMatrix4fv(model,false,item.model);
        gl.bindVertexArray(item.mesh.vao);
        gl.drawElements(gl.TRIANGLES,item.mesh.n,gl.UNSIGNED_INT,0);
      }
      gl.uniformMatrix4fv(model,false,I4);
    };
    // Keep shadow resolution local to the camera as we walk along the
    // scroll. Reuse the same textures at each new origin.
    const atlas = depthTarget(gl.TEXTURE11,DAYLIGHT ? size : 1);
    function bakeWindow() {
      gl.uniform1i(loc('uMode'),0);
      gl.uniformMatrix4fv(model,false,I4);
      gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
      gl.viewport(0,0,size,size);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      cast(vp);
      if(DAYLIGHT) {
        gl.bindFramebuffer(gl.FRAMEBUFFER,atlas);
        gl.clear(gl.DEPTH_BUFFER_BIT);
        for (const [i,dir] of [[1,0],[-1,0],[0,1],[0,-1]].entries()) {
          gl.viewport(i%2*size/2,Math.floor(i/2)*size/2,size/2,size/2);
          cast(projection(...dir));
        }
        gl.uniformMatrix4fv(lightVP,false,vp);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
    bakeWindow();
    const resolution = PAINTED ? 1 : 1024;
    const moving = depthTarget(gl.TEXTURE10,resolution);
    gl.uniform1i(loc('uMode'),16);
    movingPass = (actors,target) => {
      if(S.city && (Math.abs(target[0]-cx)>1700 || Math.abs(target[2]-cz)>1700)) {
        cx=target[0];cz=target[2];
        vp.set(projection(...slope));
        gl.uniformMatrix4fv(U.uSunVP,false,vp);
        gl.uniform3f(U.uSkyMap,cx,cz,1/radius);
        gl.useProgram(pass);
        bakeWindow();
        gl.uniform1i(loc('uMode'),16);
      }
      gl.bindFramebuffer(gl.FRAMEBUFFER,moving);
      gl.viewport(0,0,resolution,resolution);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.useProgram(pass);
      for (const a of actors) {
        if (a.alpha < .45) continue;
        poseShadow(a);
        gl.uniform3fv(foot,a.footing || [0,0,0]);
        gl.uniformMatrix4fv(model,false,a.matrix);
        gl.uniform4fv(pose,a.pose);
        if(a.step) gl.uniform2fv(hoof,a.step);
        gl.bindVertexArray(a.shadow.vao);
        gl.drawElements(gl.TRIANGLES,a.shadow.n,gl.UNSIGNED_INT,0);
      }
      gl.useProgram(prog);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    };
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.useProgram(prog); gl.uniformMatrix4fv(U.uSunVP, false, vp);
    if(MORNING) {
      const [x,z]=slope, len=Math.hypot(x,1,z);
      gl.uniform3f(U.sunDir,x/len,1/len,z/len);
    }
    gl.uniform3f(U.uSkyMap,cx,cz,1/radius);
    gl.deleteShader(vs); gl.deleteShader(fs);
  }
  // an offscreen picture (the reflection), with its own depth
  function target(w, h, old) {
    if (old) {
      gl.deleteTexture(old.t); gl.deleteRenderbuffer(old.rb); gl.deleteFramebuffer(old.fb);
      resources.delete(old.t); resources.delete(old.rb); resources.delete(old.fb);
    }
    const t = own('Texture',gl.createTexture()); gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, t);   // its own unit
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    const rb = own('Renderbuffer',gl.createRenderbuffer()); gl.bindRenderbuffer(gl.RENDERBUFFER, rb); gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, w, h);
    const fb = own('Framebuffer',gl.createFramebuffer()); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, rb);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { t, rb, fb, w, h };
  }
  // one quad with its corners given each frame: tl, tr, bl, br
  const quadVerts = new Float32Array(32);
  const quadMesh = mesh(new Array(32).fill(0), [0, 2, 1, 1, 2, 3], true);
  function quad(corners, o = {}, uv = [[0, 0], [1, 0], [0, 1], [1, 1]]) {
    corners.forEach((c, i) => { quadVerts.set(c, i * 8); quadVerts.set(uv[i], i * 8 + 3); quadVerts.set([0, 1, 0], i * 8 + 5); });
    gl.bindBuffer(gl.ARRAY_BUFFER, quadMesh.vb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, quadVerts);
    draw(quadMesh, { mode: 4, ...o });
  }
  resources.clear(); // quadMesh belongs to the whole session
  return { release, gl, U, setRig, texture, mesh, update, bakeSun, movingSun: (actors,target) => movingPass(actors,target), draw, quad, batch, lines, target };
}

// ------------------------------------------------------------------------------------------------------ matrices
function perspective(fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2), nf = 1 / (near - far);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, (far + near) * nf, -1, 0, 0, 2 * far * near * nf, 0];
}
function lookAt(e, t, up) {
  let zx = e[0] - t[0], zy = e[1] - t[1], zz = e[2] - t[2]; let l = Math.hypot(zx, zy, zz); zx /= l; zy /= l; zz /= l;
  let xx = up[1] * zz - up[2] * zy, xy = up[2] * zx - up[0] * zz, xz = up[0] * zy - up[1] * zx; l = Math.hypot(xx, xy, xz); xx /= l; xy /= l; xz /= l;
  const yx = zy * xz - zz * xy, yy = zz * xx - zx * xz, yz = zx * xy - zy * xx;
  return [xx, yx, zx, 0, xy, yy, zy, 0, xz, yz, zz, 0, -(xx * e[0] + xy * e[1] + xz * e[2]), -(yx * e[0] + yy * e[1] + yz * e[2]), -(zx * e[0] + zy * e[1] + zz * e[2]), 1];
}
function mul(a, b) {
  const o = new Array(16);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
}
function apply(m, p) {
  const x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
  return [x / w, y / w];
}
// the world's Z runs away from the painter, which makes it left-handed: mirror the picture so east stays on the right
const FLIP = [-1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

// ---------------------------------------------------------------------------------------------------- geometry
// ear clipping for the banks' outlines (small polygons, no holes)
function triangulate(pts) {
  const area = pts.reduce((s, p, i) => { const q = pts[(i + 1) % pts.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
  const idx = pts.map((_, i) => i); if (area < 0) idx.reverse();
  const out = [], cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inTri = (p, a, b, c) => cross(a, b, p) >= 0 && cross(b, c, p) >= 0 && cross(c, a, p) >= 0;
  let guard = 0;
  while (idx.length > 3 && guard++ < 10000) {
    let cut = false;
    for (let i = 0; i < idx.length; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
      const A = pts[ia], B = pts[ib], C = pts[ic];
      if (cross(A, B, C) <= 0) continue;
      if (idx.some(j => j !== ia && j !== ib && j !== ic && inTri(pts[j], A, B, C))) continue;
      out.push(ia, ib, ic); idx.splice(i, 1); cut = true; break;
    }
    if (!cut) break;
  }
  if (idx.length === 3) out.push(...idx);
  return out;
}

let S, G, tex = {}, world, chat, trip, speech, changing=false;

function buildWorld(studies) {
  const B = S.bank, riv = S.river, X0 = S.region[0] - 4400, X1 = S.region[2] + 4200;
  const far = 7000, flat = (pts, y, nrm = [0, 1, 0]) => pts.flatMap(([x, z]) => [x, y, z, 0, 0, ...nrm]);
  const all = [[X0, -far], [X1, -far], [X1, 2000 + far], [X0, 2000 + far]];
  if (!riv) return { water: null, walls: null, banks: [G.mesh(flat(all, B), [0, 1, 2, 0, 2, 3])], ...buildStanding(studies) };
  // the river's two edges, carried on straight past the outline so the banks reach the mist
  // the outline runs east along the near (south) edge to its easternmost point, then back west along the far edge
  const k = riv.reduce((m, p, i) => (p[0] > riv[m][0] ? i : m), 0) + 1, last = riv.length - 1;
  const south = [[X0, riv[0][1] + 60], ...riv.slice(0, k), [X1, riv[k - 1][1] + 10]];
  const north = [[X1, riv[k][1]], ...riv.slice(k), [X0, riv[last][1] + 40]];
  const southLand = [[X0, -far], [X1, -far], ...south.slice().reverse()];
  const northLand = [[X1, 2000 + far], [X0, 2000 + far], ...north.slice().reverse()];
  const water = G.mesh(flat(all, 0), [0, 1, 2, 0, 2, 3]);
  const banks = (S.city?.terrain.banks||[southLand, northLand]).map(p => G.mesh(flat(p, B), triangulate(p)));
  // the revetments: from the water up to the bank, facing the river
  const wv = [], wi = [];
  const edges=S.city?.terrain.edges||[south,north];
  for (const edge of edges) {
    let run = 0;
    for (let i = 0; i + 1 < edge.length; i++) {
      const [x0, z0] = edge[i], [x1, z1] = edge[i + 1], l = Math.hypot(x1 - x0, z1 - z0), n = [-(z1 - z0) / l, 0, (x1 - x0) / l];
      const k = wv.length / 8;
      wv.push(x0, 0, z0, run, 0, ...n, x1, 0, z1, run + l, 0, ...n, x0, B, z0, run, B, ...n, x1, B, z1, run + l, B, ...n);
      wi.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); run += l;
    }
  }
  return { water, banks, edges, walls: G.mesh(wv, wi), ...buildStanding(studies) };
}
// what stands on the ground: the bridge, boats, buildings and stalls, their shadows, and the painting laid flat
function buildStanding(studies) {
  const frame = timberFrame();
  const bridge = S.bridge ? buildBridge() : null;
  if (bridge) {
    bridge.blender=studies.get('bridge');
    if (!bridge.blender) frameBridge(bridge.sh, frame.beam);
  }
  const boat = S.boat ? (PAINTED ? buildBoat(S.boat) : buildGrainBoat(G,S.boat,S.map,DAYLIGHT,studies.get('boat'))) : null;
  const boats = (S.boats || []).map((Bt, i) => ({ ...buildBoat(Bt), spec: Bt, phase: i * 2.1 + 1 }));
  for(const b of boats) {
    b.bounds={center:b.mid,radius:b.len*.65+b.spec.beam+Math.max(180,b.spec.mast?.height||0)};
  }
  // houses, sheds, awnings, umbrellas: painted meshes from the bake, and their plain timbers
  const dressed = (S.models || []).map(m => {
    // Retain the surveyed footprints, route data and comparison subjects.
    // Only suppress an old mesh once its replacement has loaded.
    if((studies.has('prop/parasol') && m.foot?.kind==='disc' && ['tavern','end'].includes(m.district??SCENE)) ||
       (m.id==='plank-bridge' && studies.has('prop/piles')) ||
       (m.id==='cottage' && studies.has('prop/cottage')) ||
       (m.id==='well' && studies.has('prop/wellhead'))) {
      return {...m,pos:[],edges:[],plain:null};
    }
    const studyHall=studies.get(m.id);
    if(!studyHall) return dressModel(m,frame.beam);
    const low=timberFrame();
    const hall=dressModel(m,low.beam);
    const beams=low.indices.length ? G.mesh(low.vertices,low.indices,false,false,low.surface) : null;
    const [[x,z],,[u,v]]=m.foot.pts;
    const base=m.id==='gate-tower' ? S.bank : m.foot.y;
    const center=[(x+u)/2,(base+m.arch.y[2])/2,(z+v)/2];
    const radius=Math.hypot(u-x,v-z,m.arch.y[2]-base)/2+190;
    return {...hall,edges:[],studyHall:{mesh:studyHall,beams,center,radius}};
  });
  const stair = gateStair(S.models || [], frame.beam);
  const timbers = frame.indices.length ? G.mesh(frame.vertices, frame.indices,false,false,frame.surface) : null;
  const models = dressed.map(Md => {
    const n = Md.pos.length / 3, v = [];
    for (let i = 0; i < n; i++) v.push(Md.pos[i * 3], Md.pos[i * 3 + 1], Md.pos[i * 3 + 2], Md.uv[i * 2], Md.uv[i * 2 + 1], Md.nrm[i * 3], Md.nrm[i * 3 + 1], Md.nrm[i * 3 + 2], Md.paintDepth[i]);
    const style = { house: 1, shop: 2, brick: 3, thatch: 4, mat: 5, boards: 6 }[Md.arch?.style] || 0;
    const out = { id: Md.id, shade: Md.shade, mesh: n ? G.mesh(v, Md.idx, false, true) : null, cull: !!Md.cull, arch: style, archY: Md.arch ? [...Md.arch.y, Md.arch.bay] : [0, 0, 0, 80] };
    if (Md.studyHall) out.studyHall=Md.studyHall;
    else if (Md.foot && Md.pos.length) {
      const lo=[Infinity,Infinity,Infinity],hi=lo.map(x=>-x);
      for(let i=0;i<Md.pos.length;i++) {
        const k=i%3;
        lo[k]=Math.min(lo[k],Md.pos[i]);hi[k]=Math.max(hi[k],Md.pos[i]);
      }
      out.bounds={center:lo.map((x,k)=>(x+hi[k])/2),radius:Math.hypot(...lo.map((x,k)=>x-hi[k]))/2+190};
    }
    if (Md.plain && Md.id !== 'plank-bridge') {
      const P = Md.plain, m = P.pos.length / 3, w = [];
      for (let i = 0; i < m; i++) w.push(P.pos[i * 3], P.pos[i * 3 + 1], P.pos[i * 3 + 2], P.uv[i * 2], P.uv[i * 2 + 1], P.nrm[i * 3], P.nrm[i * 3 + 1], P.nrm[i * 3 + 2]);
      out.plain = G.mesh(w, P.idx); out.color = [...P.color, 1];
    }
    return out;
  });
  const modelSegs = [];
  for (const Md of dressed) for (let i = 0; i + 6 <= (Md.edges || []).length; i += 6) modelSegs.push([Md.edges.slice(i, i + 3), Md.edges.slice(i + 3, i + 6)]);
  const modelLines = modelSegs.length ? G.lines(modelSegs) : null;
  // the soft shadows under them: a footprint grown past its edges, or a disc under an umbrella
  const boxShades = [], discShades = [];
  for (const Md of dressed) {
    const f = Md.foot; if (!f) continue;
    const y = f.y + .7;
    if (f.kind === 'disc') { const [cx, cz] = f.c, r = f.r * 1.05; discShades.push({ corners: [[cx - r, y, cz - r], [cx + r, y, cz - r], [cx - r, y, cz + r], [cx + r, y, cz + r]] }); continue; }
    const c = f.pts.reduce((m, q) => [m[0] + q[0] / 4, m[1] + q[1] / 4], [0, 0]);
    const grow = q => { const dx = q[0] - c[0], dz = q[1] - c[1], l = Math.hypot(dx, dz) || 1, k = 1 + 22 / l; return [c[0] + dx * k, y, c[1] + dz * k]; };
    const [p0, p1, p2, p3] = f.pts.map(grow);
    boxShades.push({ corners: [p0, p1, p3, p2] });
  }
  // the painting, lying on the water: what the scene opens on, and fades from
  const R = S.region, { a, s, c } = S.map, ground = (u, v) => { const z = (c - v) / s; return [u - a * z, 0, z]; };
  // Carry the sheet's mist beyond the scan so roofs cannot peek through the margins while flat.
  const pad = 2200;
  const sheet = G.mesh([ground(R[0]-pad, R[1]-pad), ground(R[2]+pad, R[1]-pad),
    ground(R[0]-pad, R[3]+pad), ground(R[2]+pad, R[3]+pad)].flatMap(p => [...p, 0, 0, 0, 1, 0]), [0, 2, 1, 1, 2, 3]);
  // what the camera keeps out of: every building's footprint up to its roof, and a gate's masonry round its passage
  const solids = [];
  for (const Md of S.models || []) {
    if (Md.solids) { for (const s of Md.solids) solids.push({ pts: s.pts, lo: s.y[0], hi: s.y[1], cull: true, axis: s.axis }); continue; }   // masonry: see-through from inside
    if (Md.foot?.kind !== 'box' || !Md.pos.length || !['house', 'traced'].includes(Md.kind)) continue;
    let hi = -1e9; for (let i = 1; i < Md.pos.length; i += 3) hi = Math.max(hi, Md.pos[i]);
    const eave = Md.arch.y[1];
    if (Md.open && studies.has(Md.id)) {
      for(const pts of shopWalls(Md)) solids.push({pts,lo:Md.foot.y,hi:eave});
    }
    if (!Md.open) solids.push({ pts: wallPlan(Md), lo: Md.foot.y, hi: eave });
    // The roof can project beyond the wall or cover an entirely open shed.
    const roof = Md.kind === 'traced' ? [0,1,4,5].map(i => [Md.pos[3*i], Md.pos[3*i+2]]) : Md.foot.pts;
    solids.push({ pts: roof, lo: eave-16, hi });
  }
  const street = PAINTED ? null : buildStreet(S, SCENE, G, mulberry(112),()=>character);
  return { street, bridge, boat, boats, models, sheet, stair, timbers, modelLines, boxShades, discShades, solids };
}

// the bridge: an arch between two feet on the river's edge. Stations run along the chord from the south foot; the
// front face is the one the painter saw, the back face stands a deck's width behind it
function bridgeShape() {
  const Bd = S.bridge, [[ax, az], [bx, bz]] = Bd.feet, L = Bd.L;
  const b = [(bx - ax) / L, (bz - az) / L], n = [b[1], -b[0]];       // along; out of the front face, toward the painter
  const sinp = s => Math.sin(Math.PI * clamp(s / L, 0, 1));
  const deck = s => S.bank + Bd.rise * sinp(s) ** Bd.deck_power;
  const soffit = s => Bd.soffit * sinp(s) ** Bd.soffit_power;
  const at = (s, off, y) => [ax + b[0] * s - n[0] * off, y, az + b[1] * s - n[1] * off];
  return { L, b, n, W: Bd.width, rail: Bd.rail, deck, soffit, at };
}

function buildBridge() {
  const sh = bridgeShape(), { L, W, rail, deck, soffit, at, n } = sh, N = 300;
  const face = S.bridge.face.size, Hh = face[1];
  const ss = Array.from({ length: N + 1 }, (_, i) => L * i / N);
  const len = f => { let d = 0; return ss.map((s, i) => (i ? (d += Math.hypot(s - ss[i - 1], f(s) - f(ss[i - 1]))) : 0)); };
  const dLen = len(deck), sLen = len(soffit), sTot = sLen[N];
  const strip = (rows) => {            // rows: per station, [bottom vertex, top vertex] as [pos, uv, nrm]
    const v = [], i = [];
    rows.forEach(([lo, hi], k) => {
      v.push(...lo[0], ...lo[1], ...lo[2], ...hi[0], ...hi[1], ...hi[2]);
      if (k) { const q = (k - 1) * 2; i.push(q, q + 2, q + 1, q + 1, q + 2, q + 3); }
    });
    return G.mesh(v, i);
  };
  const fn = [n[0], 0, n[1]], bn = [-n[0], 0, -n[1]];
  const faceRows = off => ss.map(s => {
    const y0 = soffit(s), y1 = deck(s), u = s / face[0];
    return [[at(s, off, y0), [u, (Hh - y0) / Hh], off ? bn : fn], [at(s, off, y1), [u, (Hh - y1) / Hh], off ? bn : fn]];
  });
  const front = strip(faceRows(0)), back = strip(faceRows(W));
  const deckTop = strip(ss.map((s, k) => {
    const slope = DAYLIGHT ? (deck(s+1)-deck(s-1))*.5 : 0;
    const normal = [-slope*sh.b[0],1,-slope*sh.b[1]].map(v=>v/Math.hypot(1,slope));
    return [[at(s,0,deck(s)),[dLen[k]/512,0],normal],[at(s,W,deck(s)),[dLen[k]/512,1],normal]];
  }));
  const under = strip(ss.map((s, k) => [[at(s, 0, soffit(s)), [sLen[k] / sTot, 0], [0, -1, 0]], [at(s, W, soffit(s)), [sLen[k] / sTot, 1], [0, -1, 0]]]));
  // ink lines along its rails, its deck edges and the arch
  const segs = [];
  for (const [off, f] of [[0, s => deck(s) + rail], [W, s => deck(s) + rail], [0, deck], [W, deck], [0, soffit], [W, soffit]])
    for (let i = 0; i + 5 <= N; i += 5) segs.push([at(ss[i], off, f(ss[i])), at(ss[i + 5], off, f(ss[i + 5]))]);
  // the shade it throws on the water under it
  const shade = { corners: [at(L * .1, -18, .6), at(L * .9, -18, .6), at(L * .1, W + 18, .6), at(L * .9, W + 18, .6)] };
  return { sh, front, back, deckTop, under, lines: G.lines(segs), shade };
}

// the boat: a hull standing on its painted waterline with the painted gunwale above it, a deck, a cabin with a
// rounded roof, a mast. Every vertex carries the painting px it shows: where the painter could see a surface, the px it
// is painted at; on the far side, which he could not, the px of the matching point on the near side, mirrored
function buildBoat(Bt) {
  const { a, s, c } = S.map, N = 56;
  const at = (pts, u) => {
    if (u <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) if (u <= pts[i][0]) return lerp(pts[i - 1][1], pts[i][1], (u - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]));
    return pts[pts.length - 1][1];
  };
  const u0 = Bt.waterline[0][0], u1 = Bt.waterline[Bt.waterline.length - 1][0];
  const st = Array.from({ length: N + 1 }, (_, k) => {
    const t = k / N, u = lerp(u0, u1, t), vw = at(Bt.waterline, u), z = (c - vw) / s;
    return { t, x: u - a * z, z, h: vw - at(Bt.gunwale, u) };
  });
  const ax = [st[N].x - st[0].x, st[N].z - st[0].z], al = Math.hypot(...ax), axis = [ax[0] / al, ax[1] / al];
  const perp = [-axis[1], axis[0]];                                  // across the boat, away from the painter
  const beam = t => Bt.beam * (.62 + .38 * Math.sin(Math.PI * clamp(t * .92 + .04, 0, 1)) ** .5);
  const P = (k, w, y) => [st[k].x + perp[0] * w, y, st[k].z + perp[1] * w];
  const paintAt = p => [p[0] + a * p[2], c - s * p[2] - p[1]];
  const near = (k, w, y) => paintAt(P(k, Math.min(w, beam(st[k].t) - w), Math.max(0, y)));   // mirrored to the near side
  const V = [], I = [];
  const vert = (p, uv, n) => { V.push(...p, ...uv, ...n); return V.length / 8 - 1; };
  const grid = (rows, cols, f) => {      // f(i, j) -> [pos, uv, nrm]; a quad mesh rows × cols
    const base = V.length / 8;
    for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { const [p, uv, n] = f(i, j); vert(p, uv, n); }
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      const q = base + i * (cols + 1) + j; I.push(q, q + cols + 1, q + 1, q + 1, q + cols + 1, q + cols + 2);
    }
  };
  const nNear = [-perp[0], 0, -perp[1]], nFar = [perp[0], 0, perp[1]], up = [0, 1, 0];
  // the hull's sides: the near one as painted, the far one wearing it mirrored
  grid(N, 1, (k, j) => { const y = j ? st[k].h : -8; return [P(k, 0, y), paintAt(P(k, 0, Math.max(0, y))), nNear]; });
  grid(N, 1, (k, j) => { const y = j ? st[k].h : -8, w = beam(st[k].t); return [P(k, w, y), near(k, w, y), nFar]; });
  // the deck, a little below the gunwale, seen from above as painted
  grid(N, 6, (k, j) => { const w = beam(st[k].t) * j / 6, p = P(k, w, st[k].h - 4); return [p, paintAt(p), up]; });
  // the cabin: walls a little in from the sides, and a rounded roof
  const C = Bt.cabin || { from: 0, to: 0, inset: 0, wall: 0, arch: 0 }, ka = Math.round(C.from * N), kb = Math.round(C.to * N), M = 10;
  const roofY = (k, f) => st[k].h + C.wall + C.arch * Math.sin(Math.PI * f);
  // the ends, which the painter saw only edge-on: dressed in the near side's planks just round the corner from them
  const round = (k, w, inward) => clamp(Math.round(k + inward * 7 * w), 0, N);
  if (Bt.cabin) {
  grid(kb - ka, 1, (i, j) => { const k = ka + i, p = P(k, C.inset, j ? st[k].h + C.wall : st[k].h - 4); return [p, paintAt(p), nNear]; });
  grid(kb - ka, 1, (i, j) => { const k = ka + i, w = beam(st[k].t) - C.inset, y = j ? st[k].h + C.wall : st[k].h - 4; return [P(k, w, y), near(k, w, y), nFar]; });
  grid(kb - ka, M, (i, j) => {
    const k = ka + i, f = j / M, w = lerp(C.inset, beam(st[k].t) - C.inset, f), p = P(k, w, roofY(k, f));
    const n = [-perp[0] * Math.cos(Math.PI * f), Math.sin(Math.PI * f) + .3, -perp[1] * Math.cos(Math.PI * f)];
    // the roof's far half, sloping away from the painter, wears its near half
    const g = Math.min(f, 1 - f), q = P(k, lerp(C.inset, beam(st[k].t) - C.inset, g), roofY(k, g));
    return [p, paintAt(q), n];
  });
  for (const k of [ka, kb]) grid(1, M, (i, j) => {
    const f = j / M, w = lerp(C.inset, beam(st[k].t) - C.inset, f), y = i ? roofY(k, f) : st[k].h - 4, p = P(k, w, y);
    const kk = round(k, f, k === kb ? -1 : 1);
    return [p, paintAt(P(kk, C.inset, i ? st[kk].h + C.wall : st[kk].h - 4)), [axis[0] * (k === kb ? 1 : -1), 0, axis[1] * (k === kb ? 1 : -1)]];
  });
  }
  for (const k of [0, N]) grid(4, 6, (i, j) => {
    const w = beam(st[k].t) * j / 6, f = i / 4, p = P(k, w, lerp(-8, st[k].h, f)), kk = round(k, j / 6, k ? -1 : 1);
    return [p, paintAt(P(kk, 0, f * st[kk].h)), [axis[0] * (k ? 1 : -1), 0, axis[1] * (k ? 1 : -1)]];
  });
  const mid = P(N >> 1, beam(.5) / 2, 0);
  // ink lines along the gunwales and the waterline, round the cabin's eaves and ridge and across its ends
  const segs = [], every = (k0, k1, f) => { for (let k = k0; k + 2 <= k1; k += 2) segs.push([f(k), f(k + 2)]); };
  every(0, N, k => P(k, 0, st[k].h)); every(0, N, k => P(k, beam(st[k].t), st[k].h)); every(0, N, k => P(k, 0, 1));
  for (const k of [0, N]) segs.push([P(k, 0, 0), P(k, 0, st[k].h)], [P(k, 0, st[k].h), P(k, beam(st[k].t), st[k].h)]);
  if (Bt.cabin) {
    every(ka, kb, k => P(k, C.inset, st[k].h + C.wall)); every(ka, kb, k => P(k, beam(st[k].t) - C.inset, st[k].h + C.wall));
    every(ka, kb, k => P(k, beam(st[k].t) / 2, roofY(k, .5)));
    for (const k of [ka, kb]) for (let j = 0; j < M; j++) {
      const f0 = j / M, f1 = (j + 1) / M, w = f => lerp(C.inset, beam(st[k].t) - C.inset, f);
      segs.push([P(k, w(f0), roofY(k, f0)), P(k, w(f1), roofY(k, f1))]);
    }
  }
  // A solid wale and hoops around the large grain boat's cabin. These
  // travel with the rocking hull, including during the near miss.
  let trim = null;
  if (Bt === S.boat && Bt.cabin) {
    const frame = timberFrame();
    const gunwale = (k, side) => P(k, side*beam(st[k].t), st[k].h);
    for (const side of [0,1]) {
      for (let i=0; i<N; i+=2) frame.beam(gunwale(i,side),gunwale(i+2,side),8,8,.52);
      for (let i=0; i<=N; i+=4) {
        const p = gunwale(i,side);
        frame.beam([p[0],9,p[2]], [p[0],p[1]+7,p[2]],5,5,.56);
      }
    }
    for (let i=0; i<=8; i++) {
      const k = Math.round(lerp(ka,kb,i/8));
      const hoop = f => P(k,lerp(C.inset,beam(st[k].t)-C.inset,f),roofY(k,f));
      for (let j=0; j<M; j++) frame.beam(hoop(j/M),hoop((j+1)/M),5,5,.55);
      for (const p of [hoop(0),hoop(1)]) frame.beam([p[0],st[k].h-4,p[2]],p,6,6,.52);
    }
    trim = G.mesh(frame.vertices, frame.indices,false,false,frame.surface);
  }
  const lines = G.lines(segs);
  const shade = { corners: [P(0, -16, .5), P(N, -16, .5), P(0, beam(0) + 16, .5), P(N, beam(1) + 16, .5)] };
  if (!Bt.mast) return { mesh: G.mesh(V, I), trim, mid, axis, perp, st, beam, P, len: al, lines, shade };
  const mesh = G.mesh(V, I);
  // the mast, leaning back toward the stern as the crew lower it, and its stays
  const km = Math.round(Bt.mast.at * N), mb = P(km, beam(st[km].t) / 2, st[km].h - 4), lean = rad(Bt.mast.lean);
  const mt = [mb[0] + axis[0] * Math.sin(lean) * Bt.mast.height, mb[1] + Math.cos(lean) * Bt.mast.height, mb[2] + axis[1] * Math.sin(lean) * Bt.mast.height];
  const mv = [], mi = [], R0 = 3.2, R1 = 1.5, SEG = 8;
  const dir = [mt[0] - mb[0], mt[1] - mb[1], mt[2] - mb[2]];
  for (let j = 0; j <= SEG; j++) {
    const th = j / SEG * Math.PI * 2, ox = Math.cos(th), oz = Math.sin(th);
    for (const [q, r] of [[mb, R0], [mt, R1]]) mv.push(q[0] + ox * r, q[1], q[2] + oz * r, 0, 0, ox, 0, oz);
    if (j) { const b = (j - 1) * 2; mi.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  }
  const mast = G.mesh(mv, mi);
  const stays = [P(0, beam(0) / 2, st[0].h), P(N, beam(1) / 2, st[N].h), P(km - 9, 0, st[km - 9].h), P(km - 9, beam(st[km - 9].t), st[km - 9].h),
    P(Math.min(N, km + 12), 0, st[Math.min(N, km + 12)].h), P(Math.min(N, km + 12), beam(st[Math.min(N, km + 12)].t), st[Math.min(N, km + 12)].h)];
  return { mesh, mast, trim, top: mt, stays, mid, axis, perp, st, beam, P, len: al, lines, shade, km, mb };
}

function rotAxis(ax, th) {           // a 4×4 rotation about the unit axis ax
  const [x, y, z] = ax, c = Math.cos(th), s = Math.sin(th), t = 1 - c;
  return [t * x * x + c, t * x * y + s * z, t * x * z - s * y, 0, t * x * y - s * z, t * y * y + c, t * y * z + s * x, 0, t * x * z + s * y, t * y * z - s * x, t * z * z + c, 0, 0, 0, 0, 1];
}
function translate(v) { return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, v[0], v[1], v[2], 1]; }
const ROCK = { roll: .6, pitch: .3, heave: 1, hz: .13 };
function boatModel(t, b = world.boat, R = S.boat?.rock || ROCK, phase = 0) {
  const w = 6.2832 * R.hz * t + phase;
  if (REDUCED) return null;
  const roll = rad(R.roll) * Math.sin(w), pitch = rad(R.pitch) * Math.sin(w * .73 + 1.3), heave = R.heave * Math.sin(w * .61 + .4);
  const c = b.mid;
  return mul(translate([c[0], c[1] + heave, c[2]]), mul(rotAxis([b.perp[0], 0, b.perp[1]], pitch), mul(rotAxis([b.axis[0], 0, b.axis[1]], roll), translate([-c[0], -c[1], -c[2]]))));
}

// strollers: cut-outs from elsewhere on the scroll, walking one way or the other along a lane: across the bridge and
// onto the banks at either end, or along a street. A lane gives the point s along it and w across it (0..1 of its
// width), and which way it runs there
const crowd = [];
function setupLanes(S) {
  if (!S.crowd.lanes) {
    if (!world.bridge) return [];
    const sh = world.bridge.sh;
    return [{ L: sh.L, ext: OFF, W: sh.W, at: (s, w) => sh.at(s, sh.W * w, s > 0 && s < sh.L ? sh.deck(s) : S.bank), dir: () => sh.b }];
  }
  return S.crowd.lanes.map(({ path, width }) => {
    const d = [0]; for (let i = 1; i < path.length; i++) d.push(d[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]));
    const seg = s => { let i = 1; while (i < path.length - 1 && d[i] < s) i++; return i; };
    const dir = s => { const i = seg(s), l = d[i] - d[i - 1] || 1; return [(path[i][0] - path[i - 1][0]) / l, (path[i][1] - path[i - 1][1]) / l]; };
    return { L: d[d.length - 1], ext: 0, W: width, dir, at(s, w) {               // past either end, carried on straight
      const i = seg(s), k = (s - d[i - 1]) / (d[i] - d[i - 1] || 1), b = dir(s), o = (w - .5) * width;
      return [lerp(path[i - 1][0], path[i][0], k) + b[1] * o, S.bank, lerp(path[i - 1][1], path[i][1], k) - b[0] * o];
    } };
  });
}
function setupCrowd(S,district) {
  const people = S.crowd.people, lanes = setupLanes(S), rnd = mulberry(11), n = lanes.length ? S.crowd.n ?? 11 : 0;
  const total = lanes.reduce((m, l) => m + l.L + 2 * l.ext, 0);
  for (let i = 0; i < n; i++) {
    // spread along all the lanes end to end, so a longer lane has more of them
    let at = (i + rnd() * .6) / n * total, lane = lanes[0];
    for (const l of lanes) { lane = l; if (at <= l.L + 2 * l.ext) break; at -= l.L + 2 * l.ext; }
    crowd.push({ district,variant:i%people.length,npc:'passer-'+i, fig: people[i % people.length], lane, s: at - lane.ext, w: lerp(.18, .82, rnd()), v: (14 + rnd() * 12) * (rnd() < .5 ? -1 : 1),
      phase: rnd() * 10, h: S.crowd.height * (.9 + rnd() * .16) });
  }
}
function mulberry(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function stepCrowd(dt) {
  const mounted=riding() && vehicle.kind==='horse';
  const deck=world.street && porterOnBridge(mounted);
  const lookAhead=mounted ? 265 : 155;
  for (const p of crowd) {
    if (REDUCED || (p.district===SCENE && chat?.paused(p.npc))) continue;
    // keep a step's distance from the porter when he is in the way
    const L = p.lane, lo = -L.ext - 40, hi = L.L + L.ext + 40, q = L.at(p.s, p.w), b = L.dir(p.s);
    const dx = P0.x - q[0], dz = P0.z - q[2], ahead = (dx * b[0] + dz * b[1]) * Math.sign(p.v), side = Math.abs(dx * b[1] - dz * b[0]);
    const near = ahead > 0 && ahead < (mounted?114:34) && side < (mounted?70:40) && Math.abs(P0.y - q[1]) < 30;
    // On the narrow bridge choose a passing side before reaching the
    // baskets. Keep that side until both people have cleared each other.
    const crossing=world.bridge && p.district==='bridge';
    if (world.street && crossing) {
      let shift=0;
      if(deck && Math.abs(ahead)<lookAhead+13) {
        const lane=p.w*L.W, room=S.walker.height*1.02;
        const left=deck.off-room, right=deck.off+room;
        p.side ??= left<RAIL+6 || (right<L.W-RAIL-6 && lane>deck.off) ? 1 : -1;
        const pass=clamp(deck.off+p.side*room,RAIL+6,L.W-RAIL-6);
        shift=p.side*Math.max(0,p.side*(pass-lane))*(1-smooth(mounted?120:62,lookAhead+13,Math.abs(ahead)));
      } else p.side=null;
      p.shift=lerp(p.shift||0,shift,1-Math.exp(-dt*7));
    }
    if(world.street && !crossing) {
      const lane=(p.w-.5)*L.W;
      let shift=0;
      if(Math.abs(ahead)<lookAhead && Math.abs(P0.y-q[1])<30) {
        const offset=lane+(dx*b[1]-dz*b[0]);
        p.side??=lane<offset ? -1 : 1;
        const target=offset+p.side*S.walker.height*.92;
        const next=clamp(target,-L.W*.5,L.W*.5);
        const [x,,z]=L.at(p.s,.5+next/L.W);
        if(ground(x,z)!==null) shift=(next-lane)*(1-smooth(mounted?120:45,lookAhead,Math.abs(ahead)));
      } else p.side=null;
      p.shift=lerp(p.shift||0,shift,1-Math.exp(-dt*6));
    }
    const v = near && !deck && Math.abs((p.shift||0)-dx*b[1]+dz*b[0])<(mounted?70:40) ? 0 : p.v;
    p.s += v * dt; p.phase += Math.abs(v) * dt / 22;
    if (p.s > hi) p.s = lo; if (p.s < lo) p.s = hi;
  }
}
// who walks (life/world-bridge.json, walks): each loop walks forward its distance, fading at either end, then comes
// round again; it scales with how far the scene has lifted, so seen as painted everyone stands where they are painted
const walking = { people: new Map(), trees: new Map(), haul: null };
let q_drama = null, played = false; // the near miss, while it plays (below), and whether it has played by itself yet
function setupWalks() {
  const W = S.walks; if (!W) return;
  const { a, s } = S.map, groupIdx = {};
  const idx = (S.people || []).map(p => { groupIdx[p.group] = (groupIdx[p.group] ?? -1) + 1; return [p.group, groupIdx[p.group]]; });
  const worldDir = ([du, dv]) => { const dz = -dv / s, dx = du - a * dz, l = Math.hypot(dx, dz); return [dx / l, 0, dz / l]; };
  for (const L of W.loops) {
    const loop = { ...L, d: worldDir(L.dir) };
    for (const w of L.who) {
      if (w.standee) { const i = (S.trees || []).findIndex(T => T.id === w.standee && T.district===L.district); if (i >= 0) walking.trees.set(i, loop); }
      else { const i = idx.findIndex(([g, k]) => g === w.group && k === w.i); if (i >= 0) walking.people.set(i, loop); }
    }
  }
  if (W.haul) {
    const H = W.haul, boat = world.boats.find(b => b.spec.id === H.boat);
    const team = idx.map(([g], i) => (g === H.group ? i : -1)).filter(i => i >= 0);
    walking.haul = { ...H, boat, team: new Set(team) };
  }
}
// where a walker is now: its offset from where it is painted, its alpha, how far it has walked, which way it faces
function walkNow(loop, t, e) {
  const T = loop.dist / loop.speed, u = ((t / T + loop.phase) % 1 + 1) % 1, k = REDUCED ? 0 : e;
  const go = (u - .5) * loop.dist * k;
  return { off: loop.d.map(v => v * go), alpha: lerp(1, Math.min(1, u / .1, (1 - u) / .1), k), walked: t * loop.speed * k, gait: t * loop.speed / 22 };
}
function facing(loop, view) {      // mirror a figure that would otherwise walk backwards on screen
  const sd = loop.d[0] * view.right[0] + loop.d[2] * view.right[2];
  return (loop.faces === 'left') === (sd > 0) ? -1 : 1;
}
function haulNow(t, e) {
  const H = walking.haul; if (!H || REDUCED) return { pull: 0, w: 0 };
  const w = 6.2832 * H.hz * t;
  return { pull: e * (Math.sin(w) * .5 + .5), w };
}

// the painting's own people, stood up (tools/make_world.py): on the deck behind the front railing, as far back
// across it as each is painted above the rail, or on a bank at their painted feet. Each idles a little.
function peopleQuads(view, t, e) {
  const sh = world.bridge?.sh, A = S.sprites, out = [], right = view.bb, hl = haulNow(t, e);
  if(S.city && !portraitItem && Math.abs(P0.x-19400)>5500) return out;
  const deck=world.street && porterOnBridge(riding() && vehicle.kind==='horse');
  for (const [i, p] of (S.people || []).entries()) {
    const [x0, y0, x1, y1] = A.rects[p.sprite], w = x1 - x0, h = y1 - y0;
    let pos = p.on === 'deck' ? sh.at(p.s, sh.W * p.w, sh.deck(p.s)) : p.p;
    const lighter=fleet.get('loading-boat');
    if(lighter?.detached && p.sprite.startsWith('boat-porters-') && !portraitItem) {
      pos=xf(hullTransform(lighter),pos);
    }
    // Leave the handrail observers in place. Spectators further out on
    // the deck take a short step back as the porter's yoke approaches.
    if(deck && p.on==='deck' && !REDUCED) {
      const lane=sh.W*p.w,side=Math.sign(lane-sh.W/2);
      const room=side<0 ? lane-RAIL : sh.W-RAIL-lane;
      const reach=S.walker.height, ds=Math.abs(deck.s-p.s);
      const shift=Math.max(0,Math.min(room,reach*.27,reach-Math.abs(deck.off-lane)));
      const step=shift*(1-smooth(36,155,ds))*e;
      if(step>0) pos=sh.at(p.s,lane+side*step,sh.deck(p.s));
    }
    const ph = i * 1.7;
    let bob = REDUCED ? 0 : Math.max(0, Math.sin(t * (.7 + (i % 5) * .13) + ph)) * 1.2;
    let lean = REDUCED ? 0 : Math.sin(t * (.45 + (i % 3) * .1) + ph) * 1.6, flip = 1, alpha = 1;
    const loop = walking.people.get(i);
    const clock = chat?.time(p.sprite,t) ?? t;
    if (loop) {
      const W = walkNow(loop, clock, e); pos = pos.map((v, j) => v + W.off[j]); alpha = W.alpha;
      bob = REDUCED ? 0 : Math.abs(Math.sin(W.gait * Math.PI)) * 2.2 * e; lean = 0; flip = facing(loop, view);
    } else if (walking.haul?.team.has(i)) {          // a tracker: leaning into the line, a step at a time
      bob = Math.abs(Math.sin(hl.w + i)) * 1.8 * e; lean = -(2 + 3 * hl.pull) * e;
      flip = facing({ d: [-1, 0, 0], faces: walking.haul.faces }, view);
    }

    if (q_drama && p.on === 'deck') { const dl = q_drama.lean(p, t); lean += dl.lean; bob += dl.bob; }
    if (world.street) {
      const haul = walking.haul?.team.has(i);
      const angle = loop ? Math.atan2(loop.d[2],loop.d[0]) : haul ? Math.PI :
        p.on==='deck' ? Math.atan2(sh.b[1],sh.b[0])+(i%2?1.3:-1.3) : i*2.4;
      const gait = loop && !REDUCED ? Math.sin(Math.PI*clock*loop.speed/22) : 0;
      const size = S.walker.height*(.81+(i%5)*.032);
      const variant=women.bridge?.[p.sprite]??tradeDress.bridge[p.sprite]??i%7;
      const actor = world.street.actor(variant,pos,size/100,angle,gait,0,alpha,haul ? .18+hl.pull*.13 : (lean+bob*.3)/size);
      actor.clothId=p;
      actor.passing=loop && !REDUCED ? Math.cos(Math.PI*clock*loop.speed/22) : 0;
      out.push({...actor,h:size,i,npc:p.sprite});
      continue;
    }
    const l = -p.anchor * flip, r = (w - p.anchor) * flip;
    const corners = [[l + lean * flip, h + bob], [r + lean * flip, h + bob], [l, 0], [r, 0]].map(([x, y]) => [pos[0] + right[0] * x, pos[1] + y, pos[2] + right[2] * x]);
    const uv = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [x / A.size[0], y / A.size[1]]);
    out.push({ tex: 'sprites', corners, uv, alpha, pos, sw: w * .62, h, i });
  }
  return out;
}
// trees: cut-outs of their brushwork at the trunk's foot, the crown swaying. A fixed one (a railing) stays along the
// world's X as painted instead of turning to face the camera
function treeQuads(view, t, e) {
  const A = S.sprites, out = [], uvOf = ([x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [x / A.size[0], y / A.size[1]]);
  for(const {id,pos,key,angle,district} of world.street?.neighbors||[]) {
    const actor=world.street.actor(key,pos,S.walker.height*.01,angle,0);
    if(district===SCENE) actor.npc=id;
    out.push(actor);
    if(id==='mother') {
      const child=world.street.actor(17,[1263,S.bank,307],S.walker.height*.0056,1.63,0);
      child.look=.23;
      out.push(child);
    }
  }
  for (const [i, T] of (S.trees || []).entries()) {
    if(S.city && !portraitItem && Math.abs(T.p[0]-P0.x)>3700 && !T.vehicleId) continue;
    const [x0, y0, x1, y1] = A.rects[T.sprite], h = y1 - y0, [ax, ay] = T.anchor;
    const sway = REDUCED ? 0 : T.sway * (Math.sin(t * .9 + i * 2) + .4 * Math.sin(t * 2.3 + i));
    let bob = REDUCED ? 0 : (T.bob || 0) * Math.max(0, Math.sin(t * (.8 + (i % 4) * .15) + i * 1.3));
    let pos = T.p, flip = 1, alpha = 1, walked = 0, turnAngle=0;
    // The comparison cut-outs do not include the separate 3D cart crews.
    const right = T.fixed ? [1, 0, 0] : view.bb;
    const loop = !world.street && T.wheel ? null : walking.trees.get(i);
    if (loop) {
      const clock=T.district && T.district!==SCENE?t:chat?.time(T.id,t) ?? t;
      const carry=MORNING && SCENE==='grain' && T.id.startsWith('porter-') && !REDUCED;
      const W=carry ? wharfRoute(loop,clock,e) : walkNow(loop,clock,e);
      turnAngle=W.turn??0;
      pos = pos.map((v, j) => v + W.off[j]); alpha = W.alpha; walked = W.walked; flip = facing(loop, view);
      if (!T.wheel && !REDUCED) bob += Math.abs(Math.sin(W.gait * Math.PI)) * 1.8 * e;
    }
    if (world.street) {
      const figure = world.street.figures[i];
      if (!figure) continue;
      const {key,scale,angle} = figure;
      const yaw = loop ? Math.atan2(loop.d[2],loop.d[0])+turnAngle : angle;
      const ride=fleet.get(T.vehicleId||T.id);
      const carrier=fleet.get('grain-boat');
      if(T.id==='boatman' && carrier?.detached && !portraitItem) {
        pos=[carrier.x+218*Math.cos(carrier.angle),72,carrier.z+218*Math.sin(carrier.angle)];
      }
      if(ride && !portraitItem) {
        if(ride.detached) continue;
        Object.assign(ride,{x:pos[0],z:pos[2],angle:yaw,alpha});
      }
      const gait = loop ? Math.sin(Math.PI*walked/(22*scale)) : 0;
      if (key==='barge'||key==='grain') pos=[pos[0],pos[1]+bob,pos[2]];
      const actor = world.street.actor(key,pos,scale,yaw,gait,walked,alpha);
      actor.clothId=T;
      actor.passing=loop && !REDUCED ? Math.cos(Math.PI*walked/(22*scale)) : 0;
      if(actor.mount) {
        if(portraitItem?.key===T.id) actor.alpha=1;
        const shade=T.id==='black-donkey'?0:((i*7+3)%11+2)/13;
        poseAnimal(actor,walked/scale,loop && !REDUCED,shade);
      }
      if(S.city && !portraitItem && Math.abs(P0.x-pos[0])>3550) continue;
      actor.source=T.id;actor.district=T.district;
      if((!T.district || SCENE===T.district) && (actor.pedestrian || key==='seated')) actor.npc=T.id;
      out.push(actor);
      const partner=world.street.cartTeam(actor,walked,loop && !REDUCED);
      if(partner) {
        if(partner.mount) poseAnimal(partner,walked/scale,loop && !REDUCED,.41);
        if(portraitItem?.key===T.id) actor.alpha=partner.alpha=1;
        out.push(partner);
      }
      if (companions[T.id]) {
        for (const dx of companions[T.id]) out.push({...world.street.actor(women[T.district||SCENE]?.[T.id+dx]??(i+Math.abs(dx))%7,
          [pos[0]+dx,pos[1],pos[2]+Math.sign(dx)*21],scale,yaw+.5,gait,walked,alpha),npc:!T.district||T.district===SCENE?T.id+dx:null});
      }
      continue;
    }
    const l = -ax * flip, r = (x1 - x0 - ax) * flip, top = ay + bob, bot = ay - h + bob;
    const corners = [[l + sway, top], [r + sway, top], [l, bot], [r, bot]].map(([x, y]) => [pos[0] + right[0] * x, pos[1] + y, pos[2] + right[2] * x]);
    out.push({ tex: 'sprites', corners, uv: uvOf(A.rects[T.sprite]), alpha, pos, sw: (x1 - x0) * (T.sway ? .3 : .62) });
    if (T.wheel) {                   // the wheel, turning as far as the cart has rolled
      const Wh = T.wheel, R = A.rects[Wh.sprite], hw = (R[2] - R[0]) / 2, th = walked / Wh.r, c = Math.cos(th), sn = Math.sin(th);
      const cx = Wh.at[0], cy = Wh.at[1];
      const wc = [[-hw, hw], [hw, hw], [-hw, -hw], [hw, -hw]].map(([x, y]) => {
        const rx = (cx + x * c - y * sn) * flip, ry = cy + x * sn + y * c + bob;
        return [pos[0] + right[0] * rx, pos[1] + ry, pos[2] + right[2] * rx];
      });
      out.push({ tex: 'sprites', corners: wc, uv: uvOf(R), alpha, pos, after: true });
    }
  }
  return out;
}
function crowdQuads(view) {
  const right = view.bb, out = [];
  for (const p of crowd) {
    const F = p.fig, Ln = p.lane, pos = Ln.at(p.s, p.w+(p.shift||0)/Ln.W), b = Ln.dir(p.s);
    if (world.street) {
      if(S.city && !portraitItem && Math.abs(pos[0]-P0.x)>3600) continue;
      const angle = Math.atan2(b[1]*p.v,b[0]*p.v);
      const edge = Math.min(p.s + Ln.ext + 40, Ln.L + Ln.ext + 40 - p.s);
      const pedestrian=world.street.actor(women[p.district]?.[p.npc]??tradeDress[p.district]?.[p.npc]??p.variant%7,pos,p.h/100,angle,
        REDUCED?0:Math.sin(p.phase*Math.PI),0,clamp(edge/60,0,1));
      pedestrian.clothId=p;
      pedestrian.passing=REDUCED?0:Math.cos(p.phase*Math.PI);
      if(p.district===SCENE) pedestrian.npc=p.npc;
      out.push(pedestrian);
      continue;
    }
    const sc = p.h / (F.feet[1] - F.top);
    const screenDir = (b[0] * view.right[0] + b[1] * view.right[2]) * Math.sign(p.v);
    const facesRight = F.faces === 'right', flip = (screenDir > 0) === facesRight ? 1 : -1;
    const bob = REDUCED ? 0 : Math.abs(Math.sin(p.phase * Math.PI)) * 1.6;
    const [x0, y0, x1, y1] = F.box, fx = F.feet[0], fy = F.feet[1];
    const corners = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, yy]) => {
      const dx = (x - fx) * sc * flip, dy = (fy - yy) * sc + bob;
      return [pos[0] + right[0] * dx, pos[1] + dy, pos[2] + right[2] * dx];
    });
    // fade in and out at the ends of the walk, where they come and go
    const edge = Math.min(p.s + Ln.ext + 40, Ln.L + Ln.ext + 40 - p.s);
    out.push({ tex: 'c-' + F.id, corners, alpha: clamp(edge / 60, 0, 1), pos, sw: (x1 - x0) * sc * .62 });
  }
  return out;
}

async function bitmap(url, opts = {}) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return createImageBitmap(await r.blob(), opts);
}

// --------------------------------------------------------------------------------------------------- the porter
// He walks anywhere the ground lets him within reach of the scene's centre: up the Rainbow Bridge's deck between its
// railings and down its ramps, over plank bridges, about the banks and the streets, but not into a river, through a
// building or out into the mist past the painting's edge. The arrow keys, the pad and a tap on the ground all steer
// him; directions are the screen's, whichever way the camera faces.
const P0 = { x: 0, z: 0, y: 0, vx: 0, vz: 0, hx: 1, hz: 0, flip: 1, phase: 0, swingL: 0, swingLv: 0, swingR: 0, swingRv: 0, target: null, stuck: 0 };
const motion=newMotion();
const input = { sprint:false, keys: new Set(), stick: [0, 0], run: false };
const SPEED = 80;
const OFF = 160;               // how far past each end of the bridge the strolling crowd walks, onto the banks
const RAIL = 16;               // how close to a railing he can walk
let REACH = 1700;              // how far from the scene's centre he can wander
let CENTRE = [0, 0];           // that centre, in the world (X, Z)
// the world (X, Z) of the ground point painted at (u, v)
function groundAt(u, v, y = S.bank) { const { a, s, c } = S.map, z = (c - v - y) / s; return [u - a * z, z]; }

function inPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < (xj - xi) * (z - zi) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
// the bridge's own coordinates for a point: s along it from the south foot, off across it from the front railing
function onBridge(x, z) {
  const sh = world.bridge.sh, [[ax, az]] = S.bridge.feet, dx = x - ax, dz = z - az;
  return { s: dx * sh.b[0] + dz * sh.b[1], off: -(dx * sh.n[0] + dz * sh.n[1]) };
}
let blockers = [], walls = [], decks = [], bodies = [];
function setupGround() {
  // what stands in his way: buildings and tables, and whatever else the scene rules out
  // (a wall, a well); and the plank bridges that carry him over the water
  blockers = [];
  bodies = [];
  function post(x,z,r=4) {
    blockers.push([[x-r,z-r],[x+r,z-r],[x+r,z+r],[x-r,z+r]]);
  }
  for (const Md of S.models || []) {
    if(Md.open && world.studies?.has(Md.id)) blockers.push(...shopWalls(Md));
    else if(Md.foot?.kind==='box' && Md.foot.y===S.bank && (Md.open || Md.kind==='awning')
            && !['plank-bridge','street-mat'].includes(Md.id)) {
      for(const [x,z] of Md.foot.pts) post(x,z);
    } else if(Md.kind==='umbrella' && Md.foot?.kind==='disc') post(...Md.foot.c);
    const f = Md.foot; if (!f || f.kind !== 'box' || Md.open || !['house', 'traced', 'table', 'block'].includes(Md.kind)) continue;   // open sheds: walk in
    if (Math.abs(f.y - S.bank) > 5) continue;                       // up on something else: a gate tower on its platform
    blockers.push(wallPlan(Md));
  }
  for (const [i,figure] of (world.street?.figures||[]).entries()) {
    if(figure?.key!=='fence' && figure?.key!=='gateway') continue;
    const [x,,z]=S.trees[i].p;
    const {angle,scale,key}=figure,c=Math.cos(angle)*scale,s=Math.sin(angle)*scale;
    if(key==='gateway') {
      for(const side of [-98,98]) post(x+c*side,z+s*side,6*scale);
    } else {
      blockers.push([[-275,-4],[275,-4],[275,4],[-275,4]].map(([u,v])=>[x+c*u-s*v,z+s*u+c*v]));
    }
  }
  for (const {root,r} of world.street?.trunks || []) {
    blockers.push(Array.from({length:12}, (_,i)=>[root[0]+r*Math.cos(i*Math.PI/6),root[2]+r*Math.sin(i*Math.PI/6)]));
  }
  for (const poly of S.nogo || []) blockers.push(poly.map(([u, v]) => groundAt(u, v)));
  decks = [];
  for(const item of world.market||[]) {
    if(item.block) blockers.push(item.block);
    if(item.key==='parasol' && !world.bridge) post(item.model[12],item.model[14]);
    if(item.deck) decks.push(item.deck);
  }
  walls=blockers.map(poly=>footprint(poly,S.walker.height*.17));
  if(S.city) {
    const bins=S.city.walls=new Map();
    blockers.forEach((poly,i)=>{
      const xs=poly.map(p=>p[0]);
      for(let k=Math.floor((Math.min(...xs)-32)/256);k<=Math.floor((Math.max(...xs)+32)/256);k++){
        if(!bins.has(k)) bins.set(k,[]);
        bins.get(k).push(walls[i]);
      }
    });
  }
  for (const D of S.decks || []) {
    const y = D.y ?? S.bank;
    decks.push({y, poly: D.points ?? D.poly.map(([u,v]) => groundAt(u,v,y))});
    if (D.model === 'plank-bridge') decks.push(...plankSteps(S.models.find(m => m.id === D.model)));
  }
  const W = S.walk || {};
  REACH = W.reach ?? 1700;
  if (Array.isArray(W.centre)) CENTRE = groundAt(...W.centre);
  else { const sh = world.bridge.sh, m = sh.at(sh.L / 2, sh.W / 2, 0); CENTRE = [m[0], m[2]]; }
}
// the height he would stand at here, or null where he cannot go
function flooded(x,z) {
  if(!S.city) return S.river && inPoly(x,z,S.river);
  if(x<9650) return false;
  if(x>=31920) return inPoly(x,z,S.city.terrain.edges[2]);
  return inPoly(x,z,S.river);
}
function ground(x, z) {
  const stair = world.stair?.height(x, z);
  if (stair !== undefined) return stair;
  if (world.bridge) {
    const sh = world.bridge.sh, { s, off } = onBridge(x, z);
    if (s >= 0 && s <= sh.L && off > -4 && off < sh.W + 4) {
      const edge=RAIL+(MORNING?8:0); // Leave space for the stall posts inside the rail.
      return off>=edge && off<=sh.W-edge ? sh.deck(s) : null;
    }
  }
  const deck = decks.find(d => inPoly(x, z, d.poly));    // a plank bridge: over the water, or up off the ground
  if (!deck && flooded(x,z)) return null;
  if (Math.hypot(x - CENTRE[0], z - CENTRE[1]) > REACH) return null;
  const { a, s: sm, c } = S.map, R = S.region, u = x + a * z, v = c - sm * z - S.bank;
  if (u < R[0] + 80 || u > R[2] - 80 || v < (S.city?-175:60) || v > R[3] - 30) return null;
  if(S.city && (u<875 || u>37520)) return null;
  for (const blocked of S.city?(S.city.walls.get(Math.floor(x/256))||[]):walls) if (blocked(x,z)) return null;
  return deck ? deck.y : S.bank;
}
// Guides keep to the middle of the arch, leaving the two shoulder lanes
// for the rail spectators. Manual steering still has the full deck.
function routeGround(x,z) {
  if(S.city && x>18000 && x<19200) {
    const {s,off}=onBridge(x,z),sh=world.bridge.sh;
    if(s>18 && s<sh.L-18 && off>=0 && off<=sh.W && Math.abs(off-sh.W/2)>48) return null;
  }
  return ground(x,z);
}
function porterAt() { return [P0.x, P0.y, P0.z]; }
function placePorter(x, z) { const y = ground(x, z); if (y === null) return false; P0.x = x; P0.z = z; P0.y = y; return true; }
function porterOnBridge(includeHorse=false) {          // his place along the bridge, if there is one and he is on it
  if (!world.bridge || (riding() && !includeHorse)) return null;
  const sh = world.bridge.sh, b = onBridge(P0.x, P0.z);
  return b.s >= 0 && b.s <= sh.L && b.off >= 0 && b.off <= sh.W ? b : null;
}

// which way the input asks him to go, in the world: the screen's right and its "into the picture"
function walkIntent(view) {
  const r = [view.right[0], view.right[2]], f = [-Math.sin(view.yaw), Math.cos(view.yaw)];
  let x = input.stick[0], y = input.stick[1];
  for (const k of input.keys) { if (k === 'left') x -= 1; if (k === 'right') x += 1; if (k === 'up') y += 1; if (k === 'down') y -= 1; }
  let dx = x * r[0] + y * f[0], dz = x * r[1] + y * f[1], l = Math.hypot(dx, dz);
  if (l > .05) { P0.target = null; const k = Math.min(1, l) / l; return [dx * k, dz * k]; }
  if (P0.target) {                   // walking to where the ground was tapped
    dx = P0.target[0] - P0.x; dz = P0.target[1] - P0.z; l = Math.hypot(dx, dz);
    if (l < 10) { P0.target = null; return [0, 0]; }
    // Look ahead along the span. Share the clearance with the onlookers
    // instead of steering the leading basket straight through a shoulder.
    const deck=porterOnBridge();
    if(deck && world.street && l>50) {
      const sh=world.bridge.sh,goal=onBridge(...P0.target),ds=goal.s-deck.s;
      if(Math.abs(ds)>.8*l) {
        const look=Math.min(65,Math.abs(ds))*Math.sign(ds);
        let off=lerp(deck.off,goal.off,look/ds);
        for(const p of S.people) {
          if(p.on!=='deck') continue;
          const lane=p.w*sh.W,side=Math.sign(sh.W/2-lane);
          const need=S.walker.height*(REDUCED?1:.74)-side*(off-lane);
          const gap=Math.abs(p.s-deck.s-look*.65);
          if(need>0) off+=side*need*(1-smooth(38,124,gap))*smooth(50,110,l);
        }
        const aim=sh.at(deck.s+look,clamp(off,RAIL,sh.W-RAIL),0);
        dx=aim[0]-P0.x; dz=aim[2]-P0.z; l=Math.hypot(dx,dz);
      }
    }
    const k = Math.min(1, l / 40) / l; return [dx * k, dz * k];
  }
  return [0, 0];
}

function stepPorter(dt, want) {
  const running=(input.run || input.sprint) && !trip?.moving;
  const sp = SPEED * (running ? 1.8 : 1);
  if(motion.action==='bow') want=[0,0];
  const k = 1 - Math.exp(-dt * 7), ax = (want[0] * sp - P0.vx) * k, az = (want[1] * sp - P0.vz) * k;
  P0.vx += ax; P0.vz += az;
  const dx = P0.vx * dt, dz = P0.vz * dt, x0 = P0.x, z0 = P0.z;
  // move, or slide along whatever is in the way
  if (dt>0) walk(P0,dx,dz,bodies,ground,trip?.moving);
  const moved = Math.hypot(P0.x - x0, P0.z - z0);
  if(dt>0) {
    // Contact can separate a moving bystander from an idle porter. Do
    // not turn that correction into momentum on the following frame.
    const gain=moved ? Math.min(1,Math.hypot(dx,dz)/moved)/dt : 0;
    P0.vx=(P0.x-x0)*gain; P0.vz=(P0.z-z0)*gain;
    P0.stuck=P0.target && moved<dt*3 ? P0.stuck+dt : 0;
    if(P0.stuck>.45) { P0.target=null; P0.stuck=0; }
  }
  if (moved > 4*dt) turn(P0,P0.x-x0,P0.z-z0,dt);
  if(world.street && !REDUCED && dt>0)
    motion.yoke=shoulderTurn(P0,playerWidth(),ground,bodies,motion.yoke,dt);
  const previous=Math.floor(P0.phase+.5);
  const landed=advance(motion,dt,moved/(SPEED*Math.max(dt,1e-5)),playerWidth());
  P0.phase += moved / stepDistance(motion,playerWidth());
  if(landed) { P0.swingLv+=.89; P0.swingRv-=.79; }
  // Phase crosses a half-integer on contact. A blocked walk is silent.
  if(world.street && (landed || (!motion.action && Math.floor(P0.phase+.5)!==previous))) {
    const wood=porterOnBridge() || decks.some(d=>inPoly(P0.x,P0.z,d.poly));
    const stone=world.stair?.height(P0.x,P0.z)!=null;
    sound.step(wood?'wood':stone?'stone':'earth',previous,motion.run>.5 || landed);
  }
  swingLoads(P0,dt,ax*P0.hx+az*P0.hz,motion.gait*(1-motion.air));
}

// a tap or click on the ground: where it lands, on the banks or up on the deck
function invert4(m) {
  const inv = new Array(16), [a00, a01, a02, a03, a10, a11, a12, a13, a20, a21, a22, a23, a30, a31, a32, a33] = m;
  const b00 = a00 * a11 - a01 * a10, b01 = a00 * a12 - a02 * a10, b02 = a00 * a13 - a03 * a10, b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11, b05 = a02 * a13 - a03 * a12, b06 = a20 * a31 - a21 * a30, b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30, b09 = a21 * a32 - a22 * a31, b10 = a21 * a33 - a23 * a31, b11 = a22 * a33 - a23 * a32;
  const det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06; if (!det) return null;
  const d = 1 / det;
  inv[0] = (a11 * b11 - a12 * b10 + a13 * b09) * d; inv[1] = (a02 * b10 - a01 * b11 - a03 * b09) * d; inv[2] = (a31 * b05 - a32 * b04 + a33 * b03) * d; inv[3] = (a22 * b04 - a21 * b05 - a23 * b03) * d;
  inv[4] = (a12 * b08 - a10 * b11 - a13 * b07) * d; inv[5] = (a00 * b11 - a02 * b08 + a03 * b07) * d; inv[6] = (a32 * b02 - a30 * b05 - a33 * b01) * d; inv[7] = (a20 * b05 - a22 * b02 + a23 * b01) * d;
  inv[8] = (a10 * b10 - a11 * b08 + a13 * b06) * d; inv[9] = (a01 * b08 - a00 * b10 - a03 * b06) * d; inv[10] = (a30 * b04 - a31 * b02 + a33 * b00) * d; inv[11] = (a21 * b02 - a20 * b04 - a23 * b00) * d;
  inv[12] = (a11 * b07 - a10 * b09 - a12 * b06) * d; inv[13] = (a00 * b09 - a01 * b07 + a02 * b06) * d; inv[14] = (a31 * b01 - a30 * b03 - a32 * b00) * d; inv[15] = (a20 * b03 - a21 * b01 + a22 * b00) * d;
  return inv;
}
function pickGround(view, cx, cy) {
  const inv = invert4(view.vp); if (!inv) return null;
  const nx = cx / innerWidth * 2 - 1, ny = 1 - cy / innerHeight * 2;
  const un = z => { const x = inv[0] * nx + inv[4] * ny + inv[8] * z + inv[12], y = inv[1] * nx + inv[5] * ny + inv[9] * z + inv[13], zz = inv[2] * nx + inv[6] * ny + inv[10] * z + inv[14], w = inv[3] * nx + inv[7] * ny + inv[11] * z + inv[15]; return [x / w, y / w, zz / w]; };
  const p0 = un(-1), p1 = un(1), d = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  if (d[1] > -1e-6) return null; // looking up: no ground
  if(riding() && vehicle.kind==='boat') return [p0[0]-p0[1]*d[0]/d[1],p0[2]-p0[1]*d[2]/d[1]];
  // march down the ray from above the bridge's crown (or the ground) to the water, and stop at the first surface under it
  const sh = world.bridge?.sh;
  const top = Math.max(world.stair?.top ?? 0, S.bank + (S.bridge?.rise || 0), ...decks.map(d => d.y)) + 10;
  const surf = (x, z) => {
    const stair = world.stair?.height(x, z);
    if (stair != null) return stair;
    if (sh) { const b = onBridge(x, z); if (b.s >= 0 && b.s <= sh.L && b.off >= 0 && b.off <= sh.W) return sh.deck(b.s); }
    const deck = decks.find(d => inPoly(x, z, d.poly));
    return deck ? deck.y : flooded(x,z) ? 0 : S.bank;
  };
  const t0 = (top - p0[1]) / d[1], t1 = (0 - p0[1]) / d[1], n = 240;
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const t = t0 + (t1 - t0) * i / n, x = p0[0] + d[0] * t, y = p0[1] + d[1] * t, z = p0[2] + d[2] * t;
    if (y <= surf(x, z)) {
      if (!prev) return [x, z];
      // halve the last step a few times to land on the edge it crossed
      let a = prev, b = [x, y, z];
      for (let k = 0; k < 6; k++) { const m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]; if (m[1] <= surf(m[0], m[2])) b = m; else a = m; }
      return [b[0], b[2]];
    }
    prev = [x, y, z];
  }
  return null;
}

// the porter as three pieces turned to face the camera; drawn walking left, mirrored when he walks to screen right
function porterQuads(view, t) {
  const pos = porterAt(), Wk = S.walker, [fx, fy] = Wk.feet;
  pos[1]+=motion.height;
  const sc = Wk.height / (fy - Wk.pieces[0].box[1]);
  const right = view.bb, along = [P0.hx, P0.hz];
  // which way he faces on screen; walking straight toward or away from the camera, he keeps the way he faced
  const screenDir = along[0] * view.right[0] + along[1] * view.right[2];
  if (Math.abs(screenDir) > .25) P0.flip = screenDir > 0 ? -1 : 1;
  const flip = P0.flip, speed = motion.gait, s = Math.sin(P0.phase * Math.PI);
  const bob = REDUCED ? 0 : Math.abs(s) * 4 * speed + Math.sin(t * 1.7) * .5 * (1 - speed);
  const tilt = rad((REDUCED ? 0 : s * 2.6 * speed) + 3.5 * speed);
  const body = (x, y) => { const c = Math.cos(tilt), sn = Math.sin(tilt); return [x * c - y * sn, x * sn + y * c + bob / sc]; };
  const toWorld = ([x, y]) => [pos[0] + right[0] * x * sc * flip, pos[1] + y * sc, pos[2] + right[2] * x * sc * flip];
  const quads = [];
  if (!world.street) for (const P of Wk.pieces) {
    const [x0, y0, x1, y1] = P.box;
    let pts = [[x0, y0], [x1, y0], [x0, y1], [x1, y1]].map(([x, y]) => [x - fx, fy - y]);
    if (P.pivot) {
      const sw = P.id.endsWith('left') ? P0.swingL : P0.swingR, px = P.pivot[0] - fx, py = fy - P.pivot[1], c = Math.cos(sw), sn = Math.sin(sw);
      pts = pts.map(([x, y]) => [px + (x - px) * c - (y - py) * sn, py + (x - px) * sn + (y - py) * c]);
    }
    quads.push({ tex: 'w-' + P.id, corners: pts.map(p => toWorld(body(...p))) });
  }
  const hy = fy - Wk.pieces[0].box[1] + 40 + (REDUCED ? 0 : Math.sin(t * 2.4) * 3), m = 6;
  const mk = toWorld(body(0, hy));
  const marker = [[mk[0] - right[0] * m, mk[1] + m * 1.3, mk[2] - right[2] * m], [mk[0] + right[0] * m, mk[1] + m * 1.3, mk[2] + right[2] * m],
    [mk[0] - right[0] * m, mk[1] - m * 1.3, mk[2] - right[2] * m], [mk[0] + right[0] * m, mk[1] - m * 1.3, mk[2] + right[2] * m]];
  const w = 26, d = 12, b = along, nn = [b[1], -b[0]], y = P0.y + .8;
  const shadow = [[pos[0] - b[0] * w - nn[0] * d, y, pos[2] - b[1] * w - nn[1] * d], [pos[0] + b[0] * w - nn[0] * d, y, pos[2] + b[1] * w - nn[1] * d],
    [pos[0] - b[0] * w + nn[0] * d, y, pos[2] - b[1] * w + nn[1] * d], [pos[0] + b[0] * w + nn[0] * d, y, pos[2] + b[1] * w + nn[1] * d]];
  if (world.street) {
    const actor = world.street.actor(trip?.quest.carrying?'courier':'hero',pos,playerWidth()/100,Math.atan2(P0.hz,P0.hx),
      REDUCED?0:s*speed,0,1,0,REDUCED?[0,0]:[P0.swingL,P0.swingR]);
    const deck=porterOnBridge(), sh=world.bridge?.sh;
    const slope=deck ? (sh.deck(deck.s+1)-sh.deck(deck.s-1))*.5 : 0;
    actor.footing=[(1-motion.air)*slope*(sh?.b[0]||0),(1-motion.air)*slope*(sh?.b[1]||0),
      REDUCED ? 0 : Math.cos(P0.phase*Math.PI)*4.5*speed];
    actor.matrix[5]=playerHeight()/100;
    actor.center[1]=pos[1]+.58*playerHeight();
    actor.clothId=P0;
    actor.passing=actor.footing[2]/4.5;
    for(const corner of marker) corner[1]+=playerHeight()-Wk.height;
    return {shadow,actor,marker};
  }
  return { shadow, pieces: [quads[1], quads[2], quads[0]], marker };
}

// --------------------------------------------------------------------------------------------------------- camera
// p = 0 is the painting as painted: the camera far off along the painter's own line of sight with a very long lens,
// and a shear that turns its picture into the scroll's oblique one. p = 1 is free: orbiting the porter, any way round.
const cam = { p: 0, pTarget: 0, yaw: 0, pitch: rad(30), dist: 720, tx: 0, ty: 0, tz: 0, snap: true, held: false };
let HOME;
function homeFrame(aspect) {
  // the stretch of painting that fills the screen when it opens: at the bridge, the bridge and the boat and a little of
  // each bank; k frames more of it, or less
  const H = S.city && !portraitItem ? {...S.home,cu:clamp(P0.x+.7*P0.z,1500,36900)} : S.home || {}, k = H.k ?? 1, cu = H.cu ?? 19560, cv = H.cv ?? 560;
  const hh = (aspect < 1 ? 760 / aspect : Math.max(560, 1150 / aspect)) * k;
  return { cu, cv, hh, hw: hh * aspect };
}
function viewAt(p, aspect, target, dist = cam.dist) {
  const e = ease(clamp(p, 0, 1)), H = HOME;
  const fovOrbit = rad(aspect < 1 ? 50 : 38);
  const fov = Math.exp(lerp(Math.log(rad(.5)), Math.log(fovOrbit), e));
  let dy = cam.yaw - H.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  const yaw = H.yaw + dy * e;
  let pitch = lerp(H.pitch, cam.pitch, e);
  // The same orbit must pass over the deck on foot and below it in a skiff.
  const afloat=riding() && vehicle.kind==='boat';
  if (world.street && world.bridge && !cam.focus && p>.9 && (afloat || dist<600)) {
    const sh=world.bridge.sh;
    for (let d=32; d<=dist+31; d+=32) {
      const r=Math.min(d,dist), b=onBridge(target[0]+Math.sin(yaw)*r,target[2]-Math.cos(yaw)*r);
      if (afloat) {
        if (b.off < -32 || b.off > sh.W+32 || b.s < -32 || b.s > sh.L+32) continue;
        if(vehicle.half && r>430) {
          // Shorten a long chase orbit before a distant bridge can force
          // the camera down to water level behind the freighter.
          dist=Math.min(dist,r-70);
          break;
        }
        const roof=sh.soffit(clamp(b.s,0,sh.L));
        if (roof<150) {
          dist=Math.min(dist,Math.max(145,r-48));
          break;
        }
        pitch=Math.min(pitch,Math.atan2(roof-target[1]-36,r));
      } else if (b.off>=0 && b.off<=sh.W && b.s>=0 && b.s<=sh.L)
        pitch=Math.max(pitch,Math.atan2(sh.deck(b.s)+17-target[1],r));
    }
  }
  // what's in frame at the target: from the painting's framing to the orbit's
  const hf = homeFrame(aspect), frameHome = 2 * hf.hh * Math.cos(H.pitch);
  const frame = Math.exp(lerp(Math.log(frameHome), Math.log(2 * dist * Math.tan(fovOrbit / 2)), e));
  const D = frame / 2 / Math.tan(fov / 2);
  const tgt = [0, 1, 2].map(i => lerp(H.target(target)[i], target[i], e));
  const dir = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)];
  const eye = tgt.map((v, i) => v + dir[i] * D);
  const near = Math.max(8, D - 6000), farv = D + 9000;
  let vp = mul(FLIP, mul(perspective(fov, aspect, near, farv), lookAt(eye, tgt, [0, 1, 0])));
  if (e < 1) {
    // the shear: three points as this camera sees them, and as the painting has them
    const Q = shear(vp, tgt, hf);
    const k = 1 - e, A = [lerp(1, Q[0], k), lerp(0, Q[1], k), lerp(0, Q[2], k), lerp(0, Q[3], k), lerp(1, Q[4], k), lerp(0, Q[5], k)];
    const M = [A[0], A[3], 0, 0, A[1], A[4], 0, 0, 0, 0, 1, 0, A[2], A[5], 0, 1];
    vp = mul(M, vp);
  }
  // cut-outs stand across world X as painted (the painting's horizontal), turning to face the camera as it frees
  const right = [Math.cos(yaw), 0, Math.sin(yaw)], bx = lerp(1, right[0], e), bz = lerp(0, right[2], e), bl = Math.hypot(bx, bz);
  return { vp, eye, tgt, yaw, pitch, right, bb: [bx / bl, 0, bz / bl], fov };
}
function shear(vp, tgt, hf) {
  const { a, s, c } = S.map;
  const pts = [tgt, [tgt[0] + 500, tgt[1], tgt[2]], [tgt[0], tgt[1] + 500, tgt[2]]];
  const src = pts.map(p => apply(vp, p));
  const dst = pts.map(([x, y, z]) => [(x + a * z - hf.cu) / hf.hw, -(c - s * z - y - hf.cv) / hf.hh]);
  // solve [x' y'] = A [x y 1] for the 2×3 A
  const [[x1, y1], [x2, y2], [x3, y3]] = src, det = x1 * (y2 - y3) - y1 * (x2 - x3) + (x2 * y3 - x3 * y2);
  const inv = [[(y2 - y3), (y3 - y1), (y1 - y2)], [(x3 - x2), (x1 - x3), (x2 - x1)], [(x2 * y3 - x3 * y2), (x3 * y1 - x1 * y3), (x1 * y2 - x2 * y1)]].map(r => r.map(v => v / det));
  const row = k => [0, 1, 2].map(j => inv[j][0] * dst[0][k] + inv[j][1] * dst[1][k] + inv[j][2] * dst[2][k]);
  const r0 = row(0), r1 = row(1);
  return [r0[0], r0[1], r0[2], r1[0], r1[1], r1[2]];
}
// how far back the orbiting camera can stand before a wall or a roof comes between it and the porter: it comes in
// at once when something is in the way, and eases back out when it clears. Masonry (a gate's platform) is drawn
// see-through from inside, so when the porter is in its passage the camera steps just inside the wall instead
function clearance(tgt, dt) {
  const D = cam.dist, dir = [Math.sin(cam.yaw) * Math.cos(cam.pitch), Math.sin(cam.pitch), -Math.cos(cam.yaw) * Math.cos(cam.pitch)];
  let free = D, inside = false, entered = false, exit = 0;
  const hit = (s, x, y, z) => y > s.lo && y < s.hi + 4 && inPoly(x, z, s.pts);
  if (world.solids.length) for (let d = 12; d <= D; d += 12) {
    const x = tgt[0] + dir[0] * d, y = tgt[1] + dir[1] * d, z = tgt[2] + dir[2] * d;
    if (world.solids.some(s => !s.cull && hit(s, x, y, z))) { free = Math.max(36, d - 28); break; }
    const soft = world.solids.some(s => s.cull && hit(s, x, y, z));
    if (soft) entered = true; else if (inside) exit = d;
    inside = soft;
  }
  if (free === D && entered && !inside && exit) free = Math.max(36, exit - 14);
  if (free === D && inside) free = Math.max(36, exit ? exit - 14 : D);
  cam.eff = free < (cam.eff ?? D) ? free : lerp(cam.eff ?? D, free, 1 - Math.exp(-dt * 2.5));
  return cam.eff;
}
// in a passage through masonry, the camera swings round to look along it, from behind him or ahead, whichever is
// nearer, and comes down under the vault, so it can stand back in the tunnel instead of in the wall
function tunnel(dt) {
  const T = world.solids.find(s => s.axis && inPoly(P0.x, P0.z, s.pts));
  if (!T || cam.focus || cam.p < .9) return;
  const [fx, fz] = T.axis, turn = a => Math.atan2(Math.sin(a - cam.yaw), Math.cos(a - cam.yaw));
  const along = [Math.atan2(fx, -fz), Math.atan2(-fx, fz)].reduce((m, a) => (Math.abs(turn(a)) < Math.abs(turn(m)) ? a : m));
  const k = 1 - Math.exp(-dt * 2.4);
  cam.yaw += turn(along) * k; cam.pitch += (Math.min(cam.pitch, rad(11)) - cam.pitch) * k;
}
function setupHome() {
  const { a, s } = S.map, d = [a, s, -1], l = Math.hypot(...d), h = d.map(v => v / l);
  HOME = {
    dir: h, yaw: Math.atan2(h[0], -h[2]), pitch: Math.asin(h[1]),
    // the painting's centre is a line of world points along the painter's sight; take the one nearest the target
    target(t) {
      const hf = homeFrame(innerWidth / innerHeight), { c } = S.map, z0 = (c - hf.cv) / s, p0 = [hf.cu - a * z0, 0, z0];
      const k = (t[0] - p0[0]) * h[0] + (t[1] - p0[1]) * h[1] + (t[2] - p0[2]) * h[2];
      return p0.map((v, i) => v + h[i] * k);
    },
  };
  // where the camera stands once the scene has lifted: as far back and as high as the scene asks, or close by the porter
  cam.yaw = HOME.yaw + rad(S.walk?.yaw ?? 0); cam.pitch = rad(S.walk?.pitch ?? 28); cam.dist = S.walk?.dist ?? 720;
  // Show the upper gallery above the foreground roofs and include the
  // working end of both landings in the initial landscape view.
  if(MORNING && SCENE==='tavern') {cam.dist=1750; cam.pitch=rad(23)}
  if(MORNING && SCENE==='grain') {cam.dist=1660; cam.pitch=rad(23)}
  if(MORNING && SCENE==='road') {cam.dist=1210;cam.yaw=rad(21);cam.pitch=rad(25)}
  if(MORNING && SCENE==='willow') {cam.dist=1100;cam.yaw=rad(31);cam.pitch=rad(18)}
  if(MORNING && SCENE==='end') {cam.dist=1420;cam.yaw=rad(-23);cam.pitch=rad(28)}
}

const dist2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
// a rope: a thin ribbon between two points, turned to face the camera
function rope(a, b, view, color, w = 1.3) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], m = [(a[0] + b[0]) / 2 - view.eye[0], (a[1] + b[1]) / 2 - view.eye[1], (a[2] + b[2]) / 2 - view.eye[2]];
  let n = [d[1] * m[2] - d[2] * m[1], d[2] * m[0] - d[0] * m[2], d[0] * m[1] - d[1] * m[0]];
  const l = Math.hypot(...n) || 1; n = n.map(v => v / l * w);
  G.quad([[a[0] - n[0], a[1] - n[1], a[2] - n[2]], [a[0] + n[0], a[1] + n[1], a[2] + n[2]], [b[0] - n[0], b[1] - n[1], b[2] - n[2]], [b[0] + n[0], b[1] + n[1], b[2] + n[2]]], { mode: 7, color });
}

// a soft shadow on the ground under a cut-out's feet, as wide as the figure, turned with it
function footShade(pos, sw, view, angle) {
  const a = angle == null ? view.bb : [Math.cos(angle),0,Math.sin(angle)], n = [-a[2], 0, a[0]], hw = sw / 2, hd = sw * .2, y = pos[1] + .7;
  const P = (i, j) => [pos[0] + a[0] * hw * i + n[0] * hd * j, y, pos[2] + a[2] * hw * i + n[2] * hd * j];
  return { corners: [P(-1, -1), P(1, -1), P(-1, 1), P(1, 1)] };
}
const xf = (m, p) => m ? [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]] : p;
const MIRROR = [1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];   // the scene upside down in the water's plane
const INK = [.2, .16, .12, 1];

// everything that stands up, drawn the same way for the scene and for its reflection
// Extract the clip planes once per view. Test world bounds separately for
// the reflected pass, where a tree below the image may still be visible.
function inView(vp,mirrored) {
  const planes = [];
  for (let axis=0; axis<3; axis++) for (const side of [-1,1]) {
    const p = [0,4,8,12].map(i=>vp[i+3]+side*vp[i+axis]);
    if (mirrored) p[1]*=-1;
    planes.push([...p,Math.hypot(p[0],p[1],p[2])]);
  }
  return ({center:[x,y,z],radius}) => planes.every(([a,b,c,d,n])=>a*x+b*y+c*z+d>=-radius*n);
}

const nearBridge=view=>!S.city || Math.abs(view.tgt[0]-18600)<5200;
function drawStanding(F, view, mirrored = false) {
  const { gl } = G, Bm = nearBridge(view) && world.bridge;
  const visible=inView(view.vp,mirrored);
  if (world.land && cam.p>.04) {
    const {slope,stones,reeds,posts,groves}=world.land;
    if(groves && cam.p>.48 && !MORNING) G.draw(groves,{mode:23});
    if (slope) G.draw(slope,{mode:21,shade:S.bank});
    if (stones) G.draw(stones,{mode:16});
    if (posts) G.draw(posts,{mode:18});
    if (reeds) G.draw(reeds,{mode:22});
  }

  if (Bm?.blender && cam.p>.02 && (!mirrored || MORNING)) {
    G.draw(Bm.blender,{mode:18});
  } else if (Bm) {
    G.draw(Bm.front, { tex: tex.face, shade: 1 }); G.draw(Bm.back, { tex: tex.face, shade: .9 });
    G.draw(Bm.deckTop, { tex: tex.deck, shade: 1 }); G.draw(Bm.under, { tex: tex.soffit, shade: .78 });
  }
  if (nearBridge(view) && world.timbers && cam.p > .02) G.draw(world.timbers, { mode: 15 });
  for (const Mo of world.models) {
    if(MORNING && Mo.bounds && !visible(Mo.bounds)) continue;
    if(Mo.studyHall && cam.p>.02) {
      const hall=Mo.studyHall;
      if(!visible(hall)) continue;
      if(!mirrored && (portraitItem?.key===Mo.id || dist2(view.eye,hall.center)<3600**2)) {
        G.draw(hall.mesh,{mode:18});
        continue;
      }
      if(hall.beams) G.draw(hall.beams,{mode:15});
    }
    // masonry seen from inside is seen through. The picture is mirrored (FLIP), so its outward faces wind the other
    // way on screen, unless the reflection mirrors it back
    if (Mo.cull) { gl.enable(gl.CULL_FACE); gl.frontFace(mirrored ? gl.CCW : gl.CW); }
    if (Mo.mesh) { gl.uniform1i(G.U.uArch, Mo.arch); gl.uniform4fv(G.U.uArchY, Mo.archY); G.draw(Mo.mesh, { mode: 9, shade: Mo.shade }); }
    if (Mo.cull) gl.disable(gl.CULL_FACE);
    gl.uniform1i(G.U.uArch, 0);
    if (Mo.plain) G.draw(Mo.plain, { mode: 10, color: Mo.color });
  }
  for (const b of F.boats) {
    // The leaning mast crosses the tea counter in the storefront portrait.
    if (b.main && portraitItem?.key==='teahouse') continue;
    if(!b.main && !b.moved && MORNING && !visible(b.Bo.bounds)) continue;
    if (b.rig) {
      if (b.Bo.blender) G.draw(b.Bo.blender, {mode:18, model:b.frame});
      G.draw(b.Bo.mesh, { mode: 18, model: b.frame });
      const close=!mirrored && dist2(view.eye,b.Bo.mid)<950*950;
      G.draw(close ? b.Bo.heads : b.Bo.smallHeads, {mode:18,model:b.frame});
      G.draw(b.rig, { mode: 18, model: b.frame });
      continue;
    }
    G.draw(b.Bo.mesh, { mode: 9, model: b.model, shade: 1 });
    if (b.Bo.trim) G.draw(b.Bo.trim, { mode: 15, model: b.model });
    if (b.Bo.mast) {
      G.draw(b.Bo.mast, { mode: 7, model: b.mastModel || b.model, color: [.36, .29, .21, 1] });
      const top = xf(b.mastModel || b.model, b.Bo.top);
      for (const st of b.Bo.stays) rope(top, xf(b.model, st), view, [.34, .28, .21, 1], .75);
    }
  }
  for (const r of F.ropes) rope(r[0], r[1], view, r[2] || [.3, .24, .18, 1], r[3] || .9);
  if (world.street) {
    if (cam.p < .02) return;
    if(world.market) drawMarket(G,world.market,visible,view.eye,mirrored,F.time,quality.light,S.city && !portraitItem ? view.tgt : null);
    if(MORNING && !mirrored && world.land?.groves && cam.p>.48 && !beyondQuay()) G.draw(world.land.groves,{mode:23});
    if(MORNING && quality.light && mirrored) return;
    if (world.street.displays) G.draw(world.street.displays,{mode:16});
    const signs=world.festival?.signs;
    if(signs) {
      G.draw(signs.poles,{mode:18});
      G.draw(signs.fabric,{mode:24,tex:signs.ink});
      if(signs.tablet) G.quad(signs.tablet.corners,{mode:4,tex:signs.tablet.ink});
    }
    for (const tree of world.street.trees) if (visible(tree)) {
      let alpha=1;
      // Thin the canopy only when it obstructs the player on a riverbank.
      if(!mirrored && !portraitItem && (S.city || riding() && vehicle.free)) {
        const [x,y,z]=F.pq.actor.pos;
        const dx=view.eye[0]-x,dy=view.eye[1]-y-68,dz=view.eye[2]-z;
        const u=tree.center[0]-x,h=tree.center[1]-y-68,w=tree.center[2]-z;
        const t=clamp((u*dx+h*dy+w*dz)/(dx*dx+dy*dy+dz*dz||1),0,1);
        const gap=Math.hypot(u-dx*t,h-dy*t,w-dz*t)/tree.radius;
        alpha=.08+.92*smooth(.44,.88,gap);
      }
      G.draw(tree.mesh,{mode:17,alpha});
    }
    // Convert the 100-unit standing figure into screen pixels. A zoom,
    // a tall display or a larger actor can all make a face legible.
    const projected=50*canvas.height/Math.tan(.5*view.fov);
    for (const a of F.sprites) {
      if (!visible(a) || a.alpha<=0) continue;
      if(portraitItem && !portraitItem.survey && portraitItem.group!=='Architecture' &&
        !(portraitItem.group==='Boats' && (a.key==='grain' || a.key==='barge' || a.source==='boatman')) &&
        (a.source||a.npc||a.cart?.source)!==portraitItem.key && dist2(a.center,portraitItem.center)<portraitItem.size**2) continue;
      G.setRig(a);
      gl.uniform4fv(G.U.uPose,a.pose);
      if(a.step) gl.uniform2fv(G.U['uHoof[0]'],a.step);
      if (a.footing) gl.uniform3fv(G.U.uFooting,a.footing);
      const distance2=dist2(view.eye,a.center)/(a.scale*a.scale);
      const study=world.studies?.get(a.source??a.npc);
      const vessel=a.key==='grain' || a.key==='barge';
      const closeUp=a.speaking || (portraitItem && portraitItem.key===(a.source??a.npc));
      const height=a.pedestrian ? projected/Math.sqrt(Math.max(1,distance2)) : 0;
      const range=vessel ? (MORNING?3900:2700) : MORNING && SCENE==='gate' && a.mount ? 1850 : 550;
      let mesh=a.small;
      if(!mirrored) {
        if(study && (closeUp || distance2<range**2 || height>=(a.npc===teaStall.id?88:210))) mesh=study;
        else if(closeUp || distance2<=295**2) mesh=a.mesh;
        else if(a.pedestrian) {
          if(height>=370 && distance2<540**2) mesh=a.mesh;
          else if(height>=132 || distance2<=700**2) mesh=a.medium;
        } else if(distance2<=700**2) mesh=a.medium;
      }
      G.draw(mesh,{mode:16,model:a.matrix,alpha:a.alpha});
      if(world.festival && (a.cup || (a===F.pq.actor && chat.carrying))) {
        // Follow the articulated wrist or the swinging pannier. Keep the
        // drinking bowl level as the seller raises it.
        const flask=!a.cup, folded=a.key===4||a.key===6;
        const rest=flask ? [14,49,52] : folded ? [14,60,2] : [8,41,14];
        const bone=flask?14:folded?0:13;
        const grip=xf(a.bones?.subarray(bone*16,bone*16+16),rest);
        const model=a.matrix.slice();
        const loc=xf(a.matrix,grip);
        model[12]=loc[0];model[13]=loc[1]+(flask?0:1.4*a.scale);model[14]=loc[2];
        G.draw(flask?world.festival.flask:world.festival.cup,{mode:18,model});
        if(!flask && !mirrored && !REDUCED) {
          const edge=(w,h)=>[model[12]+w*view.right[0]*a.scale,model[13]+h*a.scale,model[14]+w*view.right[2]*a.scale];
          gl.depthMask(false);
          G.quad([edge(-8,26),edge(8,26),edge(-8,5),edge(8,5)],{mode:27});
          gl.depthMask(true);
        }
      }
      if (a.footing) gl.uniform3f(G.U.uFooting,0,0,0);
    }
    G.setRig(null);
    return;
  }
  gl.depthMask(false);
  for (const q of F.sprites) {
    if (q.porter) { for (const pc of F.pq.pieces) G.quad(pc.corners, { tex: tex[pc.tex], alpha: 1 }); }
    else G.quad(q.corners, { tex: tex[q.tex], alpha: q.alpha }, q.uv);
  }
  gl.depthMask(true);
}

// ------------------------------------------------------------------------------------------------- the near miss
// The scroll's drama: the big boat swings in toward the bridge with its mast still up; the crew lower it, brace poles
// against the arch to fend the bow off, and someone on the deck lets down a rope while the crowd at the railing leans
// out. It ends exactly as painted. Plays once when the porter first reaches the crown, or from the Watch button,
// which also flies the camera through it.
const DRAMA_T = 30;

// ---------------------------------------------------------------------------------------------------------- sound
// Positional effects only. Music and foreground dialogue have separate level controls.
const sound = (() => {
  let ctx=null, master=null, out=null, on=false, timer=0, duck=1;
  const markets=[], creakers=[], birds=[], bells=[], hooves=[];
  const SC=.01;  // world units to metres
  function panner(p, ref = 4) {
    const n = ctx.createPanner(); n.panningModel = 'equalpower'; n.distanceModel = 'inverse'; n.refDistance = ref; n.rolloffFactor = 1.1; n.maxDistance = 80;
    if (n.positionX) { n.positionX.value = -p[0] * SC; n.positionY.value = p[1] * SC; n.positionZ.value = p[2] * SC; } else n.setPosition(-p[0] * SC, p[1] * SC, p[2] * SC);
    n.connect(master); return n;
  }
  // Finite resonances only. Start the source and its envelope together,
  // even when many impacts are queued up in advance.
  function tone(out,t,from,to,duration,level,attack=.004) {
    const oscillator=ctx.createOscillator(), envelope=ctx.createGain();
    oscillator.frequency.setValueAtTime(from,t);
    oscillator.frequency.exponentialRampToValueAtTime(to,t+duration);
    envelope.gain.setValueAtTime(0,t);
    envelope.gain.linearRampToValueAtTime(level,t+attack);
    envelope.gain.exponentialRampToValueAtTime(.00001,t+duration);
    oscillator.connect(envelope).connect(out);
    oscillator.start(t);
    oscillator.stop(t+duration);
  }
  let steps=0,lastSurface=null;
  function step(surface,index,running) {
    if(!ctx || !on) return;
    steps++; lastSurface=surface;
    const side=index%2?5:-5;
    const p=[P0.x+P0.hz*side,P0.y+1,P0.z-P0.hx*side];
    const t=ctx.currentTime+.008, out=panner(p,6), level=(running?1.26:1)*(.87+.21*Math.random());
    const wood=surface==='wood', stone=surface==='stone';
    const pitch=.93+.12*Math.random();
    tone(out,t,(wood?195:stone?265:108)*pitch,wood?96:62,wood?.19:.09,(wood?.092:.043)*level,.006);
    tone(out,t+.012,(wood?445:stone?730:185)*pitch,wood?360:stone?610:120,.065,.021*level);
    if(stone) tone(out,t+.034,1260*pitch,1100,.04,.012*level);
    if(wood && steps%4===1) creak(p,t+.028,.29,.095,.62);
  }
  function teaSound(effect) {
    if(!ctx || !on)return;
    const now=ctx.currentTime+.01;
    if(effect==='clink') {
      for(const f of [2340,4280,5630])tone(master,now,f,f*.998,.22,.019,.002);
    } else if(effect==='pour') {
      for(let i=0;i<12;i++){
        const f=340+Math.random()*610;
        tone(master,now+i*.037,f,f*1.38,.052,.009,.006);
      }
    } else {
      // Short irregular brush and stone contacts, silent between strokes.
      const whisk=effect==='whisk';
      for(let i=0;i<17;i++){
        const f=(whisk?750:130)+Math.random()*(whisk?1630:340);
        tone(master,now+Math.random()*(whisk ? .09 : .24),f,f*.68,.026,.003,.005);
      }
    }
  }
  function trade(event,p) {
    if(!ctx || !on) return;
    const t=ctx.currentTime+.02, at=[p[0],p[1]+58,p[2]];
    if(event==='coin') {
      bell(at,t,1530,.052);bell(at,t+.13,2010,.033);
    } else {
      const out=panner(at,4);
      // Small rising bubbles as the bowl fills.
      for(let i=0;i<9;i++) {
        const f=490+i*53+Math.random()*100;
        tone(out,t+i*.063,f,f*1.42,.075,.014,.01);
      }
      bell(at,t+.65,1170,.034);
    }
  }
  function bandpass(f, q) { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; return b; }
  // Brief calls only during the staged boat sequence.
  function voice(out,base,level) {
    const osc=ctx.createOscillator(),env=ctx.createGain();
    osc.type='triangle'; osc.frequency.value=base;
    const f1=bandpass(600,7), f2=bandpass(1400,9);
    env.gain.value=0;
    for(const f of [f1,f2]) osc.connect(f).connect(env);
    env.connect(out);
    return {osc,f1,f2,env,base,level};
  }
  function speak(v, t0, dur, amp, vowel, glide = 1) {
    const [a, b] = vowel, p = v.osc.frequency;
    p.cancelScheduledValues(t0); p.setValueAtTime(p.value, t0); p.linearRampToValueAtTime(v.base * (.92 + Math.random() * .3), t0 + .03);
    p.linearRampToValueAtTime(v.base * glide * (.85 + Math.random() * .25), t0 + dur);
    v.f1.frequency.setTargetAtTime(a, t0, .02); v.f2.frequency.setTargetAtTime(b, t0, .02);
    v.env.gain.setTargetAtTime(amp * v.level, t0, .018); v.env.gain.setTargetAtTime(0, t0 + dur, .04);
  }
  function schedule() {
    if(document.hidden) return;
    const now=ctx.currentTime;
    // A bowl set down at the actual storefront.
    for(const stall of markets) if(now>stall.next) {
      bell(stall.p,now+.04,stall.f,.032);
      stall.next=now+11+Math.random()*12;
    }
    for (const c of creakers) if (now > c.next) { creak(c.p, now + .05, .25 + Math.random() * .3, c.level); c.next = now + 2.5 + Math.random() * 4; }
    for (const b of birds) if (now > b.next) { chirp(b, now + .05); b.next = now + 6 + Math.random() * 12; }
    for (const b of bells) if (now > b.next) { bell(b.p, now + .05, b.f, .05); b.next = now + 2.4 + Math.random() * 3.8; }
    for (const h of hooves) if (now > h.next) { const t0 = now + .05; clop(h.p, t0, .05); clop(h.p, t0 + .13, .035); h.next = now + .52 + Math.random() * .14 + (Math.random()<.18 ? 2.2 : 0); }
  }
  // a small bird: a few quick whistles, each sweeping up and down
  function chirp(b, t0) {
    const n = 2 + (Math.random() * 3 | 0), out = panner(b.p, 3);
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain(), s = t0 + i * (.09 + Math.random() * .05), f = b.f * (.9 + Math.random() * .2);
      o.type = 'sine'; o.frequency.setValueAtTime(f * .8, s); o.frequency.exponentialRampToValueAtTime(f * 1.35, s + .03); o.frequency.exponentialRampToValueAtTime(f * .9, s + .07);
      g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(.019, s + .01); g.gain.exponentialRampToValueAtTime(.0005, s + .08);
      o.connect(g); g.connect(out); o.start(s); o.stop(s + .1);
    }
  }
  // a camel's bell: a dull clank of inharmonic partials, dying away
  function bell(p, t0, f, level) {
    const out = panner(p, 3);
    for (const [k, a, d] of [[1, 1, .9], [2.76, .5, .5], [5.4, .25, .3], [8.9, .12, .2]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * k;
      g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(level * a, t0 + .004); g.gain.exponentialRampToValueAtTime(.0003, t0 + d);
      o.connect(g); g.connect(out); o.start(t0); o.stop(t0 + d + .05);
    }
  }
  // a hoof on a beaten-earth road: a soft knock
  function clop(p, t0, level) {
    const out=panner(p,3), f=240+Math.random()*45;
    tone(out,t0,f,f*.68,.084,level);
    tone(out,t0+.007,f*2.7,f*2.15,.043,level*.46);
  }
  // Two bending timber resonances, each with a short, quiet tail.
  function creak(p,t0,dur,level,low=1) {
    const out=panner(p,3), f=(295+Math.random()*90)*low;
    tone(out,t0,f,f*1.24,dur,level*.26,dur*.27);
    tone(out,t0+dur*.18,f*1.62,f*1.43,dur*.77,level*.11,dur*.16);
  }
  function thud(p,t0,level) {
    const out=panner(p,3);
    tone(out,t0,190,98,.29,level*.32);
    tone(out,t0,421,330,.13,level*.077);
  }
  function rope(p,t0) {
    const out=panner(p,3);
    tone(out,t0,410,245,.3,.026,.024);
    tone(out,t0+.055,276,175,.36,.015,.028);
  }
  function shout(p, t0, base, level) {                    // "hey—a!": up, then falling away
    const v = voice(panner(p,5),base,level);
    v.osc.start(t0);
    speak(v, t0, .32, 1, [500, 1900], 1.25); speak(v, t0 + .36, .5, .9, [760, 1150], .8);
    v.osc.stop(t0 + 1.2);
  }
  function init() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    // Roll off sub-bass without boosting the noise floor between sounds.
    const cut=ctx.createBiquadFilter();
    cut.type='highpass'; cut.frequency.value=78;
    master = ctx.createGain(); master.gain.value = 0;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 3; comp.attack.value = .008; comp.release.value = .3;
    out = ctx.createGain(); out.gain.value = 1;
    master.connect(cut); cut.connect(comp); comp.connect(out); out.connect(ctx.destination);
    populate();
  }
  function populate() {
    const Sd=S.sound || {}, now=ctx.currentTime;
    for(const m of S.models) {
      if(!m.foot?.pts || !(m.arch?.style==='shop'||m.id==='sun-tavern')) continue;
      const [a,b]=m.foot.pts, p=[(a[0]+b[0])/2,m.foot.y+78,(a[1]+b[1])/2];
      if(Math.hypot(p[0]-CENTRE[0],p[2]-CENTRE[1])>REACH+240) continue;
      markets.push({p,next:2+markets.length*3.7,f:780+Math.random()*530});
    }
    // oars and hulls creaking now and then
    for (const B of [world.boat, ...world.boats.slice(0, 4)].filter(Boolean)) creakers.push({ p: B.mid, next: Math.random() * 4, level: B === world.boat ? .14 : .08 });
    // birds in the trees, bells on the camels, hooves under the donkeys
    const trees = (S.trees || []).filter(T => T.sway), standee = id => (S.trees || []).find(T => T.id === id);
    for (let i = 0; i < Math.min(Sd.birds || 0, trees.length); i++) { const T = trees[i % trees.length]; birds.push({ p: [T.p[0], T.p[1] + 220, T.p[2]], f: 1900 + Math.random() * 1400, next: .4+i*2+Math.random() }); }
    for (const id of Sd.bells || []) { const T = standee(id); if (T) bells.push({ p: [T.p[0], T.p[1] + 120, T.p[2]], f: 480 + Math.random() * 260, next: Math.random() * 2 }); }
    for (const id of Sd.hooves || []) { const T = standee(id); if (T) hooves.push({ p: T.p, next: Math.random() }); }
    for (const id of Sd.creaks || []) { const T = standee(id); if (T) creakers.push({ p: T.p, next: Math.random() * 4, level: .09 }); }
    for(const group of [markets,creakers,birds,bells,hooves]) for(const item of group) item.next+=now;
  }
  document.addEventListener('visibilitychange',()=>{
    if(!ctx || !on) return;
    if(document.hidden) ctx.suspend();
    else ctx.resume();
  });
  return {
    district() {
      for(const group of [markets,creakers,birds,bells,hooves]) group.length=0;
      if(ctx) populate();
    },
    step,trade,teaSound,
    transport(kind,index,wood) {
      if(!ctx || !on) return;
      const p=porterAt(),t=ctx.currentTime+.008;
      if(kind==='horse') {
        clop(p,t,wood?.10:.075);
        if(index%2===0) clop(p,t+.058,.043);
      } else if(kind==='boat') creak(p,t,.32,.075,.68);
      else {
        step(wood?'wood':'earth',index,false);
        if(index%4===0) creak(p,t,.23,.07,.8);
      }
    },
    wake() { if (on) { if (!ctx) init(); ctx.resume(); } },
    toggle() {
      on = !on;
      if (on) {
        if (!ctx) init();
        ctx.resume(); master.gain.setTargetAtTime(.9 * duck, ctx.currentTime, .4);
        clearInterval(timer); timer = setInterval(schedule, 120); schedule();
      } else if (ctx) { master.gain.setTargetAtTime(0, ctx.currentTime, .15); clearInterval(timer); setTimeout(() => { if (!on) ctx.suspend(); }, 600); }
      return on;
    },
    frame(view) {
      if (!ctx || !on) return;
      const L = ctx.listener, e = view.eye.map(v => v * SC), f = [view.tgt[0] - view.eye[0], view.tgt[1] - view.eye[1], view.tgt[2] - view.eye[2]], l = Math.hypot(...f);
      // the world is left-handed (Z away from the painter): mirror X so that left and right come out of the right ears
      const fx = -f[0] / l, fy = f[1] / l, fz = f[2] / l;
      if (L.positionX) { L.positionX.value = -e[0]; L.positionY.value = e[1]; L.positionZ.value = e[2]; L.forwardX.value = fx; L.forwardY.value = fy; L.forwardZ.value = fz; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; }
      else { L.setPosition(-e[0], e[1], e[2]); L.setOrientation(fx, fy, fz, 0, 1, 0); }
    },
    cue(name) {                                           // the near miss's sounds, where they happen
      if (!ctx || !on) return;
      const t0 = ctx.currentTime + .05, sh = world.bridge.sh, D = q_drama, Bo = world.boat;
      const s0 = D ? D.sNear : sh.L / 2, deck = sh.at(s0, D ? D.off : 0, sh.deck(s0) + 50), bow = Bo.P(0, Bo.beam(0) / 2, Bo.st[0].h);
      if (name === 'mast') { creak(Bo.top, t0, 1.6, .22, .6); creak(Bo.mb, t0 + .9, 1.2, .16, .8); }
      if (name === 'pole') { thud(sh.at(s0, D ? D.off : 0, sh.soffit(s0)), t0, .5); creak(bow, t0 + .1, .5, .12); }
      if (name === 'rope') rope(deck, t0);
      if (name === 'shout' || name === 'start') {
        const n = name === 'start' ? 1 : 4;
        for (let i = 0; i < n; i++) shout(sh.at(s0 + (Math.random() - .5) * 200, sh.W * Math.random(), sh.deck(s0) + 60), t0 + i * (.18 + Math.random() * .25), 170 + Math.random() * 120, .55);
      }
    },
    get on() { return on; },
    duck(k) { duck = k; if (ctx && on) master.gain.setTargetAtTime(.9 * k, ctx.currentTime, k < .5 ? .04 : .38); },   // under the music
    probe() {                                              // for tests: how loud the mix is right now (RMS)
      if (!ctx) return null;
      if (!this.an) { this.an = ctx.createAnalyser(); this.an.fftSize = 2048; out.connect(this.an); }
      const b = new Float32Array(this.an.fftSize); this.an.getFloatTimeDomainData(b);
      return { rms: Math.sqrt(b.reduce((m, v) => m + v * v, 0) / b.length), state: ctx.state, steps,lastSurface,markets:markets.length };
    },
  };
})();

const CAPTIONS = [
  [0, 'A loaded boat swings toward the Rainbow Bridge.'],
  [6.5, 'Its mast is too tall for the arch, and the crew hurry to lower it.'],
  [13, 'Boatmen brace their poles against the bridge to fend the bow off.'],
  [18, 'From the deck, someone lets down a rope.'],
  [22.5, 'Onlookers crowd the railing, shouting and pointing.'],
  [26.5, 'The painting holds this one moment, still undecided.'],
];
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function startDrama(cine) {
  if (q_drama && !cine) return;
  const Bo = world.boat, sh = world.bridge.sh;
  const bow = Bo.P(0, Bo.beam(0) / 2, Bo.st[0].h);
  let best = [1e9, 0, 0];
  for (let s = 0; s <= sh.L; s += 10) for (const off of [0, sh.W]) { const q = sh.at(s, off, sh.deck(s)); const d = Math.hypot(q[0] - bow[0], q[2] - bow[2]); if (d < best[0]) best = [d, s, off]; }
  const [, sNear, off] = best;
  q_drama = { t: 0, start: null, from: 0, cine, sNear, off, cue: -1, sounds: new Set(), cam: cine ? { yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist, focus: [cam.tx, cam.ty, cam.tz] } : null,
    lean(p, t) {                                    // the crowd at the railing near the boat, leaning out and bobbing
      const k = smooth(11, 15, this.t) * (1 - smooth(26, 29, this.t)) * Math.exp(-(((p.s - this.sNear) / 260) ** 2));
      return { lean: -k * 7 * Math.sign(p.s - this.sNear || 1), bob: k * Math.abs(Math.sin(this.t * 5.5 + p.s * .05)) * 3.5 };
    } };
  sound.cue('start');
}
// where the boat is in the sequence: drifting in from upstream of its painted place, swinging, recoiling off the poles
function dramaBoat(t) {
  const D = q_drama, Bo = world.boat, x = D.t;
  const drift = 620 * (1 - smooth(0, 15, x)) ** 1.6 + 22 * smooth(15, 17.5, x) * (1 - smooth(18, 25, x));
  const yaw = rad(9) * (1 - smooth(0, 14, x)) - rad(2.5) * Math.sin(Math.PI * smooth(14, 22, x));
  const c = Bo.mid, move = translate([Bo.axis[0] * drift, 0, Bo.axis[1] * drift]);
  const turn = mul(translate([c[0], 0, c[2]]), mul(rotAxis([0, 1, 0], yaw), translate([-c[0], 0, -c[2]])));
  if (Bo.frame) return { model: mul(move,turn) };
  const lean = rad(-6 + 20 * smooth(5, 16, x));               // the mast, from upright down to where it is painted
  const mb = Bo.mb, d = -(lean - rad(S.boat.mast.lean));
  const mast = mul(translate(mb), mul(rotAxis([Bo.perp[0], 0, Bo.perp[1]], d), translate(mb.map(v => -v))));
  return { model: mul(move, turn), mast };
}
// the poles and the rope, as ink lines between the boat and the bridge
function dramaRopes(D, model, ropes) {
  const Bo = world.boat, sh = world.bridge.sh, x = D.t, C = S.boat.cabin;
  if (!Bo.frame) {
    const roof = k => Bo.st[k].h + C.wall + C.arch;
    const poles = [[Bo.P(8, Bo.beam(.15) * .35, Bo.st[8].h + 55), sh.at(D.sNear - 70, D.off, sh.soffit(D.sNear - 70) + 18)],
                   [Bo.P(20, Bo.beam(.35) * .5, roof(20) + 40), sh.at(D.sNear + 40, D.off, sh.soffit(D.sNear + 40) + 26)]];
    for (const [i, [a0, b]] of poles.entries()) {
      const a = xf(model, a0), k = smooth(12 + i * 1.5, 15 + i * 1.5, x) * (1 - smooth(25, 28, x));
      if (k <= 0) continue;
      const push = 1 - .04 * Math.abs(Math.sin(x * 3.2 + i));        // the pole shoves, and gives a little
      const tip = [0, 1, 2].map(j => a[j] + (b[j] - a[j]) * k * push);
      ropes.push([a, tip, [.3, .23, .16, 1], 1.7]);
    }
  }
  // the rope: thrown from the rail, it falls in an arc to the bow and hangs there
  const k = smooth(18, 20.5, x);
  if (k > 0 && x < 28.5) {
    const from = sh.at(D.sNear + 10, D.off + 12, sh.deck(D.sNear + 10) + sh.rail + 22), to = xf(model, Bo.P(2, Bo.beam(0) / 2, Bo.st[2].h + 8));
    const end = [0, 1, 2].map(j => from[j] + (to[j] - from[j]) * k), lift = Math.sin(Math.PI * k) * 60 * (1 - k * .5);
    end[1] += lift;
    let prev = from;
    for (let j = 1; j <= 8; j++) {
      const f = j / 8, q = [0, 1, 2].map(m => from[m] + (end[m] - from[m]) * f);
      q[1] -= Math.sin(Math.PI * f) * 26 * k;                 // it sags as it settles
      ropes.push([prev, q, [.28, .22, .16, 1], .8]); prev = q;
    }
  }
}
// the camera's flight through it (Watch): low on the water, up close where the poles meet the arch, along the crowd
function dramaCamera(D) {
  const x = D.t, sh = world.bridge.sh, Bo = world.boat, H = HOME.yaw;
  const contact = sh.at(D.sNear, D.off - 40, sh.soffit(D.sNear) - 60), crowd = sh.at(D.sNear, D.off + 60, sh.deck(D.sNear) + 40);
  const keys = [
    [0, D.cam.focus, D.cam.yaw, D.cam.pitch, D.cam.dist],
    [4, [Bo.mid[0] + Bo.axis[0] * 440, 244, Bo.mid[2] + Bo.axis[1] * 440], H + rad(27), rad(19), 1280],
    [10, [Bo.mid[0]+175, 198, Bo.mid[2]+65], H + rad(1), rad(14), 785],
    [14, [Bo.mid[0]-190, 173, Bo.mid[2]-75], H - rad(24), rad(16), 835],
    [17, [contact[0]+85, 211, contact[2]-34], H - rad(18), rad(18), 690],
    [23, crowd, H - rad(55), rad(26), 700],
    [28, [Bo.mid[0], 180, Bo.mid[2]], H - rad(15), rad(23), 1200],
  ];
  let i = 0; while (i < keys.length - 2 && x > keys[i + 1][0]) i++;
  const [ta, fa, ya, pa, da] = keys[i], [tb, fb, yb, pb, db] = keys[i + 1], k = smooth(ta, tb, x);
  let dy = yb - ya; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  return { focus: fa.map((v, j) => lerp(v, fb[j], k)), yaw: ya + dy * k, pitch: lerp(pa, pb, k), dist: Math.exp(lerp(Math.log(da), Math.log(db), k)) };
}
function stepDrama(t) {                // on the clock, not the frame count, so a slow device sees it at its own pace
  const D = q_drama; if (!D) return;
  if (D.start === null) D.start = t - D.from / (REDUCED ? 2 : 1);
  D.t = (t - D.start) * (REDUCED ? 2 : 1);
  let cue = -1; for (let i = 0; i < CAPTIONS.length; i++) if (D.t >= CAPTIONS[i][0]) cue = i;
  if (cue !== D.cue) { D.cue = cue; const c = $('#caption'); c.textContent = CAPTIONS[cue][1]; c.classList.add('on'); }
  for (const [at, name] of [[6.5, 'mast'], [13.5, 'pole'], [15, 'pole'], [18.5, 'rope'], [20.5, 'shout'], [22.5, 'shout']])
    if (D.t >= at && !D.sounds.has(at)) { D.sounds.add(at); sound.cue(name); }
  if (D.cine) {
    const c = dramaCamera(D);
    cam.focus = c.focus; cam.yaw = c.yaw; cam.pitch = c.pitch; cam.dist = c.dist;
  }
  if (D.t >= DRAMA_T) endDrama();
}
function endDrama() {
  const D = q_drama; if (!D) return;
  if (D.cine) { cam.focus = null; }
  q_drama = null;
  $('#caption').classList.remove('on');
  watchLabel(false);
}
function watchLabel(playing) {
  $('#watch').innerHTML = playing ? 'Stop' : '<span class="long">Watch the near miss</span><span class="short">Near miss</span>';
}

// ------------------------------------------------------------------------------------------- points of interest
// Seals on things worth a closer look (the scene's pois); each opens a short note, with a way back to the scroll or
// into the near miss. A seal sits over a tree or standee, a group of people, a model, or a spot on the ground (u, v
// as painted), h above it; on the Rainbow Bridge, also over the bridge, its stalls, or the big boat's masthead.
const NUM = '一二三四五六七八九';
let POIS = [];
const mean = pts => pts.reduce((m, q) => m.map((v, i) => v + q[i] / pts.length), pts[0].map(() => 0));
function poiAt(P, F) {             // where a seal sits in the world this frame
  const A = P.at || {}, h = A.h ?? 0, sh = world.bridge?.sh, Bo = world.boat;
  if (A.anchor === 'bridge' && sh) return sh.at(sh.L * .5, sh.W / 2, sh.deck(sh.L * .5) + 150);
  if (A.anchor === 'stalls' && sh) return sh.at(sh.L * .28, sh.W * .6, sh.deck(sh.L * .28) + 110);
  if (A.anchor === 'boat' && Bo?.top) {
    const b = F.boats[0], top = b.top || Bo.top;
    return xf(b.mastModel || b.model, [top[0],top[1]+32,top[2]]);
  }
  if (A.tree) { const T = (S.trees || []).find(x => x.id === A.tree); return T ? [T.p[0], T.p[1] + h, T.p[2]] : null; }
  if (A.group) { const team = (S.people || []).filter(p => p.group === A.group && p.p); if (!team.length) return null; const m = mean(team.map(p => p.p)); return [m[0], m[1] + h, m[2]]; }
  if (A.model) { const M = (S.models || []).find(m => m.id === A.model); if (!M?.foot) return null; const c = M.foot.kind === 'disc' ? M.foot.c : mean(M.foot.pts); return [c[0], M.foot.y + h, c[1]]; }
  if (A.boat) { const b = F.boats.find(x => x.Bo.spec?.id === A.boat); return b ? xf(b.model, [b.Bo.mid[0], b.Bo.mid[1] + h, b.Bo.mid[2]]) : null; }
  if (A.ground) { const [x, z] = groundAt(...A.ground); return [x, S.bank + h, z]; }
  return null;
}
function setupPois() {
  const box = $('#pois');
  box.replaceChildren();
  POIS = (S.pois || []).filter(P => !P.action || S.drama);
  POIS.forEach((P, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'poi'; b.dataset.id = P.id; b.setAttribute('aria-label', `${P.title}: open the note`);
    b.innerHTML = `<span class="seal" lang="zh-Hans" aria-hidden="true">${NUM[i]}</span><span class="lbl">${P.title}</span>`;
    b.addEventListener('click', () => openNote(P, i));
    box.append(b); P.el = b;
  });
}
function bindNotes() {
  $('#note-close').addEventListener('click', closeNote);
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#note').hidden) closeNote(); });
}
function openNote(P, i) {
  const n = $('#note');
  $('#note-num').textContent = NUM[i]; $('#note-zh').textContent = P.zh; $('#note-title').textContent = P.title; $('#note-body').textContent = P.body;
  const act = $('#note-act'); act.innerHTML = '';
  if(compare && !['opening','stop'].includes(P.id)) {
    const button=document.createElement('button');
    button.textContent='Compare with scroll'; button.className='link';
    button.onclick=()=>{
      const key=P.at.model||P.at.tree||P.at.boat||P.at.anchor||P.at.group;
      const detail={stalls:'deck-5',trackers:'trackers-43',passage:'gate-platform',gateway:'sun-tavern',sign:'sun-tavern',remedy:'zhao-shop'};
      closeNote();compare.open(detail[P.id] || key);
    };
    act.append(button);
  }
  if (P.link) { const a = document.createElement('a'); a.href = P.link[0]; a.textContent = P.link[1] + ' →'; a.className = 'link'; act.append(a); }
  if (P.action) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'link'; b.textContent = P.action[1];
    b.addEventListener('click', () => { closeNote(); $('#watch').click(); }); act.append(b);
  }
  n.hidden = false; n.dataset.for = P.id; $('#note-close').focus();
}
function closeNote() {
  const n = $('#note'), id = n.dataset.for; n.hidden = true;
  POIS.find(P => P.id === id)?.el?.focus();
}
function placePois(F, view) {       // project each seal to the screen; hide it while flat, behind the camera or in the mist
  const show = cam.p > .85 && !inspection && !(q_drama?.cine);
  const W = innerWidth, H = innerHeight, far = 3800 + cam.dist * 1.2;
  for (const P of POIS) {
    const p = show ? poiAt(P, F) : null;
    let vis = false;
    if (p) {
      const m = view.vp, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15];
      const d = Math.hypot(p[0] - view.eye[0], p[1] - view.eye[1], p[2] - view.eye[2]);
      if (w > 0) {
        const sx = (x / w * .5 + .5) * W, sy = (.5 - y / w * .5) * H;
        vis = sx > 8 && sx < W - 8 && sy > 70 && sy < H - 120 && d < far * .8;
        if (vis) { P.el.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`; P.el.style.opacity = String(clamp(1.6 - d / (far * .5), .35, 1)); }
      }
    }
    if (P.el.hidden === vis) P.el.hidden = !vis;
  }
}

// ----------------------------------------------------------------------------------------------------- the map
// A small plan of the ground he can walk: the river, the bridges, the buildings, him, and which way the camera looks
let map = null;
function setupMap() {
  const afloat=!!(riding() && vehicle.half);
  const c = $('#map'), mid = S.city||afloat?porterAt():[CENTRE[0], 0, CENTRE[1]];
  const span = S.city?1750:REACH * 1.02, dpr = Math.min(devicePixelRatio || 1, 2);
  const w = c.clientWidth || 132, h = c.clientHeight || 88;
  c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
  const k = Math.min(w, h * 1.5) / (2 * span) * dpr;
  const P = (x, z) => [c.width / 2 + (x - mid[0]) * k, c.height / 2 - (z - mid[2]) * k];
  // the plan itself, drawn once: land, river, buildings, the bridge
  const base = document.createElement('canvas'); base.width = c.width; base.height = c.height;
  const g = base.getContext('2d');
  g.fillStyle = 'rgba(214, 196, 158, .9)'; g.fillRect(0, 0, c.width, c.height);
  const poly = (pts, fill, stroke) => { g.beginPath(); pts.forEach(([x, z], i) => { const [px, py] = P(x, z); i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.closePath(); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.stroke(); } };
  if (S.river) { poly(S.river, 'rgba(120, 130, 120, .85)'); g.lineWidth = dpr * .8; poly(S.river, null, 'rgba(60, 48, 36, .6)'); }
  if(S.city) poly(S.city.terrain.edges[2], 'rgba(120, 130, 120, .85)');
  for (const b of blockers) poly(b, 'rgba(70, 52, 38, .75)');
  if (world.stair) poly(world.stair.pts, 'rgba(150, 62, 40, .95)');
  for (const d of decks) poly(d.poly, 'rgba(150, 62, 40, .95)');
  if (world.bridge) {
    const sh = world.bridge.sh, fp = [sh.at(0, 0, 0), sh.at(sh.L, 0, 0), sh.at(sh.L, sh.W, 0), sh.at(0, sh.W, 0)].map(p => [p[0], p[2]]);
    poly(fp, 'rgba(150, 62, 40, .95)');
  }
  // the edge of where he can go
  g.save(); g.globalCompositeOperation = 'destination-in';
  const r = span * k; const grd = g.createRadialGradient(c.width / 2, c.height / 2, r * .82, c.width / 2, c.height / 2, r * 1.02);
  grd.addColorStop(0, 'rgba(0,0,0,1)'); grd.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = grd; g.fillRect(0, 0, c.width, c.height); g.restore();
  map = { c, ctx: c.getContext('2d'), base, P, dpr,mid,afloat };
}
function drawMap(view) {
  if (!map) return;
  if((S.city && Math.hypot(P0.x-map.mid[0],P0.z-map.mid[2])>530) || map.afloat!==!!(riding() && vehicle.half) ||
     (map.afloat && Math.hypot(P0.x-map.mid[0],P0.z-map.mid[2])>REACH*.44)) setupMap();
  const { c, ctx, base, P, dpr } = map;
  if(S.city) {
    const u=P0.x+.7*P0.z;
    $('#scroll-position').style.left=clamp(u/38414*100,0,100)+'%';
  }
  ctx.clearRect(0, 0, c.width, c.height); ctx.drawImage(base, 0, 0);
  const [px, py] = P(P0.x, P0.z);
  if(!riding()) for(const v of fleet.values()) {
    if(v.alpha<.4) continue;
    const [tx,ty]=P(v.x,v.z);
    ctx.fillStyle=v.owner?'#ad731f':'#315957';ctx.strokeStyle='#fff1cd';ctx.lineWidth=1.25*dpr;
    ctx.beginPath();ctx.arc(tx,ty,3.4*dpr,0,Math.PI*2);ctx.fill();ctx.stroke();
  }
  if(riding() && !vehicle.free && !vehicle.complete) {
    const [tx,ty]=P(...vehicle.spec.goal);
    ctx.strokeStyle='#ffedb9';ctx.lineWidth=1.6*dpr;
    ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(tx,ty);ctx.stroke();
    ctx.fillStyle='#a8381d';ctx.beginPath();ctx.arc(tx,ty,4*dpr,0,Math.PI*2);ctx.fill();ctx.stroke();
  } else if(trip && !riding()) {
    ctx.strokeStyle='#fff2ba';ctx.lineWidth=1.6*dpr;
    ctx.beginPath();ctx.moveTo(px,py);
    for(const pt of trip.path) ctx.lineTo(...P(...pt));
    ctx.stroke();
    for(const pt of trip.ends) if(pt) {
      const [x,y]=P(...pt);
      ctx.fillStyle='#733723';ctx.fillRect(x-3*dpr,y-3*dpr,6*dpr,6*dpr);
      ctx.strokeRect(x-3*dpr,y-3*dpr,6*dpr,6*dpr);
    }
  }
  // the camera's view, a faint wedge from him
  const f = [-Math.sin(view.yaw), Math.cos(view.yaw)], a = Math.atan2(-f[1], f[0]), half = .45;
  ctx.beginPath(); ctx.moveTo(px, py); ctx.arc(px, py, 26 * dpr, a - half, a + half); ctx.closePath();
  ctx.fillStyle = 'rgba(247, 236, 216, .35)'; ctx.fill();
  if (P0.target) { const [tx, ty] = P(...P0.target); ctx.strokeStyle = 'rgba(194, 67, 44, .9)'; ctx.lineWidth = dpr; ctx.beginPath(); ctx.arc(tx, ty, 3 * dpr, 0, 7); ctx.stroke(); }
  ctx.beginPath(); ctx.arc(px, py, 3.4 * dpr, 0, 7); ctx.fillStyle = '#c2432c'; ctx.fill();
  ctx.lineWidth = 1.2 * dpr; ctx.strokeStyle = '#f7ecd8'; ctx.stroke();
}

// ---------------------------------------------------------------------------------------------------------- frame
let canvas, last = 0, t0 = 0, refl = null, lastView = null, tapMark = null;
function resize() {
  const dpr = MORNING ? quality.pixels(innerWidth,innerHeight,devicePixelRatio||1) : Math.min(devicePixelRatio||1,2);
  canvas.width = Math.max(1,Math.round(innerWidth*dpr)); canvas.height = Math.max(1,Math.round(innerHeight*dpr));
  const scale=MORNING && quality.light ? .30 : .50;
  refl = G.target(Math.max(2,Math.round(canvas.width*scale)),Math.max(2,Math.round(canvas.height*scale)),refl);
  G.gl.uniform1f(G.U.uLineW, 1.15 * dpr);
}
function frame(now) {
  // A queued animation frame can predate the district's load completion.
  const elapsedMs=Math.max(0,now-last);
  const dt = Math.min(.05, elapsedMs/1000 || 0); last = now;
  if($('#atlas').open || $('#diancha').open || $('#characters').open) {
    // Hold the street clock while a full-screen view or character choice is open.
    t0+=elapsedMs;
    requestAnimationFrame(frame);
    return;
  }
  if (!window.__world.manual && !changing && !$('#rides').open && !$('#comparison').open && !$('#journal').open) {
    if(MORNING && cam.p>.95 && !document.hidden && quality.sample(elapsedMs)) resize();
    const elapsed=window.__world.time ?? (now-t0)/1000;
    render(dt,REDUCED?9:elapsed,true,elapsed);
  }
  requestAnimationFrame(frame);
}
function render(dt, t, draw=true, storyTime=t) {
  const aspect = canvas.width / canvas.height;
  if(changing) return;
  if(S.city && !portraitItem) {
    const u=P0.x+.7*P0.z;
    S.city.stream.near(u);
    const id=districtAt(P0.x);
    if(id!==SCENE && !chat?.open && !compare?.picking && !inspection) enterCity(id);
  }
  if(!portraitItem) lastClock=t;
  chat?.frame(dt,t);
  // Keep the caption clock running even when the ambient motion is frozen.
  stepDrama(storyTime);
  const onb = riding()?null:porterOnBridge();
  if (!portraitItem && !inspection && !chat?.open && !chat?.errand && !trip?.moving && S.drama && !played && cam.p > .9 && onb && onb.s > world.bridge.sh.L * .38 && onb.s < world.bridge.sh.L * .62) { played = true; startDrama(false); }
  if (!REDUCED) cam.p += (cam.pTarget - cam.p) * (1 - Math.exp(-dt * 1.2)) + Math.sign(cam.pTarget - cam.p) * dt * .04;
  else cam.p = cam.pTarget;
  cam.p = clamp(cam.p, 0, 1);
  // Raise the view when framing a whole street, easing back to the porter at close range.
  const height = 34 + ease(cam.p) * clamp(((cam.eff ?? cam.dist)-1000)/1000, 0, 1) * S.walker.height;
  // At portrait distances orbit the shoulders, then follow the gaze
  // forward as the camera pulls back to street scale.
  const h = playerHeight();
  const framing = cam.dist/h*Math.min(1,innerWidth/innerHeight*1.41);
  const close = world.street ? 1-smooth(2.48,3.8,framing) : 0;
  const portrait = 1-smooth(.86,2.04,cam.dist/h);
  const aim = lerp(30, h*(.02+.065*portrait), close);
  const pos = porterAt(), tgt = cam.focus || [pos[0]+P0.hx*aim,
    pos[1]+motion.height*(.20+.56*close+.2*portrait)+lerp(height,h*(.46+.39*portrait),close),pos[2]+P0.hz*aim];
  // A wide orbit frames the whole span. Ease the target down toward the
  // water when zoomed out and follow the porter as soon as we approach.
  if(onb && !cam.focus && !chat?.open && cam.dist>815 && (MORNING || params.has('river'))) {
    const sh=world.bridge.sh;
    const blend=smooth(815,1390,cam.dist)*smooth(0,240,Math.min(onb.s,sh.L-onb.s));
    const center=sh.at(sh.L*.53,sh.W*.08,182);
    for(let i=0;i<3;i++) tgt[i]=lerp(tgt[i],center[i],blend);
  }
  if(!riding() && MORNING && world.opening && !cam.focus && !chat?.open && cam.dist>900) {
    const {x,z,offset}=world.opening;
    const weight=smooth(900,world.opening.wide,cam.dist)*(1-smooth(70,520,Math.hypot(pos[0]-x,pos[2]-z)));
    for(let i=0;i<3;i++) tgt[i]+=offset[i]*weight;
  }
  // Keep the head inside a close frame over the crest of a running jump.
  if(riding()) {
    const focusHeight={horse:91,boat:64,cart:64}[vehicle.kind];
    const helm=vehicle.helm;
    const offset=helm ? .42*helm[0] : 0;
    tgt[0]=pos[0]+offset*P0.hx;
    tgt[1]=pos[1]+(helm?helm[2]+53:focusHeight);
    tgt[2]=pos[2]+offset*P0.hz;
  }
  const follow=cam.focus ? 4 : 4+close*(5+5*motion.run+6*motion.air);
  const k = cam.snap ? 1 : 1 - Math.exp(-dt * follow);
  cam.tx += (tgt[0] - cam.tx) * k; cam.ty += (tgt[1] - cam.ty) * k; cam.tz += (tgt[2] - cam.tz) * k; cam.snap = false;
  if (world.solids.length && !riding()) tunnel(dt);
  const view = portraitItem?.survey ? surveyView(portraitItem.frame,aspect) : viewAt(cam.p, aspect, [cam.tx, cam.ty, cam.tz], cam.p > .5 && !cam.focus ? clearance([cam.tx, cam.ty, cam.tz], dt) : cam.dist);
  // Sample animation once, before movement, even on simulation-only ticks.
  // Speech, rendering and collision must agree about each person's feet.
  if (crowd.length) stepCrowd(dt);
  const e = ease(cam.p);
  const people = peopleQuads(view, t, e);
  const standing = [...crowdQuads(view), ...people, ...treeQuads(view, t, portraitItem?.survey?0:e)];
  if(!portraitItem) for(const v of fleet.values()) {
    if(!v.active && (!v.free || v.detached) && !v.hull) {
      const {frame}=team(v,world.street.actor,t,REDUCED,poseAnimal);
      frame.ride=v;
      standing.push(frame);
    }
  }
  if(S.city && !portraitItem && P0.x<9000 && (riding() || trip?.moving || Math.abs(P0.z-laneZ)<78)) giveWay(standing,P0,ground);
  // The skiff tests people at the height of the landing, above the water.
  const bodyOrigin=riding() && vehicle.kind==='boat' ? {x:P0.x,y:S.bank,z:P0.z} : P0;
  bodies=world.street && cam.p>.6 ? nearbyBodies(standing,bodyOrigin,S.walker.height) : [];
  if(riding()) driveFrame(dt);
  else if (!portraitItem && !compare?.picking && !inspection && !chat?.open && !q_drama?.cine && !$('#journal').open) {
    const manual=input.keys.size>0 || Math.hypot(...input.stick)>.05;
    const guide=cam.p>.9 && cam.pTarget && trip?.steer(dt,manual,bodies);
    stepPorter(dt,guide || (cam.p>.6 ? walkIntent(view) : [0,0]));
  }
  if(!riding()) {
    const near=nearbyRide();
    $('#mount').hidden=!near;
    if(near) {
      const label=rideAction(near);
      if($('#mount span').textContent!==label) $('#mount span').textContent=label;
    }
  }
  lastView = view;
  sound.frame(view);
  if (!draw) return;

  const { gl, U } = G;
  gl.uniform1f(U.uLift, e);
  const day = DAYLIGHT ? smooth(.22,1,e) : 0;
  gl.uniform1f(U.uDay, day);
  const mistC = S.silk.tone.map((v,i) => lerp(Math.min(1, v / 255 * 1.16), [.91, .83, .69][i], e * .8));
  gl.uniform1f(U.uTime, t); gl.uniform1f(U.uWind, REDUCED ? 0 : t*.86);
  gl.uniform3fv(U.uEye, view.eye); gl.uniform3fv(U.uMist, mistC);
  const fogEnd = 3600 + cam.dist * .95;
  // The distant moorings lie beyond the original walking camera's fog.
  if(S.city) gl.uniform4fv(U.uStrips,S.city.stream.slots);
  gl.uniform2fv(U.uCenter,S.city?[view.tgt[0],view.tgt[2]]:riding() && vehicle.half?[vehicle.x,vehicle.z]:world.fogCenter);
  gl.uniform4f(U.uFog, lerp(1e6, 1300 + cam.dist * .6, e), lerp(2e6, fogEnd, e), lerp(1e6, 2300, e), lerp(2e6, 4200, e));
  gl.uniform2f(U.uViewport, canvas.width / 2, canvas.height / 2);

  // what moves this frame: the walkers, the boats, the people, sorted far to near
  const pq = porterQuads(view, t);
  if(riding()) {
    const active=team(vehicle,world.street.actor,t,REDUCED,poseAnimal);
    if(active.frame) standing.push(active.frame);
    pq.actor=active.rider;
  }
  const boats = [];
  if (world.boat && (nearBridge(view) || q_drama)) {
    const rock = boatModel(t);
    if (q_drama && !REDUCED) { const d = dramaBoat(t), m = rock ? mul(d.model, rock) : d.model; boats.push({ Bo: world.boat, model: m, mastModel: d.mast && mul(m, d.mast), main: true }); }
    else boats.push({ Bo: world.boat, model: rock, main: true });
  }
  const hl = haulNow(t, e), ropes = [];
  for (const Bo of world.boats) {
    let model = boatModel(t, Bo, Bo.spec.rock || S.boat?.rock || ROCK, Bo.phase);
    if (walking.haul?.boat === Bo) {               // surging upstream against the towline
      const g = walking.haul.surge * hl.pull, m = translate([-Bo.axis[0] * g, 0, -Bo.axis[1] * g]);
      model = model ? mul(m, model) : m;
    }
    const v=fleet.get(Bo.spec.id);
    const moved=v?.detached && !portraitItem;
    if(moved) {
      const shift=hullTransform(v);
      model=model?mul(shift,model):shift;
    }
    boats.push({ Bo, model, moved });
  }
  if (walking.haul && e > .02) {                   // the towline: from high over the boat's bow to each tracker in turn
    const H = walking.haul, Bo = H.boat, b = boats.find(x => x.Bo === Bo);
    const bow = xf(b.model, Bo.P(0, Bo.beam(0) / 2, Bo.st[0].h + 150));
    const team = people.filter(q => H.team.has(q.i)).map(q => [q.pos[0], q.pos[1] + q.h * .62, q.pos[2]]);
    team.sort((p1, p2) => dist2(p1, bow) - dist2(p2, bow));
    let prev = bow; for (const q of team) { ropes.push([prev, q, [.26, .21, .16, 1], .8]); prev = q; }
  }
  if (q_drama && !REDUCED) dramaRopes(q_drama, boats[0].model, ropes);
  const main = boats.find(b=>b.main);
  if (main?.Bo.frame) {
    const D = !REDUCED && q_drama, sh = world.bridge.sh;
    const lower = D ? smooth(5,16,D.t) : 1;
    main.frame = main.model ? mul(main.model,main.Bo.frame) : main.Bo.frame;
    main.top = main.Bo.masthead(lower);
    const inverse = invert4(main.frame);
    const targets = [-70,40].map(offset=>{
      const s = (D ? D.sNear : sh.L/2)+offset;
      return xf(inverse,sh.at(s,D ? D.off : 0,sh.soffit(s)));
    });
    const press = [0,1].map(i=>D ? smooth(12+i,15+i,D.t)*(1-smooth(25,28,D.t)) : 0);
    main.rig = main.Bo.update(REDUCED ? 0 : t,lower,targets,press);
  }
  const sprites = world.street ? (portraitItem?.survey?standing:[...standing,pq.actor]) : standing.map(q => ({ ...q, d: dist2(q.pos, view.eye) - (q.after ? .5 : 0) }));
  if (!world.street) sprites.push({ porter: true, d: dist2(porterAt(), view.eye) });
  if (!world.street) sprites.sort((a, b) => b.d - a.d);
  // Fade only a bystander between the portrait camera and the porter.
  if (close && !cam.focus && cam.p>.9) {
    const dx=view.eye[0]-pos[0], dz=view.eye[2]-pos[2], reach=Math.hypot(dx,dz)||1;
    for (const a of standing) {
      if (a.sw>52*a.scale) continue;
      const x=a.pos[0]-pos[0], z=a.pos[2]-pos[2];
      const along=(x*dx+z*dz)/reach;
      if (along<=0 || along>reach+16*a.scale) continue;
      const side=Math.abs(x*dz-z*dx)/reach;
      const y=view.tgt[1]+(view.eye[1]-view.tgt[1])*along/reach;
      if (y<a.pos[1]-h*.2 || y>a.pos[1]+112*a.scale) continue;
      a.alpha*=1-close*(1-smooth(.24*h,.48*h,side));
    }
  }
  chat?.update(standing,view,!riding() && cam.p>.9 && cam.pTarget===1 && !inspection && !q_drama &&
    $('#note').hidden && $('#about').hidden,dt);
  // Dialogue and close cameras can fade a bystander. Keep both halves
  // of a moving team visible or hidden together.
  for(const a of standing) if(a.cart) a.alpha=a.cart.alpha=Math.min(a.alpha,a.cart.alpha);
  if(!portraitItem && !riding()) subjects=standing;
  const F = { pq, boats, sprites, ropes, time:t };
  if (world.street && cam.p > .02) {
    pq.actor.look=chat?.look;
    const bow=q_drama && main?.frame && xf(main.frame,[0,85,0]);
    const alarm=bow ? smooth(1,12,q_drama.t)*(1-smooth(21,29,q_drama.t)) : 0;
    for (const [index,a] of sprites.entries()) {
      if (!a.pedestrian || (REDUCED && a!==pq.actor)) continue;
      const clock=t+(a===pq.actor ? 0 : index*1.73);
      react(a,P0,bow,alarm,t,index*1.73,motion.nod);
      if(a.speaking) a.brow=.52+.32*Math.sin(clock*4.3);
      a.bones=stridePose(clamp(a.pose[0],-1,1),clamp(a.passing||0,-1,1),
        a.carrying,a.pose.slice(2),clock,a.look,a.attention,a.gesture,a===pq.actor && !riding() ? motion : a.push);
      if(a.clothId && !REDUCED) a.cloth=clothMotion(a.clothId,dt,a.pose[0],a.passing||0,a.angle,a===pq.actor?motion.run:0);
      const cycle=clock%4.31;
      a.blink=smooth(1.64,1.73,cycle)*(1-smooth(1.75,1.88,cycle));
    }
    const crew = main?.rig && {shadow:main.Bo.shadow,matrix:main.frame,pose:[0,0,0,0],alpha:1};
    G.movingSun(crew ? [...sprites,crew] : sprites,view.tgt);
  }

  // the reflection: everything standing, mirrored in the water's plane, drawn at half size for the water to sample
  const reflK = +(params.get('refl') ?? (REDUCED ? .35 : .5));
  const riverView=!S.city || view.tgt[0]>8950;
  if (riverView && e > .02 && world.water && reflK>0) {
    gl.bindFramebuffer(gl.FRAMEBUFFER, refl.fb); gl.viewport(0, 0, refl.w, refl.h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, tex.silk);      // never sample the picture being drawn
    gl.uniformMatrix4fv(U.uVP, false, new Float32Array(mul(view.vp, MIRROR)));
    if (world.walls) G.draw(world.walls, { mode: 2 });
    if(MORNING) gl.uniform1i(U.uReflection,1);
    drawStanding(F, view, true);
    if(MORNING) gl.uniform1i(U.uReflection,0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
  }

  gl.viewport(0, 0, canvas.width, canvas.height);
  gl.clearColor(...mistC, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  gl.uniformMatrix4fv(U.uVP, false, new Float32Array(view.vp));
  gl.activeTexture(gl.TEXTURE7); gl.bindTexture(gl.TEXTURE_2D, refl.t);
  // Fill bank depth before shading the river, which spans the full
  // painting. Water can then reject fragments hidden by the ground.
  for (const m of world.banks) G.draw(m, { mode: 1, tex:world.land?.field });
  // the ground
  if (riverView && world.water) {
    if(riding() && vehicle.kind==='boat' && !REDUCED)
      gl.uniform4f(U.uSkiff,P0.x,P0.z,P0.vx/200,P0.vz/200);
    else gl.uniform4f(U.uSkiff,0,0,0,0);
    if (main?.frame) {
      const m = main.frame;
      gl.uniform4f(U.uHull,m[12],m[14],m[0],m[2]);
      gl.uniform1f(U.uSurge,q_drama && !REDUCED ? 1-smooth(4,16,q_drama.t) : 0);
    } else gl.uniform4f(U.uHull,0,0,0,0);
    gl.uniform1f(U.uReflK, e > .02 ? reflK * e : 0);
    G.draw(world.water, { mode: 0 });
    if(day>.01 && world.land?.shore) {
      gl.depthMask(false);
      G.draw(world.land.shore,{mode:25,alpha:day});
      G.batch(world.land.leaves(REDUCED?0:t),{mode:26,alpha:day});
      gl.depthMask(true);
    }
    gl.uniform1f(U.uReflK, 0);
  }
  if (world.walls) G.draw(world.walls, { mode: 2 });
  if (world.horizon && day>.01 && !beyondQuay()) G.draw(world.horizon,{mode:20,shade:S.bank});
  // soft shadows on it: under the bridge, the boats, the buildings and stalls, and everyone's feet
  gl.depthMask(false);
  if (world.bridge) G.batch([world.bridge.shade], { mode: 12, alpha: e * .6 });
  G.batch(world.boxShades, { mode: 12, alpha: e });
  const round = [...world.discShades, ...boats.map(b => ({ corners: b.Bo.shade.corners.map(p => xf(b.model, p)).map(p => [p[0], .5, p[2]]) })),
    ...standing.filter(q => q.sw).map(q => footShade(q.pos, q.sw*(q.alpha ?? 1), view, q.angle))];
  for(const a of standing) if(a.step && a.alpha>.05) {
    for(const foot of contacts(a)) round.push(footShade(foot.pos,foot.width*a.alpha,view,a.angle));
  }
  G.batch(round, { mode: 5, alpha: e });
  if (!riding() && !portraitItem?.survey) G.quad(pq.shadow, { mode: 5, alpha: e*(1-.67*motion.air) });
  gl.depthMask(true);
  // the bridge, the buildings, the boats and the people
  drawStanding(F, view);
  // Far depth keeps the cloud shader off pixels covered by the town.
  if (day>0) drawSky(G,view,aspect);
  // ink along the edges of what was rebuilt, so its invented sides read as brushwork; none while it is still flat
  if (e > .02) {
    gl.depthMask(false);
    const k = .7 * e;
    if (world.bridge && !world.bridge.blender) G.draw(world.bridge.lines, { mode: 13, line: true, color: INK, alpha: k });
    if (world.modelLines) G.draw(world.modelLines, { mode: 13, line: true, color: INK, alpha: k * .85 });
    const visibleBoat=MORNING && boats.length && inView(view.vp,false);
    for (const b of boats) if (b.Bo.lines && (!visibleBoat || b.main || b.moved || visibleBoat(b.Bo.bounds))) G.draw(b.Bo.lines, { mode: 13, line: true, model: b.model, color: INK, alpha: k });
    gl.depthMask(true);
  }
  if (!riding() && !portraitItem && !inspection && !chat?.open && close < 1) G.quad(pq.marker, { mode: 6, alpha: e*(1-close) });
  if (tapMark) {                    // the spot a tap sent him to, a ring that shrinks as it fades; grey if he cannot go there
    const age = (performance.now() - tapMark.t) / 1000, k = clamp(1 - age / (tapMark.ok ? 1.4 : .7), 0, 1);
    if (k <= 0 || (tapMark.ok && !P0.target && age > .4)) tapMark = null;
    else {
      const [x, z] = tapMark.at, y = (ground(x, z) ?? S.bank) + 1.2, r = 16 + 10 * (1 - k);
      gl.depthMask(false);
      G.quad([[x - r, y, z - r], [x + r, y, z - r], [x - r, y, z + r], [x + r, y, z + r]], { mode: 14, alpha: k, color: tapMark.ok ? [.76, .26, .17, 1] : [.55, .5, .42, 1] });
      gl.depthMask(true);
    }
  }
  placePois(F, view);
  trip?.project(view,!riding() && cam.p>.9 && !inspection && !q_drama && !chat?.open && !trip.moving);
  // the painting itself, over everything while the scene opens
  const flatA = 1 - clamp((cam.p - .02) / .28, 0, 1);
  if (flatA > 0) { gl.disable(gl.DEPTH_TEST); G.draw(world.sheet, { mode: 8, alpha: flatA }); gl.enable(gl.DEPTH_TEST); }

  window.__world.state = { rideId:riding()?vehicle.id:null, vehicle: riding()?vehicle.kind:null,complete:!!vehicle?.complete,
    heading:vehicle?riderHeading(vehicle):undefined, blocked:vehicle?.blocked, action:riding()?vehicle.kind:motion.action || (motion.run>.1?'run':motion.gait>.05?'walk':'idle'), jump:motion.height, x: P0.x, z: P0.z, y: P0.y, s: onb?.s ?? null, off: onb?.off ?? null, vel: Math.hypot(P0.vx, P0.vz), p: cam.p, yaw: cam.yaw, pitch: cam.pitch, dist: cam.dist };
  drawMap(view);
  document.body.classList.toggle('flat', cam.pTarget === 0);
}

// ---------------------------------------------------------------------------------------------------------- input
let inspection = null;
function inspectBoat(on) {
  if (!world.boat?.frame || on === !!inspection) return;
  if (on) {
    if (q_drama) endDrama();
    if (!$('#note').hidden) closeNote();
    stopWalking();
    inspection = { yaw:cam.yaw, pitch:cam.pitch, dist:cam.dist };
    const [x,,z] = world.boat.mid;
    cam.focus = [x,183,z];
    cam.dist = Math.max(1130, 840 / (innerWidth/innerHeight));
    cam.pitch = rad(19); cam.yaw = rad(7);
    cam.held = false; cam.pTarget = 1;
    P0.target = null;
    flatLabel();
  } else {
    Object.assign(cam,inspection);
    cam.focus = null; cam.eff = undefined;
    inspection = null;
  }
  cam.snap = true;
  $('#controls').classList.toggle('inspecting',on);
  $('#boat-hint').hidden = !on;
  $('#boat-view').textContent = on ? 'Back to walk' : 'Boat view';
  $('#boat-view').setAttribute('aria-pressed',String(on));
}

function minZoom() { return riding()?320:inspection ? 480 : world.street ? S.walker.height*.48 : 240; }

// One live entry per scene object. Keep the three guided trips separate
// from open exploration so borrowing a cart never scores a delivery.
let fleet=new Map(),vehicle=null,waterRoute=null,rideNotice;
const riding=()=>!!vehicle?.active;
const beyondQuay=()=>!S.city && riding() && vehicle.half && Math.hypot(vehicle.x-CENTRE[0],vehicle.z-CENTRE[1])>2100;
function hullTransform(v) {
  const {mid:[x,,z],axis}=v.hull;
  const rotate=rotAxis([0,1,0],Math.atan2(axis[1],axis[0])-v.angle);
  return mul(translate([v.x,0,v.z]),mul(rotate,translate([-x,0,-z])));
}
function station() {
  fleet=districtFleet(SCENE,S,world);
  vehicle=[...fleet.values()].find(v=>!v.free && v.spec.scene===SCENE)??null;
  if(S.city) fleet.get('route-cart').z=75;
  waterRoute=null;
}
const rideAction=v=>v.owner?'Ask '+voice(v.spec.scene,v.owner)[0]:v.spec.enter;
function nearbyRide() {
  if(!fleet.size || riding() || changing || inspection || chat?.open ||
     compare?.picking || trip?.moving || q_drama || portraitItem || cam.p<.91 || !cam.pTarget) return null;
  let next=null,best=Infinity;
  for(const v of fleet.values()) {
    if(v.alpha<.4 || (v.kind==='boat' && porterOnBridge())) continue;
    const d=distanceTo(v,P0.x,P0.z);
    if(d>=(v.kind==='boat'?235:v.kind==='cart'?255:175) || d>=best) continue;
    next=v;best=d;
  }
  return next;
}
function requestRide(v) {
  if(!v || changing || chat?.open) return;
  if(v.owner) {
    if(S.city && SCENE!==v.spec.scene) enterCity(v.spec.scene);
    chat.request(v);
  }
  else mountVehicle(v);
}
function waterFor(v) {
  if(!v.free) return channel(world,(x,z)=>inPoly(x,z,S.river),onBridge,fleet);
  // Keep the hull clear of the sloping stonework and reeds extending
  // out from the painted bank, including the camera side of the stern.
  const valid=(x,z)=>inPoly(x,z,S.river) &&
    inPoly(x+96,z,S.river) && inPoly(x-96,z,S.river) &&
    inPoly(x,z+96,S.river) && inPoly(x,z-96,S.river) &&
    (S.city ? z>-2600 && z<3100 : SCENE!=='grain'||(z>-2100 && x>25600 && x<30000)) &&
    !decks.some(d=>inPoly(x,z,d.poly));
  return freeWater(v,fleet,world,valid,onBridge);
}
function showFleet(district=SCENE) {
  $('#fleet-scene').value=district;
  const list=$('#fleet-list');
  list.replaceChildren();
  const sorted=[...fleet.values()].filter(v=>!S.city || v.spec.scene===district || v.active).sort((a,b)=>distanceTo(a,P0.x,P0.z)-distanceTo(b,P0.x,P0.z));
  for(const v of sorted) {
    const button=document.createElement('button');
    button.dataset.vehicle=v.id;
    button.classList.toggle('owned',!!v.owner);
    const seal=document.createElement('span');
    seal.className='seal';seal.lang='zh';seal.textContent={boat:'舟',horse:'騎',cart:'車'}[v.kind];
    const label=document.createElement('span'),hint=document.createElement('small');
    label.textContent=v.name;
    hint.textContent=v.active?'Continue':rideAction(v)+' · '+Math.round(distanceTo(v,P0.x,P0.z)/55)+' m';
    label.append(hint);button.append(seal,label);
    button.onclick=()=>{
      $('#rides').close();
      if(v.active) return;
      if(riding()) leaveVehicle(true);
      if(v.free) requestRide(v);else chooseRide(v.kind);
    };
    list.append(button);
  }
  list.scrollTop=0;
}
function updateRideUI() {
  const v=vehicle,active=riding();
  document.body.classList.toggle('driving',active);
  const near=nearbyRide();
  $('#mount').hidden=!near;
  if(near) $('#mount span').textContent=rideAction(near);
  for(const id of ['drive-actions','steer-help','ride-status']) $('#'+id).hidden=!active;
  if(!active) return;
  $('#bearing').hidden=!!v.free;
  $('#ride-status .seal').textContent={horse:'騎',boat:'舟',cart:'車'}[v.kind];
  $('#horse-run').hidden=v.kind!=='horse';
  $('#horse-run').setAttribute('aria-pressed',String(v.run && !input.run));
  $('#steer-help').textContent=v.kind==='horse'
    ? 'W / S move · A / D steer · R run · Shift gallop · F dismount'
    : 'W / S forward & back · A / D steer · Shift faster · F leave';
  $('#boost').textContent=v.spec.boost;
  $('#boost').setAttribute('aria-pressed',String(v.fast||input.run));
}
function controlsForRide(v) {
  const held=k=>Number(input.keys.has(k));
  const forward=clamp(input.stick[1]+held('up')-held('down'),-1,1);
  const steer=clamp(-input.stick[0]+held('left')-held('right'),-1,1);
  return {steer,forward,run:v.run,fast:input.run||v.fast};
}

function standBeside(v) {
  const boat=v.kind==='boat';
  // A landing must have actual ground, be free of people and be on the
  // bank, never up on the deck directly overhead.
  for(const radius of v.half?[v.beam+48,v.beam+105,v.beam+170,v.half+60,v.half+140]:boat?[95,135,175,210]:[78,102,131,166]) {
    for(const j of [4,-4,3,-3,5,-5,6,-6,2,-2,7,-7,1,-1,0,8]){
      const a=riderHeading(v)+j*Math.PI/8;
      const x=v.x+radius*Math.cos(a),z=v.z+radius*Math.sin(a);
      const y=ground(x,z);
      if(y===null || y!==S.bank || bodies.some(b=>Math.hypot(b.x-x,b.z-z)<b.radius+4)) continue;
      if(boat) {
        if(v.half && distanceTo(v,x,z)>210) continue;
        if(!world.bridge) return [x,z];
        const deck=onBridge(x,z);
        if(deck.s>=0 && deck.s<=world.bridge.sh.L && deck.off>=0 && deck.off<=world.bridge.sh.W) continue;
      } else if(Math.abs(Math.sin(a-v.angle)*radius)<61 || ground((v.x+x)/2,(v.z+z)/2)===null) continue;
      return [x,z];
    }
  }
  return null;
}

function mountVehicle(v) {
  if(!v || riding() || changing) return;
  const boat=v.kind==='boat';
  const route=boat?waterFor(v):null;
  if(v.free) {
    const original=a=>a && a.source===(v.source||v.id) && (!a.district||a.district===v.spec.scene);
    const others=subjects.filter(a=>!original(a) && !original(a.cart) && a.ride!==v);
    const people=boat?[]:nearbyBodies(others,{x:v.x,z:v.z,y:S.bank},S.walker.height,1350);
    // At the gate and the well the groom or wheelwright leads the vehicle out of
    // the crowded staging area onto the road, facing the city.
    const handoff=S.city && (v.spec.scene==='gate' || v.id==='end/rider') && !v.detached;
    const start=handoff?{x:v.x,z:laneZ,angle:Math.PI,y:S.bank}:launch(v,route||ground,people);
    if(!start) {
      const notice=$('#ride-error');
      notice.textContent='No clear space to set off. Try again in a moment.';
      notice.hidden=false;
      clearTimeout(rideNotice);rideNotice=setTimeout(()=>notice.hidden=true,3200);
      return;
    }
    v.returnTo=[P0.x,P0.z];
    v.home??={x:v.x,y:v.y,z:v.z,angle:v.angle};
    Object.assign(v,start,{detached:true,alpha:1});
    if(v.market) v.market.underway=true;
  }
  vehicle=v;waterRoute=route;
  $('#ride-error').hidden=true;
  stopWalking();trip.cancel();inspectBoat(false);endDrama();
  $('#about').hidden=true;$('#about-btn').setAttribute('aria-expanded','false');
  if(!$('#note').hidden) closeNote();
  v.active=true; v.run=v.fast=false; v.elapsed=0;v.speed=v.turn=0;v.target=null;
  v.board=porterAt();v.orbit=v.kind==='boat'?1.35:0;v.lastStep=0;
  cam.focus=null;cam.p=cam.pTarget=1;cam.held=false;cam.snap=true;cam.eff=undefined;
  cam.yaw=riderHeading(v)-Math.PI/2+rad(v.kind==='boat'?45:v.kind==='cart'?-14:25);
  if(v.free && (v.half || Math.hypot(P0.x-v.x,P0.z-v.z)>260)) v.elapsed=.64;
  cam.pitch=rad(v.half?41:v.kind==='boat'?13:19);
  cam.dist=v.spec.camera*Math.max(1,(v.half ? .74 : .93)*innerHeight/innerWidth);
  setRidePosition(v);
  flatLabel();updateRideUI();
}
function setRidePosition(v) {
  const hx=Math.cos(riderHeading(v)),hz=Math.sin(riderHeading(v));
  Object.assign(P0,{x:v.x,y:v.y,z:v.z,hx,hz,vx:v.speed*hx,vz:v.speed*hz});
}
function leaveVehicle(immediate=false) {
  if(!riding()) return;
  const v=vehicle;
  if(v.exiting && !immediate) return;
  let stop=v.exiting || standBeside(v);
  if(stop && !immediate && !REDUCED) {
    v.exiting=stop;
    v.board=[stop[0],S.bank,stop[1]];
    v.elapsed=.64;
    v.speed=v.turn=0;v.target=null;
    return;
  }
  const release=v.free && (v.owner || !stop);
  if(!stop) {
    if(v.free) stop=v.returnTo;
    else {
      Object.assign(v,parked(v.kind));
      stop=v.spec.from;
    }
  }
  v.active=false; v.speed=0; v.turn=0; v.target=null;v.exiting=null;
  if(release) {
    Object.assign(v,v.home,{detached:false,home:null});
    if(v.market) v.market.underway=false;
  }
  stopWalking();
  if(!placePorter(...stop)) placePorter(...trip.home);
  meet([v.x,v.y,v.z]);
  cam.dist=480*Math.max(1,.81*innerHeight/innerWidth);cam.pitch=rad(30);
  if(v.kind==='boat') {
    // Look back at the landing from the river instead of behind shop roofs.
    cam.yaw+=Math.PI;
    cam.pitch=rad(38);
  }
  updateRideUI();
  const url=new URL(location.href);url.searchParams.delete('activity');history.replaceState(null,'',url);
}
async function chooseRide(kind) {
  const spec=trips[kind];
  if(!spec || changing || chat?.open) return;
  if($('#rides').open) $('#rides').close();
  if(riding()) leaveVehicle(true);
  trip.cancel(); stopWalking();
  if(S.city && isCity(spec.scene)) enterCity(spec.scene);
  else if(spec.scene!==SCENE) await cross(spec.scene,null);
  if(SCENE!==spec.scene || !world.street) return;
  vehicle=fleet.get('route-'+kind);
  Object.assign(vehicle,parked(kind));
  placePorter(...spec.from);
  mountVehicle(vehicle);
  const url=new URL(location.href);
  for(const key of ['meet','compare','journey','story','flat','portrait','porter','boat','river','fleet']) url.searchParams.delete(key);
  url.searchParams.set('activity',kind);history.replaceState(null,'',url);
}
function driveFrame(dt) {
  const v=vehicle;
  if(v.exiting) {
    v.elapsed-=dt;
    if(v.elapsed<=0) leaveVehicle(true);
    return;
  }
  v.elapsed+=dt;
  const control=controlsForRide(v),boat=v.kind==='boat';
  const d=v.elapsed<.64 && !REDUCED?0:dt;
  const distance=drive(v,d,control,boat?waterRoute:ground,bodies);
  setRidePosition(v);
  const step=Math.floor(Math.abs(v.travel)/(boat?Math.PI*54*v.spec.scale:v.kind==='horse'?31:26));
  if(step!==v.lastStep) {
    sound.transport(v.kind,step,decks.some(q=>inPoly(v.x,v.z,q.poly)));
    v.lastStep=step;
  }
  v.orbit=Math.max(0,v.orbit-dt);
  if(!v.orbit && (Math.abs(v.speed)>1||control.steer)) {
    const diff=riderHeading(v)-Math.PI/2-cam.yaw+(v.half ? .38 : 0);
    cam.yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*3));
  }
  const bearing=v.free?0:Math.atan2(v.spec.goal[1]-v.z,v.spec.goal[0]-v.x)-cam.yaw-Math.PI/2;
  const status=$('#ride-status');
  const label=v.free?v.name:v.complete?v.spec.done:v.spec.objective;
  if(status.querySelector('strong').textContent!==label) {
    status.querySelector('strong').textContent=label;
    if(v.complete) try {localStorage.setItem('qm-trip-'+v.kind,'done')} catch {}
  }
  const hint=v.blocked?'Steer away or reverse':v.free?(v.owner?'On loan · '+voice(v.spec.scene,v.owner)[0]:'Free to explore'):v.complete?'Free to explore':Math.round(distance/55)+' m to go';
  if(status.querySelector('small').textContent!==hint) status.querySelector('small').textContent=hint;
  const text=standBeside(v)?v.spec.leave:v.free?'Return to start':boat?'Return to dock':'Return to start';
  if($('#leave-ride').textContent!==text) $('#leave-ride').textContent=text;
  if($('#bearing').textContent!==(v.complete?'✓':'↑')) $('#bearing').textContent=v.complete?'✓':'↑';
  $('#bearing').style.transform='rotate('+(v.complete?0:-bearing)+'rad)';
}
function bindCharacters() {
  const panel=$('#characters'),options=panel.querySelectorAll('[data-character]');
  const sync=()=>{
    for(const option of options)option.setAttribute('aria-pressed',String(character===option.dataset.character));
  };
  sync();
  $('#character-open').onclick=async()=>{
    if(changing || chat?.open || panel.open)return;
    input.keys.clear();input.run=false;input.stick=[0,0];showRun();
    panel.showModal();
    panel.querySelector('[aria-pressed=true]').focus({preventScroll:true});
    if(!panel.querySelector('canvas[data-ready]')) {
      try {
        const {characterPortraits}=await import('./tea-scene.js');
        characterPortraits(panel.querySelectorAll('canvas'));
      } catch(error) {
        // The choices remain usable if another WebGL context is unavailable.
        for(const c of panel.querySelectorAll('canvas'))c.style.display='none';
        console.warn('Character preview unavailable',error);
      }
    }
  };
  $('#character-close').onclick=()=>panel.close();
  for(const option of options) option.onclick=()=>{
    character=option.dataset.character;
    try {localStorage.setItem('qm-character',character)}catch {}
    sync();
    panel.close();
    if(!cam.pTarget) {cam.held=false;stepIn();flatLabel()}
  };
}
function bindActivities() {
  const menu=$('#rides');
  $('#tea-walk').onclick=()=>{
    const guest=world.street.neighbors.find(n=>n.id===teaStall.id);
    if(!guest)return;
    menu.close();
    trip.visit({...guest,approach:teaStall.approach,label:'the tea stall at Sun Tavern'});
  };
  $('#tea-visit').onclick=()=>{menu.close();showTea()};
  $('#dress-visit').onclick=()=>{menu.close();showTea(true)};
  const select=$('#fleet-scene');
  for(const [i,id] of places.entries()) select.add(new Option(names[i],id));
  select.onchange=async()=>{
    const id=select.value;
    if(S.city && isCity(id)) {showFleet(id);return}
    menu.close();
    if(riding()) leaveVehicle(true);
    trip.cancel();stopWalking();
    await cross(id,null);
    cam.p=cam.pTarget=1;cam.snap=true;
    $('#activities').click();
    select.scrollIntoView({block:'nearest'});
  };
  $('#activities').onclick=()=>{
    if(changing || chat?.open) return;
    for(const button of menu.querySelectorAll('[data-ride]')) {
      try{button.classList.toggle('done',localStorage.getItem('qm-trip-'+button.dataset.ride)==='done')}catch{}
    }
    input.keys.clear();input.run=false;input.stick=[0,0];showRun();
    $('#tea-walk').hidden=riding() || !world.street.neighbors.some(n=>n.id===teaStall.id);
    showFleet();menu.showModal();
  };
  $('#rides-close').onclick=()=>menu.close();
  for(const button of menu.querySelectorAll('[data-ride]')) button.onclick=()=>chooseRide(button.dataset.ride);
  $('#mount').onclick=()=>requestRide(nearbyRide());
  $('#leave-ride').onclick=()=>leaveVehicle();
  $('#horse-run').onclick=()=>{vehicle.run=!vehicle.run;vehicle.fast=false;updateRideUI()};
  $('#boost').onclick=()=>{vehicle.fast=!vehicle.fast;vehicle.run=false;updateRideUI()};
}

function showRun() {
  if(riding()) updateRideUI();
  $('#run').setAttribute('aria-pressed',String(input.sprint || input.run));
}
function perform(action) {
  if(riding()) return;
  if (portraitItem || compare?.picking || chat?.open || changing || inspection ||
      q_drama?.cine || $('#journal').open || $('#comparison').open) return;
  if(!cam.pTarget) { cam.held=false; stepIn(); flatLabel(); }
  if(action==='run') {
    input.sprint=!input.sprint;
    showRun();
    return;
  }
  if(!begin(motion,action)) return;
  trip?.cancel();
  if(action==='bow') {
    P0.target=null; P0.vx=P0.vz=0;
  } else {
    P0.swingLv-=.72; P0.swingRv+=.74;
  }
}
function bindInput() {
  const openMap=$('#map-open');
  openMap.disabled=!S.city;
  if(S.city) bindAtlas(()=>{
    if(changing || chat?.open || compare?.picking) return;
    input.keys.clear();input.run=false;input.stick=[0,0];
    const sh=world.bridge.sh;
    const deck=[[0,0],[sh.L,0],[sh.L,sh.W],[0,sh.W]].map(([s,off])=>{
      const [x,,z]=sh.at(s,off,0);return [x,z];
    });
    return {scene:SCENE,city:S.city,x:P0.x,z:P0.z,blocks:blockers,decks:[...decks,{poly:deck}],
      trunks:world.street.trunks,vehicles:[...fleet.values()],route:trip.path,mounted:riding()};
  },id=>trip.walkTo(id));
  for(const action of ['run','jump','bow']) {
    $('#'+action).addEventListener('click',e=>{
      perform(action);
      if(e.detail) e.currentTarget.blur();
    });
  }
  $('#boat-view').hidden = SCENE!=='bridge' || !world?.boat?.frame;
  $('#boat-view').addEventListener('click', () => {trip?.cancel();inspectBoat(!inspection)});
  const keys = { ArrowLeft: 'left', a: 'left', A: 'left', ArrowRight: 'right', d: 'right', D: 'right', ArrowUp: 'up', w: 'up', W: 'up', ArrowDown: 'down', s: 'down', S: 'down' };
  const typing = e => e.target.closest?.('input, textarea, select, [contenteditable]');
  addEventListener('keydown', e => {
    if($('#diancha').open || $('#characters').open)return;
    if($('#atlas').open) {
      if(e.key.toLowerCase()==='m' && !e.repeat) $('#atlas').close();
      return;
    }
    if (compare?.picking || chat?.open || changing || $('#journal').open || $('#comparison').open || $('#rides').open) return;
    if(!typing(e) && !e.metaKey && !e.ctrlKey && !e.altKey && !e.repeat) {
      if(e.key.toLowerCase()==='m') {openMap.click();return}
      const use=e.key.toLowerCase()==='f';
      if(riding() && vehicle.kind==='horse' && e.key.toLowerCase()==='r') {
        e.preventDefault();$('#horse-run').click();return;
      }
      if(riding() && (use || e.key==='Escape')) {e.preventDefault();leaveVehicle();return}
      if(use && nearbyRide()) {e.preventDefault();requestRide(nearbyRide());return}
    }
    if(riding() && ['e','q'].includes(e.key.toLowerCase())) return;
    if (e.key === 'Escape') inspectBoat(false);
    if (e.key.toLowerCase()==='e' && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey && !typing(e)) {
      chat?.talk(); return;
    }
    if (typing(e) || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key.toLowerCase()==='q' && !e.repeat && !$('#cycle-speaker').hidden) {
      $('#cycle-speaker').click(); return;
    }
    if (e.key === 'Shift') { input.run = true; showRun(); }
    if (e.key.toLowerCase()==='b' || (e.code==='Space' && !e.target.closest?.('button, a'))) {
      e.preventDefault();
      if(!e.repeat) perform(e.code==='Space'?'jump':'bow');
      return;
    }
    if (keys[e.key]) {
      if(e.target.closest?.('#controls button')) e.target.blur();
      inspectBoat(false); input.keys.add(keys[e.key]); e.preventDefault(); stepIn();
    }
  });
  addEventListener('keyup', e => { if (e.key === 'Shift') { input.run = false; showRun(); } if (keys[e.key]) input.keys.delete(keys[e.key]); });
  addEventListener('blur', () => { input.keys.clear(); input.stick = [0, 0]; input.run = false; showRun(); });
  addEventListener('wheel', e => { if(chat?.open || changing || e.target.closest?.('#about,dialog')) return; e.preventDefault(); cam.dist = clamp(cam.dist * Math.exp(e.deltaY * (e.ctrlKey ? .01 : .0015)), minZoom(), 3000); stepIn(); }, { passive: false });
  // drag to go round; two fingers to come closer or stand back
  const pts = new Map(); let drag = null, pinch = null;
  canvas.addEventListener('pointerdown', e => {
    if(document.activeElement?.closest('#controls')) document.activeElement.blur();
    pts.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); stepIn();
    if (q_drama?.cine) { q_drama.cine = false; cam.focus = null; }      // taking the camera back
    if (pts.size === 1) drag = { x: e.clientX, y: e.clientY, yaw: cam.yaw, pitch: cam.pitch, t: performance.now(), moved: 0 };
    if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), dist: cam.dist }; drag = null; }
  });
  canvas.addEventListener('pointermove', e => {
    if (!pts.has(e.pointerId)) return;
    pts.set(e.pointerId, [e.clientX, e.clientY]);
    if (pinch && pts.size === 2) { const [a, b] = [...pts.values()]; cam.dist = clamp(pinch.dist * pinch.d / Math.max(20, Math.hypot(a[0] - b[0], a[1] - b[1])), minZoom(), 3000); return; }
    if (!drag) return;
    drag.moved = Math.max(drag.moved, Math.hypot(e.clientX - drag.x, e.clientY - drag.y));
    const kx = 5.5 / Math.max(innerWidth, 600);
    if(riding()) vehicle.orbit=2.6;
    cam.yaw = drag.yaw - (e.clientX - drag.x) * kx;
    cam.pitch = clamp(drag.pitch + (e.clientY - drag.y) * kx * .8, rad(7), rad(72));
  });
  const end = e => {
    // a tap, not a drag: walk to the spot on the ground
    if (!inspection && e.type === 'pointerup' && drag && pts.size === 1 && drag.moved < 7 && performance.now() - drag.t < 450 && cam.p > .85 && lastView) {
      const hit = !compare?.tap(e.clientX,e.clientY,projectSubject) && !chat?.tap(e.clientX,e.clientY) && pickGround(lastView, e.clientX, e.clientY);
      if(hit && riding()) vehicle.target=hit;
      else if (hit) { trip?.cancel(); P0.target = hit; P0.stuck = 0; tapMark = { at: hit, t: performance.now(), ok: ground(hit[0], hit[1]) !== null }; }
    }
    pts.delete(e.pointerId); if (pts.size < 2) pinch = null; if (!pts.size) drag = null;
  };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  // the walking pad: drag the knob any way round; how far decides how fast
  const pad = $('#pad'), knob = pad.querySelector('.knob');
  let padId = null;
  const padMove = e => {
    const r = pad.getBoundingClientRect(), R = r.width / 2, dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R), l = Math.hypot(dx, dy), m = Math.min(1, l / (R * .72)) / (l || 1);
    input.stick = [dx * m, -dy * m];
    knob.style.transform = `translate(${(dx * m * R * .5).toFixed(1)}px, ${(dy * m * R * .5).toFixed(1)}px)`;
  };
  pad.addEventListener('pointerdown', e => { e.preventDefault(); padId = e.pointerId; pad.setPointerCapture(padId); pad.classList.add('on'); stepIn(); padMove(e); });
  pad.addEventListener('pointermove', e => { if (e.pointerId === padId) padMove(e); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(ev, () => { padId = null; input.stick = [0, 0]; knob.style.transform = ''; pad.classList.remove('on'); });
  $('#flat').addEventListener('click', () => {
    trip?.cancel(); stopWalking();
    inspectBoat(false);
    cam.held = cam.pTarget === 1; cam.pTarget = cam.held ? 0 : 1;
    flatLabel();
  });
  $('#watch').addEventListener('click', () => {
    trip?.cancel(); stopWalking();
    inspectBoat(false);
    if (q_drama?.cine) { endDrama(); return; }
    cam.held = false; cam.pTarget = 1; flatLabel();
    played = true; q_drama = null; startDrama(true); watchLabel(true);
    sound.wake();
  });
  $('#sound').addEventListener('click', () => {
    const on = sound.toggle(); $('#sound').textContent = on ? 'Sound on' : 'Sound off'; $('#sound').setAttribute('aria-pressed', String(on));
  });
  $('#about-btn').addEventListener('click', () => { const a = $('#about'); a.hidden = !a.hidden; $('#about-btn').setAttribute('aria-expanded', String(!a.hidden)); });
}
function stepIn() { if (!cam.held) cam.pTarget = 1; }
function flatLabel() {
  $('#flat').innerHTML = cam.pTarget ? '<span class="long">See it as painted</span><span class="short">As painted</span>' : '<span class="long">Step back in</span><span class="short">Step in</span>';
}

// ---------------------------------------------------------------------------------------------------------- start
// where he starts, and which way he faces: at the Rainbow Bridge a little way up the deck, elsewhere where the scene
// says (u, v as painted), facing the way the scroll reads unless it says otherwise
function setupPorter() {
  const W = S.walk || {}, sh = world.bridge?.sh;
  // Leave room for the sack carrier who crosses the original start.
  if(S.city && SCENE!=='bridge') placePorter(...S.city.locations.find(p=>p.id===SCENE).home);
  else if (MORNING && SCENE==='grain') placePorter(27724,699);
  else if (Array.isArray(W.start)) placePorter(...groundAt(...W.start));
  else if (sh) { const p = sh.at(sh.L * .22, sh.W / 2, 0); placePorter(p[0], p[2]); }
  const d = W.facing ? (([du, dv]) => { const dz = -dv / S.map.s; return [du - S.map.a * dz, dz]; })(W.facing) : sh && !Array.isArray(W.start) ? sh.b : [-1, 0];
  const l = Math.hypot(...d); P0.hx = d[0] / l; P0.hz = d[1] / l;
}
// the page round the view: its title, seal, way back, notes; and the Watch button only where there is something to watch
function setupPage() {
  const Pg = S.page || {};
  const join=$('#city-link');
  join.hidden=!!S.city;
  join.href='world.html?scene='+SCENE;
  $('#travel .lede').textContent=S.city?'All seven places share one road. Choose a destination to walk there, or take over with the movement keys.':'Follow the road in either direction. Choose a stop to walk there, or steer to take over.';
  document.body.classList.toggle('city',!!S.city);
  if (Pg.en) document.title = `${Pg.zh} · ${Pg.en}`;
  if (Pg.description) document.querySelector('meta[name="description"]')?.setAttribute('content', Pg.description);
  if (Pg.label) canvas.setAttribute('aria-label', Pg.label);
  if (Pg.back) $('#top .back').href = Pg.back;
  if (Pg.seal) $('#top .title .seal').textContent = Pg.seal;
  if (Pg.zh) $('#top h1 .zh').textContent = Pg.zh;
  if (Pg.en) $('#top h1 .en').textContent = Pg.en;
  if (Pg.loader) { $('#loader .seal').textContent = Pg.loader[0]; $('#loader p').textContent = Pg.loader[1]; }
  if (Pg.text) { const a = $('#about-text'); a.replaceChildren(...Pg.text.map(s => { const p = document.createElement('p'); p.textContent = s; return p; })); }
  if(!PAINTED) {
    const travel=document.createElement('p');
    travel.textContent='Open Activities to find a horse, cart or moored boat in any district. On foot, press F near a blue dot to take control, or a gold dot to ask the owner. You can also ask in conversation. Use W/S to go forward or reverse and A/D to steer. Hold Shift for speed. Press F again to leave, or return to the dock from open water.';
    $('#about-text').append(travel);
    const hint=document.createElement('p');
    hint.textContent='Tap a speech bubble or press E to talk. The conversations are imagined. Open Journey to walk between districts or follow a story. Compare pairs the 3D view with details from the scroll.'+
      (SCENE==='bridge'?' Ask the boatman in blue near the foot of the bridge to point you to the tea seller.':'');
    $('#about-text').append(hint);
  }
  $('#watch').hidden = !S.drama;
  $('#boat-view').hidden=SCENE!=='bridge' || !world?.boat?.frame;
}
let showTea;
async function start() {
  window.__world = { ready: false };
  canvas = $('#gl');
  try { G = createGL(canvas); } catch (e) { $('#loader p').textContent = 'This needs WebGL 2, which this browser does not provide. A recent Chrome, Edge, Firefox or Safari will show it.'; console.error(e); return; }
  speech=dialogue(playing=>{ speaking=playing; mix(); });
  showTea=diancha(speech,sound,REDUCED);
  try { install(await loadDistrict(SCENE)); }
  catch(e) { $('#loader p').innerHTML='Unable to load the 3D view. <a href="index.html">Back to the scroll</a>';console.error(e);return; }
  if(trip) compare=comparison(getSubjects,photograph,()=>{
    trip.cancel();stopWalking();endDrama();
    $('#about').hidden=true;
    $('#about-btn').setAttribute('aria-expanded','false');
    inspectBoat(false);
    cam.p=cam.pTarget=1; cam.held=false; flatLabel();
  });
  if(MORNING) {
    const picker=$('#graphics');
    $('#graphics-setting').hidden=false;
    picker.value=quality.mode;
    picker.onchange=()=>{
      quality.set(picker.value);
      const url=new URL(location.href);
      url.searchParams.set('quality',quality.mode);
      history.replaceState(null,'',url);
      resize();
    };
  }
  bindNotes();
  addEventListener('resize',()=>{resize();setupMap()});
  bindInput();
  if(trip) {bindActivities();bindCharacters()}
  const activity=params.get('activity');
  if(trip && fleet.has('route-'+activity)) chooseRide(activity);
  else if(S.city && (params.has('walk') || ['gate','tavern','end'].includes(SCENE)) && !params.has('flat') && !params.has('meet') && !params.has('portrait')) {
    cam.p=cam.pTarget=1;cam.snap=true;cam.yaw=rad(90);cam.pitch=rad(21);
    cam.dist=1120*Math.max(1,.83*innerHeight/innerWidth);flatLabel();
  }
  else if (params.get('compare') && compare) { cam.p=cam.pTarget=1; cam.snap=true; }
  else if (params.has('boat') && world.boat?.frame) { inspectBoat(true); cam.p = 1; }
  else if (params.has('meet') && world.street) {
    cam.p=cam.pTarget=1; cam.dist=S.walker.height*Math.max(4.6,3.5*innerHeight/innerWidth);
    cam.yaw=SCENE==='bridge'?rad(34):HOME.yaw; cam.pitch=rad(16); cam.snap=true;
    const guest=world.street.neighbors.find(n=>n.id===params.get('meet') && n.district===SCENE);
    if(guest) {
      const [x,,z]=guest.pos;
      const at=guest.id===teaStall.id?teaStall.approach:SCENE==='end'?[x,z-75]:[x+90*Math.cos(guest.angle),z+90*Math.sin(guest.angle)];
      if(placePorter(...at)) meet(guest.pos);
    }
    // A view into the circle of listeners from its open side.
    if(SCENE==='tavern' && params.get('meet')==='storyteller') {
      const [x,,z]=S.trees.find(t=>t.id==='storyteller').p;
      if(placePorter(x+85,z-277)) {
        P0.hx=0; P0.hz=1;
        cam.yaw=0; cam.pitch=rad(17);
        cam.dist=S.walker.height*Math.max(4.6,3.16*innerHeight/innerWidth);
      }
    }
  }
  else if ((params.has('porter') || params.has('portrait')) && world.street) {
    // Face downhill on the arch so the approach is visible behind him.
    if (world.bridge && porterOnBridge()) { P0.hx *= -1; P0.hz *= -1; }
    cam.yaw = Math.atan2(P0.hx,-P0.hz)+rad(37);
    cam.pitch = rad(12);
    cam.dist = playerHeight()*Math.max(2.84,1.85*innerHeight/innerWidth);
    if (params.has('portrait')) {
      cam.yaw-=rad(13);
      cam.pitch=rad(4);
      cam.dist=playerHeight()*Math.max(.64,.43*innerHeight/innerWidth);
    }
    cam.pTarget = cam.p = 1;
    cam.snap = true;
  }
  else if(params.has('river') && world.bridge) {
    cam.pTarget=cam.p=1;
    cam.dist=Math.max(1550,1510/(innerWidth/innerHeight));
    cam.yaw=rad(44);cam.pitch=rad(19);cam.snap=true;
  }
  else if (params.has('flat')) { cam.held = true; flatLabel(); }
  else setTimeout(stepIn, REDUCED ? 0 : 1500);
  music.onChange(mix); music.setup(SCENE);
  $('#sound').addEventListener('click', mix);
  Object.assign(window.__world, {
    ready: true,
    // recordings: __world.manual = true stops the clock; tick(dt, t, keys) then draws one frame
    // Advance locomotion between captured frames without submitting redundant GPU work.
    tick: (dt, t, keys = [], draw=true) => { input.keys = new Set(keys); render(dt, t,draw); },
    set: o => {
      const sh = world.bridge?.sh;
      if ('s' in o && sh) { const q = sh.at(o.s, o.off ?? sh.W / 2, 0); placePorter(q[0], q[2]); }
      if ('x' in o) placePorter(o.x, o.z);
      if ('u' in o) placePorter(...groundAt(o.u, o.v));
      if ('dir' in o) { const b = sh ? sh.b : [-1, 0]; P0.hx = b[0] * o.dir; P0.hz = b[1] * o.dir; }
      if ('p' in o) cam.p = cam.pTarget = o.p;
      if ('stick' in o) input.stick = o.stick; if ('target' in o) P0.target = o.target;
      if ('yaw' in o) cam.yaw = HOME.yaw + rad(o.yaw); if ('pitch' in o) cam.pitch = rad(o.pitch); if ('dist' in o) cam.dist = o.dist;
      if ('phase' in o) P0.phase = o.phase; if ('focus' in o) cam.focus = o.focus; cam.snap = true; cam.eff = undefined;
    },
    vehicles:()=>[...fleet.values()].map(({id,name,x,z,angle,owner,kind,active,detached,spec})=>({id,name,x,z,angle,owner,kind,active,detached,district:spec.scene})),
    bodies: () => bodies, walker: () => ({...P0}),
    sound, ground: (x, z) => ground(x, z), pick: (cx, cy) => lastView && pickGround(lastView, cx, cy),
    project: p => { const m = lastView.vp, x = m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], y = m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], w = m[3] * p[0] + m[7] * p[1] + m[11] * p[2] + m[15]; return [(x / w * .5 + .5) * innerWidth, (.5 - y / w * .5) * innerHeight]; },
    bridgeAt: (s, off) => { const sh = world.bridge.sh; return sh.at(s, off, sh.deck(s)); }, groundAt: (u, v) => groundAt(u, v),
    drama: (cine = false, at = 0) => { played = true; q_drama = null; startDrama(cine); q_drama.from = at; },
    info: () => ({ scene: SCENE,character,playerHeight:playerHeight(),city:!!S.city,detail:S.city?[...S.city.stream.ready]:[], studies:[...(world.studies?.keys()||[])], quality:quality.mode, market:world.market?.length||0, L: world.bridge?.sh.L, centre: CENTRE, reach: REACH, home: { yaw: HOME.yaw * 180 / Math.PI, pitch: HOME.pitch * 180 / Math.PI }, boat: world.boat && { crew: world.boat.crewCount || 0, mid: world.boat.mid, n: world.boat.mesh.n, st0: world.boat.st[0], stN: world.boat.st[world.boat.st.length - 1], top: world.boat.top } }),
  });
  requestAnimationFrame(now => {
    last=t0=now; document.body.classList.add('ready'); frame(now);
    if(riding()) return;
    if(trip && activity==='character') $('#character-open').click();
    else if(trip && ['tea','wardrobe'].includes(activity))showTea(activity==='wardrobe');
    else if(trip && S.city && params.has('walk')) {
      trip.walkTo(params.get('walk'));
      const url=new URL(location.href);
      url.searchParams.delete('walk');
      history.replaceState(null,'',url);
    }
    else if(compare && params.get('compare')) compare.open(params.get('compare'));
    else if(trip && params.has('story')) trip.quest.open();
    else if(trip && params.has('journey')) $('#journey').click();
    else if(trip && params.has('fleet')) {
      $('#activities').click();
      $('#fleet-head').scrollIntoView({block:'center'});
    }
  });
}

let speaking=false;
function mix() {
  music.level(speaking ? .078 : sound.on ? .32 : .43);
  sound.duck(speaking ? .32 : music.on ? .82 : 1);
}
function stopWalking() {
  Object.assign(motion,newMotion());
  P0.target=null; P0.vx=P0.vz=0; tapMark=null;
  P0.swingL=P0.swingLv=P0.swingR=P0.swingRv=0;
  input.keys.clear(); input.stick=[0,0]; input.run=false; showRun();
}
function meet([x,,z]) {
  const dx=x-P0.x,dz=z-P0.z,d=Math.hypot(dx,dz)||1;
  P0.hx=dx/d; P0.hz=dz/d;
  cam.yaw=Math.atan2(-dx,dz)+.38; cam.pitch=.28;
  cam.dist=S.walker.height*Math.max(4.25,3.35*innerHeight/innerWidth);
  cam.eff=undefined; cam.snap=true;
}
async function cross(id,side) {
  if(changing) return;
  changing=true;
  const curtain=$('#crossing');
  const tracks=[95,80,73,51,18,11,5];
  curtain.style.setProperty('--from',tracks[places.indexOf(SCENE)]+'%');
  curtain.style.setProperty('--to',tracks[places.indexOf(id)]+'%');
  curtain.querySelector('span').textContent=names[places.indexOf(id)];
  curtain.hidden=false;
  try {
    const [pack]=await Promise.all([loadDistrict(id),new Promise(resolve=>setTimeout(resolve,REDUCED?0:800))]);
    endDrama(); inspectBoat(false);
    $('#note').hidden=$('#about').hidden=$('#errand').hidden=true;
    $('#about-btn').setAttribute('aria-expanded','false');
    stopWalking();
    G.release(); refl=null; tex={}; crowd.length=0;
    walking.people.clear();walking.trees.clear();walking.haul=null;
    cam.focus=null; cam.held=false; played=false;
    SCENE=id;
    install(pack,side);
    flatLabel();
    const url=new URL(location.href);
    url.searchParams.set('scene',id);
    for(const key of ['meet','portrait','boat','river','flat','porter','journey','story','compare','activity','fleet']) url.searchParams.delete(key);
    history.replaceState(null,'',url);
    music.district(id);
    sound.district();
  } catch(error) {
    console.error(error);
    trip.cancel();
    $('#travel-error').hidden=false;
    setTimeout(()=>$('#travel-error').hidden=true,4000);
    Object.assign(P0,{x:trip.home[0],z:trip.home[1]});
    placePorter(P0.x,P0.z);
  } finally {
    changing=false; last=performance.now();
    render(0,(last-t0)/1000);
    curtain.hidden=true;
  }
}
async function loadCity(id) {
  const parts=Object.fromEntries(await Promise.all(cityIds.map(async district=>{
    const r=await fetch('assets/world/'+district+'/scene.json',{cache:'no-cache'});
    if(!r.ok) throw Error('Missing '+district);
    return [district,await r.json()];
  })));
  const S=joinCity(parts,id);
  const jobs=[['paint'],['paint2'],['masks'],['tone',null,null,{mip:false}],
    ['depth',null,null,{nearest:true,mip:false}],['silk',null,null,{repeat:true}],['water',null,null,{repeat:true}]];
  const raw={premultiplyAlpha:'none',colorSpaceConversion:'none'};
  const bridgeJobs=[['face',S.bridge.face.file,null,{}],['soffit',S.bridge.soffit_tex.file,null,{repeat:true}],['deck',S.bridge.deck_tex.file,null,{repeat:true}]];
  jobs.push(...bridgeJobs);
  const [textures,silk,materials,studies,water,bridgeTextures]=await Promise.all([
    cityTextures(parts,bitmap),bitmap('assets/world/tavern/silk.webp'),
    Promise.all(['wood','stone','tile','linen'].map(k=>bitmap('assets/materials/'+k+'.png',raw))),
    BLENDER?Promise.all(cityIds.map(d=>loadStudies(d,parts[d]))):[],
    bitmap('assets/world/bridge/'+S.water.file),Promise.all(bridgeJobs.map(([,name])=>bitmap('assets/world/bridge/'+name)))
  ]);
  const models=new Map(studies.flat());
  fitLandmarks(models);
  return {S,jobs,bmps:[...textures,silk,water,...bridgeTextures,...materials],studies:models};
}
async function loadDistrict(id) {
  if(connected && isCity(id)) return loadCity(id);
  const base='assets/world/'+id;
  const r=await fetch(base+'/scene.json',{cache:'no-cache'});
  if(!r.ok) throw Error('Missing district '+id);
  const S=await r.json();
  const pre = { premultiplyAlpha: 'premultiply' }, raw = { premultiplyAlpha: 'none', colorSpaceConversion: 'none' };
  const jobs = [['paint', S.paint.files[0], pre, {}], ['paint2', S.paint.files[1], pre, {}], ['masks', S.masks.file, raw, {}], ['tone', S.tone.file, raw, { mip: false }],
    ['silk', S.silk.file, pre, { repeat: true }], ['water', (S.water || S.silk).file, pre, { repeat: true }],
    ...(S.depth ? [['depth', S.depth.file, raw, { nearest: true, mip: false }]] : []),
    ...(S.bridge ? [['face', S.bridge.face.file, pre, {}], ['soffit', S.bridge.soffit_tex.file, pre, { repeat: true }], ['deck', S.bridge.deck_tex.file, pre, { repeat: true }]] : []),
    ...(PAINTED ? [...S.walker.pieces.map(P => ['w-' + P.id, P.file, pre, {}]), ...(S.crowd?.people || []).map(C => ['c-' + C.id, C.file, pre, {}]), ...(S.sprites ? [['sprites', S.sprites.file, pre, {}]] : [])] : [])];
  const names = DAYLIGHT ? ['wood','stone','tile','linen'] : [];
  // Load district models in parallel with the district textures. Existing
  // geometry remains available for reflections, distant LODs and load failures.
  const studies = BLENDER ? loadStudies(id,S) : [];
  const bmps = await Promise.all([...jobs.map(([, f, o]) => bitmap(`${base}/${f}`, o)),
    ...names.map(name=>bitmap(`assets/materials/${name}.png`,raw))]);
  return {S,jobs,bmps,studies:await studies};
}
async function loadStudies(id,scene) {
  try {
    const {districtStudies}=await import('./landmarks.js');
    return await districtStudies(id,scene,params.get('blender')==='first',undefined,MORNING);
  } catch(e) {
    console.warn('Procedural fallback',e);
    return [];
  }
}
function install(pack,side) {
  const {jobs,bmps}=pack;
  S=pack.S; setupPage();
  jobs.forEach(([k, , , o], i) => { tex[k] = G.texture(bmps[i], o); });
  const { gl, U } = G;
  for (let i=0;i<4;i++) {
    gl.activeTexture(gl.TEXTURE0+12+i);
    gl.bindTexture(gl.TEXTURE_2D,DAYLIGHT ? G.texture(bmps[jobs.length+i],{repeat:true}) : tex.silk);
  }
  ['paint', 'masks', 'tone', 'silk', 'water'].forEach((k, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, tex[k]); });
  gl.activeTexture(gl.TEXTURE6); gl.bindTexture(gl.TEXTURE_2D, tex.paint2);
  if (tex.depth) { gl.activeTexture(gl.TEXTURE8); gl.bindTexture(gl.TEXTURE_2D, tex.depth); gl.uniform2f(U.uDepthRange, ...S.depth.range); }
  gl.uniform3f(U.uMap, S.map.a, S.map.s, S.map.c); gl.uniform4f(U.uRegion, ...S.region);
  gl.uniform2f(U.uSilkSize, ...S.silk.size); gl.uniform2f(U.uWaterSize, ...(S.water || S.silk).size);
  bmps.forEach(b=>b.close?.());
  const uploaded=new Map(), studies=new Map();
  for(const [key,m] of pack.studies) {
    if(!uploaded.has(m)) uploaded.set(m,G.mesh(m.vertices,m.indices,false,false,m.surface));
    studies.set(key,uploaded.get(m));
  }
  world=buildWorld(studies);
  if(studies.size) world.studies=studies;
  if(S.city) {
    world.city=true;
    const current=world;
    S.city.stream=cityStream(gl,tex,bitmap,()=>world===current);
    if(MORNING) world.market=cityIds.flatMap(id=>districtMarket(id,studies,world,S.bank).map(item=>Object.assign(item,{district:id})));
  } else if(MORNING) world.market=districtMarket(SCENE,studies,world,S.bank);
  setupHome();
  gl.uniform3fv(U.uHome, HOME.dir);
  setupGround();
  if (DAYLIGHT) world.horizon=buildHorizon(G,CENTRE,S.city?'city':SCENE,S.bank,flooded);
  if (DAYLIGHT) {
    gl.activeTexture(gl.TEXTURE5);
    world.festival=festival(G,S);
    gl.uniform2fv(U.uFieldCenter,CENTRE);
    gl.uniform1f(U.uFieldWidth,S.city?40960:5120);
    world.land=landscape(G,S.city?'city':SCENE,S,world,CENTRE,mulberry(319));
  }
  setupPorter();
  G.bakeSun([world.land?.posts,world.land?.stones,world.land?.reeds,world.street?.displays,...(world.street?.trees.map(t=>t.mesh) || []), world.bridge?.blender || world.bridge?.deckTop, world.timbers, ...world.models.flatMap(m => m.studyHall ? [m.studyHall.mesh] : [m.mesh, m.plain])], S.city?[P0.x,P0.z]:CENTRE, S.city?4250:Math.max(1600, REACH + 770),world.market);
  world.fogCenter=world.bridge ? (m => [m[0], m[2]])(world.bridge.sh.at(world.bridge.sh.L / 2, 0, 0)) : CENTRE;
  station();
  subjects=[];
  const offset={gate:[-270,114,5],tavern:[-155,82,210],grain:[44,-22,-275],
    road:[-112,-28,-40],willow:[45,40,172],end:[310,50,292]}[SCENE];
  if(MORNING && offset && !S.city) world.opening={offset,x:P0.x,z:P0.z,wide:Math.min(1540,cam.dist)};
  chat=null;
  $('#boat-view').hidden=SCENE!=='bridge' || !world?.boat?.frame;
  if(world.street) {
    $('#explore').hidden=false;
    trip??=journey(P0,cam,routeGround,cross,()=>{
      stopWalking();inspectBoat(false);endDrama();
      if(!$('#note').hidden) closeNote();
      $('#about').hidden=true;
      $('#about-btn').setAttribute('aria-expanded','false');
    },meet);
    const id=residents[places.indexOf(SCENE)], sh=world.bridge?.sh;
    const witness=S.people?.find(p=>p.sprite===id);
    const position=witness ? sh.at(witness.s,sh.W*witness.w,sh.deck(witness.s)) : S.trees.find(t=>t.id===id).p.slice();
    if(S.city) for(const p of S.city.locations) {
      const npc=residents[places.indexOf(p.id)];
      if(p.id==='bridge') {
        const witness=S.people.find(a=>a.sprite===npc);
        p.contact=sh.at(witness.s,sh.W*witness.w,sh.deck(witness.s));
        const home=sh.at(sh.L*.22,sh.W/2,S.bank);
        p.home=[home[0],home[2]];
      } else p.contact=S.trees.find(t=>t.id===npc && t.district===p.id).p;
    }
    trip.setup(SCENE,position,S.walker.height,side,S.city?.locations);
    setupChat();
  }
  if(S.city) {
    for(const id of cityIds) if(S.city.parts[id].crowd) setupCrowd(S.city.parts[id],id);
    setupCrowd({bank:S.bank,crowd:{...S.city.parts.gate.crowd,n:36,
      lanes:roads.map(path=>({path,width:205}))}},'roadside');
  } else if(S.crowd) setupCrowd(S,SCENE);
  setupWalks();
  if(S.city||SCENE==='road') walking.trees.delete(S.trees.findIndex(t=>t.id==='driver' && (!t.district || t.district==='road')));
  setupPois();resize();setupMap();
}
function enterCity(id) {
  if(SCENE===id) return;
  SCENE=id;
  const part=S.city.parts[id];
  S.page=part.page;S.pois=part.pois;S.home=part.home;S.sound=part.sound;S.drama=part.drama;
  setupPage();setupPois();trip.enter(id);setupChat();
  sound.district();music.district(id);
  if(!$('#note').hidden) closeNote();
  const url=new URL(location.href);
  url.searchParams.set('scene',id);
  for(const k of ['compare','activity','meet','fleet','journey','story']) url.searchParams.delete(k);
  history.replaceState(null,'',url);
}
function setupChat() {
    const sh=world.bridge?.sh;
    // Test the sightline to the speaker and the short route from the player.
    const blocked=([x,y,z],eye)=>{
      for(const [u,h,v] of [eye,[P0.x,P0.y+.8*S.walker.height,P0.z]]) {
        for(let j=1;j<10;j++) {
          const a=lerp(x,u,j/10), b=lerp(z,v,j/10);
          const top=lerp(y+S.walker.height*.83,h,j/10);
          if(world.solids.some(m=>!m.cull && top>m.lo && top<m.hi && inPoly(a,b,m.pts))) return true;
        }
      }
      return false;
    };
    const visit=id=>{
      const sh=world.bridge.sh;
      const person=S.people.find(p=>p.sprite===id);
      const s=person.s-(id===seller?74:98);
      const stop=sh.at(s,sh.W/2,sh.deck(s));
      P0.target=[stop[0],stop[2]]; P0.stuck=0;
      cam.yaw=rad(34); cam.pitch=rad(16);
      cam.dist=S.walker.height*Math.max(4.6,3.5*innerHeight/innerWidth);
      cam.eff=undefined;
    };
    chat=conversations(SCENE,cam,P0,S.walker.height,REDUCED,blocked,()=>{
      trip.cancel(true); stopWalking();
    },visit,(event,pos)=>sound.trade(event,pos),speech,trip,{list:[...fleet.values()],take:mountVehicle},showTea,playerHeight());
}
let compare,subjects=[],portraitItem,lastClock=0;
async function getSubjects() {
  const life=await fetch('life/world-'+SCENE+'.json').then(r=>r.json());
  const local=S.city && SCENE!=='bridge'?{boats:[]}:world;
  const items=catalogue(SCENE,S.city?.parts[SCENE]||S,local,life,subjects.filter(a=>!a.district || a.district===SCENE));
  return S.city?[...alignedViews(P0.x,P0.z),...items]:items;
}
function projectSubject({center,size}) {
  const [x,y,z]=center,m=lastView.vp,w=m[3]*x+m[7]*y+m[11]*z+m[15];
  const [u,v]=window.__world.project(center);
  return [u,v,innerHeight*size/(w*(innerWidth<innerHeight?1.86:1.38))];
}
async function photograph(item,target,zoom,current) {
  if(item.survey) {
    const [x,y]=item.box,size=item.size/zoom;
    const u=x+item.size/2,v=y+item.size*.4;
    await Promise.all(S.city.stream.near(u,item.size/2));
    if(!current()) return;
    const ratio=Math.max(1.25,canvas.width/canvas.height);
    const half=size*.4*ratio,hh=size*.4*Math.max(1,1.25*canvas.height/canvas.width);
    item={...item,frame:[u-half,v-hh,u+half,v+hh]};
  }
  const saved={...cam},view=lastView;
  const w=canvas.width,h=canvas.height,crop=Math.min(w/1.25,h);
  const fov=rad(w<h?50:38);
  const actor=subjects.find(a=>(a.source||a.npc)===item.key && (!a.district||a.district===SCENE));
  const close=item.group==='People and street life';
  const building=S.models.find(m=>m.id===item.key);
  const shop=building?.arch?.style==='shop' || (SCENE==='grain' && ['tea-shed','upper-shed','hall'].includes(item.key));
  const gate=item.key==='gate-platform';
  let focus=item.center, size=item.size, yaw=HOME.yaw, pitch=.43;
  if(shop) {
    const [[x,z],[u,v], [a,b]]=building.foot.pts;
    const [ground,,ridge]=building.arch.y;
    focus=[(x+a)/2,(ground+ridge)/2,(z+b)/2];
    size=Math.max(size*1.14,(ridge-ground)*1.6);
    yaw=Math.atan2(v-z,u-x)+(item.key==='thatched-shed'?Math.PI:0)+.22;
    pitch=.16;
  } else if(gate) {
    focus=[6937,455,0]; size=1420; yaw=.8; pitch=.29;
  } else if(item.key==='gate-tower') {
    size*=1.12; pitch=.24;
  } else if(actor && subjects.some(a=>a.cart===actor)) {
    // See both the axle and the worker or ox in the comparison.
    yaw=Math.PI-actor.angle+.22; pitch=.25;
    const offset=actor.key==='ox-wagon'?75:-34;
    focus=[actor.pos[0]+offset*actor.matrix[0],actor.pos[1]+62*actor.scale,
      actor.pos[2]+offset*actor.matrix[2]];
    size=(actor.key==='ox-wagon'?337:260)*actor.scale;
  } else if(actor?.mount) { yaw=actor.angle+.30; pitch=.14; }
  else if(close && actor) { yaw=actor.angle+Math.PI/2+.24; pitch=.14; }
  else if(item.key==='boat') yaw=.15;
  else if(actor && item.group==='Boats') {
    yaw=actor.angle+Math.PI-.36; pitch=.31;
    if(actor.key==='grain') focus=[focus[0],152*actor.scale,focus[2]];
    size=745*actor.scale;
  }
  portraitItem=item;
  Object.assign(cam,{focus,p:1,pTarget:1,snap:true,eff:undefined,
    yaw,pitch,dist:size*h/(crop*2*Math.tan(fov/2)*zoom)});
  try {
    render(0,lastClock);
    target.getContext('2d').drawImage(canvas,(w-crop*1.25)*.5,(h-crop)*.5,crop*1.25,crop,0,0,target.width,target.height);
  } finally {
    portraitItem=null;
    Object.assign(cam,saved); lastView=view;
  }
}
start();
