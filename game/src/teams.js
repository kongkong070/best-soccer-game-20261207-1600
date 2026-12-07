// Lantern League squads: two original six-a-side teams, their kits,
// formations and the little brains that move everyone you are not holding.

import { FIELD } from './pitch.js';

export const TEAMS = [
  {
    id: 'ember',
    name: 'EMBER',
    fullName: 'Ember FC',
    shirt: '#e4572e',
    trim: '#ffd166',
    shorts: '#7c2d12',
    keeper: '#f4d35e',
    attacksRight: true,
  },
  {
    id: 'tide',
    name: 'TIDE',
    fullName: 'Tidewater',
    shirt: '#1d7874',
    trim: '#caf0f8',
    shorts: '#0b2e4f',
    keeper: '#ef476f',
    attacksRight: false,
  },
];

// Formation spots as fractions of the pitch, defending the left goal.
// The right-hand team is mirrored, so both shapes stay honest.
const SHAPE = [
  { role: 'GK', fx: 0.035, fy: 0.50, pace: 0.82 },
  { role: 'DF', fx: 0.20, fy: 0.28, pace: 0.94 },
  { role: 'DF', fx: 0.20, fy: 0.72, pace: 0.94 },
  { role: 'MF', fx: 0.40, fy: 0.34, pace: 1.0 },
  { role: 'MF', fx: 0.40, fy: 0.66, pace: 1.0 },
  { role: 'FW', fx: 0.46, fy: 0.50, pace: 1.06 },
];

const NAMES = [
  ['Moss', 'Pell', 'Rook', 'Sable', 'Tarn', 'Wick'],
  ['Brine', 'Coral', 'Dune', 'Fenn', 'Gull', 'Hale'],
];

export function makeSquads() {
  const players = [];
  TEAMS.forEach((team, ti) => {
    SHAPE.forEach((spot, si) => {
      const fx = team.attacksRight ? spot.fx : 1 - spot.fx;
      players.push({
        team: ti,
        index: si,
        role: spot.role,
        name: NAMES[ti][si],
        number: si + 1,
        homeFx: fx,
        homeFy: spot.fy,
        pace: spot.pace,
        x: FIELD.x + fx * FIELD.w,
        y: FIELD.y + spot.fy * FIELD.h,
        vx: 0,
        vy: 0,
        face: team.attacksRight ? 0 : Math.PI,
        stamina: 1,
        kickCooldown: 0,
        tackleCooldown: 0,
        stumble: 0,
        runPhase: si * 1.7 + ti * 3.1,
      });
    });
  });
  return players;
}

export function homeSpot(player, ball) {
  // The whole shape slides toward the ball, more when defending.
  const ballFx = (ball.x - FIELD.x) / FIELD.w;
  const ballFy = (ball.y - FIELD.y) / FIELD.h;
  const attacking = TEAMS[player.team].attacksRight
    ? ballFx > 0.5
    : ballFx < 0.5;
  const slide = player.role === 'GK' ? 0.04 : attacking ? 0.16 : 0.24;
  const fx = player.homeFx + (ballFx - 0.5) * slide;
  const fy = player.homeFy + (ballFy - 0.5) * (player.role === 'GK' ? 0.3 : 0.34);
  return {
    x: FIELD.x + Math.min(0.97, Math.max(0.03, fx)) * FIELD.w,
    y: FIELD.y + Math.min(0.95, Math.max(0.05, fy)) * FIELD.h,
  };
}

export function nearestOfTeam(players, team, x, y, skipRole) {
  let best = null;
  let bestD = Infinity;
  for (const p of players) {
    if (p.team !== team) continue;
    if (skipRole && p.role === skipRole) continue;
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

export function goalCentre(teamIndex) {
  // The goal this team attacks.
  const cy = FIELD.y + FIELD.h / 2;
  return TEAMS[teamIndex].attacksRight
    ? { x: FIELD.x + FIELD.w, y: cy }
    : { x: FIELD.x, y: cy };
}

export function ownGoalCentre(teamIndex) {
  const cy = FIELD.y + FIELD.h / 2;
  return TEAMS[teamIndex].attacksRight
    ? { x: FIELD.x, y: cy }
    : { x: FIELD.x + FIELD.w, y: cy };
}
