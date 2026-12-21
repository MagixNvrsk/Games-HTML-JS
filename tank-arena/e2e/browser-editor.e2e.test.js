const test=require("node:test");
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const http=require("node:http");

function multiMeshGlb(){
 const positions=[0,0,0,1,0,0,0,1,0],normals=[0,0,1,0,0,1,0,0,1],indices=[0,1,2];
 const chunks=[Buffer.alloc(80),Buffer.alloc(80)];
 positions.forEach((v,i)=>chunks[0].writeFloatLE(v,i*4));
 normals.forEach((v,i)=>chunks[0].writeFloatLE(v,36+i*4));
 indices.forEach((v,i)=>chunks[0].writeUInt16LE(v,72+i*2));
 positions.forEach((v,i)=>chunks[1].writeFloatLE(v,i*4));
 normals.forEach((v,i)=>chunks[1].writeFloatLE(v,36+i*4));
 indices.forEach((v,i)=>chunks[1].writeUInt16LE(v,72+i*2));
 const bin=Buffer.concat(chunks),json={asset:{version:"2.0"},scene:0,scenes:[{nodes:[0,1]}],
  nodes:[{name:"Hull",mesh:0},{name:"Turret",mesh:1,translation:[1.5,0,0]}],
  meshes:[{primitives:[{attributes:{POSITION:0,NORMAL:1},indices:2}]},{primitives:[{attributes:{POSITION:3,NORMAL:4},indices:5}]}],
  buffers:[{byteLength:bin.length}],
  bufferViews:[{buffer:0,byteOffset:0,byteLength:36},{buffer:0,byteOffset:36,byteLength:36},{buffer:0,byteOffset:72,byteLength:6},{buffer:0,byteOffset:80,byteLength:36},{buffer:0,byteOffset:116,byteLength:36},{buffer:0,byteOffset:152,byteLength:6}],
  accessors:[{bufferView:0,componentType:5126,count:3,type:"VEC3",min:[0,0,0],max:[1,1,0]},{bufferView:1,componentType:5126,count:3,type:"VEC3"},{bufferView:2,componentType:5123,count:3,type:"SCALAR"},{bufferView:3,componentType:5126,count:3,type:"VEC3",min:[0,0,0],max:[1,1,0]},{bufferView:4,componentType:5126,count:3,type:"VEC3"},{bufferView:5,componentType:5123,count:3,type:"SCALAR"}]};
 const raw=Buffer.from(JSON.stringify(json)),jl=(raw.length+3)&~3,bl=(bin.length+3)&~3,total=12+8+jl+8+bl,b=Buffer.alloc(total);
 b.writeUInt32LE(0x46546c67,0);b.writeUInt32LE(2,4);b.writeUInt32LE(total,8);b.writeUInt32LE(jl,12);b.writeUInt32LE(0x4e4f534a,16);raw.copy(b,20);b.fill(0x20,20+raw.length,20+jl);
 const o=20+jl;b.writeUInt32LE(bl,o);b.writeUInt32LE(0x004e4942,o+4);bin.copy(b,o+8);return b;
}
test("browser editor imports GLB, places it and exports installable TAM1 package",async()=>{
 const root=path.resolve(__dirname,".."),server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,"http://localhost").pathname;
  const file=path.join(root,pathname.replace(/^\//,""));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);res.end();return}
  res.writeHead(200,{"content-type":file.endsWith(".html")?"text/html":file.endsWith(".js")?"text/javascript":file.endsWith(".css")?"text/css":"application/octet-stream"});fs.createReadStream(file).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({acceptDownloads:true,viewport:{width:1440,height:1000}});
  const errors=[];page.on("pageerror",e=>errors.push(e.message));
  await page.goto("http://127.0.0.1:"+server.address().port+"/editor.html");
  await page.locator("#levelId").fill("browser-glb-e2e");
  await page.locator("#inspectGlb").click();
  await page.locator("#glbFile").setInputFiles({name:"browser-multi-mesh.glb",mimeType:"model/gltf-binary",buffer:multiMeshGlb()});
  await page.getByText(/GLB импортирована:/).waitFor({timeout:15000});
  assert.match(await page.locator("#assistant").innerText(),/6 вершин/);
  const canvas=page.locator("#map"),box=await canvas.boundingBox();
  await page.locator('[data-tool="custom"]').click();await canvas.click({position:{x:box.width*.5,y:box.height*.5}});
  for(const [x,y] of [[.25,.25],[.75,.25],[.25,.75],[.75,.75],[.35,.55]]){
   await page.locator('[data-tool="tower"]').click();await canvas.click({position:{x:box.width*x,y:box.height*y}});
  }
  const downloads=[];
  page.on("download",d=>downloads.push(d));
  await page.locator("#save").click();
  await page.getByText(/Пакет карты подготовлен/).waitFor({timeout:5000});
  await page.waitForTimeout(300);
  assert.equal(errors.length,0,"browser page errors: "+errors.join("; "));
  assert.equal(downloads.length,4,"expected level JS, TAM1, registry entry and install instructions");
  const names=downloads.map(d=>d.suggestedFilename()).sort();
  assert.deepEqual(names,["browser-glb-e2e.INSTALL.txt","browser-glb-e2e.js","browser-glb-e2e.registry-entry.txt",names.find(n=>n.endsWith(".tam"))].sort());
  const temp=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"tank-arena-downloads-"));
  try{
   for(const d of downloads)await d.saveAs(path.join(temp,d.suggestedFilename()));
   const level=fs.readFileSync(path.join(temp,"browser-glb-e2e.js"),"utf8");
   assert.match(level,/modelAssets/);assert.match(level,/modelAssetId/);
   // Enlarge the tiny synthetic GLB triangle for a stable, visible pixel-difference assertion.
   const installedLevelSource=fs.readFileSync(path.join(temp,"browser-glb-e2e.js"),"utf8");
   assert.doesNotThrow(()=>new (require("node:vm").Script)(installedLevelSource), "installed level fixture must remain valid JavaScript");
   fs.writeFileSync(path.join(temp,"browser-glb-e2e.js"),installedLevelSource);
   fs.writeFileSync(path.join(temp,"browser-glb-e2e.js"),installedLevelSource+"\n;Object.assign(window.TANK_ARENA_LEVELS['browser-glb-e2e'].customModels[0],{scale:5,height:5,rotation:37,elevation:0.4});");
   const tam=fs.readdirSync(temp).find(n=>n.endsWith(".tam"));assert.ok(tam);
   const binary=fs.readFileSync(path.join(temp,tam));assert.equal(binary.toString("ascii",0,4),"TAM1");assert.equal(binary.readUInt32LE(8),2,"TAM1 must preserve both GLB meshes");assert.equal(binary.readUInt32LE(12),6,"TAM1 must preserve all six vertices");
   assert.match(fs.readFileSync(path.join(temp,"browser-glb-e2e.INSTALL.txt"),"utf8"),/assets\/models/);

   const registryEntry=fs.readFileSync(path.join(temp,"browser-glb-e2e.registry-entry.txt"),"utf8").trim();
   assert.match(registryEntry,/browser-glb-e2e/);
   const installedSite=fs.mkdtempSync(path.join(require("node:os").tmpdir(),"tank-arena-installed-site-"));
   const installedServer=http.createServer((req,res)=>{
    const pathname=new URL(req.url,"http://localhost").pathname;
    const file=path.join(installedSite,pathname.replace(/^\//,""));
    if(!file.startsWith(installedSite+path.sep)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);res.end();return}
    res.writeHead(200,{"content-type":file.endsWith(".html")?"text/html":file.endsWith(".js")?"text/javascript":file.endsWith(".css")?"text/css":"application/octet-stream"});fs.createReadStream(file).pipe(res);
   });
   try{
    fs.cpSync(root,installedSite,{recursive:true,filter:src=>!src.split(path.sep).includes("node_modules")&&!src.split(path.sep).includes(".git")});
    fs.copyFileSync(path.join(temp,"browser-glb-e2e.js"),path.join(installedSite,"levels","browser-glb-e2e.js"));
    fs.writeFileSync(path.join(installedSite,"levels","registry.js"),"window.TANK_ARENA_LEVEL_FILES = [\n"+registryEntry+"\n];\n");
    fs.mkdirSync(path.join(installedSite,"assets","models"),{recursive:true});
    fs.copyFileSync(path.join(temp,tam),path.join(installedSite,"assets","models",tam));
    await new Promise(resolve=>installedServer.listen(0,"127.0.0.1",resolve));
    const installedPage=await browser.newPage({viewport:{width:1440,height:1000}});
    await installedPage.addInitScript(()=>{
     const probe=window.__taRenderProbe={webglDrawCalls:0,webglVertices:0,softwareFrames:0};
     const patch=proto=>{
      if(!proto||typeof proto.drawArrays!=="function")return;
      const draw=proto.drawArrays;
      proto.drawArrays=function(mode,first,count){probe.webglDrawCalls++;probe.webglVertices+=count;return draw.call(this,mode,first,count)};
     };
     patch(window.WebGLRenderingContext&&WebGLRenderingContext.prototype);
     patch(window.WebGL2RenderingContext&&WebGL2RenderingContext.prototype);
     const put=CanvasRenderingContext2D.prototype.putImageData;
     CanvasRenderingContext2D.prototype.putImageData=function(...args){probe.softwareFrames++;return put.apply(this,args)};
    });
    const runtimeErrors=[];installedPage.on("pageerror",e=>runtimeErrors.push(e.message));
    try{
     await installedPage.goto("http://127.0.0.1:"+installedServer.address().port+"/index.html");
     await installedPage.waitForFunction(()=>window.TANK_ARENA_LEVELS&&window.TANK_ARENA_LEVELS["browser-glb-e2e"]&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0]&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0].model&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0]&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0].model&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0].model.vertexCount===6&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0].model.meshes.length===2&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0].model.meshes[0].name==="Hull"&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0].model.meshes[1].name==="Turret",null,{timeout:15000});
     const importedMeshes=await installedPage.evaluate(()=>window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0].model.meshes.map(mesh=>({name:mesh.name,firstX:mesh.vertices[0]})));
     assert.deepEqual(importedMeshes.map(mesh=>mesh.name),["Hull","Turret"],"both named meshes must survive GLB import and TAM1 resolution");
     assert.ok(Math.abs(importedMeshes[1].firstX-1.5)<1e-6,"the Turret node translation must be baked into its vertices");
     const registeredOption=installedPage.locator('#levelPick option[value="browser-glb-e2e"]');
     assert.equal(await registeredOption.count(),1,"registered level option must exist in the select");
     await installedPage.locator("#levelPick").selectOption("browser-glb-e2e");
     await installedPage.waitForFunction(()=>localStorage.getItem("ta_selected_level")==="browser-glb-e2e");
     await installedPage.locator("#start").click();
     await installedPage.waitForFunction(()=>window.__taRenderProbe&&(window.__taRenderProbe.webglDrawCalls>0||window.__taRenderProbe.softwareFrames>0),null,{timeout:15000});
     const renderProbe=await installedPage.evaluate(()=>{
      const canvas=document.getElementById("world");
      const gl=canvas.getContext("webgl");
      return {width:canvas.width,height:canvas.height,webgl:!!gl,contextLost:!!(gl&&gl.isContextLost()),probe:window.__taRenderProbe};
     });
     assert.ok(renderProbe.width>0&&renderProbe.height>0,"runtime world canvas must have a drawable backing size");
     assert.ok(renderProbe.probe.webglDrawCalls>0||renderProbe.probe.softwareFrames>0,"runtime must draw frames through WebGL or software renderer");
     if(renderProbe.webgl)assert.equal(renderProbe.contextLost,false,"WebGL context must remain available after rendering");
     assert.equal(runtimeErrors.length,0,"installed runtime page errors: "+runtimeErrors.join("; "));
     const buildErrors=await installedPage.evaluate(()=>window.TANK_ARENA_EDITOR_BUILD_ERRORS||[]);
     assert.deepEqual(buildErrors,[],"installed custom model build errors");
     assert.ok(renderProbe.probe.webglVertices>0||renderProbe.probe.softwareFrames>0,"renderer must submit scene geometry");

     // Capture the same deterministic level with its custom model enabled and disabled.
     // The difference must come from the imported triangle, not merely from the render loop.
     await installedPage.locator('[data-mode="0"]').evaluate(button=>button.click());
     await installedPage.waitForFunction(()=>document.querySelector('[data-mode="0"]')?.getAttribute("aria-pressed")==="true");
     // Capture the compositor's displayed canvas via Playwright screenshot.
     // WebGL is created with preserveDrawingBuffer:false, so drawImage(worldCanvas)
     // from page JS can observe a discarded/cleared back buffer and produce false zero diffs.
     const captureFrame=async page=>{
      const png=await page.locator("#world").screenshot({animations:"disabled"});
      return page.evaluate(async encoded=>{
       const image=new Image();image.src="data:image/png;base64,"+encoded;await image.decode();
       const copy=document.createElement("canvas");copy.width=120;copy.height=80;
       const context=copy.getContext("2d",{willReadFrequently:true});
       context.drawImage(image,0,0,copy.width,copy.height);
       return {width:image.naturalWidth,height:image.naturalHeight,pixels:Array.from(context.getImageData(0,0,copy.width,copy.height).data)};
      },png.toString("base64"));
     };
     const withModel=await captureFrame(installedPage);
     assert.ok(withModel.width>0&&withModel.height>0,"model frame must be capturable");

     const noModelPage=await browser.newPage({viewport:{width:1440,height:1000}});
     await noModelPage.addInitScript(()=>{
      window.__taHideCustomModelGeometry=true;
      const probe=window.__taRenderProbe={webglDrawCalls:0,webglVertices:0,softwareFrames:0};
      const patch=proto=>{
       if(!proto||typeof proto.drawArrays!=="function")return;
       const draw=proto.drawArrays;
       proto.drawArrays=function(mode,first,count){probe.webglDrawCalls++;probe.webglVertices+=count;return draw.call(this,mode,first,count)};
      };
      patch(window.WebGLRenderingContext&&WebGLRenderingContext.prototype);
      patch(window.WebGL2RenderingContext&&WebGL2RenderingContext.prototype);
      const put=CanvasRenderingContext2D.prototype.putImageData;
      CanvasRenderingContext2D.prototype.putImageData=function(...args){probe.softwareFrames++;return put.apply(this,args)};
     });
     const noModelErrors=[];noModelPage.on("pageerror",e=>noModelErrors.push(e.message));
     // Read the same runtime source from disk instead of route.fetch(): the route
     // callback must not depend on a live page/context while the test tears down.
     const gameRuntimeSource=fs.readFileSync(path.join(root,"js","game.js"),"utf8");
     const originalCustomVertexSubmission="props.a.push(wx,wy,wz,wnx,wny,wnz,v[i+6],v[i+7],v[i+8]);";
     assert.ok(gameRuntimeSource.includes(originalCustomVertexSubmission),"game runtime must expose the custom vertex submission point");
     await noModelPage.route("**/js/game.js*",route=>route.fulfill({
      status:200,
      contentType:"application/javascript; charset=utf-8",
      body:gameRuntimeSource.replace(originalCustomVertexSubmission,"if(!window.__taHideCustomModelGeometry)"+originalCustomVertexSubmission)
     }));
     try{
      await noModelPage.goto("http://127.0.0.1:"+installedServer.address().port+"/index.html");
      await noModelPage.waitForFunction(()=>window.TANK_ARENA_LEVELS&&window.TANK_ARENA_LEVELS["browser-glb-e2e"]&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0]&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0]&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0].model&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0].model.vertexCount===6&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0].model.meshes.length===2&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0].model.meshes[0].name==="Hull"&&window.TANK_ARENA_LEVELS["browser-glb-e2e"].customModels[0].model.meshes[1].name==="Turret",null,{timeout:15000});
      await noModelPage.locator("#levelPick").selectOption("browser-glb-e2e");
      await noModelPage.locator("#start").click();
      await noModelPage.locator('[data-mode="0"]').evaluate(button=>button.click());
      await noModelPage.waitForFunction(()=>document.querySelector('[data-mode="0"]')?.getAttribute("aria-pressed")==="true");
      await noModelPage.waitForFunction(()=>window.__taRenderProbe&&(window.__taRenderProbe.webglDrawCalls>0||window.__taRenderProbe.softwareFrames>0),null,{timeout:15000});
      const withoutModel=await captureFrame(noModelPage);
      assert.equal(withoutModel.width,withModel.width,"comparison frames must have matching widths");
      assert.equal(withoutModel.height,withModel.height,"comparison frames must have matching heights");
      let changedPixels=0;
      for(let i=0;i<withModel.pixels.length;i+=4){
       const delta=Math.abs(withModel.pixels[i]-withoutModel.pixels[i])+Math.abs(withModel.pixels[i+1]-withoutModel.pixels[i+1])+Math.abs(withModel.pixels[i+2]-withoutModel.pixels[i+2]);
       if(delta>45)changedPixels++;
      }
      assert.ok(changedPixels>=3,"multi-mesh GLB geometry must change visible runtime pixels; changed pixels: "+changedPixels);
      assert.equal(noModelErrors.length,0,"no-model comparison page errors: "+noModelErrors.join("; "));
     }finally{await noModelPage.close()}
    
    }finally{await installedPage.close();await new Promise(resolve=>installedServer.close(resolve))}
   }finally{fs.rmSync(installedSite,{recursive:true,force:true})}
  }finally{fs.rmSync(temp,{recursive:true,force:true})}
 }finally{await browser.close();await new Promise(resolve=>server.close(resolve))}
});
