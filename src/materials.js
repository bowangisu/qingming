import { detailShader } from './finishes.js';
// Four dielectric surfaces. Texture coordinates are in the rest frame so
// grain follows the hull, and cloth follows the bones as each joint turns.
export const surfaceTools = `
uniform sampler2D uWood, uStone, uTile, uLinen;


// Build a tangent frame from the actual UV gradients, including mirrored
// patches. Collapsed UVs (caps, undersides) retain the geometric normal.
vec3 mappedNormal(vec3 N, vec2 uv, vec2 xy) {
  vec3 a=dFdx(vPos), b=dFdy(vPos);
  vec2 du=dFdx(uv), dv=dFdy(uv);
  vec3 t=a*dv.y-b*du.y, bitangent=b*du.x-a*dv.x;
  float orientation=sign(du.x*dv.y-du.y*dv.x);
  t-=dot(t,N)*N;
  t*=orientation*inversesqrt(max(1e-18,dot(t,t)));
  vec3 B=cross(N,t)*sign(dot(cross(N,t),bitangent)*orientation);
  return normalize(N*sqrt(max(.05,1.-dot(xy,xy)))+t*xy.x+B*xy.y);
}

// GGX distribution, correlated Smith visibility and Schlick Fresnel.
// The direct radiance below uses the same irradiance units as diffuse.
vec3 specularBRDF(vec3 N, vec3 L, vec3 V, float rough, float f0) {
  vec3 H=normalize(V+L);
  float nv=clamp(dot(N,V),.015,1.), nl=clamp(dot(N,L),0.,1.);
  float nh=clamp(dot(N,H),0.,1.), vh=clamp(dot(V,H),0.,1.);
  float a2=pow(rough,4.);
  float f=mix(f0,1.,pow(1.-vh,5.));
  float denom=nh*nh*(a2-1.)+1.;
  float d=a2/(denom*denom);
  float g=.5/max(.001,nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2));
  return vec3(f*d*g*nl);
}

${detailShader}
`;
export const materials = `
in vec3 vRest;
in vec4 vSurface;
${surfaceTools}
void surfaceLight(inout vec3 N,inout vec3 pigment,out float rough,out float f0) {
  rough=0.; f0=.036;
  vec2 uv;
  vec4 map;
  float bump=1., contrast=1.;
  bool person=(uMode==16 || uMode==18) && vPaintDepth<0.;
#ifdef STUDY_DETAIL
  if (person && vSurface.z>19.5) {
    studyFinish(vSurface.z,vRest,N,pigment,rough,f0);
    return;
  }
#endif
  if (person && vSurface.z>5.5) {
    // Fine directional hair over a broader mottled undercoat. Rest-space
    // sampling keeps the pattern attached to a moving shoulder or fetlock.
    vec2 p=vec2(vRest.x+.47*vRest.z,vRest.y+.63*vRest.z);
    bool longHair=vSurface.z>6.5;
    vec2 strand=longHair ? vec2(p.x*4.7,p.y*.52) : vec2(p.x*.53,(p.y-.36*p.x)*4.2);
    float fleck=noise(strand+noise(p*.31)*2.)-.5;
    float detail=1.-smoothstep(.55,2.5,length(fwidth(strand)));
    float patchiness=noise(p*.135)-.5;
    pigment*=1.+.15*patchiness+detail*fleck*(longHair?.28:.21);
    N=normalize(N+vec3(.12,.08,-.07)*fleck*detail);
    rough=longHair?.78:.56;
    f0=.019;
    return;
  }
  if (person && vSurface.z>1.5 && vSurface.z<4.5) {
    // Facial shading is independent of the garment's weave.
    rough=vSurface.z<2.5 ? .55 : vSurface.z<3.5 ? .71 : .32;
    f0=vSurface.z<2.5 ? .024 : .018;
    return;
  }
  if ((person && vSurface.z<1.5) || (uMode==9 && uArch==5)) {
    uv=person ? vSurface.xy/vec2(9.,9.) : vPos.xz/55.;
    map=texture(uLinen,uv);
    bump=.51;
    contrast=.72;
    f0=.021;
  } else if (uMode==9 && uArch==3) {
    uv=abs(N.y)>.9 ? vPos.xz/208. :
      vec2(dot(vPos.xz,normalize(vec2(-N.z,N.x))),vPos.y-uArchY.x)/144.;
    map=texture(uStone,uv);
    pigment*=mix(vec3(.79,.865,.94),vec3(1.04,.99,.9),smoothstep(.32,.67,map.a));
    // A damp, stained footing.
    float damp=1.-smoothstep(0.,65.,vPos.y-uArchY.x+noise(vPos.xz*.032)*32.);
    pigment*=1.-.26*damp;
    map.b-=.21*damp;
  } else if (uMode==9 && (uArch==1 || uArch==2) && N.y>.3) {
    vec3 down=normalize(vec3(.0001,-1.,0.)+N*N.y);
    uv=vec2(dot(vPos,cross(N,down))/104.,dot(vPos,down)/114.);
    map=texture(uTile,uv);
    pigment*=mix(vec3(.76,.87,.94),vec3(1.05,1.04,1.02),smoothstep(.22,.8,map.a));
    contrast=.83;
  } else if (uMode==15 || uMode==18 || uMode==3 || uMode==2 || uMode==10 ||
             (uMode==9 && uArch==6) || (person && vSurface.z>4.5)) {
    if (uMode==15) uv=vSurface.xy;
    else if (uMode==3 && N.y>.5) uv=vec2(vUV.y*260.+floor(vUV.x*512./18.)*43.,vUV.x*512.);
    else if (uMode==3) uv=vUV*vec2(1500.,215.);
    else if (uMode==2) uv=vec2(vUV.x,vPos.y);
    else if (uMode==10) uv=vec2(vPos.y,vPos.x+vPos.z);
    else if (person) uv=vSurface.yx*2.;
    else uv=vec2(vRest.x+.21*vRest.z,vRest.y+.83*vRest.z);
    uv/=vec2(217.,68.);
    map=texture(uWood,uv);
    float wet=1.-smoothstep(2.,33.,vPos.y);
    map.b-=.24*wet;
    pigment*=1.-.13*wet;
    contrast=.87;
  } else return;
  rough=clamp(map.b,.32,.97);
  N=mappedNormal(N,uv,bump*(2.*map.rg-1.));
  pigment*=clamp(1.+(map.a-.5)*contrast,.49,1.38);
}
`;
