/* Движок низкополигонального мира */
const worldCanvas=$('world'),skyCanvas=$('sky'),effects=$('effects');
let gl=null,softCtx=null,program=null,U={},geometry=[],initialized=false;
let chunks=[],buckets=new Map(),pile=null,actors=[],decor=false,meshes={};
let camera={x:0,y:0,z:0,f:1,r:[1,0,0],u:[0,1,0],v:[0,0,-1]};
let fog=[.95,.88,.7],ambient=[1,1,1],night=0,far=165,softFaces=[];
function initRenderer(){
 if(initialized)return;
 initialized=true;
 try{gl=worldCanvas.getContext('webgl',{antialias:!mobile,alpha:true,premultipliedAlpha:false,powerPreference:'high-performance'})}catch(e){}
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
 function shader(type,src){let s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s}
 program=gl.createProgram();
 gl.attachShader(program,shader(gl.VERTEX_SHADER,vs));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,fs));
 gl.bindAttribLocation(program,0,'aPosition');gl.bindAttribLocation(program,1,'aColor');
 gl.linkProgram(program);gl.useProgram(program);
 for(let k of ['eye','axisR','axisU','axisF','offset','light','lens','turn','scale','clock','fogColor','horizon'])U[k]=gl.getUniformLocation(program,k);
 gl.enableVertexAttribArray(0);gl.enableVertexAttribArray(1);
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.disable(gl.CULL_FACE);gl.clearColor(0,0,0,0);
}
function rgb(n){return [(n>>>16&255)/255,(n>>>8&255)/255,(n&255)/255]}
function hex(n){return '#'+(n&0xffffff).toString(16).padStart(6,'0')}
function cssRGB(a){return `rgb(${a.map(x=>Math.round(clamp(x,0,1)*255)).join(',')})`}
function blend(a,b,t){return ((mix(a>>16&255,b>>16&255,t)|0)<<16)|((mix(a>>8&255,b>>8&255,t)|0)<<8)|(mix(a&255,b&255,t)|0)}
function pack(a){
 const m={n:a.length/7};
 const data=new Float32Array(a);
 if(gl){m.buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,m.buffer);gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW)}
 else m.a=data;
 geometry.push(m);return m;
}
function model(builder){
 const old=pile,oldDec=decor;pile=[];decor=false;builder();let m=pack(pile);pile=old;decor=oldDec;return m;
}
function batch(x,z,detail=false){
 const a=Math.floor(x/24),b=Math.floor(z/24),k=a+','+b+','+(detail?1:0);
 let chunk=buckets.get(k);
 if(!chunk){chunk={x:a*24+12,z:b*24+12,detail,a:[]};buckets.set(k,chunk)}
 pile=chunk.a;decor=detail;
}
function tri(a,b,c,col,k=1,wind=false){
 const R=Math.min(1,(col>>16&255)*k/255),G=Math.min(1,(col>>8&255)*k/255),Bl=Math.min(1,(col&255)*k/255),e=col>0xffffff?1:0;
 pile.push(a[0],a[1],a[2],R,G,Bl,e,b[0],b[1],b[2],R,G,Bl,e,c[0],c[1],c[2],R,G,Bl,wind?-1:e);
}
function quad(a,b,c,d,col,k=1){tri(a,b,c,col,k);tri(a,c,d,col,k)}
function block(x,y,z,w,h,d,col,angle=0,roll=0){
 let a=w*.5,b=h*.5,c=d*.5,ca=cos(angle),sa=sin(angle),cr=cos(roll),sr=sin(roll);
 function v(i,j,k){const u=i*cr-j*sr;return [x+u*ca+k*sa,y+i*sr+j*cr,z+k*ca-u*sa]}
 let A=v(-a,-b,-c),B=v(a,-b,-c),C=v(a,b,-c),D=v(-a,b,-c),E=v(-a,-b,c),F=v(a,-b,c),G=v(a,b,c),H=v(-a,b,c);
 quad(A,B,C,D,col,.82);quad(E,F,G,H,col,.98);quad(A,E,H,D,col,1.02);quad(B,F,G,C,col,.74);quad(D,C,G,H,col,1.12);quad(A,B,F,E,col,.64);
}
function column(x,y,z,rb,rt,h,col,n=10,start=0){
 for(let i=0;i<n;i++){
  let a=start+i*TAU/n,b=start+(i+1)*TAU/n;
  let p=[x+cos(a)*rb,y,z+sin(a)*rb],q=[x+cos(b)*rb,y,z+sin(b)*rb],u=[x+cos(a)*rt,y+h,z+sin(a)*rt],v=[x+cos(b)*rt,y+h,z+sin(b)*rt];
  let k=.88+.18*sin(a-b*.02)-.13*cos(a);
  if(rt)quad(p,q,v,u,col,k);else tri(p,q,u,col,k);
  if(rt)tri([x,y+h,z],u,v,col,1.12);
  if(rb)tri([x,y,z],q,p,col,.68);
 }
}
function blob(x,y,z,w,h,d,col,n=7,tilt=0){
 let top=[x+tilt,y+h,z],bottom=[x,y-h,z];
 for(let i=0;i<n;i++){
  let a=i*TAU/n,b=(i+1)*TAU/n;
  let va=[x+cos(a)*w,y,z+sin(a)*d],vb=[x+cos(b)*w,y,z+sin(b)*d];
  let ua=[x+cos(a+.18)*w*.72+tilt*.5,y+h*.64,z+sin(a+.18)*d*.72],ub=[x+cos(b+.18)*w*.72+tilt*.5,y+h*.64,z+sin(b+.18)*d*.72];
  let k=.92+.1*sin(a)-.12*cos(a);
  tri(bottom,va,vb,col,k*.77);quad(va,vb,ub,ua,col,k);tri(top,ua,ub,col,k*1.13);
 }
}
function beam(a,b,r,c){
 let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],len=hypot(x,y,z)||.01;
 x/=len;y/=len;z/=len;
 let u=hypot(x,z),v=u<.001?[1,0,0]:[-z/u,0,x/u];
 let w=[y*v[2]-z*v[1],z*v[0]-x*v[2],x*v[1]-y*v[0]];
 const p=(o,i,j)=>[o[0]+(v[0]*i+w[0]*j)*r,o[1]+(v[1]*i+w[1]*j)*r,o[2]+(v[2]*i+w[2]*j)*r];
 const aa=[p(a,1,1),p(a,-1,1),p(a,-1,-1),p(a,1,-1)],bb=[p(b,1,1),p(b,-1,1),p(b,-1,-1),p(b,1,-1)];
 for(let i=0;i<4;i++)quad(aa[i],aa[(i+1)%4],bb[(i+1)%4],bb[i],c,.8+i*.085);
 quad(...aa,c,.77);quad(...bb,c,1.05);
}
function disk(x,y,z,r,c,rz=r,n=14){
 for(let i=0;i<n;i++){
  let a=i*TAU/n,b=(i+1)*TAU/n;
  tri([x,y,z],[x+cos(a)*r,y,z+sin(a)*rz],[x+cos(b)*r,y,z+sin(b)*rz],c);
 }
}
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

