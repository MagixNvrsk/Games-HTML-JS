const test=require("node:test");
const assert=require("node:assert/strict");
const path=require("node:path");
const fs=require("node:fs");
const http=require("node:http");
const engineName=process.env.BROWSER_ENGINE;
const browserTypes={firefox:()=>require("playwright").firefox,webkit:()=>require("playwright").webkit};

function startServer(root){
  const server=http.createServer((req,res)=>{
    const pathname=new URL(req.url,"http://localhost").pathname;
    const file=path.resolve(root,"."+pathname);
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||fs.statSync(file).isDirectory()){
      res.writeHead(404);res.end();return
    }
    const type=file.endsWith(".html")?"text/html":file.endsWith(".js")?"text/javascript":file.endsWith(".css")?"text/css":"application/octet-stream";
    res.writeHead(200,{"content-type":type});fs.createReadStream(file).pipe(res)
  });
  return new Promise(resolve=>server.listen(0,"127.0.0.1",()=>resolve(server)))
}

test(`real ${engineName||"configured"} browser touch controls: P1/P2 capture and release independently`,async()=>{
  assert.ok(["firefox","webkit"].includes(engineName),"BROWSER_ENGINE must be firefox or webkit");
  const root=path.resolve(__dirname,".."),server=await startServer(root);
  const browser=await browserTypes[engineName]().launch({headless:true});
  try{
    const context=await browser.newContext({
      viewport:{width:1000,height:700},
      hasTouch:true,
      deviceScaleFactor:1
    });
    const page=await context.newPage(),errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto("http://127.0.0.1:"+server.address().port+"/index.html?e2eTouch=1");
    await page.locator("#start").click();
    await page.evaluate(()=>{
      window.__TA_E2E__.enableTouchMode();
      window.__TA_E2E__.enableLocalDuel();
      window.__taCrossBrowserEvents=[];
      const selectors={
        p1Stick:"#joystick",p1Fire:"#fireButton",p1Aim:"#aimPad",
        p2Stick:'[data-player-controls="2"] .playerJoystick',
        p2Fire:'[data-player-controls="2"] .playerFireButton',
        p2Aim:'[data-player-controls="2"] .playerAimPad'
      };
      for(const [key,selector] of Object.entries(selectors)){
        const element=document.querySelector(selector);
        for(const type of ["pointerdown","pointerup","pointercancel"]){
          element.addEventListener(type,event=>{
            window.__taCrossBrowserEvents.push({
              key,type,pointerType:event.pointerType,
              captured:type==="pointerdown"&&element.hasPointerCapture(event.pointerId),
              fireHeld:window.__TA_E2E__.snapshot().find(player=>player.slot===(key.startsWith("p2")?2:1)).fire.held
            })
          })
        }
      }
    });
    await page.waitForFunction(()=>document.body.classList.contains("local-duel")&&document.body.classList.contains("touch")&&document.body.classList.contains("playing"));
    const controls=[
      ["p1Stick","#joystick"],["p1Fire","#fireButton"],["p1Aim","#aimPad"],
      ["p2Stick",'[data-player-controls="2"] .playerJoystick'],
      ["p2Fire",'[data-player-controls="2"] .playerFireButton'],
      ["p2Aim",'[data-player-controls="2"] .playerAimPad']
    ];
    for(const [key,selector] of controls){
      const element=page.locator(selector);
      const rect=await element.boundingBox();
      assert.ok(rect&&rect.width>0&&rect.height>0,key+" must be visible");
      await page.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
      await page.waitForFunction(key=>window.__taCrossBrowserEvents.some(event=>event.key===key&&event.type==="pointerup"),key);
    }
    const events=await page.evaluate(()=>window.__taCrossBrowserEvents);
    for(const [key] of controls){
      const down=events.find(event=>event.key===key&&event.type==="pointerdown");
      const up=events.find(event=>event.key===key&&event.type==="pointerup");
      assert.ok(down,key+" must receive pointerdown");
      assert.ok(up,key+" must receive pointerup");
      assert.equal(down.pointerType,"touch",key+" must be driven by a touch pointer");
      assert.equal(up.pointerType,"touch",key+" must release as a touch pointer");
      assert.equal(down.captured,true,key+" must capture its touch pointer");
    }
    const state=await page.evaluate(()=>window.__TA_E2E__.snapshot());
    assert.equal(state.length,2,"both player contexts must remain active");
    assert.deepEqual(errors,[],"browser runtime errors: "+errors.join("; "));
    await context.close()
  }finally{
    await browser.close();
    server.closeAllConnections?.();
    await new Promise(resolve=>server.close(resolve))
  }
});
