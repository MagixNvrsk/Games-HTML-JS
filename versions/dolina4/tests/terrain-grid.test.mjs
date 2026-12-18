import test from 'node:test';
import assert from 'node:assert/strict';
import { createTerrainGrid } from '../src/world/terrain-grid.js';
class Color { constructor() { this.r = 0; this.g = 0; this.b = 0; } }
const height = (x, z) => Math.sin(x * .013) * 4 + Math.cos(z * .017) * 3 + x * .002 - z * .001;
function terrainColor(x, z, slope, out) { out.r=(x+250)/500+slope*.03; out.g=(z+250)/500-slope*.02; out.b=(Math.sin(x*.01+z*.02)+1)*.5; return out; }
function legacy({chunkX,chunkZ,chunkSize,segments}) {
 const n=segments,st=chunkSize/n,N=n+1,M=N+1,X0=chunkX,Z0=chunkZ;
 const pos=new Float32Array(N*N*3),colr=new Float32Array(N*N*3),uv=new Float32Array(N*N*2),hs=new Float32Array(M*M),idx=[];
 for(let iz=0;iz<M;iz++)for(let ix=0;ix<M;ix++)hs[iz*M+ix]=height(X0+ix*st,Z0+iz*st);
 const color=new Color();
 for(let iz=0;iz<N;iz++)for(let ix=0;ix<N;ix++){
  const i=iz*N+ix,x=X0+ix*st,z=Z0+iz*st,y=hs[iz*M+ix],slope=Math.hypot(hs[iz*M+ix+1]-y,hs[(iz+1)*M+ix]-y)/st;
  pos[i*3]=x;pos[i*3+1]=y;pos[i*3+2]=z;uv[i*2]=x/7;uv[i*2+1]=z/7;terrainColor(x,z,slope,color);
  colr[i*3]=color.r;colr[i*3+1]=color.g;colr[i*3+2]=color.b;
 }
 for(let z=0;z<n;z++)for(let x=0;x<n;x++){const a=z*N+x,b=a+1,c=a+N,d=c+1;idx.push(a,c,b,b,c,d)}
 return {pos,colr,uv,idx,heights:hs,vertexCount:N*N,segments:n};
}
function equalTyped(a,b){assert.equal(a.length,b.length);for(let i=0;i<a.length;i++)assert.equal(a[i],b[i],`value at ${i}`)}
test('terrain grid matches legacy vertex, color, UV, height and index buffers',()=>{
 for(const p of [{chunkX:0,chunkZ:0,chunkSize:64,segments:32},{chunkX:-192,chunkZ:64,chunkSize:64,segments:32},{chunkX:128,chunkZ:-256,chunkSize:64,segments:16},{chunkX:7.5,chunkZ:-11.25,chunkSize:48,segments:12}]){
  const a=createTerrainGrid({...p,height,terrainColor,createColor:()=>new Color()}),b=legacy(p);
  for(const k of ['pos','colr','uv','heights'])equalTyped(a[k],b[k]);
  assert.deepEqual(a.idx,b.idx);assert.equal(a.vertexCount,b.vertexCount);assert.equal(a.segments,b.segments);
 }
});
test('height sampling and color callbacks retain row-major call order',()=>{
 const calls=[],p={chunkX:10,chunkZ:-20,chunkSize:8,segments:2};
 createTerrainGrid({...p,height:(x,z)=>{calls.push(['h',x,z]);return x+z;},terrainColor:(x,z,s,o)=>{calls.push(['c',x,z,s]);o.r=1;o.g=2;o.b=3;},createColor:()=>new Color()});
 assert.deepEqual(calls.slice(0,16),[['h',10,-20],['h',14,-20],['h',18,-20],['h',22,-20],['h',10,-16],['h',14,-16],['h',18,-16],['h',22,-16],['h',10,-12],['h',14,-12],['h',18,-12],['h',22,-12],['h',10,-8],['h',14,-8],['h',18,-8],['h',22,-8]]);
 assert.equal(calls.filter(c=>c[0]==='c').length,9);
});
