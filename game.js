const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startScreen = document.getElementById("startScreen");
const finishScreen = document.getElementById("finishScreen");
const finishTitle = document.getElementById("finishTitle");
const finishResult = document.getElementById("finishResult");

const W = canvas.width;
const H = canvas.height;
const keys = {};
let renderScaleX = 1;
let renderScaleY = 1;
let running = false;
let finished = false;
let lastTime = 0;
let distance = 0;
let roadScroll = 0;
let boost = 100;
let raceTime = 0;
let shake = 0;
let position = 4;

const player = { x: W * 0.5, y: H * 0.78, speed: 0, width: 62, height: 116 };
const rivals = [
  { x: 315, y: 120, speed: 210, color: "#e7edf1", lane: 0.32, offset: 0 },
  { x: 475, y: 80, speed: 225, color: "#ffb81f", lane: 0.5, offset: 80 },
  { x: 645, y: 175, speed: 218, color: "#cf3838", lane: 0.68, offset: 160 },
];

const obstacles = [];
const particles = [];
const trackLength = 5200;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pixelWidth = Math.max(1, Math.round(rect.width * dpr));
  const pixelHeight = Math.max(1, Math.round(rect.height * dpr));

  if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
  }

  renderScaleX = pixelWidth / W;
  renderScaleY = pixelHeight / H;
  ctx.setTransform(renderScaleX, 0, 0, renderScaleY, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (!running) draw();
}

const resizeObserver = typeof ResizeObserver !== "undefined"
  ? new ResizeObserver(resizeCanvas)
  : null;

if (resizeObserver) resizeObserver.observe(canvas);
window.addEventListener("resize", resizeCanvas);
window.addEventListener("orientationchange", () => requestAnimationFrame(resizeCanvas));

function resetGame() {
  running = true;
  finished = false;
  distance = 0;
  roadScroll = 0;
  boost = 100;
  raceTime = 0;
  position = 4;
  player.x = W * 0.5;
  player.y = H * 0.78;
  player.speed = 0;
  obstacles.length = 0;
  particles.length = 0;
  rivals.forEach((rival, i) => {
    rival.x = W * (0.32 + i * 0.18);
    rival.y = 100 + i * 55;
    rival.offset = i * 90;
  });
  finishScreen.classList.add("hidden");
  lastTime = performance.now();
  requestAnimationFrame(loop);
}

document.getElementById("startButton").addEventListener("click", () => {
  startScreen.classList.add("hidden");
  resetGame();
});

document.getElementById("restartButton").addEventListener("click", resetGame);

window.addEventListener("keydown", event => {
  keys[event.key.toLowerCase()] = true;
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(event.key.toLowerCase())) {
    event.preventDefault();
  }
});

window.addEventListener("keyup", event => {
  keys[event.key.toLowerCase()] = false;
});

document.querySelectorAll(".touch-button").forEach(button => {
  const key = button.dataset.key;

  const press = event => {
    event.preventDefault();
    keys[key] = true;
    button.classList.add("active");
  };

  const release = event => {
    event.preventDefault();
    keys[key] = false;
    button.classList.remove("active");
  };

  button.addEventListener("pointerdown", press);
  button.addEventListener("pointerup", release);
  button.addEventListener("pointercancel", release);
  button.addEventListener("pointerleave", event => {
    if (event.buttons === 0) release(event);
  });
});

requestAnimationFrame(resizeCanvas);

function roadEdges(y) {
  const horizon = 82;
  const t = Math.max(0, Math.min(1, (y - horizon) / (H - horizon)));
  const roadWidth = 170 + t * 610;
  const center = W / 2 + Math.sin((roadScroll + y) * 0.006) * 26 * t;
  return { left: center - roadWidth / 2, right: center + roadWidth / 2, center };
}

function loop(time) {
  if (!running) return;
  const dt = Math.min((time - lastTime) / 1000, 0.033);
  lastTime = time;
  update(dt);
  draw();
  if (!finished) requestAnimationFrame(loop);
}

function update(dt) {
  raceTime += dt;
  const accelerating = keys.w || keys.arrowup;
  const braking = keys.s || keys.arrowdown;
  const boosting = (keys[" "] || keys.shift) && boost > 0 && accelerating;

  if (accelerating) player.speed += (boosting ? 280 : 210) * dt;
  else player.speed -= 85 * dt;
  if (braking) player.speed -= 180 * dt;
  player.speed = Math.max(0, Math.min(boosting ? 460 : 360, player.speed));

  if (boosting) boost = Math.max(0, boost - 28 * dt);
  else boost = Math.min(100, boost + 11 * dt);

  const steer = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  player.x += steer * (210 + player.speed * 0.35) * dt;

  const road = roadEdges(player.y);
  player.x = Math.max(road.left + 42, Math.min(road.right - 42, player.x));

  if (player.x <= road.left + 43 || player.x >= road.right - 43) {
    player.speed *= 1 - 1.6 * dt;
  }

  distance += player.speed * dt;
  roadScroll += player.speed * dt;

  rivals.forEach((rival, i) => {
    rival.y += (rival.speed - player.speed * 0.36) * dt;
    rival.offset += rival.speed * dt * 0.001;
    const targetX = roadEdges(rival.y).center + Math.sin(rival.offset) * (105 - i * 12);
    rival.x += (targetX - rival.x) * dt * 1.8;
    if (rival.y > H + 100) {
      rival.y = -100 - i * 60;
      rival.speed = 205 + Math.random() * 35;
    }
    if (rival.y < -150) rival.y = -150;
  });

  if (Math.random() < dt * 0.55 && obstacles.length < 5) {
    const lane = 0.25 + Math.random() * 0.5;
    obstacles.push({ y: 80, x: roadEdges(80).center + (lane - 0.5) * 380, hit: false });
  }

  obstacles.forEach(obstacle => {
    obstacle.y += (player.speed * 0.78) * dt;
    const road = roadEdges(obstacle.y);
    const laneOffset = (obstacle.x - roadEdges(80).center) * (road.right - road.left) / 500;
    obstacle.x = road.center + laneOffset;
    if (!obstacle.hit && rectCollision(player, obstacle, 38, 38)) {
      obstacle.hit = true;
      player.speed *= 0.42;
      boost = Math.max(0, boost - 25);
      shake = 12;
      for (let i = 0; i < 15; i++) {
        particles.push({
          x: player.x,
          y: player.y - 40,
          vx: (Math.random() - 0.5) * 180,
          vy: (Math.random() - 0.5) * 180,
          life: 0.5 + Math.random() * 0.4,
          color: i % 2 ? "#ffc229" : "#ff5a1f"
        });
      }
    }
  });
  for (let i = obstacles.length - 1; i >= 0; i--) {
    if (obstacles[i].y > H + 100) obstacles.splice(i, 1);
  }

  particles.forEach(particle => {
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.life -= dt;
  });
  for (let i = particles.length - 1; i >= 0; i--) {
    if (particles[i].life <= 0) particles.splice(i, 1);
  }
  shake *= 0.82;

  let ahead = 0;
  rivals.forEach(rival => { if (rival.y < player.y) ahead++; });
  position = ahead + 1;

  if (distance >= trackLength) endRace();
}

function rectCollision(a, b, bw, bh) {
  return Math.abs(a.x - b.x) < (a.width * 0.5 + bw * 0.5)
    && Math.abs(a.y - b.y) < (a.height * 0.45 + bh * 0.5);
}

function endRace() {
  finished = true;
  running = false;
  const won = position === 1;
  finishTitle.textContent = won ? "VICTORY" : "FINISH " + position;
  finishResult.textContent = `Time ${formatTime(raceTime)}  //  Position ${position}/4`;
  finishScreen.classList.remove("hidden");
}

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remaining = seconds - minutes * 60;
  return `${minutes}:${remaining.toFixed(2).padStart(5, "0")}`;
}

function draw() {
  ctx.save();
  if (shake > 0.5) ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);

  drawFactory();
  drawRoad();
  drawRoadObjects();

  const sorted = [...rivals, { ...player, isPlayer: true }].sort((a, b) => a.y - b.y);
  sorted.forEach(car => {
    if (car.isPlayer) drawCar(player.x, player.y, "#ff7a26", true);
    else drawCar(car.x, car.y, car.color, false);
  });

  particles.forEach(particle => {
    ctx.globalAlpha = Math.min(1, particle.life * 2);
    ctx.fillStyle = particle.color;
    ctx.fillRect(particle.x, particle.y, 5, 5);
  });
  ctx.globalAlpha = 1;
  drawHUD();
  ctx.restore();
}

function drawFactory() {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, "#171a20");
  gradient.addColorStop(0.55, "#24272b");
  gradient.addColorStop(1, "#17191c");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#202329";
  ctx.fillRect(0, 70, W, 20);
  for (let x = -40; x < W + 80; x += 110) {
    ctx.fillStyle = "#262a30";
    ctx.fillRect(x + ((roadScroll * 0.05) % 110), 0, 74, 82);
    ctx.fillStyle = "#41464d";
    ctx.fillRect(x + ((roadScroll * 0.05) % 110) + 14, 18, 18, 64);
  }

  ctx.strokeStyle = "rgba(255,180,70,.12)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 18; i++) {
    const y = (i * 44 - roadScroll * 0.7) % H;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
}

function drawRoad() {
  ctx.fillStyle = "#34373a";
  ctx.beginPath();
  ctx.moveTo(roadEdges(82).left, 82);
  ctx.lineTo(roadEdges(82).right, 82);
  ctx.lineTo(roadEdges(H).right, H);
  ctx.lineTo(roadEdges(H).left, H);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "#c3a846";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(roadEdges(82).left, 82);
  ctx.lineTo(roadEdges(H).left, H);
  ctx.moveTo(roadEdges(82).right, 82);
  ctx.lineTo(roadEdges(H).right, H);
  ctx.stroke();

  ctx.strokeStyle = "rgba(255,255,255,.42)";
  ctx.lineWidth = 4;
  for (let i = 0; i < 14; i++) {
    const y1 = ((i * 52 - roadScroll * 1.1) % 780) - 120;
    const y2 = y1 + 26;
    if (y1 > 82 && y2 < H) {
      [-0.34, 0, 0.34].forEach(offset => {
        const a = roadEdges(y1);
        const b = roadEdges(y2);
        ctx.beginPath();
        ctx.moveTo(a.center + offset * (a.right - a.left), y1);
        ctx.lineTo(b.center + offset * (b.right - b.left), y2);
        ctx.stroke();
      });
    }
  }

  ctx.fillStyle = "#eacb42";
  for (let i = 0; i < 15; i++) {
    const y = ((i * 48 - roadScroll * 1.3) % 760) - 80;
    if (y > 82) {
      const e = roadEdges(y);
      ctx.fillRect(e.left - 7, y, 14, 18);
      ctx.fillRect(e.right - 7, y, 14, 18);
    }
  }
}

function drawRoadObjects() {
  obstacles.forEach(obstacle => {
    ctx.save();
    ctx.translate(obstacle.x, obstacle.y);
    ctx.rotate((obstacle.x + obstacle.y) * 0.01);
    ctx.fillStyle = "#16191d";
    ctx.fillRect(-28, -13, 56, 26);
    ctx.fillStyle = "#ffb51b";
    ctx.fillRect(-22, -9, 44, 6);
    ctx.fillStyle = "#f5f5df";
    ctx.fillRect(-22, 3, 44, 5);
    ctx.restore();
  });
}

function drawCar(x, y, color, isPlayer) {
  ctx.save();
  ctx.translate(x, y);
  const scale = 0.82 + ((y - 82) / (H - 82)) * 0.28;
  ctx.scale(scale, scale);

  ctx.fillStyle = "rgba(0,0,0,.32)";
  ctx.beginPath();
  ctx.ellipse(0, 42, 38, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#111318";
  ctx.fillRect(-38, -34, 10, 31);
  ctx.fillRect(28, -34, 10, 31);
  ctx.fillRect(-38, 24, 10, 31);
  ctx.fillRect(28, 24, 10, 31);

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-28, 52);
  ctx.lineTo(-34, 22);
  ctx.lineTo(-24, -34);
  ctx.lineTo(-12, -55);
  ctx.lineTo(12, -55);
  ctx.lineTo(24, -34);
  ctx.lineTo(34, 22);
  ctx.lineTo(28, 52);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#15191e";
  ctx.beginPath();
  ctx.moveTo(-18, -28);
  ctx.lineTo(-10, -46);
  ctx.lineTo(10, -46);
  ctx.lineTo(18, -28);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#9dc2c9";
  ctx.fillRect(-15, -24, 30, 22);

  ctx.fillStyle = "#e8ece8";
  ctx.fillRect(-21, 34, 42, 7);
  ctx.fillStyle = "#d7d9d4";
  ctx.fillRect(-24, 43, 48, 5);

  ctx.fillStyle = "#ffef9d";
  ctx.fillRect(-23, -49, 12, 5);
  ctx.fillRect(11, -49, 12, 5);

  if (isPlayer) {
    ctx.fillStyle = "#20242a";
    ctx.fillRect(-31, 18, 62, 8);
    ctx.fillStyle = "#ffc229";
    ctx.fillRect(-8, 18, 16, 8);
  }
  ctx.restore();
}

function drawHUD() {
  ctx.fillStyle = "rgba(12,14,17,.88)";
  ctx.fillRect(18, 18, 210, 74);
  ctx.strokeStyle = "#555a60";
  ctx.strokeRect(18.5, 18.5, 209, 73);

  ctx.fillStyle = "#9da3aa";
  ctx.font = "600 11px Chakra Petch";
  ctx.fillText("POSITION", 34, 40);
  ctx.fillText("BOOST", 34, 72);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 27px Barlow Condensed";
  ctx.fillText(`${position}`, 116, 51);
  ctx.fillStyle = "#ff5a1f";
  ctx.font = "800 14px Barlow Condensed";
  ctx.fillText("/ 4", 137, 51);

  ctx.fillStyle = "#343942";
  ctx.fillRect(98, 65, 112, 9);
  ctx.fillStyle = "#ffc229";
  ctx.fillRect(98, 65, 112 * boost / 100, 9);

  ctx.fillStyle = "rgba(12,14,17,.88)";
  ctx.fillRect(W - 228, 18, 210, 74);
  ctx.strokeStyle = "#555a60";
  ctx.strokeRect(W - 227.5, 18.5, 209, 73);
  ctx.fillStyle = "#9da3aa";
  ctx.font = "600 11px Chakra Petch";
  ctx.fillText("LAP", W - 212, 40);
  ctx.fillText("TIME", W - 212, 72);
  ctx.fillStyle = "#ffffff";
  ctx.font = "800 27px Barlow Condensed";
  ctx.fillText(distance > trackLength * 0.5 ? "2" : "1", W - 112, 51);
  ctx.font = "800 15px Barlow Condensed";
  ctx.fillText("/ 2", W - 90, 51);
  ctx.fillText(formatTime(raceTime), W - 112, 76);

  ctx.fillStyle = "#ffc229";
  ctx.fillRect(18, H - 12, (W - 36) * Math.min(1, distance / trackLength), 4);
}
