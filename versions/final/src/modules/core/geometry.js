import { TAU, cos, sin, hypot } from './math.js';


export function appendBlockVertices(vertices, x, y, z, width, height, depth, color, angle = 0, roll = 0) {
  const a=width*.5,b=height*.5,c=depth*.5,ca=cos(angle),sa=sin(angle),cr=cos(roll),sr=sin(roll);
  const vertex=(i,j,k)=>{const u=i*cr-j*sr;return [x+u*ca+k*sa,y+i*sr+j*cr,z+k*ca-u*sa]};
  const A=vertex(-a,-b,-c),B=vertex(a,-b,-c),C=vertex(a,b,-c),D=vertex(-a,b,-c);
  const E=vertex(-a,-b,c),F=vertex(a,-b,c),G=vertex(a,b,c),H=vertex(-a,b,c);
  appendQuadVertices(vertices,A,B,C,D,color,.82);appendQuadVertices(vertices,E,F,G,H,color,.98);
  appendQuadVertices(vertices,A,E,H,D,color,1.02);appendQuadVertices(vertices,B,F,G,C,color,.74);
  appendQuadVertices(vertices,D,C,G,H,color,1.12);appendQuadVertices(vertices,A,B,F,E,color,.64);
  return vertices;
}
export function appendColumnVertices(vertices,x,y,z,rb,rt,h,color,n=10,start=0){
  for(let i=0;i<n;i++){
    const a=start+i*TAU/n,b=start+(i+1)*TAU/n;
    const p=[x+cos(a)*rb,y,z+sin(a)*rb],q=[x+cos(b)*rb,y,z+sin(b)*rb];
    const u=[x+cos(a)*rt,y+h,z+sin(a)*rt],v=[x+cos(b)*rt,y+h,z+sin(b)*rt];
    const k=.88+.18*sin(a-b*.02)-.13*cos(a);
    if(rt)appendQuadVertices(vertices,p,q,v,u,color,k);else appendTriangleVertices(vertices,p,q,u,color,k);
    if(rt)appendTriangleVertices(vertices,[x,y+h,z],u,v,color,1.12);
    if(rb)appendTriangleVertices(vertices,[x,y,z],q,p,color,.68);
  }return vertices;
}
export function appendBlobVertices(vertices,x,y,z,w,h,d,color,n=7,tilt=0){
  const top=[x+tilt,y+h,z],bottom=[x,y-h,z];
  for(let i=0;i<n;i++){
    const a=i*TAU/n,b=(i+1)*TAU/n;
    const va=[x+cos(a)*w,y,z+sin(a)*d],vb=[x+cos(b)*w,y,z+sin(b)*d];
    const ua=[x+cos(a+.18)*w*.72+tilt*.5,y+h*.64,z+sin(a+.18)*d*.72];
    const ub=[x+cos(b+.18)*w*.72+tilt*.5,y+h*.64,z+sin(b+.18)*d*.72];
    const k=.92+.1*sin(a)-.12*cos(a);
    appendTriangleVertices(vertices,bottom,va,vb,color,k*.77);
    appendQuadVertices(vertices,va,vb,ub,ua,color,k);
    appendTriangleVertices(vertices,top,ua,ub,color,k*1.13);
  }return vertices;
}
export function appendBeamVertices(vertices,a,b,r,color){
  let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],len=hypot(x,y,z)||.01;
  x/=len;y/=len;z/=len;
  const u=hypot(x,z),v=u<.001?[1,0,0]:[-z/u,0,x/u];
  const w=[y*v[2]-z*v[1],z*v[0]-x*v[2],x*v[1]-y*v[0]];
  const p=(o,i,j)=>[o[0]+(v[0]*i+w[0]*j)*r,o[1]+(v[1]*i+w[1]*j)*r,o[2]+(v[2]*i+w[2]*j)*r];
  const aa=[p(a,1,1),p(a,-1,1),p(a,-1,-1),p(a,1,-1)],bb=[p(b,1,1),p(b,-1,1),p(b,-1,-1),p(b,1,-1)];
  for(let i=0;i<4;i++)appendQuadVertices(vertices,aa[i],aa[(i+1)%4],bb[(i+1)%4],bb[i],color,.8+i*.085);
  appendQuadVertices(vertices,...aa,color,.77);appendQuadVertices(vertices,...bb,color,1.05);
  return vertices;
}
export function appendDiskVertices(vertices,x,y,z,r,color,rz=r,n=14){
  for(let i=0;i<n;i++){const a=i*TAU/n,b=(i+1)*TAU/n;
    appendTriangleVertices(vertices,[x,y,z],[x+cos(a)*r,y,z+sin(a)*rz],[x+cos(b)*r,y,z+sin(b)*rz],color);
  }return vertices;
}

/** Pack renderer triangles into the existing seven-float vertex layout. */
export function appendTriangleVertices(vertices, a, b, c, color, intensity = 1, wind = false) {
  const red = Math.min(1, (color >> 16 & 255) * intensity / 255);
  const green = Math.min(1, (color >> 8 & 255) * intensity / 255);
  const blue = Math.min(1, (color & 255) * intensity / 255);
  const effect = color > 0xffffff ? 1 : 0;
  vertices.push(
    a[0], a[1], a[2], red, green, blue, effect,
    b[0], b[1], b[2], red, green, blue, effect,
    c[0], c[1], c[2], red, green, blue, wind ? -1 : effect
  );
  return vertices;
}

/** Append two triangles in the renderer's established quad winding order. */
export function appendQuadVertices(vertices, a, b, c, d, color, intensity = 1) {
  appendTriangleVertices(vertices, a, b, c, color, intensity);
  appendTriangleVertices(vertices, a, c, d, color, intensity);
  return vertices;
}

/** Build a fresh vertex stream through a callback, then pack it for renderer upload. */
export function buildGeometryData(builder) {
  const vertices = [];
  builder(vertices);
  return createGeometryData(vertices);
}

/** Convert the renderer's packed vertex stream into upload-ready geometry data. */
export function createGeometryData(vertices) {
  return {
    n: vertices.length / 7,
    data: new Float32Array(vertices),
  };
}
