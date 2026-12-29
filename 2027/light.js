/* Transparent fireworks layer. Coordinates passed to shoot / bloom are CSS pixels. */
(() => {
  "use strict";
  const tau = Math.PI * 2, rnd = Math.random;
  const between = (a,b) => a + (b-a)*rnd();
  const clamp = x => Math.max(0, Math.min(1,x));
  const ink = ["#ffb04d", "#ff407e", "#ff92a4", "#cf8aff", "#ffe6a5"];
  const palettes = [[0,4,2],[1,2,4],[3,2,0],[2,0,1],[4,0,3]];

  // Equally spaced points keep the notch and tip of the shell from burning white.
  const path = [];
  let length = 0;
  for(let i=0;i<=720;i++) {
    const a=tau*i/720, x=Math.sin(a)**3;
    const y=(-13*Math.cos(a)+5*Math.cos(2*a)+2*Math.cos(3*a)+Math.cos(4*a)-2.55)/16;
    if(i) length+=Math.hypot(x-path[i-1].x,y-path[i-1].y);
    path.push({x,y,s:length});
  }
  const heartPoint = u=>{
    let l=0, r=path.length-1, s=u*length;
    while(l+1<r) {const m=(r+l)>>1; if(path[m].s<s)l=m;else r=m}
    const a=path[l],b=path[r],k=(s-a.s)/(b.s-a.s);
    return [a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k];
  };

  // Bake the falloff once. No shadowBlur or gradients in the frame loop.
  const atlas=ink.map(color=>{
    const c=document.createElement("canvas");c.width=c.height=64;
    const g=c.getContext("2d"), fill=g.createRadialGradient(32,32,0,32,32,32);
    fill.addColorStop(0,"#ffffef");fill.addColorStop(.066,"#fff5e6");
    fill.addColorStop(.14,color+"ee");fill.addColorStop(.28,color+"84");
    fill.addColorStop(.53,color+"2f");fill.addColorStop(1,color+"00");
    g.fillStyle=fill;g.fillRect(0,0,64,64);return c;
  });
  const haze=ink.map(color=>{
    const c=document.createElement("canvas");c.width=c.height=96;
    const g=c.getContext("2d"),fill=g.createRadialGradient(48,48,0,48,48,48);
    fill.addColorStop(0,color+"a0");fill.addColorStop(.46,color+"65");fill.addColorStop(1,color+"00");
    g.fillStyle=fill;g.fillRect(0,0,96,96);return c;
  });

  window.Fireworks = class Fireworks {
    constructor(canvas){
      this.canvas=canvas;this.g=canvas.getContext("2d");
      this.active=false;this.id=0;this.turn=0;this.stars=[];
      this.afterglow=Array.from({length:226},(_,i)=>{
        const [x,y]=heartPoint((i+rnd()*.75)/226);
        const offset=(rnd()-.5)*(i%4===0?.16:.042);
        return [x*(1+offset),y*(1+offset),rnd()*tau,between(.82,1.24),i%5===0?4:i%3===0?2:1];
      });
      for(let i=0;i<68;i++)this.stars.push([rnd(),rnd()*.46,between(1.3,3.7),rnd()*tau,between(.5,2.3)]);
      this.loop=tm=>{
        if(!this.active)return;
        this.id=requestAnimationFrame(this.loop);
        if(!this.w||!this.h)return;
        // Idle skies only need a slow twinkle.
        const idle=!this.rockets.length&&!this.shells.length&&!this.queue.length;
        if(tm-this.last<(idle?65:14))return;
        this.last=tm;this.render(tm);
      };
      this.reset();this.resize();
    }
    reset(){this.rockets=[];this.shells=[];this.queue=[];this.last=-1e4;this.heartAt=0;this.redrawAt=0}
    keepHeart(motion){
      this.heartAt=performance.now()+1760;
      this.still=!motion;
    }
    clearForDrawing(){
      if(this.heartAt)this.redrawAt=performance.now()+3380;
    }
    starlight(tm){
      const elapsed=tm-Math.max(this.heartAt,this.redrawAt);
      if(!this.heartAt||elapsed<0)return;
      const fade=clamp(elapsed/1020),k=this.still?0:tm*.001;
      const cx=this.w*.5,cy=this.h*.196,r=this.scale*(.267+.0028*Math.sin(k*1.54)+.05*(1-fade));
      const g=this.g;
      g.globalAlpha=fade*.19;
      g.drawImage(haze[1],cx-r*1.56,cy-r*1.56,r*3.12,r*3.12);
      for(const [dx,dy,p,v,c] of this.afterglow){
        const x=cx+dx*r,y=cy+dy*r;
        const flicker=.72+.27*Math.sin(k*2.4*v+p);
        const a=fade*flicker;
        this.light(x,y,22*this.dot*v,c,.21*a);
        this.light(x,y,8.5*this.dot*v,c,a);
        const shine=Math.pow(Math.max(0,Math.cos(p*3+k*v*1.33)),48);
        if(shine>.12){
          this.light(x,y,15*this.dot,4,shine*a);
          const size=(3+4*shine)*this.dot;
          g.strokeStyle='#ffe9b8';g.lineWidth=.62*this.dot;g.globalAlpha=shine*a;
          g.beginPath();g.moveTo(x-size*.6,y);g.lineTo(x+size*.6,y);
          g.moveTo(x,y-size);g.lineTo(x,y+size);g.stroke();
        }
      }
      g.save();
      g.font=(this.scale*.086)+'px Georgia, "Times New Roman", serif';
      g.textAlign='center';g.textBaseline='middle';
      g.shadowColor='#ff7f5d';g.shadowBlur=9*this.dot;
      g.globalAlpha=.94*fade;g.fillStyle='#ffe8bc';
      for(let i=0;i<4;i++)g.fillText('2027'[i],cx+(i-1.5)*this.scale*.05,cy-r*.06);
      g.restore();
    }
    resize(){
      const box=this.canvas.getBoundingClientRect();
      const w=box.width,h=box.height;
      if(!w||!h)return;
      // Bound the backing store on dense mobile displays.
      const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(1450000/(w*h)));
      if(w===this.w&&h===this.h&&ratio===this.dpr)return;
      if(this.w&&this.h){
        // Mobile URL bars can resize the viewport while the show is running.
        const sx=w/this.w,sy=h/this.h,k=Math.min(w,h*.56)/this.scale;
        for(const o of this.rockets){o.x*=sx;o.y*=sy;o.from*=sx;o.bend*=k}
        for(const o of this.shells){
          o.x*=sx;o.y*=sy;o.r*=k;o.g*=k;
          for(const p of o.pts){p.dx*=k;p.dy*=k}
        }
      }
      this.w=w;this.h=h;this.dpr=ratio;
      this.scale=Math.min(w,h*.56);this.dot=Math.min(1.6,Math.max(.8,this.scale/390));
      this.canvas.width=Math.round(w*ratio);this.canvas.height=Math.round(h*ratio);
      this.g.setTransform(this.canvas.width/w,0,0,this.canvas.height/h,0,0);
      this.g.globalCompositeOperation="lighter";this.g.lineCap="round";
      this.last=-1e4;
    }
    start(){
      this.resize();
      if(this.active)return;
      this.active=true;
      this.id=requestAnimationFrame(this.loop);
    }
    stop(){
      cancelAnimationFrame(this.id);this.active=false;this.reset();
      this.onSilence?.();
      this.g.clearRect(0,0,this.w||0,this.h||0);
    }
    shoot(x,y,heart=false){
      this.start();
      if(!this.w||!this.h)return;
      this.launch(x,y,heart?1:0,heart?.331:between(.155,.244),this.turn++%5,performance.now(),heart?820:between(530,730));
    }
    bloom(x,y,heart=false){
      this.start();
      if(!this.w||!this.h)return;
      this.explode(x,y,heart?1:0,heart?.331:between(.155,.244),this.turn++%5,performance.now());
    }
    finale(){
      this.start();this.reset();
      // Launch time, end position, family (0 peony, 1 heart, 2 willow),
      // radius, palette, ascent time. The double heart opens at 3.95 s.
      this.cue=performance.now();
      this.queue=[
        [   0,.50,.235,2,.255,0,620],
        [ 490,.23,.340,0,.184,1,640],
        [ 660,.77,.305,0,.177,3,680],
        [1340,.53,.186,0,.220,2,760],
        [1630,.16,.202,0,.123,0,740],
        [1830,.86,.242,0,.125,4,690],
        [2080,.37,.405,2,.146,0,550],
        [2230,.66,.395,0,.136,1,560],
        [2880,.50,.248,1,.416,1,1070],
        [5670,.19,.376,0,.165,0,580],
        [5790,.82,.356,0,.159,1,600],
        [6050,.30,.165,0,.167,3,770],
        [6190,.71,.175,0,.193,2,740],
        [6340,.50,.275,2,.283,0,790],
        [6880,.10,.299,0,.102,1,580],
        [6980,.91,.310,0,.101,0,590]
      ];
      // The same clock drives the audio scheduler and visual timeline.
      for(const [dt,x,y,type,radius,pal,delay] of this.queue)
        this.onPlan?.({x:x*this.w,y:y*this.h,type,radius,pal,at:this.cue+dt+delay});
    }
    launch(x,y,type,radius,pal,at,delay){
      if(this.rockets.length>=8)this.rockets.shift();
      this.onPlan?.({x,y,type,radius,pal,at:at+delay});
      this.rockets.push({x,y,type,radius,pal,at,delay,
        from:this.w*(x<this.w*.5?.24:.76)+(x-this.w*.5)*.12, bend:between(-1,1)*this.scale*.05});
    }
    explode(x,y,type,radius,pal,at,frameTime=at){
      const s=this.scale, r=radius*s, colors=palettes[pal], heart=type===1, willow=type===2;
      const big=heart&&radius>.39, life=big?2.83:heart?2.45:willow?2.28:1.77;
      const pts=[];
      const point=(dx,dy,color,start,base,weight,speed,tails)=>{
        pts.push({dx:r*dx,dy:r*dy,col:color,wait:start,
          span:base*between(.78,1.02),size:weight*between(.69,1.28)*this.dot,
          drag:speed,phase:rnd()*tau,tail:tails});
      };
      if(heart){
        for(let j=0;j<2;j++){
          const n=(big?129:97)-23*j;
          for(let i=0;i<n;i++){
            const [hx,hy]=heartPoint((i+rnd()*.65)/n);
            const d=(j?.729:1)*between(.98,1.016);
            const col=j?(i%3===0?4:0):(i%4===0?2:1);
            const delay=j*.17+between(0,.05);
            point(hx*d,hy*d,col,delay,life-.23*j,13.1,between(2.88,3.06),i%2===0);
            if(i%2===0)point(hx*d*between(.94,1.09),hy*d*between(.94,1.09),col,
              delay+.065,life*.93,6,between(2.1,2.65),false);
          }
        }
      } else {
        const n=Math.round((willow?110:94)*Math.min(1.1,radius/.20));
        for(let i=0;i<n;i++){
          const a=(i+between(-.33,.33))/n*tau;
          const outer=i%4!==0;
          const z=outer?between(.68,1.06):between(.23,.61);
          const col=outer?(rnd()<.8?colors[0]:colors[1]):colors[2];
          point(z*Math.cos(a),z*Math.sin(a),col,rnd()*.068,life*between(.8,1),
                outer?11:8,between(2.1,3.5),willow||i%2===0);
        }
        for(let i=0;i<n*.55;i++){
          const a=rnd()*tau, z=between(.4,1.12);
          point(z*Math.cos(a),z*Math.sin(a),colors[i%2],rnd()*.1,life*between(.48,.89),5,between(1.4,3),false);
        }
      }
      if(this.shells.length>=8)this.shells.shift();
      this.shells.push({x,y,type,at,colors,life,r,pts,
        g:s*(heart?.019:willow?.043:.032),spark:between(0,20)});
      // Sound belongs to the first frame of the burst, not the launch.
      // A background tab may resume halfway through a shell's lifetime.
      if(frameTime-at<450)this.onBurst?.({x,y,type,radius,pal,at});
    }
    light(x,y,size,col,a){
      if(a<.012||size<.3)return;
      const g=this.g;g.globalAlpha=Math.min(a,1);
      g.drawImage(atlas[col],x-size*.5,y-size*.5,size,size);
    }
    trail(o,u,side){
      const a=1-u;
      const x=o.x+(o.from-o.x)*a+Math.sin(Math.PI*u)*(o.bend+side*this.scale*.065*Math.cos(u*5.5));
      return [x,o.y+(this.h*.558-o.y)*Math.pow(a,1.48)];
    }
    comet(o,t,side){
      const k=t/o.delay, col=side<0?0:palettes[o.pal][0],g=this.g;
      const [x,y]=this.trail(o,k,side);
      let px=x,py=y;
      for(let n=1;n<=15;n++){
        const v=k-n*13/o.delay;if(v<0)break;
        const [qx,qy]=this.trail(o,v,side);
        g.strokeStyle=ink[col];g.globalAlpha=(1-n/16)**2;
        g.lineWidth=this.dot*(1.8-n*.082);
        g.beginPath();g.moveTo(px,py);g.lineTo(qx,qy);g.stroke();
        this.light(qx+Math.sin(v*97)*n*.27,qy,8*this.dot,col,.72*(1-n/16));
        px=qx;py=qy;
      }
      this.light(x,y,45*this.dot,col,.45);this.light(x,y,20*this.dot,4,1);
    }
    reflect(o,t,a){
      const g=this.g,s=this.scale;
      const spread=Math.min(o.r*.73,s*.22), strength=a*(.64+.36*Math.exp(-3*t));
      g.globalAlpha=.42*strength;
      g.drawImage(haze[o.colors[0]],o.x-spread*.54,this.h*.559,spread*1.08,this.h*.10);
      g.fillStyle=ink[o.colors[0]];
      for(let i=0;i<54;i++){
        const p=(i+.25)/54, z=t*3+o.spark+i*16.1;
        const x=o.x+spread*(.31*Math.sin(z*.53)+.36*Math.sin(z*1.4))*p;
        const width=spread*(.07+.67*(1-p))*(.65+.45*Math.cos(z));
        g.globalAlpha=.75*strength*(1-p)*(.74+.23*Math.cos(z*1.77));
        g.fillRect(x-width*.5,this.h*(.578+p*.09)+Math.sin(z)*1.6,width,this.dot*rippleWidth(i)*1.4);
      }
    }
    flower(o,t){
      const g=this.g, heart=o.type===1, willow=o.type===2;
      const envelope=clamp((o.life-t)/1.05);
      g.save();g.beginPath();g.rect(0,this.h*.55,this.w*.31,this.h*.11);g.rect(this.w*.67,this.h*.55,this.w*.33,this.h*.11);g.clip();this.reflect(o,t,envelope);g.restore();
      const flash=Math.exp(-7.2*t);
      g.globalAlpha=.17*envelope+.43*flash;
      g.drawImage(haze[o.colors[0]],o.x-o.r*1.65,o.y-o.r*1.65,o.r*3.3,o.r*3.3);
      this.light(o.x,o.y,o.r*1.6,4,flash);
      this.light(o.x,o.y,51*this.dot,4,flash);
      const fade=heart?clamp((1.03-t)*1.7):1;
      const glare=heart?1:.75;
      for(const p of o.pts){
        const age=t-p.wait;if(age<=0||age>=p.span)continue;
        const f=age/p.span;
        const e=Math.exp(-p.drag*age);
        const x=o.x+p.dx*(1-e)+this.dot*2*age*age;
        const y=o.y+p.dy*(1-e)+o.g*age*age;
        const flicker=.79+.21*Math.sin(17*age+p.phase);
        const a=clamp((1-f)*2.4)*flicker;
        const size=p.size*(1.05-.43*f*f);
        if(p.tail){
          // Intermittent incandescent dust traces the earlier trajectory.
          const delta=Math.min(age*.88,heart?.075+.07*age:willow?.171+.22*age:.147+.11*age);
          const tail=e*(Math.exp(p.drag*delta)-1);
          const dx=-p.dx*tail,dy=-p.dy*tail-o.g*delta*(2*age-delta);
          if(fade>0){
            g.strokeStyle=ink[p.col];g.lineWidth=.85*this.dot;
            g.globalAlpha=.65*a*fade;
            const mx=x+dx*.47,my=y+dy*.47-o.g*delta*delta*.7;
            g.beginPath();g.moveTo(x,y);g.lineTo(mx,my);g.stroke();
            g.globalAlpha=.28*a*fade;
            g.beginPath();g.moveTo(mx,my);g.lineTo(x+dx,y+dy);g.stroke();
            if(willow) this.light(mx,my,size*.7,p.col,a*.75);
          }
          const spark=.48+.42*Math.cos(p.phase+age*6);
          this.light(x+dx*spark,y+dy*spark,size*.58,p.col,a*.9);
          this.light(x+dx*1.14+2*Math.sin(p.phase),y+dy*1.14,size*.51,p.col,a*.68);
        }
        if(p.size>9*this.dot)this.light(x,y,size*2.18,p.col,a*.27*glare);
        this.light(x,y,size,p.col,a*1.15);
        // Rare lens-like spikes at the tips rather than outlines on the shell.
        const glint=Math.sin(p.phase*6+age*8.1);
        if(glint>.965&&p.size>10*this.dot){
          const r=size*.67;
          g.strokeStyle="#fff4ce";g.globalAlpha=a*(glint-.965)*20;
          g.lineWidth=.65*this.dot;g.beginPath();g.moveTo(x-r*.58,y);g.lineTo(x+r*.58,y);
          g.moveTo(x,y-r);g.lineTo(x,y+r);g.stroke();
        }
      }
    }
    render(tm){
      const g=this.g;
      g.clearRect(0,0,this.w,this.h);
      for(const s of this.stars){
        this.light(s[0]*this.w,s[1]*this.h,s[2]*this.dot,4,.4+.31*Math.sin(s[3]+tm*.001*s[4]));
      }
      if(this.heartAt)this.starlight(tm);
      while(this.queue.length&&tm-this.cue>=this.queue[0][0]){
        const [dt,x,y,type,r,pal,duration]=this.queue.shift();
        this.launch(x*this.w,y*this.h,type,r,pal,this.cue+dt,duration);
      }
      for(let i=this.rockets.length-1;i>=0;i--){
        const o=this.rockets[i],t=tm-o.at;
        if(t<0)continue;
        if(t>=o.delay){
          this.rockets.splice(i,1);
          if(t<o.delay+2800)this.explode(o.x,o.y,o.type,o.radius,o.pal,o.at+o.delay,tm);
        } else if(o.type===1){
          this.comet(o,t,-1);this.comet(o,t,1);
        }else this.comet(o,t,0);
      }
      for(let i=this.shells.length-1;i>=0;i--){
        const o=this.shells[i], age=(tm-o.at)*.001;
        if(age>=o.life)this.shells.splice(i,1);
        else this.flower(o,age);
      }
      g.globalAlpha=1;
    }
  };
  function rippleWidth(i){return .52+.45*Math.sin(i*57)**2}
})();
