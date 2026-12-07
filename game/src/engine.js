// Lantern League match engine: ball physics, possession, passing,
// shooting, pressing, stamina, goalkeepers and the clock. Pure logic —
// rendering lives in render.js, squads in teams.js, sound in audio.js.

import { FIELD, GOAL, fieldCentre } from './pitch.js';
import { TEAMS, makeSquads, homeSpot, nearestOfTeam, goalCentre, ownGoalCentre } from './teams.js';
import { kickSound, postSound, whistleSound, goalSound, crowdSwell } from './audio.js';

export const DIFFICULTIES = [
  { label: 'Friendly', aiSpeed: 0.86, press: 0.55, shot: 0.8 },
  { label: 'League', aiSpeed: 0.97, press: 0.85, shot: 1.0 },
  { label: 'Cup Final', aiSpeed: 1.07, press: 1.2, shot: 1.15 },
];

// Seeded random: the same match seed always unfolds the same way.
function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const dist = (ax, ay, bx, by) => Math.hypot(ax - bx, ay - by);
const angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);

export function createMatch(options = {}) {
  const state = {
    mode: 'menu', // menu | play | goal | fulltime
    paused: false,
    time: 0,
    clock: 0,
    matchLength: options.matchLength ?? 90, // real seconds, shown as 90 minutes
    difficulty: options.difficulty ?? 1,
    score: [0, 0],
    players: makeSquads(),
    ball: { x: 640, y: 378, vx: 0, vy: 0, z: 0, vz: 0, owner: null, intended: null, lastTouch: 0, spin: 0, trail: [] },
    selected: null,
    charge: 0,
    charging: false,
    banner: '',
    bannerSub: '',
    bannerUntil: 0,
    commentary: 'Welcome to Lantern Park. Ember in orange, Tidewater in teal.',
    excitement: 0.15,
    confetti: [],
    stats: { shots: [0, 0], passes: [0, 0], tackles: [0, 0], possession: [0, 0] },
    rng: mulberry(options.seed ?? 20261207),
    aiThink: 0,
    goalTimer: 0,
    restartNote: '',
  };
  state.selected = state.players[5];
  resetKickoff(state, 0, true);
  return state;
}

export function matchMinute(state) {
  return Math.min(90, Math.floor((state.clock / state.matchLength) * 90));
}

function say(state, line) {
  state.commentary = line;
}

function banner(state, main, sub, seconds = 2.2) {
  state.banner = main;
  state.bannerSub = sub;
  state.bannerUntil = state.time + seconds;
}

export function resetKickoff(state, teamWithBall, quiet = false) {
  const c = fieldCentre();
  for (const p of state.players) {
    p.x = FIELD.x + p.homeFx * FIELD.w;
    p.y = FIELD.y + p.homeFy * FIELD.h;
    p.vx = 0; p.vy = 0; p.stumble = 0;
    p.face = TEAMS[p.team].attacksRight ? 0 : Math.PI;
  }
  const taker = state.players.find((p) => p.team === teamWithBall && p.role === 'FW');
  taker.x = c.x + (TEAMS[teamWithBall].attacksRight ? -16 : 16);
  taker.y = c.y;
  taker.face = TEAMS[teamWithBall].attacksRight ? 0 : Math.PI;
  Object.assign(state.ball, {
    x: c.x, y: c.y, vx: 0, vy: 0, z: 0, vz: 0,
    owner: taker, intended: null, lastTouch: teamWithBall, trail: [],
  });
  if (teamWithBall === 0) state.selected = taker;
  state.charge = 0;
  state.charging = false;
  if (!quiet) say(state, `${TEAMS[teamWithBall].fullName} kick off again. Shape, patience, then strike.`);
}

export function startMatch(state) {
  state.score = [0, 0];
  state.clock = 0;
  state.stats = { shots: [0, 0], passes: [0, 0], tackles: [0, 0], possession: [0, 0] };
  state.rng = mulberry(20261207);
  for (const p of state.players) p.stamina = 1;
  state.mode = 'play';
  state.paused = false;
  resetKickoff(state, 0, true);
  banner(state, 'KICK OFF', 'Ember FC vs Tidewater — first to shape the move wins', 2.4);
  say(state, 'We are under way at Lantern Park, lanterns lit and the crowd in full voice.');
  whistleSound(false);
  crowdSwell(0.08);
}

function giveBall(state, player, note) {
  state.ball.owner = player;
  state.ball.intended = null;
  state.ball.vx = 0; state.ball.vy = 0; state.ball.z = 0; state.ball.vz = 0;
  state.ball.lastTouch = player.team;
  player.kickCooldown = 0.22;
  if (player.team === 0) state.selected = player;
  if (note) say(state, note);
}

function kickBall(state, player, angle, power, lift = 0) {
  const b = state.ball;
  b.owner = null;
  b.x = player.x + Math.cos(angle) * 20;
  b.y = player.y + Math.sin(angle) * 20;
  b.vx = Math.cos(angle) * power;
  b.vy = Math.sin(angle) * power;
  b.vz = lift;
  b.z = Math.max(b.z, 0);
  b.lastTouch = player.team;
  player.face = angle;
  player.kickCooldown = 0.35;
  kickSound(clamp(power / 900, 0.1, 1));
}

function bestPassTarget(state, passer, aimAngle) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of state.players) {
    if (mate.team !== passer.team || mate === passer || mate.role === 'GK') continue;
    const d = dist(passer.x, passer.y, mate.x, mate.y);
    const a = angleTo(passer.x, passer.y, mate.x, mate.y);
    let diff = Math.abs(((a - aimAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
    // Reward alignment with the aim, open space, and forward progress.
    const forward = TEAMS[passer.team].attacksRight ? mate.x - passer.x : passer.x - mate.x;
    let nearestOpp = Infinity;
    for (const opp of state.players) {
      if (opp.team !== passer.team) nearestOpp = Math.min(nearestOpp, dist(mate.x, mate.y, opp.x, opp.y));
    }
    const score = -diff * 260 - d * 0.16 + forward * 0.35 + Math.min(nearestOpp, 140) * 0.5;
    if (score > bestScore) { bestScore = score; best = mate; }
  }
  return best;
}

export function passBall(state, passer, aimAngle) {
  const target = bestPassTarget(state, passer, aimAngle);
  if (!target) return;
  const lead = 0.32;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  const d = dist(passer.x, passer.y, tx, ty);
  const power = clamp(300 + d * 1.55, 340, 820);
  state.ball.intended = target;
  kickBall(state, passer, angleTo(passer.x, passer.y, tx, ty), power, d > 330 ? 120 : 0);
  state.stats.passes[passer.team]++;
  say(state, `${passer.name} threads it toward ${target.name}. The move is taking shape.`);
}

export function shootBall(state, shooter, aimAngle, charge) {
  const goal = goalCentre(shooter.team);
  const spread = (state.rng() - 0.5) * (0.05 + charge * 0.09);
  const angle = aimAngle + spread;
  const power = 560 + charge * 620;
  state.ball.intended = null;
  kickBall(state, shooter, angle, power, 90 + charge * 300);
  state.stats.shots[shooter.team]++;
  state.excitement = Math.min(1, state.excitement + 0.45);
  crowdSwell(0.07);
  const d = dist(shooter.x, shooter.y, goal.x, goal.y);
  say(state, d < 240 ? `${shooter.name} lets fly from close range!` : `${shooter.name} strikes it from distance — rising all the way!`);
}

function tryTackle(state, defender, successChance) {
  const owner = state.ball.owner;
  if (!owner || owner.team === defender.team) return false;
  if (defender.tackleCooldown > 0 || defender.stumble > 0) return false;
  defender.tackleCooldown = 0.85;
  const d = dist(defender.x, defender.y, owner.x, owner.y);
  if (d > 46) {
    defender.stumble = 0.45;
    return false;
  }
  // Tackling from the front is fair; from behind mostly misses.
  const facing = Math.cos(angleTo(owner.x, owner.y, defender.x, defender.y) - owner.face);
  const chance = successChance * (facing > 0.2 ? 1 : 0.45);
  if (state.rng() < chance) {
    state.stats.tackles[defender.team]++;
    giveBall(state, defender, `${defender.name} steps in cleanly and wins it for ${TEAMS[defender.team].fullName}!`);
    state.excitement = Math.min(1, state.excitement + 0.2);
    return true;
  }
  defender.stumble = 0.6;
  say(state, `${owner.name} rides the challenge and keeps the ball.`);
  return false;
}

function movePlayer(state, p, tx, ty, speedScale, dt, sprinting = false) {
  if (p.stumble > 0) { p.vx *= 0.86; p.vy *= 0.86; }
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  const tired = 0.72 + p.stamina * 0.28;
  const top = 218 * p.pace * speedScale * tired * (sprinting && p.stamina > 0.04 ? 1.38 : 1);
  if (d > 4) {
    const want = Math.min(top, d * 4.2);
    p.vx += ((dx / d) * want - p.vx) * Math.min(1, dt * 7);
    p.vy += ((dy / d) * want - p.vy) * Math.min(1, dt * 7);
    if (Math.hypot(p.vx, p.vy) > 26) p.face = Math.atan2(p.vy, p.vx);
  } else {
    p.vx *= 0.8; p.vy *= 0.8;
  }
  if (sprinting && Math.hypot(p.vx, p.vy) > 120) p.stamina = clamp(p.stamina - dt * 0.16, 0, 1);
  else p.stamina = clamp(p.stamina + dt * 0.045, 0, 1);
}

function aiCarrier(state, p, dt) {
  const diff = DIFFICULTIES[state.difficulty];
  const goal = goalCentre(p.team);
  const dGoal = dist(p.x, p.y, goal.x, goal.y);
  let nearestOpp = null;
  let nearestD = Infinity;
  for (const opp of state.players) {
    if (opp.team === p.team || opp.role === 'GK') continue;
    const d = dist(p.x, p.y, opp.x, opp.y);
    if (d < nearestD) { nearestD = d; nearestOpp = opp; }
  }
  state.aiThink -= dt;
  if (p.kickCooldown <= 0) {
    const shootRange = p.team === 1 ? 330 : 300;
    if (dGoal < shootRange && state.rng() < dt * 1.7 * diff.shot) {
      const aimY = goal.y + (state.rng() - 0.5) * GOAL.mouth * 0.72;
      shootBall(state, p, angleTo(p.x, p.y, goal.x, aimY), clamp(0.45 + (1 - dGoal / shootRange) * 0.5, 0.4, 0.95));
      return;
    }
    if ((nearestD < 86 && state.rng() < dt * 2.6) || (state.aiThink <= 0 && state.rng() < 0.4)) {
      state.aiThink = 0.7 + state.rng() * 0.9;
      passBall(state, p, angleTo(p.x, p.y, goal.x, goal.y) + (state.rng() - 0.5) * 0.9);
      return;
    }
  }
  // Dribble at goal, veering away from the nearest challenger.
  let tx = goal.x;
  let ty = goal.y + clamp((p.y - goal.y) * 0.35, -120, 120);
  if (nearestOpp && nearestD < 130) {
    tx += (p.x - nearestOpp.x) * 0.9;
    ty += (p.y - nearestOpp.y) * 1.5;
  }
  movePlayer(state, p, tx, ty, diff.aiSpeed, dt, nearestD < 150);
}

function aiOffBall(state, p, dt) {
  const diff = DIFFICULTIES[state.difficulty];
  const b = state.ball;
  const myTeamHasIt = b.owner && b.owner.team === p.team;
  const loose = !b.owner;

  if (p.role === 'GK') {
    const own = ownGoalCentre(p.team);
    const dir = TEAMS[p.team].attacksRight ? 1 : -1;
    const ballDist = dist(p.x, p.y, b.x, b.y);
    if (loose && ballDist < 150 && Math.abs(b.x - own.x) < 190) {
      movePlayer(state, p, b.x, b.y, diff.aiSpeed * 1.05, dt, true); // rush the loose ball
    } else if (b.owner === p) {
      // Keeper distributes quickly to a wide teammate.
      if (p.kickCooldown <= 0) passBall(state, p, angleTo(p.x, p.y, FIELD.x + FIELD.w / 2, p.y < 378 ? 220 : 536));
    } else {
      const tx = own.x + dir * clamp(26 + Math.abs(b.x - own.x) * 0.05, 26, 62);
      const ty = clamp(own.y + (b.y - own.y) * 0.42, own.y - GOAL.mouth / 2 - 8, own.y + GOAL.mouth / 2 + 8);
      movePlayer(state, p, tx, ty, diff.aiSpeed, dt, false);
    }
    return;
  }

  if (b.intended === p) {
    movePlayer(state, p, b.x + b.vx * 0.16, b.y + b.vy * 0.16, diff.aiSpeed, dt, true);
    return;
  }

  if (loose) {
    const chaser = nearestOfTeam(state.players, p.team, b.x, b.y, 'GK');
    if (chaser === p) {
      movePlayer(state, p, b.x + b.vx * 0.22, b.y + b.vy * 0.22, diff.aiSpeed, dt, true);
      return;
    }
  } else if (!myTeamHasIt) {
    // Pressing: the nearest two close down, the rest hold the shape.
    const sorted = state.players
      .filter((q) => q.team === p.team && q.role !== 'GK')
      .sort((a, c) => dist(a.x, a.y, b.owner.x, b.owner.y) - dist(c.x, c.y, b.owner.x, b.owner.y));
    const rank = sorted.indexOf(p);
    if (rank === 0 || (rank === 1 && state.difficulty > 0)) {
      movePlayer(state, p, b.owner.x, b.owner.y, diff.aiSpeed * (rank === 0 ? 1.02 : 0.94), dt, rank === 0);
      if (dist(p.x, p.y, b.owner.x, b.owner.y) < 44) {
        tryTackle(state, p, dt * 2.4 * diff.press + 0.012);
      }
      return;
    }
  } else if (myTeamHasIt && b.owner !== p) {
    // Offer an angle: drift into space ahead of the carrier.
    const spot = homeSpot(p, b);
    const goal = goalCentre(p.team);
    const push = p.role === 'FW' ? 70 : 34;
    movePlayer(state, p, spot.x + Math.sign(goal.x - spot.x) * push, spot.y, diff.aiSpeed * 0.92, dt, false);
    return;
  }
  const spot = homeSpot(p, b);
  movePlayer(state, p, spot.x, spot.y, diff.aiSpeed * 0.9, dt, false);
}

function controlledPlayer(state, input, dt) {
  const p = state.selected;
  if (!p) return;
  const b = state.ball;
  const hasBall = b.owner === p;

  if (input.switchPressed && !hasBall) {
    const mates = state.players.filter((q) => q.team === 0 && q.role !== 'GK' && q !== p)
      .sort((a, c) => dist(a.x, a.y, b.x, b.y) - dist(c.x, c.y, b.x, b.y));
    if (mates[0]) { state.selected = mates[0]; return; }
  }

  const mx = input.moveX;
  const my = input.moveY;
  const moving = Math.hypot(mx, my) > 0.12;
  if (moving) {
    const sprint = input.sprint && p.stamina > 0.04;
    movePlayer(state, p, p.x + mx * 120, p.y + my * 120, 1.04, dt, sprint);
    if (hasBall && !state.charging) p.face = Math.atan2(my, mx);
  } else {
    movePlayer(state, p, p.x, p.y, 1, dt, false);
    if (hasBall) p.face = angleTo(p.x, p.y, input.aimX, input.aimY);
  }

  if (hasBall) {
    if (input.passPressed && p.kickCooldown <= 0) {
      state.charging = false;
      state.charge = 0;
      passBall(state, p, angleTo(p.x, p.y, input.aimX, input.aimY));
    } else if (input.shootHeld && p.kickCooldown <= 0) {
      state.charging = true;
      state.charge = clamp(state.charge + dt * 1.5, 0, 1);
      p.face = angleTo(p.x, p.y, input.aimX, input.aimY);
    } else if (input.shootReleased && state.charging) {
      shootBall(state, p, angleTo(p.x, p.y, input.aimX, input.aimY), Math.max(0.18, state.charge));
      state.charging = false;
      state.charge = 0;
    }
  } else {
    state.charging = false;
    state.charge = 0;
    if (input.pressPressed || input.passPressed) {
      if (b.owner && b.owner.team === 1) {
        // Lunge toward the carrier, then try to nick it.
        p.vx += Math.cos(angleTo(p.x, p.y, b.owner.x, b.owner.y)) * 150;
        p.vy += Math.sin(angleTo(p.x, p.y, b.owner.x, b.owner.y)) * 150;
        tryTackle(state, p, 0.62);
      }
    }
  }
}

function integratePlayers(state, dt) {
  for (const p of state.players) {
    p.kickCooldown = Math.max(0, p.kickCooldown - dt);
    p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
    p.stumble = Math.max(0, p.stumble - dt);
    p.x = clamp(p.x + p.vx * dt, FIELD.x - 26, FIELD.x + FIELD.w + 26);
    p.y = clamp(p.y + p.vy * dt, FIELD.y - 18, FIELD.y + FIELD.h + 18);
    const speed = Math.hypot(p.vx, p.vy);
    p.runPhase += dt * (4 + speed * 0.055);
  }
  // Gentle separation so nobody stands inside a teammate.
  const ps = state.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const dx = ps[j].x - ps[i].x;
      const dy = ps[j].y - ps[i].y;
      const d = Math.hypot(dx, dy);
      if (d > 0.01 && d < 27) {
        const push = ((27 - d) / d) * 0.5;
        ps[i].x -= dx * push; ps[i].y -= dy * push;
        ps[j].x += dx * push; ps[j].y += dy * push;
      }
    }
  }
}

function spawnConfetti(state, team) {
  const goal = goalCentre(team);
  const colours = team === 0 ? ['#e4572e', '#ffd166', '#ffffff', '#f4d35e'] : ['#1d7874', '#caf0f8', '#ffffff', '#7fc8bc'];
  for (let i = 0; i < 130; i++) {
    state.confetti.push({
      x: goal.x + (state.rng() - 0.5) * 240,
      y: 120 + state.rng() * 60,
      vx: (state.rng() - 0.5) * 130,
      vy: 60 + state.rng() * 150,
      rot: state.rng() * Math.PI,
      vr: (state.rng() - 0.5) * 9,
      colour: colours[Math.floor(state.rng() * colours.length)],
      life: 2.6 + state.rng() * 1.4,
    });
  }
}

function onGoal(state, scoringTeam) {
  state.score[scoringTeam]++;
  state.mode = 'goal';
  state.goalTimer = 3.1;
  state.excitement = 1;
  spawnConfetti(state, scoringTeam);
  goalSound(scoringTeam === 0);
  whistleSound(false);
  const scorer = state.ball.lastScorer ?? TEAMS[scoringTeam].fullName;
  banner(state, 'GOAL!', `${scorer} scores for ${TEAMS[scoringTeam].fullName} — ${state.score[0]}–${state.score[1]}`, 3.0);
  say(state, scoringTeam === 0
    ? 'The lanterns shake! Ember have scored and Lantern Park erupts!'
    : 'Tidewater score, and the away end finds its voice.');
}

function restartOutOfPlay(state, kind, x, y) {
  // Throw-ins, corners and goal kicks, simplified to a quick restart
  // with the ball at the spot and play flowing again at once.
  const awarded = 1 - state.ball.lastTouch;
  let px = clamp(x, FIELD.x + 14, FIELD.x + FIELD.w - 14);
  let py = clamp(y, FIELD.y + 14, FIELD.y + FIELD.h - 14);
  if (kind === 'corner') {
    px = x < FIELD.x + FIELD.w / 2 ? FIELD.x + 22 : FIELD.x + FIELD.w - 22;
    py = y < FIELD.y + FIELD.h / 2 ? FIELD.y + 22 : FIELD.y + FIELD.h - 22;
  }
  if (kind === 'goalkick') {
    const gk = state.players.find((p) => p.team === awarded && p.role === 'GK');
    px = gk.x; py = gk.y;
    giveBall(state, gk, `Goal kick to ${TEAMS[awarded].fullName}. ${gk.name} will launch it long.`);
    state.ball.x = px; state.ball.y = py;
    whistleSound(false);
    return;
  }
  const taker = nearestOfTeam(state.players, awarded, px, py, 'GK');
  taker.x = px; taker.y = py;
  giveBall(state, taker, kind === 'corner'
    ? `Corner to ${TEAMS[awarded].fullName} — bodies into the box!`
    : `Throw-in to ${TEAMS[awarded].fullName}.`);
  state.ball.x = px; state.ball.y = py;
  banner(state, kind === 'corner' ? 'CORNER' : 'THROW-IN', TEAMS[awarded].fullName + ' to restart', 1.1);
  whistleSound(false);
}

function updateBall(state, dt) {
  const b = state.ball;
  if (b.owner) {
    const o = b.owner;
    const dribble = 21 + Math.sin(state.time * 9) * 2.2;
    b.x = o.x + Math.cos(o.face) * dribble;
    b.y = o.y + Math.sin(o.face) * dribble;
    b.z = 0; b.vz = 0;
    b.spin += Math.hypot(o.vx, o.vy) * dt * 0.05;
    b.trail.length = 0;
    state.stats.possession[o.team] += dt;
    return;
  }

  const prevX = b.x;
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  b.z += b.vz * dt;
  b.vz -= 620 * dt;
  if (b.z <= 0) { b.z = 0; b.vz = Math.abs(b.vz) > 90 ? -b.vz * 0.42 : 0; }
  const friction = Math.pow(0.32, dt); // a pass travels, then settles
  b.vx *= friction;
  b.vy *= friction;
  b.spin += Math.hypot(b.vx, b.vy) * dt * 0.04;
  b.trail.push({ x: b.x, y: b.y, z: b.z });
  if (b.trail.length > 14) b.trail.shift();

  const cy = FIELD.y + FIELD.h / 2;
  const inMouth = Math.abs(b.y - cy) < GOAL.mouth / 2 - 4;

  // Goals: crossing either line inside the posts.
  if (inMouth && prevX <= FIELD.x && b.x < FIELD.x - 6) { onGoal(state, 1); return; }
  if (inMouth && prevX >= FIELD.x + FIELD.w && b.x > FIELD.x + FIELD.w + 6) { onGoal(state, 0); return; }

  // Posts bounce.
  for (const px of [FIELD.x, FIELD.x + FIELD.w]) {
    for (const py of [cy - GOAL.mouth / 2, cy + GOAL.mouth / 2]) {
      const d = dist(b.x, b.y, px, py);
      if (d < 13 && d > 0.01) {
        const nx = (b.x - px) / d;
        const ny = (b.y - py) / d;
        const dot = b.vx * nx + b.vy * ny;
        b.vx = (b.vx - 2 * dot * nx) * 0.72;
        b.vy = (b.vy - 2 * dot * ny) * 0.72;
        b.x = px + nx * 14;
        b.y = py + ny * 14;
        postSound();
        state.excitement = Math.min(1, state.excitement + 0.5);
        say(state, 'Off the post! Inches from a goal — the crowd gasps as one.');
        crowdSwell(0.1);
      }
    }
  }

  // Out of play.
  if (b.y < FIELD.y - 8 || b.y > FIELD.y + FIELD.h + 8) {
    restartOutOfPlay(state, 'throw', b.x, b.y < FIELD.y ? FIELD.y + 10 : FIELD.y + FIELD.h - 10);
    return;
  }
  if ((b.x < FIELD.x - 10 || b.x > FIELD.x + FIELD.w + 10) && !inMouth) {
    const defendingTeam = b.x < FIELD.x ? 0 : 1; // Ember defend left
    if (b.lastTouch === defendingTeam) restartOutOfPlay(state, 'corner', b.x, b.y);
    else restartOutOfPlay(state, 'goalkick', b.x, b.y);
    return;
  }
  if (inMouth && (b.x < FIELD.x - GOAL.depth || b.x > FIELD.x + FIELD.w + GOAL.depth)) {
    b.vx *= -0.25; // netting swallows it during the celebration
    b.x = clamp(b.x, FIELD.x - GOAL.depth, FIELD.x + FIELD.w + GOAL.depth);
  }

  // Pickups, interceptions, blocks and goalkeeper saves.
  const speed = Math.hypot(b.vx, b.vy);
  for (const p of state.players) {
    if (p.kickCooldown > 0.18) continue;
    const reach = p.role === 'GK' ? 36 : 21;
    if (dist(p.x, p.y, b.x, b.y) > reach || b.z > 46) continue;
    if (p.role === 'GK' && speed > 430) {
      // A strong hand: parry it wide rather than catching a rocket.
      const away = angleTo(ownGoalCentre(p.team).x, ownGoalCentre(p.team).y, b.x, b.y);
      b.vx = Math.cos(away) * 330 + (state.rng() - 0.5) * 160;
      b.vy = Math.sin(away) * 330 + (state.rng() - 0.5) * 260;
      b.vz = 150;
      b.lastTouch = p.team;
      p.kickCooldown = 0.5;
      state.excitement = Math.min(1, state.excitement + 0.55);
      say(state, `What a save by ${p.name}! Strong wrists, pushed away from danger!`);
      crowdSwell(0.12);
      return;
    }
    if (speed > 560 && p.role !== 'GK') {
      b.vx *= -0.32; b.vy = (state.rng() - 0.5) * 320; b.vz = 120;
      b.lastTouch = p.team;
      say(state, `Blocked by ${p.name}! Bodies on the line.`);
      return;
    }
    const wasPass = b.intended === p;
    giveBall(state, p, wasPass ? null : `${p.name} collects it for ${TEAMS[p.team].fullName}.`);
    if (p.role === 'GK') say(state, `${p.name} gathers safely. Tidewater/Ember breathe again.`.replace('Tidewater/Ember', TEAMS[p.team].fullName));
    return;
  }
}

export function updateMatch(state, input, dt) {
  state.time += dt;
  state.excitement = Math.max(0.12, state.excitement - dt * 0.22);
  for (const c of state.confetti) {
    c.life -= dt;
    c.x += c.vx * dt + Math.sin(state.time * 3 + c.rot) * 22 * dt;
    c.y += c.vy * dt;
    c.rot += c.vr * dt;
  }
  state.confetti = state.confetti.filter((c) => c.life > 0 && c.y < 700);

  if (state.mode === 'menu' || state.mode === 'fulltime' || state.paused) return;

  if (state.mode === 'goal') {
    state.goalTimer -= dt;
    integratePlayers(state, dt);
    if (state.goalTimer <= 0) {
      if (state.clock >= state.matchLength) { finishMatch(state); return; }
      state.mode = 'play';
      resetKickoff(state, state.lastConceded ?? 1);
    }
    return;
  }

  state.clock += dt;
  if (state.clock >= state.matchLength) { finishMatch(state); return; }

  // Remember who struck it, for the goal banner.
  if (state.ball.owner) state.ball.lastScorer = state.ball.owner.name;

  controlledPlayer(state, input, dt);
  for (const p of state.players) {
    if (p === state.selected && p.team === 0) continue;
    if (state.ball.owner === p) aiCarrier(state, p, dt);
    else aiOffBall(state, p, dt);
  }
  integratePlayers(state, dt);
  updateBall(state, dt);
  if (state.mode === 'goal') state.lastConceded = state.score[0] > (state.prevScore0 ?? 0) ? 1 : 0;
  state.prevScore0 = state.score[0];
}

function finishMatch(state) {
  state.mode = 'fulltime';
  state.clock = state.matchLength;
  whistleSound(true);
  crowdSwell(0.16);
  const [a, b] = state.score;
  banner(state, 'FULL TIME', a === b ? `Honours even, ${a}–${b}` : `${TEAMS[a > b ? 0 : 1].fullName} win ${Math.max(a, b)}–${Math.min(a, b)}`, 999);
  say(state, a === b
    ? 'Full time, and neither lantern burns brighter. A draw at Lantern Park.'
    : `Full time! ${TEAMS[a > b ? 0 : 1].fullName} take the points, ${Math.max(a, b)}–${Math.min(a, b)}.`);
}

// Screenshot scenes: real match states, arranged so each still shows the
// whole game — pitch, goals, both teams, ball, scoreboard and clock.
export function arrangeScene(state, scene) {
  if (scene === 'menu') { state.mode = 'menu'; return; }
  startMatch(state);
  if (scene === 'attack') {
    state.clock = state.matchLength * (63 / 90);
    state.score = [2, 1];
    const wick = state.players[5];
    wick.x = 905; wick.y = 430; wick.face = -0.35;
    state.players[4].x = 800; state.players[4].y = 300;
    state.players[3].x = 742; state.players[3].y = 512;
    state.players[8].x = 968; state.players[8].y = 356;
    state.players[7].x = 1010; state.players[7].y = 478;
    state.players[9].x = 880; state.players[9].y = 238;
    giveBall(state, wick, 'Wick drives at the Tidewater box, Tarn arriving at the far post…');
    state.ball.x = wick.x + Math.cos(wick.face) * 21;
    state.ball.y = wick.y + Math.sin(wick.face) * 21;
    state.selected = wick;
    state.excitement = 0.75;
    banner(state, '', '', 0);
  } else if (scene === 'goal') {
    state.clock = state.matchLength * (78 / 90);
    state.score = [2, 1];
    const wick = state.players[5];
    wick.x = 980; wick.y = 392; wick.face = 0;
    state.ball.lastScorer = 'Wick';
    giveBall(state, wick);
    onGoal(state, 0);
    state.ball.owner = null;
    state.ball.x = FIELD.x + FIELD.w - 4;
    state.ball.y = 352;
    state.goalTimer = 99;
  } else if (scene === 'fulltime') {
    state.score = [3, 2];
    state.stats = { shots: [11, 8], passes: [64, 57], tackles: [9, 7], possession: [52, 41] };
    finishMatch(state);
  }
}
