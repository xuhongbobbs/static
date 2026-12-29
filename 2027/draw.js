/* A transparent, self-contained writing layer. Input and callbacks use CSS pixels. */
(() => {
  'use strict';
  const PI2 = Math.PI * 2, random = Math.random;
  const sat = x => Math.max(0, Math.min(1, x));
  const colors = ['#ffad45','#ff8063','#ff477b','#ff8eb1','#ffe1a0'];
  let lights;
  function sprites() {
    return colors.map(c => {
      const s = document.createElement('canvas');
      s.width = s.height = 48;
      const g=s.getContext('2d'), fill=g.createRadialGradient(24,24,0,24,24,24);
      fill.addColorStop(0,'#fffffb'); fill.addColorStop(.085,'#fff6d9');
      fill.addColorStop(.17,c+'f6'); fill.addColorStop(.33,c+'6d');
      fill.addColorStop(.58,c+'28'); fill.addColorStop(1,c+'00');
      g.fillStyle=fill; g.fillRect(0,0,48,48);
      return s;
    });
  }

  // Trace passes through the same smoothed positions that ignite on release.
  function addPoint(line,x,y,now) {
    const i=line.pts.length, prev=line.pts[i-1];
    const d=prev?Math.hypot(x-prev.x,y-prev.y):0;
    if(prev && d<.4)return;
    line.length+=d;
    const hue=.5+.5*Math.sin(line.length*.016-1.7);
    const p={x,y,at:now,phase:random()*PI2,
      color:random()<.13?4:Math.round(hue*2+random()*.8),
      size:.74+random()*.55, ax:0,ay:0};
    if(i){
      const side=(random()<.5?-1:1)*(.65+random()*.78);
      // Spark drift is mostly normal to the pen, with some scatter along it.
      p.ax=-(y-prev.y)/d*side+random()*.6-.3;
      p.ay=(x-prev.x)/d*side+random()*.6-.3;
    }
    line.pts.push(p);
    line.left=Math.min(line.left,x);line.right=Math.max(line.right,x);
    line.top=Math.min(line.top,y);line.bottom=Math.max(line.bottom,y);
    line.dirty=true;
    // Bound the cost of long handwriting without truncating its beginning.
    if(line.pts.length>480){
      line.pts=line.pts.filter((_,j)=>j%2===0);
      line.step*=1.85;
    }
  }

  window.RibbonSky = class RibbonSky {
    constructor(canvas, options={}) {
      this.c=canvas;this.g=canvas.getContext('2d');
      this.tap=options.tap||(()=>{});this.drawn=options.drawn||(()=>{});
      this.gesture=null;this.lines=[];this.frame=0;this.timer=0;
      this.running=false;this.w=this.h=0;
      this.events={
        pointerdown:e=>this.down(e),pointermove:e=>this.move(e),
        pointerup:e=>this.up(e),
        pointercancel:e=>this.cancel(e),lostpointercapture:e=>this.cancel(e)
      };
      this.tick=()=>{
        this.frame=0;
        if(!this.running)return;
        const now=performance.now();
        this.clear();
        while(this.lines.length && now-this.lines[0].released>2950)this.lines.shift();
        let budget=780;
        for(let i=this.lines.length-1;i>=0;i--){
          const l=this.lines[i];
          this.paint(l,now,budget<l.pts.length);
          budget-=l.pts.length;
        }
        if(this.gesture?.line)this.paint(this.gesture.line,now,false);
        if(this.lines.length||this.gesture?.line)this.wake();
      };
    }
    resize() {
      const r=this.c.getBoundingClientRect();
      if(r.width<1||r.height<1)return;
      const d=Math.min(window.devicePixelRatio||1,2,Math.sqrt(1250000/(r.width*r.height)));
      if(this.w===r.width && this.h===r.height && d===this.dpr)return;
      if(this.w&&this.h){
        this.cancel();
        const sx=r.width/this.w,sy=r.height/this.h;
        for(const l of this.lines){
          for(const p of l.pts){p.x*=sx;p.y*=sy}
          l.left*=sx;l.right*=sx;l.top*=sy;l.bottom*=sy;l.dirty=true;
        }
      }
      this.w=r.width;this.h=r.height;this.dpr=d;
      this.unit=Math.min(1.52,Math.max(.8,Math.min(this.w,this.h*.62)/390));
      this.c.width=Math.round(this.w*d);this.c.height=Math.round(this.h*d);
      this.g.setTransform(this.c.width/this.w,0,0,this.c.height/this.h,0,0);
      this.g.globalCompositeOperation='lighter';
      this.g.lineJoin=this.g.lineCap='round';
    }
    start() {
      this.resize();
      if(this.running)return;
      this.running=true;
      if(!lights)lights=sprites();
      for(const name in this.events)this.c.addEventListener(name,this.events[name],{passive:false});
    }
    stop() {
      this.running=false;
      for(const name in this.events)this.c.removeEventListener(name,this.events[name]);
      this.cancel();cancelAnimationFrame(this.frame);this.frame=0;
      this.lines.length=0;this.clear();
    }
    clear(){this.g.clearRect(0,0,this.w,this.h)}
    wake(){if(this.running&&!this.frame)this.frame=requestAnimationFrame(this.tick)}
    cancel(e) {
      const s=this.gesture;
      if(!s || (e&&e.pointerId!==s.id))return;
      this.gesture=null;
      clearTimeout(this.timer);this.timer=0;
      if(this.c.hasPointerCapture?.(s.id))this.c.releasePointerCapture(s.id);
    }
    down(e) {
      if(!this.running||this.gesture||e.isPrimary===false||e.button!==0)return;
      this.resize();
      const r=this.c.getBoundingClientRect(), x=e.clientX-r.left,y=e.clientY-r.top;
      if(!this.w||x<0||y<0||x>this.w||y>this.h*.65)return;
      if(e.cancelable)e.preventDefault();
      const s=this.gesture={id:e.pointerId,x,y,left:r.left,top:r.top,
        at:performance.now(),held:false,line:null,tolerance:e.pointerType==='mouse'?4:7};
      try{this.c.setPointerCapture?.(s.id)}catch(_){}
      this.timer=setTimeout(()=>{
        if(this.gesture===s&&!s.line&&!s.held){
          s.held=true;this.tap(s.x,s.y,true);
        }
      },450);
    }
    move(e) {
      const s=this.gesture;
      if(!s||e.pointerId!==s.id||s.held)return;
      if(e.cancelable)e.preventDefault();
      const list=e.getCoalescedEvents?.();
      if(list?.length){
        for(const point of list){
          if(!this.gesture)return;
          this.sample(s,point);
        }
      }else this.sample(s,e);
    }
    sample(s,e) {
      let x=e.clientX-s.left,y=e.clientY-s.top;
      const h=this.h*.65, outside=x<0||x>this.w||y<0||y>h;
      if(outside&&!s.line){this.cancel();return}
      x=Math.min(this.w,Math.max(0,x));y=Math.min(h,Math.max(0,y));
      const now=performance.now();
      if(!s.line){
        if(Math.hypot(x-s.x,y-s.y)<s.tolerance)return;
        clearTimeout(this.timer);this.timer=0;
        s.line={pts:[],length:0,step:3.35*this.unit,dirty:true,
          top:s.y,bottom:s.y,left:s.x,right:s.x};
        addPoint(s.line,s.x,s.y,now);
      }
      const l=s.line,prev=l.pts[l.pts.length-1],dx=x-prev.x,dy=y-prev.y;
      const travel=Math.hypot(dx,dy),count=Math.floor(travel/l.step);
      for(let i=1;i<=count;i++){
        const f=i*l.step/travel;
        if(f>1)break;
        addPoint(l,prev.x+dx*f,prev.y+dy*f,now);
      }
      l.tip={x,y};
      this.wake();
      if(outside)this.release(s);
    }
    up(e) {
      const s=this.gesture;
      if(!s||e.pointerId!==s.id)return;
      if(e.cancelable)e.preventDefault();
      if(s.held){this.cancel();return}
      this.sample(s,e);
      if(!this.gesture)return;
      if(s.line)this.release(s);
      else {
        this.cancel();
        this.tap(s.x,s.y,performance.now()-s.at>=450);
      }
    }
    release(s) {
      const l=s.line,now=performance.now();
      addPoint(l,l.tip.x,l.tip.y,now);
      l.released=now;
      // Offset each point's ignition: a short fuse races back down the script.
      for(let i=0;i<l.pts.length;i++){
        const p=l.pts[i];
        p.wait=(1-i/l.pts.length)*Math.min(255,l.length*.56);
        p.span=1600+random()*810;
        p.v=(20+random()*34)*this.unit;
      }
      this.cancel();
      if(this.lines.length>=5)this.lines.shift();
      this.lines.push(l);
      this.wake();this.drawn();
    }
    glow(x,y,size,col,alpha) {
      if(alpha<.018||size<.25)return;
      const g=this.g;g.globalAlpha=Math.min(1,alpha);
      g.drawImage(lights[col],x-size*.5,y-size*.5,size,size);
    }
    thread(l,now,elapsed) {
      const g=this.g, pts=l.pts, last=pts[pts.length-1],u=this.unit;
      if(l.dirty){
        const path=l.path=new Path2D();
        path.moveTo(pts[0].x,pts[0].y);
        for(let i=1;i<pts.length-1;i++){
          const a=pts[i],b=pts[i+1];
          path.quadraticCurveTo(a.x,a.y,(a.x+b.x)/2,(a.y+b.y)/2);
        }
        path.lineTo(last.x,last.y);
        const grad=l.grad=g.createLinearGradient(l.left,l.top,l.right+.1,l.bottom+.1);
        grad.addColorStop(0,'#ffaf4e');grad.addColorStop(.34,'#ff5893');
        grad.addColorStop(.68,'#ffc374');grad.addColorStop(1,'#ff5387');
        l.dirty=false;
      }
      const a=elapsed<0?1:sat(1-elapsed/530)**2;
      g.strokeStyle=l.grad;
      g.lineWidth=u*11;g.globalAlpha=.085*a;g.stroke(l.path);
      g.lineWidth=u*5;g.globalAlpha=.23*a;g.stroke(l.path);
      g.strokeStyle='#ffddbc';g.lineWidth=u*1.35;g.globalAlpha=.94*a;g.stroke(l.path);
      if(elapsed<0){
        this.glow(l.tip.x,l.tip.y,44*u,2,.81);
        this.glow(l.tip.x,l.tip.y,21*u,4,1);
        // A fine travelling sparkle chases the pen.
        for(let i=0;i<pts.length;i+=3){
          const p=pts[i],age=(now-p.at)/940;
          const shimmer=.56+.38*Math.cos(i*.23-now*.006);
          this.glow(p.x,p.y,u*11,p.color,shimmer);
          if(age<1){
            const amp=u*15*Math.sin(age*2.9);
            this.glow(p.x+p.ax*amp,p.y+p.ay*amp+age*age*12*u,u*7*p.size,p.color,.92*(1-age));
          }
        }
      }
    }
    paint(l,now,light) {
      const t=l.released===undefined?-1:now-l.released;
      if(t<530)this.thread(l,now,t);
      if(t<0)return;
      const u=this.unit, g=this.g;
      for(let i=0;i<l.pts.length;i+=light?2:1){
        const p=l.pts[i],dt=t-p.wait;
        if(dt<0||dt>p.span)continue;
        const age=dt*.001, f=dt/p.span;
        const twinkle=.75+.25*Math.sin(p.phase+age*14);
        const a=sat((1-f)*2)*twinkle,flash= Math.exp(-age*8);
        const drift=Math.max(0,age-.66);
        const x=p.x+(Math.cos(p.phase)*2+1.8)*drift*u;
        const y=p.y+u*drift*drift*(8+3*p.ay);
        this.glow(x,y,u*p.size*(13+9*flash),p.color,a*(1.13+.38*flash));
        if(light)continue;
        if(i%3===0){
          this.glow(x,y,u*(20+20*flash),p.color,a*(.24+.45*flash));
          if(Math.sin(p.phase+age*7)>.91){
            const r=(4+5*flash)*p.size*u;
            g.strokeStyle='#ffe4be';g.lineWidth=.68*u;g.globalAlpha=.84*a;
            g.beginPath();g.moveTo(x-r,y);g.lineTo(x+r,y);
            g.moveTo(x,y-r);g.lineTo(x,y+r);g.stroke();
          }
        }
        const ember=sat(1-f*1.34);
        if(!ember)continue;
        const expansion=1-Math.exp(-3.3*age);
        const dx=expansion*p.v*p.ax,dy=expansion*p.v*p.ay;
        const gx=age*age*3*u,gy=age*age*30*u;
        const spark=a*ember;
        this.glow(p.x+dx+gx,p.y+dy+gy,8*p.size*u,p.color,spark);
        if(i%2===0){
          this.glow(p.x-dx*.64+gx,p.y-dy*.64+gy,7*u,4,spark*.92);
          this.glow(p.x+dx*.91+gx,p.y+dy*.91+gy*.78,5*u,p.color,spark*.7);
        }
      }
    }
  };
})();
