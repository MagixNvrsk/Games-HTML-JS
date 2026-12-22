
(()=>{
"use strict";
const $=id=>document.getElementById(id);
const editorPreview=new URLSearchParams(location.search).has("editorPreview");
let view=$("world");
if(editorPreview){view.tabIndex=0;view.setAttribute("aria-label","Свободная камера предпросмотра уровня");}
const hud=$("hud"),ctx=hud.getContext("2d"),mini=$("minimap"),miniCtx=mini.getContext("2d");
const CONFIG=window.TANK_ARENA_CONFIG;
if(!CONFIG)throw new Error("Не загружен js/config.js");
/* Чувствительность управления хранится отдельно от баланса и конфигурации арены. */
const normalizeControlSensitivity=value=>{
  const n=Number(value);
  return Number.isFinite(n)?Math.max(.5,Math.min(2,n)):1
};
const CONTROL_SETTINGS={look:1,turret:1};
try{
  const saved=JSON.parse(localStorage.getItem("ta_control_sensitivity")||"null");
  if(saved&&typeof saved==="object"){
    CONTROL_SETTINGS.look=normalizeControlSensitivity(saved.look);
    CONTROL_SETTINGS.turret=normalizeControlSensitivity(saved.turret)
  }
}catch(e){}
/* Настраиваемая мобильная раскладка: смещения отсчитываются от безопасных краёв. */
const MOBILE_LAYOUT_DEFAULTS={joystickSize:132,joystickX:0,joystickY:0,fireSize:100,fireX:0,fireY:0};
const normalizeMobileLayoutValue=(key,value)=>{
  const limits={joystickSize:[88,176],joystickX:[0,140],joystickY:[0,140],fireSize:[72,144],fireX:[0,140],fireY:[0,140]};
  const range=limits[key],n=Number(value);
  return range&&Number.isFinite(n)?Math.round(Math.max(range[0],Math.min(range[1],n))):MOBILE_LAYOUT_DEFAULTS[key]
};
const MOBILE_LAYOUT={...MOBILE_LAYOUT_DEFAULTS};
try{
  const saved=JSON.parse(localStorage.getItem("ta_mobile_layout")||"null");
  if(saved&&typeof saved==="object")for(const key of Object.keys(MOBILE_LAYOUT))MOBILE_LAYOUT[key]=normalizeMobileLayoutValue(key,saved[key])
}catch(e){}
function applyMobileLayout(){
  const root=document.documentElement.style;
  root.setProperty("--ta-joystick-size",MOBILE_LAYOUT.joystickSize+"px");
  root.setProperty("--ta-joystick-x",(7+MOBILE_LAYOUT.joystickX)+"px");
  root.setProperty("--ta-joystick-y",(6+MOBILE_LAYOUT.joystickY)+"px");
  root.setProperty("--ta-fire-size",MOBILE_LAYOUT.fireSize+"px");
  root.setProperty("--ta-fire-x",(12+MOBILE_LAYOUT.fireX)+"px");
  root.setProperty("--ta-fire-y",(18+MOBILE_LAYOUT.fireY)+"px")
}
applyMobileLayout();
let HALF=CONFIG.worldHalfSize;
let terrainFeatures=[],terrainPads=[],waterBodies=[],bridges=[];
const {scoreLimit:GOAL,roundDurationSeconds:ROUND,reloadSeconds:RELOAD,randomSeed}=CONFIG;
/* Классы техники отличаются живучестью, скоростью, перезарядкой и баллистикой. */
const TANK_CLASSES={
  light:{label:"Лёгкий",hp:82,scale:.88,speed:1.18,reverse:1.12,reload:.82,shellSpeed:70,damage:29,botSpeed:5.8,armor:.92},
  medium:{label:"Средний",hp:100,scale:1,speed:1,reverse:1,reload:1,shellSpeed:65,damage:36,botSpeed:5.2,armor:1},
  heavy:{label:"Тяжёлый",hp:142,scale:1.12,speed:.78,reverse:.76,reload:1.28,shellSpeed:57,damage:46,botSpeed:4.35,armor:.76},
  sniper:{label:"Снайпер",hp:88,scale:.94,speed:.91,reverse:.88,reload:1.34,shellSpeed:82,damage:50,botSpeed:4.75,armor:.96}
};
const TANK_ROSTER=["medium","light","heavy","sniper","heavy","sniper","light","medium"];
const ARMOR_ZONES={front:112,side:54,rear:43,turret:178,roof:34,track:30,engine:48,ammo:82};
const SHELL_PENETRATION={light:92,medium:118,heavy:142,sniper:172};
function resolveTankImpact(target,amount,shotX,shotZ,impact={},penetration=118,roll=.5){
  const scale=target.stats?.scale||1,c=cos(target.body),s=sin(target.body);
  const rx=(impact.x??target.x)-target.x,rz=(impact.z??target.z)-target.z;
  const localX=rx*c+rz*s,localZ=-rx*s+rz*c,y=impact.y??2.3;
  const vertical=abs(impact.dy??0)>.72;
  let zone="side";
  if(vertical&&y>2.7*scale)zone="roof";
  else if(y>1.78*scale){
    if(localZ>.78*scale&&y>2.15*scale)zone="ammo";
    else zone="turret"
  }else if(y<1.24*scale&&abs(localX)>1.48*scale)zone="track";
  else if(localZ>1.28*scale)zone="engine";
  else if(localZ<-.92*scale)zone="front";
  else if(localZ>.92*scale)zone="rear";
  const baseArmor=zone==="turret"&&localZ>=-.35*scale?88:(ARMOR_ZONES[zone]||ARMOR_ZONES.side);
  const classArmor=target.stats?.armor||1;
  const armor=baseArmor/Math.max(.5,classArmor);
  const dx=shotX??0,dz=shotZ??0,len=Math.hypot(dx,dz,impact.dy??0)||1;
  let nx=0,ny=0,nz=0;
  if(zone==="front")nz=-1;
  else if(zone==="rear"||zone==="engine")nz=1;
  else if(zone==="track"||zone==="side")nx=localX>=0?1:-1;
  else if(zone==="ammo")nz=1;
  else if(zone==="roof")ny=1;
  else if(zone==="turret"){
    if(vertical)ny=1;
    else if(localZ<-.35*scale)nz=-1;
    else if(localZ>.62*scale)nz=1;
    else nx=localX>=0?1:-1
  }
  const incidence=ny?abs((impact.dy??0)/len):abs((dx*nx+dz*nz)/len);
  /* Борт и гусеницы не получают искусственный штраф за угол:
     попадание в боковую проекцию не должно превращаться в непробитие. */
  const sideHit=zone==="side"||zone==="track";
  const effectiveArmor=sideHit?armor:armor/Math.max(.24,incidence);
  const pen=penetration||118;
  const ricochet=!sideHit&&incidence<.34&&armor>=70;
  const normal={x:nx,y:ny,z:nz};
  if(ricochet)return {zone,armor,effectiveArmor,penetration:pen,kind:"ricochet",damage:0,critical:false,module:null,normal};
  if(pen<effectiveArmor)return {zone,armor,effectiveArmor,penetration:pen,kind:"non-penetration",damage:Math.max(1,amount*.12),critical:false,module:null,normal};
  const critical=roll<.13;
  const module=zone==="ammo"?"ammo":zone==="engine"?"engine":zone==="track"?"track":zone==="turret"?"turret":critical?"crew":null;
  const factor=critical?1.62:1;
  return {zone,armor,effectiveArmor,penetration:pen,kind:critical?"critical":"penetration",damage:amount*factor,module,critical,normal}
}
const PI=Math.PI,TAU=PI*2;
const sin=Math.sin,cos=Math.cos,abs=Math.abs,sqrt=Math.sqrt,hypot=Math.hypot;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,t)=>a+(b-a)*t;
let seed=randomSeed;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const range=(a,b)=>a+(b-a)*rand(),pick=a=>a[Math.floor(rand()*a.length)];
const wrap=a=>Math.atan2(sin(a),cos(a));
const turn=(a,b,s)=>a+clamp(wrap(b-a),-s,s);
const bearing=(x,z,xx,zz)=>Math.atan2(xx-x,z-zz);
const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
const mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>mul(a,1/(sqrt(dot(a,a))||1));
const UP=[0,1,0],DOWN=[0,-1,0],WHITE=[1,1,1],SUN=norm([-.56,.83,.38]);
const colors=new Map();
function rgb(c){
  if(typeof c!=="number")return c;
  if(!colors.has(c))colors.set(c,[(c>>16&255)/255,(c>>8&255)/255,(c&255)/255]);
  return colors.get(c)
}
const tint=(c,f)=>mul(rgb(c),f);
function blend(a,b,f){a=rgb(a);b=rgb(b);return [lerp(a[0],b[0],f),lerp(a[1],b[1],f),lerp(a[2],b[2],f)]}
function model(x=0,y=0,z=0,a=0,s=1){
  let c=cos(a)*s,q=sin(a)*s;
  return new Float32Array([c,0,q,0,0,s,0,0,-q,0,c,0,x,y,z,1])
}
const ID=model();
function matMul(a,b){
  const o=new Float32Array(16);
  for(let j=0;j<4;j++)for(let i=0;i<4;i++)
    o[j*4+i]=a[i]*b[j*4]+a[4+i]*b[j*4+1]+a[8+i]*b[j*4+2]+a[12+i]*b[j*4+3];
  return o
}
function projection(e,r,u,f,ortho,extent,aspect,near,far){
  let sx=1/(aspect*extent),sy=1/extent,az=ortho?2/(far-near):(far+near)/(far-near),bz=ortho?-(far+near)/(far-near):-2*near*far/(far-near);
  return new Float32Array([
    r[0]*sx,u[0]*sy,f[0]*az,ortho?0:f[0],
    r[1]*sx,u[1]*sy,f[1]*az,ortho?0:f[1],
    r[2]*sx,u[2]*sy,f[2]*az,ortho?0:f[2],
    -dot(r,e)*sx,-dot(u,e)*sy,-dot(f,e)*az+bz,ortho?1:-dot(f,e)
  ])
}
const lightEye=mul(SUN,165),lightF=mul(SUN,-1),lightR=norm([SUN[2],0,-SUN[0]]),lightU=cross(lightR,lightF);
const lightVP=projection(lightEye,lightR,lightU,lightF,true,89,1,.1,330);
let W=innerWidth,H=innerHeight,screenScale=1,pixelRatio=1,uiScale=1;
let camera=null;
const editorCamera={x:0,y:32,z:-150,yaw:Math.PI,pitch:-.42,speed:5,drag:null};
function normalizeViewport(viewport){
  const x=viewport&&Number.isFinite(viewport.x)?viewport.x:0,y=viewport&&Number.isFinite(viewport.y)?viewport.y:0;
  const width=viewport&&Number.isFinite(viewport.width)?viewport.width:W,height=viewport&&Number.isFinite(viewport.height)?viewport.height:H;
  if(width<=0||height<=0)throw new RangeError("Viewport должен иметь положительную ширину и высоту");
  return {x,y,width,height}
}
/* Раскладка двух локальных viewport: рядом в landscape, друг над другом в portrait. */
function splitScreenViewports(width,height){
  const w=Math.floor(Number(width)),h=Math.floor(Number(height));
  if(!Number.isFinite(w)||!Number.isFinite(h)||w<2||h<2)throw new RangeError("Размер split-screen должен быть не меньше 2×2");
  if(w>=h){
    const first=Math.floor(w/2);
    return [{x:0,y:0,width:first,height:h},{x:first,y:0,width:w-first,height:h}]
  }
  const first=Math.floor(h/2);
  return [{x:0,y:0,width:w,height:first},{x:0,y:first,width:w,height:h-first}]
}
/* Перевод логических CSS-координат viewport в физические пиксели canvas.
   Общие границы округляются одинаково, поэтому соседние области не имеют щелей. */
function scaleViewport(viewport,scaleX,scaleY){
  const vp=normalizeViewport(viewport),sx=Number(scaleX),sy=Number(scaleY);
  if(!Number.isFinite(sx)||!Number.isFinite(sy)||sx<=0||sy<=0)throw new RangeError("Масштаб viewport должен быть положительным");
  const left=Math.round(vp.x*sx),top=Math.round(vp.y*sy);
  const right=Math.round((vp.x+vp.width)*sx),bottom=Math.round((vp.y+vp.height)*sy);
  if(right<=left||bottom<=top)throw new RangeError("Viewport слишком мал для выбранного масштаба");
  return {x:left,y:top,width:right-left,height:bottom-top}
}
function makeCamera(e,yaw,pitch,ortho,extent,viewport=null){
  const r=[cos(yaw),0,sin(yaw)],f=[sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch)],u=cross(r,f),vp=normalizeViewport(viewport);
  return {e,r,u,f,yaw,pitch,ortho,extent,viewport:vp,scale:vp.height*.5/extent,vp:projection(e,r,u,f,ortho,extent,vp.width/vp.height,.115,950)}
}
function project(x,y,z,c=camera){
  const dx=x-c.e[0],dy=y-c.e[1],dz=z-c.e[2],d=dx*c.f[0]+dy*c.f[1]+dz*c.f[2];
  if(d<.12)return null;
  const vp=c.viewport||{x:0,y:0,width:W,height:H};let k=c.scale/(c.ortho?1:d);
  return {x:vp.x+vp.width/2+(dx*c.r[0]+dy*c.r[1]+dz*c.r[2])*k,y:vp.y+vp.height/2-(dx*c.u[0]+dy*c.u[1]+dz*c.u[2])*k,d,k}
}
class Mesh{
  constructor(){this.a=[];this.art=false}
  vert(p,n,c){
    c=rgb(c);
    if(!c||!Number.isFinite(Number(c[0]))||!Number.isFinite(Number(c[1]))||!Number.isFinite(Number(c[2])))c=rgb(0xff00ff);
    const v=[p[0],p[1],p[2],n[0],n[1],n[2],c[0],c[1],c[2]];
    for(let i=0;i<v.length;i++)if(!Number.isFinite(Number(v[i])))v[i]=0;
    this.a.push(...v)
  }
  tri(a,b,c,col,dir){
    let n=norm(cross(sub(b,a),sub(c,a)));
    if(dir&&dot(n,dir)<0)n=mul(n,-1);
    let cc=rgb(col);
    if(this.art){
      const q=Math.max(0,dot(n,SUN));
      cc=[cc[0]*(.75+.29*q),cc[1]*(.8+.235*q),cc[2]*(.91+.12*q)]
    }
    this.vert(a,n,cc);this.vert(b,n,cc);this.vert(c,n,cc)
  }
  face(p,col,dir){for(let i=1;i<p.length-1;i++)this.tri(p[0],p[i],p[i+1],col,dir)}
  gradient(a,b,c,ca,cb,cc){this.vert(a,UP,ca);this.vert(b,UP,cb);this.vert(c,UP,cc)}
  rect(p,u,v,col,n){
    this.face([sub(sub(p,u),v),add(sub(p,v),u),add(add(p,u),v),add(sub(p,u),v)],col,n)
  }
  axes(p,u,v,w,col){
    for(let s of [-1,1]){
      this.rect(add(p,mul(u,s)),v,w,col,mul(u,s));
      this.rect(add(p,mul(v,s)),u,w,col,mul(v,s));
      this.rect(add(p,mul(w,s)),u,v,col,mul(w,s))
    }
  }
  box(x,y,z,w,h,d,c){this.axes([x,y,z],[w/2,0,0],[0,h/2,0],[0,0,d/2],c)}
  beam(a,b,w,d,col){
    let ax=norm(sub(b,a)),u=norm(cross(ax,abs(ax[1])>.96?[0,0,1]:UP)),v=cross(ax,u);
    this.axes(mul(add(a,b),.5),mul(u,w/2),mul(v,d/2),mul(sub(b,a),.5),col)
  }
  tube(a,b,r1,r2,n,col,cap=true){
    let axis=norm(sub(b,a)),u=norm(cross(axis,abs(axis[1])>.94?[0,0,1]:UP)),v=cross(axis,u),ra=[],rb=[];
    for(let i=0;i<n;i++){
      let t=(i+.5)*TAU/n,side=add(mul(u,cos(t)),mul(v,sin(t)));
      ra.push(add(a,mul(side,r1)));rb.push(add(b,mul(side,r2)))
    }
    for(let i=0;i<n;i++){
      let j=(i+1)%n,out=sub(ra[i],a);
      if(r2<.00001)this.tri(ra[i],ra[j],b,col,out);
      else this.face([ra[i],ra[j],rb[j],rb[i]],col,out)
    }
    if(cap){this.face(ra,col,mul(axis,-1));if(r2>.0001)this.face(rb,col,axis)}
  }
  link(a,b,x,z,c,variation=0){
    for(let i=0;i<a.length;i++){
      let j=(i+1)%a.length,n=[a[i][0]+a[j][0]-2*x,0,a[i][2]+a[j][2]-2*z];
      const col=variation?tint(c,range(1-variation,1+variation)):c;
      this.tri(a[i],a[j],b[j],col,n);
      this.tri(a[i],b[j],b[i],col,n)
    }
  }
  armor(x,z,levels,c){
    let old=null;
    for(const l of levels){
      const y=l[0],w=l[1]/2,d=l[2]/2,b=Math.min(l[3],w*.95,d*.95),zz=z+(l[4]||0);
      let r=[[-w+b,-d],[w-b,-d],[w,-d+b],[w,d-b],[w-b,d],[-w+b,d],[-w,d-b],[-w,-d+b]].map(p=>[x+p[0],y,zz+p[1]]);
      if(old)this.link(old,r,x,z,c);else this.face(r,c,DOWN);
      old=r
    }
    this.face(old,c,UP)
  }
  blob(x,z,rx,rz,str=.38,y=.063){
    const base=[x,y,z],a=[str,0,0],b=[0,0,0];
    for(let i=0;i<12;i++){
      let t=i*TAU/12,s=(i+1)*TAU/12;
      this.gradient(base,[x+rx*cos(t),y,z+rz*sin(t)],[x+rx*cos(s),y,z+rz*sin(s)],a,b,b)
    }
  }
  done(){
    const data=new Float32Array(this.a);this.a=[];
    return {data,count:data.length/9,buffer:null}
  }
}
/* Рендеринг сцены с направленным светом, тенями и воздушной перспективой. */
function webRenderer(gl){
  const vs=`
  precision highp float;
  attribute vec3 position;
  attribute vec3 normal;
  attribute vec3 color;
  uniform mat4 vp,world,light;
  uniform vec3 eye,paint;
  uniform float kind,fogOn;
  varying vec3 ambient,bright,shadowPos;
  varying float fog;
  void main(){
    vec4 p=world*vec4(position,1.);
    vec3 n=normalize(mat3(world)*normal);
    vec3 c=color*paint;
    vec3 sun=normalize(vec3(-.56,.83,.38));
    if(kind==1.||kind==3.||kind==4.){
      ambient=c;bright=c;
    }else{
      float directional=max(dot(n,sun),0.);
      ambient=c*vec3(.635,.716,.843)*(.805+.195*n.y);
      bright=ambient+c*vec3(.55,.44,.257)*directional;
      if(kind==2.){
        ambient*=1.075;
        bright=ambient+c*vec3(.52,.43,.25)*directional;
      }
    }
    float d=max(0.,distance(eye,p.xyz)-9.);
    fog=kind==0.?fogOn*(1.-exp(-.000069*d*d-.00052*d)):0.;
    shadowPos=(light*vec4(p.xyz+n*.049,1.)).xyz*.5+.5;
    gl_Position=vp*p;
  }`;
  const fs=`
  precision highp float;
  varying vec3 ambient,bright,shadowPos;
  varying float fog;
  uniform sampler2D depthMap;
  uniform float kind,res;
  float shadowTest(vec2 uv,float d){
    vec2 rg=texture2D(depthMap,uv).rg;
    return step(d,rg.x+rg.y/255.);
  }
  void main(){
    if(kind==4.){gl_FragColor=vec4(.033,.059,.092,ambient.r);return;}
    float sun=1.;
    if(kind==0.&&res>0.&&shadowPos.x>.001&&shadowPos.x<.999&&shadowPos.y>.001&&shadowPos.y<.999){
      vec2 p=shadowPos.xy*res-.5;
      vec2 uv=(floor(p)+.5)/res;
      vec2 f=fract(p);
      float d=shadowPos.z-.00020;
      vec2 delta=vec2(1./res,0.);
      sun=mix(mix(shadowTest(uv,d),shadowTest(uv+delta.xy,d),f.x),
              mix(shadowTest(uv+delta.yx,d),shadowTest(uv+delta.xx,d),f.x),f.y);
    }
    vec3 lit=mix(ambient,bright,sun);
    gl_FragColor=vec4(mix(lit,vec3(.701,.857,.949),min(fog,.94)),1.);
  }`;
  const sv=`
  precision highp float;
  attribute vec3 position;
  uniform mat4 vp,world;
  void main(){gl_Position=vp*world*vec4(position,1.);}`;
  const sf=`
  precision highp float;
  void main(){
    float z=gl_FragCoord.z*255.;
    gl_FragColor=vec4(floor(z)/255.,fract(z),0.,1.);
  }`;
  function shader(type,text){
    const s=gl.createShader(type);gl.shaderSource(s,text);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    return s
  }
  function program(a,b){
    let p=gl.createProgram();
    gl.attachShader(p,shader(gl.VERTEX_SHADER,a));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,b));
    ["position","normal","color"].forEach((k,i)=>gl.bindAttribLocation(p,i,k));
    gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));
    let u={p};for(let k of ["vp","world","light","eye","paint","kind","fogOn","depthMap","res"])u[k]=gl.getUniformLocation(p,k);
    return u
  }
  let main=program(vs,fs),sh=program(sv,sf);
  let res=Math.min(2048,gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE));
  const tex=gl.createTexture(),fbo=gl.createFramebuffer(),rb=gl.createRenderbuffer();
  gl.bindTexture(gl.TEXTURE_2D,tex);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,res,res,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.bindRenderbuffer(gl.RENDERBUFFER,rb);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,res,res);
  gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
  gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);
  if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)res=0;
  gl.bindFramebuffer(gl.FRAMEBUFFER,null);
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);
  gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  let lastMesh=null,lastShadow=-1;
  function bind(m,shadow){
    if(lastMesh===m&&m._uploadedVersion===m._version)return;
    lastMesh=m;
    const fresh=!m.buffer;
    if(fresh)m.buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);
    if(fresh){
      gl.bufferData(gl.ARRAY_BUFFER,m.data,m.dynamic?gl.DYNAMIC_DRAW:gl.STATIC_DRAW);
      m._uploadedVersion=m._version
    }else if(m._uploadedVersion!==m._version){
      if(m.dynamic)gl.bufferSubData(gl.ARRAY_BUFFER,0,m.data);
      else gl.bufferData(gl.ARRAY_BUFFER,m.data,gl.STATIC_DRAW);
      m._uploadedVersion=m._version
    }
    gl.vertexAttribPointer(0,3,gl.FLOAT,false,36,0);
    if(!shadow){gl.vertexAttribPointer(1,3,gl.FLOAT,false,36,12);gl.vertexAttribPointer(2,3,gl.FLOAT,false,36,24)}
  }
  function shadowPass(batches){
    gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,fbo);gl.viewport(0,0,res,res);
    gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(sh.p);gl.uniformMatrix4fv(sh.vp,false,lightVP);
    gl.enableVertexAttribArray(0);gl.disableVertexAttribArray(1);gl.disableVertexAttribArray(2);
    lastMesh=null;
    for(let b of batches){
      if(!b.cast)continue;bind(b.mesh,true);gl.uniformMatrix4fv(sh.world,false,b.mat);gl.drawArrays(gl.TRIANGLES,0,b.mesh.count)
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null)
  }
  function drawList(list){
    let blending=false;
    for(let b of list){
      if(b.hide)continue;
      if((b.kind===4)!==blending){
        blending=!blending;
        if(blending){gl.enable(gl.BLEND);gl.depthMask(false)}
        else{gl.disable(gl.BLEND);gl.depthMask(true)}
      }
      bind(b.mesh,false);gl.uniformMatrix4fv(main.world,false,b.mat);gl.uniform1f(main.kind,b.kind);gl.uniform3fv(main.paint,b.paint);
      gl.drawArrays(gl.TRIANGLES,0,b.mesh.count)
    }
    if(blending){gl.depthMask(true);gl.disable(gl.BLEND)}
  }
  return {software:false,render(cam,sky,batches,hands,handCam,stamp,dirty,viewport=null){
    gl.activeTexture(gl.TEXTURE0);
    if(res&&(dirty||lastShadow<0||(state==="run"&&stamp-lastShadow>34))){shadowPass(batches);lastShadow=stamp}
    const logicalVp=normalizeViewport(viewport||cam.viewport),vp=scaleViewport(logicalVp,view.width/W,view.height/H);
    gl.enable(gl.SCISSOR_TEST);gl.scissor(vp.x,view.height-vp.y-vp.height,vp.width,vp.height);
    gl.viewport(vp.x,view.height-vp.y-vp.height,vp.width,vp.height);
    gl.clearColor(.66,.81,.91,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.useProgram(main.p);gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);gl.enableVertexAttribArray(2);
    gl.bindTexture(gl.TEXTURE_2D,tex);gl.uniform1i(main.depthMap,0);gl.uniform1f(main.res,res);
    gl.uniformMatrix4fv(main.light,false,lightVP);gl.uniformMatrix4fv(main.vp,false,cam.vp);
    gl.uniform3fv(main.eye,cam.e);gl.uniform1f(main.fogOn,cam.ortho?0:1);
    lastMesh=null;
    if(sky.length){drawList(sky);gl.clear(gl.DEPTH_BUFFER_BIT)}
    drawList(batches);
    if(hands.length){
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(main.vp,false,handCam.vp);gl.uniform3fv(main.eye,handCam.e);
      drawList(hands)
    }
    gl.disable(gl.SCISSOR_TEST)
  }}
}
/* Автономный резервный растеризатор для браузеров без WebGL. */
function softwareRenderer(){
  const g=view.getContext("2d",{alpha:false});
  let w=0,h=0,image,buf,depth;
  function pack(r,g,b){
    return (255<<24)|(clamp(b*255,0,255)<<16)|(clamp(g*255,0,255)<<8)|(clamp(r*255,0,255)|0)
  }
  function raster(a,b,c,color,alpha){
    const x0=Math.max(0,Math.floor(Math.min(a[0],b[0],c[0]))),x1=Math.min(w-1,Math.ceil(Math.max(a[0],b[0],c[0]))),
      y0=Math.max(0,Math.floor(Math.min(a[1],b[1],c[1]))),y1=Math.min(h-1,Math.ceil(Math.max(a[1],b[1],c[1])));
    if(x0>x1||y0>y1)return;
    let d=(b[1]-c[1])*(a[0]-c[0])+(c[0]-b[0])*(a[1]-c[1]);
    if(abs(d)<.01)return;
    let ax=(b[1]-c[1])/d,ay=(c[0]-b[0])/d,bx=(c[1]-a[1])/d,by=(a[0]-c[0])/d;
    for(let y=y0;y<=y1;y++){
      let aa=ax*(x0+.5-c[0])+ay*(y+.5-c[1]),bb=bx*(x0+.5-c[0])+by*(y+.5-c[1]);
      let id=y*w+x0;
      for(let x=x0;x<=x1;x++,id++,aa+=ax,bb+=bx){
        if(aa<-.00001||bb<-.00001||aa+bb>1.00001)continue;
        let z=aa*a[2]+bb*b[2]+(1-aa-bb)*c[2];
        if(z>depth[id]+.00000002)continue;
        if(alpha){
          let old=buf[id],v=1-alpha;
          buf[id]=(255<<24)|(((old>>16&255)*v)<<16)|(((old>>8&255)*v)<<8)|((old&255)*v|0)
        }else{depth[id]=z;buf[id]=color}
      }
    }
  }
  function draw(batch,cam){
    if(batch.hide||batch.mesh===scene.dome)return;
    let a=batch.mesh.data,m=matMul(cam.vp,batch.mat),b=batch.mat,k=batch.kind,t=batch.paint,ortho=cam.ortho;
    function point(i){
      let x=a[i],y=a[i+1],z=a[i+2];
      return [x*m[0]+y*m[4]+z*m[8]+m[12],x*m[1]+y*m[5]+z*m[9]+m[13],x*m[2]+y*m[6]+z*m[10]+m[14],x*m[3]+y*m[7]+z*m[11]+m[15]]
    }
    function screen(p){return [(1+p[0]/p[3])*w*.5,(1-p[1]/p[3])*h*.5,p[2]/p[3]]}
    for(let i=0;i<a.length;i+=27){
      let p=point(i),q=point(i+9),r=point(i+18);
      if((p[3]<.115&&q[3]<.115&&r[3]<.115)||(p[0]<-p[3]&&q[0]<-q[3]&&r[0]<-r[3])||(p[0]>p[3]&&q[0]>q[3]&&r[0]>r[3])||(p[1]<-p[3]&&q[1]<-q[3]&&r[1]<-r[3])||(p[1]>p[3]&&q[1]>q[3]&&r[1]>r[3]))continue;
      let u=a[i+6]*t[0],v=a[i+7]*t[1],s=a[i+8]*t[2],alpha=0;
      if(k===0||k===2){
        let nx=a[i+3],ny=a[i+4],nz=a[i+5];
        let n=norm([nx*b[0]+ny*b[4]+nz*b[8],nx*b[1]+ny*b[5]+nz*b[9],nx*b[2]+ny*b[6]+nz*b[10]]);
        let l=Math.max(0,dot(n,SUN)),am=(.805+.195*n[1])*(k===2?1.07:1);
        u*=.635*am+.55*l;v*=.716*am+.44*l;s*=.843*am+.257*l;
        if(k===0&&!ortho){
          let d=Math.max(0,(p[3]+q[3]+r[3])/3-9),fog=1-Math.exp(-.000069*d*d-.00052*d);
          u=lerp(u,.701,fog);v=lerp(v,.857,fog);s=lerp(s,.949,fog)
        }
      }else if(k===4)alpha=(a[i+6]+a[i+15]+a[i+24])*.27;
      const color=pack(u,v,s);
      if(p[3]>.115&&q[3]>.115&&r[3]>.115)raster(screen(p),screen(q),screen(r),color,alpha);
      else{
        const pp=[p,q,r],out=[];
        for(let j=0;j<3;j++){
          let u=pp[j],v=pp[(j+1)%3],aok=u[3]>.115,bok=v[3]>.115;
          if(aok)out.push(u);
          if(aok!==bok){
            let f=(.115-u[3])/(v[3]-u[3]);
            out.push([lerp(u[0],v[0],f),lerp(u[1],v[1],f),lerp(u[2],v[2],f),.115])
          }
        }
        for(let j=1;j<out.length-1;j++)raster(screen(out[0]),screen(out[j]),screen(out[j+1]),color,alpha)
      }
    }
  }
  return {software:true,render(cam,sky,batches,hands,handCam,stamp,dirty,viewport=null){
    const logicalVp=normalizeViewport(viewport||cam.viewport),vp=scaleViewport(logicalVp,view.width/W,view.height/H);
    if(w!==vp.width||h!==vp.height){
      w=vp.width;h=vp.height;image=g.createImageData(w,h);buf=new Uint32Array(image.data.buffer);depth=new Float32Array(w*h)
    }
    for(let y=0;y<h;y++){
      let f=clamp(y/h*2.3,0,1);
      buf.fill(pack(lerp(.21,.84,f),lerp(.61,.94,f),.97),y*w,(y+1)*w)
    }
    depth.fill(2);for(let b of sky)draw(b,cam);
    depth.fill(2);for(let b of batches)draw(b,cam);
    if(hands.length){depth.fill(2);for(let b of hands)draw(b,handCam)}
    g.putImageData(image,vp.x,vp.y)
  }}
}
let engine;
try{
  const gl=view.getContext("webgl",{alpha:false,antialias:true,powerPreference:"high-performance",preserveDrawingBuffer:false});
  if(!gl)throw Error("WebGL");
  engine=webRenderer(gl)
}catch(e){
  const replacement=document.createElement("canvas");replacement.id="world";replacement.setAttribute("aria-label","Танковая арена");view.replaceWith(replacement);view=replacement;
  engine=softwareRenderer()
}
const scene={},solids=[],shotSolids=[],mapObjects=[],flags=[];
const brk=[];
let breakableBatchDirty=true;
const THEMES=window.TANK_ARENA_THEMES;
if(!Array.isArray(THEMES)||THEMES.length<7)throw new Error("Не загружены семь тем биомов из js/themes.js");
let themeIndex=0,T=THEMES[0],levelIndex=0,currentLevel=null;
function validateLevel(level){
  if(!level||typeof level.id!=="string"||typeof level.name!=="string")throw new Error("Уровень должен иметь id и name");
  for(const key of ["towers","buildings","trees","rocks","crates","fences","barrels","sandbags","barriers","containers","bunkers","wrecks","customModels","roads","terrainPatches","waterBodies","bridges"]){if(level[key]!==undefined&&!Array.isArray(level[key]))throw new Error("Некорректный массив "+key+" в "+level.id);}
  if(level.themeIndex!==undefined&&(!Number.isInteger(level.themeIndex)||level.themeIndex<0||level.themeIndex>=THEMES.length))throw new Error("Некорректный themeIndex в "+level.id);
  if(level.worldBounds){const b=level.worldBounds;if(!Number.isFinite(b.min)||!Number.isFinite(b.max)||b.max<=b.min)throw new Error("Некорректные worldBounds в "+level.id);}
  return level;
}
function setLevelBounds(level){
  const b=level&&level.worldBounds;
  HALF=b?Math.max(Math.abs(b.min),Math.abs(b.max)):CONFIG.worldHalfSize;
  HALF=clamp(HALF,60,140);
}
const ground=new Mesh(),props=new Mesh(),details=new Mesh(),ambient=new Mesh(),hills=new Mesh();
const DEFAULT_ROADS=[
  {w:9.8,p:[[-8,67],[-3,53],[0,42],[.3,34],[1.1,27],[.3,20],[-3.1,12],[-5.2,2],[-3.4,-8],[3.9,-20],[4.4,-31],[-1,-46],[-6,-67]]},
  {w:7.3,p:[[-66,28],[-47,25],[-31,21],[-18,18],[0,15],[15,15],[29,19],[45,23],[66,23]]},
  {w:7.9,p:[[-66,-25],[-46,-22],[-33,-17],[-16,-16],[-3,-19],[15,-22],[34,-19],[47,-15],[66,-19]]},
  {w:6.4,p:[[-34,66],[-32,46],[-36,34],[-33,21],[-30,5],[-32,-17],[-38,-31],[-31,-49],[-35,-66]]},
  {w:7.1,p:[[37,66],[35,45],[29,32],[31,18],[38,3],[36,-18],[31,-31],[34,-49],[41,-66]]},
  {w:5.6,p:[[-35,46],[-20,42],[-4,46],[10,49],[24,45],[35,45]]},
  {w:5.8,p:[[-33,-47],[-17,-40],[-1,-45],[14,-43],[31,-47]]}
];
let roads=DEFAULT_ROADS,terrainPatches=[];
function pointSegment(x,z,a,b){
  let dx=b[0]-a[0],dz=b[1]-a[1],f=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
  return hypot(x-a[0]-f*dx,z-a[1]-f*dz)
}
function byRoad(x,z,pad=0){
  const scale=HALF/60;
  for(let road of roads)for(let i=1;i<road.p.length;i++)if(pointSegment(x/scale,z/scale,road.p[i-1],road.p[i])<road.w*.5+pad/scale)return true;
  return false
}
function sampleRoad(points){
  let a=[];
  for(let i=0;i<points.length-1;i++){
    let A=points[Math.max(0,i-1)],B=points[i],C=points[i+1],D=points[Math.min(points.length-1,i+2)];
    let steps=Math.ceil(hypot(C[0]-B[0],C[1]-B[1])/1.65);
    for(let s=0;s<steps;s++){
      let t=s/steps;
      a.push([0,1].map(k=>.5*(2*B[k]+(-A[k]+C[k])*t+(2*A[k]-5*B[k]+4*C[k]-D[k])*t*t+(-A[k]+3*B[k]-3*C[k]+D[k])*t*t*t)))
    }
  }
  a.push(points[points.length-1]);
  return a
}
function makeSky(){
  const dome=new Mesh(),sky=new Mesh(),clouds=new Mesh();
  const bands=T.sky||[[-390,0xd3eef9],[0,0xd3f0ff],[35,0xbce8ff],[85,0x8ed4fc],[145,0x5ab4f3],[225,0x308fe4],[460,0x246cc4],[760,0x1d61b1]];
  for(let i=0;i<48;i++){
    let a=i*TAU/48,b=(i+1)*TAU/48;
    const at=(t,y)=>[sin(t)*420,y,-cos(t)*420];
    for(let j=1;j<bands.length;j++){
      const [y0,c0]=bands[j-1],[y1,c1]=bands[j];
      dome.gradient(at(a,y0),at(b,y0),at(b,y1),c0,c0,c1);
      dome.gradient(at(a,y0),at(b,y1),at(a,y1),c0,c1,c1)
    }
  }
  function cloud(x,y,z,size){
    const parts=[[-1.45,.02,.84,.42],[-.8,.04,1.03,.7],[0,0,1.1,1.04],[.78,.02,.97,.67],[1.48,.04,.73,.34]];
    for(let [off,dy,r,h] of parts){
      let xx=x+off*size,zz=z+range(-.32,.32)*size,yy=y+dy*size;
      let rings=[];
      for(let [height,radius] of [[0,.68],[.27,1],[.68,.81],[.93,.42]]){
        let p=[];
        for(let i=0;i<8;i++){
          let a=i*TAU/8,rad=radius*r*size*range(.94,1.06);
          p.push([xx+cos(a)*rad,yy+height*h*size,zz+sin(a)*rad*.73])
        }
        rings.push(p)
      }
      clouds.face(rings[0],0xd6ebf8,DOWN);
      clouds.link(rings[0],rings[1],xx,zz,0xe2f1fa,.018);
      clouds.link(rings[1],rings[2],xx,zz,0xf4fbff,.015);
      clouds.link(rings[2],rings[3],xx,zz,0xffffff,.006);
      clouds.face(rings[3],0xffffff,UP)
    }
  }
  cloud(-170,73,-245,19);cloud(-104,93,-259,20);
  cloud(-22,76,-257,10);cloud(73,94,-253,17);cloud(176,79,-248,23);
  for(let i=0;i<20;i++){
    let a=i*TAU/20;if(abs(wrap(a))<.86)continue;
    cloud(sin(a)*251,range(55,112),-cos(a)*251,range(11,28))
  }
  sky.art=true;
  function peak(x,z,h,w,color,snow){
    const landscapeScale=HALF/60;x*=landscapeScale;z*=landscapeScale;w*=landscapeScale;
    const n=10,A=[],B=[],C=[],top=[x+range(-.11,.11)*w,h,z+range(-.13,.13)*w];
    for(let i=0;i<n;i++){
      let a=i*TAU/n,dx=cos(a)*w,dz=sin(a)*w*.8;
      A.push([x+dx*range(.95,1.25),-15,z+dz*range(.9,1.17)]);
      B.push([x+dx*range(.51,.78),h*range(.18,.42),z+dz*range(.53,.8)]);
      let cap=range(.60,.82);
      C.push([x+dx*(1-cap)*range(.83,1.3),h*cap,z+dz*(1-cap)*range(.84,1.28)])
    }
    sky.link(A,B,x,z,tint(color,.97),.06);sky.link(B,C,x,z,color,.065);
    for(let i=0;i<n;i++){
      let j=(i+1)%n;
      sky.tri(C[i],C[j],top,snow?pick([0xf8fcff,0xe5f4ff,0xf4fbff]):tint(color,1.08),[C[i][0]-x,0,C[i][2]-z])
    }
  }
  for(let i=0;i<24;i++){
    let a=TAU*i/24;
    if(abs(wrap(a))<.8)continue;
    peak(sin(a)*184,-cos(a)*184,range(31,61),range(45,80),0xa2c6e2,true)
  }
  for(let p of [[-143,-179,55,68],[-80,-185,58,75],[-12,-188,40,71],[34,-177,48,67],[97,-171,55,66],[145,-155,51,60]])peak(...p,0xa4c9e5,true);
  for(let i=0;i<21;i++){
    let a=TAU*i/21;if(abs(wrap(a))<.82)continue;
    peak(sin(a)*136,-cos(a)*136,range(24,43),range(34,65),0x789fbe,rand()>.4)
  }
  for(let p of [[-115,-136,32,56],[-49,-142,44,53],[-22,-137,28,36],[8,-144,22,38],[41,-137,38,48],[88,-135,33,56],[139,-120,39,51]])peak(...p,0x83accb,p[2]>33);
  for(let i=0;i<24;i++){
    let a=TAU*i/24;
    peak(sin(a)*112,-cos(a)*112,range(11,23),range(26,41),pick([0x668da4,0x7099ae,0x6f96b1]),false)
  }
  scene.dome=dome.done();scene.clouds=clouds.done();scene.mountains=sky.done()
}
function configureTerrain(seedValue,half,level){
  let state=(Number(seedValue)||randomSeed)>>>0;
  const next=()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296};
  terrainFeatures=[];terrainPads=[];
  for(const body of waterBodies){
    const r=Math.max(5,Number(body.r)||8),depth=clamp(Number(body.depth)||.9,.45,1.35);
    terrainFeatures.push({x:Number(body.x),z:Number(body.z),r:r*1.35,h:-depth});
    body.r=r;body.depth=depth;body.surfaceY=terrainRawHeightAt(body.x,body.z)+depth*.72
  }
  for(const bridge of bridges){
    const body=waterBodies[bridge.waterIndex||0];if(!body)continue;
    bridge.length=Math.max(Number(bridge.length)||0,body.r*2.7);
    bridge.width=clamp(Number(bridge.width)||4.6,3.4,6.2);
    bridge.rotation=Number(bridge.rotation)||0;bridge.deckY=body.surfaceY+.48
  }
  for(let i=0;i<7;i++){
    let x=(next()-.5)*half*1.35,z=(next()-.5)*half*1.35;
    // Keep the team spawn areas nearly flat.
    if(Math.hypot(x+half*.72,z-half*.72)<half*.2||Math.hypot(x-half*.72,z+half*.72)<half*.2)continue;
    terrainFeatures.push({x,z,r:half*(.17+next()*.09),h:.28+next()*.46});
  }
  // Broad shallow depressions add valleys between the positive hill forms.
  for(let i=0;i<3;i++){
    let x=0,z=0,valid=false;
    for(let attempt=0;attempt<8&&!valid;attempt++){
      x=(next()-.5)*half*1.25;z=(next()-.5)*half*1.25;
      valid=Math.hypot(x+half*.72,z-half*.72)>half*.23&&Math.hypot(x-half*.72,z+half*.72)>half*.23;
    }
    if(valid)terrainFeatures.push({x,z,r:half*(.13+next()*.055),h:-(.22+next()*.18)});
  }
  // Flat construction pads are part of the shared height field, not overlays.
  for(const b of level?.buildings||[]){
    const x=Number(b[0]),z=Number(b[1]),w=Math.max(2,Number(b[2])||8),d=Math.max(2,Number(b[3])||8);
    if(Number.isFinite(x)&&Number.isFinite(z))terrainPads.push({x,z,w:w*.5+1.6,d:d*.5+1.6,fade:4,y:terrainRawHeightAt(x,z)});
  }
  for(const t of level?.towers||[]){
    const x=Number(t[0]),z=Number(t[1]);
    if(Number.isFinite(x)&&Number.isFinite(z))terrainPads.push({x,z,w:3.6,d:3.6,fade:4,y:terrainRawHeightAt(x,z)});
  }
}
function shiftMeshY(mesh,offset,start=0){
  if(!mesh||!offset)return;
  for(let i=start+1;i<mesh.a.length;i+=9)mesh.a[i]+=offset
}
function terrainBaseAt(x,z){return terrainHeightAt(x,z)}
function bridgeContains(x,z,bridge){
  const dx=x-bridge.x,dz=z-bridge.z,c=Math.cos(bridge.rotation),s=Math.sin(bridge.rotation),along=dx*c+dz*s,across=-dx*s+dz*c;
  return Math.abs(along)<=bridge.length*.5&&Math.abs(across)<=bridge.width*.5+.35
}
function isBridgeAt(x,z){return bridges.some(bridge=>bridgeContains(x,z,bridge))}
function waterRadiusAt(angle,body){
  const profile=body.shoreline;
  if(!Array.isArray(profile)||profile.length<3)return body.r*.92;
  const p=((angle/TAU)%1+1)%1*profile.length,i=Math.floor(p),t=p-i;
  return body.r*.92*lerp(profile[i],profile[(i+1)%profile.length],t)
}
function isWaterAt(x,z){
  if(isBridgeAt(x,z))return false;
  return waterBodies.some(body=>{
    const dx=x-body.x,dz=z-body.z;
    return Math.hypot(dx,dz)<waterRadiusAt(Math.atan2(dz,dx),body)
  })
}
function waterEdgeClear(a,b){
  const d=hypot(b.x-a.x,b.z-a.z),steps=Math.max(1,Math.ceil(d/1.25));
  for(let i=0;i<=steps;i++){const t=i/steps;if(isWaterAt(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t))return false}
  return true
}
function terrainRawHeightAt(x,z){
  let y=.105*sin(x*.031+z*.019)+.085*cos(z*.027-x*.023);
  for(const hill of terrainFeatures){
    const dx=x-hill.x,dz=z-hill.z,d2=(dx*dx+dz*dz)/(hill.r*hill.r);
    if(d2<5.5)y+=hill.h*Math.exp(-d2*1.18);
  }
  return y
}
function terrainHeightAt(x,z){
  let y=terrainRawHeightAt(x,z);
  for(const pad of terrainPads){
    const dx=Math.max(Math.abs(x-pad.x)-pad.w,0),dz=Math.max(Math.abs(z-pad.z)-pad.d,0),dist=Math.hypot(dx,dz);
    if(dist>=pad.fade)continue;
    const t=1-dist/pad.fade,weight=t*t*(3-2*t);
    y=lerp(y,pad.y,weight)
  }
  if(typeof bridges!=="undefined")for(const bridge of bridges){
    const dx=x-bridge.x,dz=z-bridge.z,c=Math.cos(bridge.rotation),s=Math.sin(bridge.rotation),along=Math.abs(dx*c+dz*s),across=Math.abs(-dx*s+dz*c);
    if(along>bridge.length*.5||across>bridge.width*.5+.25)continue;
    const flat=bridge.waterIndex===undefined?waterBodies[0]:waterBodies[bridge.waterIndex],r=flat?.r||bridge.length*.37;
    const ramp=clamp((bridge.length*.5-along)/(Math.max(.1,bridge.length*.5-r*.82)),0,1),t=ramp*ramp*(3-2*ramp);
    y=lerp(y,bridge.deckY,t)
  }
  return y
}
function terrainSlopeAt(x,z){
  const e=.8,dx=(terrainHeightAt(x+e,z)-terrainHeightAt(x-e,z))/(2*e),
    dz=(terrainHeightAt(x,z+e)-terrainHeightAt(x,z-e))/(2*e);
  return Math.hypot(dx,dz)
}
function terrainNormalAt(x,z){
  const e=.8,dx=(terrainHeightAt(x+e,z)-terrainHeightAt(x-e,z))/(2*e),
    dz=(terrainHeightAt(x,z+e)-terrainHeightAt(x,z-e))/(2*e);
  const n=norm([-dx,1,-dz]);return n
}
function terrainBlocksLine(a,b,height){
  if(height<=.2)return false;
  const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),steps=Math.ceil(d/2.5);
  const start=terrainHeightAt(a.x,a.z),end=terrainHeightAt(b.x,b.z);
  for(let i=1;i<steps;i++){
    const t=i/steps,x=a.x+dx*t,z=a.z+dz*t,lineY=lerp(start,end,t)+height;
    if(terrainHeightAt(x,z)>lineY-.16)return true
  }
  return false
}
function groundPerimeter(rows,N){
  const edge=[];
  for(let i=0;i<N;i++)edge.push(rows[0][i]);
  for(let j=0;j<N;j++)edge.push(rows[j][N]);
  for(let i=N;i>0;i--)edge.push(rows[N][i]);
  for(let j=N;j>0;j--)edge.push(rows[j][0]);
  return edge
}
function groundPerimeterRing(perimeter,half,offset=3){
  const scale=(half+offset)/half;
  return perimeter.map(p=>[p[0]*scale,-.6,p[2]*scale])
}
function makeGround(){
  const N=Math.max(34,Math.ceil(HALF*2/4)),size=HALF*2/N,rows=[];
  for(let j=0;j<=N;j++){
    let row=[];
    for(let i=0;i<=N;i++){
      const x=i===0?-HALF:i===N?HALF:(i-N/2)*size+range(-1.23,1.23),z=j===0?-HALF:j===N?HALF:(j-N/2)*size+range(-1.23,1.23);
      row.push([x,terrainHeightAt(x,z),z])
    }
    rows.push(row)
  }
  function grassCol(x,z){
    let f=.49+.22*sin(x*.126+z*.082)+.2*cos(z*.195-x*.08)+range(-.08,.08);
    return blend(T.g[0],T.g[1],clamp(f,0,1))
  }
  const perimeter=groundPerimeter(rows,N),outerRing=groundPerimeterRing(perimeter,HALF,3);
  // Замыкаем край сетки грунта полосой до первого кольца фонового рельефа.
  // Обе линии имеют одинаковую топологию, поэтому щели между краем карты и валом не возникают.
  for(let i=0;i<perimeter.length;i++){
    const j=(i+1)%perimeter.length,a=perimeter[i],b=perimeter[j],c=outerRing[j],d=outerRing[i];
    const color=grassCol((a[0]+b[0])*.5,(a[2]+b[2])*.5);
    ground.tri(a,b,c,color,UP);ground.tri(a,c,d,tint(color,.97),UP)
  }
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    let a=rows[j][i],b=rows[j][i+1],c=rows[j+1][i+1],d=rows[j+1][i];
    ground.tri(a,b,c,grassCol(a[0],a[2]),terrainNormalAt((a[0]+b[0]+c[0])/3,(a[2]+b[2]+c[2])/3));
    ground.tri(a,c,d,grassCol(c[0],c[2]),terrainNormalAt((a[0]+c[0]+d[0])/3,(a[2]+c[2]+d[2])/3))
  }
  // Пользовательские грунтовые зоны уровня (грязь, каменистые площадки и т.п.).
  for(const patch of terrainPatches){
    if(!patch||!Array.isArray(patch.points)||patch.points.length<3)continue;
    const pts=patch.points.map(v=>[Number(v[0]),terrainHeightAt(Number(v[0]),Number(v[1]))+.012,Number(v[1])]);
    let color=Number(patch.color);
    if(!Number.isFinite(color))color=patch.type==="rocky"?0x777765:patch.type==="mud"?0x80694f:0x9b805d;
    for(let i=1;i<pts.length-1;i++){
      const shade=tint(color,range(.94,1.06));
      ground.tri(pts[0],pts[i],pts[i+1],shade,UP)
    }
  }
  for(let ri=0;ri<roads.length;ri++){
    let road=roads[ri],roadScale=HALF/60,p=sampleRoad(road.p.map(v=>[v[0]*roadScale,v[1]*roadScale])),last=null;
    road.samples=p;
    for(let i=0;i<p.length;i++){
      const [x,z]=p[i],prev=p[Math.max(0,i-1)],next=p[Math.min(p.length-1,i+1)];
      let dx=next[0]-prev[0],dz=next[1]-prev[1],len=hypot(dx,dz)||1;
      let nx=dz/len,nz=-dx/len,rad=road.w*roadScale*.5*(1+.035*sin(i*.3)),y=terrainHeightAt(x,z)+.014+ri*.004;
      function pt(a,dy=0){return [x+nx*a,y+dy,z+nz*a]}
      let line=[-1.12,-.97,-.66,-.17,.32,.69,.97,1.12].map((f,j)=>pt((f+range(-.041,.041))*rad));
      let tracks=[pt(-1.71,.002),pt(-1.2,.002),pt(1.2,.002),pt(1.71,.002)];
      if(last){
        for(let k=0;k<line.length-1;k++){
          let base=k===0||k===6?0xb0a356:k===1||k===5?0xd0a868:0xdcb777;
          let c=tint(base,range(.966,1.033));
          ground.tri(last.line[k],last.line[k+1],line[k],c,UP);
          ground.tri(line[k],last.line[k+1],line[k+1],tint(c,range(.975,1.025)),UP)
        }
        if(rand()>.1)for(let k of [0,2]){
          ground.face([last.tracks[k],last.tracks[k+1],tracks[k+1],tracks[k]],tint(0xcba366,range(.98,1.045)),UP)
        }
      }
      last={line,tracks};
      for(let n=0;n<8;n++){
        let q=pt(range(-1,1)*rad,.033),r=range(.035,.21);
        ground.tri([q[0]-r,q[1],q[2]],[q[0]+r*.4,q[1],q[2]+r*.75],[q[0]+r,q[1],q[2]-r*.45],pick([0xc09a5f,0xebc78a,0xcda568,0xe6be80]),UP)
      }
    }
  }
  const waterMesh=new Mesh(),bridgeMesh=new Mesh();
  const shoreMesh=new Mesh();
  for(const body of waterBodies){
    const ring=[],shore=[];
    for(let i=0;i<40;i++){
      const a=i*TAU/40,radius=waterRadiusAt(a,body),x=body.x+cos(a)*radius,z=body.z+sin(a)*radius;
      ring.push([x,body.surfaceY,z]);
      const outer=radius+1.45;
      shore.push([body.x+cos(a)*outer,terrainHeightAt(body.x+cos(a)*outer,body.z+sin(a)*outer)+.025,body.z+sin(a)*outer])
    }
    const center=[body.x,body.surfaceY,body.z];
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length;
      waterMesh.tri(center,ring[i],ring[j],0x287f91,UP);
      shoreMesh.tri(ring[i],shore[i],shore[j],i%3===0?0xb3a17a:0x9d9875,UP);
      shoreMesh.tri(ring[i],shore[j],ring[j],0xa99a76,UP)
    }
    const inner=ring.map(p=>[body.x+(p[0]-body.x)*.84,body.surfaceY+.012,body.z+(p[2]-body.z)*.84]);
    for(let i=0;i<ring.length;i++)waterMesh.tri(ring[i],ring[(i+1)%ring.length],inner[(i+1)%ring.length],0x3999a5,UP)
  }
  for(const bridge of bridges){
    const body=waterBodies[bridge.waterIndex||0];if(!body)continue;
    const c=Math.cos(bridge.rotation),s=Math.sin(bridge.rotation),half=body.r*.92,y=bridge.deckY+.13,w=bridge.width*.5;
    const point=(along,across)=>[bridge.x+c*along-s*across,y,bridge.z+s*along+c*across];
    const style=bridge.style||"timber",deck=style==="stone"?0x777d78:style==="military"?0x596a70:0x987044;
    bridgeMesh.face([point(-half,-w),point(half,-w),point(half,w),point(-half,w)],deck,UP);
    const plankColor=style==="stone"?0x555f60:style==="military"?0x354b53:0x80603d;
    for(let along=-half+.35;along<half;along+=style==="stone"?1.35:.86){
      const a=point(along,-w),b=point(along,w);
      bridgeMesh.beam(a,b,style==="stone"?.2:.12,.16,style==="timber"&&rand()>.5?0x725336:plankColor)
    }
    for(const side of [-1,1]){
      const a=point(-half,side*(w-.12)),b=point(half,side*(w-.12));
      a[1]=bridge.deckY+(style==="stone"?.62:.48);b[1]=a[1];
      bridgeMesh.beam(a,b,style==="stone"?.34:.2,style==="stone"?.38:.24,style==="stone"?0x626b68:0x594a39)
    }
    if(style==="military")for(let along=-half+.6;along<half;along+=2.4){
      bridgeMesh.beam(point(along,-w*.82),point(along,w*.82),.12,.14,0xa5a9a0)
    }
  }
  scene.shore=shoreMesh.done();scene.water=waterMesh.done();scene.bridges=bridgeMesh.done();
  let ring=[];
  for(let level=0;level<4;level++){
    let r=[];
    if(level===0)r=outerRing;
    else for(const p of outerRing){
      const offset=[0,10,25,40][level],scale=(HALF+3+offset)/(HALF+3),x=p[0]*scale,z=p[2]*scale;
      const jitter=range(-1.5,1.5),len=hypot(x,z)||1,y=level===1?range(1,4.5):level===2?range(5,12):range(6,18);
      r.push([x+x/len*jitter,y,z+z/len*jitter])
    }
    if(ring.length){
      for(let i=0;i<r.length;i++){
        let j=(i+1)%r.length,c=pick(T.hills);
        hills.tri(ring[i],ring[j],r[j],c,UP);hills.tri(ring[i],r[j],r[i],tint(c,range(.92,1.06)),UP)
      }
    }
    ring=r
  }
  for(let i=0;i<290;i++){
    const a=rand()*TAU,d=(HALF+4)/Math.max(abs(sin(a)),abs(cos(a)))+range(1,22),x=sin(a)*d,z=-cos(a)*d,h=range(5,13),y=range(.1,4);
    const col=pick(T.hillFar);
    hills.tube([x,y,z],[x,y+h*.85,z],h*.25,0,6,col,false);
    hills.tube([x,y+h*.33,z],[x,y+h,z],h*.177,0,6,tint(col,1.13),false)
  }
}
function roundSolid(x,z,r,h,base=terrainBaseAt(x,z)){solids.push({x,z,r,h:base+h,yMin:base,box:false})}
function boxSolid(x,z,w,d,h,base=terrainBaseAt(x,z)){solids.push({x,z,w:w/2,d:d/2,h:base+h,yMin:base,box:true})}
function tree(x,z,h,solid=true){
  const groundY=terrainBaseAt(x,z),r=h*range(.225,.285),trunk=h*.04;
  const mm=new Mesh();
  mm.tube([x,-.1,z],[x,h*.71,z],trunk*1.2,trunk*.57,7,pick(T.trunks));
  const base=pick(T.leaves);
  const lean=range(-.037,.037)*h;
  for(let l=0;l<4;l++){
    let y=h*(.19+l*.182),rad=r*(1-l*.174),top=h*(.65+l*.124);
    const ax=x+lean*l/4,az=z+lean*l*.12;
    const ring=[],mid=[],n=8;
    for(let i=0;i<n;i++){
      let a=(i+l*.5)*TAU/n,q=range(.88,1.09);
      ring.push([ax+cos(a)*rad*q,y+range(-.055,.033)*h,az+sin(a)*rad*q]);
      mid.push([ax+cos(a)*rad*.48,y+(top-y)*.46,az+sin(a)*rad*.48])
    }
    const col=blend(base,T.leafMix,l*T.leafStep);
    mm.face(ring,tint(col,.62),DOWN);
    mm.link(ring,mid,ax,az,col,.07);
    for(let i=0;i<n;i++)mm.tri(mid[i],mid[(i+1)%n],[ax+lean*.3,top,az],tint(col,range(.96,1.12)),[ring[i][0]-ax,0,ring[i][2]-az])
  }
  shiftMeshY(mm,groundY);
  if(solid){
    const shadow=new Mesh();shadow.blob(x,z,r*1.2,r*1.2,.43);shiftMeshY(shadow,groundY);
    const o={kind:"tree",x,z,h:groundY+h*.85,yMin:groundY,hp:1,trunkRadius:Math.max(.28,trunk),trunkHeight:h*.76,rShot:Math.max(trunk*1.6,r*.7),alive:true,mesh:mm.done(),shadow:shadow.done()};
    brk.push(o);
    const so={x,z,r:Math.max(.28,trunk),h:groundY+h*.76,yMin:groundY,box:false,brk:o};solids.push(so);o.solid=so;
    mapObjects.push({type:"tree",x,z,r,brk:o})
  }else{
    /* Дерево без коллизии движения всё равно остаётся отдельным
       разрушаемым объектом: снаряд может попасть в его крону. */
    const shadow=new Mesh();shadow.blob(x,z,r*1.2,r*1.2,.43);shiftMeshY(shadow,groundY);
    const o={kind:"tree",x,z,h:groundY+h*.85,yMin:groundY,hp:1,trunkRadius:Math.max(.28,trunk),trunkHeight:h*.76,rShot:Math.max(trunk*1.6,r*.7),alive:true,mesh:mm.done(),shadow:shadow.done()};
    brk.push(o);
    mapObjects.push({type:"tree",x,z,r,brk:o})
  }
}
function rock(x,z,r,h=r*.94,solid=true){
  const groundY=terrainBaseAt(x,z),propsStart=props.a.length,ambientStart=ambient.a.length;
  const n=7,ang=rand()*TAU,rings=[],rz=r*range(.73,1.03);
  const base=pick(T.rocks);
  const skew=range(-.28,.28)*r;
  for(let level=0;level<3;level++){
    let row=[];
    for(let i=0;i<n;i++){
      let a=i*TAU/n+ang,rad=[1,.92,.53][level]*range(.83,1.12);
      let y=level===0?-.12:level===1?h*range(.38,.73):h*range(.79,1.04);
      row.push([x+cos(a)*r*rad+skew*level/2,y,z+sin(a)*rz*rad])
    }
    rings.push(row)
  }
  props.link(rings[0],rings[1],x,z,tint(base,.85),.085);
  props.link(rings[1],rings[2],x,z,base,.09);
  for(let i=0;i<n;i++)props.tri(rings[2][i],rings[2][(i+1)%n],[x+skew,h*1.05,z],tint(base,range(1.03,1.18)),UP);
  shiftMeshY(props,groundY,propsStart);shiftMeshY(ambient,groundY,ambientStart);
  if(solid)roundSolid(x,z,r*.88,h,groundY);
  else shotSolids.push({x,z,r:r,h:groundY+h*1.05,yMin:groundY,box:false});
  if(r>.55)mapObjects.push({type:"rock",x,z,r})
}
function rocks(x,z,r){
  rock(x,z,r,r*range(.8,1.08));
  for(let i=0;i<3;i++){
    let a=rand()*TAU,rr=r*range(.25,.55);
    rock(x+cos(a)*r*.9,z+sin(a)*r*.78,rr,rr*range(.73,1.1),rr>.76)
  }
}
function crate(x,z,size=1.85,base=0){
  const ground=terrainBaseAt(x,z),objectBase=base+ground,s=size,b=s*.5,y=objectBase+b,wood=pick([0xb77938,0xb88142,0xa87339]);
  let host=null;
  if(base)host=solids.find(q=>q.box&&abs(q.x-x)<.4&&abs(q.z-z)<.4);
  const mm=new Mesh(),sm=new Mesh();
  mm.box(x,y,z,s,s,s,wood);
  for(let i of [-1,1])for(let j of [-1,1]){
    mm.box(x+i*b*.88,y,z+j*b*.99,s*.145,s*1.035,s*.075,0x81512d);
    mm.box(x+i*b*.99,y,z+j*b*.88,s*.075,s*1.035,s*.145,0x8c5a30);
    mm.box(x,y+i*b*.91,z+j*b*.997,s*.87,s*.126,.084,0xd79f58);
    mm.box(x+i*b*.997,y+j*b*.91,z,.084,s*.126,s*.87,0xc68a46);
    mm.box(x+i*b*.86,objectBase+s+.02,z+j*b*.86,.19,.07,.19,0x4b5350)
  }
  for(let k of [-1,1]){
    mm.beam([x-b*.78,y-b*.76,z+k*(b+.039)],[x+b*.78,y+b*.76,z+k*(b+.039)],s*.115,.068,0xe0a75d);
    mm.beam([x+k*(b+.039),y-b*.76,z+b*.76],[x+k*(b+.039),y+b*.76,z-b*.76],s*.115,.068,0xd39b56)
  }
  shiftMeshY(mm,ground);
  if(!base){
    sm.blob(x,z,s,s,.5);shiftMeshY(sm,ground);
    const o={kind:"crate",x,z,h:objectBase+s,yMin:objectBase,hp:1,rShot:s*.75+.3,alive:true,mesh:mm.done(),shadow:sm.done()};
    brk.push(o);
    const so={x,z,w:s/2,d:s/2,h:objectBase+s,yMin:objectBase,box:true,brk:o};solids.push(so);o.solid=so;
    mapObjects.push({type:"crate",x,z,w:s,d:s,brk:o})
  }else if(host){
    host.h=objectBase+size;
    const top={kind:"crate",x,z,h:objectBase+size,yMin:objectBase,hp:1,rShot:s*.75+.3,alive:true,mesh:mm.done(),shadow:null,stack:host.brk};
    brk.push(top)
  }
}
function fence(x1,z1,x2,z2,n){
  const cx=(x1+x2)/2,cz=(z1+z2)/2,base=terrainBaseAt(cx,cz),mesh=new Mesh();let last=null;
  for(let i=0;i<=n;i++){
    const x=lerp(x1,x2,i/n),z=lerp(z1,z2,i/n),ground=terrainBaseAt(x,z),h=range(1.11,1.36),c=pick([0x996638,0x956039,0x82542e]);
    mesh.box(x,ground+h/2,z,.22,h,.22,c);mesh.box(x,ground+h+.022,z,.235,.045,.235,0xd1a16a);
    if(last)for(let y of [.43,.91])mesh.beam([last[0],last[2]+y,last[1]],[x,ground+y,z],.13,.16,0xb47b46);
    last=[x,z,ground]
  }
  const rx=Math.max(.55,hypot(x2-x1,z2-z1)/2+.22);
  const o={kind:"fence",x:cx,z:cz,h:base+1.42,yMin:base,hp:2,rShot:rx,alive:true,mesh:mesh.done(),shadow:null};
  brk.push(o);o.solid={x:cx,z:cz,w:Math.abs(x2-x1)/2+.22,d:Math.abs(z2-z1)/2+.22,h:base+1.42,yMin:base,box:true,brk:o};solids.push(o.solid);
  mapObjects.push({type:"fence",x:cx,z:cz,r:rx,brk:o})
}
function building(x,z,w,d,h,roof=0x496070){
  const base=terrainBaseAt(x,z),propsStart=props.a.length,ambientStart=ambient.a.length,b=w/2,l=d/2,wall=pick([0xb5aa88,0xb9b398,0xc1af8a,0xa49f85]);
  props.box(x,h/2,z,w,h,d,wall);
  props.box(x,.45,z,w+.23,.9,d+.23,0x737e7c);
  for(let a of [-1,1]){
    props.face([[x-b,h,z+a*l],[x+b,h,z+a*l],[x,h+1.8,z+a*l]],wall,[0,0,a]);
    props.beam([x-b-.45,h-.06,z+a*l],[x,h+1.93,z+a*l],.22,.25,0x514d42);
    props.beam([x+b+.45,h-.06,z+a*l],[x,h+1.93,z+a*l],.22,.25,0x514d42);
    for(let t of [-1,1])props.box(x+t*(b-.13),h/2,z+a*l,.3,h,.24,0x747665);
    props.box(x,1.88,z+a*(l+.04),w*.43,3.75,.16,0x3d5250);
    for(let j=0;j<5;j++)props.box(x,.5+j*.73,z+a*(l+.141),w*.41,.062,.045,0x273e3f);
    props.box(x,3.91,z+a*(l+.13),w*.47,.23,.32,0x4b5550);
    for(let side of [-1,1]){
      let xx=x+side*w*.35;
      props.box(xx,h*.56,z+a*(l+.04),w*.16,1.5,.16,0x44504c);
      props.box(xx,h*.56,z+a*(l+.134),w*.135,1.23,.045,0x517786);
      props.box(xx,h*.56,z+a*(l+.17),.09,1.26,.04,0xb3b49d);
      props.box(xx,h*.56,z+a*(l+.17),w*.14,.09,.04,0xb3b49d)
    }
    const edge=x+a*(b+.5);
    props.face([[x,h+2,z-l-.6],[x,h+2,z+l+.6],[edge,h,z+l+.6],[edge,h,z-l-.6]],roof,UP);
    props.box(edge,h-.04,z,.17,.21,d+1.35,0x34434c);
    for(let k=-l-.5;k<l+.5;k+=1.4)props.beam([x,h+2.037,z+k],[edge,h+.035,z+k],.067,.064,tint(roof,1.27));
    for(let k of [-1,0,1]){
      props.box(x+a*(b+.04),h*.58,z+k*d*.26,.15,1.5,d*.17,0x34483f);
      props.box(x+a*(b+.13),h*.58,z+k*d*.26,.055,1.23,d*.15,0x618b99)
    }
  }
  props.box(x,h+2.01,z,.24,.15,d+1.4,0x354855);
  props.box(x-b*.6,h+1.1,z-d*.31,.75,2.6,.82,0x7b7466);
  props.box(x-b*.6,h+2.48,z-d*.31,.95,.22,1.02,0x4d5351);
  shiftMeshY(props,base,propsStart);
  boxSolid(x,z,w,d,h+1.55,base);ambient.blob(x,z,w*.93,d*.93,.61);shiftMeshY(ambient,base,ambientStart);
  mapObjects.push({type:"house",x,z,w,d})
}
function makeFlag(team){
  let m=new Mesh(),col=team?0xf03231:0x207cf1,w=3.85,h=2.03;
  function fp(x,y){return [x,-y-.22*x/w,.3*sin(x*2.25)]}
  for(let i=0;i<9;i++){
    const a=w*i/9,b=w*(i+1)/9;
    m.face([fp(a,0),fp(b,0),fp(b,h),fp(a,h)],tint(col,1+.07*cos(a*2)),[0,0,1])
  }
  let points=[[1.25,.42],[2.15,1.01],[1.25,1.6],[1.25,1.27],[1.68,1.01],[1.25,.75]];
  for(let side of [-1,1]){
    const p=points.map(q=>{let a=fp(q[0],q[1]);a[2]+=side*.052;return a});
    m.face([p[0],p[1],p[4],p[5]],0xfff4da,[0,0,side]);m.face([p[1],p[2],p[3],p[4]],0xfff4da,[0,0,side])
  }
  return m.done()
}
function tower(x,z,team){
  const base=terrainBaseAt(x,z),propsStart=props.a.length,ambientStart=ambient.a.length,wood=0x98683d,dark=0x60472e,l=1.88;
  for(let a of [-1,1])for(let b of [-1,1]){
    props.box(x+a*l,.52,z+b*l,.84,1.04,.84,0x858d87);
    props.beam([x+a*l,.56,z+b*l],[x+a*1.63,8.25,z+b*1.63],.37,.37,wood)
  }
  for(let a of [-1,1]){
    props.beam([x-l,.93,z+a*l],[x+1.64,7.8,z+a*1.65],.23,.28,dark);
    props.beam([x+l,.93,z+a*l],[x-1.64,7.8,z+a*1.65],.23,.28,wood);
    props.beam([x+a*l,.93,z-l],[x+a*1.65,7.8,z+1.64],.24,.25,dark);
    props.beam([x+a*l,.93,z+l],[x+a*1.65,7.8,z-1.64],.24,.25,wood);
    props.box(x,4.1,z+a*1.78,3.8,.25,.28,wood);
    props.box(x+a*1.78,4.1,z,.28,.25,3.8,wood);
    props.box(x,7.75,z+a*1.72,5.4,.39,.39,dark);
    props.box(x+a*1.72,7.75,z,.39,.39,5.4,dark)
  }
  props.box(x,8.14,z,5.72,.38,5.7,0x996a43);
  for(let k=0;k<5;k++){
    let q=-2.72+k*1.36;
    for(let a of [-1,1]){
      props.box(x+q,8.9,z+a*2.7,.13,1.19,.13,wood);
      props.box(x+a*2.7,8.9,z+q,.13,1.19,.13,wood)
    }
  }
  for(let a of [-1,1]){
    props.box(x,9.45,z+a*2.7,5.6,.15,.15,0xc49454);
    props.box(x+a*2.7,9.45,z,.15,.15,5.6,0xc49454)
  }
  props.box(x,9.1,z,3.85,1.86,3.85,0x987445);
  for(let i=0;i<5;i++)props.box(x,8.45+i*.31,z,3.93,.055,3.93,0x624b32);
  props.box(x,10.51,z,3.75,1.19,3.75,0x29444e);
  for(let a of [-1,1]){
    props.box(x,10.03,z+a*1.93,4.18,.18,.32,0xd1a362);
    props.box(x+a*1.93,10.03,z,.32,.18,4.18,0xd1a362);
    for(let q of [-1.86,0,1.86]){
      props.box(x+q,10.55,z+a*1.9,.18,1.44,.18,0xae8551);
      props.box(x+a*1.9,10.55,z+q,.18,1.44,.18,0xae8551)
    }
  }
  props.box(x,11.24,z,4.3,.33,4.3,0xa87943);
  props.box(x,11.49,z,5.15,.22,5.15,0x3d4a4f);
  let rr=[[x-2.61,11.6,z-2.61],[x+2.61,11.6,z-2.61],[x+2.61,11.6,z+2.61],[x-2.61,11.6,z+2.61]];
  for(let i=0;i<4;i++){
    props.tri(rr[i],rr[(i+1)%4],[x,12.55,z],0x536666,UP);
    props.beam(rr[i],[x,12.58,z],.095,.092,0x7b8a82)
  }
  props.tube([x,12.25,z],[x,16.07,z],.083,.074,8,0x3c4b50);
  props.tube([x,16.07,z],[x,16.27,z],.15,.075,8,0xe5b34e);
  flags.push({x,z,y:base+15.94,team});
  for(let a of [-1,1])props.box(x+.49*a,4,z+1.97,.085,8,.1,0x594e37);
  for(let i=0;i<18;i++)props.box(x,.4+i*.43,z+2,.94,.082,.1,0xac8048);
  shiftMeshY(props,base,propsStart);
  boxSolid(x,z,4.2,4.2,12,base);ambient.blob(x,z,4.3,4.3,.5);shiftMeshY(ambient,base,ambientStart);mapObjects.push({type:"tower",x,z,w:5.5,d:5.5,team})
}
function addTuft(x,z,size,flowers=false){
  const col=pick(T.tufts);
  for(let i=0;i<5;i++){
    let a=rand()*TAU,h=size*range(.56,1.25),xx=x+cos(a)*size*.3,zz=z+sin(a)*size*.3,w=size*range(.07,.16),bladeY=terrainBaseAt(xx,zz);
    details.tri([xx-sin(a)*w,bladeY+.026,zz+cos(a)*w],[xx+sin(a)*w,bladeY+.026,zz-cos(a)*w],[xx+cos(a)*h*.47,bladeY+h,zz+sin(a)*h*.47],tint(col,range(.91,1.22)),[cos(a),.68,sin(a)])
  }
  if(flowers&&T.flowers){
    let c=pick(T.flowers);
    for(let i=0;i<3;i++){
      const xx=x+range(-.3,.3),zz=z+range(-.3,.3),h=size*range(.7,1.2),flowerY=terrainBaseAt(xx,zz);
      details.tube([xx,flowerY+h*.9,zz],[xx,flowerY+h+.025,zz],.045,.085,5,c,true)
    }
  }
}

function editorProp(type,x,z,r=3,base=0){
 const ground=terrainBaseAt(x,z),propsStart=props.a.length,ambientStart=ambient.a.length;
 base+=ground;
 const m=(type==="barrel"||type==="sandbag")?new Mesh():props;
 const palette={
  barrel:{body:0x9b5635,light:0xc27a4d,dark:0x49332b,metal:0x343d40,seam:0x49332b,paint:0xc27a4d},
  sandbag:{body:0xb6a477,light:0xd0bf91,dark:0x766b50,seam:0x8c805e,metal:0x766b50,paint:0xd0bf91},
  barrier:{body:0x929da2,light:0xb8c1c3,dark:0x59666c,paint:0xd9c78d,seam:0x59666c,metal:0x59666c},
  container:{body:0x456f84,light:0x7196a4,dark:0x233f4c,metal:0x9aabb0,seam:0x233f4c,paint:0x7196a4},
  bunker:{body:0x66756a,light:0x879184,dark:0x303d38,metal:0x273337,seam:0x303d38,paint:0x879184},
  wreck:{body:0x72594a,light:0x92745c,dark:0x343a3b,metal:0x4a5353,seam:0x343a3b,paint:0x92745c}
 }[type]||{body:0x777777,light:0x999999,dark:0x444444,metal:0x333333};
 const {body:c,light, dark,metal}=palette;
 if(type==="barrel"){
  const rad=r*.63;
  m.tube([x,base+.12,z],[x,base+1.52,z],rad,rad,12,c);
  m.tube([x,base+.16,z],[x,base+.25,z],rad*1.035,rad*1.035,12,dark);
  for(const y of [base+.42,base+1.19]){m.tube([x,y-.065,z],[x,y+.065,z],rad*1.045,rad*1.045,12,metal);m.tube([x,y-.018,z],[x,y+.018,z],rad*1.055,rad*1.055,12,light)}
  m.tube([x,base+1.48,z],[x,base+1.58,z],rad*.98,rad*.98,12,light);
  m.tube([x,base+1.585,z],[x,base+1.595,z],rad*.72,rad*.72,12,metal);
  m.tube([x-rad*.25,base+1.60,z],[x-rad*.25,base+1.615,z],rad*.09,rad*.09,8,dark);
  m.box(x,base+1.64,z,rad*.23,.035,rad*.12,light);
 }else if(type==="sandbag"){
  // Ряды мешков с округлым силуэтом, швами и перевязками.
  for(let row=0;row<3;row++)for(let i=-1;i<=1;i++){
   const bx=x+i*r*.62+(row%2)*r*.29,bz=z+(row-1)*r*.22,by=base+.34+row*.58;
   const len=r*.68,dep=r*.49;
   m.box(bx,by,bz,len,.49,dep,c);
   m.tube([bx-len*.43,by-.04,bz],[bx+len*.43,by-.04,bz],.045,.045,8,palette.seam);
   m.box(bx,by+.255,bz, len*.76,.035,.055,light);
   m.box(bx-len*.42,by,bz, .045,.36,dep*.8,palette.seam);
  }
  for(let i=-1;i<=1;i++)m.box(x+i*r*.62,.12,z-r*.34,r*.56,.13,.12,dark);
 }else if(type==="barrier"){
  // Бетонное основание с наклонными плечами, светлой кромкой и сигнальной полосой.
  m.box(x,.25,z,r*2.35,.5,r*1.12,dark);
  m.box(x,.57,z,r*2.18,.24,r*.92,c);
  m.box(x,.99,z,r*1.72,.62,r*.72,c);
  m.box(x,1.36,z,r*1.36,.18,r*.72,light);
  m.box(x,.72,z-r*.47,r*1.8,.22,.07,palette.paint);
  m.box(x,.72,z+r*.47,r*1.8,.22,.07,palette.paint);
  for(let side of [-1,1]){m.box(x+side*r*.93,.93,z,.12,.92,r*.86,light);m.box(x+side*r*1.04,.55,z,.12,.16,r*1.02,metal)}
 }else if(type==="container"){
  const w=r*2.5,d=r*1.1,h=2.9;
  m.box(x,h/2,z,w,h,d,c);
  // Вертикальные гофры на длинных стенках и торцевые панели.
  for(let i=-5;i<=5;i++){
   const xx=x+i*w/11;
   m.box(xx,h/2,z-d*.505,.075,h*.94,.075,light);
   m.box(xx,h/2,z+d*.505,.075,h*.94,.075,dark);
  }
  for(let side of [-1,1])for(let i=-2;i<=2;i++)m.box(x+side*w*.505,h/2,z+i*d/5,.065,h*.93,.065,light);
  for(let xx of [-1,1])for(let zz of [-1,1])m.box(x+xx*w*.48,h/2,z+zz*d*.48,.18,h*1.02,.18,metal);
  m.box(x,h-.08,z,w*1.015,.16,d*1.025,dark);
  m.box(x,h+.015,z,w*.94,.055,d*.94,light);
  // Двери и запоры на переднем торце.
  m.box(x,h*.48,z-d*.516,w*.43,h*.77,.035,body);
  for(let xx of [-1,1]){m.box(x+xx*w*.21,h*.48,z-d*.54,.055,h*.8,.06,metal);m.box(x+xx*w*.035,h*.48,z-d*.555,.035,h*.25,.045,light)}
  for(let xx of [-1,1])for(let yy of [.22,h-.22])m.box(x+xx*w*.47,yy,z-d*.53,.22,.13,.06,metal);
 }else if(type==="bunker"){
  // Низкий укреплённый бетонный ДОТ с амбразурой, крышей и мешками на крыше.
  m.box(x,.72,z,r*2.05,1.44,r*1.75,dark);
  m.box(x,1.34,z,r*2.08,.32,r*1.78,c);
  m.box(x,1.58,z,r*2.18,.22,r*1.88,light);
  m.box(x,1.88,z,r*1.98,.42,r*1.68,c);
  m.box(x,2.18,z,r*2.12,.18,r*1.82,dark);
  m.box(x,2.29,z,r*2.04,.12,r*1.74,light);
  // Глубокая амбразура с металлической окантовкой.
  m.box(x,1.14,z-r*.89,r*1.02,.62,.12,metal);
  m.box(x,1.14,z-r*.965,r*.76,.28,.045,0x10191b);
  m.box(x,1.14,z-r*.994,r*.86,.055,.04,light);
  for(let xx of [-1,1])m.box(x+xx*r*.83,.95,z-r*.91,.12,.92,.16,dark);
  for(let i=-2;i<=2;i++)m.box(x+i*r*.62,2.49,z-r*.3,r*.48,.34,r*.52,palette.light);
  for(let xx of [-1,1])m.box(x+xx*r*.98,1.3,z,.16,1.9,r*1.72,dark);
 }else if(type==="wreck"){
  // Разбитый корпус, гусеницы, открытый люк и торчащие повреждённые балки.
  m.box(x,.47,z,r*2.05,.72,r*1.1,dark);
  m.box(x,.82,z,r*1.75,.48,r*.91,c);
  m.box(x,1.16,z-r*.06,r*.96,.3,r*.78,light);
  for(let side of [-1,1]){
   m.box(x+side*r*.91,.49,z,r*.23,.64,r*1.19,metal);
   for(let j=-2;j<=2;j++)m.box(x+side*r*.94,.2,z+j*r*.39,r*.18,.12,r*.25,0x252d30);
   m.box(x+side*r*.96,.76,z-r*.25,.16,.12,r*.38,light);
  }
  m.box(x,1.34,z-r*.08,r*.44,.08,r*.38,dark);
  m.tube([x-r*.35,1.37,z-r*.15],[x+r*.24,1.48,z+r*.16],.075,.055,7,metal);
  m.beam([x-r*.96,.68,z-r*.46],[x+r*.91,1.48,z+r*.42],.18,.22,0x3c4545);
  m.beam([x-r*.77,1.13,z+r*.49],[x+r*.82,.42,z-r*.48],.14,.18,0x9a8064);
  m.box(x-r*.48,.94,z+r*.24,.32,.13,.18,dark);
 }
 if(m===props)shiftMeshY(props,ground,propsStart);
 const dimensions={barrel:[r*1.5,r*1.5,1.64],sandbag:[r*2.2,r*1.75,2.0],barrier:[r*2.35,r*1.12,1.7],container:[r*2.5,r*1.1,2.9],bunker:[r*2.05,r*1.75,3.1],wreck:[r*2.1,r*1.1,1.45]}[type]||[r*1.7,r*1.5,1.7];
 if(type==="barrel"||type==="sandbag"){
  const radius=Math.max(dimensions[0],dimensions[1])*.48;
  const o={kind:type,x,z,h:base+dimensions[2],yMin:base,hp:type==="barrel"?1:3,rShot:radius,alive:true,mesh:m.done(),shadow:null};
  brk.push(o);o.solid={x,z,r:radius,h:o.h,box:false,brk:o};solids.push(o.solid);
  mapObjects.push({type:"editor-"+type,x,z,w:dimensions[0],d:dimensions[1],brk:o})
 }else{
  if(type==="wreck")roundSolid(x,z,Math.max(dimensions[0],dimensions[1])*.48,dimensions[2],ground);else boxSolid(x,z,dimensions[0],dimensions[1],dimensions[2],ground);
  mapObjects.push({type:"editor-"+type,x,z,w:dimensions[0],d:dimensions[1]})
 }
 ambient.blob(x,z,dimensions[0]*.62,dimensions[1]*.62,.36);shiftMeshY(ambient,ground,ambientStart);
}
function renderCustomModel(entry){
 const api=window.TANK_ARENA_CUSTOM_MODELS;
 if(!api||typeof api.validate!=="function")throw new Error("Не загружен валидатор пользовательских моделей");
 const placement=api.validatePlacement(entry),model=api.validate(entry.model);
 const {x:x0,z:z0,scale:sc,height:sy,rotation}=placement;
 const ang=rotation*Math.PI/180,c=Math.cos(ang),s=Math.sin(ang),y0=terrainBaseAt(x0,z0)+(Number(entry.elevation)||0);
 if(model.schemaVersion===2){
 const yScale=sy/3,b=model.bounds,cxLocal=(b.minX+b.maxX)/2,czLocal=(b.minZ+b.maxZ)/2;
 const cx=x0+(cxLocal*sc*c+czLocal*sc*s),cz=z0+(-cxLocal*sc*s+czLocal*sc*c);
 const width=(b.maxX-b.minX)*sc,depth=(b.maxZ-b.minZ)*sc;
 const colliderW=Math.abs(c)*width+Math.abs(s)*depth,colliderD=Math.abs(s)*width+Math.abs(c)*depth;
 const colliderBase=y0+b.minY*yScale,colliderHeight=Math.max(.1,(b.maxY-b.minY)*yScale);
 boxSolid(cx,cz,colliderW,colliderD,colliderHeight,colliderBase);
 for(const part of model.meshes){
  const v=part.vertices;
  for(let i=0;i<v.length;i+=9){
   const px=v[i],py=v[i+1],pz=v[i+2];
   const nx=v[i+3]/sc,ny=v[i+4]/yScale,nz=v[i+5]/sc;
   const wx=x0+(px*sc*c+pz*sc*s),wy=y0+py*yScale,wz=z0+(-px*sc*s+pz*sc*c);
   let wnx=nx*c+nz*s,wny=ny,wnz=-nx*s+nz*c;
   const nl=Math.hypot(wnx,wny,wnz)||1;wnx/=nl;wny/=nl;wnz/=nl;
   props.a.push(wx,wy,wz,wnx,wny,wnz,v[i+6],v[i+7],v[i+8]);
  }
 }
 mapObjects.push({type:"custom-model",x:x0,z:z0,r:model.radius*sc,w:width,d:depth,bounds:b});
 return;
}
const mesh=new Mesh();
 for(const b of model.boxes){
  const color=typeof b.color==="number"?b.color:parseInt(b.color.slice(1),16);
  mesh.box(b.x,b.y,b.z,b.w,b.h,b.d,color);
  /* Conservative axis-aligned compound collider for each rotated box. */
  const cx=x0+(b.x*sc*c+b.z*sc*s),cz=z0+(-b.x*sc*s+b.z*sc*c);
  const colliderW=sc*(Math.abs(c)*b.w+Math.abs(s)*b.d);
  const colliderD=sc*(Math.abs(s)*b.w+Math.abs(c)*b.d);
  const base=y0+b.y*sy/3,colliderH=b.h*sy/3;
  boxSolid(cx,cz,colliderW,colliderD,colliderH,base);
 }
 const a=mesh.a;
 for(let i=0;i<a.length;i+=9){
  const px=a[i],py=a[i+1],pz=a[i+2];
  a[i]=x0+(px*sc*c+pz*sc*s);a[i+1]=y0+py*sy/3;a[i+2]=z0+(-px*sc*s+pz*sc*c);
  const nx=a[i+3],ny=a[i+4],nz=a[i+5];
  a[i+3]=nx*c+nz*s;a[i+4]=ny;a[i+5]=-nx*s+nz*c;
 }
 for(let i=0;i<a.length;i++)props.a.push(a[i]);
 const radius=model.radius*sc;
 mapObjects.push({type:"custom-model",x:x0,z:z0,r:radius,w:(model.bounds.maxX-model.bounds.minX)*sc,d:(model.bounds.maxZ-model.bounds.minZ)*sc,bounds:model.bounds});
}
function makeWorld(){
  const level=validateLevel(currentLevel);
  roads=Array.isArray(level.roads)&&level.roads.length?level.roads.map(r=>({w:Number(r.width)*60/HALF,p:r.points.map(v=>[Number(v[0])*60/HALF,Number(v[1])*60/HALF])})):DEFAULT_ROADS;
  terrainPatches=Array.isArray(level.terrainPatches)?level.terrainPatches:[];
  waterBodies=Array.isArray(level.waterBodies)?level.waterBodies.map(v=>({...v})):[];
  bridges=Array.isArray(level.bridges)?level.bridges.map(v=>({...v})):[];
  configureTerrain(level.seed??randomSeed,HALF,level);makeSky();makeGround();
  for(const a of level.towers||[])tower(...a);
  for(const a of level.buildings||[])building(...a);
  for(const a of level.trees||[])tree(...a);
  for(const a of level.rocks||[])rocks(...a);
  for(const a of level.crates||[])crate(...a);
  for(const a of level.fences||[])fence(...a);
  const editorBuildErrors=[];
  for(const key of ["barrels","sandbags","barriers","containers","bunkers","wrecks"]){
    const type=({barrels:"barrel",sandbags:"sandbag",barriers:"barrier",containers:"container",bunkers:"bunker",wrecks:"wreck"})[key];
    for(let i=0;i<(level[key]||[]).length;i++){
      try{editorProp(type,...level[key][i])}
      catch(error){editorBuildErrors.push({type,index:i,error:String(error&&error.message||error)});console.error("TANK ARENA: не удалось построить объект "+type+" #"+i,error)}
    }
  }
  for(let i=0;i<(level.customModels||[]).length;i++){
    try{renderCustomModel(level.customModels[i])}
    catch(error){editorBuildErrors.push({type:"custom-model",index:i,error:String(error&&error.message||error)});console.error("TANK ARENA: не удалось построить пользовательскую модель #"+i,error)}
  }
  window.TANK_ARENA_EDITOR_BUILD_ERRORS=editorBuildErrors;
  /* Случайные декорации относятся к биому, а не к геометрии уровня. */
  const areaScale=(HALF/60)**2;
   for(let i=0;i<Math.round(T.tries*areaScale);i++){
    let x=range(-HALF+1,HALF-1),z=range(-HALF+1,HALF-1);
    if((abs(x)<26&&z>1&&z<46)||(abs(x)<10&&z>-28)||byRoad(x,z,2.7)||isWaterAt(x,z))continue;
    if(solids.some(o=>hypot(x-o.x,z-o.z)<(o.box?Math.max(o.w,o.d):o.r)+2.35))continue;
    if(rand()<T.treeRate)tree(x,z,range(T.treeH[0],T.treeH[1]));else rocks(x,z,range(T.rockR[0],T.rockR[1]))
  }
  for(let i=-HALF;i<=HALF;i+=range(3.5,6.4)){
    for(let a of [-1,1]){
      const d=range(HALF+1.5,HALF+4.4);
      rock(i,a*d,range(2,4.4),range(1.8,4.7),false);
      rock(a*d,i,range(2,4),range(1.8,5.2),false);
      if(rand()<.68)tree(i+1.3,a*(d+2),range(6,12),false);
      if(rand()<.65)tree(a*(d+2),i-1.1,range(7,12),false)
    }
  }
  for(let i=0;i<Math.round(T.extraCrates*areaScale);i++){
    const x=range(-HALF+8,HALF-8),z=range(-HALF+8,HALF-8);
    if(byRoad(x,z,3.4)||isWaterAt(x,z))continue;
    if(solids.some(o=>hypot(x-o.x,z-o.z)<(o.box?Math.max(o.w,o.d):o.r)+2.6))continue;
    crate(x,z,range(1.5,2.2))
  }
  for(let i=0;i<Math.round(T.tuftCount*areaScale);i++){
    let x=range(-HALF+1,HALF-1),z=range(-HALF+1,HALF-1);
    if(byRoad(x,z,-.1)||isWaterAt(x,z))continue;
    addTuft(x,z,range(.18,.57),rand()<.062)
  }
  for(let i=0;i<Math.round(590*areaScale);i++){
    let x=range(-18,18),z=range(15,41);
    if(byRoad(x,z,-.23)||isWaterAt(x,z))continue;
    addTuft(x,z,range(.14,.49),rand()<.12)
  }
  for(let i=0;i<Math.round(390*areaScale);i++){
    let x=range(-HALF+1,HALF-1),z=range(-HALF+1,HALF-1),r=range(.09,.34);
    if(byRoad(x,z,-1))r*=.48;
    const groundY=terrainBaseAt(x,z);
    details.tube([x,groundY+.012,z],[x+r*.09,groundY+r*.58+.035,z],r,r*.54,5,pick([0xa49c81,0x8b927f,0xb7b392,0x9e9d84]))
  }
  scene.ground=ground.done();scene.props=props.done();scene.details=details.done();scene.ambient=ambient.done();scene.hills=hills.done();
  scene.flag=[makeFlag(0),makeFlag(1)];
  let ao=new Mesh();ao.blob(0,0,2.9,3.65,.68,.076);scene.tankAO=ao.done()
}
/* Единая модель танка для трёх режимов камеры. */
function makeTank(color,accent){
  const m=new Mesh(),t=new Mesh(),gun=new Mesh(),dark=0x26343b,metal=0x47545a;
  for(let s of [-1,1]){
    const x=s*1.45;
    m.armor(x,0,[[.12,.84,4.08,.24],[.44,.92,4.85,.22],[1.07,.92,4.85,.23],[1.34,.86,4.39,.27]],0x252d32);
    for(let i=0;i<6;i++){
      let z=-1.78+i*.711;
      m.tube([s*1.78,.68,z],[s*1.947,.68,z],.47,.47,10,0x182429);
      m.tube([s*1.946,.68,z],[s*1.989,.68,z],.337,.337,10,metal);
      m.tube([s*1.99,.68,z],[s*2.014,.68,z],.153,.153,8,0x263943)
    }
    for(let j=0;j<10;j++){
      const z=-2.02+j*.449;
      m.box(x,.155,z,.99,.14,.363,0x3e484d);
      m.box(x,1.208,z,.986,.128,.356,0x3b464e)
    }
    for(let a of [-1,1])for(let j=0;j<3;j++){
      m.box(x,.42+j*.29,a*2.396,.94,.17,.136,0x536066)
    }
    m.armor(x,0,[[1.2,1.06,5.04,.22],[1.51,1.02,4.96,.24],[1.59,.9,4.75,.23]],color);
    for(let k=0;k<3;k++){
      m.box(s*1.986,1.285,-1.53+k*1.54,.07,.46,1.43,tint(color,.88));
      m.box(s*2.025,1.21,-1.54+k*1.54,.025,.08,1.15,tint(color,.57))
    }
    for(let z of [-2.07,2.07])m.box(x,1.61,z,.88,.06,.28,accent);
    m.box(x,1.71,1.19,.68,.19,1.01,0x364851);
    for(let j=0;j<4;j++)m.box(x,1.824,.87+j*.21,.56,.036,.09,0x1e2b31)
  }
  m.armor(0,0,[[.49,2.73,4.17,.35],[1.26,3.54,4.96,.36],[1.74,3.34,4.41,.5],[1.85,2.8,3.93,.5]],color);
  m.box(0,.74,2.185,2.16,.51,.22,0x25343a);
  for(let s of [-1,1]){
    m.box(s*.97,1.35,2.416,.41,.29,.17,0x23353e);
    m.box(s*.97,1.36,2.516,.29,.15,.049,0xff5a3b);
    m.box(s*.94,1.51,-2.38,.52,.32,.23,0x253039);
    m.box(s*.94,1.53,-2.512,.372,.185,.055,0xffeab3);
    m.box(s*1.12,1.798,-1.48,.32,.09,.69,accent)
  }
  m.tube([0,1.76,0],[0,2.02,0],1.39,1.32,14,dark);
  t.armor(0,0,[[1.94,2.89,2.96,.48],[2.22,3.02,3.13,.55],[2.87,2.51,2.7,.43],[2.98,2.11,2.39,.38]],color);
  t.tube([.47,2.94,.3],[.47,3.13,.3],.62,.57,10,tint(color,.66));
  t.tube([.47,3.13,.3],[.47,3.195,.3],.47,.47,10,color);
  t.box(-.61,3.05,-.47,.64,.25,.52,metal);
  t.box(-.61,3.12,-.741,.49,.11,.045,0x90ced8);
  t.box(0,2.36,1.53,1.68,.45,.18,tint(color,.66));
  t.box(0,2.39,1.636,1.3,.16,.035,accent);
  for(let s of [-1,1]){
    t.box(s*1.392,2.33,.24,.172,.52,1.32,tint(color,.91));
    let x=s*1.49;
    for(let j of [-.25,.17]){
      t.face([[x,2.53,j+.33],[x,2.33,j],[x,2.12,j+.33],[x,2.12,j+.56],[x,2.33,j+.23],[x,2.53,j+.56]],accent,[s,0,0])
    }
    t.box(s*.91,2.48,-1.228,.24,.47,.21,tint(color,.65));
    t.box(s*.85,2.95,.65,.27,.09,.57,accent)
  }
  t.box(0,2.44,-1.43,1.21,.94,.58,0x364551);
  t.tube([0,2.46,-1.58],[0,2.46,-1.94],.53,.46,10,tint(color,.8));
  gun.tube([0,2.46,-1.72],[0,2.46,-4.84],.267,.203,10,tint(color,.77));
  gun.tube([0,2.46,-2.03],[0,2.46,-2.3],.317,.312,10,metal);
  gun.tube([0,2.46,-4.04],[0,2.46,-4.27],.225,.225,10,accent);
  gun.tube([0,2.46,-4.53],[0,2.46,-5.13],.327,.3,10,dark);
  gun.tube([0,2.46,-5.132],[0,2.46,-5.15],.209,.207,10,0x111d22);
  return {body:m.done(),turret:t.done(),barrel:gun.done()}
}
function makeHands(){
  const deck=new Mesh(),tube=new Mesh();
  const olive=0x849650,light=0x9ba968,shade=0x52633f,frame=0x34453e,steel=0x3d4a48,black=0x1b2b2b,yellow=0xf2bf3c;
  deck.armor(0,-2.04,[[-1.68,5.5,3.04,.42],[-1.35,5.9,3.23,.42],[-1.14,5.72,2.98,.47]],shade);
  for(let side of [-1,1]){
    let s=side;
    deck.armor(s*2.15,-2.57,[[-1.64,1.46,3.59,.21],[-1.36,1.53,3.66,.21],[-1.24,1.35,3.49,.18]],olive);
    deck.box(s*2.435,-1.229,-3.13,.13,.04,1.65,yellow);
    deck.box(s*2.23,-1.223,-3.13,.064,.045,1.65,0xe9bd50);
    deck.box(s*1.71,-1.186,-3.47,.37,.17,.8,0x415446);
    deck.box(s*1.72,-1.085,-3.48,.29,.08,.64,light);
    deck.armor(s*1.35,-2.23,[[-1.34,1.82,2.65,.2],[-1.01,1.73,2.58,.2],[-.95,1.53,2.43,.21]],olive);
    deck.box(s*1.32,-.938,-2.08,1.14,.037,1.11,shade);
    deck.box(s*1.32,-.911,-2.08,1.015,.04,.972,black);
    for(let i=0;i<7;i++){
      deck.box(s*1.32,-.879,-2.47+i*.132,1.066,.072,.057,0x607448)
    }
    deck.armor(s*1.23,-3.015,[[-.985,.89,.67,.095],[-.77,.83,.57,.1],[-.745,.73,.49,.09]],frame);
    deck.box(s*1.23,-.851,-2.733,.65,.169,.049,black);
    deck.box(s*1.23,-.837,-2.703,.543,.091,.025,0x426a70);
    deck.box(s*1.23,-.811,-2.685,.48,.027,.01,0x92adb0);
    deck.box(s*1.23,-.73,-3.014,.69,.035,.42,olive);
    deck.box(s*.705,-.941,-2.75,.09,.042,1.14,light);
    deck.box(s*.647,-.945,-2.71,.021,.026,1.26,frame);
    deck.armor(s*.58,-1.75,[[-1.36,.8,1.63,.13],[-.884,.77,1.56,.13],[-.805,.65,1.39,.15]],0x75874d);
    deck.box(s*.75,-.788,-2.039,.087,.037,.53,0xe7bb49);
    for(let i=0;i<4;i++){
      let z=-3.23+i*.52;
      deck.tube([s*1.905,-.995,z],[s*1.905,-.88,z],.069,.063,6,0x59654c);
      deck.tube([s*1.905,-.88,z],[s*1.905,-.858,z],.048,.048,6,0x9da688)
    }
    for(let z of [-2.38,-1.91]){
      deck.tube([s*.641,-.814,z],[s*.641,-.755,z],.066,.061,6,steel)
    }
    deck.box(s*1.922,-1.15,-3.49,.19,.17,.49,shade);
    deck.box(s*1.922,-1.043,-3.49,.13,.05,.43,light)
  }
  deck.armor(0,-1.28,[[-1.34,1.19,1.96,.22],[-.82,1.28,1.9,.21],[-.66,1.04,1.64,.18]],shade);
  deck.armor(0,-1.24,[[-.805,.96,1.64,.17],[-.615,.89,1.54,.15],[-.57,.73,1.46,.13]],olive);
  deck.box(0,-.556,-1.6,.58,.03,.42,light);
  for(let s of [-1,1])deck.tube([s*.249,-.563,-1.76],[s*.249,-.498,-1.76],.049,.044,6,0x4c5b48);
  function barrel(a,b,r1,r2,col,n=14){
    tube.tube([0,-.944,-a],[0,-.944,-b],r1,r2,n,col)
  }
  barrel(1.25,2.11,.454,.428,0x485844);
  barrel(1.59,1.79,.47,.47,0x3c4940);
  barrel(1.81,2.13,.443,.414,0x758850);
  barrel(2.03,2.27,.4,.362,0x34413e);
  barrel(2.22,2.49,.367,.327,0x5e713f);
  barrel(2.39,4.82,.276,.245,0x819052);
  barrel(2.46,2.59,.319,.316,0x3d4e3d);
  barrel(2.597,2.685,.299,.297,0x94a065);
  barrel(3.97,4.035,.268,.267,0x354337);
  barrel(4.045,4.26,.268,.265,yellow);
  barrel(4.28,4.37,.265,.264,0x485443);
  barrel(4.435,4.56,.29,.323,0x536048);
  barrel(4.56,5.05,.325,.315,0x34433d);
  barrel(4.69,4.8,.33,.33,0x69754f);
  barrel(5.04,5.17,.315,.298,0x4f5949);
  scene.deck=deck.done();scene.fpGun=tube.done()
}
function makeModels(){
  scene.tanks=[makeTank(0x2580f3,0xf5f5e9),makeTank(0xee4132,0xffddd0),makeTank(0x829747,0xffd03b)];
  makeHands();
  let m=new Mesh();
  let p=[[1,0,0],[0,0,1],[-1,0,0],[0,0,-1]];
  for(let i=0;i<4;i++){
    m.tri(p[i],p[(i+1)%4],[0,1,0],0xffffff,UP);
    m.tri(p[i],p[(i+1)%4],[0,-1,0],0xffffff,DOWN)
  }
  scene.particle=m.done();
  // Два заранее выделенных динамических буфера: дым и искры рисуются по одному draw call на тип.
  const particleCapacity=scene.particle.data.length*PARTICLE_LIMIT;
  scene.particleSmoke={data:new Float32Array(particleCapacity),count:0,buffer:null,_version:0,dynamic:true};
  scene.particleSparks={data:new Float32Array(particleCapacity),count:0,buffer:null,_version:0,dynamic:true};
  /* Локальная ось снаряда направлена по -Z, как у ствола танка.
     При повороте model(angle) она совпадает с dx=sin(angle), dz=-cos(angle). */
  m.tube([0,0,0],[0,0,-1.15],.146,.028,7,0xffc028);
  m.tube([0,0,.16],[0,0,-.21],.157,.146,7,0xfff3a2);
  scene.shot=m.done()
}
/* Мини-карта строится по той же геометрии, что и поле боя. */
const mapBase=document.createElement("canvas");
mapBase.width=mapBase.height=768;
function makeMapBase(){
  const g=mapBase.getContext("2d"),s=768/(HALF*2);
  let rs=424242;
  const rr=()=>{rs=(Math.imul(rs,1664525)+1013904223)>>>0;return rs/4294967296};
  const rrange=(a,b)=>a+(b-a)*rr();
  const rpick=a=>a[rr()*a.length|0];
  g.setTransform(s,0,0,s,384,384);
  g.fillStyle=T.mapBg;g.fillRect(-HALF,-HALF,HALF*2,HALF*2);
  const mapDensity=(HALF/60)**2;
  for(let i=0;i<Math.round(560*mapDensity);i++){
    const x=rrange(-HALF,HALF),z=rrange(-HALF,HALF),r=rrange(1,9);
    g.fillStyle=rpick(T.mapSpots);
    g.beginPath();
    for(let j=0;j<6;j++){const a=TAU*j/6;g.lineTo(x+Math.cos(a)*r*rrange(.6,1.3),z+Math.sin(a)*r*rrange(.6,1.3))}
    g.closePath();g.fill()
  }
  g.lineJoin="round";g.lineCap="round";
  for(let pass=0;pass<2;pass++)for(let road of roads){
    g.strokeStyle=pass?"#c7b37d":"#a09b61";g.lineWidth=road.w*(HALF/60)+(pass?0:1.15);
    g.beginPath();road.samples.forEach(p=>g.lineTo(p[0],p[1]));g.stroke()
  }
  for(let obj of mapObjects){
    const {x,z,r,w,d,type}=obj;
    if(obj.brk&&!obj.brk.alive)continue;
    if(type==="water"){
      g.fillStyle="#174e5b";g.beginPath();g.arc(x,z,r*.92,0,TAU);g.fill();
      g.fillStyle="#2e91a0";g.beginPath();g.arc(x-r*.08,z-r*.07,r*.62,0,TAU);g.fill();
      g.strokeStyle="#c1b18a";g.lineWidth=.85;g.beginPath();g.arc(x,z,r*.98,0,TAU);g.stroke();
    }else if(type==="tree"){
      g.fillStyle=T.mapTreeSh;g.beginPath();g.arc(x+.34,z+.55,r*1.17,0,TAU);g.fill();
      g.fillStyle=rpick(T.mapTree);
      g.beginPath();g.arc(x,z,r,0,TAU);g.fill();
      g.fillStyle=T.mapTreeHi;g.beginPath();g.arc(x-r*.18,z-r*.17,r*.53,0,TAU);g.fill()
    }else if(type==="rock"){
      g.fillStyle="#44594d";g.beginPath();
      for(let i=0;i<6;i++)g.lineTo(x+.22+r*Math.cos(i*TAU/6),z+.35+r*.9*Math.sin(i*TAU/6));
      g.fill();g.fillStyle="#9a9e83";g.beginPath();
      for(let i=0;i<6;i++)g.lineTo(x+r*.91*Math.cos(i*TAU/6),z+r*.82*Math.sin(i*TAU/6));
      g.fill()
    }else{
      if(type&&type.startsWith("editor-")){
        if(!Number.isFinite(w)||!Number.isFinite(d))continue;
        g.fillStyle="#253943";g.fillRect(x-w/2-.28,z-d/2-.28,w+.56,d+.56);
        g.fillStyle="#8fa5a6";g.fillRect(x-w/2,z-d/2,w,d);
        g.strokeStyle="#e0e9d8";g.lineWidth=.22;g.strokeRect(x-w/2,z-d/2,w,d);
        continue
      }
      if(type==="custom-model")continue;
      g.fillStyle="#33483e";g.fillRect(x-w/2+.28,z-d/2+.45,w+.28,d+.38);
      g.fillStyle=type==="house"?"#667a77":type==="tower"?"#8d6e4b":"#b68048";g.fillRect(x-w/2,z-d/2,w,d);
      g.strokeStyle="#d4d7bb";g.lineWidth=.27;g.strokeRect(x-w/2,z-d/2,w,d);
      if(type==="house"){g.fillStyle="#93a097";g.fillRect(x-w/2,z-d/2,w*.48,d)}
      if(type==="tower"){g.strokeStyle="#d8c08d";g.beginPath();g.moveTo(x-w/2,z-d/2);g.lineTo(x+w/2,z+d/2);g.moveTo(x+w/2,z-d/2);g.lineTo(x-w/2,z+d/2);g.stroke()}
    }
  }
  // Водоёмы берутся из уровня напрямую: повторяем тот же профиль берега,
  // который используют 3D-геометрия и проверки проходимости.
  for(const body of waterBodies){
    const shoreline=[];
    for(let i=0;i<40;i++){
      const angle=i*TAU/40,radius=waterRadiusAt(angle,body);
      shoreline.push([body.x+Math.cos(angle)*radius,body.z+Math.sin(angle)*radius])
    }
    g.fillStyle="#174e5b";g.beginPath();
    shoreline.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1]));
    g.closePath();g.fill();
    g.fillStyle="#2e91a0";g.beginPath();
    for(let i=0;i<shoreline.length;i++){
      const p=shoreline[i],x=body.x+(p[0]-body.x)*.62-body.r*.073,
        z=body.z+(p[1]-body.z)*.62-body.r*.064;
      i?g.lineTo(x,z):g.moveTo(x,z)
    }
    g.closePath();g.fill();
    g.strokeStyle="#c1b18a";g.lineWidth=.85;g.beginPath();
    shoreline.forEach((p,i)=>i?g.lineTo(body.x+(p[0]-body.x)*1.065,body.z+(p[1]-body.z)*1.065):g.moveTo(body.x+(p[0]-body.x)*1.065,body.z+(p[1]-body.z)*1.065));
    g.closePath();g.stroke()
  }
  // Мосты отображаются на мини-карте поверх водоёма.
  for(const bridge of bridges){
    const c=Math.cos(bridge.rotation),sn=Math.sin(bridge.rotation),half=(bridge.length||0)*.5;
    g.strokeStyle=bridge.style==="stone"?"#aeb4a8":bridge.style==="military"?"#81939a":"#bd9360";
    g.lineWidth=Math.max(1.35,(bridge.width||4.8)*.72);g.lineCap="round";
    g.beginPath();g.moveTo(bridge.x-c*half,bridge.z-sn*half);g.lineTo(bridge.x+c*half,bridge.z+sn*half);g.stroke()
  }
  g.setTransform(1,0,0,1,0,0);
  g.fillStyle="#0b28232e";g.fillRect(0,0,768,768);
  g.strokeStyle="#e8f9e95c";g.lineWidth=1.6;
  for(let i=1;i<6;i++){
    g.beginPath();g.moveTo(i*128,0);g.lineTo(i*128,768);g.moveTo(0,i*128);g.lineTo(768,i*128);g.stroke()
  }
  let grad=g.createRadialGradient(384,384,265,384,384,520);
  grad.addColorStop(0,"#10271f00");grad.addColorStop(1,"#0e211b65");
  g.fillStyle=grad;g.fillRect(0,0,768,768);
  g.strokeStyle="#142d28a8";g.lineWidth=9;g.strokeRect(0,0,768,768)
}
function rounded(g,x,y,w,h,r){
  g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath()
}
function drawMap(g,big=false,player=primaryPlayerContext){
  let side=g.canvas.width,tank=player?.tank||me;
  g.save();g.setTransform(side/512,0,0,side/512,0,0);
  g.drawImage(mapBase,0,0,512,512);
  const at=t=>[(t.x+HALF)/(HALF*2)*512,(t.z+HALF)/(HALF*2)*512];
  const [px,pz]=at(tank);
  if(tank.alive){
    g.save();g.translate(px,pz);g.rotate(tank.gun);
    const vision=194*60/HALF;
    let cone=g.createRadialGradient(0,0,3,0,0,vision);
    cone.addColorStop(0,"#fff8bc9f");cone.addColorStop(.64,"#fff9cf39");cone.addColorStop(1,"#ffffff00");
    g.fillStyle=cone;g.beginPath();g.moveTo(0,0);g.arc(0,0,vision,-PI/2-.69,-PI/2+.69);g.closePath();g.fill();
    g.strokeStyle="#fffcce99";g.lineWidth=1.8;
    g.beginPath();g.moveTo(-sin(.69)*119,-cos(.69)*119);g.lineTo(0,0);g.lineTo(sin(.69)*119,-cos(.69)*119);g.stroke();
    g.restore()
  }
  g.textAlign="center";g.textBaseline="middle";
  for(let t of tanks){
    if(t===tank||!t.alive)continue;
    let [x,z]=at(t);x=clamp(x,13,499);z=clamp(z,13,499);
    g.save();g.translate(x,z);g.lineJoin="round";g.shadowColor="#0a172acc";g.shadowBlur=5;g.shadowOffsetY=2;
    g.fillStyle=t.team?"#ff4144":"#1989ff";g.strokeStyle="white";g.lineWidth=3.5;
    if(t.team){
      g.beginPath();g.moveTo(0,-14);g.lineTo(14,0);g.lineTo(0,14);g.lineTo(-14,0);g.closePath();g.fill();g.stroke();
      g.shadowBlur=0;g.shadowOffsetY=0;
      g.fillStyle="#ffb2a8";g.beginPath();g.arc(0,0,3.3,0,TAU);g.fill()
    }else{
      g.rotate(t.gun);
      g.beginPath();g.arc(0,0,11.8,0,TAU);g.fill();g.stroke();
      g.shadowBlur=0;g.shadowOffsetY=0;g.fillStyle="white";g.beginPath();g.moveTo(0,-7.3);g.lineTo(5.8,5.5);g.lineTo(0,2.6);g.lineTo(-5.8,5.5);g.closePath();g.fill()
    }
    g.restore();
    if(big){
      g.font="bold 12px Arial";g.lineWidth=3.4;g.strokeStyle="#102231";g.fillStyle="#fff";
      const yy=z<32?z+21:z-21;
      g.strokeText(t.name,x,yy);g.fillText(t.name,x,yy)
    }
  }
  g.save();g.translate(clamp(px,14,498),clamp(pz,14,498));g.rotate(tank.gun);g.lineJoin="round";
  g.fillStyle="#0a213c55";g.beginPath();g.arc(0,0,22,0,TAU);g.fill();
  g.strokeStyle="#ffdf7799";g.lineWidth=2.2;g.stroke();
  g.beginPath();g.moveTo(0,-20);g.lineTo(15,15);g.lineTo(0,8);g.lineTo(-15,15);g.closePath();
  g.strokeStyle="#172732";g.lineWidth=8;g.stroke();
  g.fillStyle=tank.alive?"#ffcf28":"#788c99";g.fill();g.strokeStyle="#fff";g.lineWidth=3.4;g.stroke();
  g.restore();
  g.fillStyle="#10202dc4";rounded(g,235,4,42,36,8);g.fill();
  g.fillStyle="#fff";g.font="bold 24px Arial";g.textAlign="center";g.fillText("С",256,23);
  g.restore()
}
/* Столкновения и навигация игровых машин. */
function terrainEdgeMetrics(a,b){
  const dx=b.x-a.x,dz=b.z-a.z,d=hypot(dx,dz),steps=Math.max(1,Math.ceil(d/1.35));
  let maxSlope=0,slopeSum=0,gradeSum=0,previous=terrainHeightAt(a.x,a.z);
  for(let i=1;i<=steps;i++){
    const t=i/steps,x=a.x+dx*t,z=a.z+dz*t,y=terrainHeightAt(x,z);
    const slope=terrainSlopeAt(x,z),grade=abs(y-previous)/(d/steps||1);
    maxSlope=Math.max(maxSlope,slope,grade);slopeSum+=slope;gradeSum+=grade;previous=y
  }
  return {maxSlope,averageSlope:slopeSum/steps,averageGrade:gradeSum/steps,distance:d}
}
function terrainEdgeCost(a,b){
  const metrics=terrainEdgeMetrics(a,b);
  if(metrics.maxSlope>.285)return Infinity;
  return metrics.distance*(1+metrics.averageSlope*2.6+metrics.maxSlope*2.1+metrics.averageGrade*1.35)
}
function blocked(x,z,pad,obstacles=solids){
  if(abs(x)>HALF-pad||abs(z)>HALF-pad)return true;
  if(terrainSlopeAt(x,z)>.24)return true;
  if(isWaterAt(x,z))return true;
  for(let o of obstacles){
    if(o.box){
      let dx=Math.max(abs(x-o.x)-o.w,0),dz=Math.max(abs(z-o.z)-o.d,0);
      if(dx*dx+dz*dz<pad*pad)return true
    }else if((x-o.x)**2+(z-o.z)**2<(o.r+pad)**2)return true
  }
  return false
}
function pushOut(t){
  const pad=1.79;
  for(let n=0;n<2;n++){
    t.x=clamp(t.x,-HALF+2,HALF-2);t.z=clamp(t.z,-HALF+2,HALF-2);
    for(let o of solids){
      let x=t.x-o.x,z=t.z-o.z,r=pad;
      if(o.box){
        if(abs(x)>o.w+pad||abs(z)>o.d+pad)continue;
        if(o.brk?.kind==="fence"){damageBrk(o.brk,t,2);continue}
        if(o.brk&&abs(t.speed)>(o.brk.kind==="tree"?4.2:3.1)){damageBrk(o.brk,t,1.15);continue}
        const dx=x-clamp(x,-o.w,o.w),dz=z-clamp(z,-o.d,o.d);
        if(dx===0&&dz===0){
          if(o.w-abs(x)<o.d-abs(z))t.x=o.x+(x>=0?1:-1)*(o.w+pad);
          else t.z=o.z+(z>=0?1:-1)*(o.d+pad);
          continue
        }
        x=dx;z=dz
      }else r+=o.r;
      let d2=x*x+z*z;
      if(o.brk?.kind==="fence"&&d2<r*r){damageBrk(o.brk,t,2);continue}
      if(o.brk&&d2<r*r&&abs(t.speed)>(o.brk.kind==="tree"?4.2:3.1)){damageBrk(o.brk,t,1.15);continue}
      if(d2<r*r){
        let d=sqrt(d2)||.0001;
        t.x+=x/d*(r-d);t.z+=z/d*(r-d)
      }
    }
  }
}

function brkRay(x,z,dx,dz,limit,y,dy=0){
  let best=limit,hit=null;
  for(let o of brk){
    /* Заборы — только наземные препятствия: снаряды проходят сквозь них. */
    if(!o.alive||o.kind==="fence")continue;
    let q=Infinity;
    const so=o.solid;
    if(so&&so.box){
      const sx=so.x-x,sz=so.z-z,wx=so.w,wz=so.d;
      let x1,x2,z1,z2;
      if(abs(dx)<1e-8){if(abs(sx)>wx)continue;x1=-Infinity;x2=Infinity}
      else{x1=(sx-wx)/dx;x2=(sx+wx)/dx}
      if(abs(dz)<1e-8){if(abs(sz)>wz)continue;z1=-Infinity;z2=Infinity}
      else{z1=(sz-wz)/dz;z2=(sz+wz)/dz}
      const near=Math.max(Math.min(x1,x2),Math.min(z1,z2)),far=Math.min(Math.max(x1,x2),Math.max(z1,z2));
      if(near<=far&&far>=0)q=Math.max(0,near);
    }else{
      const vx=o.x-x,vz=o.z-z,r=o.rShot;
      const along=vx*dx+vz*dz;
      if(along>=-r&&along<=best+r){
        const side=vx*dz-vz*dx;
        if(abs(side)<=r)q=Math.max(0,along-sqrt(Math.max(0,r*r-side*side)));
      }
    }
    if(q>best+.001||q>limit+.001)continue;
    const hitY=y+dy*q;
    const topPad=o.kind==="barrel"?1.02:o.kind==="fence"?.82:.75;
    if(hitY>o.h+topPad||hitY<(o.yMin||0)-.42)continue;
    if(q<best+.001){best=Math.min(best,q);hit=o}
  }
  return hit?{q:Math.max(0,best),o:hit}:null
}
// Единый жёсткий бюджет: каждая частица добавляет отдельный draw call в сцену.
const PARTICLE_LIMIT=72;
function addParticle(p,priority=0){
  p.priority=priority;
  if(particles.length>=PARTICLE_LIMIT){
    let replace=-1;
    for(let i=0;i<particles.length;i++)if(particles[i].dust){replace=i;break}
    if(replace<0&&priority>0){
      for(let i=0;i<particles.length;i++){
        const q=particles[i];
        if(q.smoke&&(q.priority||0)<priority){replace=i;break}
      }
      if(replace<0){
        for(let i=0;i<particles.length;i++){
          if((particles[i].priority||0)<priority){replace=i;break}
        }
      }
    }
    if(replace<0)return false;
    particles[replace]=p;
    return true
  }
  particles.push(p);return true
}
function shards(o,imp=1){
  const wood=o.kind==="tree";
  const cols=wood?[0x8a5f34,0x7a522e,0x946a3d,T.leaves[0],T.leaves[1],T.leaves[2]]:
    o.kind==="fence"?[0x996638,0x956039,0x82542e,0xd1a16a]:o.kind==="sandbag"?[0xb6a477,0xd0bf91,0x766b50]:[0xb77938,0xa87339,0xd79f58,0x81512d];
  const n=Math.round(5*imp*(wood?1.25:1));
  for(let i=0;i<n;i++){
    const a=rand()*TAU,v=range(1.6,4.6)*imp;
    addParticle({x:o.x+cos(a)*.3,y:(o.yMin||0)+range(.4,1.4),z:o.z+sin(a)*.3,
      vx:cos(a)*v,vy:range(1.4,3.4),vz:sin(a)*v,age:0,life:range(.4,.8),size:range(.12,.3),
      c:pick(cols),smoke:false,rot:rand()*TAU})
  }
  for(let i=0;i<Math.round(2*imp);i++){
    if(wood&&i%4!==0)continue;
    addParticle({x:o.x+range(-.4,.4),y:(o.yMin||0)+1+range(0,1),z:o.z+range(-.4,.4),vx:range(-.5,.5),vy:range(.8,1.8),vz:range(-.5,.5),age:0,life:range(.7,1.2),size:range(.5,.9),c:0x9a8a70,smoke:true,rot:rand()*TAU})
  }
}
function destroyBrk(o){
  if(!o.alive)return;
  o.alive=false;breakableBatchDirty=true;
  const i=solids.indexOf(o.solid);
  if(i>=0)solids.splice(i,1);
  shards(o,1);
  soundFx("explode",.62);
  for(let q of brk)if(q.stack===o)destroyBrk(q);
}
function damageBrk(o,by,imp=1){
  if(!o.alive)return;
  o.hp-=imp;
  if(o.hp>0){shards(o,.45);soundFx("impact",.5);return}
  destroyBrk(o);
  if(by===me&&hypot(o.x-me.x,o.z-me.z)<38)shake=.16;
  /* Навигационная сетка может консервативно сохранять уже открывшийся проход;
     не пересчитываем тысячи связей синхронно в кадре разрушения. */
  makeMapBase();
}
function rayObstacles(x,z,dx,dz,limit,pad=0,height=1.7,obstacles=solids){
  let nearest=limit;
  for(let o of obstacles){
    /* Разрушаемые объекты проверяются brkRay: не даём общей проверке
       поглотить снаряд раньше, чем будет определён конкретный объект. */
    if(o.brk||o.h<height)continue;
    if(o.box){
      let sx=o.x-x,sz=o.z-z,wx=o.w+pad,wz=o.d+pad;
      let invx=1/(abs(dx)<1e-7?1e-7:dx),invz=1/(abs(dz)<1e-7?1e-7:dz);
      let x1=(sx-wx)*invx,x2=(sx+wx)*invx,z1=(sz-wz)*invz,z2=(sz+wz)*invz;
      const a=Math.max(Math.min(x1,x2),Math.min(z1,z2)),b=Math.min(Math.max(x1,x2),Math.max(z1,z2));
      if(a<=b&&b>=0&&a<nearest)nearest=Math.max(0,a)
    }else{
      let vx=o.x-x,vz=o.z-z,q=vx*dx+vz*dz,r=o.r+pad;
      if(q<-r||q>nearest+r)continue;
      let l=vx*dz-vz*dx;
      if(abs(l)>r)continue;
      let hit=q-sqrt(Math.max(0,r*r-l*l));
      if(hit<nearest)nearest=Math.max(0,hit)
    }
  }
  return nearest
}
function clearLine(a,b,pad=0,h=1.65,obstacles=solids){
  const dx=b.x-a.x,dz=b.z-a.z,d=hypot(dx,dz);
  if(d<.01)return true;
  return !terrainBlocksLine(a,b,h)&&rayObstacles(a.x,a.z,dx/d,dz/d,d,pad,h,obstacles)>d-.03
}
let GRID=40,CELL=120/GRID;
let nodes=[],navComponents=new Int32Array(0),navComponentSizes=[];
function buildNav(){
  /* Полная пересборка исключает дубли старой сетки после смены карты. */
  nodes=[];navComponents=new Int32Array(0);navComponentSizes=[];
  GRID=Math.max(40,Math.ceil(HALF*2/3));CELL=HALF*2/GRID;
  for(let j=0;j<GRID;j++)for(let i=0;i<GRID;i++){
    let x=-HALF+CELL*(i+.5),z=-HALF+CELL*(j+.5);
    nodes.push({x,z,slope:typeof terrainSlopeAt==="function"?terrainSlopeAt(x,z):0,free:!blocked(x,z,2.02),links:[],linkCosts:[],idx:j*GRID+i})
  }
  for(let n of nodes){
    if(!n.free)continue;
    let i=n.idx%GRID,j=Math.floor(n.idx/GRID);
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
      if((a===0&&b===0)||i+a<0||i+a>=GRID||j+b<0||j+b>=GRID)continue;
      const q=nodes[(j+b)*GRID+i+a];
      /* Ребро проверяет профиль склона между узлами, а не только их центры. */
      if(q.free&&clearLine(n,q,1.84,0)&&(typeof waterEdgeClear!=="function"||waterEdgeClear(n,q))){
        const cost=typeof terrainEdgeCost==="function"?terrainEdgeCost(n,q):Math.hypot(q.x-n.x,q.z-n.z);
        if(Number.isFinite(cost)){n.links.push(q.idx);n.linkCosts.push(cost)}
      }
    }
  }
  /* Явная маркировка компонент позволяет диагностировать разрывы карты и
     не пытаться строить обычный маршрут между физически изолированными зонами. */
  navComponents=new Int32Array(nodes.length);navComponents.fill(-1);
  for(const node of nodes){
    if(!node.free||navComponents[node.idx]!==-1)continue;
    const component=navComponentSizes.length,queue=new Int32Array(nodes.length);
    let head=0,tail=0;queue[tail++]=node.idx;navComponents[node.idx]=component;
    while(head<tail){
      const id=queue[head++];
      for(const next of nodes[id].links)if(navComponents[next]===-1){
        navComponents[next]=component;queue[tail++]=next
      }
    }
    navComponentSizes.push(tail)
  }
}
function nearestNode(x,z){
  let id=-1,dist=Infinity;
  for(let n of nodes)if(n.free){
    let d=(n.x-x)**2+(n.z-z)**2;
    if(d<dist){dist=d;id=n.idx}
  }
  return id
}
function route(start,goal){
  let src=nearestNode(start.x,start.z),end=nearestNode(goal.x,goal.z);
  if(src<0||end<0)return null;
  if(src===end)return nodes[end];
  /* Совместимость с изолированными тестовыми/внешними графами без terrain costs. */
  if(typeof navComponents==="undefined"||navComponents.length!==nodes.length||
     !nodes[src].linkCosts||nodes[src].linkCosts.length!==nodes[src].links.length){
    const back=new Int32Array(nodes.length);back.fill(-1);
    const queue=new Int32Array(nodes.length);let head=0,tail=1;queue[0]=end;back[end]=end;
    while(head<tail){
      const id=queue[head++];if(id===src)break;
      for(const next of nodes[id].links)if(back[next]===-1){back[next]=id;queue[tail++]=next}
    }
    if(back[src]===-1){
      const seen=new Uint8Array(nodes.length),walk=new Int32Array(nodes.length);
      let h=0,t=1;walk[0]=src;seen[src]=1;
      const initial=hypot(goal.x-start.x,goal.z-start.z);
      let best=null,bestScore=Infinity;
      while(h<t){
        const id=walk[h++],n=nodes[id],fromStart=hypot(n.x-start.x,n.z-start.z),
          toGoal=hypot(goal.x-n.x,goal.z-n.z);
        if(fromStart>2.2&&toGoal<initial-.35&&clearLine(start,n,1.82,0)){
          const score=toGoal+Math.max(0,fromStart-12)*.08;
          if(score<bestScore){best=n;bestScore=score}
        }
        for(const next of n.links)if(!seen[next]){seen[next]=1;walk[t++]=next}
      }
      return best
    }
    let id=back[src];
    for(let i=0;i<5&&id!==end;i++){
      const next=back[id];if(next<0||!clearLine(start,nodes[next],1.82,0))break;id=next
    }
    return nodes[id]
  }
  if(navComponents[src]!==navComponents[end]){
    const seen=new Uint8Array(nodes.length),queue=new Int32Array(nodes.length);
    let head=0,tail=1;queue[0]=src;seen[src]=1;
    const initial=hypot(goal.x-start.x,goal.z-start.z);
    let best=null,bestScore=Infinity;
    while(head<tail){
      const id=queue[head++],n=nodes[id],fromStart=hypot(n.x-start.x,n.z-start.z),
        toGoal=hypot(goal.x-n.x,goal.z-n.z);
      if(fromStart>2.2&&toGoal<initial-.35&&clearLine(start,n,1.82,0)){
        const score=toGoal+Math.max(0,fromStart-12)*.08+n.slope*5;
        if(score<bestScore){best=n;bestScore=score}
      }
      for(const next of n.links)if(!seen[next]){seen[next]=1;queue[tail++]=next}
    }
    return best
  }
  /* A* с terrain-aware стоимостью: более плавный обход предпочтительнее
     короткого, но крутого ребра. */
  const count=nodes.length,gScore=new Float64Array(count);gScore.fill(Infinity);
  const cameFrom=new Int32Array(count);cameFrom.fill(-1);
  const openIds=[],openScores=[];
  function push(id,score){
    let i=openIds.length;openIds.push(id);openScores.push(score);
    while(i>0){const p=(i-1)>>1;if(openScores[p]<=score)break;
      openIds[i]=openIds[p];openScores[i]=openScores[p];i=p}
    openIds[i]=id;openScores[i]=score
  }
  function pop(){
    const id=openIds[0],lastId=openIds.pop(),lastScore=openScores.pop();
    if(openIds.length){
      let i=0;
      while(true){
        let l=i*2+1,r=l+1;if(l>=openIds.length)break;
        let c=r<openIds.length&&openScores[r]<openScores[l]?r:l;
        if(openScores[c]>=lastScore)break;
        openIds[i]=openIds[c];openScores[i]=openScores[c];i=c
      }
      openIds[i]=lastId;openScores[i]=lastScore
    }
    return id
  }
  const heuristic=id=>hypot(nodes[id].x-nodes[end].x,nodes[id].z-nodes[end].z);
  gScore[src]=0;push(src,heuristic(src));
  const closed=new Uint8Array(count);
  while(openIds.length){
    const id=pop();if(closed[id])continue;
    if(id===end)break;closed[id]=1;
    const n=nodes[id];
    for(let i=0;i<n.links.length;i++){
      const next=n.links[i];if(closed[next])continue;
      const tentative=gScore[id]+n.linkCosts[i];
      if(tentative>=gScore[next])continue;
      gScore[next]=tentative;cameFrom[next]=id;
      push(next,tentative+heuristic(next))
    }
  }
  if(cameFrom[end]===-1)return null;
  let id=end,steps=0;
  while(cameFrom[id]!==src&&cameFrom[id]!==-1&&steps++<count)id=cameFrom[id];
  return clearLine(start,nodes[id],1.82,0)?nodes[id]:nodes[cameFrom[id]]||nodes[id]
}

/* Звук создаётся без внешних файлов. */
let audio=null,sound=true,noiseBuffer=null,motor=null,motorGain=null;
function initAudio(){
  if(!sound)return;
  try{
    if(!audio){
      const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
      audio=new AC();
      noiseBuffer=audio.createBuffer(1,audio.sampleRate*1.2,audio.sampleRate);
      const samples=noiseBuffer.getChannelData(0);
      for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      motor=audio.createOscillator();motor.type="triangle";motor.frequency.value=43;
      motorGain=audio.createGain();motorGain.gain.value=0;motor.connect(motorGain);motorGain.connect(audio.destination);motor.start()
    }
    if(audio.state==="suspended")audio.resume().catch(()=>{})
  }catch(e){}
}
function tone(f0,f1,d,v,type="sine",delay=0){
  if(!sound||!audio)return;
  const now=audio.currentTime+delay,o=audio.createOscillator(),g=audio.createGain();
  o.type=type;o.frequency.setValueAtTime(f0,now);o.frequency.exponentialRampToValueAtTime(Math.max(1,f1),now+d);
  g.gain.setValueAtTime(.001,now);g.gain.linearRampToValueAtTime(v,now+.008);g.gain.exponentialRampToValueAtTime(.0001,now+d);
  o.connect(g);g.connect(audio.destination);o.start(now);o.stop(now+d+.02)
}
function noise(d,v,hz){
  if(!audio||!sound||!noiseBuffer)return;
  let s=audio.createBufferSource(),f=audio.createBiquadFilter(),g=audio.createGain(),now=audio.currentTime;
  s.buffer=noiseBuffer;f.type="lowpass";f.frequency.setValueAtTime(hz,now);f.frequency.exponentialRampToValueAtTime(85,now+d);
  g.gain.setValueAtTime(v,now);g.gain.exponentialRampToValueAtTime(.0001,now+d);
  s.connect(f);f.connect(g);g.connect(audio.destination);s.start(now);s.stop(now+d)
}
function soundFx(kind,v=1){
  if(!audio||!sound)return;
  switch(kind){
    case "click":tone(510,680,.078,.046*v,"triangle");break;
    case "start":tone(332,430,.13,.08*v,"triangle");tone(498,650,.19,.075*v,"triangle",.09);break;
    case "shoot":noise(.42,.36*v,1450);tone(147,36,.38,.31*v,"triangle");tone(78,25,.52,.15*v);break;
    case "impact":noise(.21,.22*v,2100);tone(175,46,.18,.1*v,"triangle");break;
    case "hit":tone(690,920,.09,.06*v,"square");tone(940,1080,.1,.04*v,"triangle",.065);break;
    case "explode":noise(.94,.6*v,935);tone(105,23,.87,.32*v,"triangle");break;
    case "kill":tone(490,520,.16,.09*v,"triangle");tone(690,810,.22,.08*v,"triangle",.11);break;
    case "win":[392,494,588,784].forEach((f,i)=>tone(f,f,.34,.105*v,"triangle",i*.13));break;
    case "lose":[330,294,220].forEach((f,i)=>tone(f,f*.91,.36,.08*v,"triangle",i*.17));break
  }
}
function updateMotor(){
  if(!audio||!motorGain)return;
  const drive=state==="run"&&me.alive&&sound;
  const v=drive?abs(me.speed)/9:0,now=audio.currentTime;
  motorGain.gain.setTargetAtTime(drive?.009+v*.027:0,now,.09);
  motor.frequency.setTargetAtTime(43+v*37,now,.12)
}
/* Состояние матча. */
let state="menu",started=false,mode=2,remaining=ROUND,scores=[0,0],me,tanks=[],shots=[],particles=[],selectedTankClass="medium";
let lastNativeKeyTrace=null;
/* Read-only state bridge for native WebView smoke tests and support diagnostics. */
Object.defineProperty(window,"__TANK_ARENA_DEBUG_STATE",{configurable:false,enumerable:false,get(){return {state,started,overlayHidden:!!$("overlay").hidden,mode,lastNativeKeyTrace}}});
let worldTime=0,realTime=0,look=0,shake=0,hurt=0,hurtAngle=0,hitMarker=0,killMarker=0,flash=0,shadowDirty=true;
let mobile=matchMedia("(pointer:coarse)").matches;
let playerContexts=[],primaryPlayerContext=null;
let keys=Object.create(null),fireInput={mouseDown:false,held:false,queued:0,gamepad:false},locked=false,joystick={x:0,y:0};
let padIdx=-1,pad2Idx=-1,pad1Connected=false,padName="",padPrev=null,padMove={x:0,y:0},padLook={x:0,y:0};
let padFocus=null,padNavAt=0,padNavDir=0;
let pointer={x:W/2,y:H*.32,valid:false},drags=new Map(),stickID=null,fireID=null;
/* Каждый локальный игрок получает изолированное состояние ввода, камеры и HUD.
   На этом шаге к нему привязан существующий одиночный ввод; второй контекст
   можно создать без разделения/перезаписи первого. */
function createPlayerContext(tank,slot=1){
  return {slot,tank,input:{keys:Object.create(null),move:{x:0,y:0},gamepadMove:{x:0,y:0},gamepadLook:{x:0,y:0},pointer:{x:W/2,y:H*.32,valid:false},fire:{mouseDown:false,held:false,queued:0,gamepad:false}},camera:{look:0,yawOffset:0,pitchOffset:0,independent:false,opticActive:false},floaters:[],hud:{visible:true,flash:0,shake:0,hitMarker:0,killMarker:0,hurt:0,hurtAngle:0,notice:"",noticeUntil:0,cache:{}}};
}
function registerPlayerContext(tank,slot=playerContexts.length+1){
  const player=createPlayerContext(tank,slot);attachPlayerHUD(player);playerContexts.push(player);return player;
}
function bindPrimaryPlayerContext(player){
  if(!player)return;
  primaryPlayerContext=player;
  keys=player.input.keys;fireInput=player.input.fire;joystick=player.input.move;padMove=player.input.gamepadMove;padLook=player.input.gamepadLook;pointer=player.input.pointer;
}
const LOCAL_KEY_MAPS={
  single:{KeyW:"KeyW",KeyA:"KeyA",KeyS:"KeyS",KeyD:"KeyD",ArrowUp:"ArrowUp",ArrowDown:"ArrowDown",ArrowLeft:"ArrowLeft",ArrowRight:"ArrowRight",Space:"Space",KeyR:"KeyR"},
  player1:{KeyW:"KeyW",KeyA:"KeyA",KeyS:"KeyS",KeyD:"KeyD",KeyQ:"ArrowLeft",KeyE:"ArrowRight",Space:"Space",KeyR:"KeyR"},
  player2:{ArrowUp:"KeyW",ArrowLeft:"KeyA",ArrowDown:"KeyS",ArrowRight:"KeyD",Numpad1:"ArrowLeft",Numpad3:"ArrowRight",Enter:"Space"}
};
function playerKeyCode(slot,code,duel=false){
  const map=duel?(slot===2?LOCAL_KEY_MAPS.player2:LOCAL_KEY_MAPS.player1):LOCAL_KEY_MAPS.single;
  return map[code]||null;
}
function routePlayerKey(code,pressed){
  if(!primaryPlayerContext)return;
  const secondary=playerContexts.find(player=>player.slot===2);
  if(!secondary){const mapped=playerKeyCode(1,code,false);if(mapped)primaryPlayerContext.input.keys[mapped]=pressed;return}
  const firstKey=playerKeyCode(1,code,true),secondKey=playerKeyCode(2,code,true);
  if(firstKey)primaryPlayerContext.input.keys[firstKey]=pressed;
  if(secondKey)secondary.input.keys[secondKey]=pressed;
}
let aimTarget=null,noticeUntil=0,feed=[],returnState="menu",mapPause=false;
const cameraButtons=[...document.querySelectorAll(".cam")];
$("opticButton")?.addEventListener("click",()=>toggleOptic());
$("cameraLookButton")?.addEventListener("click",()=>toggleCameraLook());
const hpSegments=[];
for(let i=0;i<10;i++){
  let a=document.createElement("span"),b=document.createElement("i");
  a.className="hpSegment";a.append(b);$("healthBar").append(a);hpSegments.push(b)
}
function attachPlayerHUD(player){
  if(!player)return null;
  if(player.slot===1){
    player.hud.elements={status:$("status"),hpValue:$("hpValue"),hpMax:$("hpMax"),speed:$("speed"),healthBars:hpSegments,combatInfo:$("combatInfo"),killCount:$("killCount"),reloadText:$("reloadText"),reloadIcon:$("reloadIcon"),notice:$("notice"),respawn:$("respawn"),respawnTime:$("respawnTime")};
    return player.hud.elements;
  }
  const root=document.createElement("section");root.className="playerHudLayer playerHudSlot"+player.slot;root.dataset.playerHud=String(player.slot);root.setAttribute("aria-label","Интерфейс игрока "+player.slot);
  root.innerHTML='<div class="playerStatus glass"><div class="statusTop"><svg class="icon playerShield"><use href="#i-shield"/></svg><span data-hud="hp">100</span><span class="hpBase" data-hud="hpMax">/ 100</span><div class="velocity"><svg class="icon"><use href="#i-speed"/></svg><span data-hud="speed">0</span>км/ч</div></div><div class="playerHealthBar" data-hud="healthBar"></div></div><div class="playerCombatInfo glass"><div><svg class="icon"><use href="#i-aim"/></svg><span data-hud="kills">0</span></div><i class="sep"></i><div><svg class="icon playerReloadIcon"><use href="#i-reload"/></svg><span data-hud="reload">ГОТОВ</span></div></div><div class="playerNotice" data-hud="notice" role="status"></div><div class="playerRespawn glass" data-hud="respawn" hidden><strong>ТАНК ПОДБИТ</strong><span>Возрождение через <b data-hud="respawnTime">3</b> с</span></div><div class="playerMiniFrame glass"><div class="mapWindow"><canvas data-hud="minimap" width="512" height="512"></canvas></div><div class="mapLegend"><span><i class="lg me"></i>P2</span><span><i class="lg"></i>Союзники</span><span><i class="lg foe"></i>Враги</span></div></div>';
  if(player.slot===2)root.insertAdjacentHTML("beforeend",'<div class="playerTouchControls" data-player-controls="2"><div class="playerAimPad" role="presentation" aria-label="P2: свайп для поворота башни"><span>СВАЙП · БАШНЯ P2</span></div><div class="playerJoystick" aria-label="P2: движение"><div class="playerStickKnob"></div></div><button class="playerFireButton" aria-label="P2: огонь"><svg class="icon"><use href="#i-aim"/></svg></button></div>');
  $("ui").append(root);
  if(player.slot===2)attachSecondaryTouchControls(player,root);
  const find=key=>root.querySelector('[data-hud="'+key+'"]'),bars=[];
  const healthBar=find("healthBar");
  for(let i=0;i<10;i++){const segment=document.createElement("span"),fill=document.createElement("i");segment.className="hpSegment";segment.append(fill);healthBar.append(segment);bars.push(fill)}
  player.hud.root=root;player.hud.elements={status:root.querySelector(".playerStatus"),hpValue:find("hp"),hpMax:find("hpMax"),speed:find("speed"),healthBars:bars,combatInfo:root.querySelector(".playerCombatInfo"),killCount:find("kills"),reloadText:find("reload"),reloadIcon:root.querySelector(".playerReloadIcon"),notice:find("notice"),respawn:find("respawn"),respawnTime:find("respawnTime"),minimap:find("minimap")};
  return player.hud.elements;
}
function attachSecondaryTouchControls(player,root){
  const controls=root.querySelector(".playerTouchControls"),stick=controls?.querySelector(".playerJoystick"),knob=controls?.querySelector(".playerStickKnob"),fire=controls?.querySelector(".playerFireButton"),aim=controls?.querySelector(".playerAimPad");
  if(!controls||!stick||!fire||!aim)return;
  const input=player.input;
  let stickId=null,fireId=null,aimId=null,lastFire={x:0,y:0},lastAim={x:0,y:0};
  const setMove=e=>{
    const rect=stick.getBoundingClientRect(),radius=rect.width*.34;
    let x=e.clientX-rect.left-rect.width/2,y=e.clientY-rect.top-rect.height/2,d=hypot(x,y);
    if(d>radius){x*=radius/d;y*=radius/d}
    input.move.x=abs(x/radius)>.08?x/radius:0;input.move.y=abs(y/radius)>.08?y/radius:0;
    knob.style.transform=`translate(${x}px,${y}px)`
  };
  const clearStick=e=>{
    if(e.pointerId!==stickId)return;
    stickId=null;input.move.x=input.move.y=0;knob.style.transform="translate(0,0)"
  };
  stick.addEventListener("pointerdown",e=>{
    if(state!=="run"||e.pointerType==="mouse"||stickId!==null)return;
    e.preventDefault();setTouch();stickId=e.pointerId;stick.setPointerCapture(stickId);setMove(e)
  });
  stick.addEventListener("pointermove",e=>{if(e.pointerId===stickId)setMove(e)});
  stick.addEventListener("pointerup",clearStick);stick.addEventListener("pointercancel",clearStick);stick.addEventListener("lostpointercapture",clearStick);
  fire.addEventListener("pointerdown",e=>{
    if(state!=="run"||e.pointerType==="mouse"||fireId!==null)return;
    e.preventDefault();setTouch();fireId=e.pointerId;lastFire={x:e.clientX,y:e.clientY};
    fire.setPointerCapture(fireId);fire.classList.add("pressed");input.fire.held=true;input.fire.queued=.16
  });
  fire.addEventListener("pointermove",e=>{
    if(e.pointerId!==fireId||mode===0)return;
    turnPlayerLook(player,e.clientX-lastFire.x,e.clientY-lastFire.y,1.4);lastFire={x:e.clientX,y:e.clientY}
  });
  const clearFire=e=>{
    if(e.pointerId!==fireId)return;
    fireId=null;input.fire.held=false;fire.classList.remove("pressed")
  };
  fire.addEventListener("pointerup",clearFire);fire.addEventListener("pointercancel",clearFire);fire.addEventListener("lostpointercapture",clearFire);
  aim.addEventListener("pointerdown",e=>{
    if(state!=="run"||e.pointerType==="mouse"||aimId!==null)return;
    e.preventDefault();e.stopPropagation();setTouch();aimId=e.pointerId;lastAim={x:e.clientX,y:e.clientY};aim.setPointerCapture(aimId)
  });
  aim.addEventListener("pointermove",e=>{
    if(e.pointerId!==aimId)return;
    e.preventDefault();const dx=e.clientX-lastAim.x,dy=e.clientY-lastAim.y;lastAim={x:e.clientX,y:e.clientY};
    if(player.camera.independent)turnPlayerCameraLook(player,dx,dy,1.68);else turnPlayerLook(player,dx,dy,1.68)
  });
  const clearAim=e=>{if(e.pointerId===aimId)aimId=null};
  aim.addEventListener("pointerup",clearAim);aim.addEventListener("pointercancel",clearAim);aim.addEventListener("lostpointercapture",clearAim);
  player.hud.clearTouch=()=>{
    for(const [element,id] of [[stick,stickId],[fire,fireId],[aim,aimId]]){
      if(id!==null)try{if(element.hasPointerCapture(id))element.releasePointerCapture(id)}catch(e){}
    }
    stickId=fireId=aimId=null;input.move.x=input.move.y=0;input.fire.held=false;input.fire.queued=0;input.pointer.valid=false;
    knob.style.transform="translate(0,0)";fire.classList.remove("pressed")
  }
}
function actor(id,name,team,x,z,body,gun){
  const spawnScale=HALF/60;x*=spawnScale;z*=spawnScale;
  const tankClass=TANK_ROSTER[id]||"medium",stats=TANK_CLASSES[tankClass];
  const flankSlot=id===0?-1:id-(team?4:1);const flankSide=id===0?0:(flankSlot===0?-1:flankSlot===1?1:0);
  return {id,name,team,x,z,body,gun,tankClass,stats,flankSide,flankPoint:null,flankTarget:null,flankTime:0,alive:true,hp:stats.hp,speed:0,vx:0,vz:0,cd:id?range(2.5,4.4)*stats.reload:0,
    recoil:0,flash:0,inv:0,dead:0,kills:0,deaths:0,damage:0,lastHit:-100,
    engineDisabled:0,trackDisabled:0,turretDisabled:0,criticalUntil:0,target:null,think:0,pathTime:0,
    waypoint:null,side:rand()>.5?1:-1,phase:range(0,TAU),wander:range(.6,2.1),stuck:0,aiX:x,aiZ:z,dust:0,damageFx:{engine:0,track:0,turret:0}}
}
function resetMatch(){
  document.querySelectorAll(".playerHudLayer").forEach(layer=>layer.remove());
  scores=[0,0];remaining=ROUND;worldTime=0;look=0;shake=hurt=hitMarker=killMarker=flash=0;
  shots=[];particles=[];feed=[];$("feed").replaceChildren();noticeUntil=0;$("notice").classList.remove("show");
  tanks=[
    actor(0,"Вы",0,0,42,0,0),
    actor(1,"Беркут",0,-6.55,27.1,.43,.48),
    actor(2,"Вектор",0,-32.5,11.2,.27,.36),
    actor(3,"Риф",0,33.7,27.2,-.29,-.37),
    actor(4,"Кобра",1,5.45,18.35,-2.05,-2.63),
    actor(5,"Фантом",1,-7.8,-2.8,2.57,2.86),
    actor(6,"Гром",1,36.9,-21.7,-2.9,-2.83),
    actor(7,"Шторм",1,-39,-25.3,2.97,2.89)
  ];
  me=tanks[0];me.tankClass=selectedTankClass;me.stats=TANK_CLASSES[selectedTankClass]||TANK_CLASSES.medium;me.hp=me.stats.hp;
  playerContexts=[];const primary=registerPlayerContext(me,1);bindPrimaryPlayerContext(primary);
  for(let t of tanks)pushOut(t);me.inv=1.8;
  pointer={x:W/2,y:H*.32,valid:false};aimTarget=null;shadowDirty=true;
  clearInput();updateHUD(true)
}
function clearInput(){
  /* Сохраняем активные P1 pointer IDs до очистки и освобождаем capture.
     Это важно при blur/visibilitychange: браузер не во всех движках гарантирует
     своевременный pointercancel для каждого элемента управления. */
  const captures=[[$("joystick"),stickID],[$("fireButton"),fireID],[$("aimPad"),aimTouch?.id]];
  for(const player of playerContexts){
    const input=player.input;
    input.keys=Object.create(null);input.move.x=input.move.y=0;
    input.gamepadMove.x=input.gamepadMove.y=input.gamepadLook.x=input.gamepadLook.y=0;
    input.pointer.valid=false;
    input.fire.mouseDown=input.fire.held=input.fire.gamepad=false;input.fire.queued=0
  }
  if(primaryPlayerContext){
    keys=primaryPlayerContext.input.keys;fireInput=primaryPlayerContext.input.fire;
    joystick=primaryPlayerContext.input.move;padMove=primaryPlayerContext.input.gamepadMove;
    padLook=primaryPlayerContext.input.gamepadLook;pointer=primaryPlayerContext.input.pointer
  }
  for(const player of playerContexts)player.hud.clearTouch?.();
  drags.clear();stickID=fireID=null;aimTouch=null;
  $("stickKnob").style.transform="translate(0,0)";$("fireButton").classList.remove("pressed");
  for(const [element,id] of captures){
    if(id!==null&&id!==undefined)try{if(element.hasPointerCapture(id))element.releasePointerCapture(id)}catch(e){}
  }
}
function playerContextForTank(tank){return playerContexts.find(player=>player.tank===tank)||null}
function announcePlayer(player,text,duration=1.6){
  if(!player)return;
  player.hud.notice=text;player.hud.noticeUntil=realTime+duration;
  const el=player.hud.elements?.notice;if(el){el.textContent=text;el.classList.add("show")}
  if(player===primaryPlayerContext)noticeUntil=player.hud.noticeUntil
}
function announce(text,duration=1.6){
  if(primaryPlayerContext){primaryPlayerContext.hud.notice=text;primaryPlayerContext.hud.noticeUntil=realTime+duration}
  const el=primaryPlayerContext?.hud.elements?.notice||$("notice");
  el.textContent=text;el.classList.add("show");noticeUntil=realTime+duration
}
function addFeed(a,b){
  const attackerPlayer=playerContextForTank(a),victimPlayer=playerContextForTank(b);
  const item=document.createElement("div");item.className="feedItem";
  if(attackerPlayer)item.dataset.attackerSlot=String(attackerPlayer.slot);
  if(victimPlayer)item.dataset.victimSlot=String(victimPlayer.slot);
  const aa=document.createElement("span"),bb=document.createElement("span");
  aa.className="feedPlayerName feedAttacker";bb.className="feedPlayerName feedVictim";
  if(attackerPlayer)aa.dataset.playerSlot=String(attackerPlayer.slot);
  if(victimPlayer)bb.dataset.playerSlot=String(victimPlayer.slot);
  aa.textContent=a.name;bb.textContent=b.name;
  aa.style.color=attackerPlayer?"#ffda4d":a.team?"#ff8b81":"#79c8ff";
  bb.style.color=victimPlayer?"#ffda4d":b.team?"#ff8b81":"#79c8ff";
  item.setAttribute("aria-label",`${attackerPlayer?`P${attackerPlayer.slot} · `:""}${a.name} уничтожил ${victimPlayer?`P${victimPlayer.slot} · `:""}${b.name}`);
  item.append(aa);item.insertAdjacentHTML("beforeend",'<svg class="icon"><use href="#i-hit"/></svg>');item.append(bb);
  $("feed").append(item);feed.push({item,time:worldTime+4.2});
  if(feed.length>3)feed.shift().item.remove()
}
function scorePop(team){
  const el=$(team?"redScore":"blueScore");el.textContent=scores[team];
  el.classList.remove("pop");void el.offsetWidth;el.classList.add("pop")
}
function spawnPositions(half,team){
  const points=team?[[1,-49],[-31,-47],[31,-48],[-44,-21],[37,-10],[-3,-25]]:[[0,45],[-29,46],[32,45],[-43,25],[33,24],[0,26]];
  const scale=half/60;
  return points.map(p=>[p[0]*scale,p[1]*scale])
}
function spawnProtected(x,z,half,pad=0){
  const radius=Math.max(7.5,half*.085)+pad;
  for(let team=0;team<2;team++)for(const p of spawnPositions(half,team))if(Math.hypot(x-p[0],z-p[1])<radius)return true;
  return false
}
function respawnTank(t){
  let positions=spawnPositions(HALF,t.team);
  let best=null,value=-Infinity;
  for(let p of positions){
    let x=p[0]+range(-2,2),z=p[1]+range(-2,2);
    if(blocked(x,z,2.1)){let n=nodes[nearestNode(x,z)];x=n.x;z=n.z}
    let enemy=100,ally=100;
    for(let q of tanks)if(q!==t&&q.alive){
      let d=hypot(x-q.x,z-q.z);
      if(q.team!==t.team)enemy=Math.min(enemy,d);else ally=Math.min(ally,d)
    }
    let v=Math.min(47,enemy)+Math.min(12,ally)*.72+range(-4,4)-(ally<5?100:0);
    if(v>value){value=v;best={x,z}}
  }
  t.x=best.x;t.z=best.z;t.hp=t.stats?.hp||100;t.alive=true;t.dead=0;t.speed=0;t.vx=t.vz=0;t.inv=2.55;t.flash=t.recoil=0;
  t.engineDisabled=t.trackDisabled=t.turretDisabled=t.criticalUntil=0;t.damageFx={engine:0,track:0,turret:0};t.ammoDetonated=false;
  t.gun=t.body=bearing(t.x,t.z,0,0);t.cd=t===me?.15:range(.66,1.9)*(t.stats?.reload||1);t.think=0;t.target=null;t.pathTime=0;t.lastHit=-100;
  pushOut(t);
  const owner=playerContextForTank(t);
  if(owner){owner.input.fire.queued=0;owner.input.fire.mouseDown=false;owner.input.fire.held=false;owner.input.pointer.valid=false;owner.hud.lookReset=true;owner.hud.shake=owner.hud.hurt=0;owner.hud.hitMarker=owner.hud.killMarker=0;announcePlayer(owner,"Защита после возрождения",1.7)}
  if(t===me){look=0;shake=hurt=0;pointer.valid=false;soundFx("start",.55)}
}
function burst(x,y,z,scale,large=false){
  let count=large?22:9;
  for(let i=0;i<count;i++){
    const a=rand()*TAU,s=range(1,6)*scale,smoke=i%3===0;
    addParticle({x:x+range(-.22,.22),y:y+range(0,.5),z:z+range(-.22,.22),
      vx:cos(a)*s,vy:range(1.4,8.2)*scale,vz:sin(a)*s,age:0,life:smoke?range(.6,1.57):range(.23,.72),
      size:range(.13,.51)*scale*(smoke?1.65:1),c:smoke?pick([0x4b5152,0x656862,0x393f44]):pick([0xffb82d,0xff6f19,0xffe361,0xff9c23]),smoke,rot:rand()*TAU},large?2:1)
  }
}
function dust(t){
  let a=t.body,xx=cos(a)*range(-1.3,1.3),zz=sin(a)*range(-1.3,1.3);
  addParticle({x:t.x-sin(a)*2+xx,y:.3,z:t.z+cos(a)*2+zz,vx:range(-.6,.6),vy:range(.45,1.12),vz:range(-.6,.6),age:0,
    life:range(.33,.63),size:range(.2,.44),c:pick(T.dust),smoke:true,dust:true,rot:rand()*TAU})
}
function ammoDetonation(t){
  const p={x:t.x-sin(t.gun)*.72,y:3.08,z:t.z+cos(t.gun)*.72};
  burst(t.x,1.9,t.z,1.7,true);
  for(let i=0;i<12;i++){
    const a=rand()*TAU,v=range(2.4,6.2);
    addParticle({x:p.x+range(-.35,.35),y:p.y+range(-.2,.25),z:p.z+range(-.35,.35),
      vx:cos(a)*v,vy:range(2.2,5.8),vz:sin(a)*v,age:0,life:range(.32,.68),size:range(.2,.38),
      c:pick([0xffd34f,0xff8a24,0xffe6a1]),smoke:false,rot:rand()*TAU},2);
  }
}
const DAMAGE_FX_LIMIT=PARTICLE_LIMIT;
function emitDamageEffects(t,dt){
  if(!t.alive)return;
  if(!t.damageFx)t.damageFx={engine:0,track:0,turret:0};
  const emit=(kind,interval)=>{
    t.damageFx[kind]+=dt;
    if(t.damageFx[kind]<interval)return;
    // Один эмиттер создаёт не более одной частицы за шаг симуляции:
    // длинный кадр не должен запускать пачку догоняющих эмиссий.
    t.damageFx[kind]%=interval;
    const side=rand()<.5?-1:1,body=t.body||0;
    if(kind==="engine"){
      addParticle({x:t.x-sin(body)*1.78+range(-.2,.2),y:2.05,z:t.z+cos(body)*1.78+range(-.2,.2),
        vx:range(-.22,.22),vy:range(.72,1.35),vz:range(-.22,.22),age:0,life:range(1.05,1.55),
        size:range(.3,.48),c:pick([0x454d50,0x596064,0x343b40]),smoke:true,rot:rand()*TAU},1);
    }else if(kind==="track"){
      addParticle({x:t.x+cos(body)*side*1.94,y:.34,z:t.z+sin(body)*side*1.94,
        vx:range(-.7,.7),vy:range(1.2,2.7),vz:range(-.7,.7),age:0,life:range(.16,.31),
        size:range(.1,.19),c:pick([0xff9b32,0xffd05a,0xb9c5ca]),smoke:false,rot:rand()*TAU},1);
    }else{
      addParticle({x:t.x+range(-.55,.55),y:2.72,z:t.z+range(-.55,.55),
        vx:range(-.45,.45),vy:range(.9,2),vz:range(-.45,.45),age:0,life:range(.2,.38),
        size:range(.11,.2),c:pick([0xffa43b,0xffd05a,0x9caab0]),smoke:false,rot:rand()*TAU},1);
    }
  };
  if(t.engineDisabled>0)emit("engine",.62);
  if(t.trackDisabled>0)emit("track",.4);
  if(t.turretDisabled>0)emit("turret",.48);
}
function hitTank(t,by,amount,shotX=0,shotZ=0,impact={}){
  if(!t.alive||t.inv>0)return null;
  const victimPlayer=playerContextForTank(t),attackerPlayer=playerContextForTank(by);
  const result=resolveTankImpact(t,amount,shotX,shotZ,impact,impact.penetration||118,rand());
  t.lastHit=worldTime;t.flash=.14;
  let dealt=Math.min(t.hp,result.damage||0);t.hp-=dealt;by.damage+=dealt;
  if(result.module==="engine"){t.engineDisabled=Math.max(t.engineDisabled,4.6);t.speed=0}
  if(result.module==="track"){t.trackDisabled=Math.max(t.trackDisabled,3.8);t.speed=0}
  if(result.module==="turret")t.turretDisabled=Math.max(t.turretDisabled,5.2);
  if(result.module==="crew"){t.criticalUntil=Math.max(t.criticalUntil,2.1);t.cd=Math.max(t.cd,1.35)}
  if(result.module==="ammo"){t.ammoDetonated=true;t.hp=0;dealt=Math.max(dealt,t.hp+dealt);ammoDetonation(t)}
  if(result.kind==="ricochet")soundFx("impact",.78);
  else if(result.kind==="non-penetration")soundFx("impact",.62);
  else soundFx("hit",.78);
  const label=result.kind==="ricochet"?"РИКОШЕТ":result.kind==="non-penetration"?"НЕПРОБИТИЕ":result.module==="ammo"?"БОЕКОМПЛЕКТ!":result.module==="engine"?"ДВИГАТЕЛЬ":result.module==="track"?"ГУСЕНИЦА":result.module==="turret"?"БАШНЯ":result.critical?"КРИТИЧЕСКОЕ ПРОБИТИЕ":"ПРОБИТИЕ";
  const zoneLabel={front:"лоб",side:"борт",rear:"корма",turret:"башня",roof:"крыша",track:"гусеница",engine:"двигатель",ammo:"боекомплект"}[result.zone]||"броня";
  if(victimPlayer){
    victimPlayer.hud.hurt=result.kind==="ricochet"?.25:.85;victimPlayer.hud.shake=Math.max(victimPlayer.hud.shake,result.kind==="ricochet"?.1:.26);victimPlayer.hud.hurtAngle=bearing(t.x,t.z,by.x,by.z);
    if(result.module)announcePlayer(victimPlayer,label+" · "+zoneLabel,1.25)
  }
  if(t===me){hurt=victimPlayer?.hud.hurt??(result.kind==="ricochet"?.25:.85);shake=Math.max(shake,victimPlayer?.hud.shake||0);hurtAngle=bearing(t.x,t.z,by.x,by.z)}
  if(attackerPlayer){
    attackerPlayer.hud.hitMarker=.25;
    const markerText=result.kind==="ricochet"?"РИКОШЕТ":result.kind==="non-penetration"?"НЕ ПРОБИЛ":result.module==="ammo"?"БОЕКОМПЛЕКТ":result.critical?"КРИТ!":"ПРОБИТИЕ";
    attackerPlayer.hud.hitText=markerText;
  }
  if(by===me){
    hitMarker=.25;
    const markerText=result.kind==="ricochet"?"РИКОШЕТ":result.kind==="non-penetration"?"НЕ ПРОБИЛ":result.module==="ammo"?"БОЕКОМПЛЕКТ":result.critical?"КРИТ!":"ПРОБИТИЕ";
    attackerPlayer?.floaters.push({x:t.x,z:t.z,y:3.7,age:0,life:1.05,text:markerText+(dealt>0?" −"+Math.round(dealt):"")})
  }
  if(t.hp<=0){
    t.hp=0;t.alive=false;t.dead=3.6;t.deaths++;t.speed=0;by.kills++;scores[by.team]++;scorePop(by.team);addFeed(by,t);
    if(!t.ammoDetonated)burst(t.x,1.6,t.z,1.55,true);
    const distance=hypot(t.x-by.x,t.z-by.z);
    soundFx("explode",clamp(1-distance/73,.14,1));
    if(distance<15&&attackerPlayer)attackerPlayer.hud.shake=Math.max(attackerPlayer.hud.shake,.38);
    if(attackerPlayer){attackerPlayer.hud.killMarker=.52;announcePlayer(attackerPlayer,t.ammoDetonated?"БОЕКОМПЛЕКТ ВЗОРВАН · +1":"Танк уничтожен  +1",1.6)}
    if(by===me){killMarker=.52;soundFx("kill");}
    if(victimPlayer){victimPlayer.input.fire.queued=0;victimPlayer.input.fire.mouseDown=false;victimPlayer.input.fire.held=false;victimPlayer.input.pointer.valid=false}
    if(t===me){fireInput.queued=0;fireInput.mouseDown=false;look=0}
    if(scores[by.team]>=GOAL)endMatch()
  }
  return result
}
function getAimTarget(player=primaryPlayerContext){
  const shooter=player?.tank||me,camLook=player?.camera?.look||0;
  if(!shooter||!shooter.alive)return null;
  let sx=sin(shooter.gun),sz=-cos(shooter.gun),target=null,best=105;
  for(let t of tanks)if(t.team!==shooter.team&&t.alive){
    const xx=t.x-shooter.x,zz=t.z-shooter.z,d=xx*sx+zz*sz,side=abs(xx*sz-zz*sx);
    if(d<1||d>=best||side>2.14+Math.min(.4,d*.009))continue;
    if(mode===2){
      const y=3.18+Math.tan(-.058+camLook)*d;
      if(y<-.82||y>4.12)continue
    }else if(mode===1&&abs(camLook)>.12){
      let y=7.1+Math.tan(-.18+camLook*.66)*(d+13.4);
      if(y<-.92||y>4.25)continue
    }
    if(!clearLine(shooter,t,0,2.05))continue;
    best=d;target=t
  }
  return target
}
function shotSpawnDistance(muzzle,blockedAt){
  return blockedAt===null?muzzle:Math.max(0,blockedAt-.22)
}
/* Точка на луче активной камеры; одна дистанция задаёт все три координаты. */
function cameraAimPoint(view,distance){
  return {x:view.e[0]+view.f[0]*distance,y:view.e[1]+view.f[1]*distance,z:view.e[2]+view.f[2]*distance}
}
function shoot(t,botTarget=null,player=null){
  if(!t.alive||t.cd>0)return false;
  const human=player||playerContexts.find(item=>item.tank===t)||null,isHuman=!!human;
  const view=human?(human===primaryPlayerContext?camera:currentCamera(human)):null;
  const pointerState=human?.input?.pointer||pointer;
  let angle=t.gun,dy=0,vel=t.stats?.shellSpeed||(isHuman?65:43),damage=isHuman?(t.stats?.damage||36):Math.round((t.stats?.damage||24)*.62);
  if(isHuman){
    /* Каждый человек целится по лучу собственной камеры и собственного указателя. */
    if(mode!==0&&view&&!view.ortho){
      angle=Math.atan2(view.f[0],-view.f[2]);
      const aimDistance=view.f[1]<-.0001
        ?clamp((1.6-view.e[1])/view.f[1],1,110):110;
      const aimPoint=cameraAimPoint(view,aimDistance);
      const aimX=aimPoint.x,aimY=aimPoint.y,aimZ=aimPoint.z;
      const mx=t.x+sin(angle)*5.15,mz=t.z-cos(angle)*5.15;
      const horizontal=hypot(aimX-mx,aimZ-mz);
      if(horizontal>.001)dy=(aimY-2.48)/horizontal
    }else{
      const lockedOn=getAimTarget(human);
      const muzzleX=t.x+sin(angle)*5.15,muzzleZ=t.z-cos(angle)*5.15;
      if(lockedOn){
        angle=bearing(t.x,t.z,lockedOn.x,lockedOn.z);
        const mx=t.x+sin(angle)*5.15,mz=t.z-cos(angle)*5.15;
        const d=hypot(lockedOn.x-mx,lockedOn.z-mz);
        dy=(1.64-2.48)/Math.max(3,d)
      }else if(pointerState.valid&&view&&view.ortho){
        const aimX=view.e[0]+(pointerState.x-W/2)/view.scale;
        const aimZ=view.e[2]+(pointerState.y-H/2)/view.scale;
        const d=hypot(aimX-muzzleX,aimZ-muzzleZ);
        dy=(1.2-2.48)/Math.max(3,d)
      }else{
        dy=-.035
      }
    }
    t.cd=RELOAD*(t.stats?.reload||1);
    if(human===primaryPlayerContext)shake=.105;else human.hud.shake=.105;
    soundFx("shoot",.87)
  }else{
    const d=botTarget?hypot(botTarget.x-t.x,botTarget.z-t.z):27;
    /* Разброс соразмерен габариту танка: прежняя ошибка до 4.7 м
       на дальней дистанции заставляла ботов почти всегда промахиваться. */
    const err=range(-.55,.55)*(1.0+d*.025);
    angle+=Math.atan2(err,Math.max(8,d));
    dy=-.8/Math.max(6,d);t.cd=range(2.24,3.62)*(t.stats?.reload||1);
    let dist=hypot(t.x-me.x,t.z-me.z);
    if(dist<68)soundFx("shoot",.5*clamp(1-dist/70,.13,1))
  }
  const dx=sin(angle),dz=-cos(angle);
  /* Снаряд появляется у среза ствола, а не внутри корпуса.
     Иначе ближняя геометрия/камера успевала скрыть его до первого кадра. */
  const muzzle=5.12,groundY=terrainHeightAt(t.x,t.z),sy=groundY+2.48;
  /* Точка появления строго у дула. Любое препятствие, включая объект,
     внутри среза, будет найдено единым 3D raycast на первом шаге полёта. */
  const sx=t.x+dx*5.15,sz=t.z+dz*5.15,shotY=groundY+2.48;
  const penetration=t.stats?.penetration||SHELL_PENETRATION[t.tankClass]||118;
  if(!isHuman&&botTarget){
    t.repositionTarget=botTarget;
    t.repositionPoint=botRepositionPoint(t,botTarget);
    t.repositionUntil=worldTime+1.7;
  }
  shots.push({x:sx,z:sz,y:shotY,dx,dz,dy,vel,owner:t,damage,penetration,travel:0,angle});
  t.recoil=1;
  /* Экранная вспышка относится только к выстрелу игрока.
     Выстрелы ботов создают частицы у своего дула, но не засвечивают FPS-камеру. */
  if(t===me)flash=.114;
  if(human)human.hud.flash=.114;
  for(let i=0;i<5;i++)addParticle({x:sx,y:sy,z:sz,vx:dx*4+range(-2,2),vz:dz*4+range(-2,2),vy:range(-1.1,1.1),age:0,life:range(.12,.23),
    size:range(.22,.58),smoke:false,c:pick([0xffce4b,0xff8c22,0xffffc5]),rot:rand()*TAU})
  return true
}
function raycastShot(b,limit){
  let best=limit+1,result=null;
  const dx=b.dx,dz=b.dz,dy=b.dy,groundAt=(x,z)=>typeof terrainHeightAt==="function"?terrainHeightAt(x,z):0;
  function verticalRange(yMin,yMax){
    if(abs(dy)<1e-9)return b.y>=yMin&&b.y<=yMax?[-Infinity,Infinity]:null;
    const a=(yMin-b.y)/dy,c=(yMax-b.y)/dy;
    return [Math.min(a,c),Math.max(a,c)]
  }
  function boxHit(x,z,w,d,yMin,yMax){
    let xNear=-Infinity,xFar=Infinity,zNear=-Infinity,zFar=Infinity;
    if(abs(dx)<1e-9){if(abs(b.x-x)>w)return null}
    else{const a=(x-w-b.x)/dx,c=(x+w-b.x)/dx;xNear=Math.min(a,c);xFar=Math.max(a,c)}
    if(abs(dz)<1e-9){if(abs(b.z-z)>d)return null}
    else{const a=(z-d-b.z)/dz,c=(z+d-b.z)/dz;zNear=Math.min(a,c);zFar=Math.max(a,c)}
    const yr=verticalRange(yMin-.15,yMax+.15);if(!yr)return null;
    const enter=Math.max(xNear,zNear,yr[0],0),leave=Math.min(xFar,zFar,yr[1],limit);
    return enter<=leave?enter:null
  }
  function cylinderHit(x,z,r,yMin,yMax){
    const vx=x-b.x,vz=z-b.z,along=vx*dx+vz*dz,side=vx*dz-vz*dx;
    const disc=r*r-side*side;if(disc<0)return null;
    const root=sqrt(Math.max(0,disc)),near=along-root,far=along+root;
    const yr=verticalRange(yMin-.15,yMax+.15);if(!yr)return null;
    const enter=Math.max(near,yr[0],0),leave=Math.min(far,yr[1],limit);
    return enter<=leave?enter:null
  }
  function consider(q,obj,breakable){
    if(q===null||q===undefined||q>limit||q>=best)return;
    best=q;result={q,obj,breakable:!!breakable,type:"object"}
  }
  for(const so of solids){
    const o=so.brk;
    if(o&&!o.alive)continue;
    const yMin=o?(o.yMin||0):(so.yMin||0);
    let yMax=o?o.h:so.h;
    let q=null;
    if(o&&o.kind==="tree"){
      /* Только ствол останавливает снаряд: крона и листва визуальны. */
      q=cylinderHit(so.x,so.z,so.r||o.trunkRadius||.28,yMin,so.h||o.trunkHeight||yMax)
    }else if(so.box){
      q=boxHit(so.x,so.z,so.w,so.d,yMin,yMax)
    }else{
      const radius=o?Math.max(so.r||0,o.rShot||0):so.r;
      if(radius>0)q=cylinderHit(so.x,so.z,radius,yMin,yMax)
    }
    consider(q,o||so,o);
  }
  /* Декоративные деревья и камни не входят в коллизии движения,
     но их видимая геометрия также перекрывает траекторию снаряда. */
  for(const so of shotSolids){
    const q=cylinderHit(so.x,so.z,so.r,so.yMin||0,so.h);
    consider(q,so,false)
  }
  /* Верхние ящики в штабелях не имеют отдельной записи в solids. */
  for(const o of brk){
    if(!o.alive||o.solid)continue;
    /* У деревьев без коллайдера движения проверяем только ствол, не крону. */
    const radius=o.kind==="tree"?(o.trunkRadius||.28):(o.rShot||1);
    const height=o.kind==="tree"?(o.trunkHeight||o.h):(o.h);
    const q=cylinderHit(o.x,o.z,radius,o.yMin||0,height);
    consider(q,o,true)
  }
  /* Раздельные 3D-объёмы корпуса и башни: попадание по высоте
     больше не регистрируется в несуществующей верхней части корпуса. */
  for(const t of tanks){
    if(!t.alive||t.team===b.owner.team)continue;
    const c=cos(t.body),sn=sin(t.body),rx=b.x-t.x,rz=b.z-t.z,scale=t.stats?.scale||1;
    const ox=rx*c+rz*sn,oz=-rx*sn+rz*c;
    const vx=dx*c+dz*sn,vz=-dx*sn+dz*c;
    function orientedBox(halfW,halfL,yMin,yMax){
      let xn=-Infinity,xf=Infinity,zn=-Infinity,zf=Infinity;
      if(abs(vx)<1e-9){if(abs(ox)>halfW)return null}
      else{const a=(-halfW-ox)/vx,d=(halfW-ox)/vx;xn=Math.min(a,d);xf=Math.max(a,d)}
      if(abs(vz)<1e-9){if(abs(oz)>halfL)return null}
      else{const a=(-halfL-oz)/vz,d=(halfL-oz)/vz;zn=Math.min(a,d);zf=Math.max(a,d)}
      const yr=verticalRange(yMin,yMax);if(!yr)return null;
      const enter=Math.max(xn,zn,yr[0],0),leave=Math.min(xf,zf,yr[1],limit);
      return enter<=leave?enter:null
    }
    const hullHit=orientedBox(2.12*scale,2.62*scale,-.07,1.88*scale);
    const turretHit=orientedBox(1.48*scale,1.62*scale,1.62*scale,3.7*scale);
    const enter=hullHit===null?turretHit:turretHit===null?hullHit:Math.min(hullHit,turretHit);
    if(enter!==null&&enter<best){best=enter;result={q:enter,obj:t,breakable:false,type:"tank"}}
  }
  /* Проверяем пересечение с реальным профилем грунта, в том числе при выстреле
     почти горизонтально в склон. Шаг ограничен 0.7 м, затем уточняем точку. */
  let previous=0,previousClear=b.y-groundAt(b.x,b.z)-.045;
  const samples=Math.max(1,Math.ceil(limit/.7));
  for(let i=1;i<=samples;i++){
    const q=limit*i/samples,x=b.x+dx*q,z=b.z+dz*q,y=b.y+dy*q;
    const clearance=y-groundAt(x,z)-.045;
    if(clearance<=0&&previousClear>0){
      let lo=previous,hi=q;
      for(let k=0;k<6;k++){
        const mid=(lo+hi)*.5,mx=b.x+dx*mid,mz=b.z+dz*mid,my=b.y+dy*mid;
        if(my-groundAt(mx,mz)-.045>0)lo=mid;else hi=mid
      }
      if(hi<best){best=hi;result={q:hi,obj:null,breakable:false,type:"ground"}}
      break
    }
    previous=q;previousClear=clearance
  }
  return result
}
function stepShots(dt){
  for(let i=shots.length-1;i>=0;i--){
    const b=shots[i],step=b.vel*dt;
    const collision=raycastShot(b,step);
    const dist=collision?collision.q:step;
    b.x+=b.dx*dist;b.z+=b.dz*dist;b.y+=b.dy*dist;b.travel+=dist;
    if(collision||b.travel>120||abs(b.x)>HALF+2||abs(b.z)>HALF+2||b.y>24){
      let impactResult=null;
      if(collision){
        burst(b.x,Math.max(.14,b.y),b.z,collision.type==="tank"?.76:.52,false);
        if(collision.type==="tank")impactResult=hitTank(collision.obj,b.owner,b.damage,b.dx,b.dz,{x:b.x,y:b.y,z:b.z,dy:b.dy,penetration:b.penetration});
        else if(collision.breakable)damageBrk(collision.obj,b.owner,1);
        else if(hypot(b.x-me.x,b.z-me.z)<38)soundFx("impact",.38)
      }
      /* Один рикошет отражает траекторию от брони; после отскока снаряд теряет энергию. */
      if(impactResult?.kind==="ricochet"&&(b.ricochets||0)<1&&impactResult.normal){
        const n=impactResult.normal,dot=b.dx*n.x+b.dy*n.y+b.dz*n.z;
        const rx=b.dx-2*dot*n.x,ry=b.dy-2*dot*n.y,rz=b.dz-2*dot*n.z;
        const horizontal=Math.hypot(rx,rz)||1;
        b.dx=rx/horizontal;b.dz=rz/horizontal;b.dy=ry/horizontal;
        b.angle=Math.atan2(b.dx,-b.dz);b.vel*=.72;b.damage*=.45;b.penetration*=.55;
        b.ricochets=1;b.x+=b.dx*.08;b.y+=b.dy*.08;b.z+=b.dz*.08;b.travel+=.08;
        continue
      }
      shots.splice(i,1);
      if(state!=="run")return
    }
  }
}
function stepPlayer(dt,player=primaryPlayerContext){
  if(!player)return;
  const t=player.tank,input=player.input;if(!t||!t.alive)return;
  const gunBefore=t.gun;
  const pressed=k=>input.keys[k]?1:0;
  let horizontal=pressed("KeyD")-pressed("KeyA"),forward=pressed("KeyW")-pressed("KeyS")+pressed("ArrowUp")-pressed("ArrowDown");
  let arrow=pressed("ArrowRight")-pressed("ArrowLeft");
  let targetSpeed=0;
  if(mode===0){
    if(input.gamepadLook.x||input.gamepadLook.y){
      const span=Math.max(W,H)*.92;
      input.pointer.x=clamp(input.pointer.x+input.gamepadLook.x*dt*span,3,W-3);input.pointer.y=clamp(input.pointer.y+input.gamepadLook.y*dt*span,3,H-3);
      input.pointer.valid=true
    }
    let dx=horizontal+input.move.x+input.gamepadMove.x,dz=-forward+input.move.y+input.gamepadMove.y,mag=hypot(dx,dz);
    if(mag>.07){
      const a=Math.atan2(dx,-dz);
      t.body=turn(t.body,a,dt*5.5);
      targetSpeed=CONFIG.playerForwardSpeed*(t.stats?.speed||1)*clamp(mag,0,1)*Math.max(.2,cos(wrap(t.body-a)))
    }
    if(arrow){t.gun+=arrow*dt*2.26*CONTROL_SETTINGS.turret;input.pointer.valid=false}
    else if(input.pointer.valid&&camera&&camera.ortho){
      let x=camera.e[0]+(input.pointer.x-W/2)/camera.scale,z=camera.e[2]+(input.pointer.y-H/2)/camera.scale;
      if(hypot(x-t.x,z-t.z)>.4)t.gun=bearing(t.x,t.z,x,z)
    }else if(mobile&&mag>.1)t.gun=turn(t.gun,t.body,dt*4.6*CONTROL_SETTINGS.turret)
  }else{
    if(input.gamepadLook.x||input.gamepadLook.y){
      /* Правый стик во всех 3D-режимах управляет только наведением башни/орудия. */
      if(player.camera.independent)turnPlayerCameraLook(player,input.gamepadLook.x*dt*1070,input.gamepadLook.y*dt*1050,1);
      else if(player===primaryPlayerContext)turnLook(input.gamepadLook.x*dt*1070,input.gamepadLook.y*dt*1050,1);
      else turnPlayerLook(player,input.gamepadLook.x*dt*1070,input.gamepadLook.y*dt*1050,1);
    }
    if(mode===2){
      /* FPS: левый стик и A/D поворачивают корпус, правый стик/мышь/свайп и стрелки — башню. */
      const hullTurn=clamp(horizontal+input.move.x+input.gamepadMove.x,-1,1);
      if(hullTurn)t.body=wrap(t.body+hullTurn*dt*1.72);
      if(arrow){if(player.camera.independent)turnPlayerCameraLook(player,arrow*dt*420,0);else t.gun=wrap(t.gun+arrow*dt*2.26*CONTROL_SETTINGS.turret)}
    }else{
      /* В 3D корпус и башня управляются независимо. */
      const hullTurn=clamp(horizontal+input.move.x+input.gamepadMove.x,-1,1);
      if(hullTurn)t.body=wrap(t.body+hullTurn*dt*1.72);
      if(arrow){if(player.camera.independent)turnPlayerCameraLook(player,arrow*dt*420,0);else t.gun=wrap(t.gun+arrow*dt*2.26*CONTROL_SETTINGS.turret)}
    }
    forward=clamp(forward-input.move.y-input.gamepadMove.y,-1,1);
    targetSpeed=forward*(forward>=0?CONFIG.playerForwardSpeed*(t.stats?.speed||1):CONFIG.playerReverseSpeed*(t.stats?.reverse||1));
    if(input.keys.KeyR)look=lerp(look,0,1-Math.exp(-dt*10))
  }
  if(t.turretDisabled>0)t.gun=gunBefore;
  if(t.engineDisabled>0||t.trackDisabled>0)targetSpeed=0;
  t.speed=lerp(t.speed,targetSpeed,1-Math.exp(-dt*(targetSpeed===0?6.4:4.7)));
  if(abs(t.speed)<.02)t.speed=0;
  const grade=(terrainHeightAt(t.x+sin(t.body),t.z-cos(t.body))-terrainHeightAt(t.x,t.z));
  t.speed*=clamp(1-grade*.62,.78,1.08);
  t.x+=sin(t.body)*t.speed*dt;t.z-=cos(t.body)*t.speed*dt;
  if((input.keys.Space||input.fire.mouseDown||input.fire.held||input.fire.gamepad||input.fire.queued>0)&&t.cd<=0){
    shoot(t,null,player);input.fire.queued=0
  }
}
/* Tactical AI: shared target scoring and deadlock recovery. */
function botEscapeAngle(t,targetAngle){
  let bestAngle=null,bestScore=-Infinity;
  for(const offset of [0,t.side*.62,-t.side*.62,t.side*1.18,-t.side*1.18,t.side*1.72,-t.side*1.72,PI]){
    const a=targetAngle+offset,px=t.x+sin(a)*6.2,pz=t.z-cos(a)*6.2;
    if(blocked(px,pz,2.2))continue;
    const progress=cos(wrap(a-targetAngle)),turnCost=abs(wrap(a-t.body));
    const score=progress*2.8-turnCost*.24+(!blocked(t.x+sin(a)*10,t.z-cos(a)*10,2.2)?1.15:0);
    if(score>bestScore){bestScore=score;bestAngle=a}
  }
  return bestAngle
}
function botTargetScore(t,other,d,visible){
  let focus=0,threat=other.target===t?-5:0;
  for(const ally of tanks){
    if(ally===t||ally===other||!ally.alive||ally.team!==t.team)continue;
    if(ally.target===other)focus++;
    if(other.target===ally&&(ally.hp/(ally.stats?.hp||100)<.62||ally.engineDisabled>0||ally.trackDisabled>0))
      threat=Math.min(threat,-4)
  }
  const health=other.hp/(other.stats?.hp||100),wounded=1-health;
  /* Союзники не должны без причины дублировать одну цель, но почти уничтоженную
     цель выгодно добить согласованным огнём вместо переключения всей команды. */
  const focusPenalty=focus*(health<=.28?9:22);
  return d+(visible?0:26)+(other.inv>0?16:0)+(other===me?4:0)+focusPenalty+threat-wounded*5
}
function botWeakAimPoint(t,other){
  const c=cos(other.body||0),s=sin(other.body||0);
  const dx=t.x-other.x,dz=t.z-other.z;
  const localX=dx*c+dz*s,localZ=-dx*s+dz*c;
  let aimX,aimZ;
  if(localZ>1.05){
    aimX=0;aimZ=1.34;
  }else{
    const side=abs(localX)>.65?(localX>=0?1:-1):(t.side>=0?1:-1);
    aimX=side*1.18;aimZ=.22;
  }
  return {x:other.x+aimX*c-aimZ*s,z:other.z+aimX*s+aimZ*c};
}
function botPositionPenalty(t,x,z){
  let penalty=0;
  for(const ally of tanks){
    if(ally===t||!ally.alive||ally.team!==t.team)continue;
    for(const point of [ally.coverPoint,ally.repositionPoint,ally.flankPoint]){
      if(point&&hypot(x-point.x,z-point.z)<6.5){penalty=Math.max(penalty,34);break}
    }
  }
  return penalty
}
let supportAssignments=new Map(),supportAssignmentsAt=-Infinity;
function refreshSupportAssignments(){
  const injuredByTeam=[[],[]],next=new Map();
  for(const ally of tanks){
    if(!ally.alive)continue;
    const maxHp=ally.stats?.hp||100;
    if(ally.hp/maxHp<.42||ally.engineDisabled>0||ally.trackDisabled>0||ally.criticalUntil>0)
      injuredByTeam[ally.team].push(ally)
  }
  for(let team=0;team<2;team++){
    const injured=injuredByTeam[team];
    injured.sort((a,b)=>(a.hp/(a.stats?.hp||100))-(b.hp/(b.stats?.hp||100))||a.id-b.id);
    const claimed=new Set();
    for(const ally of injured){
      let enemy=null,threat=Infinity;
      for(const e of tanks)if(e.alive&&e.team!==team){
        const d=hypot(e.x-ally.x,e.z-ally.z);
        if(d<threat){threat=d;enemy=e}
      }
      if(ally!==me&&enemy&&threat<43)next.set(ally,{role:"retreat",ally,enemy});
      if(!enemy||threat>43)continue;
      let protector=null,distance=Infinity;
      for(const candidate of tanks){
        if(!candidate.alive||candidate.team!==team||candidate===ally||candidate===me||claimed.has(candidate))continue;
        if(candidate.hp/(candidate.stats?.hp||100)<.42||candidate.engineDisabled>0||candidate.trackDisabled>0)continue;
        const d=hypot(candidate.x-ally.x,candidate.z-ally.z);
        if(d<distance||(d===distance&&candidate.id<(protector?.id??Infinity))){distance=d;protector=candidate}
      }
      if(protector)claimed.add(protector);
      if(protector)next.set(protector,{role:"protect",ally,enemy})
    }
  }
  supportAssignments=next;
  supportAssignmentsAt=worldTime
}
function botSupportAssignment(t){
  // Одна общая оценка на всю команду, а не полный перебор союзников/врагов
  // отдельно для каждого бота в каждом кадре после первого повреждения.
  if(worldTime<supportAssignmentsAt||worldTime-supportAssignmentsAt>=.42)refreshSupportAssignments();
  return supportAssignments.get(t)||null
}
function botRetreatPoint(t,enemy){
  const covered=botCoverPoint(t,enemy);
  if(covered)return covered;
  const localSolids=solids.filter(o=>hypot(o.x-t.x,o.z-t.z)<=75+(o.box?hypot(o.w,o.d):o.r));
  const away=bearing(enemy.x,enemy.z,t.x,t.z);
  let best=null,bestScore=Infinity;
  for(const offset of [0,-.38,.38,-.76,.76,1.15,-1.15]){
    for(const distance of [15,20,25]){
      const angle=away+offset,x=t.x+sin(angle)*distance,z=t.z-cos(angle)*distance;
      if(blocked(x,z,2.2,localSolids)||botPositionPenalty(t,x,z)>=30)continue;
      const enemyDistance=hypot(x-enemy.x,z-enemy.z);
      const exposed=clearLine({x,z},enemy,0,1.9,localSolids);
      const score=-enemyDistance+(exposed?8:0)+distance*.12+botPositionPenalty(t,x,z);
      if(score<bestScore){best={x,z};bestScore=score}
    }
  }
  return best
}
function botGuardPoint(t,ally,enemy){
  const dx=enemy.x-ally.x,dz=enemy.z-ally.z,len=hypot(dx,dz)||1;
  const ux=dx/len,uz=dz/len;
  const localSolids=solids.filter(o=>hypot(o.x-ally.x,o.z-ally.z)<=16+(o.box?hypot(o.w,o.d):o.r));
  let best=null,bestScore=Infinity;
  for(const distance of [5.5,8,10]){
    for(const side of [0,-.32,.32]){
      const x=ally.x+ux*distance+(-uz)*side*5;
      const z=ally.z+uz*distance+ux*side*5;
      if(blocked(x,z,2.2,localSolids)||botPositionPenalty(t,x,z)>=30)continue;
      const enemyDistance=hypot(x-enemy.x,z-enemy.z);
      const allyDistance=hypot(x-ally.x,z-ally.z);
      const score=hypot(x-t.x,z-t.z)+abs(allyDistance-7)*.8+(enemyDistance>len?5:0);
      if(score<bestScore){best={x,z};bestScore=score}
    }
  }
  return best
}
function botFlankPoint(t,other){
  if(!t.flankSide)return null;
  const angle=(other.body||0)+t.flankSide*PI/2;
  for(const distance of [19,15,23]){
    const x=other.x+sin(angle)*distance,z=other.z-cos(angle)*distance;
    if(blocked(x,z,2.2)||botPositionPenalty(t,x,z)>=30)continue;
    return {x,z,side:t.flankSide}
  }
  return null
}
function botCoverPoint(t,other){
  let best=null,bestScore=Infinity;
  // Один линейный проход собирает локальный набор препятствий для всей оценки.
  // Все точки поиска лежат в пределах 34 м от танка, а линия видимости — не длиннее 48 м.
  // Радиус 86 м гарантированно включает весь коридор проверки и габариты препятствий.
  const localSolids=solids.filter(o=>hypot(o.x-t.x,o.z-t.z)<=86+(o.box?hypot(o.w,o.d):o.r));
  for(const o of localSolids){
    /* Укрытия далеко от танка не могут быть достижимы в пределах поиска. */
    if(o.brk||o.h<1.9||hypot(o.x-t.x,o.z-t.z)>38+(o.box?hypot(o.w,o.d):o.r))continue;
    for(let i=0;i<16;i++){
      const a=i*TAU/16,dx=sin(a),dz=-cos(a);
      const support=o.box?abs(dx)*o.w+abs(dz)*o.d:o.r;
      const distance=support+2.45;
      const x=o.x+dx*distance,z=o.z+dz*distance;
      // Дешёвые дистанционные фильтры выполняются до глобальных проверок препятствий.
      const travel=hypot(x-t.x,z-t.z),targetDistance=hypot(x-other.x,z-other.z);
      if(travel>34||targetDistance<8||targetDistance>48)continue;
      if(blocked(x,z,2.12,localSolids)||clearLine({x,z},other,0,1.9,localSolids))continue;
      const score=travel+targetDistance*.12+botPositionPenalty(t,x,z);
      if(score<bestScore){best={x,z};bestScore=score}
    }
  }
  return best
}
function botRepositionPoint(t,other){
  const covered=botCoverPoint(t,other);
  if(covered)return covered;
  const localSolids=solids.filter(o=>hypot(o.x-t.x,o.z-t.z)<=60+(o.box?hypot(o.w,o.d):o.r));
  let best=null,bestScore=Infinity;
  for(let i=0;i<16;i++){
    const a=i*TAU/16,x=t.x+sin(a)*10.5,z=t.z-cos(a)*10.5;
    if(blocked(x,z,2.2,localSolids))continue;
    const targetDistance=hypot(x-other.x,z-other.z);
    if(targetDistance<8||targetDistance>42)continue;
    const exposed=clearLine({x,z},other,0,1.9,localSolids);
    const score=10.5+(exposed?15:0)+abs(targetDistance-22)*.16+botPositionPenalty(t,x,z);
    if(score<bestScore){best={x,z};bestScore=score}
  }
  return best
}
function stepBot(t,dt){
  t.think-=dt;t.pathTime-=dt;t.wander-=dt;
  if(t.think<=0||!t.target||!t.target.alive){
    let best=Infinity,target=null;
    for(let other of tanks){
      if(other.team===t.team||!other.alive)continue;
      let d=hypot(other.x-t.x,other.z-t.z);
      let visible=clearLine(t,other,0,1.9);
      const q=botTargetScore(t,other,d,visible);
      if(q<best){target=other;best=q}
    }
    t.target=target;t.think=range(.27,.56)
  }
  if(!t.target){t.speed=lerp(t.speed,0,dt*4);return}
  const other=t.target,d=hypot(other.x-t.x,other.z-t.z),direct=clearLine(t,other,0,1.9);
  const lead=direct?Math.min(1.25,d/(t.stats?.shellSpeed||43)):0;
  const targetAngle=bearing(t.x,t.z,other.x+other.vx*lead,other.z+other.vz*lead);
  const weakPoint=botWeakAimPoint(t,other);
  weakPoint.x+=other.vx*lead;weakPoint.z+=other.vz*lead;
  const aimClear=clearLine(t,weakPoint,0,1.9);
  const gunTargetAngle=aimClear?bearing(t.x,t.z,weakPoint.x,weakPoint.z):targetAngle;
  if(t.turretDisabled<=0)t.gun=turn(t.gun,gunTargetAngle,dt*1.34);
  if(aimClear&&d<57&&abs(wrap(t.gun-gunTargetAngle))<.085&&t.cd<=0&&other.inv<=.1)shoot(t,other);
  if(t.wander<=0){t.side=rand()<.56?-t.side:t.side;t.wander=range(2.1,4.8)}
  let moveAngle=targetAngle,want=0,navigationActive=false;
  t.coverTime=(t.coverTime||0)-dt;
  if(t.coverTarget!==other||t.coverTime<=0){
    t.coverTarget=other;
    t.coverPoint=direct&&t.hp/(t.stats?.hp||100)<.62?botCoverPoint(t,other):null;
    t.coverTime=.78
  }
  const coverDistance=t.coverPoint?hypot(t.x-t.coverPoint.x,t.z-t.coverPoint.z):0;
  const repositionDistance=t.repositionPoint?hypot(t.x-t.repositionPoint.x,t.z-t.repositionPoint.z):0;
  const repositionActive=t.repositionTarget===other&&t.repositionUntil>worldTime&&t.repositionPoint&&repositionDistance>2.6;
  if(t.repositionTarget===other&&(!repositionActive)){
    t.repositionPoint=null;t.repositionTarget=null;t.repositionUntil=0;
  }
  const groundClear=clearLine(t,other,1.91,0);
  const support=botSupportAssignment(t);
  const supportAlly=support?.role==="retreat"?t:support?.ally||null;
  const supportRole=support?.role||null,supportEnemy=support?.enemy||null;
  if(t.supportRole!==supportRole||t.supportAlly!==supportAlly){
    t.supportRole=supportRole;t.supportAlly=supportAlly;t.supportEnemy=supportEnemy;
    t.supportPoint=null;t.supportPointTime=0;t.waypoint=null;t.pathTime=0
  }
  // Выбор укрытия/точки прикрытия — тяжёлая операция с проверкой препятствий.
  // Не пересчитываем её каждый кадр: позиции обновляются раз в 0.9 секунды.
  if(support&&(t.supportPointTime<=worldTime||t.supportEnemy!==supportEnemy)){
    t.supportPoint=support.role==="retreat"?botRetreatPoint(t,support.enemy):
      support.role==="protect"?botGuardPoint(t,support.ally,support.enemy):null;
    t.supportEnemy=supportEnemy;t.supportPointTime=worldTime+.9
  }else if(!support){
    t.supportPoint=null;t.supportEnemy=null;t.supportPointTime=0
  }
  const supportPoint=t.supportPoint;

  t.flankTime=(t.flankTime||0)-dt;
  if(t.flankTarget!==other||t.flankTime<=0){
    t.flankTarget=other;
    t.flankPoint=botFlankPoint(t,other);
    t.flankTime=1.15
  }
  const flankDistance=t.flankPoint?hypot(t.x-t.flankPoint.x,t.z-t.flankPoint.z):0;
  if(support&&supportPoint){
    if(t.pathTime<=0||!t.waypoint||hypot(t.x-t.waypoint.x,t.z-t.waypoint.z)<1.8){
      t.waypoint=route(t,supportPoint);t.pathTime=range(.34,.58)
    }
    if(t.waypoint&&hypot(t.x-t.waypoint.x,t.z-t.waypoint.z)>1.8)
      moveAngle=bearing(t.x,t.z,t.waypoint.x,t.waypoint.z);
    else moveAngle=bearing(t.x,t.z,supportPoint.x,supportPoint.z);
    want=support.role==="retreat"?5.35:4.65;navigationActive=true
  }else if(support?.role==="retreat"){
    moveAngle=bearing(t.x,t.z,support.enemy.x,support.enemy.z)+PI;want=4.8
  }else if(repositionActive){
    if(t.pathTime<=0||!t.waypoint||hypot(t.x-t.waypoint.x,t.z-t.waypoint.z)<1.8){
      t.waypoint=route(t,t.repositionPoint);t.pathTime=range(.36,.64)
    }
    if(t.waypoint&&hypot(t.x-t.waypoint.x,t.z-t.waypoint.z)>1.8)
      moveAngle=bearing(t.x,t.z,t.waypoint.x,t.waypoint.z);
    else moveAngle=bearing(t.x,t.z,t.repositionPoint.x,t.repositionPoint.z);
    want=5.1;navigationActive=true
  }else if(t.coverPoint&&coverDistance>2.8){
    if(t.pathTime<=0||!t.waypoint||hypot(t.x-t.waypoint.x,t.z-t.waypoint.z)<1.8){
      t.waypoint=route(t,t.coverPoint);t.pathTime=range(.49,.83)
    }
    if(t.waypoint&&hypot(t.x-t.waypoint.x,t.z-t.waypoint.z)>1.8)
      moveAngle=bearing(t.x,t.z,t.waypoint.x,t.waypoint.z);
    else moveAngle=bearing(t.x,t.z,t.coverPoint.x,t.coverPoint.z);
    want=4.8;navigationActive=true
  }else if(!groundClear){
    if(t.pathTime<=0||!t.waypoint||hypot(t.x-t.waypoint.x,t.z-t.waypoint.z)<1.8){
      t.waypoint=route(t,other);t.pathTime=range(.49,.83)
    }
    if(t.waypoint&&hypot(t.x-t.waypoint.x,t.z-t.waypoint.z)>1.8){
      moveAngle=bearing(t.x,t.z,t.waypoint.x,t.waypoint.z)
    }else{
      /* Локальный обход остаётся последним резервом, если граф не дал waypoint. */
      const bestAngle=botEscapeAngle(t,targetAngle);
      if(bestAngle===null){t.side*=-1;moveAngle=targetAngle+t.side*1.35}
      else moveAngle=bestAngle
    }
    want=range(4.7,5.7);navigationActive=true
  }else if(t.flankPoint&&d>23&&flankDistance>3.5){
    if(t.pathTime<=0||!t.waypoint||hypot(t.x-t.waypoint.x,t.z-t.waypoint.z)<1.8){
      t.waypoint=route(t,t.flankPoint);t.pathTime=range(.42,.7)
    }
    if(t.waypoint&&hypot(t.x-t.waypoint.x,t.z-t.waypoint.z)>1.8)
      moveAngle=bearing(t.x,t.z,t.waypoint.x,t.waypoint.z);
    else moveAngle=bearing(t.x,t.z,t.flankPoint.x,t.flankPoint.z);
    want=4.9;navigationActive=true
  }else if(d>30){
    moveAngle=targetAngle;want=range(4.7,5.7)
  }else if(d<11){
    moveAngle=targetAngle+.38*t.side;want=-3.4
  }else{
    moveAngle=targetAngle+t.side*(1.11+.34*sin(worldTime*.45+t.phase));
    want=2.28+1.32*sin(worldTime*.74+t.phase);
    const tx=t.x+sin(moveAngle)*4.6,tz=t.z-cos(moveAngle)*4.6;
    if(blocked(tx,tz,2.15)){t.side*=-1;moveAngle=targetAngle+t.side*.85;want=1.5}
  }
  /* Классовая тактика не имеет права отменять маршрут вокруг препятствия. */
  if(!navigationActive){
    if(t.tankClass==="light"&&d>13){
      moveAngle=targetAngle+t.side*(direct?.92:1.28);want=Math.max(want,5.25)
    }else if(t.tankClass==="heavy"&&d>15&&direct){
      moveAngle=targetAngle+t.side*.24;want=Math.max(want,4.35)
    }else if(t.tankClass==="sniper"&&direct){
      if(d<23){moveAngle=targetAngle+PI+t.side*.24;want=-2.65}
      else if(d>39){moveAngle=targetAngle;want=Math.max(want,3.8)}
      else{moveAngle=targetAngle+t.side*.72;want=1.05}
    }
  }
  const moved=hypot(t.x-(t.aiX??t.x),t.z-(t.aiZ??t.z));
  t.stuck=moved<.16&&abs(t.speed)>1.05?t.stuck+dt:Math.max(0,t.stuck-dt*1.8);
  t.aiX=t.x;t.aiZ=t.z;
  if(t.stuck>1.05){
    t.side*=-1;t.waypoint=null;t.pathTime=0;
    const escape=botEscapeAngle(t,targetAngle);
    moveAngle=escape===null?targetAngle+t.side*1.55:escape;
    want=4.4;t.stuck=0
  }
  t.body=turn(t.body,moveAngle,dt*1.56);
  if(t.engineDisabled>0||t.trackDisabled>0)want=0;
  want*=((t.stats?.botSpeed||5.2)/5.2);
  t.speed=lerp(t.speed,want*Math.max(.16,cos(wrap(moveAngle-t.body))),1-Math.exp(-dt*3.15));
  const grade=(terrainHeightAt(t.x+sin(t.body),t.z-cos(t.body))-terrainHeightAt(t.x,t.z));
  t.speed*=clamp(1-grade*.62,.78,1.08);
  t.x+=sin(t.body)*t.speed*dt;t.z-=cos(t.body)*t.speed*dt
}
function simulate(dt){
  worldTime+=dt;remaining=Math.max(0,remaining-dt);
  if(remaining<=0){endMatch();return}
  shake=Math.max(0,shake-dt);hurt=Math.max(0,hurt-dt*1.5);hitMarker=Math.max(0,hitMarker-dt);killMarker=Math.max(0,killMarker-dt);flash=Math.max(0,flash-dt);
  for(let t of tanks){
    if(!t.alive){
      t.dead-=dt;if(t.dead<=0)respawnTank(t);continue
    }
    t.cd=Math.max(0,t.cd-dt);t.recoil=Math.max(0,t.recoil-dt*3.65);t.flash=Math.max(0,t.flash-dt);t.inv=Math.max(0,t.inv-dt);
    t.engineDisabled=Math.max(0,t.engineDisabled-dt);t.trackDisabled=Math.max(0,t.trackDisabled-dt);
    t.turretDisabled=Math.max(0,t.turretDisabled-dt);t.criticalUntil=Math.max(0,t.criticalUntil-dt);
    emitDamageEffects(t,dt);
    const maxHp=t.stats?.hp||100;
    if(worldTime-t.lastHit>8.5&&t.hp<maxHp)t.hp=Math.min(maxHp,t.hp+dt*(t===me?3.3:1.26));
    let ox=t.x,oz=t.z;
    const humanContext=playerContexts.find(player=>player.tank===t);
    if(humanContext)stepPlayer(dt,humanContext);else stepBot(t,dt);
    pushOut(t);
    if(isWaterAt(t.x,t.z)){t.x=ox;t.z=oz;t.speed=0}
    t.vx=(t.x-ox)/dt;t.vz=(t.z-oz)/dt;
    t.dust-=dt;
    if(t.dust<0&&abs(t.speed)>2.8){dust(t);t.dust=.24}
    if(t.hp<30){
      t.criticalFx=(t.criticalFx||0)+dt;
      if(t.criticalFx>=.9){t.criticalFx%=.9;addParticle({x:t.x,y:3.1,z:t.z,vx:range(-.4,.4),vz:range(-.4,.4),vy:range(.9,1.7),age:0,life:1.4,size:.46,c:0x515860,smoke:true,rot:rand()*TAU},.5)}
    }else t.criticalFx=0
  }
  for(let i=0;i<tanks.length;i++){
    let a=tanks[i];if(!a.alive)continue;
    for(let j=i+1;j<tanks.length;j++){
      let b=tanks[j];if(!b.alive)continue;
      let x=a.x-b.x,z=a.z-b.z,d=hypot(x,z)||.001;
      if(d<4.05){
        let k=(4.05-d)*.5/d;
        a.x+=x*k;a.z+=z*k;b.x-=x*k;b.z-=z*k;pushOut(a);pushOut(b)
      }
    }
  }
  stepShots(dt);
  for(const player of playerContexts)player.input.fire.queued=Math.max(0,player.input.fire.queued-dt);
  for(let i=particles.length-1;i>=0;i--){
    let p=particles[i];p.age+=dt;
    if(p.age>=p.life){particles[i]=particles[particles.length-1];particles.pop();continue}
    p.x+=p.vx*dt;p.z+=p.vz*dt;p.y+=p.vy*dt;
    if(!p.smoke)p.vy-=dt*10.8;
    else{p.vx*=1-dt*1.9;p.vz*=1-dt*1.9}
    if(p.y<.01)p.y=.01
  }
  for(const player of playerContexts)for(let i=player.floaters.length-1;i>=0;i--){
    const floater=player.floaters[i];floater.age+=dt;floater.y+=dt*1.5;if(floater.age>floater.life)player.floaters.splice(i,1)
  }
  for(let i=feed.length-1;i>=0;i--)if(feed[i].time<worldTime){feed[i].item.remove();feed.splice(i,1)}
}
function currentCamera(player=primaryPlayerContext,viewport=null){
  const t=player?.tank||me,camState=player?.camera||{};
  const vp=normalizeViewport(viewport),aspect=vp.width/vp.height;
  const camLook=camState.look||0;
  const yawOffset=camState.yawOffset||0;
  const pitchOffset=camState.pitchOffset||0;
  if(editorPreview)return makeCamera([editorCamera.x,editorCamera.y,editorCamera.z],editorCamera.yaw,editorCamera.pitch,false,.554*clamp(Math.pow(1.18/aspect,.63),1,1.92),vp);
  if(mode===0){
    let extent=clamp(22.8*Math.pow(1.25/aspect,.32),20.5,36.5);
    let halfX=extent*aspect;
    let x=halfX>=HALF?0:clamp(t.x,-HALF+halfX,HALF-halfX);
    let z=clamp(t.z,-HALF+extent,HALF-extent);
    return makeCamera([x,100,z],0,-PI/2,true,extent,vp)
  }
  let yaw=t.gun+yawOffset,pitch=-.058+camLook+pitchOffset;
  let tangent=.554*clamp(Math.pow(1.18/aspect,.63),1,1.92)*(mode===2&&camState.opticActive?.42:1);
  let bob=abs(t.speed)/9;
  if(state==="menu"||!started){pitch+=sin(realTime*.75)*.0014}
  if(t.alive){
    pitch+=shake*sin(realTime*84)*.032+t.recoil*.014;
    yaw+=shake*sin(realTime*101)*.027
  }
  if(mode===1||!t.alive){
    let d=13.4;
    if(!t.alive){d=13.3;yaw=t.gun+(3.6-t.dead)*.12}
    const ray=rayObstacles(t.x,t.z,-sin(yaw),cos(yaw),d+.5,.25,5.1);
    d=clamp(ray-.5,5.1,d);
    let y=terrainHeightAt(t.x,t.z)+(t.alive?3.06+d*.306:9);
    let p=-Math.atan2(y-1.38,d+17)+camLook*.66+pitchOffset;
    if(d<10)p-=.022*(10-d);
    return makeCamera([t.x-sin(yaw)*d,y+bob*.045*sin(worldTime*10),t.z+cos(yaw)*d],yaw,p,false,tangent,vp)
  }
  return makeCamera([t.x,terrainHeightAt(t.x,t.z)+3.18+bob*.066*sin(worldTime*12.8),t.z],yaw,pitch,false,tangent,vp)
}
function shotModel(x,y,z,angle,dy){
  const c=cos(angle),s=sin(angle),p=Math.atan(dy),cp=cos(p),sp=sin(p);
  return new Float32Array([c,0,s,0,-s*sp,cp,c*sp,0,-s*cp,-sp,c*cp,0,x,y,z,1])
}
function renderWorld(stamp,player=primaryPlayerContext,viewport=null){
  camera=currentCamera(player,viewport);
  let sky=[],batches=[],hands=[],handCam=null;
  function batch(mesh,mat=ID,kind=0,paint=WHITE,cast=false,hide=false){return {mesh,mat,kind,paint,cast,hide}}
  if(!camera.ortho){
    const center=model(camera.e[0],camera.e[1],camera.e[2]);
    sky.push(batch(scene.dome,center,1),batch(scene.clouds,model(camera.e[0]+sin(realTime*.012)*4,camera.e[1],camera.e[2]),1),batch(scene.mountains,center,1))
  }
  batches.push(batch(scene.ground),batch(scene.shore),batch(scene.water),batch(scene.bridges),batch(scene.hills),batch(scene.props,ID,0,WHITE,true));
  if(breakableBatchDirty){
    let total=0,shadowTotal=0;
    for(const o of brk)if(o.alive&&o.mesh){total+=o.mesh.data.length;if(o.shadow)shadowTotal+=o.shadow.data.length}
    const data=new Float32Array(total),shadowData=new Float32Array(shadowTotal);
    let offset=0,shadowOffset=0;
    for(const o of brk)if(o.alive&&o.mesh){
      data.set(o.mesh.data,offset);offset+=o.mesh.data.length;
      if(o.shadow){shadowData.set(o.shadow.data,shadowOffset);shadowOffset+=o.shadow.data.length}
    }
    if(!scene.breakables)scene.breakables={buffer:null,_version:0};
    scene.breakables.data=data;scene.breakables.count=total/9;scene.breakables._version++;
    if(!scene.breakableShadows)scene.breakableShadows={buffer:null,_version:0};
    scene.breakableShadows.data=shadowData;scene.breakableShadows.count=shadowTotal/9;scene.breakableShadows._version++;
    breakableBatchDirty=false
  }
  if(scene.breakables&&scene.breakables.count)batches.push(batch(scene.breakables,ID,0,WHITE,false));
  if(!camera.ortho||!engine.software)batches.push(batch(scene.details));
  for(let f of flags)batches.push(batch(scene.flag[f.team],model(f.x,f.y,f.z,sin(realTime*1.7+f.x)*.089),0,WHITE,false));
  if(scene.breakableShadows&&scene.breakableShadows.count)batches.push(batch(scene.breakableShadows,ID,4));
  batches.push(batch(scene.ambient,ID,4));
  if(!editorPreview){
  for(let t of tanks)if(t.alive)batches.push(batch(scene.tankAO,model(t.x,terrainHeightAt(t.x,t.z),t.z,t.body,t.stats?.scale||1),4));
  for(let t of tanks){
    if(!t.alive)continue;
    const mesh=scene.tanks[t===player?.tank?2:t.team];
    let hide=t===player?.tank&&mode===2;
    let c=t.flash>0?[1.82,1.41,1.31]:t.inv>0&&started?[1.03,1.13,1.17]:WHITE;
    const recoil=t.recoil*.47;
    batches.push(batch(mesh.body,model(t.x,terrainHeightAt(t.x,t.z),t.z,t.body,t.stats?.scale||1),0,c,true,hide));
    batches.push(batch(mesh.turret,model(t.x,terrainHeightAt(t.x,t.z),t.z,t.gun,t.stats?.scale||1),0,c,true,hide));
    batches.push(batch(mesh.barrel,model(t.x-sin(t.gun)*recoil,terrainHeightAt(t.x,t.z),t.z+cos(t.gun)*recoil,t.gun,t.stats?.scale||1),0,c,true,hide))
  }
  for(let b of shots){
    batches.push(batch(scene.shot,shotModel(b.x,b.y,b.z,b.angle,b.dy),3))
  }
  // Собираем все видимые частицы в два заранее выделенных CPU/GPU буфера.
  const smokeMesh=scene.particleSmoke,sparkMesh=scene.particleSparks,base=scene.particle.data;
  let smokeCount=0,sparkCount=0;
  for(let p of particles){
    const screen=project(p.x,p.y,p.z),clip=camera.viewport||{x:0,y:0,width:W,height:H};
    if(!screen||screen.x<clip.x-24||screen.x>clip.x+clip.width+24||screen.y<clip.y-24||screen.y>clip.y+clip.height+24)continue;
    const f=p.age/p.life,size=p.size*(p.smoke?(1-f)*(.8+f*2.4):1-f*.9);
    const angle=p.rot+p.age*3,c=cos(angle),sn=sin(angle),tintColor=rgb(p.c);
    const target=p.smoke?smokeMesh:sparkMesh,offset=p.smoke?smokeCount:sparkCount;
    for(let i=0;i<base.length;i+=9){
      const x=base[i]*size,z=base[i+2]*size,y=base[i+1]*size;
      target.data[offset+i]=p.x+c*x-sn*z;
      target.data[offset+i+1]=p.y+y;
      target.data[offset+i+2]=p.z+sn*x+c*z;
      const nx=base[i+3],nz=base[i+5];
      target.data[offset+i+3]=c*nx-sn*nz;
      target.data[offset+i+4]=base[i+4];
      target.data[offset+i+5]=sn*nx+c*nz;
      target.data[offset+i+6]=base[i+6]*tintColor[0];
      target.data[offset+i+7]=base[i+7]*tintColor[1];
      target.data[offset+i+8]=base[i+8]*tintColor[2]
    }
    if(p.smoke)smokeCount+=base.length;else sparkCount+=base.length
  }
  smokeMesh.count=smokeCount/9;sparkMesh.count=sparkCount/9;
  if(smokeCount){smokeMesh._version++;batches.push(batch(smokeMesh,ID,2))}
  if(sparkCount){sparkMesh._version++;batches.push(batch(sparkMesh,ID,3))}
  if(mode===2&&player?.tank?.alive){
    let vel=abs(player.tank.speed)/9,rf=player.tank.recoil;
    let dY=vel*sin(worldTime*12.8)*.012+sin(realTime*1.2)*.0025;
    let dX=vel*sin(worldTime*6.4)*.016;
    handCam=makeCamera([0,0,0],0,0,false,.554,camera.viewport);
    hands.push(batch(scene.deck,model(dX,dY,0),2));
    hands.push(batch(scene.fpGun,model(dX*.65,dY*.72+rf*.012,rf*.33),2))
  }
  }
  engine.render(camera,sky,batches,hands,handCam,stamp,shadowDirty,camera.viewport);
  shadowDirty=false
}
/* Проекционные метки команд и прицел. */
function shadowText(g,text,x,y,col,size,weight=800){
  g.font=weight+" "+size+"px Arial, sans-serif";g.textAlign="center";g.textBaseline="middle";
  g.lineJoin="round";g.strokeStyle="#0b1c2ca8";g.lineWidth=Math.max(2.6,size*.22);
  g.strokeText(text,x,y);g.fillStyle=col;g.fillText(text,x,y)
}
function drawMarker(t,player=primaryPlayerContext){
  const viewer=player?.tank||me,vp=normalizeViewport(camera?.viewport);
  if(!t.alive||t===viewer)return;
  let d=hypot(t.x-viewer.x,t.z-viewer.z);
  if(!camera.ortho&&(d>71||!clearLine({x:camera.e[0],z:camera.e[2]},t,0,3.12)))return;
  const p=project(t.x,terrainHeightAt(t.x,t.z)+3.68,t.z);
  if(!p||p.x<vp.x+15||p.x>vp.x+vp.width-15||p.y<vp.y||p.y>vp.y+vp.height+10)return;
  const scaleFactor=clamp(Math.min(vp.width,vp.height)/815,.71,1.36);
  let s=scaleFactor,x=p.x,y=p.y;
  const ally=t.team===0;
  if(camera.ortho)y-=p.k*2.62+5*s;
  let scale=clamp(1.14-d*.006,.71,1.03)*s;
  let width=(camera.ortho?50:70)*scale,hh=Math.max(4,5.6*scale);
  if(camera.ortho&&p.k<9)width=37*s;
  ctx.save();
  ctx.shadowColor="#07191e99";ctx.shadowBlur=4;ctx.shadowOffsetY=2;
  rounded(ctx,x-width/2-1.8,y-1.8,width+3.6,hh+3.6,2.9);ctx.fillStyle="#13232bd9";ctx.fill();
  ctx.shadowColor="transparent";
  rounded(ctx,x-width/2,y,width*clamp(t.hp/100,0,1),hh,1.6);ctx.fillStyle=ally?"#42adff":"#ff4d48";ctx.fill();
  ctx.fillStyle="#ffffff55";ctx.fillRect(x-width/2+.7,y+.3,Math.max(0,width*t.hp/100-1.4),1);
  if(camera.ortho&&p.k<9){ctx.restore();return}
  let label=ally?t.name:Math.round(d)+" м";
  let size=Math.max(11,15*scale);
  ctx.font="bold "+size+"px Arial";let textWidth=ctx.measureText(label).width;
  let mx=x-textWidth/2-4.7*scale,my=y-13.2*scale,r=7.2*scale;
  ctx.lineJoin="round";ctx.strokeStyle="#fff";ctx.lineWidth=1.6*scale;
  ctx.fillStyle=ally?"#27a3ff":"#ff3e3e";
  ctx.shadowColor="#091d2caa";ctx.shadowBlur=3;ctx.shadowOffsetY=1.5;
  ctx.beginPath();
  if(ally){ctx.moveTo(mx-r*1.12,my-r*.72);ctx.lineTo(mx+r*1.12,my-r*.72);ctx.lineTo(mx,my+r)}
  else{ctx.moveTo(mx,my-r*1.15);ctx.lineTo(mx+r*1.15,my);ctx.lineTo(mx,my+r*1.15);ctx.lineTo(mx-r*1.15,my)}
  ctx.closePath();ctx.fill();ctx.stroke();
  ctx.shadowBlur=0;ctx.shadowOffsetY=0;
  shadowText(ctx,label,x+8.7*scale,my+.5,"#fff",size);
  ctx.restore()
}
function crosshair(x,y,player=primaryPlayerContext,viewport=null){
  const tank=player?.tank||me,hud=player?.hud||{};
  const vp=normalizeViewport(viewport||camera?.viewport);
  let s=clamp(Math.min(vp.width,vp.height)/815,.71,1.36);
  if(mode===0)s*=.72;
  let r=23.2*s+tank.recoil*7;
  let c=getAimTarget(player)?"#ff7060":"#fff";
  ctx.save();ctx.translate(x,y);ctx.lineCap="round";ctx.lineJoin="round";
  ctx.shadowColor="#081c29bc";ctx.shadowBlur=3.5;ctx.shadowOffsetY=1;
  ctx.strokeStyle=c;ctx.lineWidth=2.25*s;
  for(let i=0;i<4;i++){
    let a=i*PI/2;
    ctx.beginPath();ctx.arc(0,0,r,a+.19,a+PI/2-.19);ctx.stroke();
    ctx.beginPath();ctx.moveTo(cos(a)*(r-4.5*s),sin(a)*(r-4.5*s));ctx.lineTo(cos(a)*(r+10*s),sin(a)*(r+10*s));ctx.stroke()
  }
  if(mode!==0){
    ctx.lineWidth=1.5*s;
    for(let i of [-1,1]){
      for(let j=0;j<3;j++){
        let xx=i*(r+(17+j*8)*s),l=(j===1?4:2.7)*s;
        ctx.beginPath();ctx.moveTo(xx,-l);ctx.lineTo(xx,l);ctx.stroke()
      }
      ctx.beginPath();ctx.moveTo(i*(r+39*s),0);ctx.lineTo(i*(r+49*s),0);ctx.stroke()
    }
  }
  ctx.beginPath();ctx.arc(0,0,3.1*s,0,TAU);ctx.fillStyle=getAimTarget(player)?"#ff5548":"#ffda37";ctx.fill();ctx.strokeStyle="#1a2733bb";ctx.lineWidth=1.15*s;ctx.stroke();
  if(tank.cd>0){
    ctx.beginPath();ctx.arc(0,0,r+5.6*s,-PI/2,-PI/2+TAU*clamp(1-tank.cd/RELOAD,0,1));
    ctx.strokeStyle="#ffcf2c";ctx.lineWidth=3.2*s;ctx.stroke()
  }
  if(hud.hitMarker>0||hud.killMarker>0){
    ctx.strokeStyle=hud.killMarker>0?"#ff5749":"#fff";
    ctx.lineWidth=3*s;
    for(let i=0;i<4;i++){
      let a=PI/4+i*PI/2;
      ctx.beginPath();ctx.moveTo(cos(a)*8*s,sin(a)*8*s);ctx.lineTo(cos(a)*17*s,sin(a)*17*s);ctx.stroke()
    }
  }
  ctx.restore()
}
function drawEffects(player=primaryPlayerContext,viewport=null){
  const tank=player?.tank||me,hud=player?.hud||{},camState=player?.camera||{},playerPointer=player?.input?.pointer||pointer;
  /* Каждый 2D pass очищает и рисует только внутри своей логической области.
     Это не даёт эффектам одного игрока стирать соседний viewport. */
  const vp=normalizeViewport(viewport||camera?.viewport);
  ctx.save();ctx.beginPath();ctx.rect(vp.x,vp.y,vp.width,vp.height);ctx.clip();
  ctx.clearRect(vp.x,vp.y,vp.width,vp.height);
  if(mode===0&&tank.alive){
    const p=project(tank.x,0,tank.z);
    ctx.save();ctx.translate(p.x,p.y);
    ctx.strokeStyle="#ffdb4b";ctx.lineWidth=2.5;ctx.shadowColor="#10232b";ctx.shadowBlur=4;
    ctx.beginPath();ctx.arc(0,0,p.k*3,0,TAU);ctx.stroke();
    ctx.rotate(tank.gun);ctx.setLineDash([7,7]);ctx.strokeStyle="#fff9c5ad";ctx.lineWidth=1.7;
    ctx.beginPath();ctx.moveTo(0,-p.k*5.3);ctx.lineTo(0,-p.k*15);ctx.stroke();ctx.restore()
  }
  const sorted=tanks.slice().sort((a,b)=>hypot(b.x-tank.x,b.z-tank.z)-hypot(a.x-tank.x,a.z-tank.z));
  const viewportScale=clamp(Math.min(vp.width,vp.height)/815,.71,1.36);
  for(let t of sorted)drawMarker(t,player);
  for(let f of player?.floaters||[]){
    let p=project(f.x,f.y,f.z);if(!p)continue;
    ctx.save();ctx.globalAlpha=1-Math.pow(f.age/f.life,2);
    shadowText(ctx,f.text,p.x+26*viewportScale,p.y-(30+f.age*39)*viewportScale,"#ffdc55",22*viewportScale,900);
    ctx.restore()
  }
  const centerX=vp.x+vp.width/2,centerY=vp.y+vp.height/2,shortSide=Math.min(vp.width,vp.height);
  if(hud.flash>0&&mode===2){
    ctx.save();ctx.globalCompositeOperation="screen";
    let x=centerX,y=vp.y+vp.height*.63,r=vp.height*.176*(hud.flash/.114+.4);
    let grad=ctx.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,"#fffadb");grad.addColorStop(.19,"#ffc12ace");grad.addColorStop(.48,"#ff8f1a6b");grad.addColorStop(1,"#ff7d0800");
    ctx.fillStyle=grad;ctx.fillRect(x-r,y-r,r*2,r*2);
    ctx.restore()
  }
  if(hud.hurt>0){
    ctx.save();
    let g=ctx.createRadialGradient(centerX,centerY,shortSide*.19,centerX,centerY,hypot(vp.width,vp.height)*.53);
    g.addColorStop(0,"#d1191700");g.addColorStop(.6,"rgba(231,47,31,"+hud.hurt*.14+")");g.addColorStop(1,"rgba(244,42,24,"+hud.hurt*.76+")");
    ctx.fillStyle=g;ctx.fillRect(vp.x,vp.y,vp.width,vp.height);
    ctx.translate(centerX,centerY);ctx.rotate(hud.hurtAngle-(mode===0?0:tank.gun));
    ctx.globalAlpha=clamp(hud.hurt*2,0,1);ctx.strokeStyle="#ff4539";ctx.lineWidth=7*viewportScale;
    ctx.beginPath();ctx.arc(0,0,90*viewportScale,-PI/2-.42,-PI/2+.42);ctx.stroke();ctx.restore()
  }
  if(tank.alive&&!player?.camera?.independent){
    let x=centerX,y=centerY;
    if(mode===0){
      const p=project(tank.x,1.7,tank.z);
      if(playerPointer.valid){x=playerPointer.x;y=playerPointer.y}
      else{x=p.x+sin(tank.gun)*camera.scale*12;y=p.y-cos(tank.gun)*camera.scale*12}
    }
    crosshair(x,y,player,vp)
  }
  if(camState.opticActive&&mode===2&&tank.alive&&!camState.independent){
    const radius=shortSide*.39;
    ctx.save();ctx.fillStyle="#02070c9c";ctx.beginPath();ctx.rect(vp.x,vp.y,vp.width,vp.height);ctx.arc(centerX,centerY,radius,0,TAU,true);ctx.fill("evenodd");
    ctx.strokeStyle="#d8e6d5";ctx.lineWidth=Math.max(2,uiScale*2);ctx.beginPath();ctx.arc(centerX,centerY,radius,0,TAU);ctx.stroke();
    ctx.strokeStyle="#d8e6d588";ctx.lineWidth=1.2*uiScale;ctx.beginPath();ctx.moveTo(centerX-radius,centerY);ctx.lineTo(centerX+radius,centerY);ctx.moveTo(centerX,centerY-radius);ctx.lineTo(centerX,centerY+radius);ctx.stroke();
    ctx.fillStyle="#e7f2df";ctx.font="700 "+Math.round(12*uiScale)+"px Arial";ctx.textAlign="center";ctx.fillText("ОПТИКА · 2.4×",centerX,centerY+radius+22*uiScale);ctx.restore()
  }
  if(!tank.alive&&started){
    ctx.fillStyle="#07132158";ctx.fillRect(vp.x,vp.y,vp.width,vp.height)
  }
  ctx.restore()
}
/* Последовательные camera/render passes. Каждый игрок получает свой viewport,
   свою камеру и свой 2D overlay; одиночный режим сохраняет прежний путь. */
function renderPlayerViews(stamp){
  if(playerContexts.length===1){
    renderWorld(stamp);drawEffects();
    return
  }
  if(playerContexts.length!==2)throw new Error("Поддерживается не более двух локальных игроков");
  const viewports=splitScreenViewports(W,H);
  for(let i=0;i<2;i++){
    const player=playerContexts[i],viewport=viewports[i];
    renderWorld(stamp,player,viewport);
    drawEffects(player,viewport)
  }
}
let oldTimer="";
function updateHUD(force=false){
  if(!me)return;
  document.body.classList.toggle("local-duel",playerContexts.length>1);
  const sec=Math.ceil(remaining),tm=String(Math.floor(sec/60)).padStart(2,"0")+":"+String(sec%60).padStart(2,"0");
  if(tm!==oldTimer||force){oldTimer=tm;$("time").textContent=tm;$("time").classList.toggle("urgent",sec<=30)}
  if(force){$("blueScore").textContent=scores[0];$("redScore").textContent=scores[1]}
  for(const player of playerContexts){
    const tank=player.tank,els=player.hud.elements||attachPlayerHUD(player),cache=player.hud.cache||(player.hud.cache={});
    if(!tank||!els)continue;
    const maxHp=tank.stats?.hp||100,segment=maxHp/10,hp=clamp(Math.ceil(tank.hp),0,maxHp);
    if(force||hp!==cache.hp||maxHp!==cache.maxHp){
      cache.hp=hp;cache.maxHp=maxHp;els.hpValue.textContent=hp;els.hpMax.textContent="/ "+maxHp;
      els.status.classList.toggle("low",hp<=maxHp*.3&&hp>0);
      els.healthBars.forEach((bar,i)=>bar.style.width=clamp(hp-i*segment,0,segment)/segment*100+"%")
    }
    const speed=tank.alive?Math.round(abs(tank.speed)*3.6):0;
    if(force||speed!==cache.speed){cache.speed=speed;els.speed.textContent=speed}
    if(force||tank.kills!==cache.kills){cache.kills=tank.kills;els.killCount.textContent=tank.kills}
    const reload=tank.cd>0?(tank.cd.toFixed(1).replace(".",",")+" с"):"ГОТОВ";
    if(force||reload!==cache.reload){cache.reload=reload;els.reloadText.textContent=reload;els.reloadIcon.style.color=tank.cd>0?"#a5bac9":"#ffcf30"}
    els.respawn.hidden=tank.alive||!started||state==="end";
    if(!tank.alive)els.respawnTime.textContent=Math.ceil(tank.dead);
    if(realTime>player.hud.noticeUntil)els.notice.classList.remove("show");
    else if(els.notice.textContent!==player.hud.notice){els.notice.textContent=player.hud.notice;els.notice.classList.add("show")}
  }
}
/* Переключение HUD: управление и мобильные кнопки остаются доступны. */
let hudVisible=true;
function setHudVisible(visible){
  hudVisible=!!visible;
  document.body.classList.toggle("hud-hidden",!hudVisible);
  const button=$("hudToggleButton");
  if(button){
    const label=hudVisible?"Скрыть интерфейс":"Показать интерфейс";
    button.title=label;button.setAttribute("aria-label",label);button.setAttribute("aria-pressed",String(!hudVisible));
    $("hudToggleUse").setAttribute("href",hudVisible?"#i-eye-off":"#i-eye")
  }
}
/* Интерфейс, управление и состояния матча. */
function syncUI(){
  document.body.classList.toggle("touch",mobile);
  document.body.classList.toggle("playing",started);
  document.body.classList.toggle("gamepad-connected",padIdx>=0);
  $("intro").hidden=started;$("combatInfo").hidden=!started;
  $("pauseUse").setAttribute("href",started?"#i-pause":"#i-help");
  $("pauseButton").title=started?"Пауза (Esc)":"Управление";
  $("pauseButton").setAttribute("aria-label",$("pauseButton").title);
  $("soundUse").setAttribute("href",sound?"#i-sound":"#i-mute");$("soundButton").classList.toggle("off",!sound);
  $("soundButton").setAttribute("aria-label",sound?"Выключить звук":"Включить звук");
  view.style.cursor=state==="run"?(mode===0?"none":locked?"none":"crosshair"):"default";
  cameraButtons.forEach((b,i)=>{b.classList.toggle("active",i===mode);b.setAttribute("aria-pressed",String(i===mode))});
  const cameraState=primaryPlayerContext?.camera||{},opticActive=!!cameraState.opticActive,cameraLookActive=!!cameraState.independent;
  const opticButton=$("opticButton");if(opticButton){opticButton.disabled=mode!==2||cameraLookActive;opticButton.classList.toggle("active",opticActive&&mode===2);opticButton.setAttribute("aria-pressed",String(opticActive&&mode===2));opticButton.title=mode===2?"Оптика 2,4× (V)":"Оптика доступна в режиме от первого лица"}
  const cameraLookButton=$("cameraLookButton");if(cameraLookButton){cameraLookButton.disabled=mode===0;cameraLookButton.classList.toggle("active",cameraLookActive);cameraLookButton.setAttribute("aria-pressed",String(cameraLookActive));cameraLookButton.title=mode===0?"Обзор доступен в 3D и FPS":cameraLookActive?"Обзор камеры включён (B)":"Независимый обзор камеры (B)"}
  const aimPad=$("aimPad");if(aimPad){const label=cameraLookActive?"СВАЙП ДЛЯ ОБЗОРА КАМЕРЫ":"СВАЙП ДЛЯ ПОВОРОТА БАШНИ";aimPad.setAttribute("aria-label",label);const hint=aimPad.querySelector("span");if(hint)hint.textContent=label}
  updateMotor()
}
function tryLock(){
  if(mobile||mode===0||state!=="run"||!view.requestPointerLock||document.pointerLockElement)return;
  try{
    const p=view.requestPointerLock();if(p&&p.catch)p.catch(()=>{})
  }catch(e){}
}
function exitLock(){
  if(document.pointerLockElement&&document.exitPointerLock)try{document.exitPointerLock()}catch(e){}
}
function toggleCameraLook(force,player=primaryPlayerContext){
  if(mode===0||!player?.camera)return;
  const cam=player.camera;cam.independent=typeof force==="boolean"?force:!cam.independent;
  if(cam.independent)cam.opticActive=false;
  if(player===primaryPlayerContext)syncUI();
  soundFx("click")
}
function turnCameraLook(dx,dy,sensitivity=1,player=primaryPlayerContext){
  if(!player)return;
  const sx=sensitivity*CONTROL_SETTINGS.look*clamp(860/H,.8,1.44),cam=player.camera;
  cam.yawOffset=wrap((cam.yawOffset||0)+dx*.00281*sx);
  cam.pitchOffset=clamp((cam.pitchOffset||0)-dy*.00171*sx,-.48,.42);
  }
function turnPlayerCameraLook(player,dx,dy,sensitivity=1){
  turnCameraLook(dx,dy,sensitivity,player)
}
function turnPlayerLook(player,dx,dy,sensitivity=1){
  if(!player?.tank?.alive)return;
  const sx=sensitivity*CONTROL_SETTINGS.look*clamp(860/H,.8,1.44);
  player.camera.look=clamp((player.camera.look||0)-dy*.00171*sx,-.42,.48);
  player.tank.gun=wrap(player.tank.gun+dx*.00281*sx);
  if(player===primaryPlayerContext)look=player.camera.look
}
function toggleOptic(force,player=primaryPlayerContext){
  if(mode!==2||!player?.tank?.alive||!player.camera||player.camera.independent)return;
  player.camera.opticActive=typeof force==="boolean"?force:!player.camera.opticActive;
  shadowDirty=true;if(player===primaryPlayerContext)syncUI();soundFx("click")
}
function changeMode(next){
  if(next===mode)return;
  mode=next;look=0;
  for(const player of playerContexts){player.camera.independent=false;player.camera.opticActive=false;player.camera.yawOffset=0;player.camera.pitchOffset=0;player.camera.look=0}
  pointer.valid=false;shadowDirty=true;
  if(mode===0)exitLock();
  else if(state==="run"&&!mobile)tryLock();
  syncUI();soundFx("click")
}


function generateRandomArena(half,seedOverride){
  // Явный seed нужен для воспроизводимой диагностики генератора и регрессионных тестов.
  const themeIndexForMapType=type=>({village:0,mixed:3,forest:4,city:5,industrial:6,desert:2,snow:1})[type]??0;
  const seedValue=Number.isFinite(seedOverride)?seedOverride>>>0:(Math.random()*4294967296)>>>0;let s=seedValue;
  const rnd=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296};
  const between=(a,b)=>a+(b-a)*rnd(),choose=a=>a[Math.floor(rnd()*a.length)];
  const mapType=choose(["village","village","mixed","forest","city","industrial","desert","snow"]),density=choose([.78,1,1.18]),roadCount=1+Math.floor(rnd()*3);
  const profile={village:{houses:11,roadWidth:6.2,tree:1.25,industrial:.65},city:{houses:20,roadWidth:7.2,tree:.55,industrial:.8},industrial:{houses:5,roadWidth:7.8,tree:.45,industrial:1.8},forest:{houses:4,roadWidth:5.2,tree:2.1,industrial:.35},mixed:{houses:12,roadWidth:6.6,tree:1,industrial:1},desert:{houses:6,roadWidth:5.8,tree:.18,industrial:.45},snow:{houses:7,roadWidth:5.8,tree:1.65,industrial:.4}}[mapType];
  const level={id:"generated-"+seedValue.toString(36),name:"Случайная арена",seed:seedValue,themeIndex:themeIndexForMapType(mapType),worldBounds:{min:-half,max:half},roads:[],terrainPatches:[],waterBodies:[],bridges:[],towers:[],buildings:[],trees:[],rocks:[],crates:[],fences:[],barrels:[],sandbags:[],barriers:[],containers:[],bunkers:[],wrecks:[],customModels:[]};
  const objects=[],roadHalf=Math.max(3.8,half*.038),spawnR=Math.max(15,half*.16),baseA={x:-half*.72,z:half*.72},baseB={x:half*.72,z:-half*.72};
  const axes=Array.from({length:roadCount},(_,i)=>roadCount===1?0:(i/(roadCount-1)*1.18-.59)*half);
  // Защищаем не только базы, но и все реальные точки возрождения обеих команд.
  // Так здания, деревья и укрытия не появляются прямо на танке после респавна.
  const nearBase=(x,z,pad=0)=>Math.hypot(x-baseA.x,z-baseA.z)<spawnR+pad||Math.hypot(x-baseB.x,z-baseB.z)<spawnR+pad||spawnProtected(x,z,half,2+pad);
  const reservedRoad=(x,z,pad=0)=>axes.some(v=>Math.abs(x-v)<roadHalf+pad||Math.abs(z-v)<roadHalf+pad);
  const radius=o=>o.type==="building"?Math.max(o.w,o.d)*.42:o.r||3;
  const occupied=(x,z,r,gap=2)=>objects.some(o=>Math.hypot(o.x-x,o.z-z)<r+radius(o)+gap);
  const addObject=(type,x,z,r,extra={})=>objects.push({type,x,z,r,...extra});
  // Резервируем место под водоём до жилой застройки: иначе на малых картах
  // плотные кварталы могут вытеснить его на большинстве случайных seed.
  let reservedPondSite=null,reservedPondRadius=half<75?between(6.2,7.4):between(8.5,11.5);
  for(const preferred of [{x:-half*.38,z:-half*.38},{x:half*.38,z:half*.38},{x:-half*.34,z:half*.34},{x:half*.34,z:-half*.34}]){
    let best=null,bestDistance=Infinity;
    for(let x=-half*.72;x<=half*.72;x+=3)for(let z=-half*.72;z<=half*.72;z+=3){
      const d=Math.hypot(x-preferred.x,z-preferred.z);
      const nearTeamBase=Math.hypot(x-baseA.x,z-baseA.z)<reservedPondRadius+4||Math.hypot(x-baseB.x,z-baseB.z)<reservedPondRadius+4;
      if(nearTeamBase||spawnProtected(x,z,half,2)||reservedRoad(x,z,Math.max(10,roadHalf+reservedPondRadius+1)))continue;
      if(d<bestDistance){best={x,z};bestDistance=d}
    }
    if(best){reservedPondSite=best;break}
  }
  if(reservedPondSite)addObject("water",reservedPondSite.x,reservedPondSite.z,reservedPondRadius+3);
  const houses=[],target=Math.max(3,Math.round(profile.houses*density)),rows=[];
  for(const axis of axes)for(const side of [-1,1]){
    rows.push({x:axis+side*(roadHalf+13+between(0,5)),z:0,angle:Math.PI/2+between(-.07,.07),vertical:true});
    rows.push({x:0,z:axis+side*(roadHalf+13+between(0,5)),angle:between(-.07,.07),vertical:false})
  }
  for(let i=rows.length-1;i>0;i--){const j=Math.floor(rnd()*(i+1));[rows[i],rows[j]]=[rows[j],rows[i]]}
  const addHouse=(x,z,w,d,a,id)=>{
    if(houses.length>=target||Math.abs(x)>half-12||Math.abs(z)>half-12||nearBase(x,z,Math.max(w,d)*.42+2)||reservedRoad(x,z,9))return;
    for(const h of houses){const dist=Math.hypot(x-h.x,z-h.z),same=h.row===id;if(dist<(same?(w+h.w)*.5+3.2:Math.max(w,d,h.w,h.d)*1.05+8))return}
    if(objects.some(o=>Math.hypot(o.x-x,o.z-z)<Math.max(w,d)*.62+radius(o)+4))return;
    const height=between(3.7,5.8);houses.push({x,z,w,d,row:id,h:height});level.buildings.push([x,z,w,d,height,0x596a72]);addObject("building",x,z,Math.max(w,d)*.42,{w,d,h:height,angle:a})
  };
  let rowId=0;
  for(const row of rows){
    if(houses.length>=target)break;
    const groups=1+(rnd()<.38?1:0),start=-half*.58+rnd()*half*.48;
    for(let group=0;group<groups&&houses.length<target;group++){
      const count=mapType==="village"?2+Math.floor(rnd()*2):1+Math.floor(rnd()*3),center=start+group*(43+between(0,9))+between(-2,2);
      for(let j=0;j<count&&houses.length<target;j++){
        const w=between(7.8,9.9),d=between(7.2,9.2),along=(j-(count-1)/2)*between(13.2,14.5)+between(-.9,.9),across=between(-1.4,1.4);
        addHouse(row.vertical?row.x+across:center+along,row.vertical?center+along:row.z+across,w,d,row.angle+between(-.05,.05),rowId)
      }
    }
    rowId++
  }
  for(let n=0;n<700&&houses.length<target;n++)addHouse(between(-half*.78,half*.78),between(-half*.78,half*.78),between(7.8,9.9),between(7.2,9.2),between(-.12,.12),"detached-"+n);
  const roadDistance=(x,z)=>{
    let best=Infinity;
    for(const road of level.roads)for(let i=1;i<road.points.length;i++){
      const a=road.points[i-1],b=road.points[i],dx=b[0]-a[0],dz=b[1]-a[1],f=clamp(((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);
      best=Math.min(best,Math.hypot(x-a[0]-f*dx,z-a[1]-f*dz)-road.width*.5)
    }return best
  };
  const addRoad=(vertical,axis)=>{
    const amp=Math.max(3.5,Math.min(mapType==="village"?7:8,half*.045)),phase=rnd()*TAU,points=[];
    for(let k=0;k<=10;k++){const t=k/10,v=-half+2+t*(half*2-4),bend=Math.sin(t*TAU+phase)*amp+Math.sin(t*TAU*2+phase*.7)*amp*.25+Math.sin(t*TAU*3.1+phase*1.3)*amp*.14,q=axis+bend;points.push(vertical?[q,v]:[v,q])}
    const blocked=objects.some(o=>o.type==="building"&&points.some((p,i)=>i>0&&(()=>{const a=points[i-1],dx=p[0]-a[0],dz=p[1]-a[1],f=clamp(((o.x-a[0])*dx+(o.z-a[1])*dz)/(dx*dx+dz*dz||1),0,1);return Math.hypot(o.x-a[0]-f*dx,o.z-a[1]-f*dz)<radius(o)+profile.roadWidth*.5+2})()));
    if(blocked){
      /* Дома резервируют прямой коридор вдоль каждой оси. Если изгиб
         задевает здание, оставляем прямой участок вместо потери дороги:
         каждая пара горизонталь/вертикаль должна соединять края арены. */
      points.length=0;
      for(let k=0;k<=10;k++){const v=-half+2+(k/10)*(half*2-4);points.push(vertical?[axis,v]:[v,axis])}
    }
    level.roads.push({width:profile.roadWidth,points,orientation:vertical?"vertical":"horizontal",axis})
  };
  for(const axis of axes){addRoad(false,axis);addRoad(true,axis)}
  const onRoad=(x,z,pad=0)=>roadDistance(x,z)<pad,rect=(x,z,rx,rz)=>[[x-rx,z-rz],[x+rx,z-rz],[x+rx,z+rz],[x-rx,z+rz]];
  const safeSite=(preferred,r)=>{
    let best=null,bestDistance=Infinity;
    for(let x=-half*.78;x<=half*.78;x+=3)for(let z=-half*.78;z<=half*.78;z+=3){
      const d=Math.hypot(x-preferred.x,z-preferred.z);
      // На малых аренах плотная застройка может вытеснить водоём из первого квартала:
      // расширяем поиск, но не ослабляем защиту баз, дорог и занятых площадок.
      if(d>half*.58||nearBase(x,z,r+2)||onRoad(x,z,r+3)||occupied(x,z,r,3))continue;
      if(d<bestDistance){best={x,z};bestDistance=d}
    }
    return best
  };
  /* Водоём уже зарезервирован до застройки, теперь добавляем воду и мост. */
  if(reservedPondSite&&!onRoad(reservedPondSite.x,reservedPondSite.z,reservedPondRadius+3)){
    const site=reservedPondSite,r=reservedPondRadius,rotation=rnd()<.5?0:Math.PI/2,shorePhase=rnd()*TAU;
    const shoreline=Array.from({length:40},(_,i)=>{
      const a=i*TAU/40;
      return clamp(1+.105*Math.sin(a*3+shorePhase)+.062*Math.cos(a*5-shorePhase*.7)+.028*Math.sin(a*9+shorePhase*1.4),.79,1.21)
    });
    level.waterBodies.push({x:site.x,z:site.z,r,depth:between(.78,1.05),shoreline,shoreType:choose(["cove","rocky","marsh","natural"])});
    level.bridges.push({x:site.x,z:site.z,length:r*2.7,width:4.8,rotation,waterIndex:0,style:choose(["timber","stone","military"])});
  }else{
    const site=safeSite({x:-half*.38,z:-half*.38},10);
    if(site){const r=between(8.5,10.5),shorePhase=rnd()*TAU,shoreline=Array.from({length:40},(_,i)=>{const a=i*TAU/40;return clamp(1+.105*Math.sin(a*3+shorePhase)+.062*Math.cos(a*5-shorePhase*.7)+.028*Math.sin(a*9+shorePhase*1.4),.79,1.21)});level.waterBodies.push({x:site.x,z:site.z,r,depth:between(.78,1.05),shoreline,shoreType:choose(["cove","rocky","marsh","natural"])});level.bridges.push({x:site.x,z:site.z,length:r*2.7,width:4.8,rotation:rnd()<.5?0:Math.PI/2,waterIndex:0,style:choose(["timber","stone","military"])});addObject("water",site.x,site.z,r)}
  }
  // Последняя страховка: случайная арена всегда должна содержать водоём.
  // Ищем свободную площадку после прокладки реальных (изогнутых) дорог и жилой застройки.
  if(!level.waterBodies.length){
    let site=null,bestClearance=-Infinity;
    const pondLimit=half-reservedPondRadius-3;
    for(let x=-pondLimit;x<=pondLimit;x+=2)for(let z=-pondLimit;z<=pondLimit;z+=2){
      if(nearBase(x,z,0)||onRoad(x,z,reservedPondRadius+2.5))continue;
      if(level.buildings.some(b=>Math.hypot(x-b[0],z-b[1])<reservedPondRadius+Math.max(b[2],b[3])*.42+3))continue;
      let clearance=Infinity;
      for(const o of objects)clearance=Math.min(clearance,Math.hypot(x-o.x,z-o.z)-radius(o));
      if(clearance>bestClearance){bestClearance=clearance;site={x,z}}
    }
    if(site){
      const r=reservedPondRadius,shorePhase=rnd()*TAU;
      const shoreline=Array.from({length:40},(_,i)=>{const a=i*TAU/40;return clamp(1+.105*Math.sin(a*3+shorePhase)+.062*Math.cos(a*5-shorePhase*.7)+.028*Math.sin(a*9+shorePhase*1.4),.79,1.21)});
      level.waterBodies.push({x:site.x,z:site.z,r,depth:between(.78,1.05),shoreline,shoreType:choose(["cove","rocky","marsh","natural"])});
      level.bridges.push({x:site.x,z:site.z,length:r*2.7,width:4.8,rotation:rnd()<.5?0:Math.PI/2,waterIndex:0,style:choose(["timber","stone","military"])});
      addObject("water",site.x,site.z,r)
    }
  }
  const industryPreferred={x:-half*.69,z:-half*.69},fortPreferred={x:half*.69,z:half*.69};
  for(const h of houses){
    const hw=h.w/2+2.4,hd=h.d/2+2.4,segments=[[h.x,h.z-hd,hw*2,0],[h.x-hw,h.z,hd*2,Math.PI/2],[h.x+hw,h.z,hd*2,Math.PI/2],[h.x-hw*.53,h.z+hd,hw*.94,0],[h.x+hw*.53,h.z+hd,hw*.94,0]];
    for(const [x,z,len,a] of segments){let clear=true;for(let q=0;q<=6;q++){const t=q/6,px=x+(a===0?(t-.5)*len:0),pz=z+(a!==0?(t-.5)*len:0);if(onRoad(px,pz,2.2)){clear=false;break}}if(clear)level.fences.push([x-len*.5*Math.cos(a),z-len*.5*Math.sin(a),x+len*.5*Math.cos(a),z+len*.5*Math.sin(a),5])}
  }
  const addSmall=(type,x,z,r)=>{
    if(Math.abs(x)>half-4||Math.abs(z)>half-4||nearBase(x,z,r+2)||(type!=="crate"&&type!=="barrel"&&onRoad(x,z,1.4))||occupied(x,z,r,2))return false;
    addObject(type,x,z,r);return true
  };
  const industrySite=safeSite(industryPreferred,6);
  if(industrySite){level.containers.push([industrySite.x,industrySite.z,6]);addObject("container",industrySite.x,industrySite.z,6)}
  const wreckSite=safeSite({x:industryPreferred.x+half*.15,z:industryPreferred.z+half*.15},3.8);
  if(wreckSite){level.wrecks.push([wreckSite.x,wreckSite.z,3.8]);addObject("wreck",wreckSite.x,wreckSite.z,3.8)}
  const fortSite=safeSite(fortPreferred,5);
  if(fortSite){level.bunkers.push([fortSite.x,fortSite.z,5]);addObject("bunker",fortSite.x,fortSite.z,5)}
  const barrierSite=safeSite({x:fortPreferred.x-half*.15,z:fortPreferred.z+half*.15},3.5);
  if(barrierSite){level.barriers.push([barrierSite.x,barrierSite.z,3.5]);addObject("barrier",barrierSite.x,barrierSite.z,3.5)}
  const industry=industrySite||industryPreferred,fort=fortSite||fortPreferred;
  level.terrainPatches.push({type:"dirt",color:0x9b805d,points:rect(industry.x,industry.z,Math.min(18,half*.18),Math.min(18,half*.18))},{type:"rocky",color:0x777765,points:rect(fort.x,fort.z,Math.min(15,half*.15),Math.min(15,half*.15))},{type:"mud",color:0x80694f,points:rect(-half*.69,half*.19,Math.min(11,half*.11),Math.min(10,half*.1))});
  for(let i=0;i<Math.max(10,Math.round(half*.38*profile.tree*density));i++){
    const side=i%4,t=between(-half*.88,half*.88),x=side===0?-half*.88:side===1?half*.88:t,z=side===2?-half*.88:side===3?half*.88:t;
    if(addSmall("tree",x,z,5.1))level.trees.push([x,z,between(9,13)])
  }
  for(let i=0;i<Math.round(half*.2*density);i++){const x=half*.75+between(-half*.11,half*.11),z=half*.75+between(-half*.1,half*.1);if(addSmall("rock",x,z,3.1))level.rocks.push([x,z,between(2.3,3.8)])}
  // Резервный набор камней распределяется по свободным секторам, чтобы тип не исчезал на малых картах.
  for(let i=0;i<Math.max(3,Math.round(half*.045))&&level.rocks.length<3;i++){
    for(let attempt=0;attempt<90&&level.rocks.length<3;attempt++){
      const x=between(-half*.82,half*.82),z=between(-half*.82,half*.82),r=between(2.2,3.8);
      if(addSmall("rock",x,z,r))level.rocks.push([x,z,r])
    }
  }
  const tactical=[[-half*.54,half*.19],[half*.19,-half*.54],[-half*.54,-half*.19],[half*.19,half*.54],[-half*.69,half*.19],[half*.69,-half*.19]];
  for(let i=0;i<tactical.length;i++){const [x,z]=tactical[i];if(addSmall(i%2?"bunker":"sandbags",x,z,i%2?5:3)){if(i%2)level.bunkers.push([x,z,5]);else level.sandbags.push([x,z,3,0])}}
  for(let i=0;i<Math.round(half*.12*density*profile.industrial);i++){const x=industry.x+between(-14,14),z=industry.z+between(-12,12),type=i%3===0?"barrel":"crate";if(addSmall(type,x,z,type==="barrel"?1.5:1.8)){if(type==="barrel")level.barrels.push([x,z,1.5,0]);else level.crates.push([x,z,1.8,0])}}
  for(let i=0;i<Math.max(4,Math.round(half/22));i++){
    const road=level.roads[i%Math.max(1,level.roads.length)];if(!road)break;
    const p=road.points[1],off=(rnd()<.5?-1:1)*(road.width*.5+.9),vertical=Math.abs(road.points[0][0]-p[0])<Math.abs(road.points[0][1]-p[1]),x=p[0]+(vertical?off:0),z=p[1]+(vertical?0:off),type=i%2?"crate":"barrel";
    if(addSmall(type,x,z,1.6)){if(type==="crate")level.crates.push([x,z,1.8,0]);else level.barrels.push([x,z,1.5,0])}
  }
  const pileSites=[[industry.x-9,industry.z+9],[-half*.42,-half*.42],[half*.42,half*.12],[-half*.12,half*.48]];
  for(let site=0;site<pileSites.length;site++){
    const [px,pz]=pileSites[site];if(nearBase(px,pz,16)||onRoad(px,pz,9))continue;
    for(let row=0;row<2;row++)for(let col=0;col<3;col++){const x=px+(col-1)*2.05+(row%2)*.55,z=pz+(row-.5)*2.05;level.crates.push([x,z,1.8,0],[x+.08,z-.06,1.8,1.8]);if((col+row+site)%3!==0)level.crates.push([x-.04,z+.05,1.8,3.6])}
    for(let col=0;col<2;col++){const x=px+7+col*2.7,z=pz+(col%2)*1.2;level.barrels.push([x,z,1.5,0],[x+.08,z-.04,1.5,1.64]);if((site+col)%2===0)level.barrels.push([x-.05,z+.06,1.5,3.28])}
    for(let row=0;row<2;row++)for(let col=0;col<3;col++){const x=px+(col-1)*3.5,z=pz+6+row*2.6;level.sandbags.push([x,z,2.25,0],[x+.12,z-.08,2.25,2]);if((site+row+col)%2===0)level.sandbags.push([x-.08,z+.05,2.25,4])}
  }
  // Если основные площадки попали на дорогу или в зону базы, ищем свободный сектор по сетке.
  let fallbackPile=null;
  for(let x=-half*.55;x<=half*.55&&!fallbackPile;x+=5)for(let z=-half*.55;z<=half*.55&&!fallbackPile;z+=5){
    if(nearBase(x,z,16)||onRoad(x,z,10)||objects.some(o=>Math.hypot(o.x-x,o.z-z)<17))continue;
    fallbackPile={x,z}
  }
  if(!fallbackPile)fallbackPile={x:-half*.28,z:half*.28};
  if(!level.crates.some(a=>a[3]>=1.8)){
    const {x:px,z:pz}=fallbackPile;
    for(let col=0;col<3;col++){const x=px+(col-1)*2.1;level.crates.push([x,pz,1.8,0],[x+.06,pz-.05,1.8,1.8]);if(col!==1)level.crates.push([x-.04,pz+.05,1.8,3.6])}
  }
  if(!level.barrels.length){const {x:px,z:pz}=fallbackPile;for(let col=0;col<2;col++){const x=px+7+col*2.6;level.barrels.push([x,pz,1.5,0],[x+.06,pz-.04,1.5,1.64])}}
  if(!level.sandbags.length){const {x:px,z:pz}=fallbackPile;for(let col=0;col<3;col++){const x=px+(col-1)*3.3;level.sandbags.push([x,pz+6,2.25,0],[x+.1,pz+5.94,2.25,2])}}
  level.towers.push([baseA.x,baseA.z,0],[baseB.x,baseB.z,1]);level.generation={mapType,density,roadCount,seed:seedValue};
  return level
}
function rebuildGeneratedMap(){
  if(levelSelect)levelSelect.value="random";
  try{localStorage.removeItem("ta_selected_level")}catch(e){}
  HALF=clamp(Number($("worldSize").value)||80,60,140);
  currentLevel=validateLevel(generateRandomArena(HALF));setLevelBounds(currentLevel);
  themeIndex=currentLevel.themeIndex;T=THEMES[themeIndex];seed=currentLevel.seed;
  solids.length=0;shotSolids.length=0;mapObjects.length=0;brk.length=0;flags.length=0;nodes=[];breakableBatchDirty=true;
  makeWorld();makeMapBase();buildNav();resetMatch();$("biomeName").textContent=T.name;$("newMap").blur();
  if(state==="menu")announce("Новая случайная арена готова",1.5)
}

function rebuildRegisteredLevel(id){
  const source=window.TANK_ARENA_LEVELS&&window.TANK_ARENA_LEVELS[id];
  if(!source)throw new Error("Уровень не найден в реестре: "+id);
  currentLevel=validateLevel(source);setLevelBounds(currentLevel);
  themeIndex=currentLevel.themeIndex??0;T=THEMES[themeIndex];seed=currentLevel.seed??T.seed;
  solids.length=0;shotSolids.length=0;mapObjects.length=0;brk.length=0;flags.length=0;nodes=[];breakableBatchDirty=true;
  makeWorld();makeMapBase();buildNav();resetMatch();
  try{localStorage.setItem("ta_selected_level",id)}catch(e){}
  $("biomeName").textContent=T.name;
  announce("Загружен уровень: "+currentLevel.name,1.8);
}
function applyTheme(i){
  themeIndex=(i+THEMES.length)%THEMES.length;
  T=THEMES[themeIndex];seed=currentLevel.seed??T.seed;
  try{localStorage.setItem("ta_theme",String(themeIndex))}catch(e){}
  solids.length=0;shotSolids.length=0;mapObjects.length=0;brk.length=0;flags.length=0;nodes=[];breakableBatchDirty=true;
  makeWorld();makeMapBase();buildNav();resetMatch();
  $("biomeName").textContent=T.name;
}
function restoreMap(){
  if(brk.every(o=>o.alive))return;
  solids.length=0;shotSolids.length=0;mapObjects.length=0;brk.length=0;nodes=[];breakableBatchDirty=true;
  makeWorld();makeMapBase();buildNav();
}
function startMatch(){
  initAudio();restoreMap();resetMatch();started=true;state="run";$("overlay").hidden=true;
  focusPadTarget(null);
  syncUI();soundFx("start");tryLock();
  announce("Командный бой · Первые до 10 очков",2)
}
function toMenu(){
  state="menu";started=false;exitLock();$("overlay").hidden=true;focusPadTarget(null);resetMatch();syncUI();
  if(padIdx>=0)focusPadTarget(cameraButtons[mode]);soundFx("click")
}
function guideHTML(){
  if(mobile)return `<div class="guide">
    <div><span>Движение и поворот корпуса</span><span>Левый джойстик</span></div>
    <div><span>Поворот башни / прицел</span><span>Свайп по полю</span></div>
    <div><span>Огонь</span><span>Правая кнопка</span></div>
    <div><span>Сменить вид</span><span>Панель камер</span></div>
    <div><span>Большая карта</span><span>Нажмите на карту</span></div>
    ${padIdx>=0?'<div><span>Геймпад</span><span>Стик — движение · правый — прицел · <kbd>RT</kbd> — огонь</span></div>':""}
  </div>`;
  return `<div class="guide">
    <div><span>${mode===0?"Движение по карте":"Движение корпуса"}</span><span>${mode===0?"<kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd>":"<kbd>W</kbd><kbd>S</kbd>"}</span></div>
    <div><span>${mode===0?"Поворот башни":"Поворот корпуса"}</span><span>${mode===0?"<kbd>←</kbd><kbd>→</kbd>":"<kbd>A</kbd><kbd>D</kbd>"}</span></div>
    <div><span>Поворот башни / прицел</span><span>Мышь или <kbd>←</kbd><kbd>→</kbd></span></div>
    <div><span>Прицеливание</span><span>Мышь</span></div>
    <div><span>Огонь</span><span><kbd>ЛКМ</kbd> или <kbd>Пробел</kbd></span></div>
    <div><span>Сменить камеру</span><span><kbd>C</kbd> или <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd></span></div>
    <div><span>Карта / Пауза</span><span><kbd>M</kbd> / <kbd>Esc</kbd></span></div>
    ${padIdx>=0?'<div><span>Геймпад</span><span>Стик — движение · <kbd>RT</kbd>/<kbd>A</kbd> — огонь · <kbd>Y</kbd> — камера</span></div>':""}
  </div>`
}
function controlSettingsHTML(){
  const percent=value=>Math.round(value*100)+"%";
  const layoutControl=(key,label,min,max,help)=>`<label class="sensitivityControl layoutControl" for="layout_${key}">
    <span>${label} <output id="layout_${key}Value">${MOBILE_LAYOUT[key]}${key.endsWith("Size")?" px":" px"}</output></span>
    <input id="layout_${key}" type="range" min="${min}" max="${max}" step="2" value="${MOBILE_LAYOUT[key]}">
    <small>${help}</small>
  </label>`;
  return `<section class="controlSettings" aria-label="Настройки управления">
    <div class="settingsTitle">ЧУВСТВИТЕЛЬНОСТЬ УПРАВЛЕНИЯ</div>
    <label class="sensitivityControl" for="lookSensitivity">
      <span>Прицел и обзор <output id="lookSensitivityValue">${percent(CONTROL_SETTINGS.look)}</output></span>
      <input id="lookSensitivity" type="range" min=".5" max="2" step=".05" value="${CONTROL_SETTINGS.look}">
      <small>Мышь · свайп · правый стик геймпада</small>
    </label>
    <label class="sensitivityControl" for="turretSensitivity">
      <span>Поворот башни <output id="turretSensitivityValue">${percent(CONTROL_SETTINGS.turret)}</output></span>
      <input id="turretSensitivity" type="range" min=".5" max="2" step=".05" value="${CONTROL_SETTINGS.turret}">
      <small>Клавиши поворота и автоматическое наведение башни</small>
    </label>
    <div class="settingsTitle layoutSettingsTitle">РАСКЛАДКА ЭКРАННЫХ КНОПОК</div>
    ${layoutControl("joystickSize","Размер джойстика",88,176,"Диаметр виртуального стика")}
    ${layoutControl("joystickX","Джойстик: отступ слева",0,140,"Сдвиг вправо от края экрана")}
    ${layoutControl("joystickY","Джойстик: отступ снизу",0,140,"Сдвиг вверх от нижнего края")}
    ${layoutControl("fireSize","Размер кнопки огня",72,144,"Диаметр кнопки выстрела")}
    ${layoutControl("fireX","Огонь: отступ справа",0,140,"Сдвиг влево от края экрана")}
    ${layoutControl("fireY","Огонь: отступ снизу",0,140,"Сдвиг вверх от нижнего края")}
    <button class="secondary layoutReset" id="resetMobileLayout" type="button">Сбросить раскладку</button>
  </section>`
}
function setControlSensitivity(key,value,persist=false){
  if(key!=="look"&&key!=="turret")return;
  CONTROL_SETTINGS[key]=normalizeControlSensitivity(value);
  const output=$(key+"SensitivityValue");
  if(output)output.textContent=Math.round(CONTROL_SETTINGS[key]*100)+"%";
  if(persist)try{localStorage.setItem("ta_control_sensitivity",JSON.stringify(CONTROL_SETTINGS))}catch(e){}
}
function setMobileLayout(key,value,persist=false){
  if(!Object.prototype.hasOwnProperty.call(MOBILE_LAYOUT,key))return;
  MOBILE_LAYOUT[key]=normalizeMobileLayoutValue(key,value);
  applyMobileLayout();
  const output=$("layout_"+key+"Value");
  if(output)output.textContent=MOBILE_LAYOUT[key]+" px";
  if(persist)try{localStorage.setItem("ta_mobile_layout",JSON.stringify(MOBILE_LAYOUT))}catch(e){}
}
function resetMobileLayout(){
  Object.assign(MOBILE_LAYOUT,MOBILE_LAYOUT_DEFAULTS);
  applyMobileLayout();
  for(const key of Object.keys(MOBILE_LAYOUT)){
    const input=$("layout_"+key),output=$("layout_"+key+"Value");
    if(input)input.value=String(MOBILE_LAYOUT[key]);
    if(output)output.textContent=MOBILE_LAYOUT[key]+" px"
  }
  try{localStorage.setItem("ta_mobile_layout",JSON.stringify(MOBILE_LAYOUT))}catch(e){}
}
function bindControlSettings(){
  for(const key of ["look","turret"]){
    const input=$(key+"Sensitivity");
    if(!input)continue;
    input.addEventListener("input",()=>setControlSensitivity(key,input.value));
    input.addEventListener("change",()=>setControlSensitivity(key,input.value,true))
  }
  for(const key of Object.keys(MOBILE_LAYOUT)){
    const input=$("layout_"+key);
    if(!input)continue;
    input.addEventListener("input",()=>setMobileLayout(key,input.value));
    input.addEventListener("change",()=>setMobileLayout(key,input.value,true))
  }
  const reset=$("resetMobileLayout");
  if(reset)reset.addEventListener("click",resetMobileLayout)
}
const closeHTML='<button class="closePanel" id="closePanel" aria-label="Закрыть"><svg class="icon"><use href="#i-close"/></svg></button>';
function showPanel(kind){
  if(state==="end"||state==="map"||state==="pause"||state==="help")return;
  padFocus=null;
  returnState=state;state=kind;clearInput();exitLock();updateMotor();
  const panel=$("panel");panel.className="";$("overlay").hidden=false;
  if(kind==="map"){
    panel.className="mapPanel";
    panel.innerHTML=closeHTML+`<h1>КАРТА БОЯ</h1><canvas id="bigMap" width="1024" height="1024"></canvas>
    <div class="mapLegend"><span><i class="lg me"></i>Вы</span><span><i class="lg"></i>Союзники</span><span><i class="lg foe"></i>Враги</span></div>`;
    drawMap($("bigMap").getContext("2d"),true)
  }else{
    let paused=kind==="pause";
    panel.innerHTML=closeHTML+`<div class="eyebrow">КОМАНДНЫЙ БОЙ · 4 × 4</div>
      <h1>${paused?"ПАУЗА":"УПРАВЛЕНИЕ"}</h1>
      <p>Побеждает команда, которая первой наберёт 10 очков или поведёт в счёте к концу матча.</p>
      ${guideHTML()}
      ${controlSettingsHTML()}
      <button class="primary" id="panelMain"><svg class="icon"><use href="#i-play"/></svg><span>${paused?"ПРОДОЛЖИТЬ":"В БОЙ!"}</span></button>
      ${paused?'<button class="secondary" id="panelMenu">В главное меню</button>':""}`;
    bindControlSettings();
    $("panelMain").onclick=paused?closePanel:startMatch;
    if(paused)$("panelMenu").onclick=toMenu
  }
  $("closePanel").onclick=closePanel;
  if(padIdx>=0)focusPadTarget($("panelMain")||$("closePanel"));
  soundFx("click")
}
function closePanel(){
  if(state==="end")return;
  state=returnState;$("overlay").hidden=true;clearInput();syncUI();soundFx("click");
  if(state==="run")tryLock();
  else if(state==="menu"&&padIdx>=0)focusPadTarget($("worldSize"))
}
function escapeResultText(value){
  return String(value??"").replace(/[&<>"']/g,char=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[char]))
}
function playerResultStatsHTML(){
  const players=playerContexts.length?playerContexts:(me?[{tank:me,slot:1}]:[]);
  if(!players.length)return "";
  return `<div class="resultPlayerStats">${players.map((player,index)=>{
    const tank=player.tank,slot=player.slot||index+1;
    return `<section class="resultPlayerCard">
      <h2>P${slot} · ${escapeResultText(tank.name)}</h2>
      <div class="resultStats">
        <div><b>${tank.kills||0}</b>Уничтожено</div>
        <div><b>${Math.round(tank.damage||0)}</b>Урон</div>
        <div><b>${tank.deaths||0}</b>Потери</div>
      </div>
    </section>`
  }).join("")}</div>`
}
function endMatch(){
  if(state==="end")return;
  state="end";clearInput();exitLock();updateMotor();
  const win=scores[0]>scores[1],draw=scores[0]===scores[1];
  const title=draw?"НИЧЬЯ":win?"ПОБЕДА!":"ПОРАЖЕНИЕ";
  $("overlay").hidden=false;$("panel").className="resultPanel";
  $("panel").innerHTML=`<div class="eyebrow">МАТЧ ЗАВЕРШЁН</div>
    <h1>${title}</h1>
    <div class="resultScore"><span>${scores[0]}</span><small>:</small><span>${scores[1]}</span></div>
    <p>${draw?"Команды оказались равны.":win?"Синяя команда выиграла бой!":"Красная команда выиграла бой."}</p>
    ${playerResultStatsHTML()}
    <button id="panelMain" class="primary"><svg class="icon"><use href="#i-play"/></svg><span>ЕЩЁ БОЙ</span></button>
    <button id="panelMenu" class="secondary">В главное меню</button>`;
  $("panelMain").onclick=startMatch;$("panelMenu").onclick=toMenu;
  if(padIdx>=0)focusPadTarget($("panelMain"));
  soundFx(win?"win":"lose");updateHUD(true)
}
$("start").onclick=startMatch;
cameraButtons.forEach(b=>b.onclick=()=>{if(state==="menu"||state==="run")changeMode(Number(b.dataset.mode))});
$("pauseButton").onclick=()=>showPanel(started?"pause":"help");
$("hudToggleButton").onclick=()=>setHudVisible(!hudVisible);
$("miniFrame").onclick=()=>showPanel("map");
$("overlay").addEventListener("click",e=>{if(e.target===$("overlay")&&state!=="end")closePanel()});
$("soundButton").onclick=()=>{
  sound=!sound;if(sound){initAudio();soundFx("click")}
  syncUI()
};
$("fullButton").onclick=async()=>{
  try{
    if(document.fullscreenElement||document.webkitFullscreenElement){
      if(document.exitFullscreen)await document.exitFullscreen();else document.webkitExitFullscreen()
    }else{
      const el=document.documentElement;
      if(el.requestFullscreen)await el.requestFullscreen();
      else if(el.webkitRequestFullscreen)el.webkitRequestFullscreen();
      else announce("Полноэкранный режим недоступен")
    }
  }catch(e){announce("Полноэкранный режим недоступен")}
};
function onFull(){
  const full=!!(document.fullscreenElement||document.webkitFullscreenElement);
  $("fullUse").setAttribute("href",full?"#i-small":"#i-full");
  $("fullButton").title=full?"Выйти из полноэкранного режима":"На весь экран";resize()
}
document.addEventListener("fullscreenchange",onFull);document.addEventListener("webkitfullscreenchange",onFull);
document.addEventListener("click",e=>{let b=e.target.closest("button");if(b&&e.detail>0)b.blur()});
document.addEventListener("pointerlockchange",()=>{
  const was=locked;locked=document.pointerLockElement===view;
  /* Потеря pointer lock не должна останавливать матч: управление мышью
     продолжает работать при движении курсора над игровым полем. */
  if(locked&&(state!=="run"||mode===0))exitLock();
  syncUI()
});
document.addEventListener("pointerlockerror",()=>{locked=false;syncUI()});
window.addEventListener("keydown",e=>{
  const traceKey=e.code==="KeyP"||e.code==="Escape";
  const trace={code:e.code,key:e.key,repeat:e.repeat,stateAtEntry:state,defaultPreventedAtEntry:e.defaultPrevented,
    ctrlKey:e.ctrlKey,metaKey:e.metaKey,altKey:e.altKey,editorPreview,branch:"entry"};
  if(traceKey)lastNativeKeyTrace=trace;

  if(editorPreview){const k=e.code,step=(e.shiftKey?2:1)*editorCamera.speed;let used=true;const fx=sin(editorCamera.yaw),fz=-cos(editorCamera.yaw),rx=cos(editorCamera.yaw),rz=sin(editorCamera.yaw);if(k==="KeyW"){editorCamera.x+=fx*step;editorCamera.z+=fz*step}else if(k==="KeyS"){editorCamera.x-=fx*step;editorCamera.z-=fz*step}else if(k==="KeyA"){editorCamera.x-=rx*step;editorCamera.z-=rz*step}else if(k==="KeyD"){editorCamera.x+=rx*step;editorCamera.z+=rz*step}else if(k==="KeyQ")editorCamera.y=Math.max(2,editorCamera.y-step);else if(k==="KeyE")editorCamera.y=Math.min(HALF*1.8,editorCamera.y+step);else if(k==="ArrowLeft")editorCamera.yaw-=.075;else if(k==="ArrowRight")editorCamera.yaw+=.075;else if(k==="ArrowUp")editorCamera.pitch=clamp(editorCamera.pitch+.045,-1.35,.35);else if(k==="ArrowDown")editorCamera.pitch=clamp(editorCamera.pitch-.045,-1.35,.35);else used=false;if(used){e.preventDefault();e.stopImmediatePropagation()}return}
  if(e.ctrlKey||e.metaKey||e.altKey){if(traceKey){trace.branch="modifier-return";trace.stateAtExit=state;lastNativeKeyTrace={...trace}}return}
  const k=e.code;
  if(["Space","ArrowUp","ArrowDown","ArrowLeft","ArrowRight","KeyW","KeyS","KeyA","KeyD","KeyC","KeyH","KeyM","KeyP","KeyV","Digit1","Digit2","Digit3","Enter"].includes(k))e.preventDefault();
  if(e.repeat){if(traceKey){trace.branch="repeat-return";trace.stateAtExit=state;lastNativeKeyTrace={...trace}}}
  if(!e.repeat){
    if(k==="Escape"||k==="KeyP"){
      trace.branch=state==="run"?"show-pause":(["pause","map","help"].includes(state)?"close-panel":(k==="KeyP"&&(state==="menu"||state==="end")?"start-match":"no-state-action"));
      trace.stateBeforeAction=state;
      if(state==="run")showPanel("pause");
      else if(["pause","map","help"].includes(state))closePanel();
      else if(k==="KeyP"&&(state==="menu"||state==="end"))startMatch();
      trace.stateAfterAction=state;trace.overlayHiddenAfterAction=!!$("overlay").hidden;
      lastNativeKeyTrace={...trace};
      return
    }
    // Android TV/keyboard fallback: D-pad key events remain usable without Browser Gamepad API on Android TV remotes and gamepads. Arrows provide a fallback for Android TV remotes whose D-pad
    // is exposed as key events rather than through the browser Gamepad API.
    if(state!=="run"&&["ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(k)){
      movePadFocus(k==="ArrowUp"||k==="ArrowLeft"?-1:1);
      return
    }
    if(k==="KeyM"){
      if(state==="map")closePanel();else if(state==="menu"||state==="run")showPanel("map");return
    }
    if(k==="Enter"||k==="Space"){
      if(state!=="run"&&padFocus&&padTargets().includes(padFocus)){
        padFocus.click();return
      }
      if(state==="menu"||state==="end"||state==="help"){startMatch();return}
      if(state==="pause"||state==="map"){closePanel();return}
    }
    if(state==="run"||state==="menu"){
      if(k==="KeyH"){setHudVisible(!hudVisible);return}
      if(k==="KeyV"){toggleOptic();return}
      if(k==="KeyB"){toggleCameraLook();return}
      if(k==="KeyC"){changeMode((mode+1)%3);return}
      if(k==="Digit1"||k==="Digit2"||k==="Digit3"){changeMode(Number(k.slice(-1))-1);return}
    }
    if(state==="run"&&k==="Space")fireInput.queued=.17
  }
  if(state==="run")routePlayerKey(k,true)
});
window.addEventListener("message",e=>{if(!editorPreview||e.origin!==location.origin||!e.data||e.data.type!=="TA_EDITOR_PREVIEW_KEY")return;const code=e.data.code;if(!["KeyW","KeyA","KeyS","KeyD","KeyQ","KeyE","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(code))return;window.dispatchEvent(new KeyboardEvent("keydown",{code,shiftKey:!!e.data.shiftKey,bubbles:true,cancelable:true}))});
window.addEventListener("keyup",e=>{if(!editorPreview)routePlayerKey(e.code,false)});
window.addEventListener("blur",()=>{clearInput();if(state==="run")showPanel("pause")});
window.addEventListener("pagehide",()=>{clearInput();if(state==="run")showPanel("pause")});
window.addEventListener("pageshow",()=>clearInput());
document.addEventListener("visibilitychange",()=>{if(document.hidden&&state==="run")showPanel("pause")});
function padDead(v){return abs(v)>CONFIG.gamepadDeadzone?v:0}
function padTargets(){
  const selector=$("overlay").hidden?"#ui button, #ui a[href], #ui select":"#panel button";
  return [...document.querySelectorAll(selector)]
    .filter(el=>!el.disabled&&!el.hidden&&el.getClientRects().length&&getComputedStyle(el).visibility!=="hidden");
}
function focusPadTarget(el){
  document.querySelectorAll(".pad-focus").forEach(node=>node.classList.remove("pad-focus"));
  padFocus=el||null;
  if(!padFocus)return;
  padFocus.classList.add("pad-focus");
  try{padFocus.focus({preventScroll:true})}catch(e){padFocus.focus()}
  if(padFocus.closest("#panel"))try{padFocus.scrollIntoView({block:"nearest"})}catch(e){}
}
function movePadFocus(dir){
  const targets=padTargets();if(!targets.length)return;
  let index=targets.indexOf(padFocus);
  if(index<0){
    const preferred=state==="menu"?cameraButtons[mode]:$("panelMain")||$("closePanel");
    index=targets.indexOf(preferred);
    if(index<0)index=0;
    if(dir<0)index=(index-1+targets.length)%targets.length;
    else if(dir>0)index=(index+1)%targets.length;
  }else index=(index+dir+targets.length)%targets.length;
  focusPadTarget(targets[index]);
}
function pollPad(){
  if(editorPreview)return;
  const pads=navigator.getGamepads?Array.from(navigator.getGamepads()):[];
  const hasSecondary=playerContexts.some(player=>player.slot===2);
  let gp=padIdx>=0?pads.find(item=>item&&item.connected&&item.index===padIdx):null;
  if(padIdx<0){
    gp=pads.find(item=>item&&item.connected&&(!hasSecondary||item.index!==pad2Idx));
    if(gp){
      padIdx=gp.index;pad1Connected=true;padName=/xbox|standard gamepad|360|one|series/i.test(gp.id)?"Xbox-геймпад":gp.id.slice(0,26);
      announce(padName+" подключён",2.2);syncUI();
      if(state==="menu")focusPadTarget($("worldSize"));
      else if(state!=="run")focusPadTarget($("panelMain")||$("closePanel"))
    }
  }else if(!gp&&!pad1Connected&&hasSecondary){
    /* После потери P1 можно назначить ему новый контроллер, но не перехватывать P2. */
    gp=pads.find(item=>item&&item.connected&&item.index!==pad2Idx)||null;
    if(gp){padIdx=gp.index;pad1Connected=true;padPrev=null;announce("Геймпад P1 переподключён",1.8);syncUI()}
  }else if(gp&&!pad1Connected){
    pad1Connected=true;announce("Геймпад P1 подключён",1.8);syncUI()
  }else if(!gp&&pad1Connected){
    pad1Connected=false;padPrev=null;fireInput.gamepad=false;padMove.x=padMove.y=padLook.x=padLook.y=0;
    if(!hasSecondary)padIdx=-1;
    focusPadTarget(null);syncUI();
    if(state==="run")announce("Геймпад P1 отключён")
  }
  if(!gp)return;
  const bt=gp.buttons.map(b=>b.pressed||b.value>.5);
  padMove.x=clamp(padDead(gp.axes[0]||0)+(bt[15]?1:0)-(bt[14]?1:0),-1,1);
  padMove.y=clamp(padDead(gp.axes[1]||0)+(bt[13]?1:0)-(bt[12]?1:0),-1,1);
  padLook.x=padDead(gp.axes[2]||0);padLook.y=padDead(gp.axes[3]||0);
  const fire=bt[7]||bt[0]||bt[5];
  if(fire&&!fireInput.gamepad&&state==="run")fireInput.queued=.17;
  fireInput.gamepad=!!fire;
  const press=i=>bt[i]&&!(padPrev&&padPrev[i]);
  if(state!=="run"){
    const nx=padDead(gp.axes[0]||0),ny=padDead(gp.axes[1]||0);
    const dirX=(bt[15]?1:0)-(bt[14]?1:0)+(abs(nx)>.48?Math.sign(nx):0);
    const dirY=(bt[13]?1:0)-(bt[12]?1:0)+(abs(ny)>.48?Math.sign(ny):0);
    const dir=abs(dirX)>abs(dirY)?Math.sign(dirX):Math.sign(dirY);
    if(dir&&(dir!==padNavDir||realTime>=padNavAt)){
      movePadFocus(dir);padNavDir=dir;padNavAt=realTime+.24
    }else if(!dir)padNavDir=0;
    if(press(0)||press(7)){
      const targets=padTargets();
      if(!targets.includes(padFocus))focusPadTarget(state==="menu"?cameraButtons[mode]:$("panelMain")||$("closePanel"));
      if(padFocus&&padTargets().includes(padFocus))padFocus.click()
    }
    if(press(1)){
      if(state==="pause"||state==="map"||state==="help")closePanel();
      else if(state==="end")toMenu()
    }
    /* Навигационный стик не должен начать движение танка после закрытия меню. */
    padMove.x=padMove.y=padLook.x=padLook.y=0;
  }
  if(press(9)){
    if(state==="run")showPanel("pause");
    else if(state==="pause"||state==="map"||state==="help")closePanel();
    else if(state==="menu"||state==="end")startMatch()
  }
  if(press(1)&&(state==="pause"||state==="map"||state==="help"))closePanel();
  if(press(3)&&(state==="run"||state==="menu")){
    changeMode((mode+1)%3);
    if(state==="menu"&&padIdx>=0)focusPadTarget($("worldSize"))
  }
  if(press(8)&&(state==="run"||state==="menu"))showPanel("map");
  padPrev=bt
}
function pollSecondaryPad(){
  if(editorPreview)return;
  const player=playerContexts.find(item=>item.slot===2);
  if(!player){pad2Idx=-1;return}
  const pads=navigator.getGamepads?Array.from(navigator.getGamepads()):[];
  let gp=pad2Idx>=0?pads.find(candidate=>candidate&&candidate.connected&&candidate.index===pad2Idx&&candidate.index!==padIdx):null;
  if(!gp)gp=pads.find(candidate=>candidate&&candidate.connected&&candidate.index!==padIdx)||null;
  const input=player.input;
  if(!gp){
    if(pad2Idx>=0)announce("Геймпад P2 отключён",1.8);
    pad2Idx=-1;input.gamepadMove.x=input.gamepadMove.y=input.gamepadLook.x=input.gamepadLook.y=0;
    input.fire.gamepad=false;return
  }
  if(pad2Idx!==gp.index){pad2Idx=gp.index;announce("Геймпад P2 подключён",1.8)}
  const buttons=gp.buttons.map(button=>button.pressed||button.value>.5);
  input.gamepadMove.x=clamp(padDead(gp.axes[0]||0)+(buttons[15]?1:0)-(buttons[14]?1:0),-1,1);
  input.gamepadMove.y=clamp(padDead(gp.axes[1]||0)+(buttons[13]?1:0)-(buttons[12]?1:0),-1,1);
  input.gamepadLook.x=padDead(gp.axes[2]||0);input.gamepadLook.y=padDead(gp.axes[3]||0);
  const fire=!!(buttons[7]||buttons[0]||buttons[5]);
  if(fire&&!input.fire.gamepad&&state==="run")input.fire.queued=.17;
  input.fire.gamepad=fire
}
function setTouch(){
  if(!mobile){mobile=true;syncUI()}
}
function turnLook(dx,dy,sensitivity=1){
  if(!me.alive)return;
  const sx=sensitivity*CONTROL_SETTINGS.look*clamp(860/H,.8,1.44);
  me.gun=wrap(me.gun+dx*.00281*sx);
  look=clamp(look-dy*.00171*sx,-.42,.48);
  if(typeof primaryPlayerContext!=="undefined"&&primaryPlayerContext)primaryPlayerContext.camera.look=look
}
function aimPointer(x,y){pointer.x=x;pointer.y=y;pointer.valid=true}
function aimPointerEvent(e){
  const r=view.getBoundingClientRect();
  if(r.width<=0||r.height<=0)return;
  aimPointer((e.clientX-r.left)*W/r.width,(e.clientY-r.top)*H/r.height)
}
view.addEventListener("pointerdown",e=>{
  if(e.pointerType==="touch")setTouch();
  if(state!=="run"||e.button!==0)return;
  e.preventDefault();
  if(e.pointerType==="mouse"){
    if(mode===0)aimPointerEvent(e);
    lastAimMouse={x:e.clientX,y:e.clientY};
    fireInput.mouseDown=true;fireInput.queued=.14;
    if(!locked&&mode!==0)tryLock()
  }else{
    drags.set(e.pointerId,{x:e.clientX,y:e.clientY,dist:0,start:performance.now()});
    try{view.setPointerCapture(e.pointerId)}catch(err){}
    if(mode===0)aimPointerEvent(e)
  }
});
view.addEventListener("pointermove",e=>{
  if(state!=="run"||e.pointerType==="mouse")return;
  let a=drags.get(e.pointerId);if(!a)return;
  let dx=e.clientX-a.x,dy=e.clientY-a.y;a.x=e.clientX;a.y=e.clientY;a.dist+=hypot(dx,dy);
  if(mode===0)aimPointerEvent(e);else if(primaryPlayerContext?.camera?.independent)turnCameraLook(dx,dy,1.68);else turnLook(dx,dy,1.68)
});
let lastAimMouse=null;
document.addEventListener("mousemove",e=>{
  if(state!=="run"||mobile){lastAimMouse=null;return}
  if(mode===0){
    if(e.target===view)aimPointerEvent(e);
    lastAimMouse={x:e.clientX,y:e.clientY};
    return
  }
  if(locked||fireInput.mouseDown||e.target===view){
    /* Pointer Lock отдаёт movementX/Y. В обычном режиме берём разницу
       clientX/Y: некоторые браузеры возвращают movementX=0 без Pointer Lock. */
    const fallback=lastAimMouse;
    let dx=locked?(e.movementX||0):(fallback?e.clientX-fallback.x:0);
    let dy=locked?(e.movementY||0):(fallback?e.clientY-fallback.y:0);
    lastAimMouse={x:e.clientX,y:e.clientY};
    dx=clamp(dx,-180,180);dy=clamp(dy,-180,180);
    if(locked||fireInput.mouseDown){if(primaryPlayerContext?.camera?.independent)turnCameraLook(dx,dy,1);else turnLook(dx,dy,1)}
    else if(primaryPlayerContext?.camera?.independent)turnCameraLook(dx,dy,.79);else turnLook(dx,dy,.79)
  }else lastAimMouse={x:e.clientX,y:e.clientY}
});
function releaseTouchInputs(){
  /* Сохраняем capture ID до очистки: после поворота освобождаем именно те
     указатели, которые были активны у P1, а P2 очищает собственный набор. */
  const captures=[[ $("joystick"),stickID ],[ $("fireButton"),fireID ],[ $("aimPad"),aimTouch?.id ]];
  drags.clear();stickID=fireID=null;aimTouch=null;
  joystick.x=joystick.y=0;fireInput.held=false;fireInput.queued=0;pointer.valid=false;
  $("stickKnob").style.transform="translate(0,0)";$("fireButton").classList.remove("pressed");
  for(const player of playerContexts){
    player.input.pointer.valid=false;
    player.hud.clearTouch?.()
  }
  for(const [element,id] of captures){
    if(id!==null&&id!==undefined)try{if(element.hasPointerCapture(id))element.releasePointerCapture(id)}catch(e){}
  }
}
function pointUp(e){
  if(e.pointerType==="mouse"&&e.button===0)fireInput.mouseDown=false;
  let a=drags.get(e.pointerId);
  if(a){
    if(e.type==="pointerup"&&a.dist<11&&performance.now()-a.start<320&&state==="run")fireInput.queued=.17;
    drags.delete(e.pointerId)
  }
  if(e.pointerId===stickID){
    stickID=null;joystick.x=joystick.y=0;$("stickKnob").style.transform="translate(0,0)"
  }
  if(e.pointerId===fireID){
    fireID=null;fireInput.held=false;$("fireButton").classList.remove("pressed")
  }
}
window.addEventListener("pointerup",pointUp);window.addEventListener("pointercancel",pointUp);window.addEventListener("lostpointercapture",pointUp);
view.addEventListener("contextmenu",e=>e.preventDefault());
/* Отдельная правая сенсорная зона: свайп здесь управляет только башней/углом орудия. */
let aimTouch=null;
$("aimPad").addEventListener("pointerdown",e=>{
  if(state!=="run"||e.pointerType==="mouse")return;
  e.preventDefault();e.stopPropagation();setTouch();
  aimTouch={id:e.pointerId,x:e.clientX,y:e.clientY};
  try{$("aimPad").setPointerCapture(e.pointerId)}catch(err){}
});
$("aimPad").addEventListener("pointermove",e=>{
  if(!aimTouch||e.pointerId!==aimTouch.id)return;
  e.preventDefault();
  const dx=e.clientX-aimTouch.x,dy=e.clientY-aimTouch.y;
  aimTouch.x=e.clientX;aimTouch.y=e.clientY;
  turnLook(dx,dy,1.68)
});
function endAimTouch(e){
  if(aimTouch&&e.pointerId===aimTouch.id)aimTouch=null
}
$("aimPad").addEventListener("pointerup",endAimTouch);
$("aimPad").addEventListener("pointercancel",endAimTouch);
$("aimPad").addEventListener("lostpointercapture",endAimTouch);
function setStick(e){
  let r=$("joystick").getBoundingClientRect(),rad=r.width*.34;
  let x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2,d=hypot(x,y);
  if(d>rad){x*=rad/d;y*=rad/d}
  joystick.x=abs(x/rad)>.08?x/rad:0;joystick.y=abs(y/rad)>.08?y/rad:0;
  $("stickKnob").style.transform=`translate(${x}px,${y}px)`
}
$("joystick").addEventListener("pointerdown",e=>{
  if(state!=="run"||stickID!==null)return;
  e.preventDefault();stickID=e.pointerId;$("joystick").setPointerCapture(stickID);setStick(e)
});
$("joystick").addEventListener("pointermove",e=>{if(e.pointerId===stickID)setStick(e)});
$("joystick").addEventListener("lostpointercapture",e=>{if(e.pointerId===stickID){stickID=null;joystick.x=joystick.y=0;$("stickKnob").style.transform="translate(0,0)"}});
let fireLast={x:0,y:0};
$("fireButton").addEventListener("pointerdown",e=>{
  if(state!=="run"||fireID!==null)return;
  e.preventDefault();fireID=e.pointerId;fireLast={x:e.clientX,y:e.clientY};
  $("fireButton").setPointerCapture(fireID);$("fireButton").classList.add("pressed");fireInput.held=true;fireInput.queued=.16
});
$("fireButton").addEventListener("pointermove",e=>{
  if(e.pointerId!==fireID||mode===0)return;
  turnLook(e.clientX-fireLast.x,e.clientY-fireLast.y,1.4);fireLast={x:e.clientX,y:e.clientY}
});
$("fireButton").addEventListener("lostpointercapture",e=>{if(e.pointerId===fireID){fireID=null;fireInput.held=false;$("fireButton").classList.remove("pressed")}});
let lastViewportLandscape=window.innerWidth>=window.innerHeight;
function resize(){
  W=Math.max(1,window.innerWidth);H=Math.max(1,window.innerHeight);
  const viewportLandscape=W>=H;
  if(viewportLandscape!==lastViewportLandscape)releaseTouchInputs();
  lastViewportLandscape=viewportLandscape;
  const budget=engine.software?CONFIG.softwarePixelBudget:CONFIG.webglPixelBudget;
  screenScale=Math.min(window.devicePixelRatio||1,engine.software?CONFIG.softwareMaxPixelRatio:CONFIG.webglMaxPixelRatio,Math.sqrt(budget/(W*H)));
  view.width=Math.max(1,Math.round(W*screenScale));view.height=Math.max(1,Math.round(H*screenScale));
  pixelRatio=Math.min(window.devicePixelRatio||1,CONFIG.maxHudPixelRatio);
  hud.width=Math.round(W*pixelRatio);hud.height=Math.round(H*pixelRatio);ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
  uiScale=clamp(Math.min(H/780,W/1100),.72,1.32);
  if(W/H<.8)uiScale=.79;
  pointer.valid=false;shadowDirty=true
}
/* Смена ориентации может породить несколько resize-событий с промежуточными
   размерами. Объединяем их в один кадр и делаем контрольный пересчёт после
   завершения системной анимации поворота; split-screen читает W/H на каждом кадре. */
let resizeFrame=0,orientationResizeTimer=0;
function scheduleResize(settle=false){
  if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resize()});
  if(settle){
    clearTimeout(orientationResizeTimer);
    orientationResizeTimer=setTimeout(()=>{
      orientationResizeTimer=0;
      if(!resizeFrame)resizeFrame=requestAnimationFrame(()=>{resizeFrame=0;resize()})
    },180)
  }
}
window.addEventListener("resize",()=>scheduleResize(),{passive:true});
window.addEventListener("orientationchange",()=>scheduleResize(true),{passive:true});
window.visualViewport?.addEventListener("resize",()=>scheduleResize(),{passive:true});
window.screen?.orientation?.addEventListener?.("change",()=>scheduleResize(true));
let previewLevel=null;
if(editorPreview){
  try{previewLevel=JSON.parse(localStorage.getItem("ta_editor_preview_level")||"null")}catch(e){console.error("Preview data parse failed",e)}
  if(!previewLevel)throw new Error("Нет данных карты предпросмотра. Вернитесь в редактор и запустите просмотр ещё раз.");
  currentLevel=validateLevel(previewLevel);setLevelBounds(currentLevel);themeIndex=currentLevel.themeIndex??0;T=THEMES[themeIndex];seed=currentLevel.seed??T.seed;
}else{
  try{
    const savedSize=Number(localStorage.getItem("ta_world_size"));
    if([60,80,100,140].includes(savedSize))$("worldSize").value=String(savedSize);
    const savedClass=localStorage.getItem("ta_tank_class");
    if(TANK_CLASSES[savedClass])selectedTankClass=savedClass;
    $("tankClass").value=selectedTankClass
  }catch(e){}
  HALF=clamp(Number($("worldSize").value)||80,60,140);
  let requestedLevelId="";
  try{requestedLevelId=localStorage.getItem("ta_selected_level")||""}catch(e){}
  const registeredLevel=window.TANK_ARENA_LEVELS&&window.TANK_ARENA_LEVELS[requestedLevelId];
  currentLevel=validateLevel(registeredLevel||generateRandomArena(HALF));setLevelBounds(currentLevel);themeIndex=currentLevel.themeIndex??0;T=THEMES[themeIndex];seed=currentLevel.seed??T.seed;
}
const levelSelect=$("levelPick");
if(levelSelect){
  for(const entry of (window.TANK_ARENA_LEVEL_FILES||[])){
    const level=window.TANK_ARENA_LEVELS&&window.TANK_ARENA_LEVELS[entry.id];
    if(!level)continue;
    const option=document.createElement("option");option.value=entry.id;option.textContent=level.name||entry.id;levelSelect.appendChild(option);
  }
  levelSelect.value=currentLevel.id&&window.TANK_ARENA_LEVELS&&window.TANK_ARENA_LEVELS[currentLevel.id]?"": "random";
  if(window.TANK_ARENA_LEVELS&&window.TANK_ARENA_LEVELS[currentLevel.id])levelSelect.value=currentLevel.id;
}
makeWorld();makeModels();makeMapBase();buildNav();resize();resetMatch();
/* Закрытый тестовый интерфейс включается только явным query-параметром
   браузерного E2E; в обычной игре второй локальный игрок не создаётся. */
if(new URLSearchParams(location.search).has("e2eTouch")){
  window.__TA_E2E__={
    enableTouchMode(){setTouch();return mobile},
    enableLocalDuel(){
      if(state!=="run")throw new Error("Матч должен быть запущен до подключения P2");
      let player=playerContexts.find(item=>item.slot===2);
      if(!player){
        const tank=tanks[1];tank.tankClass=selectedTankClass;tank.stats=TANK_CLASSES[selectedTankClass]||TANK_CLASSES.medium;tank.hp=tank.stats.hp;me.inv=1e6;tank.inv=1e6;
        player=registerPlayerContext(tank,2);updateHUD(true)
      }
      return true
    },
    snapshot(){
      return playerContexts.map(player=>({
        slot:player.slot,gun:player.tank.gun,look:player.camera.look,
        move:{x:player.input.move.x,y:player.input.move.y},
        fire:{held:player.input.fire.held,queued:player.input.fire.queued},
        pointerValid:player.input.pointer.valid
      }))
    }
  }
}
if(editorPreview){tanks.length=0;state="menu";started=false;view.focus();window.focus();editorCamera.x=0;editorCamera.y=Math.max(22,HALF*.58);editorCamera.z=-HALF*1.32;editorCamera.yaw=Math.PI;editorCamera.pitch=-.36;editorCamera.speed=Math.max(2.5,HALF*.045);document.body.classList.add("editor-preview");$("ui").hidden=true;$("hud").hidden=true;$("screenShade").hidden=true;$("overlay").hidden=true;view.style.cursor="grab";view.addEventListener("pointerdown",e=>{view.focus();window.focus();editorCamera.drag={x:e.clientX,y:e.clientY};view.setPointerCapture(e.pointerId);e.preventDefault()});view.addEventListener("pointermove",e=>{if(!editorCamera.drag)return;const d=editorCamera.drag;editorCamera.yaw-=(e.clientX-d.x)*.0045;editorCamera.pitch=clamp(editorCamera.pitch-(e.clientY-d.y)*.0035,-1.35,.35);d.x=e.clientX;d.y=e.clientY});view.addEventListener("pointerup",()=>editorCamera.drag=null);view.addEventListener("pointercancel",()=>editorCamera.drag=null);view.addEventListener("wheel",e=>{e.preventDefault();editorCamera.speed=clamp(editorCamera.speed*(e.deltaY<0?1.12:.89),1,HALF*.16)},{passive:false})}
syncUI();
$("biomeName").textContent=T.name;
if(levelSelect){
  levelSelect.value=window.TANK_ARENA_LEVELS&&window.TANK_ARENA_LEVELS[currentLevel.id]?currentLevel.id:"random";
  levelSelect.onchange=()=>{
    try{
      if(levelSelect.value==="random"){
        try{localStorage.removeItem("ta_selected_level")}catch(e){}
        rebuildGeneratedMap();
      }else rebuildRegisteredLevel(levelSelect.value);
      soundFx("click");
    }catch(error){announce("Не удалось загрузить уровень: "+String(error.message||error),3);levelSelect.value=window.TANK_ARENA_LEVELS&&window.TANK_ARENA_LEVELS[currentLevel.id]?currentLevel.id:"random";}
  };
}
$("biomePrev").onclick=()=>{applyTheme(themeIndex-1);soundFx("click")};
$("worldSize").onchange=()=>{try{localStorage.setItem("ta_world_size",$("worldSize").value)}catch(e){}soundFx("click")};
$("tankClass").onchange=()=>{
  const choice=$("tankClass").value;
  if(!TANK_CLASSES[choice])return;
  selectedTankClass=choice;
  try{localStorage.setItem("ta_tank_class",choice)}catch(e){}
  resetMatch();announce("Выбран танк: "+TANK_CLASSES[choice].label,1.5);soundFx("click")
};
$("newMap").onclick=()=>{rebuildGeneratedMap();soundFx("click")};
$("biomeNext").onclick=()=>{applyTheme(themeIndex+1);soundFx("click")};
let last=performance.now(),lastMap=-100,lastRender=-100,first=true;
let runtimeFailed=false;
function showRuntimeFailure(error){
  if(runtimeFailed)return;
  runtimeFailed=true;
  const panel=document.createElement("pre");
  panel.id="runtimeFailure";
  panel.style.cssText="position:fixed;z-index:100000;left:16px;right:16px;bottom:16px;max-height:42vh;overflow:auto;margin:0;padding:16px;border:2px solid #ff625b;border-radius:10px;background:#210f13f2;color:#fff;font:13px/1.5 monospace;white-space:pre-wrap;user-select:text";
  panel.textContent="TANK ARENA: ошибка игрового кадра\\n"+String(error&&error.stack||error||"Неизвестная ошибка");
  document.body.appendChild(panel);
  console.error("TANK ARENA runtime stopped:",error);
}
window.addEventListener("error",e=>{if(e.message)showRuntimeFailure(e.error||e.message)});
window.addEventListener("unhandledrejection",e=>showRuntimeFailure(e.reason));
function loop(stamp){
  requestAnimationFrame(loop);
  if(runtimeFailed||document.hidden){last=stamp;return}
  try{
    const frameInterval=engine.software?(state==="run"?32:85):(state==="run"?0:32);
    if(!first&&stamp-lastRender<frameInterval)return;
    first=false;lastRender=stamp;
    let dt=clamp((stamp-last)/1000,0,.095);last=stamp;realTime=stamp*.001;
    pollPad();pollSecondaryPad();
    if(state==="run"){
      let pieces=Math.max(1,Math.ceil(dt/.019));
      for(let i=0;i<pieces&&state==="run";i++)simulate(dt/pieces)
    }
    aimTarget=getAimTarget();
    renderPlayerViews(stamp);updateHUD();updateMotor();
    if(stamp-lastMap>42||state==="menu"){
      drawMap(miniCtx,false,primaryPlayerContext);
      for(const player of playerContexts)if(player.slot!==1&&player.hud.elements?.minimap)drawMap(player.hud.elements.minimap.getContext("2d"),false,player);
      lastMap=stamp
    }
  }catch(error){showRuntimeFailure(error)}
}
loop(performance.now());
})();
