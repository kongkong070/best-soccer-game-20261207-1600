// Lantern League rendering: players with kits and numbers, a ball that
// rises and casts a shadow, the scoreboard, commentary and overlays.

import { VIEW, FIELD, drawStadium } from './pitch.js';
import { TEAMS } from './teams.js';
import { DIFFICULTIES, matchMinute } from './engine.js';

const SKIN = ['#f2c49b', '#c68642', '#8d5524', '#ffdbac', '#a9714b', '#6b4423'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPlayer(ctx, state, p) {
  const team = TEAMS[p.team];
  const speed = Math.hypot(p.vx, p.vy);
  const stride = Math.sin(p.runPhase) * Math.min(9, speed * 0.045);
  const bob = Math.abs(Math.sin(p.runPhase)) * Math.min(2.4, speed * 0.012);
  const lean = Math.cos(p.face) * Math.min(3, speed * 0.014);

  // Shadow first, so boots sit on the grass.
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 3, p.y + 15, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Selected ring and name.
  if (p === state.selected && state.mode === 'play') {
    ctx.strokeStyle = '#ffe66d';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 13, 19 + Math.sin(state.time * 5) * 1.6, 7, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6,24,16,.72)';
    const label = `${p.name} · ${p.role}`;
    const w = ctx.measureText(label).width + 12;
    roundRect(ctx, p.x - w / 2, p.y - 46, w, 17, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe66d';
    ctx.fillText(label, p.x, p.y - 34);
  }

  // Legs in shorts colour, swinging with the run cycle.
  ctx.strokeStyle = team.shorts;
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  const hipY = p.y + 4 - bob;
  ctx.beginPath();
  ctx.moveTo(p.x - 4, hipY);
  ctx.lineTo(p.x - 5 + stride * Math.cos(p.face), p.y + 15);
  ctx.moveTo(p.x + 4, hipY);
  ctx.lineTo(p.x + 5 - stride * Math.cos(p.face), p.y + 15);
  ctx.stroke();
  ctx.lineCap = 'butt';

  // Shirt: keeper wears the bright alternate, outfield the club kit.
  const shirt = p.role === 'GK' ? team.keeper : team.shirt;
  ctx.fillStyle = shirt;
  ctx.beginPath();
  ctx.ellipse(p.x + lean, p.y - 4 - bob, 13.5, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,.35)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  // Chest stripe in trim colour, clipped to the shirt.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(p.x + lean, p.y - 4 - bob, 13.5, 15, 0, 0, Math.PI * 2);
  ctx.clip();
  ctx.fillStyle = team.trim;
  ctx.fillRect(p.x + lean - 14, p.y - 9 - bob, 28, 5);
  ctx.fillRect(p.x + lean - 14, p.y + 4 - bob, 28, 3);
  ctx.restore();
  // Number on the back.
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(p.number), p.x + lean, p.y + 1 - bob);

  // Arms swing opposite the legs; keeper gloves are big and pale.
  ctx.strokeStyle = SKIN[(p.index + p.team * 3) % SKIN.length];
  ctx.lineWidth = 4.5;
  ctx.lineCap = 'round';
  const armSwing = stride * 0.7;
  ctx.beginPath();
  ctx.moveTo(p.x + lean - 11, p.y - 8 - bob);
  ctx.lineTo(p.x + lean - 16, p.y + 3 - bob + armSwing * 0.4);
  ctx.moveTo(p.x + lean + 11, p.y - 8 - bob);
  ctx.lineTo(p.x + lean + 16, p.y + 3 - bob - armSwing * 0.4);
  ctx.stroke();
  ctx.lineCap = 'butt';
  if (p.role === 'GK') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(p.x + lean - 16, p.y + 3 - bob + armSwing * 0.4, 4.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(p.x + lean + 16, p.y + 3 - bob - armSwing * 0.4, 4.6, 0, Math.PI * 2); ctx.fill();
  }

  // Head with hair, turned toward facing.
  const hx = p.x + lean + Math.cos(p.face) * 2;
  const hy = p.y - 22 - bob;
  ctx.fillStyle = SKIN[(p.index + p.team * 3) % SKIN.length];
  ctx.beginPath(); ctx.arc(hx, hy, 7.4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = ['#2b2118', '#4a2f1d', '#141414', '#6e4b26', '#222222', '#3a2a1a'][(p.index + p.team) % 6];
  ctx.beginPath(); ctx.arc(hx, hy - 1.6, 7.4, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();

  // Ball-carrier marker.
  if (state.ball.owner === p) {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 40 - bob);
    ctx.lineTo(p.x - 6, p.y - 50 - bob);
    ctx.lineTo(p.x + 6, p.y - 50 - bob);
    ctx.closePath();
    ctx.fill();
  }
  if (p.stumble > 0) {
    ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#ffe66d';
    ctx.fillText('✦', p.x + 12, p.y - 26);
  }
}

function drawBall(ctx, state) {
  const b = state.ball;
  // Trail on a struck ball.
  b.trail.forEach((t, i) => {
    ctx.fillStyle = `rgba(255,255,255,${0.05 + (i / b.trail.length) * 0.16})`;
    ctx.beginPath();
    ctx.arc(t.x, t.y - t.z * 0.55, 5 + (i / b.trail.length) * 4, 0, Math.PI * 2);
    ctx.fill();
  });
  // Ground shadow shrinks as the ball rises.
  const lift = Math.min(1, b.z / 120);
  ctx.fillStyle = `rgba(0,0,0,${0.34 - lift * 0.18})`;
  ctx.beginPath();
  ctx.ellipse(b.x + 4 + lift * 12, b.y + 7, 10 - lift * 3.5, 4 - lift * 1.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const r = 9.5 + lift * 3.4;
  const by = b.y - b.z * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(b.x, by, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(20,30,40,.55)';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // Pentagons, rotating with the spin.
  ctx.fillStyle = '#1d2733';
  for (let i = 0; i < 5; i++) {
    const a = b.spin + (i / 5) * Math.PI * 2;
    const px = b.x + Math.cos(a) * r * 0.58;
    const py = by + Math.sin(a) * r * 0.58;
    ctx.beginPath();
    for (let k = 0; k < 5; k++) {
      const pa = a + (k / 5) * Math.PI * 2;
      const vx = px + Math.cos(pa) * r * 0.24;
      const vy = py + Math.sin(pa) * r * 0.24;
      if (k === 0) ctx.moveTo(vx, vy); else ctx.lineTo(vx, vy);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.beginPath(); ctx.arc(b.x, by, r * 0.26, 0, Math.PI * 2); ctx.fill();
}

function drawScoreboard(ctx, state) {
  const minute = matchMinute(state);
  ctx.fillStyle = 'rgba(7,22,36,.88)';
  roundRect(ctx, 26, 20, 392, 58, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.65)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // Club colour chips.
  ctx.fillStyle = TEAMS[0].shirt;
  roundRect(ctx, 40, 34, 16, 30, 4); ctx.fill();
  ctx.fillStyle = TEAMS[1].shirt;
  roundRect(ctx, 254, 34, 16, 30, 4); ctx.fill();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 25px "Trebuchet MS", sans-serif';
  ctx.fillText('EMBER', 64, 58);
  ctx.fillText('TIDE', 278, 58);
  ctx.textAlign = 'center';
  ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#ffd166';
  ctx.fillText(`${state.score[0]}–${state.score[1]}`, 208, 59);
  // Clock: match minute big, real time remaining small.
  ctx.fillStyle = 'rgba(7,22,36,.88)';
  roundRect(ctx, 430, 20, 118, 58, 14);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.35)';
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 27px "Trebuchet MS", sans-serif';
  ctx.fillText(state.mode === 'fulltime' ? '90′' : `${minute}′`, 489, 52);
  const left = Math.max(0, state.matchLength - state.clock);
  ctx.font = '12px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#b9d6e8';
  ctx.fillText(state.mode === 'menu' ? 'ready' : `${Math.floor(left / 60)}:${String(Math.floor(left % 60)).padStart(2, '0')} left`, 489, 70);

  // Stamina and shot charge, top right.
  const sel = state.selected;
  ctx.fillStyle = 'rgba(7,22,36,.82)';
  roundRect(ctx, 1012, 20, 242, 58, 14);
  ctx.fill();
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#b9d6e8';
  ctx.fillText(`STAMINA · ${sel ? sel.name.toUpperCase() : ''}`, 1028, 40);
  ctx.fillStyle = 'rgba(255,255,255,.18)';
  roundRect(ctx, 1028, 46, 210, 9, 5); ctx.fill();
  ctx.fillStyle = sel && sel.stamina > 0.3 ? '#7fc8bc' : '#f28482';
  if (sel) { roundRect(ctx, 1028, 46, 210 * sel.stamina, 9, 5); ctx.fill(); }
  if (state.charging) {
    ctx.fillStyle = '#ffd166';
    ctx.fillText('SHOT POWER', 1028, 40);
    ctx.fillStyle = 'rgba(255,255,255,.18)';
    roundRect(ctx, 1028, 60, 210, 9, 5); ctx.fill();
    const grad = ctx.createLinearGradient(1028, 0, 1238, 0);
    grad.addColorStop(0, '#7fc8bc'); grad.addColorStop(0.65, '#ffd166'); grad.addColorStop(1, '#e4572e');
    ctx.fillStyle = grad;
    roundRect(ctx, 1028, 60, 210 * state.charge, 9, 5); ctx.fill();
  } else {
    ctx.fillStyle = '#8fb4c9';
    ctx.font = '12px "Trebuchet MS", sans-serif';
    ctx.fillText(DIFFICULTIES[state.difficulty].label + ' · hold Space to shoot', 1028, 70);
  }
}

function drawCommentary(ctx, state) {
  ctx.fillStyle = 'rgba(7,22,36,.85)';
  roundRect(ctx, 240, 664, 800, 42, 21);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.4)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.beginPath(); ctx.arc(272, 685, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7c2d12';
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('♪', 272, 689);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#eaf6ff';
  ctx.font = '16px "Trebuchet MS", sans-serif';
  ctx.fillText(state.commentary, 652, 691, 730);
}

function drawBanner(ctx, state) {
  if (!state.banner || state.time > state.bannerUntil) return;
  if (state.mode === 'menu' || state.mode === 'fulltime') return;
  const scale = state.banner === 'GOAL!' ? 1 + Math.sin(state.time * 7) * 0.03 : 1;
  ctx.save();
  ctx.translate(640, 300);
  ctx.scale(scale, scale);
  ctx.fillStyle = 'rgba(7,22,36,.78)';
  roundRect(ctx, -330, -72, 660, 144, 24);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = state.banner === 'GOAL!' ? '#ffd166' : '#ffffff';
  ctx.font = 'bold 74px "Trebuchet MS", sans-serif';
  ctx.fillText(state.banner, 0, 18);
  ctx.font = '19px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#eaf6ff';
  ctx.fillText(state.bannerSub, 0, 52, 620);
  ctx.restore();
}

function drawConfetti(ctx, state) {
  for (const c of state.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.fillStyle = c.colour;
    ctx.fillRect(-4, -2.5, 8, 5);
    ctx.restore();
  }
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(6,20,34,.9)';
  roundRect(ctx, x, y, w, h, 26);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,209,102,.75)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
}

function drawMenu(ctx, state) {
  panel(ctx, 300, 128, 680, 452);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 21px "Trebuchet MS", sans-serif';
  ctx.fillText('✦  L A N T E R N   P A R K  ✦', 640, 178);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px "Trebuchet MS", sans-serif';
  ctx.fillText('LANTERN LEAGUE', 640, 238);
  ctx.font = '20px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#caf0f8';
  ctx.fillText('Ember FC vs Tidewater — six a side under the paper lanterns', 640, 272);
  ctx.font = '17px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#eaf6ff';
  const lines = [
    'Shape the move: pass with click / J, aim with the mouse,',
    'hold Space / K to charge a rising shot, Shift to sprint,',
    'E to press and tackle, Q to switch player.',
    'Stamina is real — chase everything and you will fade.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, 640, 314 + i * 26));

  // Difficulty and length selectors (keys 1–3 and L, or click).
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  DIFFICULTIES.forEach((d, i) => {
    const x = 408 + i * 164;
    ctx.fillStyle = state.difficulty === i ? '#e4572e' : 'rgba(255,255,255,.14)';
    roundRect(ctx, x, 430, 148, 40, 12); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${i + 1} · ${d.label}`, x + 74, 456);
  });
  ctx.fillStyle = 'rgba(255,255,255,.14)';
  roundRect(ctx, 540, 484, 200, 36, 12); ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`L · Match ${state.matchLength}s = 90′`, 640, 507);

  const pulse = 1 + Math.sin(state.time * 4) * 0.02;
  ctx.save();
  ctx.translate(640, 552);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, -150, -24, 300, 48, 24); ctx.fill();
  ctx.fillStyle = '#33270a';
  ctx.font = 'bold 23px "Trebuchet MS", sans-serif';
  ctx.fillText('▶  KICK OFF', 0, 8);
  ctx.restore();
}

function drawFullTime(ctx, state) {
  panel(ctx, 330, 150, 620, 420);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
  ctx.fillText('FULL TIME AT LANTERN PARK', 640, 198);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px "Trebuchet MS", sans-serif';
  ctx.fillText(`EMBER ${state.score[0]}–${state.score[1]} TIDE`, 640, 262);
  const [a, b] = state.score;
  ctx.font = '21px "Trebuchet MS", sans-serif';
  ctx.fillStyle = '#caf0f8';
  ctx.fillText(a === b ? 'Honours even under the lanterns.' : `${TEAMS[a > b ? 0 : 1].fullName} take the points!`, 640, 300);
  const possTotal = Math.max(1, state.stats.possession[0] + state.stats.possession[1]);
  const rows = [
    ['Possession', `${Math.round(state.stats.possession[0] / possTotal * 100)}%`, `${Math.round(state.stats.possession[1] / possTotal * 100)}%`],
    ['Shots', state.stats.shots[0], state.stats.shots[1]],
    ['Passes', state.stats.passes[0], state.stats.passes[1]],
    ['Tackles won', state.stats.tackles[0], state.stats.tackles[1]],
  ];
  ctx.font = '18px "Trebuchet MS", sans-serif';
  rows.forEach((row, i) => {
    const y = 348 + i * 38;
    ctx.fillStyle = i % 2 ? 'rgba(255,255,255,.05)' : 'rgba(255,255,255,.1)';
    roundRect(ctx, 430, y - 24, 420, 34, 9); ctx.fill();
    ctx.fillStyle = '#ffd166';
    ctx.textAlign = 'center';
    ctx.fillText(String(row[1]), 500, y);
    ctx.fillStyle = '#eaf6ff';
    ctx.fillText(row[0], 640, y);
    ctx.fillStyle = '#7fc8bc';
    ctx.fillText(String(row[2]), 780, y);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  roundRect(ctx, 490, 504, 300, 48, 24); ctx.fill();
  ctx.fillStyle = '#33270a';
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.fillText('↻  PLAY AGAIN (R)', 640, 536);
}

export function drawMatch(ctx, state, aim) {
  drawStadium(ctx, state.time, state.excitement);
  // Aim reticle while Ember hold the ball.
  if (state.mode === 'play' && state.ball.owner && state.ball.owner.team === 0 && aim) {
    ctx.strokeStyle = 'rgba(255,230,109,.9)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 7]);
    ctx.beginPath();
    ctx.moveTo(state.ball.x, state.ball.y);
    ctx.lineTo(aim.x, aim.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath(); ctx.arc(aim.x, aim.y, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(aim.x, aim.y, 2.5, 0, Math.PI * 2);
    ctx.fillStyle = '#ffe66d'; ctx.fill();
  }
  const sorted = [...state.players].sort((a, b) => a.y - b.y);
  for (const p of sorted) drawPlayer(ctx, state, p);
  drawBall(ctx, state);
  drawConfetti(ctx, state);
  drawScoreboard(ctx, state);
  drawCommentary(ctx, state);
  drawBanner(ctx, state);
  if (state.mode === 'menu') drawMenu(ctx, state);
  if (state.mode === 'fulltime') drawFullTime(ctx, state);
  if (state.paused && state.mode === 'play') {
    panel(ctx, 490, 286, 300, 140);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 40px "Trebuchet MS", sans-serif';
    ctx.fillText('PAUSED', 640, 348);
    ctx.font = '17px "Trebuchet MS", sans-serif';
    ctx.fillStyle = '#caf0f8';
    ctx.fillText('P to resume · R to restart', 640, 384);
  }
  // Subtle vignette to seat the floodlights.
  const vig = ctx.createRadialGradient(640, 360, 420, 640, 360, 860);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,.28)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  void FIELD;
}
