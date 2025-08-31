/* Pals & Perks Snake — vanilla JS Canvas game (PWA) */
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const grid = 20; // 32x32 cells (640/20)
const cells = canvas.width / grid;

const scoreEl = document.getElementById('score');
const bestEl = document.getElementById('best');
const speedEl = document.getElementById('speed');
const modeEl = document.getElementById('mode');
const pauseBtn = document.getElementById('pauseBtn');
const restartBtn = document.getElementById('restartBtn');
const installBtn = document.getElementById('installBtn');
const muteBtn = document.getElementById('muteBtn');

const bgm = document.getElementById('bgm');
const sfxPower = document.getElementById('sfxPower');
const sfxHit = document.getElementById('sfxHit');

let pendingInstallEvent = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  pendingInstallEvent = e;
  installBtn.classList.remove('hidden');
});
installBtn.addEventListener('click', async () => {
  if (pendingInstallEvent) {
    pendingInstallEvent.prompt();
    pendingInstallEvent = null;
    installBtn.classList.add('hidden');
  }
});

let muted = false;
function setMuted(state){
  muted = state;
  [bgm, sfxPower, sfxHit].forEach(a => a.muted = muted);
  muteBtn.textContent = muted ? '🔇' : '🔊';
}
muteBtn.addEventListener('click', ()=> setMuted(!muted));

// touch controls
document.querySelectorAll('.controls button[data-dir]').forEach(btn => {
  btn.addEventListener('click', () => {
    const d = btn.getAttribute('data-dir');
    if (d==='up' && dy===0) { dx=0; dy=-1; }
    if (d==='down' && dy===0) { dx=0; dy=1; }
    if (d==='left' && dx===0) { dx=-1; dy=0; }
    if (d==='right' && dx===0) { dx=1; dy=0; }
  });
});

// keyboard controls
let dx = 1, dy = 0;
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if ((k==='arrowup' || k==='w') && dy===0){ dx=0; dy=-1; }
  if ((k==='arrowdown' || k==='s') && dy===0){ dx=0; dy=1; }
  if ((k==='arrowleft' || k==='a') && dx===0){ dx=-1; dy=0; }
  if ((k==='arrowright' || k==='d') && dx===0){ dx=1; dy=0; }
  if (k===' '){ paused = !paused; }
});

// swipe controls
let touchStart=null;
canvas.addEventListener('touchstart', e=> touchStart = e.changedTouches[0]);
canvas.addEventListener('touchend', e=> {
  if(!touchStart) return;
  const t = e.changedTouches[0];
  const dxv = t.clientX - touchStart.clientX;
  const dyv = t.clientY - touchStart.clientY;
  if (Math.abs(dxv) > Math.abs(dyv)){
    if (dxv>0 && dx===0){ dx=1; dy=0; } else if (dxv<0 && dx===0) { dx=-1; dy=0; }
  } else {
    if (dyv>0 && dy===0){ dx=0; dy=1; } else if (dyv<0 && dy===0) { dx=0; dy=-1; }
  }
  touchStart=null;
}, {passive:true});

let snake, food, score, best, speed, baseSpeed, obstacles, powerUps, ghostTicks, speedTicks, paused, gameOver;

function init(){
  snake = [{x:16, y:16}];
  for(let i=1;i<5;i++) snake.push({x:16-i, y:16});
  dx=1; dy=0;
  score = 0;
  best = parseInt(localStorage.getItem('pp_best') || '0', 10);
  baseSpeed = 8; // moves per second
  speed = baseSpeed;
  obstacles = generateObstacles(20);
  powerUps = [];
  ghostTicks = 0;
  speedTicks = 0;
  paused = false;
  gameOver = false;
  spawnFood();
  updateHUD();
  try{ bgm.play().catch(()=>{});}catch{}
}
init();

function updateHUD(){
  scoreEl.textContent = score;
  bestEl.textContent = best;
  speedEl.textContent = (speed/baseSpeed).toFixed(1)+'x';
  modeEl.textContent = ghostTicks>0 ? 'Ghost' : 'Classic';
}

function randomEmptyCell(){
  while(true){
    const x = Math.floor(Math.random()*cells);
    const y = Math.floor(Math.random()*cells);
    if (!snake.some(s=>s.x===x && s.y===y) &&
        !(food && food.x===x && food.y===y) &&
        !obstacles.some(o=>o.x===x && o.y===y) &&
        !powerUps.some(p=>p.x===x && p.y===y)){
      return {x,y};
    }
  }
}

function spawnFood(){
  food = randomEmptyCell();
}

function generateObstacles(count){
  const arr = [];
  for(let i=0;i<count;i++){
    const cell = {x: Math.floor(Math.random()*cells), y: Math.floor(Math.random()*cells)};
    // avoid center spawn
    if (Math.hypot(cell.x-16, cell.y-16) < 6){ i--; continue; }
    arr.push(cell);
  }
  return arr;
}

// power-up types: coffee (speed), star (ghost), donut (score)
function spawnPowerUp(){
  const types = ['coffee','star','donut'];
  const cell = randomEmptyCell();
  const type = types[Math.floor(Math.random()*types.length)];
  powerUps.push({x:cell.x, y:cell.y, type, ttl: 600}); // ~10s at 60fps
}

let last = 0;
let acc = 0;
const fps = 60;

function loop(ts){
  const dt = (ts - last) / 1000;
  last = ts;
  if (!paused && !gameOver){
    acc += dt;
    const interval = 1 / speed;
    while (acc >= interval){
      step();
      acc -= interval;
    }
  }
  draw();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

pauseBtn.addEventListener('click', ()=> { paused = !paused; });
restartBtn.addEventListener('click', ()=> init());

function step(){
  // timers
  if (ghostTicks>0) ghostTicks--;
  if (speedTicks>0) speedTicks--; else speed = baseSpeed;
  // maybe spawn powerup randomly
  if (Math.random() < 0.02 && powerUps.length < 3){
    spawnPowerUp();
  }
  powerUps.forEach(p => p.ttl--);
  powerUps = powerUps.filter(p => p.ttl>0);

  // move
  const head = {x: (snake[0].x + dx + cells) % cells, y: (snake[0].y + dy + cells) % cells};
  // collisions
  let hitSelf = snake.some((s,i)=> i>0 && s.x===head.x && s.y===head.y);
  let hitObstacle = obstacles.some(o=> o.x===head.x && o.y===head.y);
  if ((hitSelf || hitObstacle) && ghostTicks<=0){
    // game over
    sfxHit.currentTime=0; try{sfxHit.play().catch(()=>{});}catch{}
    gameOver = true;
    if (score>best){ best=score; localStorage.setItem('pp_best', best); }
    updateHUD();
    return;
  }

  snake.unshift(head);

  // eat food?
  if (head.x===food.x && head.y===food.y){
    score += 10;
    baseSpeed = Math.min(18, baseSpeed + 0.2); // gradual global speed-up
    speed = baseSpeed;
    spawnFood();
    // chance to add new obstacle
    if (Math.random() < 0.25 && obstacles.length < 60){
      obstacles.push(randomEmptyCell());
    }
  } else {
    snake.pop();
  }

  // power-ups
  for (let i=0;i<powerUps.length;i++){
    const p = powerUps[i];
    if (p.x===head.x && p.y===head.y){
      if (p.type==='coffee'){
        speed = Math.min(30, baseSpeed * 1.8);
        speedTicks = fps * 5; // 5 sec boost
      } else if (p.type==='star'){
        ghostTicks = fps * 6; // ghost for 6 sec
      } else if (p.type==='donut'){
        score += 25;
      }
      powerUps.splice(i,1);
      sfxPower.currentTime=0; try{sfxPower.play().catch(()=>{});}catch{}
      break;
    }
  }

  if (score>best){ best=score; }
  updateHUD();
}

function draw(){
  // background grid
  ctx.fillStyle = '#2b1740';
  ctx.fillRect(0,0,canvas.width, canvas.height);
  ctx.strokeStyle = '#3a2252';
  ctx.lineWidth = 1;
  for (let i=0;i<=cells;i++){
    ctx.beginPath(); ctx.moveTo(i*grid,0); ctx.lineTo(i*grid, canvas.height); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0,i*grid); ctx.lineTo(canvas.width, i*grid); ctx.stroke();
  }
  // obstacles
  for (const o of obstacles){
    ctx.fillStyle = 'rgba(246,240,255,0.08)';
    ctx.fillRect(o.x*grid, o.y*grid, grid, grid);
    ctx.fillStyle = '#ffb973';
    ctx.fillRect(o.x*grid+4, o.y*grid+4, grid-8, grid-8);
  }
  // food
  ctx.fillStyle = '#6ad37f';
  ctx.beginPath();
  ctx.arc(food.x*grid+grid/2, food.y*grid+grid/2, grid*0.35, 0, Math.PI*2);
  ctx.fill();
  // powerups
  powerUps.forEach(p => {
    if (p.type==='coffee'){
      drawCoffee(p.x, p.y);
    } else if (p.type==='star'){
      drawStar(p.x, p.y);
    } else if (p.type==='donut'){
      drawDonut(p.x, p.y);
    }
  });
  // snake
  for (let i=snake.length-1;i>=0;i--){
    const s = snake[i];
    const shade = 220 - Math.min(160, (snake.length-1-i)*4);
    ctx.fillStyle = `rgb(${shade-40},${shade-20},${shade})`;
    ctx.fillRect(s.x*grid+2, s.y*grid+2, grid-4, grid-4);
  }
  // head accent
  ctx.fillStyle = ghostTicks>0 ? '#ffd84d' : '#ffffff';
  ctx.fillRect(snake[0].x*grid+6, snake[0].y*grid+6, grid-12, grid-12);

  if (paused){
    overlayText('Paused — tap space to resume');
  } else if (gameOver){
    overlayText('Game Over — press Restart');
  }
}

function overlayText(t){
  ctx.fillStyle = 'rgba(0,0,0,0.5)';
  ctx.fillRect(0,0,canvas.width, canvas.height);
  ctx.fillStyle = '#fff';
  ctx.font = '28px system-ui, Segoe UI';
  ctx.textAlign = 'center';
  ctx.fillText(t, canvas.width/2, canvas.height/2);
}

function drawCoffee(x,y){
  const cx = x*grid + grid/2; const cy = y*grid + grid/2;
  ctx.fillStyle = '#f0f0f0';
  ctx.fillRect(cx-8,cy-6,16,12);
  ctx.fillRect(cx+8,cy-3,4,6);
  ctx.fillStyle = '#6b3e2e';
  ctx.fillRect(cx-7,cy-5,14,10);
  // steam
  ctx.strokeStyle = '#ffffffaa';
  ctx.beginPath(); ctx.moveTo(cx-10,cy-12); ctx.bezierCurveTo(cx-6,cy-18,cx-2,cy-8,cx-10,cy-12); ctx.stroke();
}

function drawStar(x,y){
  const cx = x*grid + grid/2; const cy = y*grid + grid/2;
  ctx.fillStyle = '#ffd84d';
  const r=8;
  ctx.beginPath();
  for (let i=0;i<5;i++){
    const a = (i*72-90)*Math.PI/180;
    const a2 = a + 36*Math.PI/180;
    ctx.lineTo(cx + r*Math.cos(a), cy + r*Math.sin(a));
    ctx.lineTo(cx + (r/2)*Math.cos(a2), cy + (r/2)*Math.sin(a2));
  }
  ctx.closePath(); ctx.fill();
}

function drawDonut(x,y){
  const cx = x*grid + grid/2; const cy = y*grid + grid/2;
  ctx.fillStyle = '#f6c28b';
  ctx.beginPath(); ctx.arc(cx,cy,9,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = '#b565d9';
  ctx.beginPath(); ctx.arc(cx,cy,7,0,Math.PI*2); ctx.fill();
  ctx.fillStyle = '#2b1740';
  ctx.beginPath(); ctx.arc(cx,cy,3,0,Math.PI*2); ctx.fill();
}

// Autoplay bgm after user gesture
window.addEventListener('pointerdown', ()=> { try{ bgm.play().catch(()=>{});}catch{} }, {once:true});
