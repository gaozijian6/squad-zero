/* ================= 3D 引擎（WebGL2，无外部依赖） ================= */
const cv=$('c'),gl=cv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let drag=null,HW=200,W=1,H=1;
cv.addEventListener('pointerdown',e=>{drag=e.clientX;try{cv.setPointerCapture(e.pointerId)}catch(x){}});
cv.addEventListener('pointermove',e=>{if(mode!=='play')return;if(e.pointerType==='mouse'){S.raw=(e.clientX-W/2)/HW*LANE;return}if(drag!==null){S.raw=clamp(S.raw+(e.clientX-drag)/HW*LANE*1.3,-S.hw,S.hw);drag=e.clientX}});
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,()=>{drag=null;if(S&&mode==='play'&&S.lane!==undefined&&!S.block)S.raw=laneX(S.lane)});

let ok=!!gl;
const COM=`#version 300 es
precision highp float;`;
const BEND=`uniform vec2 uB;vec3 bend(vec3 p){float d=max(0.,-p.z);p.y-=d*d*uB.y;p.x+=d*d*uB.x;return p;}`;
const ROT=`layout(location=0) in vec3 aP;layout(location=1) in vec3 aN;layout(location=2) in vec4 aC;layout(location=3) in vec3 iP;layout(location=4) in vec3 iS;layout(location=5) in vec3 iR;layout(location=6) in vec4 iT;
vec3 rt(vec3 p){float s=sin(iR.z),k=cos(iR.z);p.xy=vec2(p.x*k-p.y*s,p.x*s+p.y*k);s=sin(iR.y);k=cos(iR.y);p.yz=vec2(p.y*k-p.z*s,p.y*s+p.z*k);s=sin(iR.x);k=cos(iR.x);p.xz=vec2(p.x*k+p.z*s,-p.x*s+p.z*k);return p;}`;
const FOG=`uniform vec3 uFog,uCam;uniform vec2 uFd;vec3 fog(vec3 c,vec3 p){return mix(c,uFog,smoothstep(uFd.x,uFd.y,length(p-uCam))*.94);}`;
function prog(v,f){
  const p=gl.createProgram();for(const[t,s]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,COM+s);gl.compileShader(h);if(!gl.getShaderParameter(h,gl.COMPILE_STATUS)&&!gl.isContextLost())throw Error(gl.getShaderInfoLog(h));gl.attachShader(p,h)}
  gl.linkProgram(p);const u={};for(let i=0,n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS)||0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name]=gl.getUniformLocation(p,a.name)}return{p,u};
}
let PM,PS,PK,PQ,shTex,shFb,qVao,qBuf,atlas,empty;
const SH=2048,Q={},CH='!0123456789+−×÷%手枪机关霰弹火箭筒冰冻电弧升级空袭射速威力';
function init(){
  PM=prog(ROT+BEND+`uniform mat4 uVP,uL;out vec3 vN,vP,vW;out vec4 vC;out vec3 vS;out float vF;
void main(){vec3 w=rt(aP*iS)+iP;vN=rt(aN/iS);vC=vec4(aC.rgb*iT.rgb,aC.a);vF=iT.a;vec4 s=uL*vec4(w,1.);vS=s.xyz*.5+.5;vW=w;vP=bend(w);gl_Position=uVP*vec4(vP,1.);}`,
`uniform vec3 uSun,uSC,uAmb,uGr,uEdge;uniform float uA,uD,uT;uniform vec4 uLn;uniform highp sampler2DShadow uSh;in vec3 vN,vP,vW;in vec4 vC;in vec3 vS;in float vF;out vec4 o;`+FOG+`
float h2(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);return fract(p.x*p.y*61.7);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float ln(float d,float w){float a=fwidth(d)+.004;return 1.-smoothstep(w,w+a,abs(d));}
// 路面：细颗粒、接缝、裂纹、胎痕、标线（漆面有磨损）
vec3 road(vec2 p,float far){float li=clamp(floor(p.x/uLn.y+uLn.x*.5),0.,uLn.x-1.),lc=(li-(uLn.x-1.)*.5)*uLn.y,lx=p.x-lc,hw=uLn.x*uLn.y*.5;float n=ns(p*.45),n2=ns(p*2.3+7.),g=h2(floor(p*22.));vec3 c=mix(vec3(.655,.665,.69),vec3(.745,.75,.77),n*.7+n2*.3);
c*=1.+(g-.5)*.10*(1.-far)+(ns(p*9.)-.5)*.07*(1.-far);
c*=1.-.10*smoothstep(.5,.0,abs(abs(lx)-uLn.y*.27))*(.4+.6*ns(vec2(p.x*3.,p.y*.12)));
c*=1.-.13*smoothstep(.72,.84,ns(p*.33+31.));
float j=mod(p.y,12.)-6.;c*=1.-.38*ln(j,.035);c*=1.+.10*ln(j-.09,.03);
float cr=abs(ns(p*.9+vec2(3.,11.))+.35*ns(p*3.1)-.67);c*=1.-.34*smoothstep(.016,.004,cr)*smoothstep(.66,.76,ns(p*.21+5.))*(1.-far);
float w=.80+.2*smoothstep(.25,.5,ns(p*4.+13.));float m=0.;
if(abs(p.x)<hw-uLn.y*.5)m=max(m,ln(uLn.y*.5-abs(lx),.075)*step(mod(p.y,6.),3.2));m=max(m,ln(abs(p.x)-hw,.07));
c=mix(c,vec3(.97,.975,.98),m*w);
vec2 a=vec2(abs(lx),mod(p.y,54.)-27.);float v=0.;for(int i=0;i<3;i++){float y=a.y-float(i)*1.15+a.x*.9;v=max(v,ln(y,.2)*step(a.x,uLn.y*.27)*step(abs(p.x),hw));}
c=mix(c,mix(vec3(.97),uEdge,.75),v*w*.85);
if(uLn.w>.0&&abs(p.x-uLn.z)<uLn.y*.5-.06){float eg=smoothstep(uLn.y*.5-.45,uLn.y*.5-.06,abs(p.x-uLn.z));c=mix(c,vec3(.25,.75,1.),uLn.w*(.10+.35*eg));}
if(abs(p.x)>hw+.24){float s=step(.5,fract((p.y+abs(p.x))*.55));c=mix(c,mix(vec3(.93),uEdge,s),.92*w);}
return c;}
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float sh=1.;
if(all(greaterThan(vS,vec3(0.)))&&all(lessThan(vS,vec3(1.)))){sh=0.;float b=.0012+.0022*(1.-max(dot(N,uSun),0.));for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)sh+=texture(uSh,vec3(vS.xy+vec2(i,j)/2048.,vS.z-b));sh/=9.;}
float fl=max(vF,0.);vec3 bc=vC.rgb;float al=uA;
if(vF<-.5&&vF>-1.5)bc=road(vec2(vW.x,uD-vW.z),smoothstep(18.,60.,length(vP-uCam)));
else if(vF<-1.5&&vF>-2.5&&abs(N.y)<.5){float u=(abs(N.x)>.5?vW.z-uD:vW.x),y=vW.y;vec2 q=vec2(fract(u*.8),fract(y*.62));float k=step(.22,q.x)*step(q.x,.78)*step(.25,q.y)*step(q.y,.8);bc*=mix(1.,.86+.08*h2(floor(vec2(u*.8,y*.62))),k);bc*=.86+.14*smoothstep(-7.,2.,y);}
else if(vF<-3.5){float f=pow(1.-abs(dot(N,V)),2.2);o=vec4(mix(vec3(.12,.62,.95),vec3(.8,.97,1.),f),clamp(.07+f*.7,0.,.8));return;}
else if(vF<-2.5){float y=clamp((vW.y-.2)/3.5,0.,1.),sw=smoothstep(.10,.0,abs(fract((vW.x*.5+vW.y)*.16-uT*.35)-.5));bc=mix(bc*1.15,vec3(1.),.12+.35*sw+.25*smoothstep(.93,1.,y));
al=mix(.80,.42,y)+.2*sw+.05*sin(vW.y*26.);o=vec4(fog(bc,vP),clamp(al,0.,.92));return;}
float d=max(dot(N,uSun),0.)*sh;vec3 c=bc*(mix(uGr,uAmb,N.y*.5+.5)+uSC*d);
c+=uSC*pow(max(dot(N,normalize(uSun+V)),0.),40.)*.22*sh+uFog*pow(1.-max(dot(N,V),0.),3.)*.14;
c=mix(c,vC.rgb*1.12,vC.a);c=mix(c,vec3(1.),fl);c=mix(c,1.-exp(-c*1.6),.35);c=mix(vec3(dot(c,vec3(.3,.59,.11))),c,1.16);o=vec4(fog(c,vP),uA);}`);
  PS=prog(ROT+`uniform mat4 uL;void main(){gl_Position=uL*vec4(rt(aP*iS)+iP,1.);}`,`void main(){}`);
  PK=prog(`out vec2 v;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);v=p;gl_Position=vec4(p,.9999,1.);}`,
`uniform vec3 uTop,uFog;uniform float uHz;in vec2 v;out vec4 o;void main(){o=vec4(mix(uFog,uTop,smoothstep(uHz,1.2,v.y)),1.);}`);
  PQ=prog(BEND+`layout(location=0) in vec2 aP;layout(location=1) in vec3 iP;layout(location=2) in vec3 iS;layout(location=3) in vec4 iC;layout(location=4) in float iU;uniform mat4 uVP;uniform vec3 uR,uU;out vec2 v;out vec4 vC;flat out float vU;
// iU：≥0 文字；-1 光晕 -2 血条 -3 弹道 -4 枪焰 -5 烟 -6 地面圈 -7 地面渍
void main(){v=aP;vC=iC;vU=iU;vec3 w;if(iU<-2.5&&iU>-3.5)w=bend(iP+vec3(0.,0.,-aP.y*iS.y))+uR*aP.x*iS.x;else if(iU<-5.5)w=bend(iP+vec3(aP.x*iS.x,0.,aP.y*iS.y));else w=bend(iP)+uR*(aP.x*iS.x+iS.z)+uU*aP.y*iS.y;gl_Position=uVP*vec4(w,1.);}`,
`uniform sampler2D uTx;in vec2 v;in vec4 vC;flat in float vU;out vec4 o;
float h2(vec2 p){p=fract(p*vec2(.1031,.11369));p+=dot(p,p.yx+19.19);return fract(p.x*p.y*61.7);}
float ns(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
void main(){float r=length(v);
if(vU<-6.5){float e=.78+.22*ns(v*3.+vC.r*40.);float a=smoothstep(e,e-.28,r)*vC.a;o=vec4(vC.rgb*a,a);}
else if(vU<-5.5){float a=smoothstep(.16,.0,abs(r-.82))*vC.a;o=vec4(vC.rgb*a,a*.8);}
else if(vU<-4.5){float a=smoothstep(1.,.15,r+ns(v*2.6+vC.a*9.)*.45)*vC.a;o=vec4(vC.rgb*(.86+.2*v.y)*a,a);}
else if(vU<-3.5){float an=atan(v.y,v.x),k=pow(abs(cos(an*2.5+vC.a*20.)),5.);float a=clamp(exp(-r*4.2)*1.9+k*exp(-r*2.6)*1.1,0.,1.)*smoothstep(1.,.55,r);o=vec4(mix(vC.rgb,vec3(1.,.98,.86),smoothstep(.45,.95,a))*a,a*.75);}
else if(vU<-2.5){float t=v.y*.5+.5,w=mix(.12,.95,smoothstep(0.,.86,t))*smoothstep(1.,.9,t);float x=abs(v.x)/max(w,.01);float a=smoothstep(1.,.1,x)*smoothstep(0.,.5,t);vec3 c=mix(vC.rgb*vec3(1.,.55,.4),vC.rgb,t);c=mix(c,vec3(1.,.99,.9),smoothstep(.62,.05,x)*smoothstep(.45,.85,t));o=vec4(c*a,a*.85)*vC.a;}
else if(vU<-1.5){vec2 q=abs(v);o=vec4(vC.rgb*vC.a,vC.a)*step(max(q.x,q.y),1.);}else if(vU<0.){float a=max(0.,1.-length(v));a*=a;o=vec4(vC.rgb*a*vC.a,a*vC.a*.85);}else{vec2 c=vec2(mod(vU,8.),floor(vU/8.));vec4 t=texture(uTx,(c+vec2(v.x*.49+.5,.5-v.y*.49))/vec2(8.,5.));float a=t.a*vC.a;o=vec4(mix(vec3(.11,.14,.2),vC.rgb,t.r)*a,a);}}`);
  shTex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,shTex);gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,SH,SH,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
  for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
  shFb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,shFb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,shTex,0);gl.drawBuffers([gl.NONE]);gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  for(const k in MESH){
    const vao=gl.createVertexArray(),vb=gl.createBuffer(),ib=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,vb);gl.bufferData(gl.ARRAY_BUFFER,MESH[k],gl.STATIC_DRAW);
    [[0,3,0],[1,3,12],[2,4,24]].forEach(([l,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o)});gl.bindBuffer(gl.ARRAY_BUFFER,ib);
    [[3,3,0],[4,3,12],[5,3,24],[6,4,36]].forEach(([l,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,52,o);gl.vertexAttribDivisor(l,1)});Q[k]={vao,ib,n:MESH[k].length/10,a:[]};
  }
  qVao=gl.createVertexArray();gl.bindVertexArray(qVao);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,1,1,-1,-1,1,1,-1,1]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
  qBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,qBuf);[[1,3,0],[2,3,12],[3,4,24],[4,1,40]].forEach(([l,n,o])=>{gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,44,o);gl.vertexAttribDivisor(l,1)});
  empty=gl.createVertexArray();
  const c=document.createElement('canvas');c.width=1024;c.height=640;const g=c.getContext('2d');g.font='800 88px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=20;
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
function text(s,x,y,z,h,c,a=1){const l=[...s],w=l.map(k=>h*(k>'⺀'?1.32:.86));let o=-w.reduce((p,q)=>p+q,0)/2;l.forEach((k,i)=>{sp.push(x,y,-z,h,h,o+w[i]/2,c[0],c[1],c[2],a,CH.indexOf(k));o+=w[i]})}
let dpr=Math.min(2,devicePixelRatio||1),slow=0;
function size(){W=innerWidth;H=innerHeight;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
addEventListener('resize',size);
const hash=i=>{const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s)};
const CROWD=80,DOTS=Array.from({length:CROWD},(_,i)=>{const r=Math.sqrt(i+.3),a=i*2.4;return[Math.cos(a)*r,Math.sin(a)*r*1.12]});
const KIND=[[.45,.26,.72],[.93,.42,.15],[.3,.4,.45],[.7,.15,.16],[.16,.5,.37]];
// 画面上的小人各自有位置。人数变多时，由现有的小人一分为二，再慢慢挤向外圈
function crowd(dt){
  const V=S.vis||(S.vis=[]),want=Math.min(S.n,CROWD);
  if(!V.length&&want)for(let i=0;i<Math.min(want,S.t?1:want);i++)V.push({x:DOTS[i][0]*.36,z:DOTS[i][1]*.36,age:9,pop:0});
  if(V.length>want){V.length=want}
  S.split=(S.split||0)-dt;
  if(V.length<want&&S.split<=0){
    S.split=.2;const m=V.length,k=Math.min(want-m,Math.max(1,Math.ceil(m*.6)));   // 一轮一轮地分裂
    for(let i=0;i<k;i++){const p=V[(m-1-i+m)%m],a=Math.atan2(p.z,p.x)+R(-.7,.7);p.pop=1;p.a=a;V.push({x:p.x,z:p.z,age:0,pop:1,a,dx:Math.cos(a),dz:Math.sin(a)})}
  }
  if(S.n>(S.ln??S.n)&&V.length>=CROWD)for(const v of V)v.pop=Math.max(v.pop,.8);     // 已满员时整队鼓动一下
  S.ln=S.n;
  const gap=Math.min(.38,2.7/Math.sqrt(Math.max(1,V.length))),R0=gap*Math.sqrt(V.length)+.01,kx=Math.min(1,S.lw*.4/R0),kz=Math.min(1.9,1/kx),bz=(kz-1)*1.3;
  V.forEach((v,i)=>{
    v.age+=dt;v.fire=Math.max(0,(v.fire||0)-dt);v.pop=Math.max(0,v.pop-dt*1.9);
    if(v.age<.34){const f=dt*1.9;v.x+=v.dx*f;v.z+=v.dz*f}                             // 先从母体里挤出来
    else{const f=1-Math.exp(-dt*(v.age<1.5?3.2:8));v.x+=(DOTS[i][0]*gap*kx-v.x)*f;v.z+=(DOTS[i][1]*gap*kz-bz-v.z)*f}
  });
  S.nv=S.nv===undefined?S.n:S.nv+(S.n-S.nv)*(1-Math.exp(-dt*11));if(Math.abs(S.nv-S.n)<.6)S.nv=S.n;
}
function legs(x,y,z,w,h,C,yaw,fl,p,amp,hip,T='thigh',N='shin'){
  const c=Math.cos(yaw),n=Math.sin(yaw);
  for(const k of[-1,1]){const f=p+(k>0?Math.PI:0),a=Math.sin(f)*amp+(amp?.12:0),be=amp?.2+Math.max(0,Math.cos(f))*1.15:.06,L=.25,hx=x+k*hip*c*w,hz=z+k*hip*n*w;
    put(T,hx,y,hz,w,C,yaw,fl,a,0,h);put(N,hx-L*Math.sin(a)*n*w,y-L*Math.cos(a)*h,hz+L*Math.sin(a)*c*w,w,C,yaw,fl,a-be,0,h)}
}
function man(x,z,t,i,yaw,run,s=.92,lean=0,v){
  const p=t*11+i*1.9,b=run?Math.abs(Math.sin(p))*.1:Math.sin(t*2+i)*.015,g=v&&v.age<.6?mix(.4,1,v.age/.6):1,q=v?v.pop*Math.sin(v.pop*Math.PI):0;
  // 分裂瞬间：横向拉宽、纵向压扁，再弹回
  const w=s*g*(1+q*.45),h=s*g*(1-q*.28+(run?Math.sin(p*2)*.025:0)),ro=-lean+(run?Math.sin(p)*.04:0),fl=v?v.pop*.35:0;
  put(v&&S.vis.length>24?'manL':'man',x,b,z,w,WH,yaw,fl,run?.08:0,ro,h);put('g_'+(S?S.w:save.eq),x,b,z,w,WH,yaw,0,run?.08:0,ro,h);
legs(x,b+.58*h,z,w,h,WH,yaw,fl,p,run?.75:0,.115);
}
let menuD=0,camK=0;
function render(dt,t){
  const C=SCENE.C||(SCENE.C=Object.fromEntries(Object.entries(SCENE).map(([k,v])=>[k,hex(v)]))),top=C.sky,fogC=C.fog,sun=C.sun,edge=hex(EDGE[chap(S?S.L:selL)%EDGE.length]);
  for(const k in Q)Q[k].a.length=0;sp=[];
  const active=S&&mode!=='map',N=S?S.N:2,lw=S?S.lw:4.6,hw=N*lw/2;if(!active)menuD+=dt*1.5;const D=active?S.dist:menuD,t2=t;
  /* 镜头 */
  const as=W/H,fov=as<.8?.98:.8,tn=Math.tan(fov/2),Dg=clamp((hw+1.7)/(tn*as),13,34);
  let k=active?1-clamp(S.intro/1.7,0,1):0;k=k*k*(3-2*k);const px=active?S.px:0;
  const homeD=clamp(3.1/(tn*as),8,12),a0=Math.sin(t*.35)*.22;
  const E0=[Math.sin(a0)*homeD,2.7,Math.cos(a0)*homeD],T0=[0,mode==='home'?1.1:.2,0];
  const eh=Dg*.68,ez=Dg*.64,pit=fov/2+.1,E1=[0,eh,ez],T1=[0,0,ez-eh/Math.tan(pit)]; // 俯视角：画面上沿刚好看到路的尽头
  const sw=Math.sin(k*Math.PI)*7;let eye=E0.map((v,i)=>mix(v,E1[i],k)),tar=T0.map((v,i)=>mix(v,T1[i],k));eye[0]+=sw;
  if(active&&S.shake>0&&!calm){eye[0]+=R(-1,1)*S.shake*.9;eye[1]+=R(-1,1)*S.shake*.7}
  if(active&&S.won&&S.over){const w=1.8-S.over;eye[1]-=w*.8;eye[2]-=w*1.6}
  const roll=0;window.__cam=[...eye,...tar].map(v=>v.toFixed(3)).join();
  const view=look(eye,tar,roll),VP=mul(persp(fov,as,.5,320),view),bx=0,B=[bx,.00085];
  {const q=x=>{const w=VP[3]*x+VP[15];return(VP[0]*x+VP[12])/w};HW=Math.max(60,Math.abs(q(LANE)-q(0))*W/2)}
  /* 路面、护栏、桥墩，桥下是一座白模城市 */
  const rl=4,r0=Math.floor(D/rl);
  for(let i=-6;i<30;i++){const n=r0+i,z=n*rl-D+2;
    put('flat',0,0,z,hw+.7,WH,0,-1,0,0,1,2.01);put('slab',0,-.42,z,hw+.95,C.roadB,0,0,0,0,.4,2);put('flat',0,-8,z,120,C.floor,0,0,0,0,1,2.01);
    for(const s of[-1,1]){put('rail',s*(hw+.85),0,z,1);put('strip',s*(hw+.97),-.3,z,.05,edge,0,0,0,0,.07,1.9)}
    if(((n%6)+6)%6===0)for(const s of[-1,1])put('slab',s*(hw-1.4),-4.6,z,.7,C.roadB,0,0,0,0,3.6,.8)}
  for(let i=0;i<34;i++){const st=7,n=Math.floor(D/st)+Math.floor(i/2)-2,z=n*st-D+3,s=i&1?-1:1,h=hash(n*3+s),k=hash(n*5+s*2);put('tower',s*(hw+6+h*9+(k>.5?9:0)),-8,z,2+k*1.6,C.floor,0,-2,0,0,5+h*6.5,2+h*1.3)}
  /* 角色 */
  if(!active){
    if(mode!=='map')[[0,1.1],[-1.35,.4],[1.35,.4],[-2.5,-.9],[2.5,-.9],[-.7,-1.1],[.7,-1.1]].forEach(([x,z],i)=>{man(x,-z,t,i,Math.PI+Math.sin(t+i)*.12,false,1.2);spr(-7,x+.15,.035,-z,.55,.42,[.12,.15,.25],.35)});
  }else{
    crowd(dt);const yaw=mix(Math.PI,0,clamp(k*1.6-.3,0,1))-clamp(S.vx*.04,-.5,.5),run=S.intro<=0&&!S.boss&&!S.over&&mode==='play'||S.boss&&Math.abs(S.vx)>1;
    S.vis.forEach((v,i)=>man(px+v.x,v.z,t,i,yaw,run,.98,clamp(S.vx*.012,-.18,.18),v));
    for(const v of S.vis)if(v.fire>0){spr(-4,px+v.x+.1,1.1,v.z+1.3,.62,.62,[1,.6,.16],.75+v.fire*3);glow(px+v.x+.1,1.1,v.z+1.2,.8,[1,.6,.2],.45)}
    for(const v of S.vis){spr(-7,px+v.x+.12,.035,v.z-.05,.42,.36,[.12,.15,.25],.33);if(v.age<.5)spr(-6,px+v.x,.05,v.z,.35+v.age*1.5,.35+v.age*1.5,[.25,.85,1],1-v.age*2)}
    if(S.n>0&&k>.8)text(String(Math.round(S.nv)),px,3.5+Math.min(1,spread()*.3),0,.62,WH);
    for(const f of S.foes){const q=1+Math.sin(t*(f.k===1?15:8)+f.w)*.08,s=[1.02,.98,1.95,1.08,1.12][f.k],hop=f.k===1?Math.abs(Math.sin(t*9+f.w))*.4:0,fl=f.hit>0?.65:f.k===3&&f.z<30?.25+.25*Math.sin(t*14):0,ice=f.slow>0;
      const yw=clamp((px-f.x)*.06,-.5,.5),C=ice?[.45,.75,1.05]:KIND[f.k];put(['foe','dash','big','bomb','spit'][f.k],f.x,hop,f.z,s*(2-q),ice?[.6,1.05,1.5]:WH,yw,fl,f.k===1?.3:0,Math.sin(t*6+f.w)*.07,s*q);
      legs(f.x,hop+.57*s,f.z,s*(f.k===2?1.35:1)*(2-q),s,C,Math.PI+yw,fl,t*(f.k===1?15:9)+f.w,f.k===2?.45:.7,f.k===2?.18:.14,'fthigh','fshin');spr(-7,f.x+.1,.035,f.z,.5*s,.42*s,[.12,.13,.22],.36);
      if(f.z<70)hpBar(f.x,hop+(f.k===2?3.95:2.2),f.z,f.k===2?.85:.42,clamp(f.hp/f.max,0,1));
      if(f.k===2&&f.hp<f.max)text(big2(f.hp),f.x,4.4,f.z,.45,WH)}
    for(const c of S.chests){put('crate',c.x,0,c.z,Math.min(1.08,lw*.36),WH,Math.sin(t*2)*.05,c.hit>0?.45:0);spr(-7,c.x+.2,.03,c.z,1.7,1.3,[.12,.15,.25],.35);glow(c.x,2.7,c.z,1.7,[.3,.85,1],.5);if(c.kind==='men')for(const k of[-.45,.45])put('manL',c.x+k,1.75+Math.sin(t*3)*.08,c.z,.72,WH,Math.PI);else put('g_'+c.kind,c.x-.2,1.35+Math.sin(t*3)*.1,c.z,1.9,WH,Math.PI/2+Math.sin(t*1.4)*.5);text(big2(c.hp),c.x,1.05,c.z-1.45,.56,WH)}
    for(const q of S.walls)for(let z=q.z;z<q.z+q.len;z+=4)if(z>-14&&z<FAR){const a=z===q.z;put('slab',q.x,.38,z+2,.13,[.93,.95,.98],0,0,0,0,.38,1.96);put('strip',q.x,.8,z+2,.1,[1,.55,.12],0,0,0,0,.04,1.96);if(a){put('slab',q.x,.7,z,.2,[.16,.2,.28],0,0,0,0,.7,.2);put('ball',q.x,1.55,z,.24,[1,.5,.1])}}
    for(const q of S.groups){let f=null;for(const a of q.a)if(a.hp>0&&a.z>1&&(!f||a.z<f.z))f=a;if(!f||f.z>78)continue;const v=threat(q);text('!'+v,S.final?f.x:q.x,f.k===2?5.2:3.1,f.z,.62,v>S.n?[1,.42,.36]:v>S.n*.6?[1,.83,.3]:[.62,1,.66])}
    for(const c of S.coins)if(c.z<78){put('coin',c.x,.75+Math.sin(t*4+c.z)*.06,c.z,1,WH,t*3+c.x,0,Math.PI/2);spr(-7,c.x+.1,.03,c.z,.3,.2,[.12,.15,.25],.3)}
    for(const b of S.strike)if(b.t>0){const u=b.t/.55;spr(-6,b.x,.05,b.z,4.2*(1.1-u*.5),4.2*(1.1-u*.5),[1,.5,.1],.9);put('rocket',b.x,1+(1-u)*22,b.z,2.6,WH,0,0,-Math.PI/2)}
    if(S.shield>0){const a=Math.min(1,S.shield*2);spr(-6,px,.06,0,spread()+1.5,spread()+1.5,[.15,.65,.95],a*.7)}
    for(const c of S.rolls)put('roll',c.x,.8,c.z,lw/4.7,WH,0,0,(c.z*1.2)%TAU);
    const Bo=S.boss;if(Bo){const q=1+Math.sin(t*3.4)*.035;put('boss',Bo.x,0,Bo.z,Bo.s*(2-q),S.big?[.72,.75,1.75]:WH,Math.sin(t*.9)*.15,Bo.hit>0&&Math.sin(t*50)>0?.45:0,Math.sin(t*2)*.03,Math.sin(t*1.7)*.05,Bo.s*q)}
    for(const s of S.shots){const W=WP[s.w];if(s.w==='rocket'){put('rocket',s.x,1.1,s.z,1.15,WH);spr(-3,s.x,1.08,s.z-1.2,.2,.7,W.c,.9);glow(s.x,1.08,s.z-.6,.7,W.c,.5)}
      else spr(-3,s.x,1.05,s.z,s.w==='mg'?.2:s.w==='shotgun'?.2:.25,s.w==='shotgun'?.8:1.4,W.c,1);spr(-7,s.x+.1,.04,s.z,.22,.8,W.c,.2)}
    for(const d of S.drops)if(d.t>=0&&d.beam){const q=d.t/1.15;for(let z=-2;z<36;z+=2)spr(-7,d.x,.04,z,lw*.45,1.6,[1,.2,.2],.12+q*.3);for(const k of[-1,1])put('strip',d.x+k*lw*.45,.05,16,.05,[1,.25,.2],0,0,0,0,.03,18)}else if(d.t>=0){const q=d.t/1.15;spr(-7,d.x,.04,0,lw*.48,1.55,[.95,.22,.16],.28);spr(-6,d.x,.05,0,lw*.54,1.75,[.95,.2,.14],1);spr(-6,d.x,.05,0,1.75*(1.05-q)+.1,1.75*(1.05-q)+.1,[1,.75,.2],.9);put('ball',d.x,(1-q*q)*16+.5,(1-q)*9,.7,IRON,0,0,0,0,.85)}
    for(const f of S.fx){const q=f.t/f.l,s=f.s||.2;
      if(f.k==='bolt'){for(let i=0;i<=8;i++){const u=i/8,j=i%8?R(-.22,.22):0;glow(mix(f.x,f.x2,u)+j,1.1+j,mix(f.z,f.z2,u),.34,f.c,.95);if(i%2)spr(-4,mix(f.x,f.x2,u)+j,1.1+j,mix(f.z,f.z2,u),.3,.3,[.9,.85,1],.8)}}else if(f.k==='smoke')spr(-5,f.x,f.y,f.z,s*(.6+q),s*(.6+q),f.c,(1-q)*.55);else if(f.k==='flash')spr(-4,f.x,f.y,f.z,s*(.7+q*.6),s*(.7+q*.6),f.c,1-q);
      else if(f.k==='ring')spr(-6,f.x,.06,f.z,s*(.3+q),s*(.3+q),f.c,(1-q));else if(f.k==='goo')spr(-7,f.x,.03,f.z,s*Math.min(1,.4+f.t*5),s*.85*Math.min(1,.4+f.t*5),f.c,.75*Math.min(1,(1-q)*3));
      else put(f.c===GOLD?'lite':'chip',f.x,Math.max(.08,f.y),f.z,s*.75*(1-q)+.02,f.c,f.t*9+f.vx,0,f.t*11+f.vz)}
    for(const x of S.txt)text(x.s,clamp(x.x,-hw+1.6,hw-1.6),3.6+x.t*2.4,x.z-1.5,.7*x.b,x.c,clamp(2.2-x.t*2,0,1));
    for(const q of S.gates)gateDraw(q,false);
  }
  /* ---- 绘制 ---- */
  const up=k=>{const m=Q[k];if(m.a.length){gl.bindBuffer(gl.ARRAY_BUFFER,m.ib);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.a),gl.DYNAMIC_DRAW)}};
  const all=()=>{for(const k in Q){const m=Q[k];if(m.a.length){gl.bindVertexArray(m.vao);gl.drawArraysInstanced(gl.TRIANGLES,0,m.n,m.a.length/13)}}};
  for(const k in Q)up(k);
  const Lg=V3.norm([-.62,.9,.3]),c0=[0,0,-20],LM=mul(ortho(34,34,1,140),look(V3.sub(c0,Lg.map(v=>-v*70)),c0));
  gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.BLEND);
  gl.bindFramebuffer(gl.FRAMEBUFFER,shFb);gl.viewport(0,0,SH,SH);gl.clear(gl.DEPTH_BUFFER_BIT);gl.useProgram(PS.p);gl.uniformMatrix4fv(PS.u.uL,false,LM);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,3);all();gl.disable(gl.POLYGON_OFFSET_FILL);
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,cv.width,cv.height);gl.clear(gl.DEPTH_BUFFER_BIT|gl.COLOR_BUFFER_BIT);
  const hz=(()=>{const f=V3.norm(V3.sub(tar,eye));return clamp(-Math.tan(Math.asin(f[1]))/tn*1,-1,1.5)-.1})();
  gl.depthMask(false);gl.useProgram(PK.p);gl.bindVertexArray(empty);let u=PK.u;gl.uniform3fv(u.uTop,top);gl.uniform3fv(u.uFog,fogC);gl.uniform1f(u.uHz,hz);gl.drawArrays(gl.TRIANGLES,0,3);gl.depthMask(true);
  const com=u=>{gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform2fv(u.uB,B);gl.uniform3fv(u.uFog,fogC);gl.uniform3fv(u.uCam,eye);gl.uniform2f(u.uFd,Dg+26,Dg+94);gl.uniform3fv(u.uSun,Lg);gl.uniform3fv(u.uSC,sun.map(v=>v*.62))};
  gl.useProgram(PM.p);u=PM.u;com(u);gl.uniformMatrix4fv(u.uL,false,LM);gl.uniform1f(u.uA,1);gl.uniform1f(u.uD,D);gl.uniform1f(u.uT,t);gl.uniform3fv(u.uEdge,edge);gl.uniform4f(u.uLn,N,lw,active?S.tx:0,active&&mode==='play'&&S.intro<=0?1:0);
  gl.uniform3f(u.uAmb,.60,.65,.76);gl.uniform3f(u.uGr,.42,.42,.50);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,shTex);gl.uniform1i(u.uSh,0);all();
  /* 半透明光门面板 */
  gl.enable(gl.BLEND);gl.depthMask(false);
  if(active&&(S.gates.length||S.shield>0)){gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);for(const k in Q)Q[k].a.length=0;for(const q of[...S.gates].sort((a,b)=>b.z-a.z))gateDraw(q,true);if(S.shield>0)put('ball',px,.2,0,spread()+1.35,WH,0,-4,0,0,2.7);up('slab');up('ball');gl.useProgram(PM.p);gl.uniform1f(PM.u.uA,.62);all()}
  if(sp.length){gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(PQ.p);u=PQ.u;gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform2fv(u.uB,B);gl.uniform3f(u.uR,view[0],view[4],view[8]);gl.uniform3f(u.uU,view[1],view[5],view[9]);gl.bindTexture(gl.TEXTURE_2D,atlas);gl.uniform1i(u.uTx,0);
    gl.bindVertexArray(qVao);gl.bindBuffer(gl.ARRAY_BUFFER,qBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(sp),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLES,0,6,sp.length/11)}
  gl.depthMask(true);
}
const big2=n=>String(Math.max(1,Math.ceil(n)));
const TEAL=[.06,.72,.66],CORAL=[.95,.24,.26],VIOLET=[.5,.34,.95];
const twid=t=>[...t].reduce((a,k)=>a+(k>'⺀'?1.32:.86),0);
function gateDraw(q,glass){
  if(q.dead&&(q.used||q.z<-3))return;
  const x=q.x,w=q.w-.2,buff=q.op==='rate'||q.op==='pow',good=buff||q.op==='×'||q.op==='+'&&q.v>=0,c=buff?VIOLET:good?TEAL:CORAL,l=c.map(v=>Math.min(1,v*.6+.5));
  if(glass){put('slab',x,1.95,q.z,w-.12,q.hit>0?l:c,0,-3,0,0,1.75,.05);return}
  for(const s of[-1,1]){put('post',x+s*w,0,q.z,1,c);put('strip',x+s*(w-.2),2.0,q.z,.035,l,0,0,0,0,1.65,.1)}
  put('slab',x,3.95,q.z,w-.1,c,0,0,0,0,.17,.2);put('strip',x,3.76,q.z,w-.25,l,0,0,0,0,.035,.1);put('strip',x,.2,q.z,w-.25,l,0,0,0,0,.03,.1);
  put('ball',x,4.12,q.z,.36,c,0,0,0,0,.36,.2);text(good?'+':'−',x,4.12,q.z-.35,.3,WH);
  spr(-7,x,.045,q.z-.7,w,1.7,c,.32);
  if(q.amp){put('strip',q.x0,.05,q.z,q.amp+w,l,0,0,0,0,.025,.06);for(const s of[-1,1])put('ball',q.x0+s*(q.amp+w*.5),.12,q.z,.16,c)}   // 移动门的滑轨
  const s=buff?(q.op==='rate'?'射速+':'威力+')+q.v+'%':q.op==='+'?(q.v<0?'−'+-q.v:'+'+q.v):q.op+q.v;
  text(s,x,2,q.z-.4,Math.min(1.12,(w*1.5)/twid(s))*(1+Math.max(0,q.hit)*2.4),WH);
}
let prev=0;
function loop(n){
  const raw=(n-prev)/1000||0,dt=Math.min(.04,raw);prev=n;
  if(mode==='play'){step(dt);if(mode==='play')hud()}
  if(ok&&!gl.isContextLost()&&mode!=='map')render(mode==='pause'?0:dt,n/1000);
  // 跟不上时自动降低分辨率
  if(raw>.024&&raw<.2)slow++;else slow=Math.max(0,slow-.5);if(slow>50&&dpr>.8){dpr=Math.max(.8,dpr*.8);slow=0;size()}
  requestAnimationFrame(loop);
}
function start(d){
  take(d);
  try{if(!ok)throw 0;init();size()}catch(e){ok=false;console.error(e)}
  home();if(!ok){$('where').textContent='这个浏览器没有开启 WebGL2，无法显示 3D 画面。';$('go').disabled=$('tomap').disabled=$('toup').disabled=true}
  requestAnimationFrame(loop);
}
cv.addEventListener('webglcontextlost',e=>{e.preventDefault();pause()});cv.addEventListener('webglcontextrestored',()=>{init();size()});
const hot=window.claude?.hot;hot?.snapshot?.(()=>save);
if(hot?.ready)hot.ready(start);else start(hot?.data);
window.__game={laneX,laneAt,threat,lanesOf,diffOf,pickPerk,useStrike,useShield,WP,SONG,playBar,jingle,get jEnd(){return jEnd},tris:()=>Object.fromEntries(Object.entries(MESH).map(([k,v])=>[k,v.length/30])),FIRE,get ac(){return ac},get kind(){return mkind},get S(){return S},get mode(){return mode},save,step,play,expUp,get save(){return save}};
