const test=require("node:test");
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const http=require("node:http");

test("TV-style arrow and confirm keys navigate the menu and pause gameplay",async()=>{
 const root=path.resolve(__dirname,"..");
 const server=http.createServer((req,res)=>{
  const pathname=new URL(req.url,"http://localhost").pathname;
  const file=path.join(root,pathname.replace(/^\//,""));
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){res.writeHead(404);res.end();return}
  const ext=path.extname(file);
  res.writeHead(200,{"content-type":ext===".html"?"text/html":ext===".js"?"text/javascript":ext===".css"?"text/css":"application/octet-stream"});
  fs.createReadStream(file).pipe(res);
 });
 await new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
 const browser=await chromium.launch({headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];page.on("pageerror",error=>errors.push(error.message));
  await page.goto("http://127.0.0.1:"+server.address().port+"/index.html");
  await page.waitForFunction(()=>typeof document.getElementById("start")?.onclick==="function");
  await page.keyboard.press("ArrowDown");
  const focus=await page.evaluate(()=>({id:document.querySelector(".pad-focus")?.id,active:document.activeElement?.id}));
  assert.ok(focus.id,"D-pad arrow must move menu focus");
  assert.equal(focus.id,focus.active,"focused TV control must receive DOM focus");
  await page.evaluate(()=>{const target=document.querySelector(".pad-focus");target.dataset.tvTestActivated="false";target.addEventListener("click",()=>{target.dataset.tvTestActivated="true"},{once:true})});
  await page.keyboard.press("Enter");
  await page.waitForFunction(()=>document.querySelector(".pad-focus")?.dataset.tvTestActivated==="true");
  await page.keyboard.press("p");
  await page.waitForFunction(()=>!document.getElementById("combatInfo").hidden);
  await page.keyboard.press("p");
  await page.waitForFunction(()=>!document.getElementById("overlay").hidden);
  await page.keyboard.press("Escape");
  await page.waitForFunction(()=>document.getElementById("overlay").hidden);
  assert.deepEqual(errors,[],"TV keyboard navigation must not produce runtime errors");
 }finally{
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
 }
});
