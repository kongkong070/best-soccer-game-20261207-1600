// Lantern League bootstrap: canvas, keyboard and mouse input,
// fixed-step match loop, menu choices and screenshot scenes.

import { createMatch, updateMatch, startMatch, arrangeScene } from './engine.js';
import { drawMatch } from './render.js';
import { unlockAudio } from './audio.js';

const canvas = document.getElementById('pitch');
const ctx = canvas.getContext('2d');
const state = createMatch();

const keys = new Set();
const mouse = { x: 900, y: 378, down: false };
let passQueued = false;
let pressQueued = false;
let switchQueued = false;
let shootWasHeld = false;

const LENGTHS = [60, 90, 120, 180];

function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((event.clientX - rect.left) / rect.width) * canvas.width,
    y: ((event.clientY - rect.top) / rect.height) * canvas.height,
  };
}

function menuClick(x, y) {
  // Difficulty buttons.
  for (let i = 0; i < 3; i++) {
    const bx = 408 + i * 164;
    if (x >= bx && x <= bx + 148 && y >= 430 && y <= 470) {
      state.difficulty = i;
      return true;
    }
  }
  if (x >= 540 && x <= 740 && y >= 484 && y <= 520) {
    cycleLength();
    return true;
  }
  if (x >= 490 && x <= 790 && y >= 528 && y <= 576) {
    startMatch(state);
    return true;
  }
  return false;
}

function cycleLength() {
  const i = LENGTHS.indexOf(state.matchLength);
  state.matchLength = LENGTHS[(i + 1) % LENGTHS.length];
}

canvas.addEventListener('pointermove', (event) => {
  const p = canvasPoint(event);
  mouse.x = p.x;
  mouse.y = p.y;
});

canvas.addEventListener('pointerdown', (event) => {
  unlockAudio();
  const p = canvasPoint(event);
  mouse.x = p.x;
  mouse.y = p.y;
  mouse.down = true;
  if (state.mode === 'menu') { menuClick(p.x, p.y); return; }
  if (state.mode === 'fulltime') {
    if (p.x >= 490 && p.x <= 790 && p.y >= 504 && p.y <= 552) startMatch(state);
    return;
  }
  if (event.button === 2) pressQueued = true;
  else passQueued = true;
});

canvas.addEventListener('pointerup', () => { mouse.down = false; });
canvas.addEventListener('contextmenu', (event) => event.preventDefault());

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  unlockAudio();
  if (event.repeat) { keys.add(key); return; }
  keys.add(key);
  if (key === 'j') passQueued = true;
  if (key === 'e') pressQueued = true;
  if (key === 'q') switchQueued = true;
  if (key === 'p' && (state.mode === 'play' || state.mode === 'goal')) state.paused = !state.paused;
  if (key === 'r' && state.mode !== 'menu') startMatch(state);
  if (key === 'enter' && state.mode === 'menu') startMatch(state);
  if (key === 'enter' && state.mode === 'fulltime') startMatch(state);
  if (state.mode === 'menu') {
    if (key === '1') state.difficulty = 0;
    if (key === '2') state.difficulty = 1;
    if (key === '3') state.difficulty = 2;
    if (key === 'l') cycleLength();
  }
  if (key === 'm') state.mode = 'menu';
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.key.toLowerCase());
});

function readInput() {
  let moveX = 0;
  let moveY = 0;
  if (keys.has('a') || keys.has('arrowleft')) moveX -= 1;
  if (keys.has('d') || keys.has('arrowright')) moveX += 1;
  if (keys.has('w') || keys.has('arrowup')) moveY -= 1;
  if (keys.has('s') || keys.has('arrowdown')) moveY += 1;
  const len = Math.hypot(moveX, moveY) || 1;
  const shootHeld = keys.has(' ') || keys.has('k');
  const input = {
    moveX: moveX / len,
    moveY: moveY / len,
    sprint: keys.has('shift'),
    aimX: mouse.x,
    aimY: mouse.y,
    passPressed: passQueued,
    pressPressed: pressQueued,
    switchPressed: switchQueued,
    shootHeld,
    shootReleased: shootWasHeld && !shootHeld,
  };
  shootWasHeld = shootHeld;
  passQueued = false;
  pressQueued = false;
  switchQueued = false;
  return input;
}

// Screenshot scenes (?scene=attack|goal|fulltime|menu) arrange a real
// match state and hold it, so stills show the game exactly as played.
const scene = new URLSearchParams(window.location.search).get('scene');
if (scene) arrangeScene(state, scene);
if (scene === 'attack') { mouse.x = 1152; mouse.y = 338; }
const holdScene = Boolean(scene);

// Exposed for play-testing: drive the match without a keyboard.
window.LanternLeague = { state, startMatch: () => startMatch(state) };

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(now) {
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  accumulator += elapsed;
  while (accumulator >= STEP) {
    if (holdScene) {
      state.time += STEP; // crowd and lanterns still breathe in stills
      for (const c of state.confetti) {
        c.life -= STEP;
        c.x += c.vx * STEP;
        c.y += c.vy * STEP;
        c.rot += c.vr * STEP;
      }
      state.confetti = state.confetti.filter((c) => c.life > 0 && c.y < 700);
    } else {
      updateMatch(state, readInput(), STEP);
    }
    accumulator -= STEP;
  }
  drawMatch(ctx, state, mouse);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
