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

const player = {
  x: W * 0.5,
  y: H * 0.78,
  speed: 0,
  vx: 0,
  vy: 0,
  width: 62,
  height: 116,
  collisionTimer: 0,
  collisionCooldown: 0,
};
const rivals = [
  { x: 315, y: 120, speed: 210, color: "#e7edf1", lane: 0.32, offset: 0 },
  { x: 475, y: 80, speed: 225, color: "#ffb81f", lane: 0.5, offset: 80 },
  { x: 645, y: 175, speed: 218, color: "#cf3838", lane: 0.68, offset: 160 },
];

const obstacles = [];
const particles = [];
const conveyorObjects = [];
const conveyorZones = [
  { x: 0, y: 92, width: 205, height: 36, vx: 58, vy: 0, name: "fast-right" },
  { x: W - 205, y: 92, width: 205, height: 36, vx: -38, vy: 0, name: "slow-left" },
  { x: 0, y: 284, width: 138, height: 32, vx: 28, vy: 16, name: "slow-rise" },
  { x: W - 138, y: 284, width: 138, height: 32, vx: -68, vy: 22, name: "fast-left" },
];
const mechanicalPresses = [
  { x: 170, y: 172, width: 92, height: 176, phase: 0, cycle: 3.8, offset: 0, warned: false },
  { x: W - 262, y: 172, width: 92, height: 176, phase: 1.9, cycle: 4.6, offset: 0, warned: false },
];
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
  player.vx = 0;
  player.vy = 0;
  player.collisionTimer = 0;
  player.collisionCooldown = 0;
  obstacles.length = 0;
  particles.length = 0;
  conveyorObjects.length = 0;
  conveyorObjects.push(
    { x: 55, y: 110, width: 34, height: 19, vx: 42, side: "left", hit: false },
    { x: 140, y: 110, width: 34, height: 19, vx: 42, side: "left", hit: false },
    { x: W - 170, y: 110, width: 32, height: 19, vx: -38, side: "right", hit: false },
    { x: W - 85, y: 110, width: 32, height: 19, vx: -38, side: "right", hit: false }
  );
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
  if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(event.key.toLowerCase())) {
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
  player.collisionTimer = Math.max(0, player.collisionTimer - dt);
  player.collisionCooldown = Math.max(0, player.collisionCooldown - dt);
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
  const vertical = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  const controlSpeed = 210 + player.speed * 0.35;
  const targetVx = steer * controlSpeed;
  const targetVy = vertical * (150 + player.speed * 0.14);

  const smoothing = 1 - Math.exp(-12 * dt);
  player.vx += (targetVx - player.vx) * smoothing;
  player.vy += (targetVy - player.vy) * smoothing;
  player.x += player.vx * dt;
  player.y += player.vy * dt;

  player.y = Math.max(H * 0.18, Math.min(H * 0.88, player.y));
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
    if (rectCollision(player, rival, 36, 58)) {
      triggerCollision("rival");
      rival.x += player.x < rival.x ? 18 : -18;
    }
  });

  conveyorObjects.forEach(object => {
    object.x += object.vx * dt;
    if (object.side === "left" && object.x > 205) object.x = -34;
    if (object.side === "right" && object.x < W - 205) object.x = W;
    if (rectCollision(player, object, object.width * 0.5, object.height * 0.5)) {
      triggerCollision("conveyor");
      object.hit = true;
      object.vx *= -0.8;
    }
  });

  conveyorZones.forEach(zone => {
    const inZone =
      player.x >= zone.x - 22 &&
      player.x <= zone.x + zone.width + 22 &&
      player.y >= zone.y - 18 &&
      player.y <= zone.y + zone.height + 18;

    if (inZone) {
      player.vx += zone.vx * dt * 0.72;
      player.vy += zone.vy * dt * 0.72;
    }
  });

  const machinery = [
    { x: 26, y: 148, width: 116, height: 150 },
    { x: W - 142, y: 148, width: 116, height: 150 },
    { x: 18, y: 326, width: 128, height: 178 },
    { x: W - 146, y: 326, width: 128, height: 178 },
  ];
  machinery.forEach(machine => {
    if (rectCollision(player, machine, machine.width * 0.5, machine.height * 0.5)) {
      triggerCollision("machine");
      if (player.x < machine.x + machine.width * 0.5) player.x -= 8;
      else player.x += 8;
    }
  });

  mechanicalPresses.forEach((press, index) => {
    const cycleTime = (raceTime + press.phase) % press.cycle;
    press.active = cycleTime > press.cycle * 0.68;
    press.warning = cycleTime > press.cycle * 0.48 && cycleTime <= press.cycle * 0.68;
    press.warned = press.warning;

    const progress = press.active
      ? Math.min(1, (cycleTime - press.cycle * 0.68) / (press.cycle * 0.32))
      : 0;
    press.offset = press.active ? 118 * Math.sin(progress * Math.PI * 0.5) : 0;

    if (press.active) {
      const head = { x: press.x + press.width * 0.5, y: press.y + 32 + press.offset, width: press.width, height: 54 };
      if (rectCollision(player, head, press.width * 0.5, 27)) {
        triggerCollision(index === 0 ? "machine" : "obstacle");
        player.y += 14;
      }
    }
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
      triggerCollision("obstacle");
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

function triggerCollision(source) {
  if (player.collisionCooldown > 0) return;

  player.collisionTimer = 0.62;
  player.collisionCooldown = 0.5;
  player.speed *= source === "machine" ? 0.28 : 0.42;
  player.vx *= -0.28;
  player.vy *= -0.18;
  boost = Math.max(0, boost - (source === "machine" ? 32 : 20));
  shake = source === "machine" ? 16 : 12;

  const colors = {
    machine: ["#ff5a1f", "#ffc229"],
    obstacle: ["#ffc229", "#f7f7f2"],
    conveyor: ["#57a5a9", "#ffc229"],
    rival: ["#dce4e7", "#ff5a1f"],
  };
  const palette = colors[source] || colors.obstacle;

  for (let i = 0; i < 18; i++) {
    particles.push({
      x: player.x + (Math.random() - 0.5) * 26,
      y: player.y - 20 + (Math.random() - 0.5) * 30,
      vx: (Math.random() - 0.5) * 220,
      vy: -20 + (Math.random() - 0.5) * 180,
      life: 0.45 + Math.random() * 0.55,
      color: palette[i % palette.length],
    });
  }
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
  gradient.addColorStop(0, "#26313a");
  gradient.addColorStop(0.55, "#39454d");
  gradient.addColorStop(1, "#20282e");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  // Steel ceiling and overhead beams
  ctx.fillStyle = "#1b252b";
  ctx.fillRect(0, 0, W, 78);
  ctx.fillStyle = "#4a5a63";
  ctx.fillRect(0, 68, W, 10);
  ctx.fillStyle = "#ffb81f";
  for (let x = 40 - roadScroll * 0.08 % 180; x < W; x += 180) {
    ctx.fillRect(x, 68, 76, 5);
  }

  ctx.fillStyle = "#687984";
  ctx.fillRect(0, 78, W, 7);
  ctx.fillStyle = "#252f35";
  for (let x = -20; x < W + 40; x += 160) {
    ctx.fillRect(x, 0, 14, 78);
  }

  // Hanging pipes
  ctx.lineCap = "round";
  ctx.lineWidth = 13;
  ctx.strokeStyle = "#b05d32";
  ctx.beginPath();
  ctx.moveTo(20, 18);
  ctx.lineTo(20, 55);
  ctx.quadraticCurveTo(20, 64, 30, 64);
  ctx.lineTo(150, 64);
  ctx.stroke();
  ctx.lineWidth = 10;
  ctx.strokeStyle = "#3f8f9c";
  ctx.beginPath();
  ctx.moveTo(W - 190, 12);
  ctx.lineTo(W - 190, 48);
  ctx.quadraticCurveTo(W - 190, 62, W - 176, 62);
  ctx.lineTo(W - 20, 62);
  ctx.stroke();
  ctx.lineWidth = 5;
  ctx.strokeStyle = "#aab6ba";
  ctx.beginPath();
  ctx.moveTo(W - 95, 0);
  ctx.lineTo(W - 95, 52);
  ctx.stroke();

  // Side conveyor belts
  ctx.fillStyle = "#20272b";
  ctx.fillRect(0, 92, 205, 36);
  ctx.fillRect(W - 205, 92, 205, 36);
  ctx.fillStyle = "#7c898d";
  ctx.fillRect(0, 92, 205, 5);
  ctx.fillRect(W - 205, 92, 205, 5);

  const leftBeltOffset = (raceTime * 58) % 32;
  const rightBeltOffset = -(raceTime * 38) % 32;
  ctx.fillStyle = "#30383d";
  for (let x = leftBeltOffset - 32; x < 205; x += 32) {
    ctx.fillRect(x, 98, 24, 24);
  }
  for (let x = W - 205 + rightBeltOffset - 32; x < W; x += 32) {
    ctx.fillRect(x, 98, 24, 24);
  }

  // Belt direction indicators
  ctx.fillStyle = "#ffc229";
  ctx.font = "800 16px Chakra Petch";
  ctx.textAlign = "left";
  ctx.fillText("\u25ba", 76 + (raceTime * 58) % 76, 116);
  ctx.textAlign = "right";
  ctx.fillText("\u25c4", W - 76 - (raceTime * 38) % 76, 116);

  // Lower cross-conveyors with distinct speeds
  ctx.fillStyle = "#20272b";
  ctx.fillRect(0, 284, 138, 32);
  ctx.fillRect(W - 138, 284, 138, 32);
  ctx.fillStyle = "#30383d";
  for (let x = (raceTime * 28) % 30 - 30; x < 138; x += 30) {
    ctx.fillRect(x, 290, 22, 20);
  }
  for (let x = W - 138 - (raceTime * 68) % 30; x < W; x += 30) {
    ctx.fillRect(x, 290, 22, 20);
  }
  ctx.fillStyle = "#7de0d2";
  ctx.textAlign = "left";
  ctx.fillText("\u25ba\u25b2", 18, 304);
  ctx.fillStyle = "#ffb81f";
  ctx.textAlign = "right";
  ctx.fillText("\u25c4\u25b2", W - 18, 304);

  // Moving crates on conveyors
  ctx.fillStyle = "#f0a51a";
  for (let i = 0; i < 4; i++) {
    const x = (i * 58 - roadScroll * 0.16) % 225;
    ctx.fillRect(x, 101, 34, 19);
    ctx.fillStyle = "#bb4c25";
    ctx.fillRect(x + 4, 105, 26, 11);
    ctx.fillStyle = "#f0a51a";
  }
  ctx.fillStyle = "#57a5a9";
  for (let i = 0; i < 4; i++) {
    const x = W - 190 + ((i * 55 + roadScroll * 0.14) % 190);
    ctx.fillRect(x, 101, 32, 19);
  }

  // Factory machines on both sides
  drawMachine(26, 148, 116, 150, "#df5a32", "#f7bd28");
  drawMachine(W - 142, 148, 116, 150, "#3e9d9d", "#65cad1");
  drawMachine(18, 326, 128, 178, "#c94543", "#f28a38");
  drawMachine(W - 146, 326, 128, 178, "#5967a8", "#8f9ad6");

  // Warning signs and floor stripes
  drawWarningSign(170, 130, "HIGH\nVOLTAGE");
  drawWarningSign(W - 218, 130, "CAUTION");
  drawWarningSign(148, 338, "HOT");
  drawWarningSign(W - 196, 338, "NO\nENTRY");

  ctx.fillStyle = "#ffd12f";
  ctx.globalAlpha = 0.62;
  for (let y = 170 - roadScroll * 0.15 % 72; y < H; y += 72) {
    ctx.save();
    ctx.translate(0, y);
    ctx.fillRect(0, 0, 38, 7);
    ctx.fillRect(W - 38, 0, 38, 7);
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  mechanicalPresses.forEach(drawMechanicalPress);
}

function drawMechanicalPress(press) {
  ctx.save();
  ctx.translate(press.x, press.y);

  ctx.fillStyle = "#171d21";
  ctx.fillRect(-10, 8, 112, 18);
  ctx.fillStyle = "#67777e";
  ctx.fillRect(-4, 26, 24, 150);
  ctx.fillRect(press.width - 20, 26, 24, 150);

  ctx.fillStyle = press.warning
    ? (Math.floor(raceTime * 6) % 2 ? "#ff5a1f" : "#ffd12f")
    : press.active ? "#ff382e" : "#4d5d63";
  ctx.beginPath();
  ctx.arc(18, 0, 9, 0, Math.PI * 2);
  ctx.arc(press.width - 18, 0, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#20272b";
  ctx.fillRect(42, 22, 8, 34 + press.offset);
  ctx.fillStyle = "#9dabb0";
  ctx.fillRect(38, 24, 16, 26 + press.offset);

  ctx.fillStyle = press.active ? "#ff5a1f" : "#d6dcda";
  ctx.fillRect(-2, 42 + press.offset, press.width + 4, 54);
  ctx.fillStyle = press.active ? "#6d1d18" : "#707d81";
  ctx.fillRect(8, 52 + press.offset, press.width - 16, 34);
  ctx.fillStyle = "#ffb81f";
  ctx.fillRect(18, 59 + press.offset, press.width - 36, 7);

  ctx.fillStyle = "#30393e";
  ctx.fillRect(-6, 150, press.width + 12, 26);
  ctx.fillStyle = press.active ? "#ff382e" : "#50b49b";
  ctx.fillRect(12, 158, 18, 10);
  ctx.fillRect(press.width - 30, 158, 18, 10);

  ctx.restore();
}

function drawMachine(x, y, width, height, bodyColor, accentColor) {
  ctx.fillStyle = "rgba(13,17,20,.32)";
  ctx.fillRect(x - 8, y + height - 5, width + 16, 16);
  ctx.fillStyle = "#30393e";
  ctx.fillRect(x - 6, y - 12, width + 12, 16);
  ctx.fillStyle = bodyColor;
  ctx.fillRect(x, y, width, height);
  ctx.fillStyle = accentColor;
  ctx.fillRect(x + 8, y + 18, width - 16, 12);
  ctx.fillStyle = "#20272b";
  ctx.fillRect(x + 16, y + 44, width - 32, 42);
  ctx.fillStyle = "#77b9be";
  ctx.beginPath();
  ctx.arc(x + width / 2, y + 65, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#161c20";
  ctx.fillRect(x + 14, y + height - 34, width - 28, 18);
  ctx.fillStyle = accentColor;
  ctx.fillRect(x + width - 23, y + 12, 7, 7);
}

function drawWarningSign(x, y, text) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = "#1b2024";
  ctx.fillRect(-2, 42, 4, 38);
  ctx.fillStyle = "#ffc229";
  ctx.beginPath();
  ctx.moveTo(34, 0);
  ctx.lineTo(68, 58);
  ctx.lineTo(0, 58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#202329";
  ctx.beginPath();
  ctx.moveTo(34, 10);
  ctx.lineTo(59, 51);
  ctx.lineTo(9, 51);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffc229";
  ctx.font = "800 14px Barlow Condensed";
  ctx.textAlign = "center";
  text.split("\n").forEach((line, i) => ctx.fillText(line, 34, 34 + i * 13));
  ctx.restore();
}

function drawRoad() {
  ctx.fillStyle = "#343a3d";
  ctx.beginPath();
  ctx.moveTo(roadEdges(82).left, 82);
  ctx.lineTo(roadEdges(82).right, 82);
  ctx.lineTo(roadEdges(H).right, H);
  ctx.lineTo(roadEdges(H).left, H);
  ctx.closePath();
  ctx.fill();

  // Reflections and subtle tire marks
  ctx.strokeStyle = "rgba(180,205,210,.10)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const y = (i * 67 - roadScroll * 0.9) % 620;
    if (y > 82) {
      const e = roadEdges(y);
      ctx.beginPath();
      ctx.moveTo(e.center - 95, y);
      ctx.lineTo(e.center - 55, y + 18);
      ctx.moveTo(e.center + 95, y);
      ctx.lineTo(e.center + 55, y + 18);
      ctx.stroke();
    }
  }

  ctx.strokeStyle = "#ffb81f";
  ctx.lineWidth = 5;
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

  if (isPlayer) {
    const collisionActive = player.collisionTimer > 0;
    const runningActive = player.speed > 18;
    const steering = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);

    if (collisionActive) {
      ctx.translate(
        Math.sin(raceTime * 55) * 5,
        Math.cos(raceTime * 43) * 3
      );
      ctx.rotate(Math.sin(raceTime * 38) * 0.09);
    } else if (runningActive) {
      ctx.rotate(steering * 0.035);
      ctx.translate(0, Math.sin(raceTime * 18) * 1.2);
    } else {
      ctx.translate(0, Math.sin(raceTime * 3) * 1.5);
    }
  }

  ctx.fillStyle = "rgba(0,0,0,.32)";
  ctx.beginPath();
  ctx.ellipse(0, 42, 38, 14, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#111318";
  ctx.fillRect(-38, -34, 10, 31);
  ctx.fillRect(28, -34, 10, 31);
  ctx.fillRect(-38, 24, 10, 31);
  ctx.fillRect(28, 24, 10, 31);

  if (isPlayer) {
    const wheelRoll = raceTime * player.speed * 0.055;
    ctx.strokeStyle = "#626b70";
    ctx.lineWidth = 2;
    [-33, 33].forEach(wheelX => {
      [-19, 39].forEach(wheelY => {
        ctx.beginPath();
        ctx.moveTo(wheelX - 3, wheelY);
        ctx.lineTo(wheelX + 3 * Math.sin(wheelRoll), wheelY + 3 * Math.cos(wheelRoll));
        ctx.stroke();
      });
    });
  }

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

  if (isPlayer) {
    ctx.fillStyle = "#f4eee0";
    ctx.beginPath();
    ctx.arc(0, -30, 10, Math.PI, 0);
    ctx.lineTo(10, -20);
    ctx.lineTo(-10, -20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#20272b";
    ctx.fillRect(-6, -29, 12, 8);
    ctx.fillStyle = "#ffc229";
    ctx.fillRect(-9, -19, 18, 3);
  }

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

    const running = player.speed > 18;
    const boosting = (keys[" "] || keys.shift) && boost > 0 && running;

    if (running) {
      ctx.fillStyle = "rgba(180,220,225,.42)";
      const trailLength = boosting ? 28 : 12;
      ctx.fillRect(-20, 54, 7, trailLength);
      ctx.fillRect(13, 54, 7, trailLength);
    }

    if (boosting) {
      ctx.fillStyle = "#fff4a6";
      ctx.beginPath();
      ctx.moveTo(-12, 52);
      ctx.lineTo(-7, 78 + Math.sin(raceTime * 32) * 5);
      ctx.lineTo(-2, 52);
      ctx.moveTo(12, 52);
      ctx.lineTo(7, 78 + Math.cos(raceTime * 32) * 5);
      ctx.lineTo(2, 52);
      ctx.fill();
      ctx.fillStyle = "#ff8a24";
      ctx.beginPath();
      ctx.moveTo(-13, 52);
      ctx.lineTo(-7, 66);
      ctx.lineTo(-1, 52);
      ctx.moveTo(13, 52);
      ctx.lineTo(7, 66);
      ctx.lineTo(1, 52);
      ctx.fill();
    }

    if (player.collisionTimer > 0) {
      ctx.strokeStyle = "#ff5a1f";
      ctx.lineWidth = 5;
      ctx.strokeRect(-37, -58, 74, 116);
      ctx.fillStyle = "rgba(255,90,31,.28)";
      ctx.fillRect(-34, -55, 68, 110);
    }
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
