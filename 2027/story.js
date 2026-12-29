(()=>{
'use strict';
const $=s=>document.getElementById(s), stage=$('stage'),song=$('song'), fire=new Fireworks($('sky')), front=$('front'),pond=$('pond'),lamp=$('floatLamp');
const motion=!matchMedia('(prefers-reduced-motion: reduce)').matches;
const drawing=new RibbonSky($('paint'),{tap:launch,drawn:()=>{reportDrawing();burstSound({x:W/2,type:3,radius:.12})}});
let phase='home', W,H,dpr, music=false,mute=false,ctx,burstAudio,shotFetch,fadeFrame,toastTimer,frame,last=0;
const C=$('air'),g=C.getContext('2d'),tau=Math.PI*2,R=Math.random,clamp=(a,b,c)=>Math.max(b,Math.min(a,c));
const wait=(ms,fn)=>setTimeout(fn,ms);
function appear(node,ms=640){node.hidden=false;node.animate?.([{opacity:0},{opacity:1}],{duration:ms,easing:'ease-out'})}
function hint(text){clearTimeout(toastTimer);$('toast').textContent=text;appear($('toast'));toastTimer=wait(2400,()=>$('toast').hidden=true)}
function look(name){stage.dataset.look=name}
let musicBus,duck,fxOut,volume=.41,prevHit=-1e4;
const audible=new Set(),planned=new Set();
function setVolume(v){
 volume=clamp(v,0,1);
 if(musicBus)musicBus.gain.value=volume;else song.volume=volume;
}
function easeVolume(v,seconds=.8){
 const start=volume,t=performance.now();cancelAnimationFrame(fadeFrame);
 function tick(now){const f=clamp((now-t)/(seconds*1000),0,1);setVolume(start+(v-start)*f);if(f<1)fadeFrame=requestAnimationFrame(tick)}
 fadeFrame=requestAnimationFrame(tick)
}
function noteState(){
 const b=$('sound');b.classList.toggle('off',mute);b.setAttribute('aria-pressed',String(music));b.setAttribute('aria-label',music?'关闭音乐':'开启音乐')
}
function loadBursts(){
 if(!ctx||shotFetch||burstAudio)return;
 shotFetch=fetch('media/bursts.mp3').then(r=>{if(!r.ok)throw Error('audio');return r.arrayBuffer()})
  .then(data=>new Promise((resolve,reject)=>ctx.decodeAudioData(data,resolve,reject)))
  .then(decoded=>{burstAudio=decoded})
  .catch(()=>{shotFetch=null});
}
function startMixer(){
 if(!ctx){
  const AudioEngine=window.AudioContext||window.webkitAudioContext;
  if(!AudioEngine)return;
  ctx=new AudioEngine({latencyHint:'interactive'});
  fxOut=ctx.createGain();fxOut.connect(ctx.destination);
  // Apply music gain consistently even where HTML audio volume is read-only.
  if(ctx.createMediaElementSource){
   const bus=ctx.createGain(),d=ctx.createGain();
   bus.gain.value=volume;bus.connect(d);d.connect(ctx.destination);
   const input=ctx.createMediaElementSource(song);input.connect(bus);
   musicBus=bus;duck=d;song.volume=1;
  }
 }
 if(ctx.state!=='running')ctx.resume().catch(()=>{});
 loadBursts();
}
function play(){
 mute=false;music=true;noteState();
 try{startMixer()}catch(e){loadBursts()}
 setVolume(volume);
 const playing=song.play();playing?.catch(()=>{if(!document.hidden&&!mute&&music){music=false;noteState();hint('轻触左上角，打开音乐')}})
}
function resetSounds(){
 for(const node of audible){try{node.stop()}catch(e){}}
 audible.clear();planned.clear();prevHit=-1e4;
 if(duck){duck.gain.cancelScheduledValues(0);duck.gain.value=1}
}
function hush(){
 song.pause();resetSounds();
 if(ctx&&ctx.state==='running')ctx.suspend().catch(()=>{});
}
function burstSound({x,type,radius,at=performance.now()}){
 if(!music||mute||document.hidden||$('note').open||$('photo').open||!ctx||!fxOut)return;
 if(!burstAudio){loadBursts();return}
 if(ctx.state!=='running')return;
 const now=performance.now();
 if(planned.has(at)||now-at>450)return;
 for(const old of planned)if(old<now-3000)planned.delete(old);
 planned.add(at);
 const gap=Math.abs(at-prevHit);
 if(gap<54)return;
 const latency=Math.min(.085,ctx.outputLatency||ctx.baseLatency||0);
 const when=ctx.currentTime+Math.max(0,(at-now)/1000-latency);
 const hand=type===3,large=type===1||type===2||radius>=.245;
 const variant=hand||radius<=.15?0:large?2:1;
 const level=hand?.50:large?.69:radius<.15?.40:.55;
 const distance=phase==='letter'?.54:phase==='last'&&radius<.15?.5:1;
 const scale=gap<165?.39:gap<275?.62:1;
 const gain=ctx.createGain(),node=ctx.createBufferSource();
 gain.gain.value=level*scale*distance;
 node.buffer=burstAudio;node.playbackRate.value=(hand?1.10:1)*(.9+R()*.2);
 node.connect(gain);
 if(ctx.createStereoPanner){
  const stereo=ctx.createStereoPanner();
  stereo.pan.value=clamp((x/W-.5)*.9,-.42,.42);
  gain.connect(stereo);stereo.connect(fxOut);
 }else gain.connect(fxOut);
 node.onended=()=>{audible.delete(node);node.disconnect();gain.disconnect()};
 // Three gapless two-second slots contain the light, regular and large shells.
 node.start(when,variant*2,1.94);audible.add(node);prevHit=at;
 if(duck&&distance===1){
  duck.gain.setTargetAtTime(large?.66:.77,when,.008);
  duck.gain.setTargetAtTime(1,when+.125,.078);
 }
}
fire.onPlan=burstSound;
fire.onBurst=burstSound;
fire.onSilence=resetSounds;
$('sound').onclick=()=>{if(music){music=false;mute=true;hush();noteState()}else play()};
document.addEventListener('visibilitychange',()=>{if(document.hidden)hush();else if(music)play()});
const ripples=[],particles=[],embers=Array.from({length:65},()=>[R(),R(),R()*tau,R()*1.65+.4,.45+R()*.66]);
const glow=document.createElement('canvas');glow.width=glow.height=100;
let b=glow.getContext('2d'),gradient=b.createRadialGradient(50,50,0,50,50,50);
for(const [t,s] of [[0,'#fffee0'],[.075,'#fff6ad'],[.21,'#ffd675ac'],[.4,'#ff994348'],[1,'#ff933000']])gradient.addColorStop(t,s);
b.fillStyle=gradient;b.fillRect(0,0,100,100);
function spark(x,y,s,a){g.globalAlpha=Math.min(1,a);g.drawImage(glow,x-s/2,y-s/2,s,s)}
function scatter(x,y,n,speed=1){
 for(let i=0;i<n;i++){const a=R()*tau,s=(30+R()*75)*speed;particles.push({x,y,at:performance.now(),u:s*Math.cos(a),v:s*Math.sin(a)*.6-25,size:5+R()*13,duration:650+R()*750})}
 if(particles.length>170)particles.splice(0,particles.length-170)
}
function ripple(x,y,r=1){ripples.push([x,y,performance.now(),r]);if(ripples.length>16)ripples.shift()}
function resize(){
 const rect=stage.getBoundingClientRect();W=rect.width;H=rect.height;dpr=Math.min(2,devicePixelRatio||1);C.width=W*dpr;C.height=H*dpr;g.setTransform(dpr,0,0,dpr,0,0);
 if(fire.active)fire.resize();if(drawing.running)drawing.resize();
}
resize();new ResizeObserver(resize).observe(stage);
const stars=[[.145,.46],[.32,.265],[.495,.49],[.69,.295],[.853,.5]];
let collected=[],trace=[],down=null,follow=0,petAt=0,fling=null;
function point(i){return[stars[i][0]*W,(.23+stars[i][1]*.32)*H]}
function drawAir(t){
 frame=requestAnimationFrame(drawAir);if(t-last<(motion?33:75))return;last=t;
 g.clearRect(0,0,W,H);g.save();g.globalCompositeOperation='lighter';
 const sky=stage.dataset.look==='sky', water=stage.dataset.look==='pond';
 let i=0;
 for(const [x,y,a,p,v] of embers){
  i++;const d=motion?t*.000019*v:0,py=((y+1-d%1)%1)*H,px=x*W+Math.sin(t*.00054+a)*8;
  if(!sky && !water && py>H*.28&&py<H*.48&&x>.34&&x<.71)continue;
  if(sky&&i%2)continue;
  spark(px,py,p*5,.21+.47*(.5+.5*Math.sin(a+t*.0016)))
 }
 if(water){
  const count=motion?56:9;
  for(i=0;i<count;i++){
   const y=.072+((i*37.12)%13)/13*.456, x=(i%2===0?.069:.923)+.07*Math.sin(i*2.78+t*.0007);
   const a=Math.max(0,Math.sin(i*1.3+t*.0019));
   g.fillStyle='#ffbc6a';g.globalAlpha=a*.26;g.fillRect(x*W,(y+Math.cos(i+t*.001)*.003)*H,(a+.35)*W*.043,.6)
  }
  for(i=ripples.length-1;i>=0;i--){
   const [x,y,start,r]=ripples[i],k=(t-start)/1600;if(k>1){ripples.splice(i,1);continue}if(k<0)continue;
   for(let j=0;j<3;j++){
    const z=k-j*.117;if(z<=0)continue;
    const radius=W*r*(.024+.28*Math.pow(z,.78));g.lineWidth=1.1-.6*k;g.strokeStyle=j===0?'#ffe6ae':'#d2ddff';g.globalAlpha=(1-k)*.55;
    g.beginPath();g.ellipse(x,y,radius,radius*.242,0,Math.PI*.08,Math.PI*.91);g.stroke();g.beginPath();g.ellipse(x,y,radius,radius*.242,0,Math.PI*1.2,Math.PI*1.75);g.stroke()
   }
  }
  if(phase==='collect'||phase==='fuse'){
   g.lineWidth=1;g.strokeStyle='#ffc975';g.globalAlpha=.72;g.beginPath();
   const pts=collected.map(point);if(down)pts.push([down.x,down.y]);pts.forEach(([x,y],index)=>index?g.lineTo(x,y):g.moveTo(x,y));g.stroke();
   stars.forEach((s,i)=>{
    const [x,y]=point(i);for(let j=0;j<8;j++){g.fillStyle='#ffbf80';g.globalAlpha=.37*(1-j/9)*(.8+.2*Math.sin(j+t*.004));g.fillRect(x-6+Math.sin(t*.004+j*.7)*4,y+6+j*2,8+Math.sin(j+t*.005)*6,.9)}
    if(!collected.includes(i))spark(x,y,23+7*Math.sin(i+t*.003),.62);
   });
   if(!collected.length&&!down&&motion){
    const pos=((t*.00028)%1)*5;if(pos<4){const n=Math.floor(pos),[x,y]=point(n),[u,v]=point(n+1);spark(x+(u-x)*(pos-n),y+(v-y)*(pos-n),16,.92)}
   }
  }
 }
 for(i=particles.length-1;i>=0;i--){
  const o=particles[i],dt=(t-o.at)/1000,k=dt*1000/o.duration;if(k>=1){particles.splice(i,1);continue}if(k<0)continue;
  spark(o.x+o.u*dt,o.y+o.v*dt+15*dt*dt,o.size*(1-k*.6),1-k)
 }
 g.restore();
 if(motion){
  for(let i=0;i<(sky?5:9);i++){
   const f=(t*.00004*(1+.12*(i%5))+i*.286)%1;
   let x=(.06+(i*31%89)/100)*W+Math.sin(f*8+i)*.08*W,y=H*f;
   if(x>W*.30&&x<W*.69&&!water)x+=W*.32;
   g.save();g.translate(x,y);g.rotate(i+f*8);g.scale(.54+.43*Math.cos(i+f*25),1);g.globalAlpha=.58*Math.sin(f*Math.PI);
   g.fillStyle=i%2?'#ffc1ba':'#fc9d99';g.beginPath();g.moveTo(0,-5);g.bezierCurveTo(-5,-3,-4,5,0,7);g.bezierCurveTo(6,3,4,-5,0,-5);g.fill();g.restore();
  }
 }
}
requestAnimationFrame(drawAir);
function speak(title,words){
 $('actor').textContent=title;$('remark').textContent=words;
 $('talk').animate?.([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'translateY(0)'}],{duration:540,easing:'ease-out'})
}
document.querySelectorAll('.pet').forEach(p=>p.onclick=()=>{
 const bunny=p.classList.contains('bunny');
 if(phase==='home'){hint(bunny?'嘘，大能猫排练了好几遍。':'我才没紧张呢。');return}
 if(phase==='wish'){
  speak(bunny?'贵贵兔':'大能猫',bunny?'我帮你盯着他，不许偷看。':'好啦，我闭上眼睛。');
  return
 }
 if(phase!=='collect')return;
 speak(bunny?'贵贵兔':'大能猫',bunny?'他说今晚的烟花，只放给你看。':'……说好替我保密的呢？');
});
function enter(){
 if(phase!=='home')return;phase='boarding';if(!mute&&!music)play();$('toast').hidden=true;
 scatter(.5*W,.793*H,72,1.5);front.classList.add('leaving');
 $('glimmer').animate([{opacity:0},{opacity:.94,offset:.32},{opacity:0}],{duration:1800});
 wait(650,()=>{look('pond')});
 wait(1510,()=>{
  front.hidden=true;phase='collect';appear($('reach'));speak('贵贵兔','贵贵，快看水里。\n他把星星都给你捞来了。');
  wait(3950,()=>{if(phase==='collect'&&collected.length===0)speak('大能猫','还差一点点。\n用手指把它们连起来，试试？')});
 })
}
$('begin').onclick=$('beginHint').onclick=enter;
function collect(i){
 if(collected.includes(i)||phase!=='collect')return;collected.push(i);
 const [x,y]=point(i);ripple(x,y,.6);scatter(x,y,13,.52);
 const btn=pond.children[i];btn.classList.add('lit');btn.setAttribute('aria-pressed','true');
 if(collected.length===5){
  down=null;phase='fuse';$('guide').hidden=true;
  for(const [n,c] of [...pond.children].entries()){
   const [x,y]=point(n); c.animate([{opacity:1,transform:'translate(-50%,-50%)'},{opacity:0,transform:'translate(-50%,-50%) translate('+(W*.5-x)+'px,'+(H*.38-y)+'px) scale(.55)'}],{duration:860,fill:'forwards',easing:'ease-in-out'})
  }
  wait(680,()=>{
   phase='wish';pond.hidden=true;
   scatter(W*.5,H*.38,36,.86);ripple(W*.5,H*.415);speak('大能猫','许个愿吧，我不偷听。');
   appear(lamp);appear($('wishUI'));
   lamp.animate([{transform:'scale(.1)',opacity:0},{transform:'scale(1)',opacity:1}],{duration:930,easing:'cubic-bezier(.1,.75,.3,1)'});
  })
 }else{
  $('guide').textContent='还差'+['','一','两','三','四'][5-collected.length]+'颗';
  if(collected.length===1)speak('大能猫','我悄悄藏了一盏灯。')
 }
}
stars.forEach(([x,y],i)=>{
 const btn=document.createElement('button');btn.className='point';btn.innerHTML='<i></i>';btn.style.left=x*100+'%';btn.style.top=y*100+'%';btn.setAttribute('aria-label','拾起星光 '+(i+1));btn.setAttribute('aria-pressed','false');btn.onclick=()=>collect(i);pond.append(btn)
});
function sweep(e){
 if(phase!=='collect'||!down||down.id!==e.pointerId)return;
 const box=stage.getBoundingClientRect(),x=e.clientX-box.left,y=e.clientY-box.top;
 const a=down.x??x,b=down.y??y,dx=x-a,dy=y-b;
 for(let i=0;i<5;i++){
  const [u,v]=point(i),q=clamp(((u-a)*dx+(v-b)*dy)/(dx*dx+dy*dy||1),0,1);
  if(Math.hypot(a+dx*q-u,b+dy*q-v)<W*.126)collect(i)
 }
 if(down){down.x=x;down.y=y}
 if(e.timeStamp-follow>85){ripple(x,y,.28);scatter(x,y,4,.23);follow=e.timeStamp}
}
pond.onpointerdown=e=>{if(down||phase!=='collect')return;pond.setPointerCapture(e.pointerId);down={id:e.pointerId};sweep(e)};
pond.onpointermove=sweep;pond.onpointerup=pond.onpointercancel=pond.onlostpointercapture=()=>down=null;
$('whisper').onclick=()=>{if(phase==='wish'){$('editor').showModal();$('wish').focus()}};
$('editor').onclose=()=>{
 if($('editor').returnValue!=='done')$('wish').value='';
 const has=$('wish').value.trim().length>0;$('whisper').textContent=has?'心愿已藏好 · 修改':'写个心愿';
 if(has)speak('大能猫','放心，只有河灯听见了。')
};
function send(){
 if(phase!=='wish')return;
 phase='release';$('wish').value='';$('wishUI').hidden=true;fling=null;
 speak('大能猫','我的愿望嘛……等会儿告诉你。');
 ripple(W*.5,.4*H);scatter(W*.5,.35*H,24,.5);
 const pose=getComputedStyle(lamp).transform;
 lamp.animate([{transform:pose,opacity:1},{transform:'translate(-28%,-115%) scale(.62)',opacity:1,offset:.57},{transform:'translate(15%,-220%) scale(.08)',opacity:0}],{duration:3300,easing:'ease-in-out',fill:'forwards'});
 $('talk').animate([{opacity:1},{opacity:1,offset:.71},{opacity:0}],{duration:2450,fill:'forwards'});
 wait(2600,()=>{look('sky');$('reach').hidden=true});
 wait(3700,()=>{lamp.hidden=true;explore()});
}
lamp.onpointerdown=e=>{if(phase!=='wish')return;fling={y:e.clientY,x:e.clientX,id:e.pointerId};lamp.setPointerCapture(e.pointerId)};
lamp.onpointermove=e=>{if(!fling||fling.id!==e.pointerId)return;const dy=e.clientY-fling.y,dx=e.clientX-fling.x;
 lamp.style.transform='translate('+clamp(dx,-W*.15,W*.15)+'px,'+clamp(dy,-H*.15,H*.02)+'px)';
 if(dy< -H*.087)send()};
lamp.onpointerup=e=>{if(!fling)return;const dy=e.clientY-fling.y;if(dy< -17||Math.abs(dy)<9)send();else lamp.style.transform='';fling=null};
lamp.onpointercancel=()=>{if(phase==='wish'){fling=null;lamp.style.transform=''}};
lamp.onclick=e=>{if(e.detail===0)send()};$('letGo').onclick=send;

const textFX=$('names'),gName=textFX.getContext('2d');let wordLoop=0,played=false,autoShow=0;
function clearWords(){cancelAnimationFrame(wordLoop);gName.clearRect(0,0,textFX.width,textFX.height)}
function skyName(label,duration,cy,frac){
 clearWords();
 const w=fire.w,h=fire.h,d=Math.min(devicePixelRatio||1,2);
 textFX.width=w*d;textFX.height=h*d;gName.setTransform(d,0,0,d,0,0);
 const off=document.createElement("canvas");off.width=520;off.height=160;const o=off.getContext('2d',{willReadFrequently:true});
 o.font=(label==='2027'?'121px Georgia,serif':'105px Song,serif');o.textAlign='center';o.textBaseline='middle';o.fillStyle=o.strokeStyle='white';o.lineWidth=2.7;o.strokeText(label,260,80);o.fillText(label,260,80);
 const pixels=o.getImageData(0,0,520,160).data,dots=[],k=fire.scale*frac/o.measureText(label).width;
 for(let j=0;j<160;j+=3)for(let i=0;i<520;i+=3)if(pixels[(520*j+i)*4+3]>100)dots.push([(i-260)*k,(j-80)*k,Math.random()*6.28,Math.random()]);
 const t0=performance.now();
 function shine(now){
  const f=(now-t0)/duration;
  gName.clearRect(0,0,w,h);if(f>=1)return;
  const approach=1-Math.min(1,f*4),alpha=Math.max(0,Math.min(f*5,1,(1-f)*4));
  for(const [x,y,theta,v] of dots){
   const r=(1-v*.56)*Math.max(1,1.96*k);
   const px=w/2+x+Math.cos(theta)*approach*fire.scale*.12,py=cy*h+y+Math.sin(theta)*approach*fire.scale*.12+Math.max(0,f-.81)**2*200;
   gName.fillStyle=v>.76?'#ffabad':'#ffecb0';gName.globalAlpha=alpha*.13;gName.fillRect(px-r*2,py-r*2,r*4,r*4);
   gName.globalAlpha=alpha*(.76+.23*Math.cos(theta+f*12));gName.fillStyle=v>.6?'#ffc689':'#fff8dc';gName.fillRect(px-r*.75,py-r*.75,r*1.5,r*1.5)
  }
  gName.globalAlpha=1;wordLoop=requestAnimationFrame(shine)
 }
 wordLoop=requestAnimationFrame(shine)
}
function paintOn(){appear($('paint'));drawing.start()}
function paintOff(){drawing.stop();$('paint').hidden=true}
let restoreLine;
function clearForDrawing(){
 if(phase!=='last')return;
 fire.clearForDrawing();$('phrase').style.opacity=0;
 clearTimeout(restoreLine);
 restoreLine=wait(3540,()=>{if(phase==='last')$('phrase').style.opacity=1});
}
$('paint').addEventListener('pointerdown',e=>{if(e.clientY-stage.getBoundingClientRect().top<=H*.65)clearForDrawing()});
$('paint').onkeydown=e=>{
 if(e.key==='Enter'||e.key===' '){e.preventDefault();if(!e.repeat)launch(W*.5,H*.21,e.key===' ')}
};
function reportDrawing(){
 if(phase==='free'&&!played){played=true;$('coach').style.opacity='0';$('tip').textContent='这朵烟花，是你画的。'}
 clearForDrawing();
}
function launch(x,y,heart=false){
 if(!['free','letter','last'].includes(phase))return;
 clearForDrawing();
 const s=fire.scale*(heart?.334:.158);fire.shoot(clamp(x,s,W-s),clamp(y,H*.026+s,H*.49-s),heart);
 if(phase==='free'){
  played=true;$('coach').style.opacity='0';$('tip').textContent=heart?'这一颗心，被你发现啦。':'划过夜空，试着画一朵自己的烟花。';
 }
}
function phrase(s){$('phrase').textContent=s;$('phrase').style.opacity=s?1:0}
function explore(){
 phase='free';fire.start();appear($('skyUI'));paintOn();
 $('coach').textContent='在夜空画一笔，松手试试。';
 $('playBar').hidden=false;
}
function grand(){
 if(music&&ctx&&ctx.state!=='running')ctx.resume().catch(()=>{});
 if(phase==='show')return;phase='show';paintOff();clearTimeout(restoreLine);clearInterval(autoShow);fire.stop();fire.start();clearWords();
 $('coach').hidden=$('playBar').hidden=$('endTools').hidden=$('seal').hidden=true;
 $('phrase').classList.remove('final');phrase('');
 const numerals=$('clock');
 function count(n){numerals.textContent=n;numerals.animate([{transform:'translateY(-50%) scale(.72)',opacity:0},{transform:'translateY(-50%) scale(1)',opacity:1,offset:.3},{opacity:1,offset:.75},{transform:'translateY(-50%) scale(1.08)',opacity:0}],{duration:980,fill:'forwards'})}
 count(3);wait(1000,()=>count(2));wait(2000,()=>count(1));
 easeVolume(.41,4);
 wait(3000,()=>{
  numerals.textContent='';fire.finale();

  wait(930,()=>skyName('2027',2370,.246,.45));
  wait(1660,()=>phrase('贵贵，新年快乐。'));
  wait(3900,()=>phrase(''));
  wait(4360,()=>skyName('贵贵',1920,.252,.254));
  wait(4680,()=>phrase('谢谢你，陪我走过 2026。'));
  wait(9270,()=>{phrase('');easeVolume(.29,1.5)});
  wait(10120,()=>{
   phase='letter';appear($('seal'));paintOn();fire.shoot(.21*W,.22*H,false);
   if(motion)autoShow=setInterval(()=>{
    if(phase!=='letter'||document.hidden||drawing.gesture||drawing.lines.length)return;
    fire.shoot((.24+R()*.52)*W,(.18+R()*.11)*H,R()<.25)
   },2850)
  })
 })
}
$('count').onclick=$('again').onclick=grand;
$('seal').onclick=()=>{if(phase!=='letter')return;clearInterval(autoShow);resetSounds();paintOff();$('note').showModal();easeVolume(.23);$('seal').hidden=true};
$('look').onclick=()=>$('note').close();
$('note').onclose=()=>{
 phase='last';easeVolume(.41,2);fire.shoot(.5*W,.201*H,true);fire.keepHeart(motion);
 $('phrase').classList.add('final');
 wait(1730,()=>phrase('下一场烟花，还想陪你看。'));
 wait(3250,()=>{
  appear($('endTools'));paintOn();
  const soft=()=>{if(phase!=='last'||document.hidden||$('photo').open||drawing.gesture||drawing.lines.length)return;
   const x=R()>.5?.126:.874;
   fire.launch(W*x,H*(.212+R()*.059),0,.097+.046*R(),Math.floor(R()*5),performance.now(),650)
  };
  if(motion){soft();autoShow=setInterval(soft,4200)}
 });
};
$('back').onclick=()=>location.reload();
let print=null,pending=false;
$('save').onclick=async()=>{
 if(pending)return;pending=true;
 try{
  if(!print)print=await window.makeCard();
  if(phase!=='last')return;
  resetSounds();$('artPrint').src=print;$('download').href=print;$('photo').showModal()
 }catch(e){hint('没能打开纪念画，请再点一次。')}finally{pending=false}
};
document.querySelector('#photo .x').onclick=()=>$('photo').close();
addEventListener('pagehide',()=>{$('wish').value=''});
})();
