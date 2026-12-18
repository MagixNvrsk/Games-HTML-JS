/* Движок низкополигонального мира */
const worldCanvas=$('world'),skyCanvas=$('sky'),effects=$('effects');
let gl=null,softCtx=null,program=null,U={},geometry=[],initialized=false,contextLost=false,contextObserver=null,shaderConfig=null;
let chunks=[],buckets=new Map(),pile=null,actors=[],decor=false,meshes={};
let camera={x:0,y:0,z:0,f:1,r:[1,0,0],u:[0,1,0],v:[0,0,-1]};
let fog=[.95,.88,.7],ambient=[1,1,1],night=0,far=165,softFaces=[];
function configureRendererGL(context){
 context.enableVertexAttribArray(0);context.enableVertexAttribArray(1);
 context.enable(context.DEPTH_TEST);context.depthFunc(context.LEQUAL);context.disable(context.CULL_FACE);context.clearColor(0,0,0,0);
}
function rebuildRendererResources(){
 const resources=createWebGLRendererResources(gl,{...shaderConfig,geometries:geometry,configure:configureRendererGL});
 program=resources.program;U=resources.uniforms;
 geometry.forEach((m,i)=>{m.buffer=resources.buffers[i]});
 contextLost=false;
}
function initRenderer(){
 if(initialized)return;
 initialized=true;
 gl=createWebGLContext(worldCanvas,{antialias:!mobile,alpha:true,premultipliedAlpha:false,powerPreference:'high-performance'});
 if(!gl){softCtx=worldCanvas.getContext('2d');return}
 const vs=`precision highp float;
 attribute vec3 aPosition;
 attribute vec4 aColor;
 uniform vec3 eye,axisR,axisU,axisF,offset,light;
 uniform vec2 lens;
 uniform vec4 turn;
 uniform float scale,clock;
 varying vec3 color;
 varying float distanceToEye;
 void main(){
  vec3 p=aPosition*scale;
  if(aColor.w<-.5){p.x+=.085*sin(clock*1.35+p.x*.45+p.z*.28);p.z+=.04*cos(clock+p.z*.32);}
  p.xy=mat2(turn.z,turn.w,-turn.w,turn.z)*p.xy;
  p.xz=mat2(turn.x,-turn.y,turn.y,turn.x)*p.xz;
  vec3 d=p+offset-eye;
  float z=dot(d,axisF);
  gl_Position=vec4(dot(d,axisR)*lens.x,dot(d,axisU)*lens.y,z*1.00045-.115,z);
  color=aColor.rgb*mix(light,vec3(1.0),max(0.,aColor.w));
  distanceToEye=length(d);
 }`;
 const fs=`precision mediump float;
 varying vec3 color;
 varying float distanceToEye;
 uniform vec3 fogColor;
 uniform float horizon;
 void main(){
  float a=smoothstep(24.0,horizon,distanceToEye);
  gl_FragColor=vec4(mix(color,fogColor,a*.97),1.);
 }`;
 shaderConfig={
  vertexSource:vs,fragmentSource:fs,
  attributes:[{name:'aPosition',location:0},{name:'aColor',location:1}],
  uniforms:['eye','axisR','axisU','axisF','offset','light','lens','turn','scale','clock','fogColor','horizon']
 };
 contextObserver=observeWebGLContext(worldCanvas,{
  onLost(){
   contextLost=true;program=null;U={};
   for(const m of geometry)m.buffer=null;
  },
  onRestored(){
   try{rebuildRendererResources()}
   catch(error){contextLost=true;console.error('WebGL resources could not be restored',error)}
  }
 });
 rebuildRendererResources();
}
function pack({n,data}){
 const m={n,data,a:data,buffer:null};
 if(gl&&!contextLost)m.buffer=createStaticBuffer(gl,data);
 geometry.push(m);return m;
}
function model(builder){
 const old=pile,oldDec=decor;
 let m;
 try{
  decor=false;
  const packed=buildGeometryData(vertices=>{pile=vertices;builder()});
  m=pack(packed);
 }finally{pile=old;decor=oldDec}
 return m;
}
function batch(x,z,detail=false){
 const a=Math.floor(x/24),b=Math.floor(z/24),k=a+','+b+','+(detail?1:0);
 let chunk=buckets.get(k);
 if(!chunk){chunk={x:a*24+12,z:b*24+12,detail,a:[]};buckets.set(k,chunk)}
 pile=chunk.a;decor=detail;
}
function tri(a,b,c,col,k=1,wind=false){appendTriangleVertices(pile,a,b,c,col,k,wind)}
function quad(a,b,c,d,col,k=1){appendQuadVertices(pile,a,b,c,d,col,k)}
function block(x,y,z,w,h,d,col,angle=0,roll=0){appendBlockVertices(pile,x,y,z,w,h,d,col,angle,roll)}
function column(x,y,z,rb,rt,h,col,n=10,start=0){appendColumnVertices(pile,x,y,z,rb,rt,h,col,n,start)}
function blob(x,y,z,w,h,d,col,n=7,tilt=0){appendBlobVertices(pile,x,y,z,w,h,d,col,n,tilt)}
function beam(a,b,r,c){appendBeamVertices(pile,a,b,r,c)}
function disk(x,y,z,r,c,rz=r,n=14){appendDiskVertices(pile,x,y,z,r,c,rz,n)}
function project(x,y,z){
 const a=x-camera.x,b=y-camera.y,c=z-camera.z;
 let d=a*camera.v[0]+b*camera.v[1]+c*camera.v[2];
 if(d<.12)return null;
 return {x:W*.5+(a*camera.r[0]+c*camera.r[2])*camera.f/d,y:H*.5-(a*camera.u[0]+b*camera.u[1]+c*camera.u[2])*camera.f/d,d};
}
function softDraw(m,x,y,z,angle,scale,roll){
 const a=m.a,ca=cos(angle),sa=sin(angle),cr=cos(roll),sr=sin(roll),cam=camera,distLimit=100;
 for(let k=0;k<a.length;k+=21){
  let pts=[],depth=0,bad=0;
  for(let j=k;j<k+21;j+=7){
   let u=(a[j]*cr-a[j+1]*sr)*scale;
   let X=x+u*ca+a[j+2]*sa*scale-cam.x,Y=y+(a[j]*sr+a[j+1]*cr)*scale-cam.y,Z=z+a[j+2]*ca*scale-u*sa-cam.z;
   let dz=X*cam.v[0]+Y*cam.v[1]+Z*cam.v[2];
   pts.push([X*cam.r[0]+Z*cam.r[2],X*cam.u[0]+Y*cam.u[1]+Z*cam.u[2],dz]);
   depth+=dz;if(dz<.12)bad++;
  }
  if(bad===3||depth/3>distLimit)continue;
  if(bad){
   let pp=[];
   for(let i=0;i<3;i++){
    let p=pts[i],q=pts[(i+1)%3],A=p[2]>=.12,B=q[2]>=.12;
    if(A)pp.push(p);
    if(A!==B){let t=(.12-p[2])/(q[2]-p[2]);pp.push([mix(p[0],q[0],t),mix(p[1],q[1],t),.12])}
   }
   pts=pp;
  }
  const screen=pts.map(v=>[W/2+v[0]*cam.f/v[2],H/2-v[1]*cam.f/v[2]]);
  if(screen.every(v=>v[0]<0)||screen.every(v=>v[0]>W)||screen.every(v=>v[1]<0)||screen.every(v=>v[1]>H))continue;
  const f=smooth(20,95,depth/3),col=[0,1,2].map(i=>mix(a[k+3+i]*(a[k+6]>0?1:ambient[i]),fog[i],f));
  softFaces.push([depth/3,screen,cssRGB(col)]);
 }
}
function drawMesh(m,x=0,y=0,z=0,angle=0,scale=1,roll=0){
 if(!m)return;
 if(!gl){softDraw(m,x,y,z,angle,scale,roll);return}
 gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);gl.vertexAttribPointer(1,4,gl.FLOAT,false,28,12);
 gl.uniform3f(U.offset,x,y,z);gl.uniform4f(U.turn,cos(angle),sin(angle),cos(roll),sin(roll));gl.uniform1f(U.scale,scale);
 gl.drawArrays(gl.TRIANGLES,0,m.n);
}
function drawScene(){
 if(contextLost)return;
 if(gl){
  gl.viewport(0,0,worldCanvas.width,worldCanvas.height);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
  gl.uniform3f(U.eye,camera.x,camera.y,camera.z);
  gl.uniform3fv(U.axisR,camera.r);gl.uniform3fv(U.axisU,camera.u);gl.uniform3fv(U.axisF,camera.v);
  gl.uniform2f(U.lens,2*camera.f/W,2*camera.f/H);gl.uniform3fv(U.light,ambient);gl.uniform3fv(U.fogColor,fog);gl.uniform1f(U.horizon,far);gl.uniform1f(U.clock,time);
 }else softFaces=[];
 for(const q of chunks){
  let dx=q.x-player.x,dz=q.z-player.z,d=hypot(dx,dz);
  if(q.detail&&d>(gl?(mobile?46:63):25))continue;
  if(!gl&&d>112)continue;
  if(d>far+34)continue;
  if(dx*camera.v[0]+dz*camera.v[2]<-31&&d>35)continue;
  drawMesh(q.m);
 }
 for(let a of actors)a();
 if(!gl){
  const c=softCtx;c.setTransform(worldCanvas.width/W,0,0,worldCanvas.height/H,0,0);c.clearRect(0,0,W,H);
  softFaces.sort((a,b)=>b[0]-a[0]);
  for(let f of softFaces){
   c.beginPath();c.moveTo(...f[1][0]);for(let i=1;i<f[1].length;i++)c.lineTo(...f[1][i]);c.closePath();c.fillStyle=f[2];c.fill();
  }
 }
}

