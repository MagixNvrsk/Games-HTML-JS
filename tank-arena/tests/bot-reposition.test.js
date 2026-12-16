const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const source = fs.readFileSync(path.join(__dirname, "../js/game.js"), "utf8");
const start = source.indexOf("function botPositionPenalty(");
const end = source.indexOf("function stepBot(", start);
assert.ok(start >= 0 && end > start, "production cover and reposition helpers exist");
function segmentHitsBox(a,b,o){
  const dx=b.x-a.x,dz=b.z-a.z;let lo=0,hi=1;
  for(const [p,d,min,max] of [[a.x,dx,o.x-o.w,o.x+o.w],[a.z,dz,o.z-o.d,o.z+o.d]]){
    if(Math.abs(d)<1e-9){if(p<min||p>max)return false}
    else{let x=(min-p)/d,y=(max-p)/d;if(x>y)[x,y]=[y,x];lo=Math.max(lo,x);hi=Math.min(hi,y);if(lo>hi)return false}
  }
  return hi>=0&&lo<=1;
}
function helpers(obstacles,tanks=[]){
  const blocked=(x,z,pad)=>Math.abs(x)>100||Math.abs(z)>100||obstacles.some(o=>Math.hypot(x-o.x,z-o.z)<(o.r||0)+pad);
  const clearLine=(a,b)=>!obstacles.some(o=>segmentHitsBox(a,b,o));
  return new Function("solids","TAU","sin","cos","abs","hypot","blocked","clearLine","tanks","tanks",
    source.slice(start,end)+"return {botCoverPoint,botRepositionPoint};")(
      obstacles,Math.PI*2,Math.sin,Math.cos,Math.abs,Math.hypot,blocked,clearLine,tanks,tanks
    );
}
test("after a shot the bot prefers a position hidden behind static cover",()=>{
  const wall={x:0,z:0,w:2,d:2,h:5,box:true};
  const {botRepositionPoint}=helpers([wall]);
  const point=botRepositionPoint({x:0,z:-12},{x:0,z:12});
  assert.ok(point);
  assert.equal(segmentHitsBox(point,{x:0,z:12},wall),true);
});
test("without cover the bot selects a clear reposition point at a safe distance",()=>{
  const {botRepositionPoint}=helpers([]);
  const bot={x:0,z:-12},enemy={x:0,z:12};
  const point=botRepositionPoint(bot,enemy);
  assert.ok(point);
  assert.ok(Math.hypot(point.x-bot.x,point.z-bot.z)>9);
  assert.ok(Math.hypot(point.x-enemy.x,point.z-enemy.z)>=8);
});
test("bot shots arm a short reposition window and navigation follows its waypoint",()=>{
  const shoot=source.slice(source.indexOf("function shoot("),source.indexOf("function raycastShot("));
  const step=source.slice(source.indexOf("function stepBot("),source.indexOf("function simulate("));
  assert.match(shoot,/t\.repositionTarget=botTarget/);
  assert.match(shoot,/t\.repositionUntil=worldTime\+1\.7/);
  assert.match(step,/const repositionActive=/);
  assert.match(step,/t\.waypoint=route\(t,t\.repositionPoint\)/);
  assert.match(step,/navigationActive=true/);
});

test("allies are assigned a substantial penalty for duplicate cover or reposition points",()=>{
  const helperStart=source.indexOf("function botPositionPenalty(");
  const helperEnd=source.indexOf("function botCoverPoint(",helperStart);
  const helper=new Function("tanks","hypot",source.slice(helperStart,helperEnd)+"return botPositionPenalty;")(
    [],Math.hypot
  );
  const bot={team:1},ally={team:1,alive:true,coverPoint:{x:10,z:10}};
  const evaluate=new Function("tanks","hypot",source.slice(helperStart,helperEnd)+"return (t,x,z)=>botPositionPenalty(t,x,z);")(
    [bot,ally],Math.hypot
  );
  assert.equal(evaluate(bot,10.5,10),34);
  assert.equal(evaluate(bot,30,30),0);
});
