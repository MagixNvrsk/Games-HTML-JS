/* Convert a parsed Three.js glTF scene into renderer-neutral TANK ARENA vertex data.
 * This module intentionally has no Three.js import: GLTFLoader stays in the editor-only bundle.
 */
(function(root){
  "use strict";
  function finite(n){return typeof n==="number"&&Number.isFinite(n)}
  function point(e,x,y,z){
    return [e[0]*x+e[4]*y+e[8]*z+e[12],e[1]*x+e[5]*y+e[9]*z+e[13],e[2]*x+e[6]*y+e[10]*z+e[14]];
  }
  function normalMatrix(e){
    const a=e[0],b=e[4],c=e[8],d=e[1],f=e[5],g=e[9],h=e[2],i=e[6],j=e[10];
    const A=f*j-g*i,B=g*h-d*j,C=d*i-f*h,D=c*i-b*j,E=a*j-c*h,F=b*h-a*i,G=b*g-c*f,H=c*d-a*g,I=a*f-b*d;
    const det=a*A+b*B+c*C;
    if(!finite(det)||Math.abs(det)<1e-12)throw new Error("GLB содержит вырожденную трансформацию узла");
    const q=1/det;
    return [A*q,D*q,G*q,B*q,E*q,H*q,C*q,F*q,I*q];
  }
  function transformNormal(m,x,y,z){
    const nx=m[0]*x+m[1]*y+m[2]*z,ny=m[3]*x+m[4]*y+m[5]*z,nz=m[6]*x+m[7]*y+m[8]*z;
    const l=Math.hypot(nx,ny,nz)||1;
    return [nx/l,ny/l,nz/l];
  }
  function colorFor(material){
    const c=material&&material.color;
    return c&&finite(c.r)&&finite(c.g)&&finite(c.b)?[c.r,c.g,c.b]:[1,1,1];
  }
  function convert(gltf,options){
    options=options||{};
    if(!gltf||!gltf.scene)throw new Error("GLTFLoader не вернул сцену");
    const meshes=[],bounds={minX:Infinity,minY:Infinity,minZ:Infinity,maxX:-Infinity,maxY:-Infinity,maxZ:-Infinity};
    let vertexCount=0;
    function visit(node){
      if(!node||node.visible===false)return;
      if(node.isSkinnedMesh||node.isInstancedMesh||node.morphTargetInfluences)throw new Error("GLB skinning, instancing и morph targets пока не поддерживаются");
      if(node.isMesh&&node.geometry){
        if(Array.isArray(node.material)&&node.material.length>1)throw new Error("GLB mesh с несколькими материалами пока не поддерживается");
        const g=node.geometry,p=g.attributes&&g.attributes.position,n=g.attributes&&g.attributes.normal,vc=g.attributes&&g.attributes.color;
        if(!p||!p.array||p.itemSize<3)throw new Error("У GLB mesh отсутствуют позиции вершин");
        if(!n||!n.array||n.itemSize<3)throw new Error("GLB mesh должен содержать normals");
        const matrix=node.matrixWorld&&node.matrixWorld.elements;
        if(!matrix||matrix.length!==16)throw new Error("У GLB mesh отсутствует matrixWorld");
        const nm=normalMatrix(matrix),idx=g.index&&g.index.array,indices=idx?Array.from(idx):Array.from({length:p.count},(_,i)=>i);
        if(indices.length%3)throw new Error("Геометрия GLB должна состоять из треугольников");
        const materials=Array.isArray(node.material)?node.material:[node.material],material=materials[0],base=colorFor(material),vertices=[];
        for(const index of indices){
          if(!Number.isInteger(index)||index<0||index>=p.count)throw new Error("GLB содержит индекс вершины вне диапазона");
          const pos=point(matrix,p.array[index*p.itemSize],p.array[index*p.itemSize+1],p.array[index*p.itemSize+2]);
          const norm=transformNormal(nm,n.array[index*n.itemSize],n.array[index*n.itemSize+1],n.array[index*n.itemSize+2]);
          const r=vc&&vc.array?vc.array[index*vc.itemSize]:1,gc=vc&&vc.array?vc.array[index*vc.itemSize+1]:1,b=vc&&vc.array?vc.array[index*vc.itemSize+2]:1;
          vertices.push(pos[0],pos[1],pos[2],norm[0],norm[1],norm[2],r*base[0],gc*base[1],b*base[2]);
          bounds.minX=Math.min(bounds.minX,pos[0]);bounds.minY=Math.min(bounds.minY,pos[1]);bounds.minZ=Math.min(bounds.minZ,pos[2]);
          bounds.maxX=Math.max(bounds.maxX,pos[0]);bounds.maxY=Math.max(bounds.maxY,pos[1]);bounds.maxZ=Math.max(bounds.maxZ,pos[2]);
        }
        if(vertices.length){meshes.push({name:node.name||"GLB mesh",vertices});vertexCount+=vertices.length/9;}
      }
      if(Array.isArray(node.children))for(const child of node.children)visit(child);
    }
    if(typeof gltf.scene.updateMatrixWorld==="function")gltf.scene.updateMatrixWorld(true);
    visit(gltf.scene);
    if(!meshes.length)throw new Error("В GLB не найдено поддерживаемых статических mesh");
    if(vertexCount>(options.maxVertices||300000))throw new Error("GLB превышает лимит вершин для импорта");
    return {schemaVersion:1,sourceFormat:"glb",meshes,vertexCount,bounds};
  }
  root.TANK_ARENA_GLTF_ADAPTER={convert};
})(typeof window!=="undefined"?window:globalThis);
