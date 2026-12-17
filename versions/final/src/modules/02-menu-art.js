/* Иллюстрация главного меню */
const art=$('art'),fx=$('artfx');
let coverView=null,coverDust=[];
function paintCover(){
 const ctx=art.getContext('2d'),r=rng(save.seed^51729);
 const portrait=W<=H;
 const width=portrait?clamp(W/H*1310,730,1040):clamp(W/H*900,1040,2300);
 const left=portrait?1225-width*.73:(1600-width)*.705,right=left+width;
 const sx=W/width,sy=portrait?Math.min(W/width,H/1150):H/900,oy=portrait?H*.025:0;
 coverView={sx,sy,left,oy};
 ctx.setTransform(DPR,0,0,DPR,0,0);
 ctx.fillStyle='#102f38';ctx.fillRect(0,0,W,H);
 ctx.translate(-left*sx,oy);ctx.scale(sx,sy);
 const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)};
 const path=(d,c,stroke=null,l=1)=>{let p=new Path2D(d);if(c){ctx.fillStyle=c;ctx.fill(p)}if(stroke){ctx.lineWidth=l;ctx.strokeStyle=stroke;ctx.stroke(p)}};
 const circle=(x,y,a,c,b=a)=>{ctx.beginPath();ctx.ellipse(x,y,a,b,0,0,TAU);ctx.fillStyle=c;ctx.fill()};
 const poly=(a,c)=>{ctx.beginPath();ctx.moveTo(a[0],a[1]);for(let i=2;i<a.length;i+=2)ctx.lineTo(a[i],a[i+1]);ctx.closePath();ctx.fillStyle=c;ctx.fill()};
 const line=(x,y,X,Y,c,w=1)=>{ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(X,Y);ctx.strokeStyle=c;ctx.lineWidth=w;ctx.stroke()};
 const grad=(x,y,X,Y,st)=>{let g=ctx.createLinearGradient(x,y,X,Y);st.forEach((c,i)=>g.addColorStop(i/(st.length-1),c));return g};
 const glow=(x,y,R,st)=>{let g=ctx.createRadialGradient(x,y,0,x,y,R);st.forEach((c,i)=>g.addColorStop(i/(st.length-1),c));circle(x,y,R,g)};
 const sky=ctx.createLinearGradient(0,-40,0,580);
 [[0,'#206689'],[.28,'#59acbc'],[.5,'#f4c58d'],[.68,'#ffb36d'],[.84,'#ed8665'],[1,'#b96164']].forEach(([v,c])=>sky.addColorStop(v,c));
 rect(-600,-200,2900,1250,sky);
 const sunX=914,sunY=361;
 glow(sunX,sunY,575,['#fffbd2','#ffdb86e0','#ffc6738c','#ffd19220','#fff3c800']);
 for(let i=0;i<23;i++){
  const a=r()*TAU,b=a+.03+r()*.15;
  poly([sunX,sunY,sunX+cos(a)*920,sunY+sin(a)*920,sunX+cos(b)*920,sunY+sin(b)*920],`rgba(255,245,185,${.019+r()*.035})`);
 }
 for(let i=0;i<115;i++){
  let x=left+r()*width,y=r()*233;
  circle(x,y,.4+r()*.9,`rgba(255,251,219,${r()*.6})`);
 }
 function cloud(x,y,s,shade,lit){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  path('M-190 8 Q-125 6-110-4Q-92-11-68-7Q-42-31-14-17Q0-47 42-34Q70-33 87-16Q122-22 140-9Q165-5 203 1L247 6Q95 17-30 13L-190 10Z',shade);
  path('M-122 3Q-91-12-66-5Q-38-25-13-14Q6-39 39-31Q62-32 84-13Q53-20 41-22Q3-23-9-8Q-43-16-63-1Q-99-2-122 3Z',lit);
  path('M-179 11Q-68 8 12 12T235 7Q84 18-179 11Z',lit);
  ctx.restore();
 }
 cloud(1400,137,1.55,'#f4b89a62','#fff0c997');
 cloud(1160,218,.83,'#ffdfaa91','#fff2c6cf');
 cloud(642,169,1.1,'#f6c59c5c','#ffdfb49a');
 cloud(365,244,1.7,'#d89c8582','#ffd499af');
 cloud(681,290,.9,'#ffbf7d9c','#ffedaecf');
 cloud(1530,287,1.8,'#e49377a0','#ffdf9fc4');
 for(let i=0;i<50;i++){
  let x=left-200+r()*(width+350),y=100+r()*267;
  let w=20+r()*210;
  poly([x,y,x+w*.32,y-r()*3,x+w,y-1,x+w*.3,y+1.5],`rgba(255,230,169,${.1+r()*.28})`);
 }
 glow(sunX,sunY,232,['#fffde4','#fff2abaf','#ffdb6a3d','#ffd86a00']);
 circle(sunX,sunY,62,'#fffbd2');
 circle(sunX-2,sunY-3,57,'#fffce0');
 for(let k=0;k<5;k++){
  const y=375+k*8;
  poly([830,y,945,y-1,1010,y+1,890,y+2],`rgba(255,215,124,${.12+k*.05})`);
 }
 function ridge(nodes,base,c1,c2,light,rough=10){
  const pts=[];
  for(let i=1;i<nodes.length;i++){
   let [x,y]=nodes[i-1],[X,Y]=nodes[i],n=Math.ceil((X-x)/13);
   for(let j=0;j<n;j++){
    let t=j/n;
    pts.push(mix(x,X,t),mix(y,Y,t)+(r()-.5)*rough+(r()-.5)*rough*sin(t*PI));
   }
  }
  pts.push(nodes.at(-1)[0],nodes.at(-1)[1]);
  poly([...pts,nodes.at(-1)[0],base,nodes[0][0],base],grad(0,base-230,0,base,[c1,c2]));
  for(let i=1;i<nodes.length-1;i++){
   const [x,y]=nodes[i],[X,Y]=nodes[i-1];
   if(y<Y-15&&y<nodes[i+1][1]){
    const h=base-y;
    poly([x,y+2,x-h*.16,y+h*.32,x-h*.12,y+h*.27,x-h*.37,y+h*.72,X,Y+12],light);
    poly([x,y+2,x+h*.16,y+h*.29,x+h*.07,y+h*.26,x+h*.25,y+h*.6,x+h*.03,y+h*.41],light);
   }
  }
 }
 ridge([[-550,139],[30,296],[216,185],[385,285],[476,246],[550,318],[622,263],[695,338],[742,310],[829,418],[892,391],[947,430],[1015,375],[1060,351],[1112,297],[1190,383],[1360,242],[1452,312],[1580,206],[1740,300],[2200,110]],530,'#8c8498','#f5ae83','#ffd69b70',16);
 ridge([[-550,283],[100,273],[400,378],[520,324],[605,382],[655,351],[759,424],[807,404],[888,455],[938,438],[982,442],[1050,397],[1093,409],[1182,315],[1255,374],[1350,327],[1438,410],[1550,282],[1780,391],[2300,215]],540,'#776d87','#eeae80','#f4bb927d',10);
 glow(917,420,292,['#ffe8a1a8','#ffdd8c64','#f6b26d00']);
 function pine(x,y,h,c,detail=0){
  if(h<3)return;
  let w=h*(.14+r()*.1);
  rect(x-h*.015,y-h*.68,h*.03,h*.7,c);
  let points=[x,y-h];
  let n=detail?10:6;
  for(let i=1;i<=n;i++){
   let t=i/n,yy=y-h+h*t*.88,ww=w*(.16+t*.84);
   points.push(x-ww*(.76+r()*.3),yy,x-ww*.4,yy-h*.04);
  }
  points.push(x,y-h*.15);
  for(let i=n;i>=1;i--){
   let t=i/n,yy=y-h+h*t*.88,ww=w*(.16+t*.84);
   points.push(x+ww*.4,yy-h*.04,x+ww*(.76+r()*.32),yy);
  }
  poly(points,c);
  if(detail&&h>45){
   for(let j=0;j<12;j++){
    let yy=y-h*(.12+r()*.75),ww=w*((yy-y+h)/h);
    line(x,yy-h*.06,x-ww,yy,c,2);
    line(x,yy-h*.06,x+ww,yy+h*.02,c,2);
   }
  }
 }
 function hill(fn,color1,color2,pine1,pine2,h,min=-400,max=2100){
  const a=[min,1000];
  for(let x=min;x<max;x+=6)a.push(x,fn(x)+(r()-.5)*3);
  a.push(max,1000);
  poly(a,grad(0,fn(900)-120,0,fn(900)+110,[color1,color2]));
  for(let x=min;x<max;x+=3+r()*6){
   if(r()<.83)pine(x,fn(x)+4,h*(.2+r()*.87),r()<.47?pine1:pine2);
  }
 }
 hill(x=>464+sin(x*.011)*16-abs(x-930)*.16,'#426b77','#d39975','#637f7d','#7f8981',24);
 hill(x=>489+sin(x*.014+2)*8-abs(x-890)*.105,'#426a6a','#b5a16a','#496f6b','#638277',21);
 glow(905,486,205,['#ffde95b8','#ffc5735a','#ffbf6f00']);
 const field=grad(0,475,0,945,['#d4ad63','#a0a052','#497752','#21554b','#143e3d']);
 rect(-500,490,2800,580,field);
 for(let i=0;i<130;i++){
  let x=left+r()*width,y=492+r()*277,ww=15+r()*135;
  poly([x,y,x+ww,y+r()*7,x+ww*.26,y+1+r()*6],r()<.5?'#ffe2a627':'#264f4933');
 }
 const riverNodes=[[474,913,3],[482,911,21],[491,970,37],[502,977,48],[516,858,52],[529,781,60],[541,786,78],[558,919,85],[580,964,95],[601,912,86],[622,822,103],[647,789,118],[678,835,148],[713,947,189],[742,953,212],[775,848,221],[808,730,263],[890,703,292],[1040,700,370]];
 function riverRow(y){
  let i=1;while(i<riverNodes.length-1&&riverNodes[i][0]<y)i++;
  let a=riverNodes[i-1],b=riverNodes[i],t=smooth(a[0],b[0],y);
  return [mix(a[1],b[1],t),mix(a[2],b[2],t)];
 }
 const ra=[],rb=[];
 for(let y=474;y<=1020;y+=3){let [x,w]=riverRow(y);ra.push(x-w-r()*3,y);rb.unshift(x+w+r()*3,y)}
 const water=grad(0,474,0,942,['#ffdd8b','#edb86b','#7eb2a1','#3c848c','#1d5766']);
 poly(ra.concat(rb),water);
 for(let y=478;y<898;y+=2+r()*4){
  let [x,w]=riverRow(y);
  for(let k=0;k<3;k++){
   let t=x+(r()-.5)*w*1.7,l=Math.min(w*.38,2+r()*58);
   line(t-l*.5,y,t+l*.5,y,r()<.66?'#fff2b088':'#ffe09b57',.5+r()*1.4);
  }
  if(y<750){
   line(x-w,y,x-w+r()*18,y,'#ffe69b80',1.3);
   line(x+w,y,x+w-r()*18,y,'#f9da8880',1.2);
  }
 }
 function shrub(x,y,w,h,base,lit,count=18){
  circle(x,y,w,h,base);
  for(let j=0;j<count;j++){
   let a=r()*TAU,d=.66+r()*.42;
   let u=x+cos(a)*w*d,v=y+sin(a)*h*d;
   circle(u,v,w*(.08+r()*.22),sin(a)<-.15&&r()<.64?lit:base,h*(.13+r()*.29));
  }
  for(let j=0;j<count*.45;j++){
   let u=x+(r()-.5)*w*1.5,v=y-h*.4-r()*h*.65;
   circle(u,v,.5+r()*w*.06,lit);
  }
 }
 function cottage(x,y,s,roof='#b44932',wall='#f9d89a',dark='#3a4c49'){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  rect(-34,-42,68,43,wall);poly([34,-42,65,-48,65,-3,34,1],dark);
  poly([-34,-42,0,-74,34,-42],wall);
  rect(28,-80,10,34,dark);rect(26,-81,14,5,'#c79264');
  poly([0,-79,38,-80,72,-47,34,-40],roof);
  poly([-42,-38,0,-80,39,-41,35,-35,0,-68,-36,-34],roof);
  path('M-42-38L0-80L38-80L72-47',null,'#ffbb6a',2.5);
  for(let i=0;i<4;i++)line(12+i*6,-73+i*6,43+i*6,-74+i*6,'#692f3077',1.1);
  rect(-8,-27,16,28,dark);rect(-5,-23,10,20,'#845031');
  for(let xx of[-24,14]){
   rect(xx,-31,11,15,dark);rect(xx+2,-29,7,11,'#ffbd52');line(xx+5.5,-29,xx+5.5,-18,dark,1);line(xx+2,-24,xx+9,-24,dark,1);
  }
  rect(0,-61,1,1,dark);circle(0,-49,5,dark);circle(0,-49,3,'#ffbe63');
  for(let xx of[43,55]){rect(xx,-32,6,12,'#d5904e');rect(xx+1,-30,4,9,'#ffca71')}
  rect(-33,-4,67,5,'#765d44');ctx.restore();
 }
 function millArt(x,y,s){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  poly([-18,0,-11,-66,11,-66,18,0],'#edd090');
  poly([5,0,3,-68,11,-66,18,0],'#986f4d');
  poly([-17,-64,0,-83,17,-64],'#9f4630');
  rect(-4,-16,8,16,'#374f47');rect(-3,-40,6,9,'#865638');
  ctx.translate(0,-58);ctx.rotate(.5);
  for(let i=0;i<4;i++){
   rect(-1.4,-48,2.8,49,'#775139');rect(1,-45,8,31,'#f9db96');
   for(let j=0;j<5;j++)line(0,-44+j*6,9,-44+j*6,'#b7784e',.9);
   ctx.rotate(PI/2);
  }
  circle(0,0,4,'#a96738');ctx.restore();
 }
 const nearLeft=x=>528+sin(x*.012)*12-Math.max(0,719-x)*.21;
 hill(nearLeft,'#4b7961','#497859','#3d6d59','#45694f',37,-400,730);
 for(let i=0;i<75;i++){
  const x=440+r()*316,y=nearLeft(x)+r()*80;
  if(x<riverRow(y)[0]-riverRow(y)[1]-12)shrub(x,y,4+r()*12,4+r()*9,'#507b47','#91ac55',7);
 }
 millArt(701,534,.8);
 cottage(602,532,.49,'#ba4d31');cottage(646,546,.47,'#c35431');cottage(739,554,.28,'#cc6436');
 for(let i=0;i<8;i++)pine(574+r()*134,533+r()*15,17+r()*24,'#315c4f');
 path('M406 620Q526 564 643 555Q720 553 815 621L787 623Q711 569 650 565Q517 578 451 638Z','#dab66e');
 path('M681 606Q826 565 970 610L965 638L944 632Q930 595 885 617L884 627L873 628Q857 587 813 612L811 629L795 630Q769 594 727 628L680 636Z','#655a45');
 path('M680 607Q826 565 970 609',null,'#efd084',6);
 for(let x=695;x<=958;x+=22){let u=(x-680)/290,y=606-41*2*u*(1-u);line(x,y,x,y-9,'#745738',2)}
 path('M680 597Q826 556 970 600',null,'#a17a43',2);
 for(let i=0;i<190;i++){
  let y=572+r()*275,[cx,w]=riverRow(y),side=r()<.5?-1:1;
  let x=cx+side*(w+7+r()*250);
  if(y<633&&x>685&&x<968)continue;
  let rr=(y-500)/12*(.35+r()*.8);
  shrub(x,y,rr,rr*.6,r()<.5?'#345f47':'#486d41',r()<.5?'#8d9e46':'#daab48',6);
 }
 const cliff='M894 669L936 617L972 603L992 571L1042 563L1060 529L1118 518Q1181 491 1282 510Q1403 515 1558 466L2034 455L2100 1100L961 1092Z';
 path(cliff,grad(940,515,1030,820,['#b49765','#716c59','#394f4c','#193f41']));
 for(let i=0;i<65;i++){
  let x=955+r()*665,y=548+r()*206;
  if(x<1037-(y-565)*.5)continue;
  let a=18+r()*62,b=23+r()*105;
  poly([x,y,x+a*.67,y-b*.18,x+a,y+b*.25,x+a*.36,y+b*.91,x-5,y+b],['#6e6a54','#40544e','#3b5351','#9a7950','#263f42'][i%5]+'8a');
  poly([x,y,x+a*.67,y-b*.18,x+a,y+b*.25,x+a*.52,y+b*.12],['#b9985b80','#c99e5377','#70825970'][i%3]);
 }
 for(let i=0;i<65;i++){
  let x=1042+r()*739,y=510+sin(x*.012)*9+r()*47;
  pine(x,y,45+r()*146,r()<.5?'#245449':'#386b50',1);
 }
 for(let i=0;i<20;i++){
  let x=1440+r()*395;
  pine(x,535+r()*41,140+r()*208,r()<.5?'#183e3d':'#194c43',1);
 }
 path('M944 605Q983 569 1032 564Q1079 507 1190 507Q1318 493 1430 538Q1534 520 1610 483L2070 474L2060 1060L1059 1029Q1131 909 1063 776Q1036 684 944 605Z',grad(1100,504,1200,910,['#bfad4d','#769041','#467443','#204e40','#133c3b']));
 for(let j=0;j<85;j++){
  let x=1013+r()*690,y=530+r()*198;
  if(x<991+(y-570)*.73)continue;
  let ww=4+r()*41;
  poly([x,y,x+ww,y-2-r()*6,x+ww*.75,y+1,x+2,y+2],r()<.5?'#d7c85a52':'#2449383c');
 }
 for(let i=0;i<28;i++){
  const x=1018+r()*205,y=532+(1190-x)*.21+r()*19;
  shrub(x,y,10+r()*20,7+r()*17,'#4d7439','#a6a546',10);
 }
 for(let [x,y,h] of [[1050,559,105],[1082,539,150],[1104,541,104],[1432,561,158],[1488,554,221],[1525,552,262]]){
  pine(x,y,h,'#204d3d',1);pine(x+7,y,h*.78,'#2e643f',1);
 }
 for(let j=0;j<5;j++){
  circle(1400+j*7,436-j*17,10+j*3,`rgba(255,230,190,${.2-j*.028})`,6+j*2);
 }
 cottage(1356,537,1.25,'#bc5034','#efce8c','#4a5142');
 cottage(1435,546,.69,'#984229','#e6bf82','#435747');
 path('M1212 521Q1117 578 1267 603Q1391 628 1272 676Q1153 737 1355 787Q1500 833 1334 1000L1598 1000Q1639 805 1418 746Q1303 707 1380 673Q1481 598 1296 579Q1183 568 1248 523Z',grad(1300,520,1360,930,['#ffe29a','#d7a555','#b37e45','#886339','#4b5542']));
 for(let i=0;i<165;i++){
  let x=1120+r()*505,y=553+r()*332;
  const yy=(y-537)/360;
  let mid=1260+yy*176+sin(yy*11)*75;
  if(abs(x-mid)<26+yy*55)line(x,y,x+2+r()*16,y+1,'#ffdc853e',1+r()*2);
 }
 function lighthouse(x,y){
  ctx.save();ctx.translate(x,y);
  circle(8,-2,111,'#213e3960',17);
  rect(-78,-9,156,14,'#6f7454');
  rect(-73,-16,146,9,'#cda365');
  const wallPath='M-68-14L-40-257Q0-263 40-257L68-14Q0-4-68-14Z';
  path(wallPath,grad(-68,0,68,0,['#fae2a7','#fff1c5','#e7c894','#baa17d','#77817a']));
  ctx.save();ctx.clip(new Path2D(wallPath));
  const band=grad(-65,0,69,0,['#ed7140','#ec6338','#d54a30','#983b32','#693b37']);
  path('M-80-151Q0-135 80-151L80-94Q0-79-80-94Z',band);
  path('M-80-245Q0-229 80-245L80-202Q0-188-80-202Z',band);
  for(let i=0;i<165;i++){
   const X=-64+r()*124,Y=-250+r()*227;
   rect(X,Y,2+r()*12,1+r()*3,r()<.45?'#c27d4931':'#fff1b927');
  }
  for(let i=0;i<20;i++)path(`M-70 ${-20-i*12}Q0 ${-9-i*12} 70 ${-20-i*12}`,null,'#78422f1a',.7);
  path('M28-270L75-260L80 7L35 0Z','#173d4531');
  path('M-65-7L-34-258L-27-257L-52-8Z','#fff6ca40');
  ctx.restore();
  function window(x,y,w,h){
   ctx.save();ctx.translate(x,y);
   path(`M${-w/2} 0V${-h+w*.5}A${w*.5} ${w*.5} 0 0 1 ${w/2} ${-h+w*.5}V0Z`,'#263f42','#f9da92',2.8);
   rect(-w*.28,-h*.66,w*.55,h*.53,'#ffbf5b');
   line(0,-h+4,0,-2,'#664a34',1.2);line(-w*.36,-h*.4,w*.36,-h*.4,'#684932',1.1);
   rect(-w*.72,0,w*1.44,3,'#665240');ctx.restore();
  }
  window(-15,-155,12,24);window(15,-43,12,25);window(22,-215,9,17);
  path('M-35-12V-48Q-35-68-19-68Q-3-68-3-48V-12Z','#263d3e','#f8dfaa',4);
  path('M-31-12V-42H-7V-12Z','#78513a');
  for(let k=0;k<4;k++)line(-29+k*6,-41,-29+k*6,-12,'#443f34',1);
  path('M-31-46Q-30-65-18-63Q-7-61-7-46Z','#ffd989');
  line(-19,-64,-19,-46,'#634938',2);circle(-11,-27,1.8,'#ffda75');
  rect(-41,-13,44,5,'#e3bd73');rect(-46,-8,53,5,'#9e8450');rect(-52,-3,64,5,'#d4ac63');
  for(let x of[-48,-30,20,40])poly([x,-259,x+13,-258,x+5,-234],'#784538');
  path('M-60-263Q0-251 60-263L58-254Q0-242-58-254Z','#354546');
  path('M-58-269Q0-258 58-269V-262Q0-251-58-262Z','#b36538');
  for(let i=-5;i<=5;i++){
   let xx=i*11,yy=-265-5*(i/5)**2;
   rect(xx-1.1,yy-17,2.2,18,'#314448');
   circle(xx,yy-17,1.9,'#b8884d');
  }
  path('M-56-287Q0-276 56-287M-56-278Q0-267 56-278',null,'#2f4548',2);
  rect(-34,-327,68,62,'#283d42');
  rect(-31,-320,62,49,'#ffc25f');
  rect(-18,-321,35,50,'#fff4a5');
  poly([-31,-317,-18,-320,-18,-271,-31,-273],'#ffde75');
  poly([17,-320,31,-318,31,-273,17,-271],'#e99439');
  for(let xx of[-32,-18,17,31])rect(xx-1.8,-326,3.6,58,'#54483c');
  rect(-34,-302,68,2,'#b4813d');
  glow(-5,-297,104,['#fffcd8','#ffde7699','#ffba392a','#ffb75400']);
  circle(-4,-295,13,'#fffbd1');
  path('M-49-325Q0-318 49-325L46-334L-45-334Z','#493c37');
  path('M-45-333Q-19-344 0-385Q15-350 45-333Z',grad(-40,0,40,0,['#ed8544','#dd5734','#aa3f31','#693632']));
  path('M-32-335L0-385L-10-335Z','#f6a14e');
  path('M-45-333Q0-339 45-333',null,'#ffbc69',2);
  line(0,-382,0,-433,'#453730',3);circle(0,-385,5,'#e2a84c');circle(0,-432,3,'#fde090');
  path('M2-429Q21-437 43-425T94-431L77-410L91-402Q64-393 42-407Q19-420 2-410Z','#d94b32');
  path('M2-429Q21-437 43-425T94-431Q66-412 43-420Q22-431 2-422Z','#ff8a4a');
  path('M44-425Q63-417 74-421L61-402L43-407Z','#9d3630');
  ctx.restore();
 }
 lighthouse(1226,525);
 for(let j=0;j<59;j++){
  let x=975+r()*650;
  const y=540+r()*53+(x<1090?(1090-x)*.38:0);
  if(x>1161&&x<1255)continue;
  shrub(x,y,6+r()*18,5+r()*12,'#3b703b','#a6ac44',9);
 }
 function fence(points){
  for(let i=0;i<points.length;i++){
   let [x,y,h]=points[i];
   if(i){
    let [a,b,k]=points[i-1];
    for(let m of[.25,.72]){
     path(`M${a} ${b-k*m}Q${(a+x)/2} ${(b+y)/2-(k+h)*m*.5+5} ${x} ${y-h*m}`,null,'#463e2e',Math.max(2,h*.095));
     path(`M${a} ${b-k*m-2}Q${(a+x)/2} ${(b+y)/2-(k+h)*m*.5+3} ${x} ${y-h*m-2}`,null,'#b9934e',Math.max(1,h*.026));
    }
   }
   poly([x-h*.08,y,x-h*.09,y-h,x+h*.05,y-h-3,x+h*.08,y],'#5d4930');
   poly([x-h*.08,y,x-h*.09,y-h,x-h*.03,y-h-2,x,y],'#d7a45c');
  }
 }
 fence([[1158,539,20],[1123,558,25],[1099,580,29],[1106,604,32],[1153,627,35],[1175,659,40],[1129,695,54],[1082,747,66],[1090,824,79]]);
 fence([[1362,559,24],[1413,584,31],[1458,617,39],[1454,660,47],[1411,704,52],[1511,763,69],[1605,850,89]]);
 path('M-420 390Q156 415 450 578Q570 599 636 663Q744 726 794 858L887 1030L-420 1080Z',grad(0,415,0,945,['#264d49','#234f44','#123c3d','#102f34']));
 for(let i=0;i<195;i++){
  let x=left+r()*(760-left),y=565+Math.max(0,x-360)*.36+r()*205;
  if(x>654&&y<730)continue;
  pine(x,y,50+r()*158,r()<.5?'#193f40':'#245346',1);
 }
 for(let [x,y,h] of [[left+15,620,545],[left+65,663,485],[left+120,590,330],[left+202,760,394],[1090,796,146],[1036,822,201],[1001,840,155],[1543,706,287],[1645,697,433]])pine(x,y,h,'#10363a',1);
 for(let i=0;i<230;i++){
  let x=left+r()*width,y=798+r()*136;
  if(x>805&&x<1130)y+=28;
  shrub(x,y,14+r()*47,11+r()*32,r()<.5?'#123b39':'#173f39',r()<.5?'#446734':'#68813a',11);
 }
 const foreground=grad(0,750,0,960,['#214837','#143834','#0b2c31','#0e2b32']);
 path(`M${left-30} 723Q${left+250} 740 760 865Q952 903 1121 792Q1374 775 ${right+70} 717L${right+70} 1320H${left-30}Z`,foreground);
 for(let i=0;i<1350;i++){
  let x=left+r()*width,y=768+sin(x*.011)*38+r()*170;
  if(x>592&&x<1103)y+=43;
  let h=7+r()*55,a=(r()-.5)*30;
  let c=['#0e3231','#254939','#305839','#64803f','#77914a','#19443b'][Math.floor(r()*6)];
  poly([x,y,x+a,y-h,x+2+r()*4,y],c);
  if(r()<.065){
   let u=x+a,v=y-h,flower=['#fecb66','#e88a3b','#f5d995','#f2743c','#fff2bb'][Math.floor(r()*5)];
   line(x,y,u,v,'#8da242',1.3);
   for(let k=0;k<5;k++)circle(u+cos(k*1.257)*3,v+sin(k*1.257)*3,1.6+r()*1.5,flower);
   circle(u,v,2,'#bb612c');
  }
 }
 function lantern(x,y,s){
  ctx.save();ctx.translate(x,y);ctx.scale(s,s);
  poly([54,143,45,-115,78,-128,91,154],'#302f27');
  poly([54,144,45,-115,57,-119,69,143],'#795332');
  poly([48,-95,11,-73,8,-81,51,-115],'#533d2a');
  line(48,-105,8,-84,'#c19951',2.3);
  path('M10-78Q26-61 5-49Q-17-62 10-78',null,'#2d302c',4);
  glow(4,0,137,['#ffd77e8a','#ffc44b42','#f5a63311','#f2b74300']);
  path('M-26-30L33-30L26 35H-20Z',grad(0,-30,0,37,['#ffd25e','#fff3a2','#ffbd43']));
  path('M-10-27L19-27L15 34H-6Z','#fff7b3');
  path('M-26-28L-20 34H26L33-28M-9-29L-6 34M19-29L15 34',null,'#443a29',4);
  path('M-34-28L-10-49H17L39-28Z','#34382e');
  path('M-34-28L-10-49H2L-11-28Z','#9d6f34');
  rect(-36,-30,76,6,'#282e2c');rect(-14,-53,32,6,'#352f27');
  rect(-27,34,58,8,'#654b2d');rect(-31,42,67,6,'#272f29');
  circle(4,50,5,'#8c6231');
  glow(4,2,54,['#fffdddba','#ffed8e70','#ffd05b00']);
  ctx.restore();
 }
 if(!portrait)lantern(Math.min(1475,right-120),692,.96);
 for(let i=0;i<25;i++){
  const x=right-r()*175,y=698+r()*176;
  shrub(x,y,18+r()*48,11+r()*28,'#103833','#416135',12);
 }
 for(let i=0;i<12;i++){
  let x=746+r()*360,y=167+r()*129;
  if(x>875&&x<953&&y>235)continue;
  let s=2.5+r()*6;
  ctx.save();ctx.translate(x,y);ctx.rotate((r()-.5)*.62);
  path(`M${-s*1.6} 0Q${-s*.6} ${-s*.5} 0 ${s*.5}Q${s*.6} ${-s*.45} ${s*1.6} ${-s*.3}Q${s*.55} 0 0 ${s*.91}Q${-s*.5} ${-s*.1} ${-s*1.6} 0Z`,'#20464b');
  ctx.restore();
 }
 const grain=document.createElement('canvas');grain.width=grain.height=150;
 const gc=grain.getContext('2d'),image=gc.createImageData(150,150);
 for(let i=0;i<image.data.length;i+=4){
  let c=r()<.5?0:255;
  image.data[i]=image.data[i+1]=image.data[i+2]=c;image.data[i+3]=Math.floor(r()*12);
 }
 gc.putImageData(image,0,0);ctx.fillStyle=ctx.createPattern(grain,'repeat');ctx.fillRect(left-10,-120,width+20,1290);
 coverDust=Array.from({length:82},()=>({x:left+r()*width,y:320+r()*613,w:r()*2.1+.35,p:r()*TAU,s:r()*.7+.45}));
}
function paintFx(t){
 if(!coverView)return;
 const {sx,sy,left,oy}=coverView,c=fx.getContext('2d');
 c.setTransform(DPR,0,0,DPR,0,0);c.clearRect(0,0,W,H);c.translate(-left*sx,oy);c.scale(sx,sy);
 c.save();c.globalCompositeOperation='screen';
 const x=1222,y=229;
 let a=sin(t*.34)*.12;
 c.translate(x,y);c.rotate(a);
 let g=c.createLinearGradient(0,0,-665,0);
 g.addColorStop(0,'#ffe79c66');g.addColorStop(1,'#ffe9a000');
 c.beginPath();c.moveTo(0,-4);c.lineTo(-675,-66);c.lineTo(-675,25);c.lineTo(0,5);c.fillStyle=g;c.fill();
 c.rotate(-a);c.translate(-x,-y);
 function halo(x,y,r,col){
  let g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'#ffcd6300');c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
 }
 halo(x,y,62+sin(t*1.5)*7,'#ffda7fa6');
 for(const p of coverDust){
  let u=p.x+sin(t*.32+p.p)*14,v=p.y+cos(t*.45+p.p)*12;
  let k=.36+.63*(sin(t*p.s+p.p)*.5+.5);
  c.globalAlpha=k;
  if(p.w>1.45)halo(u,v,p.w*5.1,'#ffbd5088');
  c.fillStyle='#ffe8a8';c.beginPath();c.arc(u,v,p.w*k,0,TAU);c.fill();
 }
 c.restore();
}

