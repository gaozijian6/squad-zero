/* ================= 3D 引擎（WebGL2，无外部依赖） ================= */
const cv=$('c'),gl=cv.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
let drag=null,HW=200,W=1,H=1;
cv.addEventListener('pointerdown',e=>{drag=e.clientX;try{cv.setPointerCapture(e.pointerId)}catch(x){}});
cv.addEventListener('pointermove',e=>{if(mode!=='play')return;if(e.pointerType==='mouse'){S.tx=(e.clientX-W/2)/HW*LANE;return}if(drag!==null){S.tx+=(e.clientX-drag)/HW*LANE*1.25;drag=e.clientX}});
for(const n of['pointerup','pointercancel'])cv.addEventListener(n,()=>drag=null);

const V3={sub:(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],cross:(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot:(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],norm:a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l)}};
const mul=(a,b)=>{const o=new Float32Array(16);for(let c=0;c<4;c++)for(let r=0;r<4;r++)for(let k=0;k<4;k++)o[c*4+r]+=a[k*4+r]*b[c*4+k];return o};
const persp=(f,a,n,r)=>{const t=1/Math.tan(f/2);return[t/a,0,0,0,0,t,0,0,0,0,(r+n)/(n-r),-1,0,0,2*r*n/(n-r),0]};
const ortho=(w,h,n,f)=>[1/w,0,0,0,0,1/h,0,0,0,0,2/(n-f),0,0,0,(f+n)/(n-f),1];
const look=(e,t,roll=0)=>{const z=V3.norm(V3.sub(e,t)),x=V3.norm(V3.cross([Math.sin(roll),Math.cos(roll),0],z)),y=V3.cross(z,x);return[x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,-V3.dot(x,e),-V3.dot(y,e),-V3.dot(z,e),1]};
const rot=(p,[a,b,c])=>{ // 先绕 z，再 x，再 y
  let[x,y,z]=p,s=Math.sin(c),k=Math.cos(c);[x,y]=[x*k-y*s,x*s+y*k];s=Math.sin(b);k=Math.cos(b);[y,z]=[y*k-z*s,y*s+z*k];s=Math.sin(a);k=Math.cos(a);[x,z]=[x*k+z*s,-x*s+z*k];return[x,y,z]};

// 几何体：[位置,法线] 的三角形列表
function lathe(pr,seg=14){
  const o=[],nr=pr.map((p,i)=>{const a=pr[Math.max(0,i-1)],b=pr[Math.min(pr.length-1,i+1)],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[1]-a[1])/l,-(b[0]-a[0])/l]});
  const v=(i,j)=>{const a=j/seg*TAU,c=Math.cos(a),s=Math.sin(a);return[[pr[i][0]*c,pr[i][1],pr[i][0]*s],[nr[i][0]*c,nr[i][1],nr[i][0]*s]]};
  for(let i=0;i<pr.length-1;i++)for(let j=0;j<seg;j++){const a=v(i,j),b=v(i+1,j),c=v(i+1,j+1),d=v(i,j+1);o.push(a,b,c,a,c,d)}return o;
}
const ball=(s=14,n=9)=>lathe(Array.from({length:n+1},(_,i)=>[Math.sin(i/n*Math.PI),-Math.cos(i/n*Math.PI)]),s);
const cone=(a,b,s=12)=>lathe([[0,0],[a,0],[a,.0001],[b,.9999],[b,1],[0,1]],s);
function box(bv=.12){
  const o=[],q=[-1,-1+bv,1-bv,1];
  for(let ax=0;ax<3;ax++)for(const s of[-1,1])for(let i=0;i<3;i++)for(let j=0;j<3;j++){
    const v=(a,b)=>{const p=[0,0,0];p[ax]=s;p[(ax+1)%3]=q[a];p[(ax+2)%3]=q[b];const n=p.map(c=>clamp(c,-1+bv,1-bv)),d=V3.norm(V3.sub(p,n));return[n.map((c,k)=>c+d[k]*bv),d]};
    const a=v(i,j),b=v(i+1,j),c=v(i+1,j+1),d=v(i,j+1);o.push(a,b,c,a,c,d)}
  return o;
}
const G={b:ball(),lo:ball(9,6),hi:ball(26,16),x:box(),c:cone(1,1),k:cone(1,0),t:cone(1,.7)};
// 零件：[几何, 颜色, x,y,z, sx,sy,sz, 旋转, 自发光]
function build(parts){
  const a=[];for(const[g,c,x,y,z,sx,sy=sx,sz=sx,r=[0,0,0],e=0]of parts){const fx=typeof c==='function',col=fx?0:hex(c);
    for(const[p,n]of(typeof g==='string'?G[g]:g)){const q=rot([p[0]*sx,p[1]*sy,p[2]*sz],r),m=rot(V3.norm([n[0]/sx,n[1]/sy,n[2]/sz]),r);a.push(q[0]+x,q[1]+y,q[2]+z,...m,...(fx?c(p):col),e)}}
  return new Float32Array(a);
}
const sym=f=>[-1,1].flatMap(f);
/* 曲面融合：用若干胶囊 [x,y,z,r, x2,y2,z2,r2] 和椭球 [x,y,z, rx,ry,rz] 定义体积，
   相邻部分按 k 平滑融合，再提取出一整张连续曲面（surface nets），法线取自体积梯度 */
function sculpt(parts,cell,k=.07){
  const f=(x,y,z)=>{let d=9;for(const p of parts){let e;
    if(p.length===6){const a=(x-p[0])/p[3],b=(y-p[1])/p[4],c=(z-p[2])/p[5],q=Math.hypot(a,b,c),w=Math.hypot(a/p[3],b/p[4],c/p[5]);e=w<1e-6?-Math.min(p[3],p[4],p[5]):q*(q-1)/w}
    else{const bx=p[4]-p[0],by=p[5]-p[1],bz=p[6]-p[2],t=clamp(((x-p[0])*bx+(y-p[1])*by+(z-p[2])*bz)/(bx*bx+by*by+bz*bz),0,1);e=Math.hypot(x-p[0]-bx*t,y-p[1]-by*t,z-p[2]-bz*t)-mix(p[3],p[7],t)}
    const h=Math.max(k-Math.abs(d-e),0)/k;d=Math.min(d,e)-h*h*k*.25}return d};
  const lo=[9,9,9],hi=[-9,-9,-9];for(const p of parts)for(const[c,m]of p.length===6?[[p,[p[3],p[4],p[5]]]]:[[p,[p[3],p[3],p[3]]],[p.slice(4),[p[7],p[7],p[7]]]])for(let a=0;a<3;a++){lo[a]=Math.min(lo[a],c[a]-m[a]);hi[a]=Math.max(hi[a],c[a]+m[a])}
  const n=lo.map((v,a)=>Math.ceil((hi[a]-v+cell*4)/cell)+1),o=lo.map(v=>v-cell*2),X=n[0],XY=n[0]*n[1],F=new Float32Array(XY*n[2]);
  for(let z=0,i=0;z<n[2];z++)for(let y=0;y<n[1];y++)for(let x=0;x<X;x++,i++)F[i]=f(o[0]+x*cell,o[1]+y*cell,o[2]+z*cell);
  const V={},off=[1,X,XY],at=(x,y,z)=>{const i=x+y*X+z*XY;if(V[i])return V[i];const p=[0,0,0];let m=0;
    for(let a=0;a<3;a++)for(let u=0;u<2;u++)for(let v=0;v<2;v++){const c=[x,y,z];c[(a+1)%3]+=u;c[(a+2)%3]+=v;const j=c[0]+c[1]*X+c[2]*XY,A=F[j],B=F[j+off[a]];if((A<0)===(B<0))continue;c[a]+=A/(A-B);p[0]+=c[0];p[1]+=c[1];p[2]+=c[2];m++}
    const q=p.map((v,a)=>o[a]+v/m*cell),h=cell*.4,N=V3.norm([f(q[0]+h,q[1],q[2])-f(q[0]-h,q[1],q[2]),f(q[0],q[1]+h,q[2])-f(q[0],q[1]-h,q[2]),f(q[0],q[1],q[2]+h)-f(q[0],q[1],q[2]-h)]);return V[i]=[q,N]};
  const out=[];for(let z=1;z<n[2]-1;z++)for(let y=1;y<n[1]-1;y++)for(let x=1;x<X-1;x++){const i=x+y*X+z*XY;for(let a=0;a<3;a++){if((F[i]<0)===(F[i+off[a]]<0))continue;
    const g=(u,v)=>{const c=[x,y,z];c[(a+1)%3]-=u;c[(a+2)%3]-=v;return at(...c)},A=g(0,0),B=g(1,0),C=g(1,1),D=g(0,1);out.push(A,B,C,A,C,D)}}
  return out;
}
// 胶囊体：底在 0，总高 h，半径 r
const CAP=(r,h)=>lathe([...Array.from({length:6},(_,i)=>[Math.sin(i/5*Math.PI/2)*r,r-Math.cos(i/5*Math.PI/2)*r]),...Array.from({length:6},(_,i)=>[Math.cos(i/5*Math.PI/2)*r,h-r+Math.sin(i/5*Math.PI/2)*r+.0001])],14);
// SK 主体、DK 深色部位（手、鞋、腰带），都会再乘上阵营颜色，所以换阵营或皮肤只需改一个色值
const SK=[1,1,1],DK=[.42,.44,.5],EYES=(y,z,w)=>sym(s=>[['b','#fff6d8',s*w,y,z,.062,.045,.035,[0,0,s*.35],.7],['lo','#1d2433',s*w*.9,y-.004,z+.028,.022,.028,.014]]);
const MAN=cell=>build([[sculpt([[0,1.53,0,.285,.3,.285],[0,1.42,-.07,.21,.19,.2],[0,1.14,.01,.1,0,1.3,0,.095],[0,1.01,0,.265,.19,.175],[0,.72,0,.165,0,.95,0,.19],[0,.63,.02,.215,.14,.18],
      [.27,1.1,0,.105,.37,.9,-.07,.082],[.37,.9,-.07,.082,.15,.98,-.37,.07],[.13,.99,-.41,.085,.08,.085],[-.27,1.1,0,.105,-.36,.9,-.13,.082],[-.36,.9,-.13,.082,.02,1.0,-.52,.068],[.05,1.0,-.56,.085,.08,.085]],cell),
      p=>p[1]>1.2?SK:p[2]<-.31?DK:Math.abs(p[1]-.74)<.045?DK:SK,0,0,0,1],...sym(s=>[['b','#17202c',s*.105,1.55,-.262,.042,.068,.03],['lo','#ffffff',s*.105+.014,1.578,-.287,.014,.018,.01]])]);
const MESH={
  // 基础小人：纯白素模，颜色由实例着色决定；以后的皮肤只需要替换这几个模型
  man:MAN(.062),manL:MAN(.098), // 人多时用精简版
  gun:build([['x','#39424e',.1,1.09,-.56,.06,.075,.3],['x','#596575',.1,1.17,-.5,.03,.03,.16],['c','#2a313b',.1,1.11,-.82,.038,.3,.038,[0,-Math.PI/2,0]],['c','#596575',.1,1.11,-1.08,.055,.1,.055,[0,-Math.PI/2,0]],['x','#2a313b',.1,.96,-.6,.04,.12,.06,[0,.3,0]],['x','#39424e',.1,1.06,-.2,.05,.08,.12]]),
  thigh:build([[sculpt([[0,.02,0,.118,0,-.25,-.02,.088]],.062),()=>SK,0,0,0,1]]),
  shin:build([[sculpt([[0,0,0,.09,0,-.1,.025,.092],[0,-.1,.025,.09,0,-.24,.01,.07],[0,-.275,-.06,.098,.07,.17]],.058,.05),p=>p[1]<-.2?DK:SK,0,0,0,1]]),
  foe:build([[sculpt([[0,1.5,.13,.265,.28,.27],[0,1.38,.2,.2,.15,.19],[0,1.16,.03,.1,0,1.32,.1,.095],[0,1.02,-.01,.27,.2,.19],[0,.72,0,.15,0,.95,-.03,.19],[0,.62,-.01,.2,.13,.17],
      ...sym(s=>[[s*.27,1.1,0,.105,s*.36,1.02,.3,.08],[s*.36,1.02,.3,.08,s*.27,1.1,.58,.066],[s*.26,1.11,.65,.08,.06,.1]])],.066),p=>p[2]>.55?DK:SK,0,0,0,1],...EYES(1.53,.38,.11)]),
  dash:build([[sculpt([[0,1.46,.16,.23,.24,.27],[0,1.6,.02,.13,0,1.78,-.3,.03],[0,1.14,.04,.09,0,1.3,.12,.085],[0,1.0,0,.23,.18,.17],[0,.72,0,.13,0,.92,0,.16],[0,.62,-.01,.18,.12,.15],
      ...sym(s=>[[s*.24,1.07,0,.09,s*.36,.92,-.22,.07],[s*.36,.92,-.22,.07,s*.32,.74,-.44,.055],[s*.31,.7,-.48,.07,.09,.07]])],.066),p=>p[1]>1.62||p[2]<-.4?DK:SK,0,0,0,1],...EYES(1.5,.405,.095)]),
  big:build([[sculpt([[0,1.5,.2,.2,.21,.21],[0,1.18,.02,.46,.25,.28],[0,.78,.05,.36,.3,.29],[0,1.25,.05,.2,0,1.4,.15,.15],
      ...sym(s=>[[s*.5,1.22,0,.2,.2,.21],[s*.54,1.16,0,.16,s*.7,.82,.1,.13],[s*.7,.82,.1,.13,s*.64,.52,.28,.12],[s*.63,.45,.32,.17,.16,.17]])],.075,.1),p=>p[1]<.62&&Math.abs(p[0])>.42?DK:SK,0,0,0,1],...EYES(1.52,.385,.085)]),
  boss:build([[sculpt([[0,4.35,.35,.82,.85,.8],[0,4.0,.6,.6,.45,.55],[0,3.35,.1,1.55,.85,.95],[0,2.3,.15,1.15,1.0,.88],[0,1.65,.05,1.05,.55,.8],[0,3.7,.1,.7,0,4.0,.25,.6],
      ...sym(s=>[[s*1.65,3.55,0,.72,.68,.72],[s*1.8,3.35,0,.52,s*2.45,2.4,.2,.42],[s*2.45,2.4,.2,.42,s*2.3,1.55,.75,.46],[s*2.28,1.3,.85,.6,.58,.62],[s*.62,1.55,0,.62,s*.8,.75,.12,.48],[s*.8,.75,.12,.48,s*.8,.35,.05,.45],[s*.8,.25,.35,.55,.32,.85],
        [s*.55,4.95,.25,.22,s*1.05,5.45,.2,.14],[s*1.05,5.45,.2,.14,s*1.0,5.95,.35,.03]])],.2,.35),
      p=>p[1]>5.05||p[1]<.55||(p[1]<1.95&&Math.abs(p[0])>1.75)?DK:Math.abs(p[1]-1.75)<.2&&Math.abs(p[0])<1.5?DK:SK,0,0,0,1],
    ...sym(s=>[['b','#fff2c4',s*.33,4.5,1.08,.2,.17,.12,[0,0,s*.25],.8],['b','#1d2433',s*.3,4.48,1.18,.075,.1,.05],['b','#6b6f7a',s*.36,4.74,1.06,.3,.09,.16,[0,0,s*.42]]]),
    ...[-.36,-.12,.12,.36].map(x=>['k','#ffffff',x,3.92,1.1,.085,.24,.07])]),
  slab:build([['x','#ffffff',0,0,0,1]]),
  ball:build([['b','#ffffff',0,0,0,1]]),lite:build([['lo','#ffffff',0,0,0,1,1,1,[0,0,0],1]]),disc:build([['c','#ffffff',0,0,0,1,1,1,[0,0,0],.6]]),
  post:build([['c','#ffffff',0,0,0,1]]),
  crate:build([['x','#c27a43',0,1,0,1.15,1,1],...[.22,1,1.78].map(y=>['x','#7a4526',0,y,0,1.2,.1,1.05]),...sym(s=>[['x','#7a4526',s*1.05,1,0,.14,1.02,1.06]]),['b','#ffcf3f',0,2.65,0,.62]]),
  roll:build([['c','#8b97a3',-1.9,0,0,.55,3.8,.55,[0,0,-Math.PI/2]],...sym(s=>[['c','#5a4036',s*1.9-(s>0?0:.2),0,0,.75,.2,.75,[0,0,-Math.PI/2]]]),
    ...Array.from({length:30},(_,i)=>{const a=i*TAU/6+Math.floor(i/6)*.5,x=-1.5+Math.floor(i/6)*.75;return['k','#e5604a',x,Math.cos(a)*.5,Math.sin(a)*.5,.16,.5,.16,[0,a,0]]})]),
};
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
const SH=2048,Q={},CH='0123456789+−×÷%射速威力快强';
function init(){
  PM=prog(ROT+BEND+`uniform mat4 uVP,uL;out vec3 vN,vP,vW;out vec4 vC;out vec3 vS;out float vF;
void main(){vec3 w=rt(aP*iS)+iP;vN=rt(aN/iS);vC=vec4(aC.rgb*iT.rgb,aC.a);vF=iT.a;vec4 s=uL*vec4(w,1.);vS=s.xyz*.5+.5;vW=w;vP=bend(w);gl_Position=uVP*vec4(vP,1.);}`,
`uniform vec3 uSun,uSC,uAmb,uGr;uniform float uA;uniform highp sampler2DShadow uSh;in vec3 vN,vP,vW;in vec4 vC;in vec3 vS;in float vF;out vec4 o;`+FOG+`
void main(){vec3 N=normalize(vN),V=normalize(uCam-vP);float sh=1.;
if(all(greaterThan(vS,vec3(0.)))&&all(lessThan(vS,vec3(1.)))){sh=0.;float b=.0012+.0022*(1.-max(dot(N,uSun),0.));for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++)sh+=texture(uSh,vec3(vS.xy+vec2(i,j)/2048.,vS.z-b));sh/=9.;}
float d=max(dot(N,uSun),0.)*sh;vec3 c=vC.rgb*(mix(uGr,uAmb,N.y*.5+.5)+uSC*d);
c+=uSC*pow(max(dot(N,normalize(uSun+V)),0.),40.)*.22*sh+uFog*pow(1.-max(dot(N,V),0.),3.)*.14;
c=mix(c,vC.rgb*1.12,vC.a);c=mix(c,vec3(1.),vF);c=mix(c,1.-exp(-c*1.6),.45);o=vec4(fog(c,vP),uA);}`);
  PS=prog(ROT+`uniform mat4 uL;void main(){gl_Position=uL*vec4(rt(aP*iS)+iP,1.);}`,`void main(){}`);
  PK=prog(`out vec2 v;void main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);v=p;gl_Position=vec4(p,.9999,1.);}`,
`uniform vec3 uTop,uFog;uniform float uHz;in vec2 v;out vec4 o;void main(){o=vec4(mix(uFog,uTop,smoothstep(uHz,1.2,v.y)),1.);}`);
  PQ=prog(BEND+`layout(location=0) in vec2 aP;layout(location=1) in vec3 iP;layout(location=2) in vec3 iS;layout(location=3) in vec4 iC;layout(location=4) in float iU;uniform mat4 uVP;uniform vec3 uR,uU;out vec2 v;out vec4 vC;flat out float vU;
void main(){v=aP;vC=iC;vU=iU;vec4 p=uVP*vec4(bend(iP)+uR*(aP.x*iS.x+iS.z)+uU*aP.y*iS.y,1.);gl_Position=p;}`,
`uniform sampler2D uTx;in vec2 v;in vec4 vC;flat in float vU;out vec4 o;
void main(){if(vU<-1.5){vec2 q=abs(v);o=vec4(vC.rgb*vC.a,vC.a)*step(max(q.x,q.y),1.);}else if(vU<0.){float a=max(0.,1.-length(v));a*=a;o=vec4(vC.rgb*a*vC.a,a*vC.a*.85);}else{vec2 c=vec2(mod(vU,8.),floor(vU/8.));vec4 t=texture(uTx,(c+vec2(v.x*.49+.5,.5-v.y*.49))/vec2(8.,4.));float a=t.a*vC.a;o=vec4(mix(vec3(.11,.14,.2),vC.rgb,t.r)*a,a);}}`);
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
  const c=document.createElement('canvas');c.width=1024;c.height=512;const g=c.getContext('2d');g.font='800 88px "Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';g.lineWidth=20;
  [...CH].forEach((h,i)=>{const x=(i%8)*128+64,y=Math.floor(i/8)*128+68;g.strokeStyle='#000';g.strokeText(h,x,y);g.fillStyle='#fff';g.fillText(h,x,y)});
  atlas=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,atlas);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,c);gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
}
/* ---- 场景摆放：z 向前为正，写入时取反 ---- */
let sp=[];const WH=[1,1,1];
function put(k,x,y,z,s=1,t=WH,yaw=0,fl=0,pitch=0,roll=0,sy=s,sz=s){Q[k].a.push(x,y,-z,s,sy,sz,yaw,pitch,roll,t[0],t[1],t[2],fl)}
// 头顶血条：底框 + 剩余血量，绿→黄→红
function hpBar(x,y,z,w,p){const c=p>.6?[.35,.85,.35]:p>.3?[1,.78,.2]:[1,.3,.22];sp.push(x,y,-z,w+.05,.115,0,.08,.1,.15,.85,-2);sp.push(x,y,-z+.02,w*p,.07,-w*(1-p),...c,1,-2)}
const glow=(x,y,z,s,c,a=1)=>sp.push(x,y,-z,s,s,0,c[0],c[1],c[2],a,-1);
function text(s,x,y,z,h,c,a=1){const l=[...s],w=l.map(k=>h*(k>'⺀'?1.32:.86));let o=-w.reduce((p,q)=>p+q,0)/2;l.forEach((k,i)=>{sp.push(x,y,-z,h,h,o+w[i]/2,c[0],c[1],c[2],a,CH.indexOf(k));o+=w[i]})}
let dpr=Math.min(2,devicePixelRatio||1),slow=0;
function size(){W=innerWidth;H=innerHeight;cv.width=Math.round(W*dpr);cv.height=Math.round(H*dpr)}
addEventListener('resize',size);
const hash=i=>{const s=Math.sin(i*127.1+311.7)*43758.5453;return s-Math.floor(s)};
const CROWD=80,DOTS=Array.from({length:CROWD},(_,i)=>{const r=Math.sqrt(i+.3),a=i*2.4;return[Math.cos(a)*r,Math.sin(a)*r*1.12]});
const BLUE=[.27,.63,1.12],KIND=[[.92,.24,.2],[1,.56,.12],[.72,.2,.42]];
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
  const gap=Math.min(.38,2.7/Math.sqrt(Math.max(1,V.length)));
  V.forEach((v,i)=>{
    v.age+=dt;v.fire=Math.max(0,(v.fire||0)-dt);v.pop=Math.max(0,v.pop-dt*1.9);
    if(v.age<.34){const f=dt*1.9;v.x+=v.dx*f;v.z+=v.dz*f}                             // 先从母体里挤出来
    else{const f=1-Math.exp(-dt*(v.age<1.5?3.2:8));v.x+=(DOTS[i][0]*gap-v.x)*f;v.z+=(DOTS[i][1]*gap-v.z)*f}
  });
  S.nv=S.nv===undefined?S.n:S.nv+(S.n-S.nv)*(1-Math.exp(-dt*11));if(Math.abs(S.nv-S.n)<.6)S.nv=S.n;
}
function legs(x,y,z,w,h,C,yaw,fl,p,amp,hip){
  const c=Math.cos(yaw),n=Math.sin(yaw);
  for(const k of[-1,1]){const f=p+(k>0?Math.PI:0),a=Math.sin(f)*amp+(amp?.12:0),be=amp?.2+Math.max(0,Math.cos(f))*1.15:.06,L=.25,hx=x+k*hip*c*w,hz=z+k*hip*n*w;
    put('thigh',hx,y,hz,w,C,yaw,fl,a,0,h);put('shin',hx-L*Math.sin(a)*n*w,y-L*Math.cos(a)*h,hz+L*Math.sin(a)*c*w,w,C,yaw,fl,a-be,0,h)}
}
function man(x,z,t,i,yaw,run,s=.92,lean=0,v){
  const p=t*11+i*1.9,b=run?Math.abs(Math.sin(p))*.1:Math.sin(t*2+i)*.015,g=v&&v.age<.6?mix(.4,1,v.age/.6):1,q=v?v.pop*Math.sin(v.pop*Math.PI):0;
  // 分裂瞬间：横向拉宽、纵向压扁，再弹回
  const w=s*g*(1+q*.45),h=s*g*(1-q*.28+(run?Math.sin(p*2)*.025:0)),ro=-lean+(run?Math.sin(p)*.04:0),fl=v?v.pop*.35:0;
  put(v&&S.vis.length>24?'manL':'man',x,b,z,w,BLUE,yaw,fl,run?.08:0,ro,h);put('gun',x,b,z,w,WH,yaw,0,run?.08:0,ro,h);
legs(x,b+.58*h,z,w,h,BLUE,yaw,fl,p,run?.75:0,.115);
}
let menuD=0,camK=0;
function render(dt,t){
  const C=SCENE.C||(SCENE.C=Object.fromEntries(Object.entries(SCENE).map(([k,v])=>[k,hex(v)]))),top=C.sky,fogC=C.fog,sun=C.sun,edge=hex(EDGE[chap(S?S.L:selL)%EDGE.length]);
  for(const k in Q)Q[k].a.length=0;sp=[];
  const active=S&&mode!=='map';if(!active)menuD+=dt*1.5;const D=active?S.dist:menuD,t2=t;
  /* 镜头 */
  const as=W/H,fov=as<.8?.98:.8,tn=Math.tan(fov/2),Dg=clamp(6.6/(tn*as),13,25);
  let k=active?1-clamp(S.intro/1.7,0,1):0;k=k*k*(3-2*k);const px=active?S.px:0;
  const homeD=clamp(3.1/(tn*as),8,12),a0=Math.sin(t*.35)*.22;
  const E0=[Math.sin(a0)*homeD,2.7,Math.cos(a0)*homeD],T0=[0,mode==='home'?1.1:.2,0];
  const eh=Dg*.68,ez=Dg*.64,pit=fov/2+.1,E1=[px*.5,eh,ez],T1=[px*.3,0,ez-eh/Math.tan(pit)]; // 俯视角：画面上沿刚好看到路的尽头
  const sw=Math.sin(k*Math.PI)*7;let eye=E0.map((v,i)=>mix(v,E1[i],k)),tar=T0.map((v,i)=>mix(v,T1[i],k));eye[0]+=sw;
  if(active&&S.shake>0&&!calm){eye[0]+=R(-1,1)*S.shake*.9;eye[1]+=R(-1,1)*S.shake*.7}
  if(active&&S.won&&S.over){const w=1.8-S.over;eye[1]-=w*.8;eye[2]-=w*1.6}
  const roll=active&&!calm?clamp(-S.vx*.004,-.05,.05):0;
  const view=look(eye,tar,roll),VP=mul(persp(fov,as,.5,320),view),bx=active?Math.sin(D*.012+S.L)*.0011*Math.min(1,D/40):.0005,B=[bx,.00085];
  {const q=x=>{const w=VP[3]*x+VP[15];return(VP[0]*x+VP[12])/w};HW=Math.max(60,Math.abs(q(LANE)-q(0))*W/2)}
  /* 路面：浅灰路板 + 路沿，两侧是空旷的白色地面 */
  const rl=4,r0=Math.floor(D/rl);
  for(let i=-6;i<30;i++){const n=r0+i,z=n*rl-D+2;
    put('slab',0,-.3,z,5.6,n&1?C.roadA:C.roadB,0,0,0,0,.3,1.99);put('slab',0,-1.1,z,70,C.floor,0,0,0,0,.5,2.02);
    for(const s of[-1,1])put('slab',s*5.85,-.08,z,.25,edge,0,0,0,0,.3,1.94)}
  for(let i=0;i<12;i++){const st=11,n=Math.floor(D/st)+i-1,z=n*st-D+3,s=n&1?-1:1,h=hash(n*3+1),a=.8+hash(n)*1.5;put('slab',s*(10+h*11),-.6+a,z,a,C.floor,h*3)}
  /* 角色 */
  if(!active){
    if(mode!=='map')[[0,1.1],[-1.35,.4],[1.35,.4],[-2.5,-.9],[2.5,-.9],[-.7,-1.1],[.7,-1.1]].forEach(([x,z],i)=>man(x,-z,t,i,Math.PI+Math.sin(t+i)*.12,false,1.15));
  }else{
    crowd(dt);const yaw=mix(Math.PI,0,clamp(k*1.6-.3,0,1))-clamp(S.vx*.04,-.5,.5),run=S.intro<=0&&!S.boss&&!S.over&&mode==='play'||S.boss&&Math.abs(S.vx)>1;
    S.vis.forEach((v,i)=>man(px+v.x,v.z,t,i,yaw,run,.86,clamp(S.vx*.012,-.18,.18),v));
    for(const v of S.vis)if(v.fire>0)glow(px+v.x+.09,.97,v.z+1.02,.55,[1,.72,.3],.9);
    if(S.n>0&&k>.8)text(String(Math.round(S.nv)),px,3.5+Math.min(1,spread()*.3),0,.62,WH);
    for(const f of S.foes){const q=1+Math.sin(t*(f.k===1?15:8)+f.w)*.08,s=[.92,.86,1.85][f.k],hop=f.k===1?Math.abs(Math.sin(t*9+f.w))*.4:0,fl=f.hit>0?.65:0;
      const yw=clamp((px-f.x)*.06,-.5,.5),C=KIND[f.k];put(['foe','dash','big'][f.k],f.x,hop,f.z,s*(2-q),C,yw,fl,f.k===1?.3:0,Math.sin(t*6+f.w)*.07,s*q);
      legs(f.x,hop+.57*s,f.z,s*(f.k===2?1.35:1)*(2-q),s,C,Math.PI+yw,fl,t*(f.k===1?15:9)+f.w,f.k===2?.45:.7,f.k===2?.17:.11);
      if(f.z<70)hpBar(f.x,hop+(f.k===2?3.55:1.98),f.z,f.k===2?.85:.42,clamp(f.hp/f.max,0,1));
      if(f.k===2&&f.hp<f.max)text(big2(f.hp),f.x,4.05,f.z,.45,WH)}
    for(const c of S.chests){put('crate',c.x,0,c.z,1,WH,Math.sin(t*2)*.06,c.hit>0?.5:0);text(c.kind,c.x,2.75,c.z-.8,.55,WH);text(big2(c.hp),c.x,1,c.z-1.3,.55,WH)}
    for(const c of S.rolls)put('roll',c.x,.95,c.z,1.05,WH,0,0,(c.z*1.2)%TAU);
    const Bo=S.boss;if(Bo){const q=1+Math.sin(t*3.4)*.035;put('boss',Bo.x,0,Bo.z,Bo.s*(2-q),S.big?[.5,.16,.62]:[.84,.16,.2],Math.sin(t*.9)*.15,Bo.hit>0&&Math.sin(t*50)>0?.45:0,Math.sin(t*2)*.03,Math.sin(t*1.7)*.05,Bo.s*q)}
    for(const s of S.shots){put('lite',s.x,.95,s.z,.115,[1,.6,.08],0,0,0,0,.115,.8);glow(s.x,.95,s.z,.5,[1,.72,.2],.55)}
    for(const d of S.drops)if(d.t>=0){const q=d.t/1.15;put('disc',d.x,.03,0,1.5,[.9,.28,.2],0,0,0,0,.03);put('disc',d.x,.07,0,1.5*q+.01,IRON,0,0,0,0,.03);put('ball',d.x,(1-q*q)*16+.5,(1-q)*9,.7,IRON,0,0,0,0,.85)}
    for(const f of S.fx){const s=.2*(1-f.t/f.l)+.03;put(f.c===INK?'ball':'lite',f.x,Math.max(.1,f.y),f.z,s,f.c)}
    for(const x of S.txt)text(x.s,clamp(x.x,-3,3),3.6+x.t*2.4,x.z-1.5,.7*x.b,x.c,clamp(2.2-x.t*2,0,1));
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
  const com=u=>{gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform2fv(u.uB,B);gl.uniform3fv(u.uFog,fogC);gl.uniform3fv(u.uCam,eye);gl.uniform2f(u.uFd,42,112);gl.uniform3fv(u.uSun,Lg);gl.uniform3fv(u.uSC,sun.map(v=>v*.5))};
  gl.useProgram(PM.p);u=PM.u;com(u);gl.uniformMatrix4fv(u.uL,false,LM);gl.uniform1f(u.uA,1);
  gl.uniform3f(u.uAmb,.66,.68,.72);gl.uniform3f(u.uGr,.44,.45,.48);
  gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,shTex);gl.uniform1i(u.uSh,0);all();
  /* 半透明光门面板 */
  gl.enable(gl.BLEND);gl.depthMask(false);
  if(active&&S.gates.length){gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);for(const k in Q)Q[k].a.length=0;for(const q of[...S.gates].sort((a,b)=>b.z-a.z))gateDraw(q,true);up('slab');gl.useProgram(PM.p);gl.uniform1f(PM.u.uA,.62);all()}
  if(sp.length){gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.useProgram(PQ.p);u=PQ.u;gl.uniformMatrix4fv(u.uVP,false,VP);gl.uniform2fv(u.uB,B);gl.uniform3f(u.uR,view[0],view[4],view[8]);gl.uniform3f(u.uU,view[1],view[5],view[9]);gl.bindTexture(gl.TEXTURE_2D,atlas);gl.uniform1i(u.uTx,0);
    gl.bindVertexArray(qVao);gl.bindBuffer(gl.ARRAY_BUFFER,qBuf);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(sp),gl.DYNAMIC_DRAW);gl.drawArraysInstanced(gl.TRIANGLES,0,6,sp.length/11)}
  gl.depthMask(true);
}
const big2=n=>String(Math.max(1,Math.ceil(n)));
const TEAL=[.1,.72,.66],CORAL=[.92,.27,.18];
function gateDraw(q,glass){
  for(const i of[0,1]){const h=q.s[i],x=i?2.72:-2.72,good=h.op==='×'||h.op==='+'&&h.v>=0,c=good?TEAL:CORAL,d=c.map(v=>v*.62);
    if(glass){put('slab',x,1.9,q.z,2.45,c,0,h.hit>0?.35:0,0,0,1.8,.08);continue}
    if(q.dead)continue;
    for(const s of[-1,1])put('slab',x+s*2.5,1.95,q.z,.2,d,0,0,0,0,1.95,.28);put('slab',x,3.95,q.z,2.75,d,0,0,0,0,.22,.36);put('ball',x-2.5,4.35,q.z,.26,c);put('ball',x+2.5,4.35,q.z,.26,c);
    const s=h.op==='+'?(h.v<0?'−'+-h.v:'+'+h.v):h.op+h.v;text(s,x,2,q.z-.4,Math.min(.95,3.7/s.length/1.1)*(1+Math.max(0,h.hit)*2.4),WH)}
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
window.__game={SONG,playBar,jingle,get jEnd(){return jEnd},tris:()=>Object.fromEntries(Object.entries(MESH).map(([k,v])=>[k,v.length/30])),FIRE,get ac(){return ac},get kind(){return mkind},get S(){return S},get mode(){return mode},save,step,play,expUp,get save(){return save}};
