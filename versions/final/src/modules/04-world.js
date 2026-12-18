/* Мир, рельеф, дороги */
let seed=1,R=rng(1),pads=[],roads=[],blocks=[],sites={},points=[],actions=[],labels=[],glows=[],creatures=[],geese=[],vehicles=[],coins=[],treeDots=[],surfaces=[],houses=[],statueItems=[];
let targetId='',near=null,breadDrop=null,gateSite=null,bridgeY=1.8,lake=null,mirror=1,phaseShift=0;
const LIMIT=107;
function hash2(x,z,s=0){let n=Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^seed^Math.imul(s,974711);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295}
function noise(x,z){let ix=Math.floor(x),iz=Math.floor(z),a=smooth(0,1,x-ix),b=smooth(0,1,z-iz);return mix(mix(hash2(ix,iz),hash2(ix+1,iz),a),mix(hash2(ix,iz+1),hash2(ix+1,iz+1),a),b)}
function baseHeight(x,z){
 const a=[5,7,13,6,7,4,7,5,11,8,6,5][level];
 return 1.45+(noise(x*.028+8,z*.028-13)-.34)*a+(noise(x*.083,z*.083)-.5)*1.2+sin(x*.055+z*.025)*.8+smooth(79,119,Math.max(abs(x),abs(z)))*9;
}
function site(id,x,z,r,y=baseHeight(x,z)){
 const p={id,x,z,r,y};pads.push(p);sites[id]=p;return p;
}
function road(a,b,w=3.3){
 const x=b.x-a.x,z=b.z-a.z;
 roads.push({a,b,x,z,len:x*x+z*z||1,w});
}
function roadData(x,z){
 let d=1e7,y=0,w=3;
 for(let q of roads){
  let t=clamp(((x-q.a.x)*q.x+(z-q.a.z)*q.z)/q.len,0,1);
  let dx=x-q.a.x-t*q.x,dz=z-q.a.z-t*q.z,dd=dx*dx+dz*dz;
  if(dd<d){d=dd;y=mix(q.a.y,q.b.y,t);w=q.w}
 }
 return {d:Math.sqrt(d),y,w};
}
const riverZ=x=>-61+sin(x*.062)*3.5;
function ground(x,z){
 let y=baseHeight(x,z),rd=roadData(x,z);
 if(rd.d<rd.w*.5+4.5)y=mix(rd.y,y,smooth(rd.w*.5,rd.w*.5+4.5,rd.d));
 for(let p of pads){
  let a=abs(x-p.x),b=abs(z-p.z);
  if(a>p.r+6||b>p.r+6)continue;
  y=mix(p.y,y,smooth(p.r,p.r+6,hypot(a,b)));
 }
 let d=abs(z-riverZ(x));
 if(d<9)y=mix(-.85,y,smooth(3.5,9,d));
 if(lake){
  let l=hypot(x-lake.x,(z-lake.z)*1.2);
  if(l<lake.r+5)y=mix(-1.1,y,smooth(lake.r-2,lake.r+5,l));
 }
 return y;
}
function floorY(x,z){
 let y=ground(x,z);
 if(abs(x)<3.1&&z>=-73&&z<=-49)y=Math.max(y,bridgeY+.53*sin((z+73)/24*PI));
 if(level===4&&y<.15)y=.15;
 for(let s of surfaces)if(x>=s.x0&&x<=s.x1&&z>=s.z0&&z<=s.z1)y=Math.max(y,s.y(x,z));
 return y;
}
function addBox(x,z,w,d,enabled=null,top=100){
 const a={x,z,w:w/2,d:d/2,enabled,top};blocks.push(a);return a;
}
function addCircle(x,z,r,top=100){blocks.push({x,z,r,top})}
function blocked(x,z,y){
 const radius=ride>=0?.42:.28;
 for(let b of blocks){
  if(y>=b.top-.08||b.enabled&&!b.enabled())continue;
  const dx=abs(x-b.x),dz=abs(z-b.z);
  if(b.r){
   if(dx<b.r+radius&&dz<b.r+radius&&dx*dx+dz*dz<(b.r+radius)**2)return true;
  }else if(dx<b.w+radius&&dz<b.d+radius)return true;
 }
 return false;
}
function point(id,x,y,z,name,icon='pin',done=()=>false,visible=()=>true){
 const p={id,x,y,z,name,icon,done,visible};points.push(p);return p;
}
function action(p,range,label,use,on=()=>true){
 actions.push({p,range,label:typeof label==='function'?label:()=>label,use,on});
}
function tag(p,text,h=2.4,max=18,visible=()=>true,color='#ffdb91'){
 labels.push({p,text:typeof text==='function'?text:()=>text,h,max,visible,color});
}
function glowAt(p,h=0,size=2,color='#ffcf61',visible=()=>true){glows.push({p,h,size,color,visible})}
function at(x,y,z){return {x,y,z}}
function getPoint(id){return points.find(p=>p.id===id)}
function setupSites(){
 const j=()=>R()*7-3.5;
 mirror=level===0?1:(R()<.5?-1:1);
 const s=mirror;
 let start=site('start',0,68,10,5.8),tower=site('tower',0,0,10,2.35);
 let mill=site('mill',s*(39+j()),-21+j(),14,3.6+R()*1.45);
 let well=site('well',-s*(36+j()),-23+j(),10,2.3+R());
 let farm=site('farm',-s*(43+j()),35+j(),16,3+R());
 let grove=site('grove',s*(43+j()),39+j(),11,2.9+R());
 let house=site('house',-s*(20+j()*.5),10+j(),8,3.1);
 let statues=site('statues',s*(21+j()*.5),15+j(),8,3.6+R());
 let stone=site('stone',-s*(14+j()*.55),45+j(),5.7,4.25);
 let camp=site('camp',s*13,51,6,4.8);
 let gear=site('gear',(level>=6?s:-s)*(16+j()),-39+j(),7,2.5);
 let north=site('north',0,-73,3.5,bridgeY),south=site('south',0,-49,3.5,bridgeY);
 let shrine=site('shrine',-s*(34+j()),-80+j(),8,4.8);
 gateSite=site('gate',level>=6?Math.round(j()*3):0,-98,8,3.25);
 lake={x:s*(level===7?65:70),z:72,r:level===7?28:18};
 road({x:0,z:107,y:8},start,5.4);road(start,tower,5.4);road(tower,south,5.4);road(south,north,5.3);road(north,gateSite,5.4);
 for(let q of [mill,well,farm,grove,house,statues,stone,camp,gear]){
  let z=q.z+(q===mill?10:q===farm||q===house?6:q===statues?3:2);
  let a={x:0,z,y:z>0?mix(tower.y,start.y,z/68):mix(tower.y,south.y,-z/49)};
  road(a,{x:q.x,z,y:q.y},q===mill||q===farm?3.8:3);
 }
 road({x:0,z:-80,y:2.3},shrine,3.3);
 road({x:house.x,z:house.z+6,y:house.y},{x:farm.x,z:farm.z+6,y:farm.y},2.8);
 road({x:statues.x,z:statues.z+3,y:statues.y},{x:grove.x,z:grove.z+3,y:grove.y},2.8);
 road({x:camp.x,z:camp.z+2,y:camp.y},{x:grove.x,z:grove.z+3,y:grove.y},2.6);
 road({x:stone.x,z:stone.z+2,y:stone.y},{x:farm.x,z:farm.z+6,y:farm.y},2.7);
 road({x:grove.x,z:grove.z+4,y:grove.y},{x:lake.x-s*(lake.r+5),z:lake.z,y:2.7},2.7);
}
function terrainColor(x,z,y){
 let n=noise(x*.043,z*.043),color=blend(B[0],B[1],clamp(n*.83+.12,0,1));
 let rd=roadData(x,z);
 if(rd.d<rd.w/2+1.6)color=blend(color,B[5],1-smooth(rd.w/2-.6,rd.w/2+1.4,rd.d));
 for(let p of pads){
  let a=x-p.x,b=z-p.z;
  if(abs(a)>p.r||abs(b)>p.r)continue;
  let t=hypot(a,b);
  if(t<p.r*.83)color=blend(color,B[5],(1-smooth(0,p.r,t))*.36);
 }
 if(y<1.4)color=blend(color,level===4?0xe6f4fc:0xdfc68d,.66);
 if(y>8.4)color=blend(color,B[4],smooth(8.4,17,y)*.75);
 return color;
}
function buildTerrain(){
 const step=gl?2:3,N=120;
 const cache=new Map();
 function v(x,z){let k=(x+200)*1024+z+200;if(!cache.has(k))cache.set(k,[x,ground(x,z),z]);return cache.get(k)}
 for(let x=-N;x<N;x+=step)for(let z=-N;z<N;z+=step){
  batch(x,z);
  let a=v(x,z),b=v(x+step,z),c=v(x,z+step),d=v(x+step,z+step);
  let color=terrainColor(x+step*.5,z+step*.5,a[1]);
  let l=clamp(.96+(b[1]-a[1])*.07-(c[1]-a[1])*.055,.67,1.19);
  tri(a,c,b,color,l*(.96+hash2(x,z)*.08));tri(b,c,d,color,l*(.96+hash2(x,z,9)*.08));
 }
 for(let i=0;i<42;i++){
  let a=i*TAU/42,x=cos(a)*(133+R()*30),z=sin(a)*(133+R()*30),h=(level===2?25:12)+R()*40;
  batch(x,z);let w=17+R()*21;
  column(x,-4,z,w,w*.27,h*.78,blend(B[4],0x6b8494,.38),7,R());
  column(x,h*.78-4,z,w*.27,0,h*.26,level===2||level===4||i%4===0?0xe7e8d9:blend(B[4],0xb0aea0,.4),7);
 }
 const wc=level===4?0x9bd5e3:level===11?0x5dbfc0:level===10?0x357aa4:0x42aab1;
 for(let x=-120;x<120;x+=3){
  let z=riverZ(x),Z=riverZ(x+3);
  batch(x,z);
  quad([x,.12,z-7],[x,.12,z+7],[x+3,.12,Z+7],[x+3,.12,Z-7],wc,.95+R()*.08);
  for(let i=0;i<3;i++)block(x+R()*3,.143,z+(R()-.5)*8,.4+R()*1.9,.014,.045,0x9cddd5);
 }
 batch(lake.x,lake.z);
 disk(lake.x,.12,lake.z,lake.r+2,wc,(lake.r+2)/1.2,48);
 for(let j=0;j<115;j++){
  let a=R()*TAU,r=R()*lake.r;
  block(lake.x+cos(a)*r,.14,lake.z+sin(a)*r/1.2,.5+R()*2,.013,.045+R()*.08,0x9be0da);
 }
 for(let i=0;i<25;i++){
  let z=-73+i,y=bridgeY+.53*sin(i/24*PI);
  batch(0,z);block(0,y-.13,z,6.2,.26,1.05,i%2?0xcb9354:0xe0aa64);
  if(i%3===0){
   for(let s of[-1,1]){
    block(s*3,y+.55,z,.17,1.45,.17,0x865136);block(s*3,y+1.18,z,.25,.19,.25,0xf1bd6a);
    if(i<24)beam([s*3,y+1.05,z],[s*3,bridgeY+.53*sin((i+3)/24*PI)+1.05,z+3],.07,0xad7546);
   }
  }
 }
 addBox(-3.08,-61,.17,24);addBox(3.08,-61,.17,24);
 for(let i=0;i<(level===7?7:2);i++){
  let x=lake.x+(R()-.5)*lake.r*1.3,z=lake.z+(R()-.5)*lake.r*.96;
  batch(x,z);
  blob(x,.32,z,1.1,.48,2.25,0x8a4f32,7);
  block(x,.73,z,1.65,.15,2.65,0xe2b775);
  block(x,2.55,z,.09,3.8,.09,0x73482e);
  tri([x,4.4,z],[x,1.35,z],[x,1.35,z+1.79],i%2?0xffe1ad:0xe96940,1.05);
  tri([x,4.1,z],[x,1.3,z-1.5],[x,1.3,z],0xfff0ce);
 }
}
function tree(x,y,z,s,kind=B[9],collide=true){
 const trunk=kind==='snow'?0x66564c:0x805030;
 column(x,y-.16,z,.32*s,.19*s,3.7*s,trunk,6);
 if(kind==='pine'||kind==='snow'||kind==='cypress'){
  for(let i=0;i<4;i++){
   let w=(kind==='cypress'?1.2:2.12)-i*(kind==='cypress'?.18:.39);
   column(x,y+s*(1.3+i*1.14),z,w*s,0,(kind==='cypress'?3.9:2.8)*s,i%2?B[3]:B[2],7,i*.35);
   if(kind==='snow')column(x,y+s*(2.22+i*1.14),z,w*.72*s,0,1.97*s,0xeef8f9,7,i*.35);
  }
 }else if(kind==='palm'){
  column(x,y+2.7*s,z,.23*s,.17*s,2.55*s,0xa07138,7);
  for(let i=0;i<9;i++){
   let a=i*TAU/9,h=y+5.2*s,u=cos(a),v=sin(a);
   let A=[x,h,z],b=[x+(u*1.5-v*.54)*s,h+.4*s,z+(v*1.5+u*.54)*s],c=[x+(u*1.5+v*.54)*s,h+.27*s,z+(v*1.5-u*.54)*s],d=[x+u*3.2*s,h-(.35+i%3*.25)*s,z+v*3.2*s];
   tri(A,b,c,B[3]);tri(b,c,d,i%2?B[2]:B[3]);
  }
  blob(x,y+4.99*s,z,.45*s,.37*s,.44*s,0x8b5930,6);
 }else if(kind==='crystal'){
  for(let i=0;i<5;i++){
   let a=i*1.26,r=i?1.1*s:0,h=(i?2+R()*2:6)*s;
   let xx=x+cos(a)*r,zz=z+sin(a)*r;
   column(xx,y,zz,.64*s,.45*s,h,i%2?0x557cbb:0x7868b5,5);
   column(xx,y+h,zz,.45*s,0,1.3*s,i%2?0x19ce6f5:0x1b7b5ff,5);
  }
 }else{
  for(let i=0;i<5;i++){
   const a=i*1.257+.1,b=i?1.43*s:0,sz=(i?1.85:2.34)*s;
   let xx=x+cos(a)*b,zz=z+sin(a)*b;
   if(i>0)beam([x,y+2.1*s,z],[xx,y+3.7*s,zz],.13*s,trunk);
   blob(xx,y+(i?4.12+sin(i*3)*.45:5.6)*s,zz,sz,sz*.88,sz,i%2?B[2]:B[3],6);
  }
  if(kind==='apple'||kind==='gold'){
   for(let i=0;i<10;i++){
    let a=i*2.38;
    blob(x+cos(a)*2.6*s,y+(3.7+sin(i)*.64)*s,z+sin(a)*2.6*s,.15*s,.17*s,.15*s,kind==='apple'?0xd53c2a:0xffd34d,5);
   }
  }
 }
 if(collide)addCircle(x,z,.36*s);
}
function flower(x,y,z,s,c){
 tri([x-.04,y,z],[x+.04,y,z],[x,y+.52*s,z+.08],0x387f43,.9,true);
 const h=y+.54*s;
 tri([x-.14*s,h,z],[x+.14*s,h,z],[x,h+.16*s,z],c,1.15,true);
 tri([x,h-.08*s,z-.13*s],[x,h+.13*s,z+.14*s],[x+.12*s,h,z],c,1,true);
}
function freeSpace(x,z,r){
 if(abs(z-riverZ(x))<6+r||hypot(x-lake.x,(z-lake.z)*1.2)<lake.r+2+r)return false;
 for(let p of pads)if((x-p.x)**2+(z-p.z)**2<(p.r+r)**2)return false;
 let rd=roadData(x,z);return rd.d>rd.w/2+r;
}
function buildNature(){
 const count=(level===1?670:level===3||level===7?246:430)*(mobile?.73:1)*(gl?1:.44);
 for(let i=0;i<count;i++){
  let x=R()*221-110,z=R()*221-110;
  if(!freeSpace(x,z,2.1))continue;
  let y=ground(x,z),s=.69+R()*.88;
  batch(x,z);
  if(level===3&&R()<.48){
   column(x,y,z,.31,.28,2.7*s,0x6c9b4b,7);
   for(let k of[-1,1]){
    block(x+k*.45,y+1.28*s,z,.9,.26,.25,0x639543);
    column(x+k*.79,y+1.15*s,z,.15,.15,(.6+R())*s,0x7aa64a,6);
   }
   addCircle(x,z,.35);
  }else{
   let kind=B[9];if(level===1&&R()<.22)kind='oak';
   tree(x,y,z,s,kind);treeDots.push([x,z]);
  }
 }
 for(let i=0;i<(gl?680:210);i++){
  let x=R()*209-104,z=R()*209-104;
  if(!freeSpace(x,z,.5))continue;
  let y=ground(x,z),s=.35+R()*1.35;
  batch(x,z);
  if(R()<.42){
   blob(x,y+.24*s,z,s,s*(.48+R()*.37),s*.86,B[4],6);
   if(s>1.25)addCircle(x,z,s*.57,y+s*.84);
  }else blob(x,y+.38*s,z,s,s*.7,s*.88,level===4?0xd9ebef:B[2],6);
 }
 const amount=(gl?(mobile?5100:10000):1200)*(level===3||level===4?.4:1);
 const flowers=[0xffcd3d,0xfff1ce,0xef7956,0xf398a4,0x8e76c8,0x79bde9];
 for(let i=0;i<amount;i++){
  let x=R()*211-105,z=R()*211-105;
  let rd=roadData(x,z);
  if(rd.d<rd.w*.54||abs(z-riverZ(x))<5||hypot(x-lake.x,(z-lake.z)*1.2)<lake.r)continue;
  let skip=false;
  for(let p of pads)if((x-p.x)**2+(z-p.z)**2<(p.r*.63)**2){skip=true;break}
  if(skip)continue;
  let y=ground(x,z),s=.38+R()*1.1;
  batch(x,z,true);
  if(R()<(level===6?.63:.17)){
   flower(x,y,z,s,level===6?(i%2?0xb59ae6:0x8861b8):flowers[i%6]);
  }else{
   for(let j=0;j<3;j++){
    let a=R()*TAU,l=(.28+R()*.4)*s,dx=cos(a),dz=sin(a);
    tri([x-dz*.059,y-.035,z+dx*.059],[x+dz*.059,y-.035,z-dx*.059],[x+dx*.26*s,y+l,z+dz*.26*s],i%2?B[1]:B[0],.78+R()*.31,true);
   }
  }
 }
 if(level===9){
  for(let i=0;i<14;i++){
   let x=R()*180-90,z=R()*180-90,y=19+R()*23,w=5+R()*6;
   batch(x,z);column(x,y-w*.8,z,.1,w,w*.8,B[4],8);column(x,y,z,w,w*.92,.78,B[0],8);
   tree(x,y+.7,z,.74,'cherry',false);
   if(i%3===0)column(x+w*.72,1,z,.19,.42,y-1,0x83d8e1,6);
  }
 }
 if(level===8||level===10||level===11){
  for(let i=0;i<36;i++){
   let x=R()*195-97,z=R()*195-97;
   if(!freeSpace(x,z,3))continue;
   let y=ground(x,z);batch(x,z);
   if(level===11){
    for(let k of[-1,1])column(x+2.1*k,y,z,.49,.37,5.2,0xe7dab3,7);
    block(x,y+5.33,z,5.5,.42,1,0xeac477);
   }else{
    let h=2+R()*5;
    column(x,y,z,.8,.6,h,level===8?0xd27a30:0x6b78ba,5);
    column(x,y+h,z,.6,0,1.8,level===8?0xffbd56:0x1aad5ff,5);
   }
  }
 }
 for(let i=0;i<4;i++){
  let x=mirror*(62+i*8),z=-28-i*4,y=ground(x,z);batch(x,z);
  column(x,y,z,1.1,.7,4+i%2*1.5,B[4],7);
  block(x,y+4+i%2*1.5,z,2.3,.3,2.3,0xd5c9a7);
 }
}
function buildModels(){
 meshes.lamp=model(()=>{
  column(0,-.24,0,.22,.19,.08,0x794226,8);
  column(0,-.16,0,.16,.18,.37,0x1ffdb71,8);
  for(let i=0;i<4;i++){
   let a=i*PI/2+.8;block(cos(a)*.18,.02,sin(a)*.18,.035,.4,.035,0x8f522c);
  }
  column(0,.2,0,.25,.1,.15,0xae6631,8);
  block(-.08,.39,0,.026,.15,.03,0x613c2b);block(.08,.39,0,.026,.15,.03,0x613c2b);block(0,.46,0,.16,.03,.03,0x613c2b);
 });
 meshes.spark=model(()=>{column(0,-.24,0,0,.14,.24,0x1ffca4e,5);column(0,0,0,.14,0,.24,0x1fff2aa,5)});
 meshes.page=model(()=>{
  block(0,0,0,.66,.78,.047,0x1fff1c0,0,-.09);
  for(let i=0;i<5;i++)block(-.03,.22-i*.093,.03,.42-i%3*.04,.023,.02,0x96704a,0,-.09);
  blob(.13,-.22,.04,.075,.075,.025,0xb94b2f,6);
 });
 meshes.goose=model(()=>{
  blob(0,.4,0,.31,.29,.48,0xfff9e8,7);
  column(0,.5,.32,.092,.075,.58,0xfffcf0,7);
  blob(0,1.05,.36,.145,.13,.16,0xfffee9,6);
  block(0,1.02,.54,.13,.058,.21,0xf29338);
  for(let s of[-1,1]){
   block(s*.103,1.093,.43,.036,.04,.04,0x202321);
   block(s*.13,.12,0,.045,.25,.045,0xdf8c2e);
   block(s*.13,.025,.06,.12,.055,.17,0xe98b31);
  }
 });
 meshes.sheep=model(()=>{
  for(let x of[-1,1])for(let z of[-1,1])block(x*.23,.27,z*.32,.11,.54,.11,0x645348);
  blob(0,.67,0,.46,.46,.66,level===4?0xd8e7ef:0xffedcd,8);
  blob(0,.82,.56,.24,.25,.28,0x5c4c3c,7);
  for(let a of[-1,1]){
   block(.24*a,.91,.55,.18,.08,.09,0x866a52);
   block(.11*a,.86,.8,.045,.05,.04,0xf3edda);
  }
 });
 meshes.horse=model(()=>{
  let c=0x9a5733;
  blob(0,1.22,0,.53,.56,1.06,c,8);
  beam([0,1.3,.62],[0,2.04,1.05],.23,c);
  blob(0,2.04,1.24,.26,.28,.45,c,7);
  blob(0,1.94,1.58,.225,.18,.2,0x7a4030,6);
  for(let s of[-1,1]){
   column(s*.14,2.25,1.04,.085,0,.28,0x593a2a,5);
   block(.21*s,2.13,1.38,.045,.06,.05,0x1d2024);
   for(let t of[-1,1]){
    block(s*.32,.55,t*.67,.17,1.1,.17,c);block(s*.32,.13,t*.67,.2,.25,.2,0x3a302a);
   }
  }
  beam([0,1.5,-.92],[0,.53,-1.32],.13,0x463028);
  beam([0,1.56,.35],[0,2.23,.92],.12,0x42302a);
  block(0,1.69,-.05,1,.12,1,0xebe0ac);block(0,1.79,-.02,.83,.15,.81,0xb63d2c);
 });
 meshes.cart=model(()=>{
  block(0,.58,0,1.8,.2,2.76,0xb87642);
  for(let i of[-1,1]){
   block(i*.88,.88,0,.1,.56,2.75,0x9c5e34);block(0,.88,i*1.31,1.8,.56,.12,0x9c5e34);
   for(let t of[-1,1]){
    blob(i, .43,t*.91,.175,.45,.45,0x523c2d,9);
    blob(i*1.13,.43,t*.91,.08,.17,.17,0xd6a25e,7);
   }
  }
  block(0,.87,.03,1.55,.18,.55,0xbd4338);
  column(0,.63,-.93,.07,.06,3.25,0x724626,7);
  for(let j=0;j<5;j++){
   let y=1.22+j*.48,w=1.33-j*.225;
   quad([.03,y,-.94],[w,y,-.94],[w-.225,y+.48,-.94],[.03,y+.48,-.94],j===2?0xe5663c:0xffefbe);
  }
  tri([0,3.86,-.93],[0,3.48,-.93],[-.7,3.66,-.93],0xd4452c);
 });
 meshes.bread=model(()=>{
  blob(0,.17,0,.44,.19,.24,0xd8913c,7);
  for(let i=-1;i<=1;i++)block(i*.15,.327,0,.045,.033,.23,0x995729);
 });
 meshes.door=model(()=>{
  block(1.18,1.32,0,2.33,2.6,.12,0x36766f);
  for(let j=0;j<6;j++)block(.19+j*.39,1.32,.065,.025,2.53,.015,0x26534f);
  for(let y of[.35,2.25])block(1.17,y,.082,2.27,.13,.05,0x855032);
  blob(2.03,1.13,.14,.078,.078,.078,0xf7b952,6);
 });
 meshes.rotor=model(()=>{
  for(let i=0;i<4;i++){
   const a=i*PI/2,dx=cos(a),dy=sin(a);
   block(dx*2.74,dy*2.74,0,5.48,.16,.17,0x835233,0,a);
   block(dx*3.18-dy*.49,dy*3.18+dx*.49,.006,4.1,.9,.075,0xffefc3,0,a);
   for(let j=0;j<4;j++){
    const u=1.35+j*1.16;
    block(dx*u-dy*.45,dy*u+dx*.45,.08,.065,1.02,.055,0xb4834c,0,a);
   }
  }
  blob(0,0,.18,.46,.46,.39,0x9d6539,8);
 });
 meshes.flame=model(()=>{
  column(0,.1,0,.5,.04,1.2,0x1ff752e,7);
  column(.14,.12,.13,.27,.01,.78,0x1ffdc64,6);
 });
 meshes.sunball=model(()=>blob(0,0,0,.74,.83,.74,0x1fff0a3,12));
}
function npcModel(kind){
 return model(()=>{
  const dark=kind==='watch',herb=kind==='herb';
  let coat=dark?0x2e3552:herb?0x659350:[0xc75636,0x40815b,0x547495,0xd07a41,0x628cc4,0xbd6546,0x875c9e,0x317f8a,0x99502e,0xb16c8a,0x5969ad,0xb88436][level];
  for(let a of[-1,1]){
   block(.13*a,.4,0,.21,.74,.245,0x435354);block(.13*a,.09,.062,.245,.17,.34,0x55382a);
   block(.34*a,1.15,0,.17,.57,.22,coat,0,a*.09);
   blob(.365*a,.82,.02,.1,.12,.1,0xe5b389,6);
  }
  column(0,.66,0,.37,.31,.87,coat,8);
  if(dark)column(0,.2,-.08,.54,.32,1.23,0x272e4b,9);
  else{block(0,.98,.27,.46,.49,.055,herb?0xdbd7ad:0xf4d397);block(0,1.31,.28,.51,.065,.055,0x79442d)}
  blob(0,1.72,0,.276,.29,.257,0xeeba90,8);
  blob(0,1.8,-.085,.287,.245,.245,herb?0xa6a294:dark?0x292b38:0x684133,8);
  for(let a of[-1,1])block(a*.098,1.74,.236,.043,.048,.036,0x242129);
  block(0,1.62,.25,.1,.021,.014,0x995c4b);
  if(dark){
   blob(0,1.82,-.1,.34,.4,.29,0x27334c,7);
   column(0,1.94,-.05,.33,.08,.3,0x35415c,7);
   blob(0,1.4,.31,.08,.08,.04,0x1f9c85f,6);
  }else{
   column(0,1.96,0,.43,.43,.055,0xe4bb6e,12);
   column(0,2,0,.265,.21,.22,0xe5bb6a,10);column(0,2,0,.27,.26,.061,coat,10);
   blob(-.26,2.04,.12,.087,.09,.08,herb?0xffd15f:0xf07951,6);
  }
 });
}
function addNPC(id,x,z,name,role,kind,use,visible=()=>true){
 const y=floorY(x,z),m=npcModel(kind),p=point(id,x,y,z,name,'person',()=>id==='keeper'?D.met:id==='watch'?D.watch:D.reveal,visible);
 actors.push(()=>{
  if(!visible())return;
  let d=hypot(player.x-x,player.z-z);
  if(d<105)drawMesh(m,x,y+.018*sin(time*2),z,d<12?Math.atan2(player.x-x,player.z-z):0);
 });
 tag(p,()=>name,2.58,22,visible);
 action(p,3.3,'Поговорить: '+name,use,visible);
 return p;
}
function addLantern(i,x,y,z,name){
 const flag=1<<i,on=()=>!(D.lam&flag);
 const p=point('lamp'+i,x,y,z,name,'lantern',()=>!on());
 actors.push(()=>{if(on())drawMesh(meshes.lamp,x,y+.09*sin(time*2+i),z,time*1.1,1.28)});
 glowAt(p,.07,2.2,'#ffcc5f',on);
 tag(p,()=>name,1.02,13,on);
 action(p,2.75,'Забрать фонарик',()=>{
  if(i===2&&(!breadDrop||breadDrop.t<=0)&&geese.some(g=>hypot(g.x-x,g.z-z)<3.7)){
   toast('Гуси не подпускают! Оставьте им хлеб клавишей B или нажмите на хлеб внизу.');tone(320,.21,'square',.045,0,220);return;
  }
  D.lam|=flag;pickSound();rewardBurst(x,y,z);
  progress('Фонарик найден! '+Math.min(3,lights())+' / 3 · +10 искр');
 },on);
}
function addPage(i,x,y,z){
 let flag=1<<i,on=()=>!(D.page&flag);
 const p=point('page'+i,x,y,z,(level<6?'Страница ':'Письмо ')+(i+1),'feather',()=>!on(),()=>D.reveal||!on());
 actors.push(()=>{if(on())drawMesh(meshes.page,x,y+.08*sin(time*1.3+i),z,time*.5,1)});
 glowAt(p,0,1.3,'#a2e8ff',on);
 tag(p,level<6?'Страница дневника':'Письмо Лады',.8,8,on,'#bcf2ff');
 action(p,2.8,level<6?'Прочесть страницу':'Прочесть письмо',()=>{
  D.page|=flag;targetId='';hiss(.25,.13,3200);tone(880,.5);
  persist();showPage(level,i,()=>{resume();toast('Запись добавлена в дневник · +12 искр')});
 },on);
}
function addVehicle(kind,x,z){
 const j=vehicles.length;
 if(D.vehicles&&D.vehicles[j]){x=D.vehicles[j][0];z=D.vehicles[j][1]}
 const p=point(kind,x,floorY(x,z),z,kind==='horse'?'Конь':'Ветряная повозка','wheel',()=>ride===j);
 p.kind=kind;p.angle=kind==='horse'?.6:PI;
 vehicles.push(p);
 actors.push(()=>{if(ride!==j)drawMesh(meshes[kind],p.x,p.y,p.z,p.angle)});
 tag(p,p.name,kind==='horse'?2.87:4.3,14,()=>ride!==j);
 action(p,3.4,kind==='horse'?'Оседлать коня':'Сесть в повозку',()=>{
  ride=j;targetId='';tone(246,.2,'triangle',.1);tone(370,.2,'triangle',.1,.1);
  toast((kind==='horse'?'Вы в седле.':'Ветер пойман!')+' Нажмите E, чтобы спешиться.');
 },()=>ride<0);
}
function dismount(){
 if(ride<0)return;
 const p=vehicles[ride];p.angle=PI-player.yaw;
 let x=player.x+cos(player.yaw)*1.8,z=player.z+sin(player.yaw)*1.8;
 if(blocked(x,z,player.y)){x=player.x-cos(player.yaw)*1.6;z=player.z-sin(player.yaw)*1.6}
 p.x=clamp(x,-104,104);p.z=clamp(z,-104,104);p.y=floorY(p.x,p.z);
 ride=-1;player.vx=player.vz=0;tone(220,.14,'triangle',.09);
}
function buildHouse(p,farm=false){
 const {x,y,z}=p,w=farm?10:9,d=7.6,h=3.7,idx=houses.length,flag=1<<idx,front=z+d*.5;
 const roof=farm?0xb64b32:B[6],wall=level===4?0xe7e5db:0xffe7b7,wood=0x8b5433;
 batch(x,z);
 const q={x,y,z,idx,open:!!(D.doors&flag),rot:D.doors&flag?1.6:0};
 houses.push(q);
 block(x,y-.21,z,w+.5,.5,d+.5,0xb6a37e);block(x,y+.07,z,w-.2,.1,d-.2,0xc98b50);
 for(let i=0;i<9;i++)block(x,y+.128,z-3.15+i*.78,w-.55,.012,.03,0x9a653a);
 function wallBlock(X,Z,a,b,H=h,Y=y){
  block(X,Y+H/2,Z,a,H,b,wall);addBox(X,Z,a,b);
 }
 wallBlock(x-w/2,z,.35,d);wallBlock(x+w/2,z,.35,d);wallBlock(x,z-d/2,w,.35);
 for(let s of[-1,1]){
  const width=w/2-1.2;
  wallBlock(x+s*(1.2+width*.5),front,width,.35);
  block(x+s*1.26,y+1.4,front,.16,2.8,.46,wood);
  for(let t of[-1,1])block(x+s*w/2,y+1.89,z+t*d/2,.36,3.78,.36,wood);
 }
 block(x,y+3.17,front,2.4,1.06,.35,wall);
 block(x,y+2.75,front+.04,2.65,.18,.45,wood);
 block(x,y+.08,front+.48,3,.16,1.05,0xd7c295);
 for(let s of[-1,1]){
  let xx=x+s*w*.325;
  block(xx,y+1.99,front+.18,1.64,1.65,.14,wood);
  block(xx,y+1.99,front+.265,1.35,1.35,.06,0x1ffd98a);
  block(xx,y+1.99,front+.31,.08,1.42,.06,wood);block(xx,y+1.99,front+.31,1.43,.08,.06,wood);
  for(let t of[-1,1])block(xx+t*.99,y+1.99,front+.27,.29,1.54,.1,0x3e8375);
  for(let t of[-1,1]){
   let X=x+s*(w/2+.17),Z=z+t*1.75;
   block(X,y+2,Z,.14,1.65,1.55,wood);
   block(X+s*.08,y+2,Z,.055,1.38,1.34,0x1f5cc83);
   block(X+s*.14,y+2,Z,.05,1.38,.085,wood);
   block(x+s*(w/2-.18),y+2,Z,.065,1.36,1.32,0x1ffdc91);
  }
 }
 for(let s of[-1,1]){
  block(x,y+h,z+s*d/2,w+.42,.22,.28,wood);
  block(x+s*(w/2),y+h,z,.28,.22,d+.4,wood);
  tri([x-w/2,y+h,z+s*d/2],[x+w/2,y+h,z+s*d/2],[x,y+h+3.1,z+s*d/2],wall);
 }
 const pitch=Math.atan2(3.25,w*.5+.8),len=hypot(w*.5+.8,3.25);
 for(let s of[-1,1]){
  block(x+s*(w*.25+.4),y+h+1.48,z,len+.22,.23,d+1.73,roof,0,-s*pitch);
  for(let j=0;j<7;j++){
   let u=j/7;
   block(x+s*u*(w*.5+.78),y+h+3.23-u*3.25,z,.085,.11,d+1.74,blend(roof,0x623727,.19));
  }
 }
 block(x,y+h+3.24,z,.32,.25,d+1.92,wood);
 block(x+2.1,y+h+2.3,z-1.8,1,3.5,1,0x9b7b64);
 block(x+2.1,y+h+4.1,z-1.8,1.28,.27,1.3,0x785a4c);
 block(x-.6,y+.15,z+.2,3.8,.025,2.8,farm?0xb9883e:0xc65540);
 block(x-2.15,y+.94,z-.26,2.05,.15,1.31,0xb47743);
 for(let sx of[-1,1])for(let sz of[-1,1])block(x-2.15+sx*.8,y+.5,z-.26+sz*.45,.12,.92,.12,wood);
 addBox(x-2.15,z-.26,2.05,1.31,null,y+1);
 block(x+2.65,y+.46,z-1.17,1.8,.69,3,wood);block(x+2.65,y+.87,z-1.17,1.73,.19,2.9,farm?0xdaa949:0x4d9aa6);
 block(x+2.65,y+1.05,z-2.18,1.5,.24,.6,0xfff4d4);addBox(x+2.65,z-1.17,1.8,3,null,y+1.05);
 block(x-.54,y+1.05,z-3.24,2.45,1.93,.44,wood);
 for(let i=0;i<8;i++)block(x-1.41+i*.245,y+1.47,z-2.98,.19,.64,.16,[0x963d34,0x497d75,0xe1ad42,0x69679b][i%4]);
 column(x,y+2.8,z,.15,.05,.84,0x62442a,6);blob(x,y+2.76,z,.22,.21,.22,0x1ffd16e);
 addBox(x,front,2.45,.3,()=>!q.open);
 actors.push(()=>drawMesh(meshes.door,x-1.18,y+.12,front,q.rot));
 const door=at(x,y+1.12,front);
 action(door,2.55,()=>!q.open&&farm&&!lights()?'Ферма закрыта: нужен огонёк':q.open?'Закрыть дверь':'Открыть дверь',()=>{
  if(farm&&!lights()){toast('Замок фермы откликается только на свет. Найдите один фонарик.');return}
  if(q.open&&abs(player.z-front)<.63&&abs(player.x-x)<1.52){toast('Отойдите от дверного проёма.');return}
  q.open=!q.open;D.doors^=flag;hiss(.27,.1,360);tone(156,.18,'triangle',.05,0,91);persist();
 });
 point(farm?'farmhouse':'house',x,y,front+1,farm?'Ферма':'Дом у дороги','home',()=>!!(D.page&(farm?2:1)));
 addPage(farm?1:0,x-2.15,y+1.51,z-.26);
}
function buildMill(){
 let {x,y,z}=sites.mill;
 let s=-mirror,ax=x+s*4.67;
 batch(x,z);
 column(x,y,z,3.22,2.37,9.4,0xf4dfae,12);
 column(x,y,z,3.34,3.27,.69,0xafa080,12);
 column(x,y+8.75,z,2.66,2.66,.26,0x75452b,12);
 column(x,y+9.1,z,3.19,0,3.86,B[6],12);
 column(x,y+12.91,z,.14,.08,1.42,0x63442d,6);
 tri([x,y+14.3,z],[x,y+13.58,z],[x+1.68,y+13.9,z],0xe54d31);
 block(x,y+1.31,z+3.08,1.44,2.48,.16,0x7e4d32);
 for(let i=0;i<6;i++){
  let a=i*TAU/6;
  block(x+cos(a)*2.78,y+5.1,z+sin(a)*2.78,.85,1.33,.15,0x815338,PI/2-a);
  block(x+cos(a)*2.87,y+5.1,z+sin(a)*2.87,.62,1.06,.12,0x1ffdc8f,PI/2-a);
 }
 addCircle(x,z,3.06);
 const top=y+3.15;
 block(ax,top-.12,z,3.65,.24,6.6,0xc58948);
 for(let a of[-1,1])for(let t of[-1,1]){
  block(ax+a*1.57,y+1.54,z+t*2.87,.18,3.08,.18,0x85522f);
  block(ax+a*1.68,top+.53,z+t*3.1,.14,1.16,.14,0x784528);
 }
 block(ax,top+1,z-3.1,3.64,.12,.12,0x885832);
 block(ax+s*1.73,top+1,z,.12,.12,6.2,0x885832);
 for(let i=0;i<19;i++){
  let t=i/18;
  block(ax,mix(top,y+.11,t)-.11,z+3.15+t*9.3,3.16,.18,.57,i%2?0xd09b58:0xe1ae67);
 }
 for(let a of[-1,1]){
  beam([ax+a*1.6,top+.96,z+3.1],[ax+a*1.6,y+1,z+12.55],.064,0x9b6538);
  for(let j=0;j<5;j++)block(ax+a*1.6,top+.49-3.04*j/4,z+3.13+j*2.35,.11,1.02,.11,0x986237);
 }
 surfaces.push({x0:ax-1.81,x1:ax+1.81,z0:z-3.3,z1:z+3.4,y:()=>top});
 surfaces.push({x0:ax-1.62,x1:ax+1.62,z0:z+3.1,z1:z+12.7,y:(X,Z)=>mix(top,y+.1,clamp((Z-z-3.15)/9.3,0,1))});
 actors.push(()=>drawMesh(meshes.rotor,x,y+7.52,z+3.5,0,1,-time*.33));
 addLantern(0,ax,top+.66,z,'Балкон мельницы');
 point('ramp',ax,y,z+12.8,'Подъём на мельницу','mountain',()=>!!(D.lam&1));
 tag(at(ax,y,z+12.5),'Подъём на балкон',1.65,15,()=>!(D.lam&1));
}
function buildTower(){
 let p=sites.tower,{x,y,z}=p;
 batch(x,z);
 column(x,y,z,3.95,3.75,.36,0xd1be94,16);
 column(x,y+.35,z,3.01,2.84,.4,0xb49b76,16);
 for(let i=0;i<7;i++){
  let a=2.04-i*.13;
  column(x,y+.72+i*1.6,z,a,a-.13,1.63,i%2?(level>=6?0x318b8b:0xd95236):0xffeac2,14);
 }
 column(x,y+11.92,z,2,2,.25,0x654934,14);
 column(x,y+12.16,z,1.87,1.87,.17,0xd78f44,14);
 for(let i=0;i<10;i++){
  let a=i*TAU/10;
  column(x+cos(a)*1.36,y+12.24,z+sin(a)*1.36,.078,.078,2.5,0x405353,5);
  column(x+cos(a)*1.9,y+12.24,z+sin(a)*1.9,.04,.04,.76,0x4d4942,5);
  beam([x+cos(a)*1.9,y+13,z+sin(a)*1.9],[x+cos(a+TAU/10)*1.9,y+13,z+sin(a+TAU/10)*1.9],.035,0x4d4942);
 }
 column(x,y+14.63,z,2.03,0,2.92,B[6],12);
 column(x,y+17.48,z,.09,.05,1.38,0x6c442e,6);
 tri([x,y+18.9,z],[x,y+18.1,z],[x+1.5,y+18.6,z],0xe9592b);
 for(let i=0;i<3;i++){
  let yy=y+3.72+i*3.2,r=1.88-i*.26;
  block(x,yy,z+r,.54,.96,.15,0x594333);
  block(x,yy,z+r+.1,.34,.71,.06,0x1fbc67f);
 }
 block(x,y+1.75,z+1.96,1.36,2.22,.19,0x76432d);
 block(x,y+2.27,z+2.08,.64,.76,.08,0xffca65);
 addCircle(x,z,2.07);
 actors.push(()=>{if(D.fire)drawMesh(meshes.sunball,x,y+13.47,z,time,1.42)});
 const tower=point('tower',x,y+1.34,z,level<6?'Маяк':'Зеркальный маяк','tower',()=>D.fire);
 glowAt(tower,12.08,12,'#ffda77',()=>D.fire);
 tag(tower,()=>D.fire?'Маяк зажжён':'Маяк',16.9,41);
 action(tower,5.4,()=>canLight()?'Зажечь маяк':lights()<3?'Маяк ждёт три огонька':'Сначала настройте зеркало',()=>{
  if(lights()<3){toast('Нужно ещё огоньков: '+(3-lights())+'. Найдите фонарики или решите загадки.');return}
  if(level>=6&&!(D.puz&4)){targetId='gear';toast('В этой долине нужно настроить механизм «'+MECH[level%4]+'».');return}
  D.fire=true;chord([262,330,392,523,659,784,1047,1318],.13,1.4);
  rewardBurst(x,y+5,z,44);progress('Маяк зажжён! +40 искр. Элиас ждёт вас у северных ворот.');
  banner('Свет вернулся','Следуйте к северным воротам');
 },()=>!D.fire);
}
function buildWell(){
 let {x,y,z}=sites.well;
 batch(x,z);
 for(let i=0;i<15;i++){
  let a=i*TAU/15;block(x+sin(a)*1.56,y+.6,z+cos(a)*1.56,.69,1.2,.45,i%2?0xbfb391:0xded1aa,a);
 }
 disk(x,y+.35,z,1.43,0x367f8e);
 for(let s of[-1,1])block(x+s*1.74,y+1.83,z,.2,3.67,.2,0x794b2c);
 for(let s of[-1,1])block(x+s*1.06,y+4,z,2.57,.18,3.82,B[6],0,-s*.48);
 block(x,y+2.66,z,3.7,.18,.18,0x9b6b3f);
 column(x+.49,y+1.06,z,.037,.037,1.6,0x66503b,5);
 column(x+.49,y+.86,z,.3,.35,.49,0x97613a,8);
 addCircle(x,z,1.89,y+1.23);
 const bx=x-3.35,bz=z+2.76;
 block(bx,y+.52,bz,2.52,.14,.68,0xb7783c);block(bx,y+1.13,bz-.35,2.52,.44,.12,0xb7783c);
 for(let s of[-1,1])block(bx+s*.99,y+.33,bz,.13,.64,.44,0x744b2a);
 addBox(bx,bz,2.52,.68,null,y+.58);
 addLantern(1,bx,y+1.15,bz,'Скамья у колодца');
 addNPC('herb',x+3.1,z+2.18,'Евдокия','Травница','herb',()=>{
  if(D.reveal){talk('Евдокия','Травница',['Все три тайника отмечены пером на карте. Одна запись лежит в доме у дороги, вторая на ферме, последняя на северном уступе.']);return}
  if(D.food<1){talk('Евдокия','Травница',['Принеси мне буханку с фермы. Взамен я покажу тебе, где спрятаны записи этой долины.']);return}
  D.food--;D.reveal=true;persist();
  talk('Евдокия','Травница',['Спасибо за хлеб! Я отмечу на карте три места, где видела исписанные листы.','Собери хотя бы тридцать записей во всех двенадцати долинах. Тогда последнее письмо откроется целиком.']);
 });
}
function buildGrove(){
 let {x,y,z}=sites.grove;
 batch(x,z);
 if(level===2){
  for(let s of[-1,1]){
   blob(x+s*3,y+2.2,z,1.68,3.27,1.74,B[4]);addCircle(x+s*3,z,1.37);
  }
  blob(x,y+4.92,z,4.3,1.21,1.7,0x9daebe);
 }else if(level===4){
  blob(x,y-.1,z-1.1,4.5,4.15,4.5,0xf3faff,12);block(x,y+.86,z+3.1,1.82,1.8,.25,0x4a7690);addCircle(x,z-1.1,4.13);
 }else if(B[9]==='palm'){
  for(let j of[-1,0,1])tree(x+j*3.6,y,z-abs(j-1)*1.5,1.25,'palm');
 }else{
  tree(x,y,z,1.78,B[9]);column(x,y,z,1.12,.7,5,0x71492b,9);
  if(level!==10)blob(x,y+1.35,z+.94,.51,.78,.27,0x463122,7);
  addCircle(x,z,1.16);
 }
 let lx=x+1.45,lz=z+4.37;
 addLantern(2,lx,y+.68,lz,groveNames[level]);
 for(let i=0;i<3;i++){
  const a=i*TAU/3,g={x:lx+cos(a)*2.14,z:lz+sin(a)*2.14,hx:lx+cos(a)*2.14,hz:lz+sin(a)*2.14,angle:a,phase:i*1.7};
  geese.push(g);
  actors.push(()=>drawMesh(meshes.goose,g.x,ground(g.x,g.z)+abs(sin(time*8+g.phase))*.04,g.z,g.angle,1.15));
 }
}
function buildFarm(){
 const {x,y,z}=sites.farm;
 buildHouse(sites.farm,true);batch(x,z);
 let bx=x+mirror*7.55,bz=z+5.24;
 block(bx,y+.45,bz,2.34,.9,1.39,0xc98b4e);
 for(let i=-1;i<=1;i++)actors.push(()=>drawMesh(meshes.bread,bx+i*.65,y+.92,bz,i*.35,.84));
 addBox(bx,bz,2.34,1.39,null,y+.94);
 let p=point('bread',bx,y+.8,bz,'Хлеб на ферме','bread');
 tag(p,'Свежий хлеб',1.17,13);
 action(p,3.1,'Взять хлеб',()=>{
  if(D.food>=5){toast('В сумке уже пять буханок.');return}
  D.food=Math.min(5,D.food+2);pickSound();persist();toast('Хлеб в сумке. Нажмите B, чтобы угостить гусей.');
 });
 const tx=x-mirror*9.6;
 for(let i=-3;i<=3;i++){
  block(tx+i*.98,y+.07,z,.65,.14,11,0x87613c);
  for(let j=0;j<8;j++){
   let zz=z-4.8+j*1.36;
   blob(tx+i*.98,y+.3,zz,.3,.43,.33,j%3?0x77aa3d:0xe89d38,5);
  }
 }
 for(let s of[-1,1]){
  for(let j=0;j<5;j++)block(tx-4.5+j*2.25,y+.64,z+s*6.3,.16,1.28,.16,0xa8753f);
  for(let h of[.48,1])block(tx,y+h,z+s*6.3,9.1,.13,.08,0xd9aa63);
 }
 for(let i=0;i<3;i++){
  let xx=x+mirror*(6.5+i*2.1);
  column(xx,y,z-5,1.04,.89,1.65,0xe8b344,9);column(xx,y+1.11,z-5,1.02,.98,.1,0xaa7832,9);
 }
 addVehicle('horse',x+mirror*7.6,z+1.3);
}
function buildShrine(){
 const {x,y,z}=sites.shrine;batch(x,z);
 for(let i=0;i<4;i++){
  let a=i*PI/2+PI/4,xx=x+cos(a)*3.25,zz=z+sin(a)*3.25;
  column(xx,y,zz,.42,.32,3.72,0xe3d9bb,8);
  block(xx,y+3.78,zz,1.05,.22,1.05,0xd6c49b);addCircle(xx,zz,.4);
 }
 column(x,y,z,1.22,.91,.91,0xc3ae89,9);
 column(x,y+.91,z,1.09,1.09,.17,0xe6d6b2,9);
 addCircle(x,z,1.08,y+1.1);
 addPage(2,x,y+1.67,z);
 point('shrine',x,y,z,'Северный уступ','mountain',()=>!!(D.page&4));
}
function buildGate(){
 const {x,y,z}=gateSite;batch(x,z);
 for(let s of[-1,1]){
  let xx=x+4.2*s;
  block(xx,y+.47,z,2.1,.94,2.26,0xb5ae8f);
  column(xx,y+.72,z,1.02,.71,7.62,0xf4e5c1,8);
  column(xx,y+8.23,z,1.22,1.22,.32,0x34847a,8);
  column(xx,y+8.52,z,1.36,0,2.3,0x388573,8);
  blob(xx,y+10.85,z,.18,.19,.18,0x1ffd467);
  addBox(xx,z,1.86,1.9);
 }
 block(x,y+7.76,z,8.84,.85,1.36,0xffebbb);
 block(x,y+8.29,z,9.1,.24,1.6,0x367f77);
 const barrier=model(()=>{
  for(let i=-3;i<=3;i++)block(i,.0,0,.86,7.16,.14,0x3a827d);
  for(let i of[-1,1])block(0,i*2.1,.11,6.8,.22,.17,0xd1a756);
  blob(0,0,.26,.58,.77,.17,0x1ffd477,7);
 });
 actors.push(()=>{if(!D.watch)drawMesh(barrier,x,y+3.6,z)});
 addBox(x,z,7.3,.62,()=>!D.watch);
 const p=point('gate',x,y+1.3,z+1.2,'Северные ворота','gate',()=>D.done);
 tag(p,()=>D.watch?'Путь открыт':D.fire?'Элиас ждёт вас':'Северные ворота',10.5,40);
 action(p,4.5,()=>D.watch?'Пройти через ворота':D.fire?'Поговорить с Элиасом':'Ворота спят',()=>{
  if(!D.fire){toast('Зажгите центральный маяк, чтобы открыть дорогу.');targetId='tower';return}
  if(!D.watch){watchTalk();return}
  finishChapter();
 });
 addNPC('watch',x-2.2,z+5.6,level<2?'Ночной Сторож':'Элиас',level<6?'Ночной Сторож':'Ваш спутник','watch',watchTalk,()=>D.fire);
}
function buildPuzzles(){
 const stone=sites.stone;
 batch(stone.x,stone.z);
 let {x,y,z}=stone;
 column(x,y,z,2.06,1.95,.32,0xb9b493,10);column(x,y+.25,z,1.1,.91,3.25,B[4],7);
 blob(x,y+3.4,z,1.05,.7,1.03,B[4],7);
 for(let k=0;k<3;k++){
  const h=y+1.35+k*.65;
  block(x,h,z+.95,.45,.075,.08,0x1ffda83,0,.6);block(x+.35,h,z+.95,.45,.075,.08,0x1ffda83,0,-.6);
 }
 addCircle(x,z,1.02);
 const p=point('stone',x,y+1.2,z,'Камень загадок','rune',()=>!!(D.puz&1));
 glowAt(p,1.13,2.7,'#ffd980',()=>!(D.puz&1));tag(p,'Камень загадок',3.5,21,()=>!(D.puz&1));
 action(p,3.4,'Прочесть загадку',openRiddle,()=>!(D.puz&1));
 const st=sites.statues;batch(st.x,st.z);
 const dest=point('statues',st.x,st.y+1,st.z+2,'Круг статуй','rune',()=>!!(D.puz&2));
 for(let i=0;i<3;i++){
  let xx=st.x+(i-1)*4.6,zz=st.z-(i===1?.82:0),yy=st.y,k=level===2?[1,1.35,.72][i]:1;
  column(xx,yy,zz,1.27,1.15,.36,0xd6cca3,8);
  column(xx,yy+.36,zz,.76,.4,1.82*k,B[4],7);
  blob(xx,yy+.43+2.21*k,zz,.45,.49*k,.44,0xbebda6,7);
  column(xx,yy+.55+2.42*k,zz,.57,.18,.67*k,B[4],7);
  block(xx,yy+1.35*k,zz+.56,.53,.55,.065,0xe1c798);
  for(let j of[-1,1])beam([xx,yy+1.93*k,zz],[xx+j*.88,yy+1.24*k,zz+.16],.13,B[4]);
  addCircle(xx,zz,.89);
  const q=at(xx,yy+1.18,zz);q.i=i;statueItems.push(q);
  const lit=()=>!!(D.puz&2)||C.order.slice(0,D.step).includes(i);
  tag(q,()=>C.statues[i]+(lit()?' ✓':''),2.7*k,20,()=>true,'#fce2a0');
  glowAt(q,1.6*k,3.2,'#ffce65',lit);
  action(q,2.63,()=>lit()?'Статуя уже светится':'Коснуться: '+C.statues[i],()=>touchStatue(i),()=>!(D.puz&2));
 }
 const gear=sites.gear;batch(gear.x,gear.z);
 const gx=gear.x,gy=gear.y,gz=gear.z;
 column(gx,gy,gz,2.65,2.4,.43,0xb3af95,12);
 column(gx,gy+.42,gz,1.43,1.21,.72,0x3e786f,10);
 column(gx,gy+1.12,gz,1.38,1.38,.16,0xe2af54,12);
 for(let k of[-1,1])column(gx+k*2.1,gy+.3,gz,.26,.22,3.24,0x466b61,8);
 block(gx,gy+3.66,gz,4.75,.23,.29,0xd2a14b);
 if(level%4===0){
  for(let j=0;j<4;j++){
   let xx=gx-1.42+j*.96,yy=gy+2.57-j*.12;
   column(xx,yy+.56,gz,.025,.025,gy+3.65-yy-.56,0x885833,5);
   column(xx,yy,gz,.34,.18,.63,0xe8b64d,9);blob(xx,yy-.08,gz,.09,.1,.09,0x1ffe398);
  }
 }else{
  for(let j=-1;j<=1;j++)for(let k=-1;k<=1;k++)block(gx+j*.67,gy+2.43+k*.62,gz,.59,.54,.15,(j+k)%2?0x437d7a:0x1f7c768);
 }
 addCircle(gx,gz,1.57);
 const mechanism=point('gear',gx,gy+1.3,gz,MECH[level%4],'wheel',()=>!!(D.puz&4));
 tag(mechanism,MECH[level%4],3.04,23,()=>!(D.puz&4));
 glowAt(mechanism,1.3,3.2,'#86e9ce',()=>!(D.puz&4));
 action(mechanism,3.8,'Настроить: '+MECH[level%4],openMechanism,()=>!(D.puz&4));
}
function buildCamp(){
 const {x,y,z}=sites.camp;batch(x,z);
 for(let i=0;i<10;i++){
  let a=i*TAU/10;
  blob(x+cos(a)*1.06,y+.16,z+sin(a)*1.06,.37,.24,.37,B[4],5);
 }
 for(let j=0;j<3;j++)block(x,y+.14+j*.11,z,1.65,.17,.24,0x744129,j*1.1);
 actors.push(()=>drawMesh(meshes.flame,x,y+.07,z,time*.6,1+sin(time*6)*.08));
 for(let s of[-1,1])block(x+s*2.54,y+.35,z,.73,.63,3.4,0x9d623f);
 const p=point('camp',x,y+.7,z,'Костёр','sun');
 tag(p,'Костёр',1.7,13);glowAt(p,.12,4.2,'#ff8539');
 action(p,3.65,'Отдохнуть до утра',()=>{
  D.hp=3;player.stamina=100;D.time=(Math.floor(D.time/480)+1)*480;
  chord([330,392,523],.14);persist();toast('Новый день. Здоровье и силы восстановлены.');
 });
}
function buildLife(){
 const sx=-1.6*mirror;
 addNPC('keeper',sx,61.2,C.host,C.role,'keeper',keeperTalk);
 addVehicle('cart',mirror*5.3,65.1);
 buildHouse(sites.house);
 buildFarm();
 buildGrove();
 buildWell();
 buildMill();
 buildTower();
 buildShrine();
 buildGate();
 buildPuzzles();
 buildCamp();
 for(let i=0;i<9;i++){
  let p=i<4?sites.farm:i<7?sites.grove:sites.house;
  let x=p.x+(i%2?1:-1)*(6+R()*8),z=p.z+8+R()*6;
  let q={x,z,y:floorY(x,z),hx:x,hz:z,phase:R()*TAU,i,angle:0};creatures.push(q);
  actors.push(()=>{if(hypot(player.x-q.x,player.z-q.z)<65)drawMesh(meshes.sheep,q.x,q.y,q.z,q.angle,.88+.08*(i%3))});
  action(q,2.1,()=>D.pet&(1<<i)?'Погладить ещё раз':'Погладить овечку',()=>{
   let first=!(D.pet&(1<<i));D.pet|=1<<i;D.hp=Math.min(3,D.hp+1);tone(587,.18,'sine',.08,0,780);persist();
   toast(first?'Новый друг! +3 искры и одно сердце.':'Овечка довольно жмурится.');
  });
 }
 for(let i=0;i<29;i++){
  let rd=roads[i%roads.length],t=.17+R()*.66;
  let x=rd.a.x+rd.x*t+(R()-.5)*2,z=rd.a.z+rd.z*t+(R()-.5)*2;
  if(blocked(x,z,ground(x,z)))continue;
  let q={x,y:floorY(x,z)+.65,z,i};coins.push(q);
  actors.push(()=>{if(!(D.coins&(1<<i))&&hypot(player.x-x,player.z-z)<58)drawMesh(meshes.spark,x,q.y+.12*sin(time*2+i),z,time*1.6)});
 }
 actors.push(()=>{if(breadDrop&&breadDrop.t>0)drawMesh(meshes.bread,breadDrop.x,breadDrop.y,breadDrop.z,.4,1.35)});
}
function createWorld(){
 geometry.forEach(m=>{if(gl&&!contextLost&&m.buffer)gl.deleteBuffer(m.buffer)});
 geometry=[];buckets.clear();chunks=[];actors=[];pile=null;meshes={};
 pads=[];roads=[];blocks=[];sites={};points=[];actions=[];labels=[];glows=[];creatures=[];geese=[];vehicles=[];coins=[];treeDots=[];surfaces=[];houses=[];statueItems=[];lake=null;
 targetId='';near=null;breadDrop=null;ride=-1;particles=[];
 seed=(save.seed^Math.imul(level+1,0x6d2b79f5))>>>0;R=rng(seed);phaseShift=R()*TAU;
 setupSites();buildModels();buildTerrain();buildNature();buildLife();
 for(let c of buckets.values()){chunks.push({x:c.x,z:c.z,detail:c.detail,m:pack(c.a)})}
 buckets.clear();pile=null;
 let pos=D.pos||[0,69,0,-.035];
 player={x:pos[0],z:pos[1],yaw:pos[2],pitch:pos[3],y:0,vy:0,vx:0,vz:0,stamina:100,tired:false,grounded:true,bob:0,steps:0,invuln:2};
 if(!Number.isFinite(player.x)||blocked(player.x,player.z,0)){player.x=0;player.z=69}
 player.y=floorY(player.x,player.z);player.eye=player.y+1.68;
 time=D.time;
}

