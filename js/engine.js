/* ================= 3D 引擎（WebGL2，无外部依赖） ================= */
const cv=$('c'),gl=cv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let drag=null,W=1,H=1;
cv.addEventListener('pointerdown',e=>{
  if(mode!=='play'||drag)return;
  drag={id:e.pointerId,x:e.clientX,game:S};
  cv.setPointerCapture(e.pointerId);
});
cv.addEventListener('pointermove',e=>{
  if(mode!=='play')return;
  if(e.pointerType==='mouse')steer((e.clientX/W-.5)*2*S.hw);
  else if(drag?.id===e.pointerId&&drag.game===S){
    steer(S.tx+(e.clientX-drag.x)/W*2*S.hw*1.22);
    drag.x=e.clientX;
  }
});
for(const n of ['pointerup','pointercancel','lostpointercapture'])
  cv.addEventListener(n,e=>{if(drag?.id===e.pointerId)drag=null});



let ok=!!gl;
const COM=`#version 300 es
precision highp float;`;
const ROT=`layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;layout(location=3) in vec3 iP;layout(location=4) in vec3 iS;layout(location=5) in vec3 iR;layout(location=6) in vec4 iT;
vec3 rt(vec3 p){float s=sin(iR.z),k=cos(iR.z);p.xy=vec2(p.x*k-p.y*s,p.x*s+p.y*k);s=sin(iR.y);k=cos(iR.y);p.yz=vec2(p.y*k-p.z*s,p.y*s+p.z*k);s=sin(iR.x);k=cos(iR.x);p.xz=vec2(p.x*k+p.z*s,-p.x*s+p.z*k);return p;}`;
const RIG=`// Shared by the shaded mesh and its shadow. uPose: left/right shoulder, stride, lean.
uniform vec4 uPose;
uniform vec2 uLift;
mat2 turn(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void pose(inout vec3 p,inout vec3 n){
  if(iT.a<9.)return;
  float side=sign(p.x),x=abs(p.x);
  float arm=smoothstep(1.25,2.08,x)*(1.-smoothstep(3.65,4.45,p.y));
  float leg=(1.-smoothstep(.65,1.65,p.y))*(1.-smoothstep(1.4,1.95,x));
  float trunk=smoothstep(1.,2.6,p.y);
  mat2 swing=turn(-arm*(side<0.?uPose.x:uPose.y));
  p.yz=swing*(p.yz-vec2(3.58,0.))+vec2(3.58,0.);
  n.yz=swing*n.yz;
  p.z+=leg*side*uPose.z*.56;
  p.y+=leg*max(0.,side*uLift.x)*.38+(1.-leg)*uLift.y;
  mat2 tilt=turn(trunk*uPose.w);
  p.yz=tilt*(p.yz-vec2(1.55,0.))+vec2(1.55,0.);
  n.yz=tilt*n.yz;
}
`;
const FOG=`uniform vec3 uFog,uCam;uniform vec2 uFd;vec3 fog(vec3 c,vec3 p){return mix(c,uFog,smoothstep(uFd.x,uFd.y,length(p-uCam))*.94);}`;
function prog(v,f){
  const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,COM+s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
  gl.linkProgram(p);const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}return{p,u};
}
let PM,PS,PK,PQ,PO,shTex,shFb,qVao,qBuf,atlas,empty;
const SH=2048,Q={},CH='!0123456789+−×÷%手枪机关霰弹火箭筒冰冻电弧升级射速威力连击喷器榴炮磁轨重兵增援人战斗摩托车悬浮艇';
function init(){
  PM=prog(ROT+RIG+`uniform mat4 uVP,uL;out vec3 vN,vP,vW;out vec4 vC;out vec3 vS;out float vF;
void main(){vec3 p=aP,n=aN;pose(p,n);vec3 w=rt(p*iS)+iP;vN=rt(n/iS);vC=vec4(aC.rgb*iT.rgb,aC.a);vF=iT.a>=9.?iT.a-10.:iT.a;vec4 s=uL*vec4(w,1.);vS=s.xyz*.5+.5;vW=w;vP=(w);gl_Position=uVP*vec4(vP,1.);}`,
`uniform vec3 uSun,uSC,uAmb,uGr,uEdge;uniform float uA,uD,uT;uniform vec4 uLn;uniform highp sampler2DShadow uSh;in vec3 vN,vP,vW;in vec4 vC;in vec3 vS;in float vF;out vec4 o;`+FOG+`
float h2(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);return fract(p.x*p.y*61.7);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float ln(float d,float w){float a=fwidth(d)+.004;return 1.-smoothstep(w,w+a,abs(d));}
vec3 road(vec2 p,float far){
  p+=.027*vec2(ns(p*3.4),ns(p*4.1+9.))+.07*vec2(ns(p),ns(p+.52));
  vec2 tile=p/vec2(1.68,1.04);
  tile.x+=.5*mod(floor(tile.y),2.);
  vec2 cell=floor(tile),a=fract(tile),d=min(a,1.-a)*vec2(1.68,1.04);
  float edge=min(d.x,d.y),w=max(.014,fwidth(edge));
  float grain=.067*(ns(p*3.)-.5)+.059*(ns(p*19.)-.5)+.021*(h2(floor(p*52.))-.5);
  vec3 base=mix(vec3(.78,.563,.418),vec3(.934,.738,.574),.38*ns(p*.56)+.62*h2(cell));
  base+=grain-.052*(1.-smoothstep(.0,.085,edge));
  base+=.085*(1.-smoothstep(.008,.035,abs(edge-.042)))*step(.5,d.x<d.y?a.x:a.y);
  return mix(base*.78,base,smoothstep(.0,w+.008,edge));
}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float sh=1.;
if(all(greaterThan(vS,vec3(0.)))&&all(lessThan(vS,vec3(1.)))){sh=0.;float b=.0012+.0022*(1.-max(dot(N,uSun),0.));for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)sh+=texture(uSh,vec3(vS.xy+vec2(i,j)/2048.,vS.z-b));sh/=9.;}
if(vC.a<-.5){
  float rim=pow(1.-max(0.,dot(N,V)),2.);
  float shine=pow(max(0.,dot(N,normalize(vec3(-.4,.75,.4)+V))),24.);
  vec3 lens=mix(vec3(.025,.065,.135),vec3(.09,.28,.46),smoothstep(-.35,.8,N.y));
  o=vec4(fog(lens+rim*vec3(.12,.36,.48)+shine*.38,vP),1.);return;
}
float fl=max(vF,0.);vec3 bc=vC.rgb;float al=uA;
if(vF<-5.5){
 float foam=ns(vec2(vW.x*8.,vW.y*.91+uT*4.));
 o=vec4(mix(vec3(.14,.66,.77),vec3(.95,1.,1.),foam*.85+.25*smoothstep(-1.1,-2.5,vW.y)),1.);return;
}
if(vF<-4.5){
  vec2 uv=vec2(vW.x,uD-vW.z);
  float swell=ns(uv*.42+vec2(uT*.15,0.));
  float crest=ns(uv*vec2(1.3,5.)+vec2(swell*3.,uT*.58));
  vec3 sea=mix(vec3(.02,.37,.508),vec3(.078,.692,.714),swell);
  sea+=vec3(.38,.32,.24)*smoothstep(.72,.88,crest);
  o=vec4(fog(sea*(.78+.22*sh),vP),1.);return;
}
else if(vF<-.5&&vF>-1.5)bc=road(vec2(vW.x,uD-vW.z),smoothstep(18.,60.,length(vP-uCam)));
else if(vF<-1.5&&vF>-2.5&&abs(N.y)<.5){float u=(abs(N.x)>.5?vW.z-uD:vW.x),y=vW.y;vec2 q=vec2(fract(u*.8),fract(y*.62));float k=step(.22,q.x)*step(q.x,.78)*step(.25,q.y)*step(q.y,.8);bc=mix(bc,vec3(.23,.47,.61)+.18*h2(floor(vec2(u*.8,y*.62))),k*.82);bc*=.86+.14*smoothstep(-7.,2.,y);}
else if(vF<-3.5){float f=pow(1.-abs(dot(N,V)),2.2);o=vec4(mix(vec3(.12,.62,.95),vec3(.8,.97,1.),f),clamp(.07+f*.7,0.,.8));return;}
else if(vF<-2.5){float y=clamp((vW.y-.2)/3.5,0.,1.),sw=smoothstep(.10,.0,abs(fract((vW.x*.5+vW.y)*.16-uT*.35)-.5));bc=mix(bc*1.15,vec3(1.),.12+.35*sw+.25*smoothstep(.93,1.,y));
al=mix(.80,.42,y)+.2*sw+.05*sin(vW.y*26.);o=vec4(fog(bc,vP),clamp(al,0.,.92));return;}
// Soft cel bands, cool bounce, warm key and a small clear-coat glint.
if(vF<-.5&&vF>-1.5){
 o=vec4(fog(bc*mix(vec3(.64,.618,.645),vec3(1.04,1.015,.99),sh),vP),1.);return;
}
if(vF>-.5){
  float key=dot(N,uSun);
  // Warm sunlight with wide sky fill and cool reflected light underneath.
  float wrap=smoothstep(-.52,1.,key);
  vec3 sky=mix(vec3(.43,.31,.34),vec3(.75,.734,.83),N.y*.5+.5);
  vec3 base=bc*(sky+vec3(.51,.418,.276)*wrap*sh);
  base+=vec3(.041,.028,.048)*(1.-wrap);
  float metal=step(.12,vC.a)*step(vC.a,.31);
  vec3 H=normalize(V+uSun);
  float spec=max(dot(N,H),0.);
  float fres=pow(1.-clamp(dot(N,V),0.,1.),3.);
  vec3 R=reflect(-V,N);
  float strip=pow(max(0.,1.-abs(R.y-.48)),7.);
  base+=metal*(bc*(strip*.52-.16+.18*R.y)+vec3(.14,.16,.21)*max(R.y,0.));
  base+=vec3(1.,.91,.76)*(.087*pow(spec,9.)+mix(.084,.61,metal)*pow(spec,46.))*sh;
  base+=fres*smoothstep(-.42,.68,N.y)*vec3(.43,.327,.243);
  base+=.024*(ns((vW.xz+vW.y*.67)*28.)-.5);
  base=mix(base,bc*1.12,metal>.5?0.:clamp(vC.a,0.,1.));
  o=vec4(fog(mix(base,vec3(1.),fl),vP),1.);return;
}
float d=max(dot(N,uSun),0.)*sh;vec3 c=bc*(mix(uGr,uAmb,N.y*.5+.5)+uSC*d);
c+=uSC*pow(max(dot(N,normalize(uSun+V)),0.),40.)*.22*sh+uFog*pow(1.-max(dot(N,V),0.),3.)*.14;
c=mix(c,vC.rgb*1.12,vC.a);c=mix(c,vec3(1.),fl);c=mix(c,1.-exp(-c*1.6),.35);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.16);o=vec4(fog(c,vP),uA);}`);
  // Offset the shell in view space and push it behind the painted surface.
  PO=prog(ROT+RIG+`uniform mat4 uVP;uniform vec3 uCam;uniform float uWidth;
    void main(){
      vec3 p=aP,n=aN;pose(p,n);
      vec3 w=rt(p*iS)+iP;
      float radius=clamp(distance(w,uCam)*uWidth,.009,.056);
      vec3 shell=w+radius*(normalize(rt(n/iS))+1.58*normalize(w-uCam));
      gl_Position=uVP*vec4(shell,1.);
    }`,`out vec4 o;void main(){o=vec4(.096,.103,.207,1.);}`);
  PS=prog(ROT+RIG+`uniform mat4 uL;void main(){vec3 p=aP,n=aN;pose(p,n);gl_Position=uL*vec4(rt(p*iS)+iP,1.);}`,`void main(){}`);
  PK=prog(`out vec2 v;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);v=p;gl_Position=vec4(p,.9999,1.);}`,
`uniform vec3 uTop,uFog;uniform float uHz;in vec2 v;out vec4 o;void main(){o=vec4(mix(uFog,uTop,smoothstep(uHz,1.2,v.y)),1.);}`);
  PQ=prog(`layout(location=0) in vec2 aP;layout(location=1) in vec3 iP;layout(location=2) in vec3 iS;layout(location=3) in vec4 iC;layout(location=4) in float iU;uniform mat4 uVP;uniform vec3 uR,uU;out vec2 v;out vec4 vC;flat out float vU;
// iU：≥0 文字；-1 光晕 -2 血条 -3 弹道 -4 枪焰 -5 烟 -6 地面圈 -7 接触阴影 -8 火焰 -9 重炮火云
void main(){v=aP;vC=iC;vU=iU;vec3 w;if(iU<-2.5&&iU>-3.5)w=(iP+vec3(0.,0.,-aP.y*iS.y))+uR*aP.x*iS.x;else if(iU<-5.5&&iU>-7.5)w=(iP+vec3(aP.x*iS.x,0.,aP.y*iS.y));else w=(iP)+uR*(aP.x*iS.x+iS.z)+uU*aP.y*iS.y;gl_Position=uVP*vec4(w,1.);}`,
`uniform sampler2D uTx;in vec2 v;in vec4 vC;flat in float vU;out vec4 o;
float h2(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);return fract(p.x*p.y*61.7);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){float r=length(v);
if(vU<-8.5){
  // Each rolling lobe shares the same cooling curve, with its own turbulent edge.
  vec2 p=v*2.3+vec2(vC.g,-vC.b*2.4);
  p+=.48*vec2(ns(p+5.),ns(p.yx-7.));
  float n=.51*ns(p)+.27*ns(p*2.7)+.145*ns(p*6.)+.075*ns(p*14.);
  float edge=r+(n-.5)*.62;
  float a=(1.-smoothstep(.72,.925,edge))*vC.a;
  float heat=vC.r+1.08*(n-.48)-.48*r-.23*v.y;
  vec3 smoke=mix(vec3(.105,.069,.08),vec3(.56,.477,.413),clamp(-.34+.39*v.y+1.21*n,0.,1.));
  vec3 c=mix(smoke,vec3(.95,.12,.006),smoothstep(.04,.31,heat));
  c=mix(c,vec3(1.,.55,.025),smoothstep(.26,.54,heat));
  c=mix(c,vec3(1.,.98,.63),smoothstep(.5,.82,heat));
  o=vec4(c*a,a);
}
else if(vU<-7.5){
  float h=.5+.5*v.y;
  float churn=ns(v*vec2(3.,2.)+vec2(vC.r*23.,vC.a*5.));
  float edge=length(vec2(v.x*(.71+h),v.y))+.49*(churn-.5);
  float a=(1.-smoothstep(.57,.91,edge))*vC.a;
  vec3 col=mix(vec3(1.,.16,.012),vec3(1.,.82,.09),1.-smoothstep(.19,.79,edge+h*.13));
  col=mix(col,vec3(1.,1.,.81),1.-smoothstep(.08,.47,edge+h*.18));
  o=vec4(col*a,a);
}
else if(vU<-6.5){float e=.78+.22*ns(v*3.+vC.r*40.);float a=smoothstep(e,e-.28,r)*vC.a;o=vec4(vC.rgb*a,a);}
else if(vU<-5.5){float a=smoothstep(.16,.0,abs(r-.82))*vC.a;o=vec4(vC.rgb*a,a*.8);}
else if(vU<-4.5){float a=smoothstep(1.,.15,r+ns(v*2.6+vC.a*9.)*.45)*vC.a;o=vec4(vC.rgb*(.86+.2*v.y)*a,a);}
else if(vU<-3.5){float an=atan(v.y,v.x),k=pow(abs(cos(an*2.5+vC.a*20.)),5.);float a=clamp(exp(-r*4.2)*1.9+k*exp(-r*2.6)*1.1,0.,1.)*smoothstep(1.,.55,r);o=vec4(mix(vC.rgb,vec3(1.,.98,.86),smoothstep(.45,.95,a))*a,a*.75);}
else if(vU<-2.5){float t=v.y*.5+.5,w=mix(.12,.95,smoothstep(0.,.86,t))*smoothstep(1.,.9,t);float x=abs(v.x)/max(w,.01);float a=smoothstep(1.,.1,x)*smoothstep(0.,.5,t);vec3 c=mix(vC.rgb*vec3(1.,.55,.4),vC.rgb,t);c=mix(c,vec3(1.,.99,.9),smoothstep(.62,.05,x)*smoothstep(.45,.85,t));o=vec4(c*a,a*.85)*vC.a;}
else if(vU<-1.5){vec2 q=abs(v);o=vec4(vC.rgb*vC.a,vC.a)*step(max(q.x,q.y),1.);}else if(vU<0.){float a=max(0.,1.-length(v));a*=a;o=vec4(vC.rgb*a*vC.a,a*vC.a*.85);}else{vec2 c=vec2(mod(vU,8.),floor(vU/8.));vec4 t=texture(uTx,(c+vec2(v.x*.49+.5,.5-v.y*.49))/vec2(8.,8.));float a=t.a*vC.a;o=vec4(mix(vec3(.11,.14,.2),vC.rgb,t.r)*a,a);}}`);
  shTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,shTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,SH,SH,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  shFb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,shFb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shTex,0);gl.drawBuffers([gl.NONE]);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  for(const k in MESH){
    const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,MESH[k],gl.STATIC_DRAW);
    [[0,3,0],[1,3,12],[2,4,24]].forEach(([l,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)});gl.bindBuffer(gl.ARRAY_BUFFER,ib);
    [[3,3,0],[4,3,12],[5,3,24],[6,4,36]].forEach(([l,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,52,o);gl.vertexAttribDivisor(l,1)});const ink=/^(g_|trooper|helmet|manL|.*Body|shoulderCannon|greave|thigh|shin|bike|armor|skiff|foe|dash|bomb|spit|flyer|big|guardPlate|boss|tank|ray|hive|crate|coin|fshin|fthigh|scarf|pilot)/.test(k);
    Q[k]={vao,ib,n:MESH[k].length/10,a:[],ink};
  }
  qVao=gl.createVertexArray();gl.bindVertexArray(qVao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  qBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,qBuf);[[1,3,0],[2,3,12],[3,4,24],[4,1,40]].forEach(([l,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,44,o);gl.vertexAttribDivisor(l,1)});
  empty=gl.createVertexArray();
  const c=document.createElement('canvas');c.width=1024;c.height=1024;const g=c.getContext('2d');g.font='800 88px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=20;
  [...CH].forEach((h,i)=>{const x=(i%8)*128+64,y=Math.floor(i/8)*128+68;g.strokeStyle='#000';g.strokeText(h,x,y);g.fillStyle='#fff';g.fillText(h,x,y)});
  atlas=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,atlas);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
}
/* ---- 场景摆放：z 向前为正，写入时取反 ---- */
let sp=[];const WH=[1,1,1];
function put(k,x,y,z,s=1,t=WH,yaw=0,fl=0,pitch=0,roll=0,sy=s,sz=s){Q[k].a.push(x,y,-z,s,sy,sz,yaw,pitch,roll,t[0],t[1],t[2],fl)}
// 头顶血条：底框 + 剩余血量，绿→黄→红
function hpBar(x,y,z,w,p){const c=p>.6?[.35,.85,.35]:p>.3?[1,.78,.2]:[1,.3,.22];sp.push(x,y,-z,w+.05,.115,0,.08,.1,.15,.85,-2);sp.push(x,y,-z+.02,w*p,.07,-w*(1-p),...c,1,-2)}
const spr=(m,x,y,z,sx,sy,c,a)=>sp.push(x,y,-z,sx,sy,0,c[0],c[1],c[2],a,m);
const glow=(x,y,z,s,c,a=1)=>sp.push(x,y,-z,s,s,0,c[0],c[1],c[2],a,-1);
function drawTankRound(s){
  const dist=s.z-s.start,range=s.max-s.start;
  const height=d=>s.y*(1-d/range)+4.8*(d/range)*(1-d/range);
  const y=height(dist);
  put('siegeShell',s.x,y,s.z,1.18,WH,0,0,Math.atan((4.8*(1-2*dist/range)-s.y)/range));
  for(let i=1;i<=7;i++){
    const d=dist-i*.48;
    if(d<0)break;
    const r=.17+i*.046;
    spr(-5,s.x,height(d),s.start+d,r,r,[.52,.42,.37],.83-i*.099);
  }
  glow(s.x,y,s.z-.66,.78,[1,.36,.035],.94);
  spr(-3,s.x,y,s.z-1.03,.32,.64,GOLD,1);
}
function drawTankPlume({x,z,s,t,l,seed}){
  const q=t/l,fade=1-smoothFade(.58,1,q);
  const rise=1-Math.exp(-6*q),top=.36+rise*3.68+q*1.38;
  const radius=s*(.16+.78*rise),heat=1.25-q*1.54;
  function smoothFade(a,b,v){const k=clamp((v-a)/(b-a),0,1);return k*k*(3-2*k)}
  function cloud(dx,y,dz,w,h,temp,id,alpha){
    spr(-9,x+dx,y,z+dz,w,h,[temp,seed+id*8.7,q],alpha*fade);
  }
  // Ground flash and a low, expanding torus of fire.
  const wave=1-smoothFade(.18,.67,q),r=s*(1-Math.exp(-9*q));
  if(wave>0){
    spr(-7,x,.09,z,r*1.4,r*1.4,[1,.28,.03],wave*.82);
    spr(-6,x,.12,z,r*1.34,r*1.34,[1,.75,.15],wave*.77);
    glow(x,.53,z,3.85,[1,.5,.05],wave);
    for(let i=0;i<17;i++){
      const a=i*2.4+seed,h=(.52+.36*Math.sin(8*a+t*13))*wave;
      cloud(.56*r*Math.sin(a),h,.56*r*Math.cos(a),.41,h*1.43,heat+.27,40+i,wave);
    }
    for(let i=0;i<13;i++){
      const a=seed+i*TAU/13;
      cloud(.82*r*Math.cos(a),.29,.82*r*Math.sin(a),.78,.52+.21*Math.sin(i*4),heat+.08,i,wave);
    }
  }
  // Narrow rising column, central dome and outward rolling cap.
  for(let i=0;i<5;i++){
    const u=i/5;
    cloud(.09*Math.sin(i+seed),.35+u*top,0,.81+.29*Math.cos(u*6.28),.83,heat+.14,14+i,.93);
  }
  glow(x,top,z,radius*1.76,[1,.32,.02],Math.max(0,heat)*fade);
  cloud(0,top+.35,0,radius*.85,radius*.7,heat-.18,20,1);
  for(let i=0;i<9;i++){
    const a=i*TAU/9+seed+.29*q,dx=.69*radius*Math.cos(a),dz=.43*radius*Math.sin(a);
    cloud(dx,top-.28+.17*Math.sin(4*a),dz,radius*.51,radius*.43,heat+.14*Math.sin(i*8),21+i,.96);
  }
  // Cooler smoke curls behind and around the incandescent core.
  for(let i=0;i<7;i++){
    const a=seed+i*TAU/7;
    cloud(.81*radius*Math.sin(a),top-.57+.38*Math.cos(a*3+q*6),.65*radius*Math.cos(a),
      radius*.38,radius*.34,heat-.42,60+i,.73*rise);
  }
  for(let i=0;i<38;i++){
    const a=seed+i*2.4,d=(4+i%6)*t*.88,h=.25+t*(6+i%7-14*t);
    if(h<0)continue;
    const px=x+d*Math.cos(a),pz=z+d*Math.sin(a);
    glow(px,h,pz,.31,GOLD,fade);
    for(let j=0;j<4;j++){
      const u=t-j*.006,r=(4+i%6)*u*.88;
      glow(x+r*Math.cos(a),.25+u*(6+i%7-14*u),z+r*Math.sin(a),.083-j*.012,[1,.86,.34],fade);
    }
  }
}
function drawImpact(f){
  if(f.tank)return drawTankPlume(f);
  const {x,z,s,t,seed}=f;
  const hot=Math.max(0,1-t/.47);
  if(hot>0){
    spr(-7,x,.06,z,2*s,2*s,[1,.28,.024],hot*.61);
    glow(x,.38,z,2.6*s,[1,.45,.029],hot*.86);
    for(let i=0;i<10;i++){
      const a=seed+i*2.4,u=1-hot,r=s*Math.sqrt(u)*(.28+.57*(i%3));
      const h=s*hot*(.79+.4*Math.sin(i*5+seed));
      spr(-8,x+r*Math.cos(a),.21+h*.53+u*s*(i%2),z+r*Math.sin(a),
          .65*h,h,[i*.1,0,0],Math.min(1,hot*2));
    }
  }
  for(let i=0;i<15;i++){
    const a=i*2.4+seed,v=4+(i%5),r=t*v*.69*s;
    const y=.19+s*t*(v-11*t);
    if(y>0){
      const px=x+r*Math.cos(a),pz=z+r*Math.sin(a);
      glow(px,y,pz,.213*s,[1,.45,.05],1-t/.72);
      spr(-8,px,y,pz,.058*s,.114*s,[.35,0,0],1-t/.72);
    }
  }
  for(let i=0;i<4;i++){
    const a=seed+i*1.57,r=s*(.4+t);
    spr(-5,x+r*Math.cos(a),.32+t,z+r*Math.sin(a),r,r*.76,[.41,.30,.26],.56*Math.sin(t/.72*Math.PI));
  }
}
function text(s,x,y,z,h,c,a=1){const l=[...s],w=l.map(k=>h*(k>'⺀'?1.32:.86));let o=-w.reduce((p,q)=>p+q,0)/2;l.forEach((k,i)=>{sp.push(x,y,-z,h,h,o+w[i]/2,c[0],c[1],c[2],a,CH.indexOf(k));o+=w[i]})}
let dpr=Math.min(2,Math.max(1.35,devicePixelRatio||1)),slow=0;
function size(){W=innerWidth;H=innerHeight;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
addEventListener('resize',size);
const hash=i=>{const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s)};
const KIND=[[.45,.26,.72],[.93,.42,.15],[.3,.4,.45],[.7,.15,.16],[.16,.5,.37],[.12,.52,.7],[.4,.28,.2]];
function legs(x,y,z,w,h,C,yaw,fl,p,amp,hip,T='thigh',N='shin'){
  const c=Math.cos(yaw),n=Math.sin(yaw);
  for(const k of[-1,1]){const f=p+(k>0?Math.PI:0),a=Math.sin(f)*amp+(amp?.12:0),be=amp>.1?.2+Math.max(0,Math.cos(f))*1.15:.06,L=.25,hx=x+k*hip*c*w,hz=z+k*hip*n*w;
    put(T,hx,y,hz,w,C,yaw,fl,a,0,h);put(N,hx-L*Math.sin(a)*n*w,y-L*Math.cos(a)*h,hz+L*Math.sin(a)*c*w,w,C,yaw,fl,a-be,0,h)}
}
function man(x,z,t,i,yaw,run,s=.92,lean=0,v,flight){
  const p=t*11+i*1.9,b=run?Math.abs(Math.sin(p))*.1:Math.sin(t*2+i)*.015,g=v&&v.age<.6?mix(.4,1,v.age/.6):1,q=v?v.pop*Math.sin(v.pop*Math.PI):0;
  // 分裂瞬间：横向拉宽、纵向压扁，再弹回
  const w=s*g*(1+q*.45),h=s*g*(1-q*.28+(run?Math.sin(p*2)*.025:0)),ro=-lean+(run?Math.sin(p)*.04:0),fl=v?v.pop*.35:0;
  const role=flight?flight.role:v?roleOf(i):[0,4,5,1,2][i];
  const gun=flight?flight.gun:v?(v.fire>0?v.fired:weaponOf(i)):[save.eq,'rocket','flame','pistol','rail'][i];
  const pitch=run?.08:0,recoil=(v?.fire||0)/.065;
  const compact=v&&i>=12&&S.vis.length>18;
  const lift=flight?.y||0;
  const heavy=role===4||role===3||role===5;
  const weapon=heavy?'culverin':role===2?'bow':'g_'+gun;
  const body=role===3?4:role;
  put('guard'+body,x,lift+b,z,w,WH,yaw,fl,pitch,ro,h);
  put(role===5?'doubleTorch':weapon,x,lift+b,z-recoil*.08,w,WH,yaw,0,pitch,ro,h);
  legs(x,lift+.58*h,z,w,h,WH,yaw,fl,p,run?.75:.085,heavy?.196:.158,'thigh','boot');
}
const bodies=['guard0','guard1','guard2','guard3','guard4','guard5','guard6','guard7'];
// A jointed limb between world points. The local Y axis follows the limb.
function limb(a,b,r,c){
  const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],len=Math.hypot(dx,dy,dz);
  put('ball',(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,c,
    Math.atan2(dx,-dz),0,Math.atan2(Math.hypot(dx,dz),dy),0,len*.57,r);
}
function drawBoss(b){
  const a=b.action,age=a?b.t-a.start:0,s=b.s,move=a?.move;
  const step=Math.sin(b.phase),lift=Math.cos(b.phase),breath=Math.sin(b.t*3.2);
  const charge=ease(age/.68)*(1-ease((age-.75)/.4));
  const strike=ease((age-.84)/.31)*(1-ease((age-1.15)/.45));
  const call=Math.sin(Math.PI*clamp((b.t-b.call)/1.45,0,1));
  const hit=Math.sin(Math.PI*clamp((b.t-b.recoil)/.23,0,1));
  const yaw=clamp(((a?.x??S.px)-b.x)*.084,-.42,.42);
  const y=b.lift+.075*breath-.12*hit;
  const at=(x,h,z)=>[b.x+x*s,y+h*s,b.z+z*s];
  const flash=hit*.37;
  let rig;
  if(b.kind===0){
    const swing=.42*step*(1-charge-strike);
    const arm=-.67*charge+1.04*strike+.5*b.lift;
    const lean=.065+.04*breath-.16*charge+.31*strike-.12*hit;
    const bounce=.12*Math.abs(lift)-.38*charge-.17*strike;
    put('boss',b.x,b.lift,b.z,s,WH,yaw+.07*step,10+flash);
    rig={pose:[arm+swing,arm-swing,step,lean],lift:[lift,bounce]};
  }else if(b.kind===1){
    const hover=2.65+.28*Math.sin(b.t*2.8)+charge*.45-strike*.35;
    put('ray',...at(0,hover,0),s,WH,yaw*.5,flash,.13*strike,.08*step);
    for(const side of [-1,1]){
      const flap=.32*Math.sin(b.t*5)+.56*charge-.35*strike;
      put('fin',...at(side*.83,hover,0),s,WH,side<0?Math.PI:0,flash,.06*breath,flap);
    }
  }else if(b.kind===2){
    const h=1.43+.1*lift-.2*strike;
    put('tank',...at(0,h,0),s,WH,yaw*.32,flash,-.08*strike);
    for(const side of [-1,1]){
      const kick=Math.sin(Math.PI*clamp((age-.42-(side+1)*.15)/.32,0,1));
      put('mortar',...at(side*.72,h+.82-kick*.35,.16),s,WH,yaw,flash,.55+.24*charge-.16*kick);
      for(let i=-1;i<=1;i++){
        const gait=b.phase+i*2.1+side*1.57;
        const knee=at(side*2.15,h+.2+.15*Math.sin(gait),i*1.1);
        const foot=at(side*2.57,.18+.38*Math.max(0,Math.cos(gait)),i*1.35+.34*Math.sin(gait));
        limb(at(side*1.2,h,i*.6),knee,.29*s,[.82,.27,.11]);
        limb(knee,foot,.21*s,[.2,.18,.28]);
        put('ball',...knee,.34*s,[1,.63,.15]);
      }
    }
  }else{
    const h=2.46+.26*breath+call*.56;
    put('hive',...at(0,h,0),s,WH,yaw*.65,flash,.1*strike,.09*step);
    for(let i=0;i<8;i++){
      const angle=i*TAU/8;
      let from=at(Math.cos(angle)*.8,h-.5,Math.sin(angle)*.75);
      for(let j=1;j<=4;j++){
        const u=j/4,r=.78+u*(1.51+.34*Math.sin(b.t*3+i+u*3));
        const to=at(Math.cos(angle)*r,h-.5-u*1.6+u*(.28*Math.sin(b.t*4+i-u*3)+call*1.25),Math.sin(angle)*r*.7);
        limb(from,to,(.37-.16*u)*s,[.48,.22,.72]);
        put('ball',...to,s*(.33-.15*u),j===4?[.31,1,.74]:[.55,.26,.78]);
        from=to;
      }
    }
  }
  spr(-7,b.x,.045,b.z,2.15*s,1.4*s,[.13,.15,.25],.34);
  if(move==='beam'&&strike>.75)for(let i=0;i<=24;i++){
    const u=i/24;
    glow(mix(b.x,a.x,u),mix(2.85*s,.4,u),mix(b.z-1.15*s,0,u),.55,[1,.25,.11],.95);
  }
  if(charge>0&&move!=='call')glow(b.x,2.8*s,b.z-1.4*s,1.6*s,[1,.54,.18],charge*.86);
  return rig;
}
function drawRounds(){
    for(const s of S.shots){const W=WP[s.w];if(s.w==='flame'){
        const size=.28+.055*(s.z-s.start);
        const trail=Math.min(s.z-s.start,4.6);
        spr(-3,s.x,1.06,s.z-trail*.5,size,trail*.58,W.c,.94);
        spr(-4,s.x,1.07,s.z,size,size*1.4,GOLD,.85);glow(s.x,1.05,s.z,size*1.4,GOLD,.65);continue
      }
      if(s.w==='grenade'){
        const u=(s.z-s.start)/W.range,y=1.1*(1-u)+1.96*Math.sin(Math.PI*u);
        put('ball',s.x,y,s.z,.21,[.22,.32,.14]);glow(s.x,y,s.z,.49,GOLD,.8);continue
      }
      if(s.w==='rail'){spr(-3,s.x,s.y??1.1,s.z,.22,2.1,s.special?[.66,.46,1]:W.c,1);continue}
      if(s.vehicle==='armor'){drawTankRound(s);continue}
      if(s.w==='rocket'){
        const u=(s.z-s.start)/(s.max-s.start),y=s.y*(1-u**5)+.13*u;
        put('rocket',s.x,y,s.z,1.15,WH);spr(-3,s.x,y,s.z-1.2,.2,.7,W.c,.9);glow(s.x,y,s.z-.6,.7,W.c,.5)
      }
      else spr(-3,s.x,s.y??1.05,s.z,s.w==='mg'?.2:s.w==='shotgun'?.2:.25,s.w==='shotgun'?.8:1.4,W.c,1);spr(-7,s.x+.1,.04,s.z,.22,.8,W.c,.2)}
}
function drawParticles(){
    for(const f of S.fx){const q=f.t/f.l,s=f.s||.2;
      if(f.k==='impact'){drawImpact(f);continue}
      if(f.k==='tracer'){spr(-3,f.x,1,(f.z+f.z2)/2,.13,(f.z2-f.z)/2,f.c,1-f.t/f.l)}else if(f.k==='bolt'){for(let i=0;i<=8;i++){const u=i/8,j=i%8?R(-.22,.22):0;glow(mix(f.x,f.x2,u)+j,1.1+j,mix(f.z,f.z2,u),.34,f.c,.95);if(i%2)spr(-4,mix(f.x,f.x2,u)+j,1.1+j,mix(f.z,f.z2,u),.3,.3,[.9,.85,1],.8)}}else if(f.k==='smoke')spr(-5,f.x,f.y,f.z,s*(.6+q),s*(.6+q),f.c,(1-q)*.55);else if(f.k==='flash')spr(-4,f.x,f.y,f.z,s*(.7+q*.6),s*(.7+q*.6),f.c,1-q);
      else if(f.k==='ring')spr(-6,f.x,.06,f.z,s*(.3+q),s*(.3+q),f.c,(1-q));
      else put(f.c===GOLD?'lite':'chip',f.x,Math.max(.08,f.y),f.z,s*.75*(1-q)+.02,f.c,f.t*9+f.vx,0,f.t*11+f.vz)}
}
function render(dt,t){
  const C=SCENE.C||(SCENE.C=Object.fromEntries(Object.entries(SCENE).map(([k,v])=>[k,hex(v)]))),top=C.sky,fogC=C.fog,sun=C.sun,edge=hex(EDGE[chap(S?S.L:selL)%EDGE.length]);
  for(const k in Q)Q[k].a.length=0;sp=[];
  const active=S&&mode!=='map'&&mode!=='lab',N=S?S.N:2,lw=S?S.lw:4.6,hw=N*lw/2;const D=0;
  /* 镜头 */
  const as=W/H,portrait=clamp((.95-as)/.36,0,1);
  const homeFov=mode==='lab'?.63:as<.8?.68:.78,homeTan=Math.tan(homeFov/2);
  let k=active?1-clamp(S.intro/INTRO,0,1):0;k=k*k*(3-2*k);const px=active?S.px:0;
  const homeD=clamp(3.1/(homeTan*as),8,14.8),a0=calm?0:Math.sin(t*.35)*.048;
  const E0=[Math.sin(a0)*homeD,2.7,Math.cos(a0)*homeD],T0=[0,mode==='home'?1.1:.2,0];
  // Use perspective alone to taper the straight bridge. Leave room above the flanking towers.
  const playFov=mix(.74,1.08,portrait),fov=mix(homeFov,playFov,k);
  const tn=Math.tan(playFov/2),offset=Math.atan((.43+.16*portrait)*tn);
  const Dg=mix(27,clamp(hw*.86/(tn*as),12,18),portrait);
  const pit=mix(.97,.718,portrait);
  const eh=Dg*Math.sin(pit+offset),ez=Dg*Math.cos(pit+offset);
  // Translate both endpoints together so horizontal tracking never rotates the road.
  let follow=0;
  if(active){
    const half=Dg*Math.cos(offset)*tn*as;
    const limit=Math.max(0,hw-half*.63);
    const target=clamp(px*.8,-limit,limit)*portrait;
    S.camX=mix(S.camX??0,target,calm?1:1-Math.exp(-14*dt));
    follow=clamp(S.camX,px-half*.5,px+half*.5);
  }
  const E1=[follow,eh,ez],T1=[follow,0,ez-eh/Math.tan(pit)];
  const sw=Math.sin(k*Math.PI)*.6;let eye=E0.map((v,i)=>mix(v,E1[i],k)),tar=T0.map((v,i)=>mix(v,T1[i],k));eye[0]+=sw;
  if(mode==='lab'){
    const blast=lab.page==='impact',a=lab.angle;
    const radius=blast?3.67:1.77;
    const dist=Math.max(radius/(as*homeTan),radius*1.31/homeTan);
    const aim=blast?1.57:.53;
    eye=[Math.sin(a)*dist,aim+dist*(blast?.33:.207),Math.cos(a)*dist];
    tar=[0,aim,0];
  }
  const roll=0;window.__cam=[...eye,...tar].map(v=>v.toFixed(3)).join();
  const view=look(eye,tar,roll),VP=mul(persp(fov,as,.5,320),view);
  if(mode!=='lab')citadel(hw,t);
  let rig;
  function bindRig(u){
    if(rig){gl.uniform4fv(u.uPose,rig.pose);gl.uniform2fv(u.uLift,rig.lift)}
  }
  /* 角色 */
  if(mode==='lab')rig=drawLab(t);
  else if(!active){
    if(mode!=='map'){
      lobbyFighter(1,-1.29,-.15,1.04,.125,t);
      lobbyFighter(2,1.37,-.15,1.02,-.23,t);
      lobbyFighter(0,-.08,-1.16,1.23,-.12,t);
    }
  }else{
    const yaw=mix(Math.PI,0,clamp(k*1.6-.3,0,1)),run=mode==='play'&&!S.over&&Math.abs(S.vx)>.55;
    if(k>.9){
      spr(-6,px,.05,0,core*1.22,core*1.22,CYAN,1);
      put('strip',px,.07,1.65,.38,CYAN,0,0,0,0,.035,.1);
    }
    let ahead=0;
    for(const a of S.arrivals){
      const pose=arrivalPose(a,ahead);ahead+=a.count;
      if(S.t<a.start)continue;
      const {x,y,z,u,index}=pose;
      if(a.rig){
        drawRig(a.rig,x,z,y+(a.rig==='skiff'?2.28*u:0),mix(.65,1,u),1.12*(1-ease(u)));
        glow(x,y+.5,z,1.2,CYAN,1-u);
        continue;
      }
      const flight={y,role:a.team?crews[a.team]:roleOf(index),gun:a.team||weaponOf(index)};
      man(x,z,t,index,2.6*(1-ease(u)),true,.98,0,null,flight);
      glow(x,y+.44,z,.73,CYAN,.6*(1-u));
      spr(-7,x,.04,z,.5,.38,[.12,.18,.25],.28);
    }
    for(const v of S.vehicles){
      const r=rigs[v.kind],{x,z}=parking(v.kind),flying=v.kind==='skiff';
      const lift=flying?r.height+.086*Math.sin(S.t*4):0;
      const recoil=clamp((v.flash-S.t)/.075,0,1);
      drawRig(v.kind,x,z,lift,mode==='review'?1.19:1,0,recoil,v.kind==='bike'?clamp(-S.vx*.011,-.15,.15):0);
      spr(-7,x,.04,z,flying?1.35:1.06,1.4,[.06,.14,.25],.41);
      if(flying)for(const side of [-1,1])glow(x+side*.23,lift,z-1.15,.48,CYAN,.77);
      if(recoil>0)spr(-4,x+r.offset*v.side,r.height,z+r.barrel,.75,.9,flying?CYAN:GOLD,recoil);
    }
    S.vis.forEach((v,i)=>man(px+v.x,v.z,t,i,yaw,run,mode==='review'?1.52:.98,clamp(S.vx*.012,-.18,.18),v));
    S.vis.forEach((v,i)=>{if(v.fire>0){const m=muzzle(v,v.fired,roleOf(i));spr(-4,m.x,m.y,m.z,.62,.62,[1,.6,.16],.75+v.fire*3);glow(m.x,m.y,m.z,.8,[1,.6,.2],.45)}})
    for(const v of S.vis){spr(-7,px+v.x+.12,.035,v.z-.05,.42,.36,[.12,.15,.25],.33);if(v.age<.5)spr(-6,px+v.x,.05,v.z,.35+v.age*1.5,.35+v.age*1.5,[.25,.85,1],1-v.age*2)}
    if(mode!=='review'&&S.n>0&&k>.8)text(String(Math.round(S.nv)),px,.6,Math.min(-2.15,...S.vis.map(v=>v.z-1.12)),.55,WH);
    for(const f of S.foes){
      const a=f.attack;
      if(a&&!a.struck){
        const u=Math.min(1,a.t/a.wait);
        text('!',f.x,f.k===2?4.65:2.84,f.z,.66,[1,.28,.15]);
        spr(-7,a.x,.07,0,a.r,1.1,INK,.26+.28*u);
        spr(-6,a.x,.08,0,a.r/.82,1.32,[1,.13,.06],1);
        spr(-6,a.x,.09,0,a.r/.82*(1-u),1.32*(1-u),GOLD,1);
      }
      const q=1+Math.sin(t*(f.k===1?15:8)+f.w)*.066,s=[1.02,.98,1.95,1.08,1.12,1,1.18][f.k],hop=f.k===5?.48+.16*Math.sin(t*7+f.w):a?0:f.k===1?Math.abs(Math.sin(t*9+f.w))*.4:0,fl=f.hit>0?.65:a&&!a.struck?.45*Math.min(1,a.t/a.wait):f.k===3&&f.z<30?.25+.25*Math.sin(t*14):0,ice=f.slow>0;
      const yw=ease((TURN_DISTANCE-f.z)/1.1)*clamp((px-f.x)*.12,-.6,.6),C=ice?[.45,.75,1.05]:KIND[f.k];put(['foe','dash','big','bomb','spit','flyer','foe'][f.k],f.x,hop,f.z,s*(2-q),ice?[.6,1.05,1.5]:WH,yw,fl,a?(a.struck?.48:-.16):f.k===1?-.09:0,Math.sin(t*6+f.w)*.018,s*q);
      if(f.k===6&&!f.broken)put('guardPlate',f.x,hop,f.z,s,WH,yw,fl);
      if(f.k!==5)legs(f.x,hop+.57*s,f.z,s*(f.k===2?1.35:1)*(2-q),s,C,Math.PI+yw,fl,t*(f.k===1?15:9)+f.w,a?0:f.k===2?.45:.7,f.k===2?.18:.14,'fthigh','fshin');spr(-7,f.x+.1,.035,f.z,.5*s,.42*s,[.12,.13,.22],.36);
      if(f.z<70&&(f.k===2||f.hp<f.max))hpBar(f.x,hop+(f.k===2?3.95:2.2),f.z,f.k===2?.85:.42,clamp(f.hp/f.max,0,1));
      if(f.k===2&&f.hp<f.max)text(big2(f.hp),f.x,4.4,f.z,.45,WH)}
    for(const c of S.chests)drawPod(c,t);
    for(const q of S.groups){let f=null;for(const a of q.a)if(a.hp>0&&a.z>1&&(!f||a.z<f.z))f=a;if(!f||f.z>26||f.z<6)continue;const v=threat(q);text('!'+v,f.x,f.k===2?5.2:3.1,f.z,.62,v>S.n?[1,.42,.36]:v>S.n*.6?[1,.83,.3]:[.62,1,.66])}
    for(const c of S.coins)if(c.z<78){put('coin',c.x,.75+Math.sin(t*4+c.z)*.06,c.z,1,WH,t*3+c.x,0,Math.PI/2);spr(-7,c.x+.1,.03,c.z,.3,.2,[.12,.15,.25],.3)}
    for(const c of S.rolls){
      spr(-6,c.x,.05,0,(lw*.42+core)/.82,1.4,INK,1);
      put('roll',c.x,.8,c.z,lw/4.7,WH,0,0,S.t*4);
    }
    if(S.boss)rig=drawBoss(S.boss);
    drawRounds();
    for(const d of S.drops)if(d.t>=0&&d.beam){const q=d.t/1.15;for(let z=-2;z<36;z+=2)spr(-7,d.x,.04,z,dangerWidth(d),1.6,[1,.2,.2],.12+q*.3);for(const k of[-1,1])put('strip',d.x+k*dangerWidth(d),.05,16,.05,[1,.25,.2],0,0,0,0,.03,18)}else if(d.t>=0){const q=d.t/1.15;spr(-7,d.x,.04,0,dangerWidth(d),1.55,[.95,.22,.16],.28);spr(-6,d.x,.05,0,dangerWidth(d)/.82,1.75,[.95,.2,.14],1);spr(-6,d.x,.05,0,1.75*(1.05-q)+.1,1.75*(1.05-q)+.1,[1,.75,.2],.9);if(!d.melee){
        const u=ease((q-.25)/.75);
        if(u>0)put('ball',mix(d.fx??d.x,d.x,u),mix(3,.5,u)+Math.sin(u*Math.PI)*4,mix(d.fz??9,0,u),.48,IRON);
      }}
    drawParticles();
    for(const x of S.txt)text(x.s,clamp(x.x,-hw+1.6,hw-1.6),3.6+x.t*2.4,x.z-1.5,.7*x.b,x.c,clamp(2.2-x.t*2,0,1));
    for(const q of S.gates)gateDraw(q,false);
  }
  /* ---- 绘制 ---- */
  const up=k=>{const m=Q[k];if(m.a.length){gl.bindBuffer(gl.ARRAY_BUFFER,m.ib);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.a),gl.DYNAMIC_DRAW)}};
  const all=(ink=false)=>{for(const k in Q){const m=Q[k];if(m.a.length&&(!ink||m.ink)){gl.bindVertexArray(m.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,m.n,m.a.length/13)}}};
  for(const k in Q)up(k);
  const Lg=V3.norm([.68,1,-.36]),c0=[0,0,-20],LM=mul(ortho(34,34,1,140),look(V3.sub(c0,Lg.map(v=>-v*70)),c0));
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER,shFb);gl.viewport(0,0,SH,SH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(PS.p);bindRig(PS.u);gl.uniformMatrix4fv(PS.u.uL,false,LM);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3);all();gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
  const hz=(()=>{const f=V3.norm(V3.sub(tar,eye));return clamp(-Math.tan(Math.asin(f[1]))/tn*1,-1,1.5)-.1})();
  gl.depthMask(false);gl.useProgram(PK.p);gl.bindVertexArray(empty);let u=PK.u;gl.uniform3fv(u.uTop,mode==='lab'?[.115,.208,.39]:top);gl.uniform3fv(u.uFog,mode==='lab'?[.47,.68,.87]:fogC);gl.uniform1f(u.uHz,mode==='lab'?-1.2:hz);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthMask(true);
  const com=u=>{gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform3fv(u.uFog,fogC);gl.uniform3fv(u.uCam,eye);gl.uniform2f(u.uFd,Dg+16,Dg+68);gl.uniform3fv(u.uSun,Lg);gl.uniform3fv(u.uSC,sun.map(v=>v*.62))};
  gl.useProgram(PM.p);u=PM.u;bindRig(u);com(u);gl.uniformMatrix4fv(u.uL,false,LM);gl.uniform1f(u.uA,1);gl.uniform1f(u.uD,D);gl.uniform1f(u.uT,t);gl.uniform3fv(u.uEdge,edge);gl.uniform4f(u.uLn,N,lw,active?S.px:0,active&&mode==='play'&&S.intro<=0?1:0);
  gl.uniform3f(u.uAmb,.60,.65,.76);gl.uniform3f(u.uGr,.42,.42,.50);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,shTex);gl.uniform1i(u.uSh,0);all();
  gl.useProgram(PO.p);u=PO.u;bindRig(u);
  gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform3fv(u.uCam,eye);
  gl.uniform1f(u.uWidth,Math.tan(fov*.5)*2*(active?1.16:1.78)/H);

  /* 半透明光门面板 */
  gl.enable(gl.BLEND);gl.depthMask(false);
  if(active&&S.gates.length){gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);for(const k in Q)Q[k].a.length=0;for(const q of[...S.gates].sort((a,b)=>b.z-a.z))gateDraw(q,true);up('slab');up('ball');gl.useProgram(PM.p);gl.uniform1f(PM.u.uA,.62);all()}
  if(sp.length){gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(PQ.p);u=PQ.u;gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform3f(u.uR,view[0],view[4],view[8]);gl.uniform3f(u.uU,view[1],view[5],view[9]);gl.bindTexture(gl.TEXTURE_2D,atlas);gl.uniform1i(u.uTx,0);
    gl.bindVertexArray(qVao);gl.bindBuffer(gl.ARRAY_BUFFER,qBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(sp),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLES,0,6,sp.length/11)}
  gl.depthMask(true);
}
const big2=n=>String(Math.max(1,Math.ceil(n)));
const TEAL=[.06,.72,.66],CORAL=[.95,.24,.26],VIOLET=[.5,.34,.95];
const twid=t=>[...t].reduce((a,k)=>a+(k>'⺀'?1.32:.86),0);
function drawRig(kind,x,z,y,scale,yaw,recoil=0,lean=0){
  put(kind,x,y,z,scale,WH,yaw,0,0,lean);
  if(kind==='armor')put('armorBarrel',x,y,z-.22*recoil,scale,WH,yaw);
}
function drawPod(c,t){
  const {x,z,kind,team}=c,bob=.09*Math.sin(t*3),scale=crateRadius();
  const color=team?[1,.66,.2]:kind==='men'?[.39,1,.62]:[.35,.9,1];
  put('crate',x,0,z,scale,WH,0,c.hit>0?.42:0);
  spr(-7,x,.035,z,1.36,1.1,INK,.19);
  glow(x,2.4,z,1.48,color,.55);
  let label;
  if(rigs[kind]){
    drawRig(kind,x,z,2.04+bob+(kind==='skiff'?.48:0),.68,1.08+.18*Math.sin(t*1.8));
    label=rigs[kind].name;
  }else if(team){
    const role=crews[team];
    put(bodies[role],x,1.91+bob,z,.83,WH,2.6);
    put(role===4?'culverin':'g_'+team,x,1.91+bob,z,.83,WH,2.6);
    label=teamNames[team]+'×3';
  }else if(kind==='men'){
    for(const k of [-.39,.39])put('manL',x+k,1.86+bob,z,.77,WH,Math.PI);
    label='增援+'+c.count;
  }else{
    put('g_'+kind,x-.42,1.02+bob,z,1.57,WH,Math.PI/2);
    label=WP[kind].n;
  }
  text(label,x,3.97+bob,z,Math.min(.54,3.16/twid(label)),color);
  text(String(c.hp),x,1.36,z-1.2,.89+Math.max(0,c.hit)*1.1,WH);
  hpBar(x,.58,z-1.31,.93,c.hp/c.max);
}
function gateDraw(q,glass){
  if(q.dead&&(q.used||q.z<-3))return;
  const x=q.x,w=q.w-.2,buff=q.op==='rate'||q.op==='pow',good=buff||q.op==='×'||q.op==='+'&&q.v>=0,c=buff?VIOLET:good?TEAL:CORAL,l=c.map(v=>Math.min(1,v*.6+.5));
  if(glass){put('slab',x,1.95,q.z,w-.12,c,0,-3,0,0,1.75,.05);return}
  for(const s of[-1,1]){put('post',x+s*w,0,q.z,1,c);put('strip',x+s*(w-.2),2.0,q.z,.035,l,0,0,0,0,1.65,.1)}
  put('slab',x,3.95,q.z,w-.1,c,0,0,0,0,.17,.2);put('strip',x,3.76,q.z,w-.25,l,0,0,0,0,.035,.1);put('strip',x,.2,q.z,w-.25,l,0,0,0,0,.03,.1);
  put('ball',x,4.12,q.z,.36,c,0,0,0,0,.36,.2);text(good?'+':'−',x,4.12,q.z-.35,.3,WH);
  spr(-7,x,.045,q.z-.7,w,1.7,c,.32);
  if(q.until){
    const left=clamp((q.until-S.t)/q.duration,0,1);
    put('strip',x,.09,q.z-1,w,[.12,.17,.24],0,0,0,0,.055,.17);
    put('strip',x-w*(1-left),.16,q.z-1,Math.max(.001,w*left),left<.25?GOLD:WH,0,0,0,0,.035,.13);
    if(Math.abs(S.px-x)<=w)spr(-6,x,.08,1.45,w,.55,c,.95);
  }
  const s=buff?(q.op==='rate'?'射速+':'威力+')+q.v+'%':q.op==='+'?(q.v<0?'−'+-q.v:'+'+q.v):q.op+q.v;
  text(s,x,2,q.z-.4,Math.min(1.12,(w*1.5)/twid(s)),WH);
}
let prev=0;
function loop(n){
  const raw=(n-prev)/1000||0,dt=Math.min(.04,raw);prev=n;
  if(mode==='lab')updateLab(Math.min(raw,.1));
  if(mode==='play'){step(dt);if(mode==='play')hud()}
  if(mode==='review'){
    S.boss.phase=n*.002;S.boss.t=n*.001;
    S.shots=[-3.87,-1.72,1.73].map((x,i)=>({x,z:2+(n*.009+i*2.1)%8,w:'pistol'}));
    // Replay a tank round in the model viewer without advancing combat.
    const age=(n*.001)%1.55,rig=S.vehicles[1],dock=parking('armor');
    const start=dock.z+rigs.armor.barrel,target=9.25,flight=(target-start)/rigs.armor.speed;
    rig.flash=age<.075?.075-age:0;
    S.fx.length=0;
    if(age<flight)S.shots.push({x:dock.x,y:1.72,start,z:start+age*rigs.armor.speed,max:target,w:'rocket',vehicle:'armor'});
    else if(age-flight<TANK_PLUME_TIME){
      puff('impact',dock.x,target,.08,2.6,GOLD,TANK_PLUME_TIME,{tank:true});
      Object.assign(S.fx[0],{t:age-flight,seed:3.2});
    }
  }
  if(ok&&!gl.isContextLost()&&mode!=='map')render(mode==='pause'?0:dt,n/1000);
  // 跟不上时自动降低分辨率
  if(raw>.024&&raw<.2)slow++;else slow=Math.max(0,slow-.5);if(slow>50&&dpr>1){dpr=Math.max(1,dpr*.8);slow=0;size()}
  requestAnimationFrame(loop);
}
function fortressView(){
  newGame(1);mode='review';S.intro=0;S.n=5;S.vis.length=5;
  S.specialists=[0,1,2,4,5];S.kits=['pistol','pistol','pistol','rocket','flame'];
  S.vehicles=['bike','armor'].map(kind=>({kind,side:1,flash:0}));
  const layout=[[-1.13,-1.89],[0,.05],[1.14,-1.82],[-1.78,1.32],[1.78,1.32]];
  S.vis.forEach((v,i)=>{[v.x,v.z]=layout[i]});
  boss(0);S.boss.z=22;S.boss.s=1.23;
  for(let i=0;i<20;i++)foe((i%5-2)*1.91+Math.sin(i)*.57,9+Math.floor(i/5)*2.55+Math.cos(i)*.84,10,i%2);
  for(const id of ['home','top','gun','bb'])$(id).hidden=true;
  cv.addEventListener('click',home,{once:true});
}
function start(d){
  take(d);
  try{if(!ok)throw 0;init();size()}catch(e){ok=false;console.error(e)}
  home();if(ok&&location.search==='?lab')$('debug').click();
  if(ok&&location.search==='?fortress')fortressView();if(!ok){$('where').textContent='这个浏览器没有开启 WebGL2，无法显示 3D 画面。';$('go').disabled=$('tomap').disabled=$('toup').disabled=$('drill').disabled=true}
  requestAnimationFrame(loop);
}
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();pause()});cv.addEventListener('webglcontextrestored',()=>{init();size()});
const hot=window.claude?.hot;hot?.snapshot?.(()=>save);
if(hot?.ready)hot.ready(start);else start(hot?.data);
window.__game={laneX,laneAt,threat,lanesOf,diffOf,WP,SONG,playBar,jingle,get jEnd(){return jEnd},tris:()=>Object.fromEntries(Object.entries(MESH).map(([k,v])=>[k,v.length/30])),get ac(){return ac},get kind(){return mkind},get S(){return S},get mode(){return mode},save,step,play,expUp,get save(){return save}};
