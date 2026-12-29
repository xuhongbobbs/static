window.makeCard = async function makeCard() {
  const load = name => new Promise((resolve, reject) => {
    const picture = new Image();
    picture.onload = () => resolve(picture);
    picture.onerror = () => reject(new Error('无法绘制纪念卡，请稍后重试。'));
    picture.src = 'media/' + name + '.webp';
  });
  const title = '贵贵，新年快乐', thanks = '谢谢你，陪我走过 2026。';
  const wish = '下一场烟花，还想陪你看。', name = '大能猫';
  const [moon, bunny, cat] = await Promise.all([
    load('moon'), load('bunny'), load('cat'),
    document.fonts?.load('48px Song', title + thanks + wish + name).catch(() => {})
  ]);
  const canvas = document.createElement('canvas');
  const w = canvas.width = 1080, h = canvas.height = 1920;
  const g = canvas.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(moon, 0, 0, w, h);

  // A saved copy matches its preview, even after reopening the invitation.
  let seed = 20270101;
  const random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
  const tau = Math.PI * 2;
  const circle = (x,y,r) => {
    g.beginPath(); g.arc(x,y,r,0,tau);
  };
  const spot = (x,y,r,color,alpha=1) => {
    g.globalAlpha = alpha; g.fillStyle = color;
    circle(x,y,r); g.fill();
  };
  function glow(x,y,r,color,alpha) {
    const a = g.createRadialGradient(x,y,0,x,y,r);
    a.addColorStop(0,color); a.addColorStop(1,color+'00');
    g.fillStyle = a; g.globalAlpha = alpha;
    g.fillRect(x-r,y-r,2*r,2*r);
  }
  function glint(x,y,r,color) {
    glow(x,y,r*1.5,color,.35);
    g.globalAlpha=.96; g.fillStyle=color;
    g.beginPath(); g.moveTo(x, y-r);
    g.quadraticCurveTo(x+.06*r, y-.09*r, x+.68*r, y);
    g.quadraticCurveTo(x+.06*r, y+.09*r, x, y+r);
    g.quadraticCurveTo(x-.06*r, y+.09*r, x-.68*r, y);
    g.quadraticCurveTo(x-.06*r, y-.09*r, x, y-r);
    g.fill();
  }
  function stroke(x,y,X,Y,width,color,alpha) {
    g.lineWidth=width; g.strokeStyle=color; g.globalAlpha=alpha;
    g.beginPath(); g.moveTo(x,y);g.lineTo(X,Y);g.stroke();
  }
  g.save();
  g.globalCompositeOperation='lighter';
  g.lineCap='round';
  for(let i=0;i<320;i++) {
    const x = random()*w, y = 56+random()*1040;
    if(y>700 && x>185 && x<895) continue;
    if(i%18===0) glint(x,y,3+random()*5,'#ffcc91');
    else spot(x,y,.4+random()*1.15,'#ffe3c3',.1+random()*.6);
  }
  function burst(x,y,r,col) {
    glow(x,y,r*1.3,col,.19);
    glow(x,y,r*.36,col,.45);
    for(let i=0;i<146;i++) {
      const a = (i+random())*tau/146;
      const len = r*(i%4 ? .76+.31*random() : .28+.33*random());
      const dx = Math.cos(a)*len, dy = Math.sin(a)*len;
      const bend = (.11+.18*random())*len;
      const color = i%5===0 ? '#ffe9ac' : col;
      let px=x,py=y;
      for(let j=1;j<=15;j++) {
        const t = j/15;
        const X=x+t*dx,Y=y+t*dy+bend*t*t;
        stroke(px,py,X,Y, .65+random(),color,(.08+.5*t*t)*random());
        if(random()<.43) spot(X,Y, .45+random(),color,.55);
        px=X;py=Y;
      }
      glow(px,py,5,color,.38);
      spot(px,py,1+random(),color,.8);
      if(i%16===0)glint(px,py,5+random()*4,'#ffeac2');
    }
    glow(x,y,r*.14,'#fff0ba',.9);
  }
  burst(119,553,153,'#ffa85b');
  burst(943,480,159,'#ffac6e');
  burst(834,624,72,'#ff83a9');

  // Sample the heart by distance along its edge rather than crowding the cusps.
  const curve=[];
  let distance=0;
  for(let i=0;i<=800;i++) {
    const t = tau*i/800;
    const x = 273*Math.sin(t)**3;
    const y = -16.25*(13*Math.cos(t)-5*Math.cos(2*t)-2*Math.cos(3*t)-Math.cos(4*t));
    if(i) distance+=Math.hypot(x-curve[i-1].x,y-curve[i-1].y);
    curve.push({x,y,distance});
  }
  glow(540,398,358,'#fa3870',.18);
  for(let i=0, k=0;i<330;i++) {
    const pos = distance*(i+random())/330;
    while(k<800 && curve[k].distance<pos) k++;
    const {x,y} = curve[k], R = Math.hypot(x,y);
    const dx=x/R,dy=y/R;
    const color = ['#ff4d86','#ff7997','#ff5c83','#ffac65','#ff97b2'][i%5];
    const amt=(random()-.48)*19;
    const X=540+x+dx*amt,Y=372+y+dy*amt;
    glow(X,Y,25,color,.113);
    glow(X,Y,9,color,.57);
    spot(X,Y,random()*1.9+.82,'#fff2cc',.94);
    const spread=6+random()**2*55;
    for(let j=0;j<8;j++) {
      const q=1-j/8, d=q*spread;
      const sx=X+dx*d,sy=Y+dy*d+.005*d*d;
      if(j>0)stroke(sx,sy,sx+dx*spread/8,sy+dy*spread/8+.01*d*spread/8,1,color,.36*j/8);
      spot(sx+3*random()-1.5,sy+3*random()-1.5,.65+random()*.95,color,.1+j*.09);
    }
    for(let j=0;j<3;j++) {
      const d=(random()-.52)*47;
      spot(X+dx*d+random()*6,Y+dy*d+random()*7, .6+random()**2*1.8,'#ffd59d',.42+random()*.48);
    }
    if(i%14===0)glint(X,Y,7+random()*11,'#ffe0ae');
  }
  for(let i=0;i<165;i++){
    const r=(random()-.5)*435, t=random();
    spot(540+r,1345+t*223,.57+random()*1.5,'#ff9280',.5*(1-t));
  }
  g.restore();

  const fade=g.createLinearGradient(0,1320,0,h);
  fade.addColorStop(0,'#160d2300'); fade.addColorStop(.34,'#170e23ad');
  fade.addColorStop(.64,'#150b20d7'); fade.addColorStop(1,'#0f0a1dad');
  g.fillStyle=fade; g.fillRect(0,1320,w,h-1320);

  function line(text,y,size,spacing,color,font='Song,"Songti SC","Noto Serif CJK SC",serif') {
    g.save();
    g.font=size+'px '+font; g.textBaseline='middle';
    g.fillStyle=color;g.textAlign='left';
    const chars=Array.from(text), widths=chars.map(char=>g.measureText(char).width);
    let x=540-(widths.reduce((a,b)=>a+b,0)+spacing*(chars.length-1))/2;
    if(text.endsWith('。'))x+=size*.24;
    g.shadowColor=y<1100?'#ff747b9c':'#100918';
    g.shadowBlur=y<1100?21:9;
    chars.forEach((letter,i)=>{g.fillText(letter,x,y);x+=widths[i]+spacing});
    g.restore();
  }
  line('2027',397,106,6,'#fff0c5','Georgia,"Times New Roman",serif');
  line(title,755,75,7,'#ffebc9');

  function locket(image,x,sx,sy,sw) {
    g.save();
    const y=937,r=73;
    glow(x,y,r*1.72,'#ffa17c',.24);
    spot(x,y,r+7,'#ffdfaa');
    spot(x,y,r+5,'#562f47');
    spot(x,y,r+2,'#ffdeb0');
    circle(x,y,r);g.clip();
    g.drawImage(image,sx,sy,sw,sw,x-r,y-r,r*2,r*2);
    g.restore();
  }
  // Use just the inner photograph within the rabbit's original profile ring.
  locket(bunny,430,58,59,343);
  locket(cat,650,30,30,1140);
  function miniature(x,y,s) {
    g.save();g.translate(x,y);g.scale(s,s);
    glow(0,0,39,'#ff7a70',.34);
    g.globalAlpha=1;
    g.fillStyle='#ffb59e';g.beginPath();g.moveTo(0,-7);
    g.bezierCurveTo(-10,-26,-36,-6,0,17);
    g.bezierCurveTo(36,-6,10,-26,0,-7);g.fill();
    g.restore();
  }
  miniature(540,936,1);
  g.save();
  for(const dir of [-1,1]){
    for(const [y,left,right] of [[937,203,335],[1786,104,206]]) {
      const a=540+dir*left,b=540+dir*right;
      const gold=g.createLinearGradient(a,0,b,0);
      gold.addColorStop(0,'#ffe7ae');gold.addColorStop(1,'#ffe7ae00');
      stroke(a,y,b,y,1.2,gold,.86);
      glint(a+dir*18,y,10,'#ffdf9e');
      spot(a+dir*35,y,2,'#ffe6ae',.9);
    }
  }
  g.restore();
  line(thanks,1560,51,3,'#ffeacb');
  line(wish,1655,51,3,'#ffeacb');
  line(name,1786,37,9,'#f8bc9f');
  return canvas.toDataURL('image/png');
};
