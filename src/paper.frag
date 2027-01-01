uniform bool hero;
uniform vec3 dark, middle, light, key, heroCenter;
uniform float scatter;
uniform sampler2D grain;
varying vec3 world, bary, local;
varying vec4 paper;
varying float tint;

void main(){
  vec3 n=normalize(cross(dFdx(world),dFdy(world)));
  vec3 lamp=normalize(key);
  float incidence=dot(n,lamp);
  float warm=max(incidence,0.);
  float fill=max(0.,dot(n,normalize(vec3(-.5,.45,1.))));
  float back=max(0.,-incidence);
  vec3 lighting=vec3(.64,.598,.603)+vec3(.54,.476,.405)*warm+vec3(.08,.11,.16)*fill+vec3(.16,.13,.105)*back;
  vec3 base=mix(mix(dark,middle,smoothstep(.0,.53,tint)),light,smoothstep(.53,1.,tint));
  if(hero)base=vec3(1.,.957,.832);
  if(!gl_FrontFacing)base=mix(base,vec3(1.,.921,.784),.21);
  float scale=length(fwidth(local.xy));
  float fine=1.-smoothstep(.009,.07,scale);
  float fiber=texture2D(grain,local.xy*1.38).r-.5;
  float hinge=1.-smoothstep(.04,.25,abs(local.x));
  float shade=paper.x==0.?1.:1.-.26*hinge;
  if(hero && local.y<0. && paper.x!=0.){
    // Contact shade under the overhanging forewing.
    float distanceToFlap=abs(local.x)*.47+local.y-.023;
    if(distanceToFlap<0.) shade*=1.-.27*exp(29.*distanceToFlap);
  }
  if(hero && paper.x<0. && local.y>0.){
    float red=abs(local.y+.483*(local.x+.052)-.008);
    base=mix(base,vec3(.81,.105,.047),(1.-smoothstep(.008,.009+scale,red))*min(1.,.036/scale));
  }
  float ridge=min(bary.x,min(bary.y,bary.z));
  float border=(1.-smoothstep(0.,.036,ridge))*fine;
  vec3 color=base*lighting*shade*paper.y;
  color+=(fiber*.31+.034*border)*fine;
  if(paper.w>0.)color=mix(color,vec3(.95,.79,.59),.53);
  float depth=clamp((viewMatrix*vec4(world,0.)).z*.009,-.62,.58);
  color*=hero?.966:.91+depth*.284;
  // A soft contrast adjustment on the paper behind the ivory. Use camera
  // axes for distance only. No fragment is discarded or drawn over another.
  vec3 delta=(viewMatrix*vec4(world-heroCenter,0.)).xyz;
  float wide=smoothstep(.04,.22,scale);
  if(!hero){
    float nearMark=1.-smoothstep(.55,3.45,length(delta.xy));
    float behind=smoothstep(0.,1.,-delta.z);
    float strength=nearMark*behind*(1.-smoothstep(0.,.16,abs(scatter)));
    color*=1.-strength*(.25+.24*wide);
  }else{
    color=mix(color,vec3(1.,.98,.907),.66*wide);
  }
  gl_FragColor=vec4(color,1.);
}
