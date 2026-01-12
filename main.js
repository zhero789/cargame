class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dpr = Math.max(1, window.devicePixelRatio || 1);

    this.width = 0; this.height = 0;
    this.last = performance.now();
    this.time = 0;

    this.running = false;
    this.paused = false;

    this.keys = {};

    this.car = {
      x: 0, // offset from center, -1..1
      y: 0,
      width: 100,
      height: 48,
      speed: 0,
      maxSpeed: 16,
      accel: 0.32,
      braking: 1.0,
      turnSpeed: 0.04,
      wheelAngle: 0
    };

    this.world = {
      distance: 0,
      score: 0
    };

    this.particles = [];

    this.layers = {};

    this.fps = {lastTime: performance.now(), frame:0, fps:0};

    this.setup();
    this.bind();
    this.resize();
  }

  setup() {
    // Create parallax objects
    this.layers.clouds = Array.from({length:10}, () => ({x: Math.random()*3000 - 1000, y: Math.random()*220, scale: 0.6+Math.random()*1.0}));
    this.layers.mountains = Array.from({length:8}, (_,i)=>({x:i*700 + Math.random()*200, y:0, w:700, h:140 + Math.random()*80}));
    this.layers.hills = Array.from({length:12}, (_,i)=>({x:i*450 + Math.random()*200, y:0, w:450, h:60 + Math.random()*60}));
    this.layers.trees = Array.from({length:40}, ()=>({x: Math.random()*7000 - 200, y:0, height:60+Math.random()*120}));
  }

  bind() {
    window.addEventListener('resize', ()=>this.resize());
    window.addEventListener('keydown', e=>{ this.keys[e.key.toLowerCase()] = true; if(e.key===' '){ e.preventDefault(); this.togglePause() } });
    window.addEventListener('keyup', e=>{ this.keys[e.key.toLowerCase()] = false; });

    document.getElementById('startBtn').addEventListener('click', ()=>{ this.start(); document.getElementById('overlay').classList.remove('visible'); });

    // touch controls
    document.querySelectorAll('.tc.left').forEach(btn=>{ btn.addEventListener('pointerdown', ()=>this.keys['arrowleft']=true); btn.addEventListener('pointerup', ()=>this.keys['arrowleft']=false); btn.addEventListener('pointercancel', ()=>this.keys['arrowleft']=false); });
    document.querySelectorAll('.tc.right').forEach(btn=>{ btn.addEventListener('pointerdown', ()=>this.keys['arrowright']=true); btn.addEventListener('pointerup', ()=>this.keys['arrowright']=false); btn.addEventListener('pointercancel', ()=>this.keys['arrowright']=false); });
    document.querySelectorAll('.tc.accel').forEach(btn=>{ btn.addEventListener('pointerdown', ()=>this.keys['arrowup']=true); btn.addEventListener('pointerup', ()=>this.keys['arrowup']=false); btn.addEventListener('pointercancel', ()=>this.keys['arrowup']=false); });
    document.querySelectorAll('.tc.brake').forEach(btn=>{ btn.addEventListener('pointerdown', ()=>this.keys['arrowdown']=true); btn.addEventListener('pointerup', ()=>this.keys['arrowdown']=false); btn.addEventListener('pointercancel', ()=>this.keys['arrowdown']=false); });
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.width = Math.max(640, Math.floor(rect.width));
    this.height = Math.max(420, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = this.width + 'px';
    this.canvas.style.height = this.height + 'px';
    this.ctx.setTransform(this.dpr,0,0,this.dpr,0,0);
  }

  start() {
    if(this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(t=>this.loop(t));
  }

  togglePause(){
    this.paused = !this.paused;
    document.getElementById('overlay').classList.toggle('visible', this.paused && !this.running);
  }

  loop(t){
    const rawDt = t - this.last;
    const dt = Math.min(48, rawDt) / 16; // normalized ~60fps units
    this.last = t;
    if(!this.paused) this.update(dt);
    this.render();
    // fps calc
    this.fps.frame++; if(t - this.fps.lastTime > 500){ this.fps.fps = Math.round(this.fps.frame*1000/(t - this.fps.lastTime)); this.fps.lastTime = t; this.fps.frame = 0; }
    if(this.running) requestAnimationFrame(tt=>this.loop(tt));
  }

  update(dt){
    this.time += dt;

    // Controls
    const left = this.keys['arrowleft'] || this.keys['a'];
    const right = this.keys['arrowright'] || this.keys['d'];
    const accel = this.keys['arrowup'] || this.keys['w'];
    const brake = this.keys['arrowdown'] || this.keys['s'];

    const prevSpeed = this.car.speed;
    if(accel){ this.car.speed += this.car.accel * dt; }
    else { this.car.speed -= 0.06 * dt; }
    if(brake){ this.car.speed -= this.car.braking * dt; }

    // clamp speed
    this.car.speed = Math.max(0, Math.min(this.car.maxSpeed, this.car.speed));

    // wheel rotation for visual
    this.car.wheelAngle += this.car.speed * dt * 0.2;

    // steering with speed influence
    if(left) this.car.x -= this.car.turnSpeed * (1 + this.car.speed/10) * dt;
    if(right) this.car.x += this.car.turnSpeed * (1 + this.car.speed/10) * dt;
    // damping
    this.car.x *= 0.985;
    this.car.x = Math.max(-1, Math.min(1, this.car.x));

    // world progression
    this.world.distance += this.car.speed * dt * 0.8;
    this.world.score = Math.floor(this.world.distance / 10);

    // particle spawn (dust) when accelerating or braking
    if(accel || brake){
      const intensity = Math.min(1, Math.abs(this.car.speed)/this.car.maxSpeed + (accel?0.4:0));
      for(let i=0;i<2;i++) this.spawnParticle(intensity);
    }

    // move parallax layers by speed
    const base = this.car.speed * dt * 14;
    this.layers.clouds.forEach(c=>{ c.x -= base*0.1*c.scale; if(c.x < -1600) c.x += 3800; });
    this.layers.mountains.forEach(m=>{ m.x -= base*0.05; if(m.x < -1200) m.x += 6200; });
    this.layers.hills.forEach(h=>{ h.x -= base*0.16; if(h.x < -800) h.x += 5200; });
    this.layers.trees.forEach(t=>{ t.x -= base*0.32; if(t.x < -600) t.x += 7600; });

    // update particles
    for(let i=this.particles.length-1;i>=0;i--){
      const p = this.particles[i];
      p.x += p.vx * dt * 20;
      p.y += p.vy * dt * 20;
      p.life -= dt;
      p.alpha -= dt*0.6;
      if(p.life <= 0 || p.alpha <= 0) this.particles.splice(i,1);
    }
  }

  spawnParticle(intensity=1){
    const cx = this.width*0.5 + this.car.x * (this.width*0.28);
    const baseY = this.height*0.78 - 10;
    this.particles.push({
      x: cx + (Math.random()-0.5)*40,
      y: baseY + Math.random()*8,
      vx: -0.5 - Math.random()*0.8 - this.car.speed*0.05,
      vy: -0.2 - Math.random()*0.4,
      size: 4 + Math.random()*6 * intensity,
      life: 0.8 + Math.random()*0.8,
      alpha: 0.6 + Math.random()*0.4
    });
  }

  render(){
    const ctx = this.ctx;
    ctx.clearRect(0,0,this.width,this.height);

    // Sky gradient (improved)
    const g = ctx.createLinearGradient(0,0,0,this.height);
    g.addColorStop(0,'#8fcfff');
    g.addColorStop(0.5,'#cfefff');
    g.addColorStop(1,'#9ed98c');
    ctx.fillStyle = g;
    ctx.fillRect(0,0,this.width,this.height);

    // subtle sun glow
    const sunX = this.width*0.14 + Math.sin(this.time*0.004)*40;
    const sunY = this.height*0.16;
    const rg = ctx.createRadialGradient(sunX,sunY,20,sunX,sunY,220);
    rg.addColorStop(0,'rgba(255,216,107,0.95)'); rg.addColorStop(1,'rgba(255,216,107,0.02)');
    ctx.fillStyle = rg; ctx.fillRect(sunX-220, sunY-220, 440, 440);

    // clouds
    this.drawClouds(ctx);

    // mountains
    this.drawMountains(ctx);

    // hills
    this.drawHills(ctx);

    // trees
    this.drawTrees(ctx);

    // road and roadside (enhanced)
    this.drawRoad(ctx);

    // particles under car and dust
    this.drawParticles(ctx);

    // car (in foreground)
    this.drawCar(ctx);

    // hud
    this.drawHUD();

    // fps badge
    this.drawFPS(ctx);
  }

  drawClouds(ctx){
    ctx.save();
    this.layers.clouds.forEach((c, idx)=>{
      const x = (c.x % (this.width + 2000)) - 800;
      const y = this.height*0.06 + c.y*0.28 + Math.sin((this.time*0.008 + idx)*0.6)*6;
      const s = 90 * c.scale;
      ctx.beginPath();
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.ellipse(x,y,s*1.6,s,0,0,Math.PI*2);
      ctx.ellipse(x+80*c.scale,y-10,s*1.1,s*0.85,0,0,Math.PI*2);
      ctx.ellipse(x-60*c.scale,y-6,s*1.2,s*0.9,0,0,Math.PI*2);
      ctx.fill();
      // soft shadow
      ctx.beginPath(); ctx.fillStyle = 'rgba(150,170,190,0.06)'; ctx.ellipse(x, y+14, s*1.7, s*0.5,0,0,Math.PI*2); ctx.fill();
    });
    ctx.restore();
  }

  drawMountains(ctx){
    ctx.save();
    ctx.translate(0, this.height*0.44);
    this.layers.mountains.forEach((m,i)=>{
      const x = (m.x % (this.width+1400)) - 600;
      const peak = m.h;
      ctx.beginPath();
      ctx.moveTo(x-200, 320);
      ctx.lineTo(x + m.w*0.5, 320 - peak);
      ctx.lineTo(x + m.w + 200, 320);
      ctx.closePath();
      const light = 35 + i*3;
      ctx.fillStyle = `hsl(${210 - i*6} ${60}% ${light}%)`;
      ctx.fill();
    });
    ctx.restore();
  }

  drawHills(ctx){
    ctx.save();
    ctx.translate(0, this.height*0.62);
    this.layers.hills.forEach((h,i)=>{
      const x = (h.x % (this.width+1000)) - 400;
      ctx.beginPath();
      ctx.moveTo(x-260, 180);
      ctx.quadraticCurveTo(x + h.w*0.5, 20 - h.h, x + h.w + 260, 180);
      ctx.lineTo(x + h.w + 260, 320);
      ctx.lineTo(x-260, 320);
      ctx.closePath();
      ctx.fillStyle = `hsl(${115 - i*2} ${45}% ${45 - i*3}%)`;
      ctx.fill();
    });
    ctx.restore();
  }

  drawTrees(ctx){
    ctx.save();
    this.layers.trees.forEach((t, idx)=>{
      const groundY = this.height*0.78;
      const laneX = this.width*0.5 + (t.x % (this.width*2)) - this.width;
      const h = t.height;
      // slight size variation by x to simulate perspective
      const scale = 0.6 + (Math.sin(t.x*0.001 + idx)*0.15);
      ctx.beginPath(); ctx.fillStyle = '#2fa33a';
      ctx.ellipse(laneX, groundY - h*scale - 10, h*0.45*scale, h*0.7*scale,0,0,Math.PI*2);
      ctx.fill();
      ctx.fillStyle = '#5a3b1a'; ctx.fillRect(laneX-4*scale, groundY - 10, 8*scale, 12*scale);
    });
    ctx.restore();
  }

  drawRoad(ctx){
    const roadTop = this.height*0.58;
    const roadBottom = this.height;
    const centerX = this.width*0.5;
    const roadW = Math.min(this.width*0.72, 1000);

    // roadside grass gradient
    ctx.fillStyle = '#2f8a3b';
    ctx.fillRect(0, roadTop, this.width, roadBottom - roadTop);

    // road perspective using strips for depth
    const strips = 40;
    for(let i=0;i<strips;i++){
      const t1 = i / strips;
      const t2 = (i+1) / strips;
      const y1 = roadTop + t1*(roadBottom-roadTop);
      const y2 = roadTop + t2*(roadBottom-roadTop);
      const w1 = roadW * (1 - 0.6 * t1);
      const w2 = roadW * (1 - 0.6 * t2);
      ctx.beginPath();
      ctx.moveTo(centerX - w1*0.5 + this.car.x*30*(1-t1), y1);
      ctx.lineTo(centerX + w1*0.5 + this.car.x*30*(1-t1), y1);
      ctx.lineTo(centerX + w2*0.5 + this.car.x*30*(1-t2), y2);
      ctx.lineTo(centerX - w2*0.5 + this.car.x*30*(1-t2), y2);
      ctx.closePath();
      const shade = 30 + Math.floor(25*t1);
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fill();
    }

    // center dashed lane with perspective scaling
    ctx.strokeStyle = 'rgba(255,255,255,0.95)'; ctx.lineWidth = 4;
    const dashCount = 20;
    for(let i=0;i<dashCount;i++){
      const t = i/dashCount;
      const y = roadTop + t*(roadBottom - roadTop);
      const w = roadW * (1 - 0.6 * t);
      const len = 30 * (1 - t*0.9);
      ctx.beginPath();
      ctx.moveTo(centerX - len*0.5 + this.car.x*20*(1-t), y);
      ctx.lineTo(centerX + len*0.5 + this.car.x*20*(1-t), y + (roadBottom-roadTop)/dashCount*0.4);
      ctx.stroke();
    }

    // roadside subtle line
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fillRect(0, roadBottom-8, this.width, 8);
  }

  drawParticles(ctx){
    ctx.save();
    for(const p of this.particles){
      ctx.beginPath(); ctx.fillStyle = `rgba(200,180,160,${Math.max(0,p.alpha)})`;
      ctx.ellipse(p.x, p.y, p.size, p.size*0.6, 0, 0, Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawCar(ctx){
    const cx = this.width*0.5 + this.car.x * (this.width*0.28);
    const cy = this.height*0.78 - 44;
    const w = this.car.width; const h = this.car.height;

    // soft shadow
    ctx.beginPath(); ctx.fillStyle = 'rgba(0,0,0,0.28)'; ctx.ellipse(cx, cy+34, w*0.62, 16,0,0,Math.PI*2); ctx.fill();

    // body
    ctx.save();
    const tilt = this.car.x*0.08 + (this.car.speed/this.car.maxSpeed - 0.5)*0.03;
    ctx.translate(cx, cy);
    ctx.rotate(tilt);
    // glossy body
    const body = ctx.createLinearGradient(-w/2,-h/2,w/2,h/2);
    body.addColorStop(0,'#ff7b7b'); body.addColorStop(0.6,'#ff4b4b'); body.addColorStop(1,'#c43c3c');
    ctx.fillStyle = body; ctx.beginPath(); this.roundRect(ctx, -w/2, -h/2, w, h, 12); ctx.fill();
    // highlight stripe
    ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.beginPath(); this.roundRect(ctx, -w*0.35, -h*0.45, w*0.7, h*0.25, 8); ctx.fill();
    // cabin glass
    ctx.fillStyle = 'rgba(255,255,255,0.9)'; ctx.beginPath(); this.roundRect(ctx, -w*0.12, -h*0.95, w*0.48, h*0.75, 8); ctx.fill();
    // wheels with rotation
    ctx.save();
    const wheelY = h*0.28;
    ctx.translate(-w*0.34, wheelY); ctx.rotate(this.car.wheelAngle); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(0,0,12,14,0,0,Math.PI*2); ctx.fill(); ctx.restore();
    ctx.save();
    ctx.translate(w*0.34, wheelY); ctx.rotate(this.car.wheelAngle); ctx.fillStyle = '#111'; ctx.beginPath(); ctx.ellipse(0,0,12,14,0,0,Math.PI*2); ctx.fill(); ctx.restore();
    ctx.restore();
  }

  roundRect(ctx,x,y,w,h,r){
    if(w<2*r) r = w/2; if(h<2*r) r = h/2;
    ctx.moveTo(x+r,y);
    ctx.arcTo(x+w,y,x+w,y+h,r);
    ctx.arcTo(x+w,y+h,x,y+h,r);
    ctx.arcTo(x,y+h,x,y,r);
    ctx.arcTo(x,y,x+w,y,r);
    ctx.closePath();
  }

  drawHUD(){
    document.getElementById('speed').textContent = `Speed: ${Math.round(this.car.speed*10)}`;
    document.getElementById('distance').textContent = `Distance: ${Math.floor(this.world.distance)}`;
    document.getElementById('score').textContent = `Score: ${this.world.score}`;
  }

  drawFPS(ctx){
    let el = document.getElementById('fps');
    if(!el){ el = document.createElement('div'); el.id = 'fps'; document.body.appendChild(el); }
    el.textContent = `${this.fps.fps} fps`;
  }
}

window.addEventListener('load', ()=>{
  const canvas = document.getElementById('game');
  const game = new Game(canvas);
  // show overlay until start
  document.getElementById('overlay').classList.add('visible');
  // keyboard pause
  window.addEventListener('keydown', e=>{ if(e.key.toLowerCase()==='p') game.togglePause(); });
});
