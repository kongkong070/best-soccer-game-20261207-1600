// Lantern League stadium: floodlit night pitch, paper-lantern crowd,
// striped grass and full markings, all drawn in code on one canvas.

export const VIEW = { w: 1280, h: 720 };
export const FIELD = { x: 96, y: 118, w: 1088, h: 520 };
export const GOAL = { mouth: 118, depth: 34 };

export function fieldCentre() {
  return { x: FIELD.x + FIELD.w / 2, y: FIELD.y + FIELD.h / 2 };
}

// Stable hash so the crowd is the same faces every frame (no flicker).
function hash(n) {
  let x = (n * 2654435761) >>> 0;
  x ^= x >> 13; x = (x * 1274126177) >>> 0; x ^= x >> 16;
  return (x >>> 0) / 4294967295;
}

const CROWD_COLOURS = ['#f4d35e', '#ee964b', '#faf0ca', '#7fc8bc', '#e8e8e8', '#f28482', '#84a59d', '#ffd6a5'];

function drawStands(ctx, time, excitement) {
  // Night sky and the far stand.
  const sky = ctx.createLinearGradient(0, 0, 0, FIELD.y);
  sky.addColorStop(0, '#0a1c33');
  sky.addColorStop(1, '#173a5e');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);

  ctx.fillStyle = '#10283f';
  ctx.fillRect(0, 34, VIEW.w, 76);
  ctx.fillStyle = '#0b1e31';
  ctx.fillRect(0, 646, VIEW.w, 74);

  // Rows of supporters; they bounce higher when something happens.
  for (let row = 0; row < 4; row++) {
    for (let i = 0; i < 128; i++) {
      const n = row * 1000 + i;
      const x = 8 + i * 10 + hash(n) * 4;
      const bounce = Math.abs(Math.sin(time * (2 + excitement * 5) + hash(n + 7) * 6.28)) * (1.5 + excitement * 7);
      const y = 48 + row * 16 - bounce;
      ctx.fillStyle = CROWD_COLOURS[Math.floor(hash(n + 3) * CROWD_COLOURS.length)];
      ctx.beginPath();
      ctx.arc(x, y, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 128; i++) {
      const n = 9000 + row * 1000 + i;
      const x = 8 + i * 10 + hash(n) * 4;
      const bounce = Math.abs(Math.sin(time * (2 + excitement * 5) + hash(n + 7) * 6.28)) * (1.5 + excitement * 7);
      const y = 662 + row * 18 - bounce;
      ctx.fillStyle = CROWD_COLOURS[Math.floor(hash(n + 3) * CROWD_COLOURS.length)];
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Advertising boards with the two club names and the league.
  const boards = [
    ['LANTERN LEAGUE', '#f4d35e', '#33270a'],
    ['EMBER FC', '#e4572e', '#ffffff'],
    ['TIDEWATER', '#1d7874', '#ffffff'],
    ['HOT TEA · 2 COINS', '#faf0ca', '#5b4a1f'],
    ['LANTERN LEAGUE', '#f4d35e', '#33270a'],
  ];
  ctx.font = 'bold 15px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  boards.forEach((b, i) => {
    const bw = VIEW.w / boards.length;
    ctx.fillStyle = b[1];
    ctx.fillRect(i * bw + 2, 648, bw - 4, 0); // spacer keeps layout honest
    ctx.fillRect(i * bw + 2, 92, bw - 4, 22);
    ctx.fillStyle = b[2];
    ctx.fillText(b[0], i * bw + bw / 2, 104);
  });

  // Paper lanterns strung over the far stand.
  ctx.strokeStyle = 'rgba(255,255,255,.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 16);
  ctx.quadraticCurveTo(VIEW.w / 2, 44, VIEW.w, 16);
  ctx.stroke();
  for (let i = 0; i < 17; i++) {
    const t = i / 16;
    const x = t * VIEW.w;
    const y = 16 + Math.sin(t * Math.PI) * 20 + Math.sin(time * 1.6 + i) * 1.6;
    const glow = ctx.createRadialGradient(x, y, 1, x, y, 20);
    const warm = i % 2 === 0;
    glow.addColorStop(0, warm ? 'rgba(255,196,86,.85)' : 'rgba(127,200,188,.8)');
    glow.addColorStop(1, 'rgba(255,196,86,0)');
    ctx.fillStyle = glow;
    ctx.beginPath(); ctx.arc(x, y, 20, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = warm ? '#ffb84d' : '#7fc8bc';
    ctx.beginPath(); ctx.ellipse(x, y, 7, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(90,50,10,.55)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.ellipse(x, y, 7, 9, 0, 0, Math.PI * 2); ctx.stroke();
  }
}

function drawGrass(ctx) {
  const stripes = 14;
  const sw = FIELD.w / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2e7d46' : '#2a7441';
    ctx.fillRect(FIELD.x + i * sw, FIELD.y, sw + 1, FIELD.h);
  }
  // Apron around the pitch.
  ctx.fillStyle = '#256b3a';
  ctx.fillRect(40, FIELD.y - 6, 56, FIELD.h + 12);
  ctx.fillRect(FIELD.x + FIELD.w, FIELD.y - 6, 56, FIELD.h + 12);
  // Floodlight sheen.
  const sheen = ctx.createRadialGradient(640, 378, 80, 640, 378, 760);
  sheen.addColorStop(0, 'rgba(255,244,200,.14)');
  sheen.addColorStop(1, 'rgba(0,0,0,.18)');
  ctx.fillStyle = sheen;
  ctx.fillRect(40, FIELD.y - 6, 1200, FIELD.h + 12);
}

function drawMarkings(ctx) {
  const { x, y, w, h } = FIELD;
  const cy = y + h / 2;
  ctx.strokeStyle = 'rgba(255,255,255,.92)';
  ctx.lineWidth = 3;
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, cy, 74, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(x + w / 2, cy, 4.5, 0, Math.PI * 2); ctx.fill();

  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    // Penalty box, six-yard box, spot and arc.
    ctx.strokeRect(Math.min(gx, gx + dir * 150), cy - 150, 150, 300);
    ctx.strokeRect(Math.min(gx, gx + dir * 58), cy - 78, 58, 156);
    ctx.beginPath(); ctx.arc(gx + dir * 104, cy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 104, cy, 62, dir > 0 ? -0.93 : Math.PI - 0.93, dir > 0 ? 0.93 : Math.PI + 0.93, dir < 0);
    ctx.stroke();
    // Corner arcs and flags.
    for (const cornerY of [y, y + h]) {
      // Quarter arc inside the pitch at each corner.
      const start = side === 0
        ? (cornerY === y ? 0 : -Math.PI / 2)
        : (cornerY === y ? Math.PI / 2 : Math.PI);
      ctx.beginPath();
      ctx.arc(gx, cornerY, 14, start, start + Math.PI / 2);
      ctx.stroke();
      ctx.fillStyle = '#f4d35e';
      ctx.fillRect(gx - 1.5, cornerY - 16, 3, 16);
      ctx.beginPath();
      ctx.moveTo(gx, cornerY - 16);
      ctx.lineTo(gx + dir * 13, cornerY - 11);
      ctx.lineTo(gx, cornerY - 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#ffffff';
    }
  }
}

function drawGoal(ctx, side) {
  const cy = FIELD.y + FIELD.h / 2;
  const gx = side === 0 ? FIELD.x : FIELD.x + FIELD.w;
  const dir = side === 0 ? -1 : 1;
  const top = cy - GOAL.mouth / 2;
  // Net box behind the line.
  ctx.fillStyle = 'rgba(240,248,255,.16)';
  ctx.fillRect(Math.min(gx, gx + dir * GOAL.depth), top, GOAL.depth, GOAL.mouth);
  ctx.strokeStyle = 'rgba(255,255,255,.5)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 5; i++) {
    const nx = gx + dir * (GOAL.depth * i / 5);
    ctx.beginPath(); ctx.moveTo(nx, top); ctx.lineTo(nx, top + GOAL.mouth); ctx.stroke();
  }
  for (let i = 1; i < 7; i++) {
    const ny = top + GOAL.mouth * i / 7;
    ctx.beginPath(); ctx.moveTo(gx, ny); ctx.lineTo(gx + dir * GOAL.depth, ny); ctx.stroke();
  }
  // Posts and bar, drawn bright so the target reads at speed.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(gx + dir * GOAL.depth, top);
  ctx.lineTo(gx, top);
  ctx.lineTo(gx, top + GOAL.mouth);
  ctx.lineTo(gx + dir * GOAL.depth, top + GOAL.mouth);
  ctx.stroke();
  ctx.lineCap = 'butt';
}

export function drawStadium(ctx, time, excitement) {
  drawStands(ctx, time, excitement);
  drawGrass(ctx);
  drawMarkings(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
}
