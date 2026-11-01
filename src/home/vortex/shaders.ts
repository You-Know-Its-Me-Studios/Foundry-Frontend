import { STRANDS } from "./profile";

const shared = `
uniform float uTime;
uniform float uFocus;
uniform float uPixelRatio;
uniform vec2 uResolution;
uniform vec2 uOffset;
uniform vec3 uPointer;
uniform vec4 uPulses[6];
vec3 disturb(vec3 p) {
  float local = exp(-pow((p.y-uPointer.y)/.12,2.0)-pow((p.x-uPointer.x)/.38,2.0))*uPointer.z;
  float wave = 0.0;
  for(int i=0;i<6;i++) {
    float age=uTime-uPulses[i].y;
    if(age>=0.0) wave+=exp(-pow((abs(p.y-uPulses[i].x)-age*.18)/.055,2.0))*exp(-age*.8)*uPulses[i].z;
  }
  p.xz*=1.0+.12*local+.075*wave;
  return p;
}
vec3 place(vec4 path,float phase,float seed) {
  float activity=exp(-pow((path.y-uFocus)/.075,2.0));
  float angle=path.z+phase+uTime*.055+sin(path.y*26.0+uTime*2.0)*.025*activity;
  float wobble=sin(path.y*12.0+phase*3.0+uTime*.3)*.006*path.y;
  float r=path.x+wobble+sin(uTime*2.0+phase*2.0)*.004*activity;
  return disturb(vec3(cos(angle)*r,path.y+seed*.006*path.y,sin(angle)*r));
}
vec4 projectPoint(vec3 p) {
  vec4 clip=projectionMatrix*modelViewMatrix*vec4(p,1.0);
  clip.xy+=uOffset*clip.w;
  return clip;
}
`;
export const ribbonVertex = `
uniform sampler2D uPath;
in vec3 aSample;
in vec2 aSeed;
out float vSide;
out float vFront;
out float vHeight;
out float vFlow;
out float vBlur;
out float vGroundFade;
${shared}
vec4 curve(int sampleIndex) { return texelFetch(uPath,ivec2(clamp(sampleIndex,0,640),0),0); }
void main() {
  int sampleIndex=int(aSample.x);
  vec3 p=place(curve(sampleIndex),aSeed.x,aSeed.y);
  vec4 center=projectPoint(p);
  vec4 before=projectPoint(place(curve(sampleIndex-1),aSeed.x,aSeed.y));
  vec4 after=projectPoint(place(curve(sampleIndex+1),aSeed.x,aSeed.y));
  vec2 direction=normalize((after.xy/after.w-before.xy/before.w)*uResolution+vec2(.00001,0.0));
  vec2 normal=vec2(-direction.y,direction.x);
  float facing=clamp(.5+.5*p.z/max(length(p.xz),.001),0.0,1.0);
  float blur=1.0+1.7*pow(1.0-facing,2.0);
  center.xy+=normal*aSample.y*7.0*uPixelRatio/uResolution*2.0*center.w;
  gl_Position=center;
  vSide=aSample.y;
  vFront=facing;
  vHeight=p.y;
  vFlow=curve(sampleIndex).w+aSeed.y;
  vBlur=blur;
  vGroundFade=mix(1.0,1.0-.94*smoothstep(.28,1.65,curve(sampleIndex).x),1.0-smoothstep(.015,.1,p.y));
}
`;
export const ribbonFragment = `
precision highp float;
uniform float uTime;
uniform float uFocus;
in float vSide;
in float vFront;
in float vHeight;
in float vFlow;
in float vBlur;
in float vGroundFade;
out vec4 outColor;
void main() {
  float distance=abs(vSide)*7.0;
  float core=exp(-pow(distance/(.38*vBlur),2.0));
  float halo=exp(-distance/(1.0*vBlur))*.075;
  float front=mix(.09,.9,pow(vFront,1.4));
  float organized=1.0-smoothstep(.05,.9,vHeight);
  float flow=.62+.38*pow(.5+.5*sin(vFlow*34.0+uTime*(1.1+organized*.4)),4.0);
  float focus=exp(-pow((vHeight-uFocus)/.065,2.0));
  vec3 color=mix(vec3(.66,.69,.72),vec3(1.0,.64,.055),focus);
  float energy=(core+halo)*front*flow*(1.0+focus*1.8)*vGroundFade;
  outColor=vec4(color*energy,energy);
}
`;
export const dustVertex = `
uniform sampler2D uTravel;
in vec4 aDust;
out float vHeight;
out float vStrength;
${shared}
vec4 travel(float t) {
  float at=clamp(t,0.0,1.0)*1023.0;
  int low=int(floor(at));
  return mix(texelFetch(uTravel,ivec2(low,0),0),texelFetch(uTravel,ivec2(min(low+1,1023),0),0),fract(at));
}
void main() {
  // Every particle joins and progresses along the path; none are dropped at a stage.
  vec4 path=travel(1.0-fract(aDust.x+uTime*.028));
  float phase=floor(aDust.y*${STRANDS}.0)/${STRANDS}.0*6.2831853;
  float disorder=path.y*path.y;
  phase+=sin(aDust.z*31.0+uTime*.3)*.14*disorder;
  path.x*=1.0+aDust.z*.22*disorder;
  vec3 p=place(path,phase,aDust.w);
  vec4 clip=projectPoint(p);
  gl_Position=clip;
  gl_PointSize=(1.1+aDust.w*1.7)*uPixelRatio*clamp(3.2/clip.w,.65,1.6);
  vHeight=p.y;
  float groundFade=mix(1.0,1.0-.94*smoothstep(.28,1.65,path.x),1.0-smoothstep(.015,.1,p.y));
  vStrength=(.12+.65*pow(aDust.z,3.0))*groundFade;
}
`;
export const dustFragment = `
precision highp float;
uniform float uFocus;
in float vHeight;
in float vStrength;
out vec4 outColor;
void main() {
  float distance=length(gl_PointCoord-.5)*2.0;
  if(distance>1.0) discard;
  float focus=exp(-pow((vHeight-uFocus)/.075,2.0));
  float energy=exp(-distance*distance*4.5)*vStrength*(1.0+focus*2.0);
  outColor=vec4(mix(vec3(.7,.74,.78),vec3(1.0,.63,.05),focus)*energy,energy);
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
