const test=require("node:test");
const {chromium}=require("playwright");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const http=require("node:http");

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
function touchPoint(id,x,y){
  return {id,x:Math.round(x),y:Math.round(y),radiusX:3,radiusY:3,force:1}
}
function moved(points,id,dx,dy=0){
  return points.map(point=>point.id===id?{...point,x:point.x+dx,y:point.y+dy}:point)
}
function angularDelta(a,b){
  return Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)))
}
async function controls(page){
  return page.evaluate(()=>{
    const selectors={
      p1Stick:"#joystick",p1Fire:"#fireButton",p1Aim:"#aimPad",
      p2Stick:'[data-player-controls="2"] .playerJoystick',
      p2Fire:'[data-player-controls="2"] .playerFireButton',
      p2Aim:'[data-player-controls="2"] .playerAimPad'
    };
    return Object.fromEntries(Object.entries(selectors).map(([key,selector])=>{
      const element=document.querySelector(selector),r=element.getBoundingClientRect();
      return [key,{selector,x:r.x,y:r.y,width:r.width,height:r.height,visible:r.width>0&&r.height>0}]
    }))
  })
}
function pointFor(rect,id,kind){
  const cx=rect.x+rect.width/2,cy=rect.y+rect.height/2;
  if(kind==="stick")return touchPoint(id,cx+rect.width*.18,cy);
  if(kind==="aim")return touchPoint(id,rect.x+rect.width*.72,cy);
  return touchPoint(id,cx,cy)
}
async function startTouches(cdp,rects,base){
  const kinds={p1Stick:"stick",p1Fire:"fire",p1Aim:"aim",p2Stick:"stick",p2Fire:"fire",p2Aim:"aim"};
  const keys=Object.keys(kinds);
  const points=keys.map((key,index)=>pointFor(rects[key],base+index,kinds[key]));
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:points});
  return points
}
async function settlePointerCapture(cdp,points){
  const next=points.map(point=>({...point,x:point.x+1}));
  await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:next});
  return next
}
async function moveAimTouches(cdp,points,base){
  const movedPoints=moved(moved(points,base+2,34),base+5,34);
  await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:movedPoints});
  return movedPoints
}
async function snapshot(page){
  return page.evaluate(()=>window.__TA_E2E__.snapshot())
}
async function assertBothPlayersActive(page){
  const state=await snapshot(page);
  assert.equal(state.length,2,"both player contexts must be active");
  for(const slot of [1,2]){
    const player=state.find(item=>item.slot===slot);
    assert.ok(player, "missing P"+slot);
    assert.ok(Math.abs(player.move.x)>.08,"P"+slot+" joystick must move independently");
    assert.equal(player.fire.held,true,"P"+slot+" fire must be held");
  }
  return state
}
test("real Chromium multitouch: P1/P2 aim and controls survive both orientations and recover after capture loss",async()=>{
  const root=path.resolve(__dirname,".."),server=await startServer(root);
  const browser=await chromium.launch({headless:true});
  try{
    const context=await browser.newContext({viewport:{width:1000,height:600},isMobile:true,hasTouch:true,deviceScaleFactor:1});
    const page=await context.newPage(),errors=[];
    page.on("pageerror",error=>errors.push(error.message));
    await page.goto("http://127.0.0.1:"+server.address().port+"/index.html?e2eTouch=1");
    await page.locator("#start").click();
    await page.evaluate(()=>{window.__TA_E2E__.enableTouchMode();window.__TA_E2E__.enableLocalDuel()});
    await page.waitForFunction(()=>document.body.classList.contains("local-duel")&&document.body.classList.contains("touch")&&document.body.classList.contains("playing"));
    const cdp=await context.newCDPSession(page);
    await cdp.send("Emulation.setTouchEmulationEnabled",{enabled:true,maxTouchPoints:10});
    const selectors=await page.evaluate(()=>{
      const map={p1Stick:"#joystick",p1Fire:"#fireButton",p1Aim:"#aimPad",p2Stick:'[data-player-controls="2"] .playerJoystick',p2Fire:'[data-player-controls="2"] .playerFireButton',p2Aim:'[data-player-controls="2"] .playerAimPad'};
      window.__taPointerEvents=[];
      document.addEventListener("pointerdown",event=>window.__taPointerEvents.push({type:event.pointerType,id:event.pointerId,target:event.target?.className||event.target?.id||event.target?.tagName}),true);
      for(const [key,selector] of Object.entries(map)){
        const element=document.querySelector(selector);
        element.addEventListener("pointerdown",event=>{
          (window.__taPointerIds||(window.__taPointerIds={}))[key]=event.pointerId
        })
      }
      return map
    });
    let rects=await controls(page);
    for(const [key,rect] of Object.entries(rects))assert.ok(rect.visible,key+" must be visible in landscape");
    let points=await startTouches(cdp,rects,10);
    points=await settlePointerCapture(cdp,points);
    await page.waitForFunction(()=>Object.keys(window.__taPointerIds||{}).length===6,null,{timeout:8000}).catch(async error=>{
      const diagnostic=await page.evaluate(()=>({events:window.__taPointerEvents,pointers:window.__taPointerIds,body:document.body.className,controls:[...document.querySelectorAll("#joystick,#fireButton,#aimPad,.playerJoystick,.playerFireButton,.playerAimPad")].map(el=>({id:el.id,cls:el.className,rect:(()=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height}})()}))}));
      throw new Error(error.message+"; touch diagnostic: "+JSON.stringify(diagnostic))
    });
    const captured=await page.evaluate(()=>{
      const map={p1Stick:"#joystick",p1Fire:"#fireButton",p1Aim:"#aimPad",p2Stick:'[data-player-controls="2"] .playerJoystick',p2Fire:'[data-player-controls="2"] .playerFireButton',p2Aim:'[data-player-controls="2"] .playerAimPad'};
      return Object.fromEntries(Object.entries(map).map(([key,selector])=>{
        const element=document.querySelector(selector),id=window.__taPointerIds[key];
        return [key,id!==undefined&&element.hasPointerCapture(id)]
      }))
    });
    assert.ok(Object.values(captured).every(Boolean),"all six controls must capture their own pointer: "+JSON.stringify(captured));
    let before=await assertBothPlayersActive(page);
    const landscapeGuns=before.map(player=>player.gun);
    points=await moveAimTouches(cdp,points,10);
    await page.waitForFunction((initial)=>window.__TA_E2E__.snapshot().every(player=>Math.abs(Math.atan2(Math.sin(player.gun-initial[player.slot-1]),Math.cos(player.gun-initial[player.slot-1])))>.001),landscapeGuns);
    let after=await snapshot(page);
    for(const slot of [1,2])assert.ok(angularDelta(before.find(p=>p.slot===slot).gun,after.find(p=>p.slot===slot).gun)>.001,"P"+slot+" aim must respond to its own touch zone in landscape");

    // Rotate while all six contacts are held: release inputs but preserve each turret's aim.
    const aimedBeforeRotation=await snapshot(page);
    await page.setViewportSize({width:600,height:1000});
    await page.waitForFunction(()=>window.innerWidth<window.innerHeight);
    await page.waitForFunction(()=>window.__TA_E2E__.snapshot().every(player=>player.move.x===0&&player.move.y===0&&!player.fire.held));
    await cdp.send("Input.dispatchTouchEvent",{type:"touchCancel",touchPoints:[]});
    rects=await controls(page);
    for(const [key,rect] of Object.entries(rects))assert.ok(rect.visible,key+" must be visible in portrait");
    const portraitBefore=await snapshot(page),portraitGuns=portraitBefore.map(player=>player.gun);
    for(const slot of [1,2]){
      const prior=aimedBeforeRotation.find(player=>player.slot===slot),rotated=portraitBefore.find(player=>player.slot===slot);
      assert.ok(angularDelta(prior.gun,rotated.gun)<1e-6,"P"+slot+" turret heading must survive orientation change");
      assert.ok(Math.abs(prior.look-rotated.look)<1e-6,"P"+slot+" camera elevation must survive orientation change");
    }
    await page.evaluate(()=>{window.__taPointerIds={}});
    points=await startTouches(cdp,rects,30);
    points=await settlePointerCapture(cdp,points);
    await page.waitForFunction(()=>Object.keys(window.__taPointerIds||{}).length===6);
    before=await assertBothPlayersActive(page);
    points=await moveAimTouches(cdp,points,30);
    await page.waitForFunction((initial)=>window.__TA_E2E__.snapshot().every(player=>Math.abs(Math.atan2(Math.sin(player.gun-initial[player.slot-1]),Math.cos(player.gun-initial[player.slot-1])))>.001),portraitGuns);
    after=await snapshot(page);
    for(const slot of [1,2])assert.ok(angularDelta(portraitBefore.find(p=>p.slot===slot).gun,after.find(p=>p.slot===slot).gun)>.001,"P"+slot+" aim must respond to its own touch zone in portrait");

    // Explicitly revoke capture from each control. lostpointercapture must clear its input.
    const revoked=await page.evaluate(()=>{
      const map={p1Stick:"#joystick",p1Fire:"#fireButton",p1Aim:"#aimPad",p2Stick:'[data-player-controls="2"] .playerJoystick',p2Fire:'[data-player-controls="2"] .playerFireButton',p2Aim:'[data-player-controls="2"] .playerAimPad'};
      const result={};
      for(const [key,selector] of Object.entries(map)){
        const element=document.querySelector(selector),id=window.__taPointerIds?.[key];
        result[key]=id!==undefined&&element.hasPointerCapture(id);
        if(result[key])element.releasePointerCapture(id)
      }
      return result
    });
    assert.ok(Object.values(revoked).every(Boolean),"all six controls must have active pointer capture before revocation");
    // Touch devices keep implicit capture until the contact is cancelled; cancel
    // the active contacts after revoking explicit capture to deliver pointercancel/lostpointercapture.
    await cdp.send("Input.dispatchTouchEvent",{type:"touchCancel",touchPoints:[]});
    await page.waitForFunction(()=>window.__TA_E2E__.snapshot().every(player=>player.move.x===0&&player.move.y===0&&!player.fire.held));

    // New pointer IDs after cancellation must be accepted by both players.
    rects=await controls(page);
    await page.evaluate(()=>{window.__taPointerIds={}});
    points=await startTouches(cdp,rects,50);
    points=await settlePointerCapture(cdp,points);
    await page.waitForFunction(()=>Object.keys(window.__taPointerIds||{}).length===6&&window.__TA_E2E__.snapshot().every(player=>Math.abs(player.move.x)>.08&&player.fire.held));
    const retry=await snapshot(page);
    assert.equal(retry.length,2);
    assert.ok(retry.every(player=>player.fire.held),"both players must fire again after capture cancellation");

    // Sustained six-contact hold must not lose either player's independent input.
    await new Promise(resolve=>setTimeout(resolve,1250));
    await assertBothPlayersActive(page);

    // Exercise individual pointerup handlers without asking CDP to reinterpret
    // a partial multi-touch touchEnd list (Chromium treats that list as active
    // contacts, which can make the resulting pointer stream ambiguous).
    const dispatchPointerUp=async(key,selector)=>page.evaluate(({key,selector})=>{
      const element=document.querySelector(selector),id=window.__taPointerIds[key];
      element.dispatchEvent(new PointerEvent("pointerup",{bubbles:true,cancelable:true,pointerId:id,pointerType:"touch",button:0,buttons:0}));
    },{key,selector});
    await dispatchPointerUp("p1Fire","#fireButton");
    await page.waitForFunction(()=>{
      const state=window.__TA_E2E__.snapshot();
      return !state.find(player=>player.slot===1).fire.held&&state.find(player=>player.slot===2).fire.held
    });
    let isolated=await snapshot(page);
    assert.ok(Math.abs(isolated.find(player=>player.slot===1).move.x)>.08,"releasing P1 fire must not release P1 joystick");
    assert.ok(Math.abs(isolated.find(player=>player.slot===2).move.x)>.08&&isolated.find(player=>player.slot===2).fire.held,"P1 fire pointerup must not affect P2");
    await dispatchPointerUp("p1Stick","#joystick");
    await page.waitForFunction(()=>{
      const state=window.__TA_E2E__.snapshot();
      return state.find(player=>player.slot===1).move.x===0&&Math.abs(state.find(player=>player.slot===2).move.x)>.08&&state.find(player=>player.slot===2).fire.held
    });
    isolated=await snapshot(page);
    assert.equal(isolated.find(player=>player.slot===1).move.x,0,"P1 joystick pointerup must clear P1 movement");
    assert.ok(Math.abs(isolated.find(player=>player.slot===2).move.x)>.08&&isolated.find(player=>player.slot===2).fire.held,"P1 joystick pointerup must not affect P2");
    await dispatchPointerUp("p2Fire",'[data-player-controls="2"] .playerFireButton');
    await dispatchPointerUp("p2Stick",'[data-player-controls="2"] .playerJoystick');
    await page.waitForFunction(()=>window.__TA_E2E__.snapshot().every(player=>player.move.x===0&&player.move.y===0&&!player.fire.held));

    // Clear the still-active physical contacts, then stress rapid down/up cycles.
    await cdp.send("Input.dispatchTouchEvent",{type:"touchCancel",touchPoints:[]});
    await page.waitForFunction(()=>window.__TA_E2E__.snapshot().every(player=>player.move.x===0&&player.move.y===0&&!player.fire.held));
    for(let cycle=0;cycle<4;cycle++){
      const base=100+cycle*10;
      await page.evaluate(()=>{window.__taPointerIds={}});
      let rapid=await startTouches(cdp,rects,base);
      rapid=await settlePointerCapture(cdp,rapid);
      await page.waitForFunction(()=>Object.keys(window.__taPointerIds||{}).length===6);
      await page.waitForFunction(()=>window.__TA_E2E__.snapshot().every(player=>Math.abs(player.move.x)>.08&&player.fire.held));
      await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
      await page.waitForFunction(()=>window.__TA_E2E__.snapshot().every(player=>player.move.x===0&&player.move.y===0&&!player.fire.held));
    }
    // Explicit touch cancellation after a fresh press must also recover cleanly.
    await page.evaluate(()=>{window.__taPointerIds={}});
    points=await startTouches(cdp,rects,160);
    points=await settlePointerCapture(cdp,points);
    await page.waitForFunction(()=>Object.keys(window.__taPointerIds||{}).length===6);
    await cdp.send("Input.dispatchTouchEvent",{type:"touchCancel",touchPoints:[]});
    await page.waitForFunction(()=>window.__TA_E2E__.snapshot().every(player=>player.move.x===0&&player.move.y===0&&!player.fire.held));
    assert.deepEqual(errors,[],"browser runtime errors: "+errors.join("; "));
    await context.close()
  }finally{
    await browser.close();
    server.closeAllConnections?.();
    await new Promise(resolve=>server.close(resolve))
  }
});
