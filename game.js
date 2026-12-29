const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const startScreen = document.getElementById("startScreen");
const startButton = document.getElementById("startButton");
const completeScreen = document.getElementById("completeScreen");
const completeEyebrowEl = document.getElementById("completeEyebrow");
const completeMessageEl = document.getElementById("completeMessage");
const nextLevelButton = document.getElementById("nextLevelButton");
const restartButton = document.getElementById("restartButton");
const completeMenuButton = document.getElementById("completeMenuButton");
const completeTimeEl = document.getElementById("completeTime");
const completeCollisionsEl = document.getElementById("completeCollisions");
const gameOverScreen = document.getElementById("gameOverScreen");
const gameOverCollisionsEl = document.getElementById("gameOverCollisions");
const retryLevelButton = document.getElementById("retryLevelButton");
const gameOverMenuButton = document.getElementById("gameOverMenuButton");
const hudRestartButton = document.getElementById("hudRestartButton");
const hudNextLevelButton = document.getElementById("hudNextLevelButton");
const hudMenuButton = document.getElementById("hudMenuButton");
const statusTextEl = document.getElementById("statusText");
const patternButtons = [...document.querySelectorAll(".pattern-button")];
const patternPanel = document.querySelector(".pattern-panel");

const W = 960;
const H = 540;
let running = false;
let paused = false;
let gameState = "menu"; // "menu" | "playing" | "complete" | "gameover"
let lastTime = 0;
let simulationTime = 0;
let renderScaleX = 1;
let renderScaleY = 1;
let activePattern = "circle";
let collisionCount = 0;
let blocked = false;
let collisionLatched = false;
let resetFlash = 0;
let shakeIntensity = 0;
let collisionFlash = 0;
let particles = [];
const training = {
  manualUsed: false,
  patternUsed: false,
  hazardSeen: false,
};
let levelComplete = false;
let gameOver = false;
let timeRemaining = null;
const keys = {};
const manualTarget = { x: null, y: null };
const LEVELS = [
  {
    name: "LEVEL 1 // TRAINING",
    timeLimit: null,
    pressSpeedMultiplier: 1.7,
    crateSpeedFactor: 0.42,
    conveyors: [
      { x: 250, y: 355, width: 320, height: 38, speed: 54, direction: 1 },
      { x: 630, y: 355, width: 250, height: 38, speed: 38, direction: -1 },
    ],
    conveyorCrates: [
      { conveyor: 0, offset: 48, width: 34, height: 24 },
      { conveyor: 0, offset: 190, width: 34, height: 24 },
      { conveyor: 1, offset: 70, width: 38, height: 24 },
    ],
    presses: [
      { x: 820, y: 118, width: 74, height: 205, phase: 0, cycle: 4.2 },
      { x: 292, y: 118, width: 70, height: 205, phase: 2.1, cycle: 5.2 },
    ],
    obstacles: [
      { type: "rect", x: 356, y: 168, width: 92, height: 176, label: "A-17" },
      { type: "rect", x: 704, y: 282, width: 128, height: 82, label: "B-09" },
      { type: "circle", x: 535, y: 405, r: 42, label: "H-12" },
    ],
    movingBlockers: [
      { axis: "x", x: 560, y: 190, width: 54, height: 34, range: 64, speed: 0.75, phase: 0, label: "M-01" },
    ],
    route: [
      { x: 240, y: 300 },
      { x: 255, y: 165 },
      { x: 400, y: 135 },
      { x: 478, y: 215 },
      { x: 500, y: 310 },
    ],
  },
  {
    name: "LEVEL 2 // ADVANCED FACTORY",
    timeLimit: 35,
    pressSpeedMultiplier: 0.85,
    crateSpeedFactor: 1.15,
    conveyors: [
      { x: 240, y: 348, width: 300, height: 34, speed: 120, direction: 1 },
      { x: 580, y: 240, width: 280, height: 34, speed: 140, direction: -1 },
    ],
    conveyorCrates: [
      { conveyor: 0, offset: 20, width: 36, height: 22 },
      { conveyor: 0, offset: 140, width: 36, height: 22 },
      { conveyor: 1, offset: 40, width: 40, height: 22 },
      { conveyor: 1, offset: 180, width: 40, height: 22 },
    ],
    presses: [
      { x: 300, y: 118, width: 64, height: 205, phase: 0, cycle: 2.6 },
      { x: 468, y: 118, width: 64, height: 205, phase: 1.3, cycle: 2.4 },
      { x: 760, y: 118, width: 64, height: 205, phase: 0.7, cycle: 2.2 },
    ],
    obstacles: [
      { type: "rect", x: 376, y: 175, width: 78, height: 150, label: "C-04" },
      { type: "rect", x: 560, y: 318, width: 110, height: 78, label: "D-11" },
      { type: "rect", x: 700, y: 305, width: 92, height: 74, label: "E-22" },
      { type: "circle", x: 295, y: 405, r: 34, label: "H-03" },
      { type: "circle", x: 505, y: 412, r: 34, label: "H-08" },
    ],
    movingBlockers: [
      { axis: "x", x: 560, y: 165, width: 58, height: 30, range: 82, speed: 1.15, phase: 0.4, label: "M-01" },
      { axis: "y", x: 645, y: 200, width: 32, height: 56, range: 60, speed: 1.05, phase: 1.8, label: "M-02" },
    ],
    route: [
      { x: 235, y: 305 },
      { x: 248, y: 185 },
      { x: 345, y: 135 },
      { x: 410, y: 155 },
      { x: 465, y: 265 },
      { x: 520, y: 310 },
    ],
  },
];

let currentLevelIndex = 0;
let conveyors = [];
let conveyorCrates = [];
let presses = [];
let obstacles = [];
let movingBlockers = [];
let raceRoute = [];
let startPoint = { x: 0, y: 0 };
let finishPoint = { x: 0, y: 0 };
const ROUTE_POINT_RADIUS = 30;
let conveyorAnimation = 0;

function loadLevel(index) {
  currentLevelIndex = index;
  const level = LEVELS[currentLevelIndex];
  conveyors = level.conveyors.map(c => ({ ...c }));
  conveyorCrates = level.conveyorCrates.map(c => ({ ...c }));
  presses = level.presses.map(p => ({ ...p }));
  obstacles = level.obstacles.map(o => ({ ...o }));
  movingBlockers = (level.movingBlockers || []).map(b => ({
    ...b,
    currentX: b.x,
    currentY: b.y,
  }));
  raceRoute = level.route.map(pt => ({ ...pt }));
  startPoint = raceRoute[0];
  finishPoint = raceRoute[raceRoute.length - 1];
  timeRemaining = level.timeLimit;
  gameOver = false;
  if (statusTextEl) statusTextEl.textContent = level.name;
}

const base = { x: 170, y: 440 };
const links = [158, 132, 92];
const arm = {
  angles: [-0.7, 0.15, 0.1],
  target: { x: 610, y: 270 },
  endTrail: [],
};

loadLevel(0);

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
requestAnimationFrame(resizeCanvas);

function setGameState(state) {
  gameState = state;
  startScreen.classList.toggle("hidden", state !== "menu");
  completeScreen.classList.toggle("hidden", state !== "complete");
  gameOverScreen.classList.toggle("hidden", state !== "gameover");
}

function goToMainMenu() {
  running = false;
  paused = false;
  loadLevel(0);
  resetArm();
  setGameState("menu");
  draw();
}

function startArm() {
  running = true;
  paused = false;
  lastTime = performance.now();
  setGameState("playing");
  requestAnimationFrame(loop);
}

function restartCurrentLevel() {
  resetArm();
  paused = false;
  lastTime = performance.now();
  setGameState("playing");
  if (!running) {
    running = true;
    requestAnimationFrame(loop);
  }
}

function goToNextLevel() {
  loadLevel((currentLevelIndex + 1) % LEVELS.length);
  restartCurrentLevel();
}

startButton.addEventListener("click", startArm);
nextLevelButton.addEventListener("click", goToNextLevel);
restartButton.addEventListener("click", restartCurrentLevel);
retryLevelButton.addEventListener("click", restartCurrentLevel);
completeMenuButton.addEventListener("click", goToMainMenu);
gameOverMenuButton.addEventListener("click", goToMainMenu);
hudRestartButton.addEventListener("click", restartCurrentLevel);
hudNextLevelButton.addEventListener("click", goToNextLevel);
hudMenuButton.addEventListener("click", goToMainMenu);

function resetArm() {
  arm.angles = [-0.7, 0.15, 0.1];
  arm.target = { x: startPoint.x, y: startPoint.y };
  arm.endTrail = [];
  manualTarget.x = null;
  manualTarget.y = null;
  collisionCount = 0;
  blocked = false;
  collisionLatched = false;
  simulationTime = 0;
  resetFlash = 1;
  shakeIntensity = 0;
  collisionFlash = 0;
  particles = [];
  conveyorAnimation = 0;
  const level = LEVELS[currentLevelIndex];
  conveyorCrates = level.conveyorCrates.map(c => ({ ...c }));
  training.manualUsed = false;
  training.patternUsed = false;
  training.hazardSeen = false;
  levelComplete = false;
  gameOver = false;
  timeRemaining = LEVELS[currentLevelIndex].timeLimit;
  completeScreen.classList.add("hidden");
  gameOverScreen.classList.add("hidden");
  patternPanel.classList.remove("training-complete");
}

function setPattern(pattern) {
  activePattern = pattern;
  arm.endTrail = [];
  if (running) training.patternUsed = true;
  patternButtons.forEach(button => {
    button.classList.toggle("active", button.dataset.pattern === pattern);
  });
}

patternButtons.forEach(button => {
  button.addEventListener("click", () => setPattern(button.dataset.pattern));
});

window.addEventListener("keydown", event => {
  const key = event.key.toLowerCase();
  if (["1", "2", "3", "4", " ", "r"].includes(key)) event.preventDefault();
  keys[key] = true;
  if (key.startsWith("arrow")) event.preventDefault();
  if (key === "1") setPattern("circle");
  if (key === "2") setPattern("linear");
  if (key === "3") setPattern("zigzag");
  if (key === "4") setPattern("wave");
  if (key === " ") {
    if (gameState === "playing") paused = !paused;
  }
  if (key === "r" && gameState !== "menu") restartCurrentLevel();
});

window.addEventListener("keyup", event => {
  keys[event.key.toLowerCase()] = false;
});

function loop(time) {
  if (!running) return;
  const dt = Math.min((time - lastTime) / 1000, 0.033);
  lastTime = time;
  if (!paused) update(dt);
  draw();
  requestAnimationFrame(loop);
}

function patternTarget(time) {
  if (activePattern === "linear") {
    const p = (Math.sin(time * 0.75) + 1) / 2;
    return { x: 430 + p * 320, y: 205 };
  }
  if (activePattern === "zigzag") {
    const phase = (time * 0.35) % 1;
    const row = Math.floor((time * 0.35) % 4);
    const y = 170 + row * 76;
    return {
      x: row % 2 === 0 ? 430 + phase * 330 : 760 - phase * 330,
      y,
    };
  }
  if (activePattern === "wave") {
    const p = ((time * 0.12) % 1);
    return { x: 430 + p * 330, y: 300 + Math.sin(time * 2.1) * 90 };
  }
  return {
    x: 620 + Math.cos(time * 0.72) * 155,
    y: 300 + Math.sin(time * 0.72) * 132,
  };
}

function spawnParticles(x, y, count, color, speed = 120) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const mag = (0.3 + Math.random() * 0.7) * speed;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * mag,
      vy: Math.sin(angle) * mag,
      life: 0.35 + Math.random() * 0.35,
      maxLife: 0.7,
      size: 2 + Math.random() * 3,
      color,
    });
  }
}

function updateParticles(dt) {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.life -= dt;
    if (p.life <= 0) particles.splice(i, 1);
  }
}

function drawParticles() {
  particles.forEach(p => {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  });
  ctx.globalAlpha = 1;
}

function update(dt) {
  simulationTime += dt;
  resetFlash = Math.max(0, resetFlash - dt);
  shakeIntensity = Math.max(0, shakeIntensity - dt * 18);
  collisionFlash = Math.max(0, collisionFlash - dt * 2.5);
  updateParticles(dt);
  if (timeRemaining !== null && !levelComplete && !gameOver) {
    timeRemaining = Math.max(0, timeRemaining - dt);
    if (timeRemaining <= 0) {
      gameOver = true;
      paused = true;
      gameOverCollisionsEl.textContent = String(collisionCount);
      setGameState("gameover");
      return;
    }
  }
  conveyorAnimation += dt;
  updateConveyors(dt);
  updatePresses();
  updateMovingBlockers();

  const manualX = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
  const manualY = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
  if (manualX !== 0 || manualY !== 0) {
    training.manualUsed = true;
    if (manualTarget.x === null) {
      manualTarget.x = arm.target.x;
      manualTarget.y = arm.target.y;
    }
    manualTarget.x = Math.max(260, Math.min(900, manualTarget.x + manualX * 180 * dt));
    manualTarget.y = Math.max(100, Math.min(430, manualTarget.y + manualY * 180 * dt));
    arm.target = { x: manualTarget.x, y: manualTarget.y };
  } else {
    manualTarget.x = null;
    manualTarget.y = null;
    arm.target = patternTarget(simulationTime);
  }

  const candidate = arm.angles.slice();
  solveIK(candidate, arm.target);

  const candidateSegments = getSegments(base, candidate);
  blocked = candidateSegments.some(segment =>
    hitsObstacles(segment) || hitsConveyors(segment) || hitsPresses(segment) || hitsMovingBlockers(segment)
  );

  if (blocked && !collisionLatched) {
    collisionCount++;
    training.hazardSeen = true;
    shakeIntensity = 6;
    collisionFlash = 0.55;
    const hitEnd = candidateSegments[candidateSegments.length - 1].b;
    spawnParticles(hitEnd.x, hitEnd.y, 12, "#ff5a1f", 160);
    spawnParticles(hitEnd.x, hitEnd.y, 6, "#ffc229", 110);
  }
  collisionLatched = blocked;

  if (!blocked) {
    arm.angles = candidate;
  } else {
    arm.angles = arm.angles.map((angle, i) => angle + (candidate[i] - angle) * 0.03);
  }

  const finalSegments = getSegments(base, arm.angles);
  const finalEnd = finalSegments[finalSegments.length - 1].b;
  if (!blocked) {
    arm.endTrail.push({ x: finalEnd.x, y: finalEnd.y });
    if (arm.endTrail.length > 110) arm.endTrail.shift();
  }

  if (!levelComplete && Math.hypot(finalEnd.x - finishPoint.x, finalEnd.y - finishPoint.y) <= ROUTE_POINT_RADIUS) {
    levelComplete = true;
    paused = true;
    const levelNumber = currentLevelIndex + 1;
    const hasNextLevel = currentLevelIndex < LEVELS.length - 1;
    completeEyebrowEl.textContent = `${LEVELS[currentLevelIndex].name} // COMPLETE`;
    completeMessageEl.textContent = hasNextLevel
      ? `You guided the robotic arm along the Level ${levelNumber} racing route.`
      : `You conquered the advanced factory course!`;
    nextLevelButton.style.display = hasNextLevel ? "" : "none";
    completeTimeEl.textContent = `${simulationTime.toFixed(1)}s`;
    completeCollisionsEl.textContent = String(collisionCount);
    spawnParticles(finishPoint.x, finishPoint.y, 26, "#78d1c8", 190);
    spawnParticles(finishPoint.x, finishPoint.y, 22, "#ffc229", 170);
    setGameState("complete");
  }
}

function updateConveyors(dt) {
  const speedFactor = LEVELS[currentLevelIndex].crateSpeedFactor;
  conveyorCrates.forEach(crate => {
    const belt = conveyors[crate.conveyor];
    crate.offset += belt.speed * speedFactor * belt.direction * dt;
    if (crate.offset > belt.width - crate.width) crate.offset = 0;
    if (crate.offset < 0) crate.offset = belt.width - crate.width;
  });
}

function updatePresses() {
  const speedMult = LEVELS[currentLevelIndex].pressSpeedMultiplier;
  presses.forEach(press => {
    const trainingCycle = press.cycle * speedMult;
    const cycleTime = (simulationTime + press.phase) % trainingCycle;
    const warningTime = trainingCycle * 0.68;
    const activeTime = trainingCycle * 0.76;
    press.warning = cycleTime >= warningTime && cycleTime < activeTime;
    press.active = cycleTime >= activeTime;
    const progress = press.active
      ? Math.min(1, (cycleTime - activeTime) / (trainingCycle - activeTime))
      : 0;
    press.headOffset = press.active ? 118 * Math.sin(progress * Math.PI) : 0;
  });
}

function updateMovingBlockers() {
  movingBlockers.forEach(blocker => {
    const offset = Math.sin(simulationTime * blocker.speed + blocker.phase) * blocker.range;
    blocker.currentX = blocker.axis === "x" ? blocker.x + offset : blocker.x;
    blocker.currentY = blocker.axis === "y" ? blocker.y + offset : blocker.y;
  });
}

function hitsMovingBlockers(segment) {
  const pad = 4; // small forgiveness inset for fair collision timing
  return movingBlockers.some(blocker => segmentIntersectsRect(segment.a, segment.b, {
    x: blocker.currentX + pad,
    y: blocker.currentY + pad,
    width: Math.max(4, blocker.width - pad * 2),
    height: Math.max(4, blocker.height - pad * 2),
  }));
}

function getSegments(origin, angles) {
  const segments = [];
  let p = { x: origin.x, y: origin.y };
  let absoluteAngle = 0;
  angles.forEach((angle, i) => {
    absoluteAngle += angle;
    const q = {
      x: p.x + Math.cos(absoluteAngle) * links[i],
      y: p.y + Math.sin(absoluteAngle) * links[i],
    };
    segments.push({ a: p, b: q });
    p = q;
  });
  return segments;
}

function solveIK(angles, target) {
  for (let iteration = 0; iteration < 14; iteration++) {
    let segments = getSegments(base, angles);
    let end = segments[segments.length - 1].b;
    if (Math.hypot(target.x - end.x, target.y - end.y) < 3) break;

    for (let i = angles.length - 1; i >= 0; i--) {
      segments = getSegments(base, angles);
      end = segments[segments.length - 1].b;
      let joint = base;
      for (let j = 0; j < i; j++) joint = segments[j].b;

      const toEnd = Math.atan2(end.y - joint.y, end.x - joint.x);
      const toTarget = Math.atan2(target.y - joint.y, target.x - joint.x);
      let correction = toTarget - toEnd;
      while (correction > Math.PI) correction -= Math.PI * 2;
      while (correction < -Math.PI) correction += Math.PI * 2;
      angles[i] += correction * (i === 0 ? 0.72 : 0.9);
      angles[i] = Math.max(-2.35, Math.min(2.35, angles[i]));
    }
  }
}

function pointSegmentDistance(px, py, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSquared = dx * dx + dy * dy;
  if (lengthSquared === 0) return Math.hypot(px - a.x, py - a.y);
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / lengthSquared));
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

function segmentIntersectsRect(a, b, rect) {
  const left = rect.x;
  const right = rect.x + rect.width;
  const top = rect.y;
  const bottom = rect.y + rect.height;
  if (a.x >= left && a.x <= right && a.y >= top && a.y <= bottom) return true;
  if (b.x >= left && b.x <= right && b.y >= top && b.y <= bottom) return true;
  const edges = [
    [{ x: left, y: top }, { x: right, y: top }],
    [{ x: right, y: top }, { x: right, y: bottom }],
    [{ x: right, y: bottom }, { x: left, y: bottom }],
    [{ x: left, y: bottom }, { x: left, y: top }],
  ];
  return edges.some(edge => linesIntersect(a, b, edge[0], edge[1]));
}

function linesIntersect(a, b, c, d) {
  const cross = (p, q, r) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x);
  const abC = cross(a, b, c);
  const abD = cross(a, b, d);
  const cdA = cross(c, d, a);
  const cdB = cross(c, d, b);
  return ((abC <= 0 && abD >= 0) || (abC >= 0 && abD <= 0))
    && ((cdA <= 0 && cdB >= 0) || (cdA >= 0 && cdB <= 0));
}

function hitsObstacles(segment) {
  return obstacles.some(obstacle => {
    if (obstacle.type === "circle") {
      return pointSegmentDistance(obstacle.x, obstacle.y, segment.a, segment.b) < obstacle.r;
    }
    return segmentIntersectsRect(segment.a, segment.b, obstacle);
  });
}

function hitsConveyors(segment) {
  return conveyors.some(belt => {
    if (segmentIntersectsRect(segment.a, segment.b, belt)) return true;
    return conveyorCrates.some(crate => {
      if (crate.conveyor !== conveyors.indexOf(belt)) return false;
      return segmentIntersectsRect(segment.a, segment.b, {
        x: belt.x + crate.offset,
        y: belt.y + 7,
        width: crate.width,
        height: crate.height,
      });
    });
  });
}

function hitsPresses(segment) {
  return presses.some(press => {
    if (!press.active) return false;
    return segmentIntersectsRect(segment.a, segment.b, {
      x: press.x,
      y: press.y + 64 + press.headOffset,
      width: press.width,
      height: 54,
    });
  });
}

function draw() {
  ctx.clearRect(0, 0, W, H);
  ctx.save();
  if (shakeIntensity > 0.1) {
    const sx = (Math.random() - 0.5) * shakeIntensity * 2;
    const sy = (Math.random() - 0.5) * shakeIntensity * 2;
    ctx.translate(sx, sy);
  }
  drawWorkspace();
  drawGrid();
  drawRaceRoute();
  drawConveyors();
  drawPresses();
  drawObstacles();
  drawMovingBlockers();
  drawTarget();
  drawTrail();
  drawArm();
  drawParticles();
  ctx.restore();
  if (collisionFlash > 0.01) {
    ctx.fillStyle = `rgba(255, 56, 46, ${collisionFlash * 0.22})`;
    ctx.fillRect(0, 0, W, H);
  }
  drawHUD();
}

function drawWorkspace() {
  const gradient = ctx.createLinearGradient(0, 0, 0, H);
  gradient.addColorStop(0, "#26313a");
  gradient.addColorStop(1, "#151a1f");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, W, H);

  ctx.fillStyle = "#1a2025";
  ctx.fillRect(0, 474, W, 66);
  ctx.fillStyle = "#59676d";
  ctx.fillRect(0, 468, W, 6);
  ctx.fillStyle = "#ffb81f";
  for (let x = -40 + (simulationTime * 8) % 80; x < W; x += 80) {
    ctx.beginPath();
    ctx.moveTo(x, 474);
    ctx.lineTo(x + 28, 474);
    ctx.lineTo(x - 6, 540);
    ctx.lineTo(x - 34, 540);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGrid() {
  ctx.strokeStyle = "rgba(180, 205, 210, 0.07)";
  ctx.lineWidth = 1;
  for (let x = 0; x < W; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 468);
    ctx.stroke();
  }
  for (let y = 12; y < 468; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }
}

function drawRaceRoute() {
  ctx.save();

  // Route track line
  ctx.beginPath();
  raceRoute.forEach((pt, i) => {
    if (i === 0) ctx.moveTo(pt.x, pt.y);
    else ctx.lineTo(pt.x, pt.y);
  });
  ctx.strokeStyle = "rgba(120, 209, 200, 0.22)";
  ctx.lineWidth = 18;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();

  ctx.strokeStyle = "rgba(255, 194, 41, 0.85)";
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 10]);
  ctx.lineDashOffset = -simulationTime * 28;
  ctx.stroke();
  ctx.setLineDash([]);

  // Direction chevrons along segments
  ctx.fillStyle = "rgba(255, 194, 41, 0.85)";
  for (let i = 0; i < raceRoute.length - 1; i++) {
    const a = raceRoute[i];
    const b = raceRoute[i + 1];
    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    const angle = Math.atan2(b.y - a.y, b.x - a.x);
    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(angle);
    ctx.beginPath();
    ctx.moveTo(7, 0);
    ctx.lineTo(-5, -5);
    ctx.lineTo(-2, 0);
    ctx.lineTo(-5, 5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  // Starting point
  const pulse = 1 + Math.sin(simulationTime * 4) * 0.1;
  ctx.fillStyle = "rgba(120, 209, 200, 0.18)";
  ctx.beginPath();
  ctx.arc(startPoint.x, startPoint.y, 26 * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#78d1c8";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(startPoint.x, startPoint.y, 20, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = "#78d1c8";
  ctx.beginPath();
  ctx.arc(startPoint.x, startPoint.y, 7, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = "800 10px Chakra Petch";
  ctx.textAlign = "center";
  ctx.fillText("START", startPoint.x, startPoint.y + 34);

  // Finish line (checkered marker)
  ctx.fillStyle = "rgba(255, 194, 41, 0.18)";
  ctx.beginPath();
  ctx.arc(finishPoint.x, finishPoint.y, 30 * pulse, 0, Math.PI * 2);
  ctx.fill();

  const size = 28;
  const cells = 4;
  const cell = size / cells;
  const fx = finishPoint.x - size / 2;
  const fy = finishPoint.y - size / 2;
  for (let row = 0; row < cells; row++) {
    for (let col = 0; col < cells; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? "#ffffff" : "#15191d";
      ctx.fillRect(fx + col * cell, fy + row * cell, cell, cell);
    }
  }
  ctx.strokeStyle = "#ffc229";
  ctx.lineWidth = 3;
  ctx.strokeRect(fx - 2, fy - 2, size + 4, size + 4);
  ctx.fillStyle = "#ffc229";
  ctx.font = "800 10px Chakra Petch";
  ctx.textAlign = "center";
  ctx.fillText("FINISH", finishPoint.x, finishPoint.y + 34);

  ctx.restore();
}

function drawConveyors() {
  conveyors.forEach(belt => {
    ctx.fillStyle = "#20262b";
    ctx.fillRect(belt.x - 8, belt.y - 7, belt.width + 16, belt.height + 14);
    ctx.fillStyle = "#59676d";
    ctx.fillRect(belt.x, belt.y, belt.width, belt.height);

    ctx.fillStyle = "#30383d";
    const beltOffset = (conveyorAnimation * belt.speed * 0.42 * belt.direction) % 32;
    for (let x = beltOffset - 32; x < belt.width; x += 32) {
      ctx.fillRect(belt.x + x, belt.y + 8, 24, belt.height - 16);
    }

    ctx.fillStyle = "#ffc229";
    ctx.font = "800 14px Chakra Petch";
    ctx.textAlign = belt.direction > 0 ? "left" : "right";
    ctx.fillText(belt.direction > 0 ? "\u25ba" : "\u25c4",
      belt.direction > 0 ? belt.x + 12 : belt.x + belt.width - 12,
      belt.y + 25);
  });

  conveyorCrates.forEach(crate => {
    const belt = conveyors[crate.conveyor];
    const x = belt.x + crate.offset;
    ctx.fillStyle = "#e5a321";
    ctx.fillRect(x, belt.y + 7, crate.width, crate.height);
    ctx.fillStyle = "#7d3d2b";
    ctx.fillRect(x + 5, belt.y + 12, crate.width - 10, 8);
  });
}

function drawPresses() {
  presses.forEach(press => {
    ctx.fillStyle = "#20262b";
    ctx.fillRect(press.x - 9, press.y + 2, press.width + 18, 26);
    ctx.fillStyle = "#69777d";
    ctx.fillRect(press.x + 8, press.y + 28, 14, 205);
    ctx.fillRect(press.x + press.width - 22, press.y + 28, 14, 205);

    ctx.fillStyle = press.warning
      ? (Math.floor(simulationTime * 8) % 2 ? "#ff5a1f" : "#ffc229")
      : press.active ? "#ff382e" : "#50b49b";
    ctx.beginPath();
    ctx.arc(press.x + 18, press.y + 14, 8, 0, Math.PI * 2);
    ctx.arc(press.x + press.width - 18, press.y + 14, 8, 0, Math.PI * 2);
    ctx.fill();

    const headY = press.y + 64 + press.headOffset;
    ctx.fillStyle = press.active ? "#ff5a1f" : "#cbd3d2";
    ctx.fillRect(press.x, headY, press.width, 54);
    ctx.fillStyle = "#707d81";
    ctx.fillRect(press.x + 10, headY + 10, press.width - 20, 34);
    ctx.fillStyle = "#ffc229";
    ctx.fillRect(press.x + 18, headY + 18, press.width - 36, 7);

    ctx.fillStyle = "#30383d";
    ctx.fillRect(press.x - 5, press.y + 194, press.width + 10, 26);
  });
}

function drawObstacles() {
  obstacles.forEach(obstacle => {
    if (obstacle.type === "rect") {
      ctx.fillStyle = "#252b30";
      ctx.fillRect(obstacle.x - 7, obstacle.y - 7, obstacle.width + 14, obstacle.height + 14);
      ctx.fillStyle = "#ba4d32";
      ctx.fillRect(obstacle.x, obstacle.y, obstacle.width, obstacle.height);
      ctx.fillStyle = "#e9a428";
      ctx.fillRect(obstacle.x + 8, obstacle.y + 8, obstacle.width - 16, 10);
      ctx.fillStyle = "#20242a";
      ctx.font = "800 12px Chakra Petch";
      ctx.textAlign = "center";
      ctx.fillText(obstacle.label, obstacle.x + obstacle.width / 2, obstacle.y + obstacle.height / 2);
    } else {
      ctx.fillStyle = "#20262a";
      ctx.beginPath();
      ctx.arc(obstacle.x, obstacle.y, obstacle.r + 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#4a8f91";
      ctx.beginPath();
      ctx.arc(obstacle.x, obstacle.y, obstacle.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#9dd0d1";
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(obstacle.x, obstacle.y, obstacle.r - 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = "#15191d";
      ctx.font = "800 12px Chakra Petch";
      ctx.textAlign = "center";
      ctx.fillText(obstacle.label, obstacle.x, obstacle.y + 4);
    }
  });
}

function drawMovingBlockers() {
  movingBlockers.forEach(blocker => {
    // Draw predictable travel rail
    ctx.save();
    ctx.strokeStyle = "rgba(255, 194, 41, 0.28)";
    ctx.lineWidth = 4;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    if (blocker.axis === "x") {
      const cy = blocker.y + blocker.height / 2;
      ctx.moveTo(blocker.x - blocker.range + blocker.width / 2, cy);
      ctx.lineTo(blocker.x + blocker.range + blocker.width / 2, cy);
    } else {
      const cx = blocker.x + blocker.width / 2;
      ctx.moveTo(cx, blocker.y - blocker.range + blocker.height / 2);
      ctx.lineTo(cx, blocker.y + blocker.range + blocker.height / 2);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Draw blocker body
    const x = blocker.currentX;
    const y = blocker.currentY;
    ctx.fillStyle = "#20242a";
    ctx.fillRect(x - 4, y - 4, blocker.width + 8, blocker.height + 8);
    ctx.fillStyle = "#e04f2a";
    ctx.fillRect(x, y, blocker.width, blocker.height);

    // Hazard stripe accent
    ctx.fillStyle = "#ffc229";
    ctx.fillRect(x + 4, y + 4, blocker.width - 8, 6);
    ctx.fillRect(x + 4, y + blocker.height - 10, blocker.width - 8, 6);

    ctx.fillStyle = "#15191d";
    ctx.font = "800 10px Chakra Petch";
    ctx.textAlign = "center";
    ctx.fillText(blocker.label, x + blocker.width / 2, y + blocker.height / 2 + 3);
    ctx.restore();
  });
}

function drawTarget() {
  ctx.save();
  ctx.translate(arm.target.x, arm.target.y);
  ctx.strokeStyle = blocked ? "#ff5a1f" : "#ffc229";
  ctx.fillStyle = blocked ? "rgba(255,90,31,.18)" : "rgba(255,194,41,.14)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-22, 0);
  ctx.lineTo(22, 0);
  ctx.moveTo(0, -22);
  ctx.lineTo(0, 22);
  ctx.stroke();
  ctx.restore();
}

function drawTrail() {
  if (arm.endTrail.length < 2) return;
  ctx.beginPath();
  arm.endTrail.forEach((point, i) => {
    if (i === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.strokeStyle = "rgba(113, 211, 202, 0.38)";
  ctx.lineWidth = 3;
  ctx.setLineDash([7, 8]);
  ctx.stroke();
  ctx.setLineDash([]);
}

function drawArm() {
  const segments = getSegments(base, arm.angles);

  ctx.fillStyle = "rgba(0,0,0,.32)";
  ctx.beginPath();
  ctx.ellipse(base.x, base.y + 37, 95, 18, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#20262b";
  ctx.beginPath();
  ctx.moveTo(base.x - 82, base.y + 42);
  ctx.lineTo(base.x - 58, base.y - 8);
  ctx.lineTo(base.x + 58, base.y - 8);
  ctx.lineTo(base.x + 82, base.y + 42);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffb81f";
  ctx.fillRect(base.x - 66, base.y + 18, 132, 12);

  ctx.strokeStyle = "#2e3539";
  ctx.lineWidth = 25;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  segments.forEach(segment => ctx.lineTo(segment.b.x, segment.b.y));
  ctx.stroke();

  ctx.strokeStyle = "#cbd3d2";
  ctx.lineWidth = 15;
  ctx.beginPath();
  ctx.moveTo(base.x, base.y);
  segments.forEach(segment => ctx.lineTo(segment.b.x, segment.b.y));
  ctx.stroke();

  ctx.strokeStyle = "#ff7a26";
  ctx.lineWidth = 4;
  ctx.beginPath();
  segments.forEach(segment => {
    ctx.moveTo(segment.a.x, segment.a.y);
    ctx.lineTo(segment.b.x, segment.b.y);
  });
  ctx.stroke();

  let joint = base;
  ctx.fillStyle = "#20262b";
  ctx.strokeStyle = "#f5b52c";
  ctx.lineWidth = 5;
  segments.forEach(segment => {
    ctx.beginPath();
    ctx.arc(joint.x, joint.y, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    joint = segment.b;
  });

  ctx.beginPath();
  ctx.arc(joint.x, joint.y, 20, 0, Math.PI * 2);
  ctx.fillStyle = "#20262b";
  ctx.fill();
  ctx.strokeStyle = blocked ? "#ff5a1f" : "#78d1c8";
  ctx.stroke();

  ctx.save();
  ctx.translate(joint.x, joint.y);
  ctx.rotate(Math.atan2(arm.target.y - joint.y, arm.target.x - joint.x));
  ctx.fillStyle = "#e7ece9";
  ctx.fillRect(8, -7, 38, 14);
  ctx.fillStyle = "#ff7a26";
  ctx.fillRect(38, -10, 14, 20);
  ctx.restore();

  if (blocked) {
    ctx.strokeStyle = "rgba(255,90,31,.7)";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(joint.x, joint.y, 31, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = resetFlash > 0 ? "#ffc229" : "#ff7a26";
  ctx.beginPath();
  ctx.arc(base.x, base.y, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#20262b";
  ctx.beginPath();
  ctx.arc(base.x, base.y, 12, 0, Math.PI * 2);
  ctx.fill();
}

function computePlayerProgress() {
  const segments = getSegments(base, arm.angles);
  const end = segments[segments.length - 1].b;
  if (raceRoute.length < 2) return 0;

  let totalLength = 0;
  const segLengths = [];
  for (let i = 0; i < raceRoute.length - 1; i++) {
    const len = Math.hypot(raceRoute[i + 1].x - raceRoute[i].x, raceRoute[i + 1].y - raceRoute[i].y);
    segLengths.push(len);
    totalLength += len;
  }
  if (totalLength === 0) return 0;

  let bestDist = Infinity;
  let bestAlong = 0;
  let accum = 0;
  for (let i = 0; i < raceRoute.length - 1; i++) {
    const a = raceRoute[i];
    const b = raceRoute[i + 1];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    const t = lenSq === 0 ? 0 : Math.max(0, Math.min(1, ((end.x - a.x) * dx + (end.y - a.y) * dy) / lenSq));
    const projX = a.x + t * dx;
    const projY = a.y + t * dy;
    const dist = Math.hypot(end.x - projX, end.y - projY);
    if (dist < bestDist) {
      bestDist = dist;
      bestAlong = accum + t * segLengths[i];
    }
    accum += segLengths[i];
  }

  return Math.max(0, Math.min(1, bestAlong / totalLength));
}

function computeScore(progress) {
  const progressPoints = Math.round(progress * 1000);
  const timeBonus = timeRemaining !== null ? Math.round(timeRemaining * 10) : 0;
  const levelBonus = levelComplete ? 500 : 0;
  const penalty = collisionCount * 25;
  return Math.max(0, progressPoints + timeBonus + levelBonus - penalty);
}

function drawHUD() {
  const progress = levelComplete ? 1 : computePlayerProgress();
  const progressPct = Math.round(progress * 100);
  const score = computeScore(progress);
  const gameStatus = gameOver
    ? "GAME OVER"
    : levelComplete
      ? "COMPLETE"
      : paused
        ? "PAUSED"
        : blocked
          ? "HAZARD DETECTED"
          : "IN MOTION";
  const statusColor = gameOver || blocked
    ? "#ff5a1f"
    : levelComplete
      ? "#78d1c8"
      : paused
        ? "#ffc229"
        : "#78d1c8";

  // Left panel: Current Level, Pattern, Score & Progress bar
  ctx.fillStyle = "rgba(12,14,17,.88)";
  ctx.fillRect(18, 18, 224, 152);
  ctx.strokeStyle = "#555a60";
  ctx.strokeRect(18.5, 18.5, 223, 151);

  ctx.fillStyle = "#9da3aa";
  ctx.font = "600 10px Chakra Petch";
  ctx.fillText(LEVELS[currentLevelIndex].name, 34, 38);
  ctx.fillText("SCORE", 34, 78);
  ctx.fillText(`PROGRESS  ${progressPct}%`, 34, 122);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 17px Barlow Condensed";
  ctx.fillText(activePattern.toUpperCase(), 34, 56);
  ctx.fillStyle = "#ffc229";
  ctx.font = "800 22px Barlow Condensed";
  ctx.fillText(String(score).padStart(4, "0"), 34, 100);

  // Progress bar
  ctx.fillStyle = "#262b31";
  ctx.fillRect(34, 132, 192, 12);
  ctx.fillStyle = levelComplete ? "#78d1c8" : "#ffc229";
  ctx.fillRect(34, 132, Math.round(192 * progress), 12);
  ctx.strokeStyle = "#555a60";
  ctx.strokeRect(34.5, 132.5, 191, 11);

  // Right panel: Game Status, Collision Count & Remaining Time
  ctx.fillStyle = "rgba(12,14,17,.88)";
  ctx.fillRect(W - 238, 18, 220, 152);
  ctx.strokeStyle = timeRemaining !== null && timeRemaining <= 10 ? "#ff382e" : "#555a60";
  ctx.strokeRect(W - 237.5, 18.5, 219, 151);

  ctx.fillStyle = "#9da3aa";
  ctx.font = "600 10px Chakra Petch";
  ctx.fillText("GAME STATUS", W - 222, 38);
  ctx.fillText("COLLISION COUNT", W - 222, 78);
  ctx.fillText("REMAINING", W - 222, 122);

  ctx.fillStyle = statusColor;
  ctx.font = "800 17px Barlow Condensed";
  ctx.fillText(gameStatus, W - 222, 56);

  ctx.fillStyle = "#ffffff";
  ctx.font = "800 20px Barlow Condensed";
  ctx.fillText(String(collisionCount).padStart(3, "0"), W - 222, 100);

  if (timeRemaining !== null) {
    const urgent = timeRemaining <= 10;
    ctx.fillStyle = urgent && Math.floor(simulationTime * 4) % 2 ? "#ff382e" : (urgent ? "#ff7a26" : "#ffc229");
    ctx.font = "800 22px Barlow Condensed";
    ctx.fillText(`${timeRemaining.toFixed(1)}s`, W - 222, 146);
  } else {
    ctx.fillStyle = "#78d1c8";
    ctx.font = "800 17px Barlow Condensed";
    ctx.fillText("NO LIMIT", W - 222, 144);
  }

  const completed = training.manualUsed && training.patternUsed && training.hazardSeen;
  patternPanel.classList.toggle("training-complete", completed);

  let title = "TRAINING: MOVE THE ARM";
  let instruction = "Use WASD or the arrow keys.";
  if (training.manualUsed && !training.patternUsed) {
    title = "TRAINING: SELECT A PATTERN";
    instruction = "Choose 1, 2, 3, or 4.";
  } else if (training.manualUsed && training.patternUsed && !training.hazardSeen) {
    title = "TRAINING: FIND A HAZARD";
    instruction = "Move toward a red obstacle or press.";
  } else if (completed) {
    title = "TRAINING COMPLETE";
    instruction = "Keep practicing with no timer or penalty.";
  }

  ctx.fillStyle = "rgba(12,14,17,.92)";
  ctx.fillRect(W / 2 - 210, 18, 420, 76);
  ctx.strokeStyle = completed ? "#78d1c8" : "#ffc229";
  ctx.strokeRect(W / 2 - 209.5, 18.5, 419, 75);
  ctx.textAlign = "center";
  ctx.fillStyle = completed ? "#78d1c8" : "#ffc229";
  ctx.font = "800 16px Barlow Condensed";
  ctx.fillText(title, W / 2, 43);
  ctx.fillStyle = "#dfe5e4";
  ctx.font = "600 11px Chakra Petch";
  ctx.fillText(instruction, W / 2, 66);
  ctx.textAlign = "left";
}
