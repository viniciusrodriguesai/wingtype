attribute vec4 detail;
attribute vec3 seam;
attribute vec4 origin, trait, dye;
uniform float time, scatter, variation, uniformSize, pulse;
uniform vec3 touch, heroCenter, creaseA, creaseB;
uniform bool hero;
varying vec3 world, bary, local;
varying vec4 paper;
varying float tint;

mat2 spin(float a){
  float s=sin(a),c=cos(a);
  return mat2(c,s,-s,c);
}
float flex(float t) {
  float phase=t*trait.w*2.38+trait.z;
  float wave=0.5+0.5*cos(phase);
  float dist=length(origin.xyz-heroCenter);
  float intro=t-dist*.072;
  float start=hero?1.-smoothstep(.02,.89,t):exp(-dist*.16)*exp(-13.*(intro-.63)*(intro-.63))*smoothstep(.05,.45,intro);
  float dt=t-pulse-length(origin.xyz-touch)*.038;
  float tap=exp(-length(origin.xyz-touch)*.053)*exp(-13.*(dt-.44)*(dt-.44));
  return .03 + (hero?.28:.24)*wave*wave*wave*smoothstep(.6,1.9,t) + .37*start + .53*tap;
}
void main(){
  vec3 p=position;
  float side=detail.x;
  if(side!=0.){
    p.x=abs(p.x);
    float d=variation*dye.z;
    if(abs(p.y)>.57) p.xy=vec2(.052,0.)+(p.xy-vec2(.052,0.))*(1.+vec2(1.,-1.)*d*sign(p.y));
    if(detail.z>0.) {
      vec3 axis=normalize(creaseB-creaseA);
      vec3 v=p-creaseA;
      float a=.147+flex(time-.13)*.52;
      p=creaseA+v*cos(a)+cross(axis,v)*sin(a)+axis*dot(axis,v)*(1.-cos(a));
    }
    p.x-=.052;
    p.xz=spin(flex(time))*p.xz;
    float size=mix(mix(1.80,1.18,dye.x),uniformSize,step(.01,uniformSize));
    p*=size;
    p.x=(p.x+.052)*side;
  }
  p.xy=spin(trait.y)*p.xy;
  p.xz=spin(-.78539816+trait.x)*p.xz;
  float a=trait.z+time*.48;
  vec3 drift=vec3(cos(a),sin(trait.z*7.+time*.66),sin(a))*(4.+8.*dye.w);
  world=p+origin.xyz+drift*scatter;
  bary=seam;
  local=position;
  paper=detail;
  tint=dye.y;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
