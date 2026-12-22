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
    const waitForResize=()=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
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
    // Exercise a swipe gesture through the same Pointer Events handlers.
    // These events are deliberately synthetic: Playwright exposes tap but not
    // a portable multi-engine touch-move API. Native touch down/up is covered above.
    for(const [key,selector,slot] of [
      ["p1Aim","#aimPad",1],
      ["p2Aim",'[data-player-controls="2"] .playerAimPad',2]
    ]){
      const before=await page.evaluate(slot=>window.__TA_E2E__.snapshot().find(player=>player.slot===slot).gun,slot);
      await page.locator(selector).evaluate((element,slot)=>{
        const rect=element.getBoundingClientRect(),id=700+slot,x=rect.left+rect.width*.35,y=rect.top+rect.height*.5;
        // Synthetic PointerEvents do not create an active browser pointer, so
        // native setPointerCapture must not be called for this test-only ID.
        // Keep the real method for every native pointer and restore it directly
        // after dispatch; the gesture handlers themselves remain unmodified.
        const hadOwnCapture=Object.prototype.hasOwnProperty.call(element,"setPointerCapture");
        const ownCapture=Object.getOwnPropertyDescriptor(element,"setPointerCapture");
        const nativeCapture=element.setPointerCapture;
        element.setPointerCapture=function(pointerId){
          if(pointerId===id)return;
          return nativeCapture.call(this,pointerId);
        };
        const send=(type,clientX,clientY)=>element.dispatchEvent(new PointerEvent(type,{
          bubbles:true,cancelable:true,pointerId:id,pointerType:"touch",isPrimary:true,
          clientX,clientY,button:0,buttons:type==="pointerup"?0:1
        }));
        try{
          send("pointerdown",x,y);
          send("pointermove",x+42,y+9);
          send("pointerup",x+42,y+9);
        }finally{
          if(hadOwnCapture)Object.defineProperty(element,"setPointerCapture",ownCapture);
          else delete element.setPointerCapture;
        }
      },slot);
      await page.waitForFunction(({slot,before})=>{
        const player=window.__TA_E2E__.snapshot().find(item=>item.slot===slot);
        return Math.abs(Math.atan2(Math.sin(player.gun-before),Math.cos(player.gun-before)))>.001
      },{slot,before});
    }

    const swipeAim=async(selector,slot,id,leaveBeforeMove=false)=>{
      const before=await page.evaluate(slot=>window.__TA_E2E__.snapshot().find(player=>player.slot===slot).gun,slot);
      await page.locator(selector).evaluate((element,args)=>{
        const {id,leaveBeforeMove}=args;
        const rect=element.getBoundingClientRect(),x=rect.left+rect.width*.35,y=rect.top+rect.height*.5;
        const hadOwn=Object.prototype.hasOwnProperty.call(element,"setPointerCapture");
        const descriptor=Object.getOwnPropertyDescriptor(element,"setPointerCapture"),native=element.setPointerCapture;
        element.setPointerCapture=function(pointerId){if(pointerId===id)return;return native.call(this,pointerId)};
        const send=(type,clientX,clientY)=>element.dispatchEvent(new PointerEvent(type,{
          bubbles:true,cancelable:true,pointerId:id,pointerType:"touch",isPrimary:true,
          clientX,clientY,button:0,buttons:type==="pointerup"?0:1
        }));
        try{send("pointerdown",x,y);if(leaveBeforeMove)send("pointerleave",x,y);send("pointermove",x+48,y+12);send("pointerup",x+48,y+12)}
        finally{if(hadOwn)Object.defineProperty(element,"setPointerCapture",descriptor);else delete element.setPointerCapture}
      },{id,leaveBeforeMove});
      await page.waitForFunction(({slot,before})=>{
        const player=window.__TA_E2E__.snapshot().find(item=>item.slot===slot);
        return Math.abs(Math.atan2(Math.sin(player.gun-before),Math.cos(player.gun-before)))>.001
      },{slot,before});
    };
    // Cancellation paths must release each player's independent control state.
    const cancelCases=[
      ["p1Stick","#joystick",1,"stick"],
      ["p1Fire","#fireButton",1,"fire"],
      ["p1Aim","#aimPad",1,"aim"],
      ["p2Stick",'[data-player-controls="2"] .playerJoystick',2,"stick"],
      ["p2Fire",'[data-player-controls="2"] .playerFireButton',2,"fire"],
      ["p2Aim",'[data-player-controls="2"] .playerAimPad',2,"aim"]
    ];
    for(let index=0;index<cancelCases.length;index++){
      const [key,selector,slot,kind]=cancelCases[index];
      for(const endType of ["pointercancel","lostpointercapture"]){
        await page.locator(selector).evaluate((element,args)=>{
          const {id,kind,endType}=args,rect=element.getBoundingClientRect();
          const x=kind==="stick"?rect.left+rect.width*.88:rect.left+rect.width*.35;
          const y=rect.top+rect.height*.5;
          const hadOwn=Object.prototype.hasOwnProperty.call(element,"setPointerCapture");
          const descriptor=Object.getOwnPropertyDescriptor(element,"setPointerCapture");
          const native=element.setPointerCapture;
          element.setPointerCapture=function(pointerId){if(pointerId===id)return;return native.call(this,pointerId)};
          const send=(type,clientX=x,clientY=y)=>element.dispatchEvent(new PointerEvent(type,{
            bubbles:true,cancelable:true,pointerId:id,pointerType:"touch",isPrimary:true,
            clientX,clientY,button:0,buttons:type==="pointerup"?0:1
          }));
          try{
            send("pointerdown");
            if(kind==="aim")send("pointermove",x+36,y+8);
            send(endType);
          }finally{
            if(hadOwn)Object.defineProperty(element,"setPointerCapture",descriptor);
            else delete element.setPointerCapture;
          }
        },{id:810+index*2+(endType==="lostpointercapture"?1:0),kind,endType});
        const player=(await page.evaluate(()=>window.__TA_E2E__.snapshot())).find(item=>item.slot===slot);
        assert.equal(player.move.x,0,key+" movement must clear after "+endType);
        assert.equal(player.move.y,0,key+" movement must clear after "+endType);
        assert.equal(player.fire.held,false,key+" fire must clear after "+endType);
        if(kind==="aim")await swipeAim(selector,slot,920+index*2+(endType==="lostpointercapture"?1:0));
      }
    }
    // After every cancellation path, reacquire all six controls with fresh
    // browser-generated touch pointers. This checks that stale pointer IDs or
    // captures from the cancelled gestures cannot block the next contact.
    for(const [key,selector] of controls){
      const baseline=await page.evaluate(()=>window.__taCrossBrowserEvents.length);
      const rect=await page.locator(selector).boundingBox();
      assert.ok(rect&&rect.width>0&&rect.height>0,key+" must remain visible after cancellation");
      await page.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
      await page.waitForFunction(({key,baseline})=>{
        const events=window.__taCrossBrowserEvents.slice(baseline);
        return events.some(event=>event.key===key&&event.type==="pointerdown")&&
          events.some(event=>event.key===key&&event.type==="pointerup")
      },{key,baseline});
      const fresh=await page.evaluate(({key,baseline})=>window.__taCrossBrowserEvents.slice(baseline).filter(event=>event.key===key),{key,baseline});
      const down=fresh.find(event=>event.type==="pointerdown"),up=fresh.find(event=>event.type==="pointerup");
      assert.ok(down,key+" must reacquire with a fresh pointerdown");
      assert.ok(up,key+" must release the reacquired pointer");
      assert.equal(down.pointerType,"touch",key+" reacquisition must use a native touch pointer");
      assert.equal(up.pointerType,"touch",key+" reacquisition must end as a native touch pointer");
      assert.equal(down.captured,true,key+" must capture the new touch pointer after cancellation");
    }
    const recovered=await page.evaluate(()=>window.__TA_E2E__.snapshot());
    for(const player of recovered){
      assert.equal(player.move.x,0,"P"+player.slot+" movement must be neutral after all controls reacquire");
      assert.equal(player.move.y,0,"P"+player.slot+" movement must be neutral after all controls reacquire");
      assert.equal(player.fire.held,false,"P"+player.slot+" fire must be released after all controls reacquire");
    }
    // Late terminal events from an older pointer must never release a newer
    // gesture on the same control. This protects against delayed cancel/up and
    // lost-capture notifications arriving after a control has been reacquired.
    const assertStalePointerIsolation=async(key,selector,slot,kind,base)=>{
      const result=await page.locator(selector).evaluate((element,args)=>{
        const {slot,kind,oldId,newId}=args,rect=element.getBoundingClientRect();
        const point=(id,type,x,y)=>element.dispatchEvent(new PointerEvent(type,{
          bubbles:true,cancelable:true,pointerId:id,pointerType:"touch",isPrimary:true,
          clientX:x,clientY:y,button:0,buttons:type==="pointerup"?0:1
        }));
        const oldX=kind==="stick"?rect.left+rect.width*.88:rect.left+rect.width*.35;
        const y=rect.top+rect.height*.5,newX=rect.left+rect.width*.35;
        const hadOwn=Object.prototype.hasOwnProperty.call(element,"setPointerCapture");
        const descriptor=Object.getOwnPropertyDescriptor(element,"setPointerCapture"),native=element.setPointerCapture;
        element.setPointerCapture=function(pointerId){if(pointerId===oldId||pointerId===newId)return;return native.call(this,pointerId)};
        const snapshot=()=>window.__TA_E2E__.snapshot().find(player=>player.slot===slot);
        try{
          point(oldId,"pointerdown",oldX,y);
          point(oldId,"pointercancel",oldX,y);
          const before=snapshot().gun;
          point(newId,"pointerdown",newX,y);
          for(const type of ["pointerup","pointercancel","lostpointercapture"])point(oldId,type,oldX,y);
          if(kind==="stick"){
            const active=snapshot();
            const held=Math.abs(active.move.x)+Math.abs(active.move.y)>.08;
            point(newId,"pointerup",newX,y);
            return {active:held};
          }
          if(kind==="fire"){
            const held=snapshot().fire.held;
            point(newId,"pointerup",newX,y);
            return {active:held};
          }
          point(newId,"pointermove",newX+44,y+11);
          const after=snapshot().gun;
          point(newId,"pointerup",newX+44,y+11);
          return {active:Math.abs(Math.atan2(Math.sin(after-before),Math.cos(after-before)))>.001};
        }finally{
          if(hadOwn)Object.defineProperty(element,"setPointerCapture",descriptor);
          else delete element.setPointerCapture;
        }
      },{slot,kind,oldId:base,newId:base+1});
      assert.equal(result.active,true,key+" must remain active after stale events from an older pointer");
      const player=(await page.evaluate(()=>window.__TA_E2E__.snapshot())).find(item=>item.slot===slot);
      assert.equal(player.move.x,0,key+" movement must clear after the current pointer is released");
      assert.equal(player.move.y,0,key+" movement must clear after the current pointer is released");
      assert.equal(player.fire.held,false,key+" fire must clear after the current pointer is released");
    };
    for(const [key,selector,slot,kind,base] of [
      ["p1Stick","#joystick",1,"stick",1200],
      ["p1Fire","#fireButton",1,"fire",1210],
      ["p1Aim","#aimPad",1,"aim",1220],
      ["p2Stick",'[data-player-controls="2"] .playerJoystick',2,"stick",1230],
      ["p2Fire",'[data-player-controls="2"] .playerFireButton',2,"fire",1240],
      ["p2Aim",'[data-player-controls="2"] .playerAimPad',2,"aim",1250]
    ])await assertStalePointerIsolation(key,selector,slot,kind,base);

    // A delayed move from an ended pointer must not steer or overwrite a
    // newer contact that has already acquired the same control.
    const assertStalePointerMoveIsolation=async(key,selector,slot,kind,base)=>{
      const result=await page.locator(selector).evaluate((element,args)=>{
        const {slot,kind,oldId,newId}=args,rect=element.getBoundingClientRect();
        const oldX=kind==="stick"?rect.left+rect.width*.88:rect.left+rect.width*.35;
        const newX=rect.left+rect.width*.35,y=rect.top+rect.height*.5;
        const hadOwn=Object.prototype.hasOwnProperty.call(element,"setPointerCapture");
        const descriptor=Object.getOwnPropertyDescriptor(element,"setPointerCapture"),native=element.setPointerCapture;
        element.setPointerCapture=function(pointerId){if(pointerId===oldId||pointerId===newId)return;return native.call(this,pointerId)};
        const send=(id,type,x,y)=>element.dispatchEvent(new PointerEvent(type,{
          bubbles:true,cancelable:true,pointerId:id,pointerType:"touch",isPrimary:true,
          clientX:x,clientY:y,button:0,buttons:type==="pointerup"||type==="pointercancel"?0:1
        }));
        const snapshot=()=>window.__TA_E2E__.snapshot().find(player=>player.slot===slot);
        try{
          send(oldId,"pointerdown",oldX,y);
          send(oldId,"pointercancel",oldX,y);
          const before=snapshot();
          send(newId,"pointerdown",newX,y);
          const acquired=snapshot();
          send(oldId,"pointermove",oldX+52,y+17);
          const afterStale=snapshot();
          let currentResponded=true;
          if(kind==="stick"){
            currentResponded=Math.abs(acquired.move.x)+Math.abs(acquired.move.y)>.08;
            const unchanged=Math.abs(afterStale.move.x-acquired.move.x)<1e-6&&Math.abs(afterStale.move.y-acquired.move.y)<1e-6;
            send(newId,"pointerup",newX,y);
            return {unchanged,currentResponded,final:snapshot()};
          }
          if(kind==="fire"){
            currentResponded=acquired.fire.held&&afterStale.fire.held;
            send(newId,"pointerup",newX,y);
            return {unchanged:afterStale.fire.held===acquired.fire.held,currentResponded,final:snapshot()};
          }
          const staleUnchanged=Math.abs(Math.atan2(Math.sin(afterStale.gun-before.gun),Math.cos(afterStale.gun-before.gun)))<1e-6;
          send(newId,"pointermove",newX+46,y+13);
          const moved=snapshot();
          currentResponded=Math.abs(Math.atan2(Math.sin(moved.gun-afterStale.gun),Math.cos(moved.gun-afterStale.gun)))>.001;
          send(newId,"pointerup",newX+46,y+13);
          return {unchanged:staleUnchanged,currentResponded,final:snapshot()};
        }finally{
          if(hadOwn)Object.defineProperty(element,"setPointerCapture",descriptor);
          else delete element.setPointerCapture;
        }
      },{slot,kind,oldId:base,newId:base+1});
      assert.equal(result.unchanged,true,key+" must ignore pointermove from an ended pointer");
      assert.equal(result.currentResponded,true,key+" must continue responding to its current pointer");
      assert.equal(result.final.move.x,0,key+" movement must clear after current pointer release");
      assert.equal(result.final.move.y,0,key+" movement must clear after current pointer release");
      assert.equal(result.final.fire.held,false,key+" fire must clear after current pointer release");
    };
    for(const [key,selector,slot,kind,base] of [
      ["p1Stick","#joystick",1,"stick",1260],
      ["p1Fire","#fireButton",1,"fire",1270],
      ["p1Aim","#aimPad",1,"aim",1280],
      ["p2Stick",'[data-player-controls="2"] .playerJoystick',2,"stick",1290],
      ["p2Fire",'[data-player-controls="2"] .playerFireButton',2,"fire",1300],
      ["p2Aim",'[data-player-controls="2"] .playerAimPad',2,"aim",1310]
    ])await assertStalePointerMoveIsolation(key,selector,slot,kind,base);

    // Releasing one player's active gesture must not disturb the other
    // player's gesture on the corresponding control.
    const assertIndependentPlayerGestures=async(kind)=>{
      const selectors=kind==="stick"
        ?["#joystick",'[data-player-controls="2"] .playerJoystick']
        :kind==="fire"
          ?["#fireButton",'[data-player-controls="2"] .playerFireButton']
          :["#aimPad",'[data-player-controls="2"] .playerAimPad'];
      const ids=kind==="stick"?[1301,1302]:kind==="fire"?[1311,1312]:[1321,1322];
      const before=kind==="aim"?await page.evaluate(()=>window.__TA_E2E__.snapshot().map(player=>({slot:player.slot,gun:player.gun}))):null;
      const result=await page.evaluate(({selectors,ids,kind})=>{
        const elements=selectors.map(selector=>document.querySelector(selector));
        const originals=elements.map(element=>({
          own:Object.prototype.hasOwnProperty.call(element,"setPointerCapture"),
          descriptor:Object.getOwnPropertyDescriptor(element,"setPointerCapture"),
          native:element.setPointerCapture
        }));
        for(let i=0;i<elements.length;i++)elements[i].setPointerCapture=function(pointerId){
          if(pointerId===ids[0]||pointerId===ids[1])return;
          return originals[i].native.call(this,pointerId)
        };
        const coords=elements.map(element=>{
          const r=element.getBoundingClientRect();
          return {x:r.left+r.width*(kind==="stick"?.88:.35),y:r.top+r.height*.5}
        });
        const send=(index,type,dx=0,dy=0)=>{
          const point=coords[index],id=ids[index];
          elements[index].dispatchEvent(new PointerEvent(type,{
            bubbles:true,cancelable:true,pointerId:id,pointerType:"touch",isPrimary:true,
            clientX:point.x+dx,clientY:point.y+dy,button:0,buttons:type==="pointerup"||type==="pointercancel"?0:1
          }))
        };
        const snapshot=()=>window.__TA_E2E__.snapshot();
        try{
          send(0,"pointerdown");send(1,"pointerdown");
          const both=snapshot();
          if(kind==="stick"){
            const active=both.map(player=>Math.abs(player.move.x)+Math.abs(player.move.y)>.08);
            send(0,"pointercancel");
            const after=snapshot();
            const isolated=after.map(player=>Math.abs(player.move.x)+Math.abs(player.move.y)>.08);
            send(1,"pointerup");
            return {active,isolated,final:snapshot().map(player=>Math.abs(player.move.x)+Math.abs(player.move.y)>.08)};
          }
          if(kind==="fire"){
            const active=both.map(player=>player.fire.held);
            send(0,"pointercancel");
            const after=snapshot();
            const isolated=after.map(player=>player.fire.held);
            send(1,"pointerup");
            return {active,isolated,final:snapshot().map(player=>player.fire.held)};
          }
          send(0,"pointermove",43,12);send(1,"pointermove",43,12);
          const moved=snapshot().map(player=>player.gun);
          send(0,"pointercancel");
          const p2Before=snapshot().find(player=>player.slot===2).gun;
          send(1,"pointermove",86,24);
          const p2After=snapshot().find(player=>player.slot===2).gun;
          send(1,"pointerup",86,24);
          return {moved,p2Before,p2After};
        }finally{
          elements.forEach((element,index)=>{
            if(originals[index].own)Object.defineProperty(element,"setPointerCapture",originals[index].descriptor);
            else delete element.setPointerCapture
          })
        }
      },{selectors,ids,kind});
      if(kind==="stick"||kind==="fire"){
        assert.deepEqual(result.active,[true,true],"both players must acquire "+kind+" simultaneously");
        assert.deepEqual(result.isolated,[false,true],"cancelling P1 "+kind+" must leave P2 active");
        assert.deepEqual(result.final,[false,false],"both players must release "+kind+" cleanly");
      }else{
        for(let i=0;i<2;i++){
          const slot=i+1,initial=before.find(player=>player.slot===slot).gun;
          assert.ok(Math.abs(Math.atan2(Math.sin(result.moved[i]-initial),Math.cos(result.moved[i]-initial)))>.001,"P"+slot+" aim must respond while both players are active");
        }
        assert.ok(Math.abs(Math.atan2(Math.sin(result.p2After-result.p2Before),Math.cos(result.p2After-result.p2Before)))>.001,"P2 aim must continue responding after P1 aim is cancelled");
      }
    };
    for(const kind of ["stick","fire","aim"])await assertIndependentPlayerGestures(kind);

    // A player's joystick, fire and aim contacts must coexist independently.
    // Cancelling one family must not clear another family owned by the same player.
    const assertSamePlayerFamilyIsolation=async(slot,firstKind,secondKind,base)=>{
      const controlsByKind={
        stick:{selector:slot===1?"#joystick":'[data-player-controls="2"] .playerJoystick',kind:"stick"},
        fire:{selector:slot===1?"#fireButton":'[data-player-controls="2"] .playerFireButton',kind:"fire"},
        aim:{selector:slot===1?"#aimPad":'[data-player-controls="2"] .playerAimPad',kind:"aim"}
      };
      const specs=[controlsByKind[firstKind],controlsByKind[secondKind]];
      const result=await page.evaluate(({specs,slot,base,firstKind,secondKind})=>{
        const elements=specs.map(spec=>document.querySelector(spec.selector)),ids=[base,base+1];
        const originals=elements.map(element=>({
          own:Object.prototype.hasOwnProperty.call(element,"setPointerCapture"),
          descriptor:Object.getOwnPropertyDescriptor(element,"setPointerCapture"),
          native:element.setPointerCapture
        }));
        for(let i=0;i<elements.length;i++)elements[i].setPointerCapture=function(pointerId){
          if(pointerId===ids[0]||pointerId===ids[1])return;
          return originals[i].native.call(this,pointerId);
        };
        const coords=elements.map((element,index)=>{
          const rect=element.getBoundingClientRect();
          return {x:rect.left+rect.width*(specs[index].kind==="stick"?.88:.35),y:rect.top+rect.height*.5};
        });
        const send=(index,type,dx=0,dy=0)=>{
          const point=coords[index];
          elements[index].dispatchEvent(new PointerEvent(type,{
            bubbles:true,cancelable:true,pointerId:ids[index],pointerType:"touch",isPrimary:true,
            clientX:point.x+dx,clientY:point.y+dy,button:0,
            buttons:type==="pointerup"||type==="pointercancel"?0:1
          }));
        };
        const player=()=>window.__TA_E2E__.snapshot().find(item=>item.slot===slot);
        const changed=(a,b)=>Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)))>.001;
        try{
          const aimBefore=player().gun;
          send(0,"pointerdown");send(1,"pointerdown");
          for(let i=0;i<2;i++)if(specs[i].kind==="aim")send(i,"pointermove",42,12);
          const afterStart=player();
          const started=specs.map(spec=>spec.kind==="stick"
            ?Math.abs(afterStart.move.x)+Math.abs(afterStart.move.y)>.08
            :spec.kind==="fire"?afterStart.fire.held:changed(aimBefore,afterStart.gun));
          const firstAimBefore=firstKind==="aim"?afterStart.gun:null;
          send(0,"pointercancel");
          if(firstKind==="aim")send(0,"pointermove",84,24);
          const firstAimReleased=firstKind!=="aim"||!changed(firstAimBefore,player().gun);
          const survivorBefore=secondKind==="aim"?player().gun:null;
          if(secondKind==="aim")send(1,"pointermove",84,24);
          const afterSurvivor=player();
          const survivor=secondKind==="stick"
            ?Math.abs(afterSurvivor.move.x)+Math.abs(afterSurvivor.move.y)>.08
            :secondKind==="fire"?afterSurvivor.fire.held:changed(survivorBefore,afterSurvivor.gun);
          send(1,"pointerup");
          const secondAimBefore=secondKind==="aim"?player().gun:null;
          if(secondKind==="aim")send(1,"pointermove",126,36);
          const secondAimReleased=secondKind!=="aim"||!changed(secondAimBefore,player().gun);
          const final=player();
          return {
            started,firstAimReleased,survivor,secondAimReleased,
            neutral:Math.abs(final.move.x)+Math.abs(final.move.y)<.001&&!final.fire.held
          };
        }finally{
          elements.forEach((element,index)=>{
            if(originals[index].own)Object.defineProperty(element,"setPointerCapture",originals[index].descriptor);
            else delete element.setPointerCapture;
          });
        }
      },{specs,slot,base,firstKind,secondKind});
      assert.deepEqual(result.started,[true,true],"P"+slot+" "+firstKind+" and "+secondKind+" must acquire simultaneously");
      assert.equal(result.firstAimReleased,true,"P"+slot+" cancelled aim must stop responding");
      assert.equal(result.survivor,true,"P"+slot+" "+secondKind+" must survive cancellation of "+firstKind);
      assert.equal(result.secondAimReleased,true,"P"+slot+" released aim must stop responding");
      assert.equal(result.neutral,true,"P"+slot+" controls must return to neutral after both gestures end");
    };
    for(const slot of [1,2]){
      let base=1500+slot*100;
      for(const [firstKind,secondKind] of [["stick","fire"],["stick","aim"],["fire","aim"]]){
        await assertSamePlayerFamilyIsolation(slot,firstKind,secondKind,base);
        base+=10;
      }
    }

    // Cross-family ownership: a gesture on one player's control family
    // must not cancel or overwrite a simultaneous gesture on the other player.
    const assertCrossFamilyIsolation=async(first,second,base)=>{
      const controlsByKey={
        p1Stick:{selector:"#joystick",slot:1,kind:"stick"},
        p1Fire:{selector:"#fireButton",slot:1,kind:"fire"},
        p1Aim:{selector:"#aimPad",slot:1,kind:"aim"},
        p2Stick:{selector:'[data-player-controls="2"] .playerJoystick',slot:2,kind:"stick"},
        p2Fire:{selector:'[data-player-controls="2"] .playerFireButton',slot:2,kind:"fire"},
        p2Aim:{selector:'[data-player-controls="2"] .playerAimPad',slot:2,kind:"aim"}
      };
      const result=await page.evaluate(({first,second,base})=>{
        const specs=[first,second],elements=specs.map(spec=>document.querySelector(spec.selector));
        const ids=[base,base+1];
        const originals=elements.map(element=>({
          own:Object.prototype.hasOwnProperty.call(element,"setPointerCapture"),
          descriptor:Object.getOwnPropertyDescriptor(element,"setPointerCapture"),
          native:element.setPointerCapture
        }));
        for(let i=0;i<elements.length;i++)elements[i].setPointerCapture=function(pointerId){
          if(pointerId===ids[0]||pointerId===ids[1])return;
          return originals[i].native.call(this,pointerId)
        };
        const coords=elements.map((element,index)=>{
          const r=element.getBoundingClientRect();
          return {x:r.left+r.width*(specs[index].kind==="stick"?.88:.35),y:r.top+r.height*.5}
        });
        const send=(index,type,dx=0,dy=0)=>{
          const p=coords[index];
          elements[index].dispatchEvent(new PointerEvent(type,{
            bubbles:true,cancelable:true,pointerId:ids[index],pointerType:"touch",isPrimary:true,
            clientX:p.x+dx,clientY:p.y+dy,button:0,buttons:type==="pointerup"||type==="pointercancel"?0:1
          }))
        };
        const snapshot=()=>window.__TA_E2E__.snapshot();
        const active=(spec,players)=>{
          const player=players.find(item=>item.slot===spec.slot);
          if(spec.kind==="stick")return Math.abs(player.move.x)+Math.abs(player.move.y)>.08;
          if(spec.kind==="fire")return player.fire.held;
          // Aim has no held flag in the public E2E snapshot. Its ownership
          // is verified through pointermove response, not snapshot state.
          return null
        };
        const gun=(spec)=>snapshot().find(player=>player.slot===spec.slot).gun;
        const changed=(from,to)=>Math.abs(Math.atan2(Math.sin(to-from),Math.cos(to-from)))>.001;
        const aimBefore=specs.map(spec=>spec.kind==="aim"?snapshot().find(p=>p.slot===spec.slot).gun:null);
        try{
          send(0,"pointerdown");send(1,"pointerdown");
          if(specs[0].kind==="aim")send(0,"pointermove",44,13);
          if(specs[1].kind==="aim")send(1,"pointermove",44,13);
          const started=snapshot();
          const aimResponded=specs.map((spec,index)=>spec.kind!=="aim"||Math.abs(Math.atan2(
            Math.sin(started.find(p=>p.slot===spec.slot).gun-aimBefore[index]),
            Math.cos(started.find(p=>p.slot===spec.slot).gun-aimBefore[index])
          ))>.001);
          const initial=specs.map((spec,index)=>spec.kind==="aim"?aimResponded[index]:active(spec,started));
          send(0,"pointercancel");
          const afterCancel=snapshot();
          const firstAfterCancel=specs[0].kind==="aim"?gun(specs[0]):null;
          if(specs[0].kind==="aim")send(0,"pointermove",88,26);
          const cancelledAimReleased=specs[0].kind!=="aim"||!changed(firstAfterCancel,gun(specs[0]));
          const secondBeforeRelease=specs[1].kind==="aim"?gun(specs[1]):null;
          if(specs[1].kind==="aim")send(1,"pointermove",88,26);
          const aimContinues=specs[1].kind!=="aim"||changed(secondBeforeRelease,gun(specs[1]));
          const survivor=specs[1].kind==="aim"?aimContinues:active(specs[1],snapshot());
          send(1,"pointerup");
          const secondAfterRelease=specs[1].kind==="aim"?gun(specs[1]):null;
          if(specs[1].kind==="aim")send(1,"pointermove",132,39);
          const secondAimReleased=specs[1].kind!=="aim"||!changed(secondAfterRelease,gun(specs[1]));
          const final=snapshot();
          const finalNeutral=specs.map((spec,index)=>spec.kind==="aim"
            ?(index===0?cancelledAimReleased:secondAimReleased)
            :!active(spec,final));
          return {initial,aimResponded,survivor,aimContinues,cancelledAimReleased,secondAimReleased,finalNeutral};
        }finally{
          elements.forEach((element,index)=>{
            if(originals[index].own)Object.defineProperty(element,"setPointerCapture",originals[index].descriptor);
            else delete element.setPointerCapture
          })
        }
      },{first:controlsByKey[first],second:controlsByKey[second],base});
      assert.deepEqual(result.initial,[true,true],first+" and "+second+" must be active together");
      assert.deepEqual(result.aimResponded,[true,true],first+" and "+second+" aim must respond to movement");
      assert.equal(result.survivor,true,"cancelling "+first+" must not disturb "+second);
      assert.equal(result.aimContinues,true,second+" aim must continue responding after the other player's gesture is cancelled");
      assert.equal(result.cancelledAimReleased,true,first+" aim must stop responding after pointercancel");
      assert.equal(result.secondAimReleased,true,second+" aim must stop responding after pointerup");
      assert.deepEqual(result.finalNeutral,[true,true],"both cross-family gestures must finish neutral");
    };
    for(const [first,second,base] of [
      ["p1Stick","p2Fire",1401],
      ["p1Fire","p2Stick",1411],
      ["p1Stick","p2Aim",1421],
      ["p1Aim","p2Stick",1431],
      ["p1Aim","p2Fire",1441],
      ["p1Fire","p2Aim",1451]
    ])await assertCrossFamilyIsolation(first,second,base);

    // All six controls can own a pointer at once. Cancelling each contact
    // must release only that control while every remaining gesture continues.
    const simultaneous=await page.evaluate(()=>{
      const specs=[
        {key:"p1Stick",slot:1,kind:"stick",selector:"#joystick"},
        {key:"p1Fire",slot:1,kind:"fire",selector:"#fireButton"},
        {key:"p1Aim",slot:1,kind:"aim",selector:"#aimPad"},
        {key:"p2Stick",slot:2,kind:"stick",selector:'[data-player-controls="2"] .playerJoystick'},
        {key:"p2Fire",slot:2,kind:"fire",selector:'[data-player-controls="2"] .playerFireButton'},
        {key:"p2Aim",slot:2,kind:"aim",selector:'[data-player-controls="2"] .playerAimPad'}
      ];
      const elements=specs.map(spec=>document.querySelector(spec.selector));
      const ids=specs.map((_,index)=>1601+index);
      const originals=elements.map(element=>({
        own:Object.prototype.hasOwnProperty.call(element,"setPointerCapture"),
        descriptor:Object.getOwnPropertyDescriptor(element,"setPointerCapture"),
        native:element.setPointerCapture
      }));
      for(let i=0;i<elements.length;i++)elements[i].setPointerCapture=function(pointerId){
        if(ids.includes(pointerId))return;
        return originals[i].native.call(this,pointerId)
      };
      const coords=elements.map((element,index)=>{
        const rect=element.getBoundingClientRect(),kind=specs[index].kind;
        return {x:rect.left+rect.width*(kind==="stick"?.88:kind==="aim"?.35:.5),y:rect.top+rect.height*.5}
      });
      const send=(index,type,dx=0,dy=0)=>{
        const point=coords[index];
        elements[index].dispatchEvent(new PointerEvent(type,{
          bubbles:true,cancelable:true,pointerId:ids[index],pointerType:"touch",isPrimary:true,
          clientX:point.x+dx,clientY:point.y+dy,button:0,
          buttons:type==="pointerup"||type==="pointercancel"?0:1
        }))
      };
      const snapshot=()=>window.__TA_E2E__.snapshot();
      const player=slot=>snapshot().find(item=>item.slot===slot);
      const changed=(a,b)=>Math.abs(Math.atan2(Math.sin(b-a),Math.cos(b-a)))>.001;
      try{
        const aimBefore={1:player(1).gun,2:player(2).gun};
        for(let i=0;i<specs.length;i++)send(i,"pointerdown");
        send(2,"pointermove",38,12);send(5,"pointermove",38,12);
        const started=snapshot();
        const acquired=[
          Math.abs(started.find(p=>p.slot===1).move.x)+Math.abs(started.find(p=>p.slot===1).move.y)>.08,
          started.find(p=>p.slot===1).fire.held,
          changed(aimBefore[1],started.find(p=>p.slot===1).gun),
          Math.abs(started.find(p=>p.slot===2).move.x)+Math.abs(started.find(p=>p.slot===2).move.y)>.08,
          started.find(p=>p.slot===2).fire.held,
          changed(aimBefore[2],started.find(p=>p.slot===2).gun)
        ];
        const cancellations=[];
        for(let cancelled=0;cancelled<specs.length;cancelled++){
          const kind=specs[cancelled].kind,slot=specs[cancelled].slot;
          send(cancelled,"pointercancel");
          const afterCancel=player(slot);
          let cancelledReleased=true;
          if(kind==="stick")cancelledReleased=Math.abs(afterCancel.move.x)+Math.abs(afterCancel.move.y)<.001;
          if(kind==="fire")cancelledReleased=!afterCancel.fire.held;
          if(kind==="aim"){
            const before=afterCancel.gun;
            send(cancelled,"pointermove",86,28);
            cancelledReleased=!changed(before,player(slot).gun);
          }
          const survivors=[];
          for(let index=cancelled+1;index<specs.length;index++){
            const spec=specs[index],current=player(spec.slot);
            if(spec.kind==="stick")survivors.push(Math.abs(current.move.x)+Math.abs(current.move.y)>.08);
            else if(spec.kind==="fire")survivors.push(current.fire.held);
            else{
              const before=current.gun;
              send(index,"pointermove",74+cancelled*7,24+cancelled*3);
              survivors.push(changed(before,player(spec.slot).gun));
            }
          }
          cancellations.push({key:specs[cancelled].key,cancelledReleased,survivors});
        }
        const final=snapshot();
        return {
          acquired,
          cancellations,
          neutral:final.every(p=>Math.abs(p.move.x)+Math.abs(p.move.y)<.001&&!p.fire.held)
        };
      }finally{
        elements.forEach((element,index)=>{
          if(originals[index].own)Object.defineProperty(element,"setPointerCapture",originals[index].descriptor);
          else delete element.setPointerCapture
        })
      }
    });
    assert.deepEqual(simultaneous.acquired,[true,true,true,true,true,true],
      "all six P1/P2 controls must acquire simultaneous pointers");
    for(const result of simultaneous.cancellations){
      assert.equal(result.cancelledReleased,true,result.key+" must release only its cancelled gesture");
      assert.ok(result.survivors.every(Boolean),result.key+" cancellation must preserve every other active gesture");
    }
    assert.equal(simultaneous.neutral,true,"all six controls must finish neutral after independent cancellation");

    // Repeated native taps must not leave a held fire or movement input.
    for(const [key,selector,slot] of [
      ["p1Fire","#fireButton",1],
      ["p2Fire",'[data-player-controls="2"] .playerFireButton',2],
      ["p1Stick","#joystick",1],
      ["p2Stick",'[data-player-controls="2"] .playerJoystick',2]
    ]){
      const element=page.locator(selector),rect=await element.boundingBox();
      for(let tap=0;tap<4;tap++)await page.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
      const player=(await page.evaluate(()=>window.__TA_E2E__.snapshot())).find(item=>item.slot===slot);
      assert.equal(player.fire.held,false,key+" must not remain held after repeated taps");
      assert.equal(player.move.x,0,key+" horizontal movement must be neutral after repeated taps");
      assert.equal(player.move.y,0,key+" vertical movement must be neutral after repeated taps");
    }
    // Window blur and hidden-document transitions must clear all active P1/P2 inputs.
    const triggerSyntheticDown=async(selector,id,kind)=>{
      await page.locator(selector).evaluate((element,args)=>{
        const {id,kind}=args,rect=element.getBoundingClientRect();
        const x=kind==="stick"?rect.left+rect.width*.88:rect.left+rect.width*.35,y=rect.top+rect.height*.5;
        const hadOwn=Object.prototype.hasOwnProperty.call(element,"setPointerCapture");
        const descriptor=Object.getOwnPropertyDescriptor(element,"setPointerCapture"),native=element.setPointerCapture;
        element.setPointerCapture=function(pointerId){if(pointerId===id)return;return native.call(this,pointerId)};
        element.dispatchEvent(new PointerEvent("pointerdown",{bubbles:true,cancelable:true,pointerId:id,pointerType:"touch",isPrimary:true,clientX:x,clientY:y,button:0,buttons:1}));
        if(hadOwn)Object.defineProperty(element,"setPointerCapture",descriptor);else delete element.setPointerCapture;
      },{id,kind});
    };
    await triggerSyntheticDown("#joystick",880,"stick");
    await triggerSyntheticDown("#fireButton",881,"fire");
    await triggerSyntheticDown('[data-player-controls="2"] .playerJoystick',882,"stick");
    await triggerSyntheticDown('[data-player-controls="2"] .playerFireButton',883,"fire");
    await page.evaluate(()=>window.dispatchEvent(new Event("blur")));
    let cleared=await page.evaluate(()=>window.__TA_E2E__.snapshot());
    for(const player of cleared){
      assert.equal(player.move.x,0,"P"+player.slot+" movement must clear on window blur");
      assert.equal(player.move.y,0,"P"+player.slot+" movement must clear on window blur");
      assert.equal(player.fire.held,false,"P"+player.slot+" fire must clear on window blur");
    }
    await page.locator("#panelMain").click();
    await page.waitForFunction(()=>document.body.classList.contains("playing")&&document.body.classList.contains("local-duel"));
    await swipeAim("#aimPad",1,940);
    await swipeAim("[data-player-controls=\"2\"] .playerAimPad",2,941);
    await triggerSyntheticDown("#joystick",884,"stick");
    await triggerSyntheticDown("#fireButton",885,"fire");
    await triggerSyntheticDown('[data-player-controls="2"] .playerJoystick',886,"stick");
    await triggerSyntheticDown('[data-player-controls="2"] .playerFireButton',887,"fire");
    await page.evaluate(()=>{
      Object.defineProperty(document,"hidden",{configurable:true,value:true});
      document.dispatchEvent(new Event("visibilitychange"));
    });
    cleared=await page.evaluate(()=>window.__TA_E2E__.snapshot());
    for(const player of cleared){
      assert.equal(player.move.x,0,"P"+player.slot+" movement must clear when document becomes hidden");
      assert.equal(player.move.y,0,"P"+player.slot+" movement must clear when document becomes hidden");
      assert.equal(player.fire.held,false,"P"+player.slot+" fire must clear when document becomes hidden");
    }
    await page.locator("#panelMain").click();
    await page.waitForFunction(()=>document.body.classList.contains("playing")&&document.body.classList.contains("local-duel"));
    await swipeAim("#aimPad",1,942);
    await swipeAim("[data-player-controls=\"2\"] .playerAimPad",2,943);

    // Pointerleave must not terminate a captured aim gesture; movement can
    // continue outside the element until the pointer is released.
    await swipeAim("#aimPad",1,944,true);
    await swipeAim('[data-player-controls="2"] .playerAimPad',2,945,true);

    // Leaving a captured joystick/fire control must not strand its active input.
    // Synthetic pointer events exercise the handlers; real capture is covered by
    // the native touchscreen taps and the Chromium multitouch suite.
    const exerciseLeaveRecovery=async(selector,slot,kind,id)=>{
      const state=await page.locator(selector).evaluate((element,args)=>{
        const {kind,id}=args,rect=element.getBoundingClientRect();
        const x=rect.left+rect.width*.5,y=rect.top+rect.height*.5;
        const hadOwn=Object.prototype.hasOwnProperty.call(element,"setPointerCapture");
        const descriptor=Object.getOwnPropertyDescriptor(element,"setPointerCapture"),native=element.setPointerCapture;
        element.setPointerCapture=function(pointerId){if(pointerId===id)return;return native.call(this,pointerId)};
        const send=(type,px=x,py=y)=>element.dispatchEvent(new PointerEvent(type,{
          bubbles:true,cancelable:true,pointerId:id,pointerType:"touch",isPrimary:true,
          clientX:px,clientY:py,button:0,buttons:type==="pointerup"?0:1
        }));
        try{
          send("pointerdown");
          send("pointerleave",rect.right+24,rect.bottom+24);
          send("pointermove",x+Math.max(24,rect.width*.24),y+Math.max(18,rect.height*.18));
          const active=window.__TA_E2E__.snapshot().find(player=>player.slot===args.slot);
          const result=kind==="stick"?{active:Math.abs(active.move.x)+Math.abs(active.move.y)>.08,held:false}:{active:active.fire.held,held:true};
          send("pointerup",x+Math.max(24,rect.width*.24),y+Math.max(18,rect.height*.18));
          return result
        }finally{
          if(hadOwn)Object.defineProperty(element,"setPointerCapture",descriptor);
          else delete element.setPointerCapture
        }
      },{slot,kind,id});
      if(kind==="stick")assert.equal(state.active,true,"P"+slot+" joystick must keep updating after pointerleave");
      else assert.equal(state.active,true,"P"+slot+" fire must remain held after pointerleave");
      const released=(await page.evaluate(()=>window.__TA_E2E__.snapshot())).find(player=>player.slot===slot);
      assert.equal(released.move.x,0,"P"+slot+" joystick must release after pointerup");
      assert.equal(released.move.y,0,"P"+slot+" joystick must release after pointerup");
      assert.equal(released.fire.held,false,"P"+slot+" fire must release after pointerup")
    };
    for(const [selector,slot,kind,id] of [
      ["#joystick",1,"stick",960],["#fireButton",1,"fire",961],
      ['[data-player-controls="2"] .playerJoystick',2,"stick",962],
      ['[data-player-controls="2"] .playerFireButton',2,"fire",963]
    ])await exerciseLeaveRecovery(selector,slot,kind,id);

    // pagehide/page-show (including BFCache restoration) must clear held input.
    await triggerSyntheticDown("#joystick",888,"stick");
    await triggerSyntheticDown("#fireButton",889,"fire");
    await triggerSyntheticDown('[data-player-controls="2"] .playerJoystick',890,"stick");
    await triggerSyntheticDown('[data-player-controls="2"] .playerFireButton',891,"fire");
    await page.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
    await page.waitForFunction(()=>!document.querySelector("#overlay").hidden&&document.querySelector("#panel h1")?.textContent==="ПАУЗА");
    cleared=await page.evaluate(()=>window.__TA_E2E__.snapshot());
    for(const player of cleared){
      assert.equal(player.move.x,0,"P"+player.slot+" movement must clear on pagehide");
      assert.equal(player.move.y,0,"P"+player.slot+" movement must clear on pagehide");
      assert.equal(player.fire.held,false,"P"+player.slot+" fire must clear on pagehide");
    }
    await page.evaluate(()=>window.dispatchEvent(new Event("pageshow")));
    cleared=await page.evaluate(()=>window.__TA_E2E__.snapshot());
    for(const player of cleared){
      assert.equal(player.move.x,0,"P"+player.slot+" movement must remain neutral on pageshow");
      assert.equal(player.move.y,0,"P"+player.slot+" movement must remain neutral on pageshow");
      assert.equal(player.fire.held,false,"P"+player.slot+" fire must remain released on pageshow");
    }
    await page.locator("#panelMain").click();
    await page.waitForFunction(()=>document.body.classList.contains("playing")&&document.body.classList.contains("local-duel"));
    await swipeAim("#aimPad",1,946);
    await swipeAim('[data-player-controls="2"] .playerAimPad',2,947);

    // Switch viewport orientation in both directions. The controls must remain
    // laid out and usable, while each player's aim/camera state stays intact.
    const beforeRotation=await page.evaluate(()=>window.__TA_E2E__.snapshot());
    await page.setViewportSize({width:600,height:1000});
    await waitForResize();
    await page.waitForFunction(()=>window.innerWidth<window.innerHeight);
    const portrait=await page.evaluate(()=>{
      const selectors=["#joystick","#fireButton","#aimPad",
        '[data-player-controls="2"] .playerJoystick',
        '[data-player-controls="2"] .playerFireButton',
        '[data-player-controls="2"] .playerAimPad'];
      return selectors.map(selector=>{
        const element=document.querySelector(selector),rect=element.getBoundingClientRect();
        return {selector,width:rect.width,height:rect.height,right:rect.right,bottom:rect.bottom};
      });
    });
    for(const control of portrait){
      assert.ok(control.width>0&&control.height>0,control.selector+" must remain visible in portrait");
      assert.ok(control.right<=600.5&&control.bottom<=1000.5,control.selector+" must stay within portrait viewport");
    }
    const afterPortrait=await page.evaluate(()=>window.__TA_E2E__.snapshot());
    for(const slot of [1,2]){
      const before=beforeRotation.find(player=>player.slot===slot),after=afterPortrait.find(player=>player.slot===slot);
      assert.ok(Math.abs(Math.atan2(Math.sin(after.gun-before.gun),Math.cos(after.gun-before.gun)))<1e-6,"P"+slot+" turret heading must survive portrait rotation");
      assert.ok(Math.abs(after.look-before.look)<1e-6,"P"+slot+" camera look must survive portrait rotation");
    }
    await page.setViewportSize({width:1100,height:650});
    await waitForResize();
    await page.waitForFunction(()=>window.innerWidth>window.innerHeight);
    const landscape=await page.evaluate(()=>["#joystick","#fireButton","#aimPad",
      '[data-player-controls="2"] .playerJoystick',
      '[data-player-controls="2"] .playerFireButton',
      '[data-player-controls="2"] .playerAimPad'].map(selector=>{
        const rect=document.querySelector(selector).getBoundingClientRect();
        return {selector,width:rect.width,height:rect.height,right:rect.right,bottom:rect.bottom};
      }));
    for(const control of landscape){
      assert.ok(control.width>0&&control.height>0,control.selector+" must remain visible after returning to landscape");
      assert.ok(control.right<=1100.5&&control.bottom<=650.5,control.selector+" must stay within landscape viewport");
    }

    // Exercise repeated focus loss and orientation changes with every
    // control family active, then reacquire all six controls using native touch.
    const assertNeutralInputs=async(label)=>{
      const players=await page.evaluate(()=>window.__TA_E2E__.snapshot());
      for(const player of players){
        assert.equal(player.move.x,0,"P"+player.slot+" movement must be neutral "+label);
        assert.equal(player.move.y,0,"P"+player.slot+" movement must be neutral "+label);
        assert.equal(player.fire.held,false,"P"+player.slot+" fire must be released "+label);
      }
    };
    const armAllMoveAndFire=async(base)=>{
      await triggerSyntheticDown("#joystick",base,"stick");
      await triggerSyntheticDown("#fireButton",base+1,"fire");
      await triggerSyntheticDown('[data-player-controls="2"] .playerJoystick',base+2,"stick");
      await triggerSyntheticDown('[data-player-controls="2"] .playerFireButton',base+3,"fire");
    };
    const rotateAndCheck=async(width,height,label)=>{
      await page.setViewportSize({width,height});
      await waitForResize();
      await page.waitForFunction(({width,height})=>window.innerWidth===width&&window.innerHeight===height,{width,height});
      await assertNeutralInputs("after "+label);
    };
    const resumeDuel=async()=>{
      await page.locator("#panelMain").click();
      await page.waitForFunction(()=>document.body.classList.contains("playing")&&document.body.classList.contains("local-duel"));
    };

    // First focus loss, followed by two consecutive orientation changes.
    await armAllMoveAndFire(970);
    await page.evaluate(()=>window.dispatchEvent(new Event("blur")));
    await assertNeutralInputs("after first focus loss");
    await resumeDuel();
    await armAllMoveAndFire(974);
    await rotateAndCheck(620,1000,"first portrait rotation");
    await armAllMoveAndFire(978);
    await rotateAndCheck(1100,650,"first return to landscape");

    // Lose focus again between a second pair of rotations.
    await armAllMoveAndFire(982);
    await page.evaluate(()=>window.dispatchEvent(new Event("blur")));
    await assertNeutralInputs("after second focus loss");
    await resumeDuel();
    await armAllMoveAndFire(986);
    await rotateAndCheck(640,1024,"second portrait rotation");
    await armAllMoveAndFire(990);
    await rotateAndCheck(1100,650,"second return to landscape");

    // A transition to a hidden document must pause the match and clear
    // every active input, even when the browser does not emit pointercancel.
    await armAllMoveAndFire(992);
    await page.evaluate(()=>{
      Object.defineProperty(document,"hidden",{configurable:true,value:true});
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await page.waitForFunction(()=>!document.querySelector("#overlay").hidden&&document.querySelector("#panel h1")?.textContent==="ПАУЗА");
    await assertNeutralInputs("after document became hidden");
    await page.evaluate(()=>{
      Object.defineProperty(document,"hidden",{configurable:true,value:false});
      document.dispatchEvent(new Event("visibilitychange"));
    });
    await assertNeutralInputs("after document became visible again");
    await resumeDuel();

    // A page lifecycle transition must also release every active control.
    await armAllMoveAndFire(994);
    await page.evaluate(()=>window.dispatchEvent(new Event("pagehide")));
    await page.waitForFunction(()=>!document.querySelector("#overlay").hidden&&document.querySelector("#panel h1")?.textContent==="ПАУЗА");
    await assertNeutralInputs("after pagehide");
    await page.evaluate(()=>window.dispatchEvent(new Event("pageshow")));
    await assertNeutralInputs("after pageshow");
    await resumeDuel();

    // Record event counts, then use real browser touch contacts on all six
    // controls. Every control must reacquire capture and release independently.
    const beforeReacquire=await page.evaluate(()=>window.__taCrossBrowserEvents.length);
    for(const [key,selector] of controls){
      const rect=await page.locator(selector).boundingBox();
      assert.ok(rect&&rect.width>0&&rect.height>0,key+" must remain available after recovery");
      await page.touchscreen.tap(rect.x+rect.width*.5,rect.y+rect.height*.5);
      await page.waitForFunction(({key,before})=>{
        const events=window.__taCrossBrowserEvents.slice(before);
        return events.some(event=>event.key===key&&event.type==="pointerdown")&&
          events.some(event=>event.key===key&&event.type==="pointerup")
      },{key,before:beforeReacquire});
    }
    const reacquired=await page.evaluate(before=>window.__taCrossBrowserEvents.slice(before),beforeReacquire);
    for(const [key] of controls){
      const down=reacquired.find(event=>event.key===key&&event.type==="pointerdown");
      const up=reacquired.find(event=>event.key===key&&event.type==="pointerup");
      assert.ok(down,key+" must receive a fresh native pointerdown after recovery");
      assert.ok(up,key+" must receive a fresh native pointerup after recovery");
      assert.equal(down.pointerType,"touch",key+" must reacquire with a native touch pointer");
      assert.equal(up.pointerType,"touch",key+" must release its native touch pointer");
      assert.equal(down.captured,true,key+" must capture the new native pointer after recovery");
    }
    await assertNeutralInputs("after all six controls were reacquired");
    await swipeAim("#aimPad",1,1000);
    await swipeAim('[data-player-controls="2"] .playerAimPad',2,1001);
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
