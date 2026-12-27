import { TILE, getLevel, parseLevel } from "./levels.js";
import { InputManager } from "./input.js";
import { SKINS } from "./storage.js";

export const GRAVITY = {
  down:{x:0,y:1,arrow:"↓",color:"#25d9ff"},
  up:{x:0,y:-1,arrow:"↑",color:"#a66bff"},
  left:{x:-1,y:0,arrow:"←",color:"#ff5c7a"},
  right:{x:1,y:0,arrow:"→",color:"#ffc94d"}
};

const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

export class Game {
  constructor(canvas, save, audio, callbacks={}) {
    this.canvas=canvas;
    this.ctx=canvas.getContext("2d");
    this.save=save;
    this.audio=audio;
    this.callbacks=callbacks;
    this.state="menu";
    this.selectedGravity="down";
    this.particles=[];
    this.lastTime=0;
    this.raf=null;
    this.shake=0;
    this.view={scale:1,ox:0,oy:0,w:960,h:576};

    this.input=new InputManager(canvas,{
      onPaintStart:(x,y)=>this.paintAt(x,y,true),
      onPaintMove:(x,y)=>this.paintAt(x,y,false),
      onPaintEnd:()=>this.endStroke(),
      onJump:()=>this.queueJump(),
      onPause:()=>this.callbacks.onPause?.(),
      onRestart:()=>{ if(this.state==="playing") this.restart(); },
      onUndo:()=>this.undo(),
      onSelectGravity:g=>this.setGravity(g)
    });

    addEventListener("resize",()=>this.resize());
    this.resize();
    this.loop=this.loop.bind(this);
    this.raf=requestAnimationFrame(this.loop);
  }

  resize() {
    const dpr=Math.min(devicePixelRatio||1,2);
    this.canvas.width=innerWidth*dpr;
    this.canvas.height=innerHeight*dpr;
    this.dpr=dpr;
    const top=innerWidth<=760?86:96;
    const bottom=innerWidth<=760?150:178;
    const availableH=Math.max(260,innerHeight-top-bottom);
    this.view.scale=Math.min(innerWidth/960,availableH/576);
    this.view.ox=(innerWidth-960*this.view.scale)/2;
    this.view.oy=top+(availableH-576*this.view.scale)/2;
  }

  setSave(save){ this.save=save; }
  setGravity(gravity){
    this.selectedGravity=gravity;
    this.callbacks.onGravityChange?.(gravity);
  }

  startLevel(id,challenge=false){
    this.level=getLevel(id);
    this.challenge=challenge;
    this.data=parseLevel(this.level);
    this.paint=new Map(this.data.prePaint);
    this.history=[];
    this.currentStroke=null;
    this.ink=this.level.ink;
    this.maxInk=this.level.ink;
    this.time=0;
    this.strokes=0;
    this.starsCollected=0;
    this.hasKey=false;
    this.deathsThisRun=0;
    this.player={
      x:this.data.player.x,y:this.data.player.y,vx:0,vy:0,
      size:34,gravity:"down",grounded:false,face:1,angle:0,
      coyote:0,jumpBuffer:0,deadTimer:0
    };
    this.spawn={...this.data.player};
    this.state="playing";
    this.particles=[];
    this.callbacks.onLevelStart?.(this.level,challenge);
    this.emitHud();
  }

  restart(){ if(this.level) this.startLevel(this.level.id,this.challenge); }
  pause(){ if(this.state==="playing") this.state="paused"; }
  resume(){ if(this.state==="paused") this.state="playing"; }
  stop(){ this.state="menu"; }

  queueJump(){ if(this.player) this.player.jumpBuffer=0.13; }

  screenToWorld(x,y){
    return {
      x:(x-this.view.ox)/this.view.scale,
      y:(y-this.view.oy)/this.view.scale
    };
  }

  paintAt(clientX,clientY,isStart){
    if(this.state!=="playing") return;
    const p=this.screenToWorld(clientX,clientY);
    const tx=Math.floor(p.x/TILE), ty=Math.floor(p.y/TILE);
    if(tx<0||ty<0||tx>=this.data.width||ty>=this.data.height) return;
    const key=`${tx},${ty}`;
    if(this.data.walls.has(key)) return;

    if(isStart){
      this.currentStroke=new Map();
      this.strokes++;
      this.save.stats.brushStrokes++;
    }
    if(!this.currentStroke) this.currentStroke=new Map();
    if(this.currentStroke.has(key)) return;

    const previous=this.paint.get(key)||null;
    const next=this.selectedGravity==="erase"?null:this.selectedGravity;
    if(previous===next) return;

    const cost=next?4:1;
    if(this.ink<cost){
      this.callbacks.onToast?.("Plus assez d'encre. Cherche une fontaine.");
      return;
    }
    this.ink-=cost;
    this.save.stats.inkUsed+=cost;
    this.currentStroke.set(key,previous);
    if(next) this.paint.set(key,next); else this.paint.delete(key);
    this.audio.paint(this.selectedGravity);
    this.spawnParticles(tx*TILE+24,ty*TILE+24,next?GRAVITY[next].color:"#ffffff",5,90);
    this.emitHud();
  }

  endStroke(){
    if(this.currentStroke?.size) this.history.push(this.currentStroke);
    this.currentStroke=null;
  }

  undo(){
    if(this.state!=="playing") return;
    const stroke=this.history.pop();
    if(!stroke){ this.callbacks.onToast?.("Rien à effacer."); return; }
    for(const [key,previous] of stroke){
      if(previous) this.paint.set(key,previous); else this.paint.delete(key);
      this.ink=Math.min(this.maxInk,this.ink+3);
    }
    this.audio.click();
    this.emitHud();
  }

  gravityAt(entity){
    const tx=Math.floor(entity.x/TILE), ty=Math.floor(entity.y/TILE);
    return this.paint.get(`${tx},${ty}`)||entity.gravity||"down";
  }

  solidAt(tx,ty){
    const key=`${tx},${ty}`;
    if(this.data.walls.has(key)) return true;
    if(this.data.doors.some(d=>!d.open&&d.tx===tx&&d.ty===ty)) return true;
    if(this.data.lockedDoors.some(d=>!d.open&&d.tx===tx&&d.ty===ty)) return true;
    return false;
  }

  moveEntity(e,dt){
    e.x+=e.vx*dt;
    this.collide(e,"x");
    e.y+=e.vy*dt;
    e.grounded=false;
    this.collide(e,"y");
  }

  collide(e,axis){
    const half=e.size/2;
    const minTx=Math.floor((e.x-half)/TILE), maxTx=Math.floor((e.x+half-0.01)/TILE);
    const minTy=Math.floor((e.y-half)/TILE), maxTy=Math.floor((e.y+half-0.01)/TILE);
    for(let ty=minTy;ty<=maxTy;ty++){
      for(let tx=minTx;tx<=maxTx;tx++){
        if(!this.solidAt(tx,ty)) continue;
        const left=tx*TILE,right=left+TILE,top=ty*TILE,bottom=top+TILE;
        if(e.x+half<=left||e.x-half>=right||e.y+half<=top||e.y-half>=bottom) continue;
        const g=GRAVITY[e.gravity];
        if(axis==="x"){
          if(e.vx>0) e.x=left-half; else if(e.vx<0) e.x=right+half;
          if(g.x!==0 && Math.sign(e.vx)===g.x) e.grounded=true;
          e.hitWall=true;
          e.vx=0;
        }else{
          if(e.vy>0) e.y=top-half; else if(e.vy<0) e.y=bottom+half;
          if(g.y!==0 && Math.sign(e.vy)===g.y) e.grounded=true;
          e.hitWall=true;
          e.vy=0;
        }
      }
    }
  }

  updatePlayer(dt){
    const p=this.player;
    if(p.deadTimer>0){
      p.deadTimer-=dt;
      if(p.deadTimer<=0) this.respawn();
      return;
    }
    const newGravity=this.gravityAt(p);
    if(newGravity!==p.gravity){
      p.gravity=newGravity;
      this.spawnParticles(p.x,p.y,GRAVITY[newGravity].color,14,170);
      this.audio.tone?.({frequency:440,endFrequency:760,duration:0.14,type:"sine",volume:0.07});
    }
    const g=GRAVITY[p.gravity];
    const axis=this.input.horizontalAxis();
    const speed=285;
    const accel=p.grounded?2600:1700;

    if(g.y!==0){
      p.vx+=clamp(axis*speed-p.vx,-accel*dt,accel*dt);
      if(axis) p.face=axis;
    }else{
      p.vy+=clamp(axis*speed-p.vy,-accel*dt,accel*dt);
      if(axis) p.face=axis;
    }

    p.vx+=g.x*1550*dt;
    p.vy+=g.y*1550*dt;
    p.vx=clamp(p.vx,-620,620);
    p.vy=clamp(p.vy,-620,620);

    if(p.grounded) p.coyote=0.11; else p.coyote-=dt;
    p.jumpBuffer-=dt;
    if(p.jumpBuffer>0 && p.coyote>0){
      p.vx-=g.x*560;
      p.vy-=g.y*560;
      p.jumpBuffer=0;
      p.coyote=0;
      p.grounded=false;
      this.audio.jump();
      this.spawnParticles(p.x,p.y,this.skin().trail,10,130);
    }

    const wasGrounded=p.grounded;
    const fallSpeed=Math.abs(p.vx*g.x+p.vy*g.y);
    this.moveEntity(p,dt);
    if(!wasGrounded&&p.grounded&&fallSpeed>260) this.audio.land();

    const targetAngle=Math.atan2(g.y,g.x)-Math.PI/2;
    let diff=targetAngle-p.angle;
    while(diff>Math.PI)diff-=Math.PI*2;
    while(diff<-Math.PI)diff+=Math.PI*2;
    p.angle+=diff*Math.min(1,dt*12);

    if(Math.random()<0.45 && !this.save.settings.reduceParticles){
      this.particles.push({x:p.x,y:p.y,vx:-p.vx*0.08,vy:-p.vy*0.08,life:0.45,max:0.45,size:4,color:this.skin().trail});
    }
    this.checkInteractions();
  }

  updateObjects(dt){
    for(const crate of this.data.crates){
      crate.gravity=this.gravityAt(crate);
      const g=GRAVITY[crate.gravity];
      crate.vx+=g.x*1450*dt;
      crate.vy+=g.y*1450*dt;
      if(g.y!==0) crate.vx*=Math.pow(0.001,dt); else crate.vy*=Math.pow(0.001,dt);
      crate.vx=clamp(crate.vx,-560,560);
      crate.vy=clamp(crate.vy,-560,560);
      crate.hitWall=false;
      this.moveEntity(crate,dt);
      this.pushPlayer(crate);
    }

    for(const enemy of this.data.enemies){
      if(!enemy.alive) continue;
      enemy.gravity=this.gravityAt(enemy);
      const g=GRAVITY[enemy.gravity];
      enemy.vx+=g.x*1450*dt;
      enemy.vy+=g.y*1450*dt;
      if(g.y!==0) enemy.vx=enemy.dir*105; else enemy.vy=enemy.dir*105;
      enemy.hitWall=false;
      this.moveEntity(enemy,dt);
      if(enemy.hitWall) enemy.dir*=-1;
      if(this.tileAt(enemy.x,enemy.y,"spikes")) this.killEnemy(enemy);
      if(dist(enemy,this.player)<34) this.killPlayer("Le gardien t'a attrapé.");
    }
  }

  pushPlayer(crate){
    const p=this.player;
    const dx=p.x-crate.x, dy=p.y-crate.y;
    const overlap=(p.size+crate.size)/2-Math.max(Math.abs(dx),Math.abs(dy));
    if(overlap<=0) return;
    if(Math.abs(dx)>Math.abs(dy)) p.x+=Math.sign(dx||1)*overlap;
    else p.y+=Math.sign(dy||1)*overlap;
  }

  tileAt(x,y,type){
    return this.data[type].has(`${Math.floor(x/TILE)},${Math.floor(y/TILE)}`);
  }

  checkInteractions(){
    const p=this.player;
    if(this.tileAt(p.x,p.y,"spikes")) return this.killPlayer("Aïe, les pics.");

    for(const star of this.data.stars){
      if(!star.taken&&dist(p,star)<36){
        star.taken=true;
        this.starsCollected++;
        this.save.stats.starsCollected++;
        this.audio.star();
        this.spawnParticles(star.x,star.y,"#ffc94d",22,220);
        this.callbacks.onToast?.("Étoile récupérée ★");
      }
    }
    for(const key of this.data.keys){
      if(!key.taken&&dist(p,key)<38){
        key.taken=true;
        this.hasKey=true;
        this.audio.key();
        this.callbacks.onToast?.("Clé récupérée. Touche la porte dorée.");
      }
    }
    for(const fountain of this.data.fountains){
      if(dist(p,fountain)<44&&this.ink<this.maxInk){
        this.ink=this.maxInk;
        this.audio.fountain();
        this.callbacks.onToast?.("Encre rechargée.");
        this.spawnParticles(fountain.x,fountain.y,"#25d9ff",24,190);
      }
    }
    if(this.hasKey){
      for(const door of this.data.lockedDoors){
        if(!door.open&&dist(p,door)<58){
          door.open=true;
          this.hasKey=false;
          this.audio.door();
          this.callbacks.onToast?.("Porte déverrouillée.");
        }
      }
    }
    if(dist(p,this.data.goal)<42) this.completeLevel();
  }

  updateSwitches(){
    let changed=false;
    for(const sw of this.data.switches){
      const pressed=dist(this.player,sw)<42||this.data.crates.some(c=>dist(c,sw)<44);
      if(pressed!==sw.pressed){ sw.pressed=pressed; changed=true; }
    }
    if(this.data.switches.length){
      const open=this.data.switches.every(s=>s.pressed);
      for(const door of this.data.doors){
        if(door.open!==open){ door.open=open; changed=true; }
      }
      if(changed&&open){ this.audio.door(); this.callbacks.onToast?.("La porte s'ouvre."); }
      else if(changed) this.audio.switchOn();
    }
  }

  killEnemy(enemy){
    enemy.alive=false;
    this.spawnParticles(enemy.x,enemy.y,"#ff5c7a",28,260);
    this.audio.death();
  }

  killPlayer(message){
    if(this.player.deadTimer>0) return;
    this.player.deadTimer=0.75;
    this.deathsThisRun++;
    this.save.stats.deaths++;
    this.shake=12;
    this.audio.death();
    if(this.save.settings.vibration) navigator.vibrate?.(90);
    this.spawnParticles(this.player.x,this.player.y,this.skin().color,34,300);
    this.callbacks.onToast?.(message);
  }

  respawn(){
    Object.assign(this.player,{
      x:this.spawn.x,y:this.spawn.y,vx:0,vy:0,gravity:"down",deadTimer:0
    });
  }

  completeLevel(){
    if(this.state!=="playing") return;
    this.state="complete";
    this.audio.win();
    this.spawnParticles(this.data.goal.x,this.data.goal.y,"#ffc94d",60,340);
    const rating=clamp(Math.max(1,this.starsCollected),1,3);
    this.callbacks.onComplete?.({
      level:this.level,
      challenge:this.challenge,
      time:this.time,
      strokes:this.strokes,
      stars:rating,
      collected:this.starsCollected,
      totalStars:this.data.stars.length,
      deaths:this.deathsThisRun,
      inkLeft:Math.round(this.ink)
    });
  }

  skin(){
    return SKINS.find(s=>s.id===this.save.selectedSkin)||SKINS[0];
  }

  spawnParticles(x,y,color,count,speed){
    if(this.save.settings.reduceParticles) count=Math.ceil(count/3);
    for(let i=0;i<count;i++){
      const a=Math.random()*Math.PI*2;
      const v=(0.25+Math.random()*0.75)*speed;
      this.particles.push({
        x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,
        life:0.45+Math.random()*0.5,max:0.9,
        size:2+Math.random()*5,color
      });
    }
  }

  updateParticles(dt){
    for(const p of this.particles){
      p.life-=dt;
      p.x+=p.vx*dt;
      p.y+=p.vy*dt;
      p.vx*=Math.pow(0.08,dt);
      p.vy*=Math.pow(0.08,dt);
    }
    this.particles=this.particles.filter(p=>p.life>0);
  }

  emitHud(){
    if(!this.level) return;
    this.callbacks.onHud?.({
      level:this.level,
      time:this.time,
      remaining:this.challenge?Math.max(0,this.level.parTime*1.5-this.time):null,
      ink:this.ink,
      maxInk:this.maxInk,
      stars:this.starsCollected,
      totalStars:this.data.stars.length,
      hasKey:this.hasKey
    });
  }

  loop(timestamp){
    const dt=Math.min(0.033,(timestamp-this.lastTime)/1000||0);
    this.lastTime=timestamp;
    if(this.state==="playing"){
      this.time+=dt;
      this.save.stats.playTime+=dt;
      this.updatePlayer(dt);
      this.updateObjects(dt);
      this.updateSwitches();
      if(this.challenge&&this.time>this.level.parTime*1.5){
        this.callbacks.onToast?.("Temps écoulé. On recommence le défi.");
        this.restart();
      }
      this.emitHud();
    }
    this.updateParticles(dt);
    this.draw(timestamp/1000);
    this.raf=requestAnimationFrame(this.loop);
  }

  draw(time){
    const ctx=this.ctx;
    ctx.setTransform(this.dpr,0,0,this.dpr,0,0);
    ctx.clearRect(0,0,innerWidth,innerHeight);
    this.drawBackground(time);
    if(!this.data) return;

    ctx.save();
    const shakeX=this.shake?(Math.random()-0.5)*this.shake:0;
    const shakeY=this.shake?(Math.random()-0.5)*this.shake:0;
    this.shake*=0.86;
    if(this.shake<0.2)this.shake=0;
    ctx.translate(this.view.ox+shakeX,this.view.oy+shakeY);
    ctx.scale(this.view.scale,this.view.scale);

    this.drawPaint(time);
    this.drawTiles(time);
    this.drawObjects(time);
    this.drawParticles();
    if(this.player?.deadTimer<=0) this.drawPlayer(time);
    ctx.restore();
  }

  drawBackground(time){
    const ctx=this.ctx;
    const grad=ctx.createLinearGradient(0,0,0,innerHeight);
    grad.addColorStop(0,"#17142e");
    grad.addColorStop(0.55,"#11101d");
    grad.addColorStop(1,"#090816");
    ctx.fillStyle=grad;
    ctx.fillRect(0,0,innerWidth,innerHeight);
    for(let i=0;i<70;i++){
      const x=(i*173.3)%innerWidth;
      const y=(i*97.7+Math.sin(time*0.4+i)*8)%innerHeight;
      ctx.globalAlpha=0.12+((i*37)%10)/55;
      ctx.fillStyle=i%3?"#ffffff":"#25d9ff";
      ctx.beginPath();
      ctx.arc(x,y,i%5===0?2:1.1,0,Math.PI*2);
      ctx.fill();
    }
    ctx.globalAlpha=1;
  }

  roundRect(x,y,w,h,r){
    const ctx=this.ctx;
    ctx.beginPath();
    ctx.roundRect(x,y,w,h,r);
  }

  drawPaint(time){
    const ctx=this.ctx;
    for(const [key,gravity] of this.paint){
      const [tx,ty]=key.split(",").map(Number);
      const info=GRAVITY[gravity];
      ctx.fillStyle=info.color+"33";
      this.roundRect(tx*TILE+2,ty*TILE+2,TILE-4,TILE-4,12);
      ctx.fill();
      ctx.strokeStyle=info.color+"88";
      ctx.lineWidth=2;
      ctx.stroke();
      ctx.fillStyle=info.color;
      ctx.font="900 25px system-ui";
      ctx.textAlign="center";
      ctx.textBaseline="middle";
      const pulse=Math.sin(time*4+tx+ty)*2;
      ctx.fillText(info.arrow,tx*TILE+24+info.x*pulse,ty*TILE+25+info.y*pulse);
    }
  }

  drawTiles(time){
    const ctx=this.ctx;
    for(const key of this.data.walls){
      const [tx,ty]=key.split(",").map(Number);
      const x=tx*TILE,y=ty*TILE;
      const grad=ctx.createLinearGradient(x,y,x,y+TILE);
      grad.addColorStop(0,"#3b3666");
      grad.addColorStop(1,"#211d42");
      ctx.fillStyle=grad;
      this.roundRect(x+1,y+1,TILE-2,TILE-2,9);
      ctx.fill();
      ctx.fillStyle="rgba(255,255,255,.09)";
      this.roundRect(x+5,y+4,TILE-10,7,4);
      ctx.fill();
    }
    ctx.fillStyle="#ff5c7a";
    for(const key of this.data.spikes){
      const [tx,ty]=key.split(",").map(Number);
      const x=tx*TILE,y=ty*TILE;
      for(let i=0;i<4;i++){
        ctx.beginPath();
        ctx.moveTo(x+i*12,y+TILE);
        ctx.lineTo(x+i*12+6,y+12);
        ctx.lineTo(x+i*12+12,y+TILE);
        ctx.closePath();
        ctx.fill();
      }
    }
    this.drawGoal(time);
  }

  drawGoal(time){
    const ctx=this.ctx,g=this.data.goal;
    ctx.save();
    ctx.translate(g.x,g.y);
    ctx.rotate(time*0.8);
    for(let i=0;i<3;i++){
      ctx.strokeStyle=["#25d9ff","#a66bff","#ffc94d"][i];
      ctx.lineWidth=5;
      ctx.beginPath();
      ctx.arc(0,0,25-i*6,i*2.1,i*2.1+4.2);
      ctx.stroke();
    }
    ctx.restore();
    ctx.font="24px system-ui";
    ctx.textAlign="center";
    ctx.textBaseline="middle";
    ctx.fillText("✦",g.x,g.y+1);
  }

  drawObjects(time){
    const ctx=this.ctx;
    ctx.textAlign="center";
    ctx.textBaseline="middle";

    for(const f of this.data.fountains){
      ctx.font="34px system-ui";
      ctx.fillText("⛲",f.x,f.y+Math.sin(time*3)*3);
    }
    for(const s of this.data.switches){
      ctx.fillStyle=s.pressed?"#52ffb8":"#ff5c7a";
      this.roundRect(s.x-20,s.y+10,40,12,6);
      ctx.fill();
      ctx.font="20px system-ui";
      ctx.fillText(s.pressed?"●":"○",s.x,s.y-8);
    }
    for(const d of [...this.data.doors,...this.data.lockedDoors]){
      if(d.open) continue;
      const locked=this.data.lockedDoors.includes(d);
      ctx.fillStyle=locked?"#8a6420":"#4b3478";
      this.roundRect(d.x-21,d.y-23,42,46,9);
      ctx.fill();
      ctx.strokeStyle=locked?"#ffc94d":"#a66bff";
      ctx.lineWidth=3;
      ctx.stroke();
      ctx.font="24px system-ui";
      ctx.fillText(locked?"🔒":"◆",d.x,d.y);
    }
    for(const star of this.data.stars){
      if(star.taken) continue;
      ctx.save();
      ctx.translate(star.x,star.y+Math.sin(time*3+star.x)*4);
      ctx.rotate(Math.sin(time*2+star.y)*0.25);
      ctx.shadowColor="#ffc94d";
      ctx.shadowBlur=18;
      ctx.font="34px system-ui";
      ctx.fillText("★",0,0);
      ctx.restore();
    }
    for(const key of this.data.keys){
      if(key.taken) continue;
      ctx.font="32px system-ui";
      ctx.fillText("🗝️",key.x,key.y+Math.sin(time*3)*4);
    }
    for(const crate of this.data.crates){
      ctx.save();
      ctx.translate(crate.x,crate.y);
      ctx.fillStyle="#9a6a3a";
      this.roundRect(-19,-19,38,38,7);
      ctx.fill();
      ctx.strokeStyle="#ffc94d";
      ctx.lineWidth=3;
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-19,-19);ctx.lineTo(19,19);
      ctx.moveTo(19,-19);ctx.lineTo(-19,19);
      ctx.stroke();
      ctx.restore();
    }
    for(const enemy of this.data.enemies){
      if(!enemy.alive) continue;
      ctx.save();
      ctx.translate(enemy.x,enemy.y);
      ctx.fillStyle="#ff5c7a";
      ctx.shadowColor="#ff5c7a";
      ctx.shadowBlur=16;
      this.roundRect(-18,-18,36,36,12);
      ctx.fill();
      ctx.shadowBlur=0;
      ctx.fillStyle="#fff";
      ctx.beginPath();ctx.arc(-7,-4,5,0,Math.PI*2);ctx.arc(8,-4,5,0,Math.PI*2);ctx.fill();
      ctx.fillStyle="#24102a";
      ctx.beginPath();ctx.arc(-7+enemy.dir*2,-4,2.4,0,Math.PI*2);ctx.arc(8+enemy.dir*2,-4,2.4,0,Math.PI*2);ctx.fill();
      ctx.strokeStyle="#24102a";
      ctx.lineWidth=3;
      ctx.beginPath();ctx.moveTo(-8,9);ctx.lineTo(9,9);ctx.stroke();
      ctx.restore();
    }
  }

  drawPlayer(time){
    const ctx=this.ctx,p=this.player,skin=this.skin();
    ctx.save();
    ctx.translate(p.x,p.y);
    ctx.rotate(p.angle);
    const squash=p.grounded?1+Math.sin(time*10)*0.035:1;
    ctx.scale(p.face*squash,2-squash>1.08?1:1/squash);
    ctx.shadowColor=skin.color;
    ctx.shadowBlur=24;
    ctx.fillStyle=skin.color;
    ctx.beginPath();
    ctx.arc(0,0,18,0,Math.PI*2);
    ctx.fill();
    ctx.shadowBlur=0;
    ctx.fillStyle="rgba(255,255,255,.88)";
    ctx.beginPath();ctx.arc(-6,-7,6,0,Math.PI*2);ctx.fill();
    ctx.fillStyle="#15122b";
    ctx.beginPath();ctx.arc(6,-3,3.2,0,Math.PI*2);ctx.arc(13,-3,3.2,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle="#15122b";
    ctx.lineWidth=2.6;
    ctx.beginPath();ctx.arc(8,4,6,0.15*Math.PI,0.8*Math.PI);ctx.stroke();
    ctx.font="15px system-ui";
    ctx.textAlign="center";
    ctx.fillText(skin.icon==="●"?"":skin.icon,0,-24);
    ctx.restore();

    const g=GRAVITY[p.gravity];
    ctx.fillStyle=g.color;
    ctx.font="900 20px system-ui";
    ctx.textAlign="center";
    ctx.fillText(g.arrow,p.x-g.x*34,p.y-g.y*34);
  }

  drawParticles(){
    const ctx=this.ctx;
    for(const p of this.particles){
      ctx.globalAlpha=clamp(p.life/p.max,0,1);
      ctx.fillStyle=p.color;
      ctx.beginPath();
      ctx.arc(p.x,p.y,p.size,0,Math.PI*2);
      ctx.fill();
    }
    ctx.globalAlpha=1;
  }
}
