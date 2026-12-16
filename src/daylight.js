// Afternoon light for the lifted scene. Keep all distances in scroll units.
// Horizontal displacement of the sun per unit of height, shared by the
// shadow projection, highlights and atmosphere.
export const sunSlope = [1.06,-1.11];
// Side light along the approach, front light on the shopfronts.
export function morningSlope(scene) {
  if(scene==='road') return [1.23,.61];
  if(scene==='willow') return [-1.16,.74];
  if(scene==='end') return [-.87,-1.09];
  if(scene==='gate') return [1.19,-.64];
  if(scene==='tavern') return [-.91,-1.02];
  if(scene==='grain') return [-1.16,-.76];
  return [.98,1.065];
}

export const daylight = `
uniform float uDay;
uniform highp sampler2DShadow uSkyDepth;
uniform vec3 uSkyMap;
#ifdef MORNING
uniform vec3 sunDir;
#else
const vec3 sunDir = normalize(vec3(${sunSlope[0]},1.,${sunSlope[1]}));
#endif

vec3 horizon(vec3 ray) {
  float warm = pow(max(0.,dot(ray,sunDir)),5.);
#ifdef MORNING
  return vec3(.844,.835,.799)+vec3(.166,.116,.063)*warm;
#else
  return vec3(.90,.862,.763) + vec3(.142,.071,.013)*warm;
#endif
}

vec3 sky(vec3 ray) {
  float h = max(0.,ray.y), mu = max(0.,dot(ray,sunDir));
#ifdef MORNING
  vec3 colour = mix(horizon(ray),vec3(.36,.512,.631),1.-exp(-4.5*h));
#else
  vec3 colour = mix(horizon(ray),vec3(.352,.591,.719),1.-exp(-7.7*h));
#endif
  // A high veil of broken cloud with a warm forward-scattering lobe.
  vec2 layer = ray.xz / (h+.055);
  float cloud = fbm(layer*vec2(.83,1.35)+13.);
  colour = mix(colour,vec3(1.,.959,.861),smoothstep(.44,.81,cloud)*smoothstep(.013,.14,h)*.76);
  return colour + vec3(1.,.77,.46)*(.22*pow(mu,10.)+.58*pow(mu,120.)+3.*smoothstep(.99964,.9999,mu));
}

// Four directions of sky visibility baked around the scene. Each tile has
// the same height encoding as the sun map, with a different horizontal shear.
float skyTap(vec2 p, vec2 tile) {
  vec2 uv = (p-uSkyMap.xy)*uSkyMap.z;
  if (max(abs(uv.x),abs(uv.y))>.994) return 1.;
  return texture(uSkyDepth,vec3(.25+.25*uv+.5*tile,.95-vPos.y/1600.-.009));
}
float openness() {
  vec2 p = vPos.xz;
  vec2 d = vec2(vPos.y,0.);
  return .25*(skyTap(p-d,vec2(0)) + skyTap(p+d,vec2(1,0))
            + skyTap(p-d.yx,vec2(0,1)) + skyTap(p+d.yx,vec2(1)));
}

// A soft shoulder rolls the brightest patches into ivory while preserving
// the dark ink. Work in approximately linear light up to this point.
vec3 printLight(vec3 energy) {
#ifdef MORNING
  // Smooth film-like highlight rolloff in linear light. Retain a faint
  // cool skylight response in the deepest timber and fabric shadows.
  vec3 x=max(vec3(0.),energy*.81);
  vec3 mapped=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
  vec3 c=sqrt(max(mapped,vec3(0.)));
  float y=dot(c,vec3(.2126,.7152,.0722));
  return clamp(mix(vec3(y),c,.82)+vec3(.034,.043,.054)*(1.-y),0.,1.);
#else
  vec3 excess = max(energy-.62,vec3(0.));
  return sqrt(clamp(energy-excess+excess/(1.+excess*2.38),.0,1.));
#endif
}

vec3 daylightAt(vec3 pigment, float sun) {
  vec3 V = normalize(uEye-vPos);
  vec3 N = vNrm / max(.0001,length(vNrm));
  // Orient double-sided timber strips toward the viewer.
  if (uMode==18 && vPaintDepth>=0. && dot(V,N)<0.) N=-N;
#ifdef MORNING
  if(uMode==18 && vSurface.z==35. && dot(V,N)<0.) N=-N;
#endif
  float rough, f0;
  surfaceLight(N,pigment,rough,f0);
  float skyLight = openness();
  float hemi = .5+.5*N.y;
  vec3 ambient = mix(vec3(.35,.29,.22),vec3(.411,.572,.83),hemi);
  ambient *= .38+.62*skyLight;
  vec3 amber = vec3(1.39,1.103,.762);
#ifdef MORNING
  vec3 bounce=mix(vec3(.29,.247,.20),vec3(.355,.49,.675),hemi);
  // Reflected river light reaches the underside of the bridge.
  ambient=bounce*(.52+.48*skyLight);
  amber=vec3(1.95,1.54,1.05);
#endif
  float diffuse = max(0.,dot(N,sunDir));
  float rim = pow(1.-clamp(abs(dot(N,V)),0.,1.),3.);
  vec3 H = normalize(V+sunDir);
  float glint = max(dot(N,H),0.);
  vec3 reflected = vec3(0.);
  if (uMode == 0) {
    // Water already contains reflected radiance.
#ifdef MORNING
    return pigment*mix(vec3(.55,.65,.76),vec3(1.),sun)*(.80+.20*skyLight);
#else
    return pigment * mix(vec3(.54,.64,.72),vec3(1.),sun) * (.72+.28*skyLight);
#endif
  }
  bool soft=(uMode==16 || uMode==18) && vPaintDepth<0.;
#ifdef MORNING
  // The imported wooden structures share the signed colour format of
  // the figures. Only skin, garments and fur need wrapped lighting.
  soft=soft && vSurface.z<29.5;
#endif
  if (soft) {
    // Broad, wrapped response on skin and a grazing sheen on cloth.
    diffuse = max(0.,(dot(N,sunDir)+.24)/1.24);
#ifdef MORNING
    ambient += vec3(.084,.073,.059);
    pigment *= vec3(.94,.935,.93);
#else
    ambient += vec3(.226,.189,.143);
#endif
    // Gentle reflected light under the brow and around the folds.
    ambient += vec3(.117,.089,.058)*max(dot(N,V),0.);
    reflected = vec3(.08,.052,.031)*pow(glint,24.) + rim*vec3(.127,.091,.06)*(.3+.7*diffuse);
  } else if (uMode==17 || uMode==22) {
    diffuse = .33+.67*abs(dot(N,sunDir));
    pigment *= vec3(.82,1.02,.94);
#ifdef MORNING
    if(uMode==17 && vSurface.z==30.) {
      pigment*=vec3(.81,.59,.54);
      diffuse=max(0.,dot(N,sunDir));
    }
    if(uMode==17 && vUV.y==1.) {
      pigment*=vec3(.84,.72,.72);
      // Willow leaves transmit the backlight through their thin edges.
      diffuse=.10+.79*abs(dot(N,sunDir));
      reflected=vec3(.09,.116,.035)*pow(max(0.,dot(-V,sunDir)),4.);
    }
#endif
  } else if (uMode==18 || uMode==15 || uMode==3) {
    // Weathered wood is rough on dry surfaces, glossier near the river.
    float wet = 1.-smoothstep(1.,26.,vPos.y);
    reflected = vec3(.105,.077,.052)*pow(glint,mix(14.,68.,wet))*(.5+wet*2.);
#ifdef MORNING
    if(vSurface.z==30.||vSurface.z==31.) {
      pigment*=vec3(.99,.965,.96);
      ambient+=vec3(.112,.129,.131)*(1.-hemi);
    }
#else
    pigment *= vec3(1.02,.957,.87);
#endif
  } else if (uMode==9 && uArch>0 && N.y>.32) {
    pigment *= vec3(.715,.819,.956);
    reflected = vec3(.105,.085,.066)*pow(glint,19.);
  }
  // Cool indirect light in the recesses balances the warm silk source.
  ambient *= vec3(.84,.936,1.15);
#ifdef MORNING
  if (vSurface.z==32.) rough=max(.72,rough);
#endif
  if (rough>0.) {
    reflected=amber*specularBRDF(N,sunDir,V,rough,f0);
    // Broad sky reflection and grazing fibre sheen in open shade.
    float skySpec=skyLight*smoothstep(-.55,.95,reflect(-V,N).y);
    float fresnel=f0+(.55-f0)*rim;
    ambient*=1.-f0;
    vec3 fill=vec3(.43,.59,.78)*skySpec*(1.-rough*.8)*fresnel;
    if (vPaintDepth<0. && vSurface.z>.5 && vSurface.z<1.5) fill+=.065*rim*vec3(1.,.76,.54);
    if (vPaintDepth<0. && vSurface.z>3.5 && vSurface.z<4.5) fill+=vec3(.022)*rim;
    return printLight(pigment*pigment*(ambient+amber*sun*diffuse*(1.-f0))+fill+sun*reflected);
  }
  vec3 albedo = pigment*pigment;
  return printLight(albedo*(ambient+amber*sun*diffuse)+sun*reflected);
}

// A pair of crossing wave trains and smaller capillary ripples. The same
// slope distorts the planar reflection and sets the sun's glitter path.
vec3 riverLight(vec3 wash, float n) {
  vec3 V = normalize(uEye-vPos);
  vec2 p = vPos.xz;
#ifdef MORNING
  // Choppy cross-stream wavelets and a finer layer of capillary ripples.
  // Filter the high frequencies as the projected pixel footprint grows.
  float riverTime=uTime;
  vec2 q=vec2(.84*p.x-.54*p.y,.54*p.x+.84*p.y);
  float aa=1.-smoothstep(1.4,7.,length(fwidth(p)));
  vec2 large=vec2(noise(q*vec2(.024,.059)+riverTime*vec2(.27,.32)),
                  noise(q*vec2(.063,.032)-riverTime*vec2(.12,.46)))-.5;
  vec2 fine=vec2(noise(q*vec2(.15,.39)+riverTime*vec2(.52,1.25)),
                 noise(q*vec2(.27,.13)-riverTime*vec2(.39,.95)))-.5;
  vec2 slope=.24*large+.104*aa*fine;
  vec3 normal=normalize(vec3(slope.x,1.,slope.y));
  vec3 ray=reflect(-V,normal);
  float f=pow(1.-clamp(dot(normal,V),0.,1.),4.);
  vec3 env=mix(horizon(ray),vec3(.49,.624,.71),smoothstep(.0,.6,ray.y));
  if(uReflK>0.) {
    vec2 base=gl_FragCoord.xy/(2.*uViewport);
    vec2 distortion=vec2(slope.x*.069,slope.y*.174);
    vec4 r=texture(uRefl,clamp(base+distortion,.001,.999));
    env=mix(env,r.rgb/max(.001,r.a),r.a*min(1.,uReflK*2.));
  }
  float spec=max(dot(ray,sunDir),0.);
  vec3 bed=mix(vec3(.123,.222,.219),vec3(.279,.359,.313),n);
  vec3 water=mix(bed,env,.195+.755*f);
  return water+vec3(1.,.867,.66)*(.094*pow(spec,16.)+.84*pow(spec,310.))+
         .043*aa*fine.x+.031*large.y;
#else
  float t = uTime;
  float a = dot(p,vec2(.021,.095)) + t*1.68 + n*12.;
  float b = dot(p,vec2(-.103,.042)) - t*1.02 + n*9.;
  vec2 chop = vec2(noise(p*.079+t*.24),noise(p*.097-t*.36))-.5;
  vec2 slope = vec2(.038*sin(b),.052*cos(a)) + .146*chop;
  vec3 N = normalize(vec3(slope.x,1.,slope.y));
  vec3 R = reflect(-V,N);
  float cosV = clamp(dot(V,N),0.,1.);
  float fresnel = .038+.962*pow(1.-cosV,5.);
  vec3 tint = mix(vec3(.173,.334,.324),vec3(.37,.509,.435),n);
  vec3 body = tint*(.73+.56*wash.g) + .16*(wash-vec3(.57,.46,.32));
  vec3 environment = mix(horizon(R),vec3(.476,.693,.787),smoothstep(.0,.62,R.y));
  if (uReflK>0.) {
    vec2 uv = gl_FragCoord.xy/(uViewport*2.) + slope*vec2(.059,.165);
    vec4 r = texture(uRefl,uv);
    environment = mix(environment,r.rgb/max(.001,r.a),r.a*min(1.,uReflK*2.));
  }
  float glint = pow(max(0.,dot(R,sunDir)),220.);
  vec3 result = mix(body,environment,.265+.68*fresnel);
  return result + vec3(1.,.835,.56)*(.51*glint+.11*pow(max(0.,dot(R,sunDir)),12.))
         + .035*sin(a+4.*chop.y);
#endif
}
`;

// A full-screen triangle pair. Interpolating the four camera rays keeps
// clouds fixed to the horizon through changes in pitch, zoom and aspect.
export function drawSky(G,view,aspect) {
  const {pitch,yaw,fov,right} = view;
  const D = Math.tan(fov*.5), c=Math.cos(pitch), s=Math.sin(pitch);
  const ray = (x,y) => [
    -Math.sin(yaw)*(c+D*y*s) + x*right[0]*aspect*D,
    -s+D*y*c,
    Math.cos(yaw)*(c+D*y*s) + x*right[2]*aspect*D
  ];
  G.quad([ray(-1,1),ray(1,1),ray(-1,-1),ray(1,-1)],{mode:19});
}

// Impressions of the city beyond the traced region. Separate rings give
// the rooftops and groves parallax without extending the walking map.
export function buildHorizon(G, [cx,cz], scene, bank, water) {
  const vertices=[], indices=[];
  let seed=518;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const scroll=scene==='city', tau=2*Math.PI;
  function band(low,high,tone,layer) {
    const start=vertices.length/8, n=low.length;
    for(let i=0;i<n;i++) {
      const a=start+2*i, b=start+2*((i+1)%n);
      const value=tone*(.86+.14*random());
      vertices.push(...low[i],value,layer,0,1,0,...high[i],value,layer,0,1,0);
      indices.push(a,b,b+1,a,b+1,a+1);
    }
  }
  for (let layer=0;layer<2;layer++) {
    // The continuous world spans a long strip. Follow both long edges
    // instead of surrounding only the middle of the scroll with silhouettes.
    const count=scroll?172:layer?95:82;
    for(let i=0;i<count;i++) {
      const a=tau*(i+.64*random())/count, c=Math.cos(a), s=Math.sin(a);
      const radius=3120+layer*1520+random()*876;
      const x=scroll ? -1200+Math.floor(i/2)*478+random()*310 : cx+radius*c;
      const z=scroll ? (i%2?4100:-2570)+(i%2?1:-1)*(layer*1270+random()*630) : cz+radius*s;
      if(scroll && (water(x,z) || water(x-240,z) || water(x+240,z))) continue;
      const rural=scene==='road'||scene==='willow'||scroll && x>29000;
      if (scene==='bridge' && z>330 && z<1940 && !layer) continue;
      if (scene==='grain' && z<440) continue;
      const at=(u,h,v)=>scroll?[x+u,bank+h,z+v]:[x-s*u+c*v,bank+h,z+c*u+s*v];
      // Paired rows of hip roofs and occasional multi-storey towers.
      const tiered=!rural && (layer ? i%26===6 : i===28||i===64);
      if (tiered || random()>(rural ? .82 : .43)) {
        let w=tiered?165:113+random()*124, h=0;
        const levels=tiered?5:random()<.17?2:1;
        const ring=(y,r,d,lift=0)=>[[-1,-1],[0,-1],[1,-1],[1,0],[1,1],[0,1],[-1,1],[-1,0]]
          .map(([u,v])=>at(u*r,y+Math.abs(u*v)*lift,v*d));
        for(let k=0;k<levels;k++) {
          const d=w*(tiered ? .84 : .63), top=h+(tiered?101-k*7:110+random()*60);
          band(ring(h-12,w*.73,d*.72),ring(top,w*.73,d*.72),.71,layer);
          band(ring(top-10,w,d,31),ring(top,w,d,31),1,layer);
          band(ring(top,w,d,31),ring(top+24,w*.61,d*.59,8),.96,layer);
          band(ring(top+24,w*.61,d*.59,8),ring(top+65,w*(tiered ? .08 : .55),3,3),.89,layer);
          h=top+25; w*=.874;
        }
        if(tiered) band(ring(h+18,8,8),ring(h+124,1,1),1,layer);
      }
      if (!tiered) for(let j=0;j<3;j++) {
        const u=(random()-.5)*456, v=random()*141-123, h=105+random()*269;
        const r=h*(.17+.25*random());
        const crown=(y,w)=>Array.from({length:10},(_,k)=>{
          const f=tau*k/10, q=w*(.76+.42*random());
          return at(u+q*Math.cos(f),y+w*.24*random(),v+q*Math.sin(f));
        });
        band(crown(0,8),crown(.79*h,5),.75,layer);
        const mid=crown(.76*h,r);
        band(crown(.46*h,r*.57),mid,.9,layer);
        band(mid,crown(h,r*.47),.83,layer);
        for(let k=0;k<5;k++) {
          const f=k*tau/5, q=r*(.68+.23*random());
          const ux=u+q*Math.cos(f), vz=v+q*Math.sin(f), y=h*(.74+.21*random());
          const edge=(b,l)=>Array.from({length:6},(_,i)=>
            at(ux+l*Math.cos(tau*i/6),b+l*.37*random(),vz+l*Math.sin(tau*i/6)));
          const m=edge(y,r*.49);
          band(edge(y-.39*r,.17*r),m,.86,layer);
          band(m,edge(y+.39*r,.21*r),.79,layer);
        }
      }
    }
  }
  return G.mesh(vertices,indices);
}
