import { FLOOR_STRANDS, FLOOR_FRACTION, TOP } from "./profile";

const selection = `
uniform vec4 uBandHeights;
uniform vec4 uBandWidths;
uniform vec4 uFocus;
uniform float uBandEnabled;
float bandAt(float height) {
  vec4 gap=(vec4(height)-uBandHeights)/max(uBandWidths,vec4(.001));
  return uBandEnabled*clamp(dot(uFocus,exp(-gap*gap)),0.0,1.0)*smoothstep(.1,.12,height);
}
`;
const shared = `
uniform float uTime;
uniform float uFloor;
uniform float uWallHover;
uniform float uWallStretch;
uniform float uPixelRatio;
uniform vec2 uResolution;
uniform vec2 uOffset;
uniform vec3 uPointer;
uniform vec4 uPulses[6];
${selection}
vec3 disturb(vec3 p) {
  if(uFloor>.5) {
    float local=exp(-pow((p.y-uPointer.y)/.12,2.0)-pow((p.x-uPointer.x)/.38,2.0))*uPointer.z;
    float wave=0.0;
    for(int i=0;i<6;i++) {
      float age=uTime-uPulses[i].y;
      if(age>=0.0) wave+=exp(-pow((abs(p.y-uPulses[i].x)-age*.18)/.055,2.0))*exp(-age*.8)*uPulses[i].z;
    }
    p.xz*=1.0+.12*local+.075*wave;
    return p;
  }
  float swell=.15*uWallHover*exp(-pow((p.y-uPointer.y)/.17,2.0));
  for(int i=0;i<6;i++) {
    float age=uTime-uPulses[i].y;
    if(age>=0.0&&age<7.0) {
      float q=(p.y-uPulses[i].x-.3*age)/.2;
      swell+=.15*uPulses[i].z*smoothstep(0.0,.45,age)*exp(-age/1.8)*exp(-q*q);
    }
  }
  p.xz*=1.0+swell*smoothstep(.1,.2,p.y);
  return p;
}
vec4 projectPoint(vec3 p) {
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.0);
  clip.xy+=uOffset*clip.w;
  return clip;
}
`;
export const ribbonVertex = `
uniform sampler2D uPath;
uniform sampler2D uLight;
uniform float uLightHead;
in vec3 aSample;
in vec4 aSeed;
in float aJoin;
out float vSide;
out float vFront;
out float vHeight;
out float vFlow;
out float vBlur;
out float vGroundFade;
out float vDist;
out float vCore;
out float vHalo;
out float vGain;
out vec3 vColor;
${shared}
vec4 curve(int index) { return texelFetch(uPath,ivec2(clamp(index,0,640),0),0); }
vec3 place(vec4 c) {
  if(uFloor>.5) {
    float angle=c.z+aSeed.x+uTime*.055;
    float r=c.x+sin(c.y*12.0+aSeed.x*3.0+uTime*.3)*.006*c.y;
    return disturb(vec3(cos(angle)*r,c.y+aSeed.y*.006*c.y,sin(angle)*r));
  }
  float join=smoothstep(.1,.23,c.y);
  float phase=aJoin+atan(sin(aSeed.x-aJoin),cos(aSeed.x-aJoin))*join;
  float angle=c.z+phase+uTime*mix(.055,.12,join)+(c.z-9.04100955)*aSeed.w*join;
  float radius=c.x*(1.0+aSeed.z*join);
  return disturb(vec3(cos(angle)*radius,.1+(c.y-.1)*uWallStretch,sin(angle)*radius));
}
float lightAt(float progress) {
  float at=min(uLightHead-(1.0-progress)*240.0,floor(uLightHead));
  float low=floor(at);
  int row=int(aSample.z);
  float before=texelFetch(uLight,ivec2(int(mod(low,248.0)),row),0).x;
  float after=texelFetch(uLight,ivec2(int(mod(low+1.0,248.0)),row),0).x;
  return mix(before,after,fract(at));
}
void main() {
  int index=int(aSample.x);
  vec4 c=curve(index);
  vec3 p=place(c);
  vec4 center=projectPoint(p);
  vec4 before=projectPoint(place(curve(index-1)));
  vec4 after=projectPoint(place(curve(index+1)));
  vec2 direction=normalize((after.xy/after.w-before.xy/before.w)*uResolution+vec2(.00001,0.0));
  vec2 normal=vec2(-direction.y,direction.x);
  float radial=max(length(p.xz),.001);
  float facing=clamp(.5+.5*p.z/radial,0.0,1.0);
  float blur=1.0+1.8*(1.0-facing)*(1.0-facing);
  vSide=aSample.y; vFront=facing; vHeight=p.y; vFlow=c.w+aSeed.y;
  vBlur=1.0+1.7*pow(1.0-facing,2.0);
  vGroundFade=mix(1.0,1.0-.94*smoothstep(.28,1.65,c.x),1.0-smoothstep(.015,.1,p.y));
  vCore=.5*uPixelRatio*mix(.5,1.0,facing)*blur;
  vHalo=uPixelRatio*mix(.6,1.0,facing)*sqrt(blur);
  float reach=uFloor>.5 ? 7.0*uPixelRatio : max(vCore*2.4,vHalo*2.2)+1.5;
  vDist=aSample.y*reach;
  float sideways=1.0-abs(p.z)/radial;
  float limb=1.0+1.6*pow(sideways,3.0);
  float band=bandAt(p.y);
  float rise=smoothstep(.1,${TOP.toFixed(2)}*.85,p.y);
  vec3 neutral=vec3(mix(.25,.9,rise));
  vColor=mix(neutral,vec3(1.0,.53,.015),band);
  vGain=.352*(.12+lightAt(c.w))*mix(.4,1.0,facing)*limb/blur*(1.0+band*1.6);
  center.xy+=normal*aSample.y*reach/uResolution*2.0*center.w;
  gl_Position=center;
}
`;
export const ribbonFragment = `
precision highp float;
uniform float uTime;
uniform float uFloor;
in float vSide;
in float vFront;
in float vHeight;
in float vFlow;
in float vBlur;
in float vGroundFade;
in float vDist;
in float vCore;
in float vHalo;
in float vGain;
in vec3 vColor;
out vec4 outColor;
void main() {
  if(uFloor>.5) {
    float distance=abs(vSide)*7.0;
    float core=exp(-pow(distance/(.38*vBlur),2.0));
    float halo=exp(-distance/vBlur)*.075;
    float front=mix(.09,.9,pow(vFront,1.4));
    float organized=1.0-smoothstep(.05,.9,vHeight);
    float flow=.62+.38*pow(.5+.5*sin(vFlow*34.0+uTime*(1.1+organized*.4)),4.0);
    float energy=(core+halo)*front*flow*vGroundFade;
    outColor=vec4(vec3(.66,.69,.72)*energy,energy);
  } else {
    float core=exp(-pow(vDist/max(vCore,.55),2.0))*min(vCore/.55,1.0);
    float halo=exp(-pow(vDist/max(vHalo,.5),2.0))*.1;
    float energy=(core+halo)*vGain;
    outColor=vec4(vColor*energy,energy);
  }
}
`;
export const dustVertex = `
uniform sampler2D uTravel;
in vec4 aDust;
out float vStrength;
out vec3 vColor;
${shared}
vec4 travel(float t) {
  float at=clamp(t,0.0,1.0)*1023.0;
  int low=int(floor(at));
  return mix(texelFetch(uTravel,ivec2(low,0),0),texelFetch(uTravel,ivec2(min(low+1,1023),0),0),fract(at));
}
void main() {
  vec3 p;
  if(uFloor>.5) {
    float t=1.0-fract(aDust.x+uTime*.028);
    vec4 path=travel(t);
    float phase=floor(aDust.y*${FLOOR_STRANDS}.0)/${FLOOR_STRANDS}.0*6.2831853;
    float disorder=path.y*path.y;
    phase+=sin(aDust.z*31.0+uTime*.3)*.14*disorder;
    path.x*=1.0+aDust.z*.22*disorder;
    float angle=path.z+phase+uTime*.055;
    float r=path.x+sin(path.y*12.0+phase*3.0+uTime*.3)*.006*path.y;
    p=disturb(vec3(cos(angle)*r,path.y+aDust.w*.006*path.y,sin(angle)*r));
    float ground=mix(1.0,1.0-.94*smoothstep(.28,1.65,path.x),1.0-smoothstep(.015,.1,p.y));
    vStrength=(.12+.65*pow(aDust.z,3.0))*ground*step(t,${FLOOR_FRACTION.toFixed(10)});
    vColor=vec3(.7,.74,.78);
    vec4 clip=projectPoint(p);
    gl_Position=clip;
    gl_PointSize=(1.1+aDust.w*1.7)*uPixelRatio*clamp(3.2/clip.w,.65,1.6);
  } else {
    float t=fract(aDust.x-uTime*.055*(.25+.2*aDust.z));
    vec4 path=travel(t);
    float joining=smoothstep(.1,.5,path.y);
    float spread=mix(.07,.2+2.8*pow(aDust.z,2.0),step(.64,aDust.w))*joining;
    float radius=path.x*(1.0+spread);
    float angle=path.z+aDust.y*6.2831853+uTime*.12;
    p=disturb(vec3(cos(angle)*radius,.1+(path.y-.1)*uWallStretch,sin(angle)*radius));
    float facing=clamp(.5+.5*p.z/max(length(p.xz),.001),0.0,1.0);
    float twinkle=.3+.7*pow(.5+.5*sin(uTime*(1.2+2.4*aDust.z)+aDust.w*71.0),3.0);
    float fade=smoothstep(0.0,.03,t)*(1.0-smoothstep(.96,1.0,t));
    float band=bandAt(p.y);
    vColor=mix(vec3(.8),vec3(1.0,.53,.015),band);
    vStrength=.55*twinkle*fade*mix(.4,1.0,facing)*(1.0+band*1.4);
    gl_Position=projectPoint(p);
    gl_PointSize=3.75*uPixelRatio*mix(.7,1.3,fract(aDust.w*7.3));
  }
}
`;
export const dustFragment = `
precision highp float;
in float vStrength;
in vec3 vColor;
out vec4 outColor;
void main() {
  float distance=length(gl_PointCoord-.5)*2.0;
  if(distance>1.0) discard;
  float energy=exp(-distance*distance*4.5)*vStrength;
  outColor=vec4(vColor*energy,energy);
}
`;
export const screenVertex = `
out vec2 vUv;
void main() { vUv=uv; gl_Position=vec4(position.xy,0.0,1.0); }
`;
export const downsampleFragment = `
precision highp float;
uniform sampler2D uSource;
uniform vec2 uTexel;
in vec2 vUv;
out vec4 outColor;
void main() {
  vec3 c=texture(uSource,vUv).rgb*.25;
  c+=texture(uSource,vUv+uTexel*vec2(1.0,1.0)).rgb*.1875;
  c+=texture(uSource,vUv+uTexel*vec2(-1.0,1.0)).rgb*.1875;
  c+=texture(uSource,vUv+uTexel*vec2(1.0,-1.0)).rgb*.1875;
  c+=texture(uSource,vUv-uTexel).rgb*.1875;
  outColor=vec4(c,1.0);
}
`;
export const blurFragment = `
precision highp float;
uniform sampler2D uSource;
uniform vec2 uDirection;
in vec2 vUv;
out vec4 outColor;
void main() {
  vec3 c=texture(uSource,vUv).rgb*.227027;
  c+=(texture(uSource,vUv+uDirection*1.384615).rgb+texture(uSource,vUv-uDirection*1.384615).rgb)*.316216;
  c+=(texture(uSource,vUv+uDirection*3.230769).rgb+texture(uSource,vUv-uDirection*3.230769).rgb)*.070270;
  outColor=vec4(c,1.0);
}
`;
export const compositeFragment = `
precision highp float;
uniform sampler2D uScene;
uniform sampler2D uBloom0;
uniform sampler2D uBloom1;
uniform sampler2D uBloom2;
uniform sampler2D uBloom3;
in vec2 vUv;
out vec4 outColor;
void main() {
  vec3 glow=texture(uBloom0,vUv).rgb*.5+texture(uBloom1,vUv).rgb*.4+texture(uBloom2,vUv).rgb*.3+texture(uBloom3,vUv).rgb*.2;
  vec3 energy=texture(uScene,vUv).rgb+glow*.38;
  vec3 color=1.0-exp(-energy*.82);
  color=pow(clamp(color,0.0,1.0),vec3(1.0/2.2));
  outColor=vec4(vec3(.035)+color*.965,1.0);
}
`;
