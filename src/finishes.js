// Both the study viewer and daylight renderer use these rest-space finishes.
// Baked pigments carry the short-range occlusion from Blender. The four
// repeating maps carry tangent slopes, roughness and a pigment multiplier.
export const detailShader=`
float fineHash(vec2 p){
  vec3 k=fract(p.xyx*vec3(.1031,.1030,.0973));
  k+=dot(k,k.yzx+33.33);
  return fract((k.x+k.y)*k.z);
}
float fineNoise(vec2 p){
  vec2 a=floor(p),t=fract(p);
  t=t*t*(3.-2.*t);
  return mix(mix(fineHash(a),fineHash(a+vec2(1,0)),t.x),
             mix(fineHash(a+vec2(0,1)),fineHash(a+1.),t.x),t.y)-.5;
}
void studyFinish(float kind,vec3 p,inout vec3 N,inout vec3 color,out float rough,out float f0) {
  int k=int(kind+.5);
  rough=.67; f0=.022;
  vec2 q=vec2(p.x+.74*p.z,p.y+.38*p.z);
  if(k==24){rough=.23; f0=.037;return;}
  if(k==29 || k==34){
    rough=(k==29?.39:.27)+.087*fineNoise(q*1.51);
    f0=k==29?.14:.048;
    color*=1.+.12*fineNoise(q*.63);
    return;
  }
  if(k==22 || k==23){
    vec2 skin=vec2(p.z+.39*p.x,p.y-.12*p.x);
    vec2 fine=skin*(k==22?10.:5.);
    float aa=1.-smoothstep(.7,2.,length(fwidth(fine)));
    float pore=fineNoise(fine)*aa;
    float blush=fineNoise(skin*1.78)+.54*fineNoise(skin*.59);
    color*=1.+blush*vec3(.043,.064,.089)+.062*pore;
    N=normalize(N+vec3(-pore,.8*pore,aa*fineNoise(fine+4.))*(k==22?.037:.11));
    rough=(k==22?.54:.47)+.13*pore+.066*blush;
    f0=.027;
    return;
  }
  if(k==26 || k==27 || k==28){
    // Short hair follows the barrel and turns down along the legs and face.
    float drop=k==26?1.-smoothstep(29.,49.,p.y):1.;
    if(k==26)drop=max(drop,smoothstep(48.,72.,p.x)*.62);
    vec2 a=normalize(mix(vec2(1.,.32),vec2(.07,1.),drop));
    vec2 b=vec2(-a.y,a.x);
    vec2 uv=vec2(dot(a,q),dot(b,q));
    uv.y+=.26*fineNoise(q*.33)+.075*sin(uv.x*1.97);
    vec2 strand=uv*(k==27?vec2(.55,5.7):vec2(1.6,11.));
    float aa=1.-smoothstep(.62,3.1,length(fwidth(strand)));
    float tuft=fineNoise(strand*.35);
    float fibre=(fineNoise(strand)+.46*fineNoise(strand*1.96))*aa;
    float mottling=fineNoise(q*.125)+.48*fineNoise(q*.31);
    color*=1.+.148*mottling+.168*tuft+.29*fibre;
    float fuzz=k==27?.15:.092;
    N=normalize(N+fuzz*(tuft+fibre)*vec3(b,.47));
    rough=(k==27?.78:k==26?.52:.43)+.086*tuft;
    f0=k==28?.032:.023;
    return;
  }
  vec4 texel;
  vec2 uv;
  float strength=.48,contrast=.75;
  if(k==30 || k==31){
    uv=vec2(p.x+p.z,p.y+.08*p.z);
    if(k==30)uv=uv.yx;
    uv/=vec2(137.,49.);
    texel=texture(uWood,uv);
    contrast=.92;
  }else if(k==32){
    uv=vec2(p.x*.85+p.z*.34,p.y+p.z*.87)/vec2(107.,124.);
    texel=texture(uTile,uv);
    float row=fract((p.y+.09*p.z)*.092);
    float line=(1.-smoothstep(.015,.115,row))*(1.-smoothstep(.04,.29,fwidth(p.y)*.092));
    color*=1.-.16*line+.11*fineNoise(q*.164);
  }else if(k==33){
    uv=vec2(p.x+.74*p.z,p.y+.19*p.z)/116.;
    texel=texture(uStone,uv);
    contrast=.91;
  }else{
    uv=q/(k>=35?26.:k==25?5.7:7.4);
    if(k==25){
      vec2 hat=p.xz-vec2(1.45,.2);
      uv=vec2(atan(hat.y,hat.x)*2.865,length(hat)*.32);
    }
    texel=texture(uLinen,uv);
    float weft=fineNoise(q*vec2(.51,6.));
    color*=1.+weft*.072;
    strength=.56;
  }
  N=mappedNormal(N,uv,(texel.rg*2.-1.)*strength);
  rough=clamp(texel.b,.38,.93);
  color*=clamp(1.+(texel.a-.5)*contrast,.54,1.38);
  if(k==36) color=mix(color,vec3(1.,.77,.44),.57);
}
`;
