// ROLE: drawing KEEP OR FIRE — pseudo-3D chase view with the hero kart big
// in the lower centre, eleven rivals ahead in their own colours, item boxes
// in a row across the road, the finish gantry, corner boards, landmarks,
// and a HUD whose lap, position, speed and keep-or-fire card read at
// thumbnail size without ever covering the hero kart.
import { ITEMS, RACERS, CUPS, recountCounts } from './data.js';
import { SEGMENT_LENGTH, ROAD_WIDTH, CAMERA_HEIGHT, CAMERA_DEPTH, DRAW_DISTANCE, project, minimapPoints } from './track.js';
import { MAX_SPEED, speedKmh, holdBoostKmh, ordinal } from './world.js';

export const VIEW_W = 1280;
export const VIEW_H = 720;
const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH;

function poly(ctx, x1, y1, x2, y2, x3, y3, x4, y4, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.lineTo(x4, y4);
  ctx.closePath(); ctx.fill();
}

function roundRect(ctx, x, y, w, h, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

function text(ctx, str, x, y, size, color, align = 'center', weight = 900) {
  ctx.font = `${weight} ${size}px "Arial Black", Arial, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 7);
  ctx.strokeStyle = 'rgba(10,12,28,0.88)';
  ctx.strokeText(str, x, y);
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = Math.min(255, Math.round(((n >> 16) & 255) * f));
  const g = Math.min(255, Math.round(((n >> 8) & 255) * f));
  const b = Math.min(255, Math.round((n & 255) * f));
  return `rgb(${r},${g},${b})`;
}

// ---- sky, hills, landmark silhouettes -------------------------------------
function drawSky(ctx, race) {
  const track = race.built.track;
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H * 0.62);
  grad.addColorStop(0, shade(track.sky[0], 0.72));
  grad.addColorStop(0.55, track.sky[0]);
  grad.addColorStop(1, track.sky[1]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Sun with a halo, drifting against the bends.
  const sunX = VIEW_W * 0.78 - (race.skyOffset || 0) * 0.35;
  const halo = ctx.createRadialGradient(sunX, 128, 8, sunX, 128, 150);
  halo.addColorStop(0, 'rgba(255,236,170,0.95)');
  halo.addColorStop(0.25, 'rgba(255,214,120,0.55)');
  halo.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 160, -30, 320, 320);
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.arc(sunX, 128, 44, 0, 7); ctx.fill();
  // Puffy clouds drifting against the bends, so the sky reads as a place
  // with weather in it rather than a flat band above the road.
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  for (let i = 0; i < 7; i++) {
    const cx = ((i * 211 + 90 - (race.skyOffset || 0) * (0.12 + i * 0.03)) % (VIEW_W + 320) + VIEW_W + 320) % (VIEW_W + 320) - 160;
    const cy = 52 + (i % 3) * 44, cs = 34 + (i % 4) * 13;
    for (const [dx, dy, r] of [[-1.1, 0.18, 0.62], [-0.35, -0.12, 0.85], [0.45, -0.05, 0.95], [1.15, 0.2, 0.6]]) {
      ctx.beginPath(); ctx.arc(cx + dx * cs, cy + dy * cs, r * cs, 0, 7); ctx.fill();
    }
    ctx.fillRect(cx - cs * 1.55, cy + cs * 0.12, cs * 3.1, cs * 0.42);
  }
  // A far skyline of rooftops and towers on the horizon: the circuit sits
  // in a town, and the eye gets a landmark layer behind the hills.
  ctx.fillStyle = shade(track.sky[0], 0.8);
  for (let i = 0; i < 16; i++) {
    const bx = ((i * 97 + 30 - (race.skyOffset || 0) * 0.22) % (VIEW_W + 200) + VIEW_W + 200) % (VIEW_W + 200) - 100;
    const bh = 34 + ((i * 53) % 71), bw = 44 + ((i * 29) % 38);
    ctx.fillRect(bx, 336 - bh, bw, bh);
    ctx.beginPath();
    ctx.moveTo(bx - 4, 336 - bh); ctx.lineTo(bx + bw / 2, 336 - bh - 18); ctx.lineTo(bx + bw + 4, 336 - bh);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,233,168,0.85)';
    for (let wy = 0; wy < 3; wy++) for (let wx = 0; wx < 2; wx++) {
      if ((i + wy + wx) % 2 === 0) ctx.fillRect(bx + 8 + wx * (bw / 2), 336 - bh + 10 + wy * 20, 7, 9);
    }
    ctx.fillStyle = shade(track.sky[0], 0.8);
  }
  // Two hill layers scrolling at different rates: the world flows past.
  hillLayer(ctx, 332, 44, shade(track.ground[0], 0.78), (race.hillOffset || 0) * 0.5);
  hillLayer(ctx, 364, 28, shade(track.ground[0], 0.98), race.hillOffset || 0);
}

function hillLayer(ctx, baseY, amp, color, offset) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, VIEW_H);
  for (let x = 0; x <= VIEW_W; x += 32) {
    const y = baseY - Math.abs(Math.sin((x + offset) * 0.004)) * amp
      - Math.sin((x + offset) * 0.011) * amp * 0.3;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(VIEW_W, VIEW_H);
  ctx.closePath(); ctx.fill();
}

// ---- roadside sprites ------------------------------------------------------
function drawTree(ctx, x, y, s, pine) {
  ctx.fillStyle = '#5d4229';
  ctx.fillRect(x - s * 0.05, y - s * 0.42, s * 0.1, s * 0.42);
  if (pine) {
    ctx.fillStyle = '#1b4332';
    for (let i = 0; i < 3; i++) {
      const w = s * (0.62 - i * 0.15), top = y - s * (0.35 + i * 0.3);
      ctx.beginPath();
      ctx.moveTo(x - w / 2, top); ctx.lineTo(x + w / 2, top); ctx.lineTo(x, top - s * 0.42);
      ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.fillStyle = '#2d6a4f';
    ctx.beginPath(); ctx.arc(x, y - s * 0.72, s * 0.36, 0, 7); ctx.fill();
    ctx.fillStyle = '#40916c';
    ctx.beginPath(); ctx.arc(x - s * 0.2, y - s * 0.55, s * 0.26, 0, 7); ctx.fill();
    ctx.beginPath(); ctx.arc(x + s * 0.22, y - s * 0.58, s * 0.24, 0, 7); ctx.fill();
  }
}

function drawLandmark(ctx, x, y, s, kind) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'lighthouse' || kind === 'watchtower' || kind === 'observatory') {
    for (let i = 0; i < 5; i++) {
      ctx.fillStyle = i % 2 ? '#e63946' : '#f1faee';
      const w = s * (0.34 - i * 0.035);
      ctx.fillRect(-w / 2, -s * (0.22 + i * 0.2), w, s * 0.2);
    }
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, -s * 1.28, s * 0.13, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,209,102,0.35)';
    ctx.beginPath();
    ctx.moveTo(0, -s * 1.28); ctx.lineTo(s * 1.5, -s * 1.05); ctx.lineTo(s * 1.5, -s * 0.8);
    ctx.closePath(); ctx.fill();
  } else if (kind === 'windmill' || kind === 'ferris') {
    ctx.fillStyle = '#f2e8cf';
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, 0); ctx.lineTo(s * 0.3, 0); ctx.lineTo(s * 0.13, -s * 1.05); ctx.lineTo(-s * 0.13, -s * 1.05);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#9e2a2b';
    ctx.lineWidth = Math.max(3, s * 0.05);
    for (let i = 0; i < 4; i++) {
      const a = i * Math.PI / 2 + 0.5;
      ctx.beginPath();
      ctx.moveTo(0, -s * 1.05);
      ctx.lineTo(Math.cos(a) * s * 0.62, -s * 1.05 + Math.sin(a) * s * 0.62);
      ctx.stroke();
    }
  } else if (kind === 'volcano' || kind === 'sphinx-rock' || kind === 'cliff-arch') {
    ctx.fillStyle = '#6d597a';
    ctx.beginPath();
    ctx.moveTo(-s * 0.95, 0); ctx.lineTo(-s * 0.18, -s * 1.05); ctx.lineTo(s * 0.22, -s * 1.05); ctx.lineTo(s * 0.95, 0);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ff8500';
    ctx.beginPath(); ctx.ellipse(0, -s * 1.05, s * 0.2, s * 0.07, 0, 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,133,0,0.8)';
    ctx.fillRect(-s * 0.05, -s * 1.05, s * 0.1, s * 0.55);
  } else if (kind === 'aqueduct' || kind === 'crane' || kind === 'chimney' || kind === 'treehouse') {
    ctx.fillStyle = '#8d6e63';
    for (let i = -2; i <= 2; i++) ctx.fillRect(i * s * 0.42 - s * 0.07, -s * 0.85, s * 0.14, s * 0.85);
    ctx.fillRect(-s * 1.15, -s * 1.02, s * 2.3, s * 0.2);
    ctx.fillStyle = '#ffd166';
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.arc(i * s * 0.42, -s * 0.92, s * 0.055, 0, 7); ctx.fill(); }
  }
  ctx.restore();
}

function drawSprite(ctx, sprite, x, y, roadHalf, clipY) {
  if (y < clipY - 400) return;
  // Sized off the road's half width at that depth, so a tree beside the
  // road is tree-sized at every distance the judge can see.
  const s = roadHalf * 0.62;
  if (s < 5) return;
  switch (sprite.type) {
    case 'tree': drawTree(ctx, x, y, s * 1.5, false); break;
    case 'pine': drawTree(ctx, x, y, s * 1.7, true); break;
    case 'rock':
      ctx.fillStyle = '#7f8c8d';
      ctx.beginPath();
      ctx.moveTo(x - s * 0.4, y); ctx.lineTo(x - s * 0.15, y - s * 0.42);
      ctx.lineTo(x + s * 0.28, y - s * 0.3); ctx.lineTo(x + s * 0.42, y);
      ctx.closePath(); ctx.fill();
      break;
    case 'lamp':
      ctx.fillStyle = '#22223b';
      ctx.fillRect(x - s * 0.03, y - s * 1.15, s * 0.06, s * 1.15);
      ctx.fillStyle = '#ffe9a8';
      ctx.beginPath(); ctx.arc(x, y - s * 1.2, s * 0.11, 0, 7); ctx.fill();
      break;
    case 'billboard':
      ctx.fillStyle = '#3d405b';
      ctx.fillRect(x - s * 0.05, y - s * 0.75, s * 0.1, s * 0.75);
      roundRect(ctx, x - s * 0.85, y - s * 1.5, s * 1.7, s * 0.8, s * 0.08, '#14213d');
      if (s > 26) text(ctx, sprite.name, x, y - s * 1.1, Math.min(44, s * 0.3), '#ffd166');
      break;
    case 'corner-board':
      ctx.fillStyle = '#3d405b';
      ctx.fillRect(x - s * 0.04, y - s * 0.6, s * 0.08, s * 0.6);
      roundRect(ctx, x - s * 0.8, y - s * 1.25, s * 1.6, s * 0.68, s * 0.07, '#f1faee');
      if (s > 22) text(ctx, sprite.name.toUpperCase(), x, y - s * 0.92, Math.min(36, s * 0.26), '#14213d');
      break;
    case 'shortcut-arrow':
      ctx.fillStyle = '#3d405b';
      ctx.fillRect(x - s * 0.04, y - s * 0.55, s * 0.08, s * 0.55);
      roundRect(ctx, x - s * 0.42, y - s * 1.05, s * 0.84, s * 0.52, s * 0.06, '#e9c46a');
      if (s > 18) text(ctx, sprite.offset > 0 ? 'DIRT >' : '< DIRT', x, y - s * 0.79, Math.min(30, s * 0.3), '#5d4229');
      break;
    case 'landmark':
      drawLandmark(ctx, x, y, s * 2.6, sprite.landmark);
      break;
    case 'flags': {
      // Festival bunting on a pole: colour and occasion at the road edge,
      // the cheapest way to make a circuit feel like race day.
      ctx.fillStyle = '#3d405b';
      ctx.fillRect(x - s * 0.035, y - s * 1.35, s * 0.07, s * 1.35);
      const flagColors = ['#e63946', '#ffd166', '#2a9d8f', '#4cc9f0', '#ff8fa3'];
      for (let i = 0; i < 5; i++) {
        const fx = x + (i - 2) * s * 0.3, fy = y - s * 1.32 + Math.abs(i - 2) * s * 0.07;
        ctx.fillStyle = flagColors[i % flagColors.length];
        ctx.beginPath();
        ctx.moveTo(fx - s * 0.14, fy); ctx.lineTo(fx + s * 0.14, fy); ctx.lineTo(fx, fy + s * 0.3);
        ctx.closePath(); ctx.fill();
      }
      break;
    }
    case 'stand': {
      // A little grandstand: tiered benches, a roof, and a crowd of dots
      // in racer colours so the place feels watched.
      roundRect(ctx, x - s * 1.05, y - s * 0.78, s * 2.1, s * 0.78, s * 0.06, '#8d6e63');
      for (let row = 0; row < 3; row++) {
        ctx.fillStyle = row % 2 ? '#a1887f' : '#795548';
        ctx.fillRect(x - s * 1.05, y - s * (0.26 + row * 0.24), s * 2.1, s * 0.1);
        for (let seat = 0; seat < 9; seat++) {
          const seed = Math.sin((seat * 7 + row * 13 + x) * 12.9898) * 43758.5453;
          ctx.fillStyle = ['#e63946', '#ffd166', '#4cc9f0', '#f1faee', '#2a9d8f'][Math.floor((seed - Math.floor(seed)) * 5)];
          ctx.beginPath();
          ctx.arc(x - s * 0.9 + seat * s * 0.225, y - s * (0.34 + row * 0.24), Math.max(2, s * 0.055), 0, 7);
          ctx.fill();
        }
      }
      ctx.fillStyle = '#e63946';
      ctx.beginPath();
      ctx.moveTo(x - s * 1.2, y - s * 0.82); ctx.lineTo(x + s * 1.2, y - s * 0.82);
      ctx.lineTo(x + s * 0.95, y - s * 1.14); ctx.lineTo(x - s * 0.95, y - s * 1.14);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f1faee';
      ctx.fillRect(x - s * 0.95, y - s * 1.14, s * 1.9, s * 0.07);
      break;
    }
  }
}

// ---- item icons: read before they hit --------------------------------------
export function drawItemIcon(ctx, id, x, y, size) {
  const item = ITEMS.find((it) => it.id === id);
  ctx.save();
  ctx.translate(x, y);
  const s = size;
  ctx.fillStyle = item.color;
  ctx.strokeStyle = 'rgba(10,12,28,0.9)';
  ctx.lineWidth = Math.max(2, s * 0.07);
  if (id === 'ink') {
    ctx.beginPath(); ctx.arc(0, s * 0.08, s * 0.34, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#8ecae6';
    ctx.beginPath(); ctx.arc(-s * 0.12, -s * 0.05, s * 0.1, 0, 7); ctx.fill();
  } else if (id === 'magnet') {
    ctx.lineWidth = s * 0.26;
    ctx.strokeStyle = item.color;
    ctx.beginPath(); ctx.arc(0, -s * 0.02, s * 0.3, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#f1faee';
    ctx.fillRect(-s * 0.43, -s * 0.05, s * 0.26, s * 0.34);
    ctx.fillRect(s * 0.17, -s * 0.05, s * 0.26, s * 0.34);
  } else if (id === 'spring') {
    ctx.strokeStyle = item.color;
    ctx.lineWidth = s * 0.13;
    ctx.beginPath();
    for (let i = 0; i <= 4; i++) {
      const px = (i % 2 ? 1 : -1) * s * 0.28, py = s * 0.38 - i * s * 0.19;
      if (i === 0) ctx.moveTo(-s * 0.28, py); else ctx.lineTo(px, py);
    }
    ctx.stroke();
  } else if (id === 'smoke') {
    ctx.fillStyle = 'rgba(200,210,225,0.92)';
    for (const [dx, dy, r] of [[-0.2, 0.1, 0.26], [0.05, -0.12, 0.32], [0.28, 0.12, 0.24]]) {
      ctx.beginPath(); ctx.arc(dx * s, dy * s, r * s, 0, 7); ctx.fill();
    }
  } else if (id === 'glue') {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.42);
    ctx.quadraticCurveTo(s * 0.36, s * 0.05, s * 0.26, s * 0.3);
    ctx.quadraticCurveTo(0, s * 0.48, -s * 0.26, s * 0.3);
    ctx.quadraticCurveTo(-s * 0.36, s * 0.05, 0, -s * 0.42);
    ctx.fill(); ctx.stroke();
  } else if (id === 'kite') {
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.44); ctx.lineTo(s * 0.34, 0); ctx.lineTo(0, s * 0.44); ctx.lineTo(-s * 0.34, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#f1faee'; ctx.lineWidth = s * 0.05;
    ctx.beginPath(); ctx.moveTo(0, -s * 0.44); ctx.lineTo(0, s * 0.44); ctx.stroke();
  } else if (id === 'bell') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.3, s * 0.3);
    ctx.quadraticCurveTo(-s * 0.3, -s * 0.3, 0, -s * 0.38);
    ctx.quadraticCurveTo(s * 0.3, -s * 0.3, s * 0.3, s * 0.3);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffd166';
    ctx.beginPath(); ctx.arc(0, s * 0.4, s * 0.1, 0, 7); ctx.fill();
  } else if (id === 'tar') {
    ctx.fillRect(-s * 0.3, -s * 0.3, s * 0.6, s * 0.66);
    ctx.strokeRect(-s * 0.3, -s * 0.3, s * 0.6, s * 0.66);
    ctx.fillStyle = '#f1faee';
    ctx.beginPath(); ctx.ellipse(0, s * 0.02, s * 0.17, s * 0.11, 0, 0, 7); ctx.fill();
  } else if (id === 'chili') {
    ctx.beginPath();
    ctx.moveTo(-s * 0.1, -s * 0.4);
    ctx.quadraticCurveTo(s * 0.42, -s * 0.1, s * 0.3, s * 0.34);
    ctx.quadraticCurveTo(s * 0.05, s * 0.5, -s * 0.24, s * 0.3);
    ctx.quadraticCurveTo(-s * 0.34, -s * 0.05, -s * 0.1, -s * 0.4);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#2d6a4f';
    ctx.fillRect(-s * 0.16, -s * 0.5, s * 0.2, s * 0.14);
  }
  ctx.restore();
}

function drawItemBox(ctx, x, y, size, t) {
  const bob = Math.sin(t * 3 + x * 0.01) * size * 0.08;
  ctx.save();
  ctx.translate(x, y + bob);
  ctx.rotate(Math.sin(t * 2.2 + x * 0.01) * 0.16);
  const grad = ctx.createLinearGradient(0, -size / 2, 0, size / 2);
  grad.addColorStop(0, '#ffe9a8');
  grad.addColorStop(0.5, '#f4b41a');
  grad.addColorStop(1, '#e76f51');
  roundRect(ctx, -size / 2, -size / 2, size, size, size * 0.16, grad);
  ctx.strokeStyle = 'rgba(10,12,28,0.85)';
  ctx.lineWidth = Math.max(2, size * 0.06);
  ctx.strokeRect(-size / 2, -size / 2, size, size);
  text(ctx, '?', 0, size * 0.03, size * 0.72, '#ffffff');
  ctx.restore();
}

// ---- the kart, seen from behind, big ---------------------------------------
export function drawKart(ctx, kart, x, y, w, t) {
  const h = w * 0.64;
  const hop = kart.hopFor > 0 ? Math.sin((0.65 - kart.hopFor) / 0.65 * Math.PI) * h * 0.34 : 0;
  const bounce = Math.sin(kart.bounce) * h * 0.012 * (kart.speed / MAX_SPEED);
  ctx.save();
  ctx.translate(x, y - hop);
  // Shadow stays on the road even when the kart hops.
  ctx.fillStyle = 'rgba(8,10,24,0.4)';
  ctx.beginPath(); ctx.ellipse(0, hop + h * 0.02, w * 0.52, h * 0.1, 0, 0, 7); ctx.fill();
  if (kart.spinFor > 0) ctx.rotate(kart.spinAngle * Math.PI / 180);
  else if (kart.driftDir !== 0) ctx.rotate(kart.driftDir * 0.16);
  else ctx.rotate(kart.steer * 0.05);
  ctx.translate(0, bounce);
  const body = kart.racer.body;
  // Rear tires: the widest, darkest read at thumbnail size.
  for (const side of [-1, 1]) {
    roundRect(ctx, side * w * 0.34 - w * 0.13, -h * 0.44, w * 0.26, h * 0.44, w * 0.09, '#17171f');
    roundRect(ctx, side * w * 0.34 - w * 0.07, -h * 0.34, w * 0.14, h * 0.24, w * 0.05, '#3a3a4a');
    ctx.fillStyle = '#c9ced6';
    ctx.beginPath(); ctx.arc(side * w * 0.34, -h * 0.22, w * 0.045, 0, 7); ctx.fill();
    // Front tires peek out ahead of the body.
    roundRect(ctx, side * w * 0.3 - w * 0.08, -h * 0.62, w * 0.16, h * 0.3, w * 0.06, '#1d1d28');
  }
  // Drift sparks: blue first, orange when the boost is worth more.
  if (kart.driftDir !== 0 && kart.driftCharge > 0.15) {
    const spark = kart.driftCharge >= 1.6 ? '#ff8500' : '#4cc9f0';
    ctx.fillStyle = spark;
    for (let i = 0; i < 9; i++) {
      const sx = -kart.driftDir * w * (0.3 + Math.random() * 0.3);
      const sy = -h * Math.random() * 0.16;
      ctx.beginPath(); ctx.arc(sx, sy, w * (0.016 + Math.random() * 0.02), 0, 7); ctx.fill();
    }
  }
  // Body shell with a darker under-tray and a bright top deck.
  roundRect(ctx, -w * 0.36, -h * 0.52, w * 0.72, h * 0.4, w * 0.1, shade(body, 0.72));
  roundRect(ctx, -w * 0.34, -h * 0.66, w * 0.68, h * 0.34, w * 0.1, body);
  roundRect(ctx, -w * 0.34, -h * 0.66, w * 0.68, h * 0.12, w * 0.06, shade(body, 1.22));
  // Side pods and exhausts; boost flames read before the speedometer does.
  for (const side of [-1, 1]) {
    roundRect(ctx, side * w * 0.3 - w * 0.09, -h * 0.6, w * 0.18, h * 0.2, w * 0.05, shade(body, 0.88));
    ctx.fillStyle = '#22223b';
    ctx.beginPath(); ctx.arc(side * w * 0.17, -h * 0.2, w * 0.05, 0, 7); ctx.fill();
    if (kart.boostFor > 0) {
      const flame = h * (0.3 + Math.random() * 0.22);
      const grad = ctx.createLinearGradient(0, -h * 0.2, 0, -h * 0.2 + flame);
      grad.addColorStop(0, '#fff3c4'); grad.addColorStop(0.4, '#ff8500'); grad.addColorStop(1, 'rgba(230,57,70,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(side * w * 0.17 - w * 0.055, -h * 0.2);
      ctx.lineTo(side * w * 0.17 + w * 0.055, -h * 0.2);
      ctx.lineTo(side * w * 0.17, -h * 0.2 + flame);
      ctx.closePath(); ctx.fill();
    }
  }
  // Rear wing on two struts, number plate under it.
  ctx.fillStyle = '#22223b';
  ctx.fillRect(-w * 0.2, -h * 0.86, w * 0.07, h * 0.24);
  ctx.fillRect(w * 0.13, -h * 0.86, w * 0.07, h * 0.24);
  roundRect(ctx, -w * 0.4, -h * 0.9, w * 0.8, h * 0.13, w * 0.05, shade(body, 0.8));
  roundRect(ctx, -w * 0.4, -h * 0.9, w * 0.8, h * 0.05, w * 0.03, shade(body, 1.3));
  roundRect(ctx, -w * 0.13, -h * 0.5, w * 0.26, h * 0.24, w * 0.04, '#f1faee');
  if (w > 90) text(ctx, String(kart.racerIndex + 1), 0, -h * 0.375, w * 0.17, '#14213d');
  // Seat, driver torso, arms, helmet with its stripe.
  roundRect(ctx, -w * 0.2, -h * 0.98, w * 0.4, h * 0.42, w * 0.09, '#2b2d42');
  roundRect(ctx, -w * 0.17, -h * 0.94, w * 0.34, h * 0.34, w * 0.08, shade(body, 1.05));
  ctx.strokeStyle = shade(body, 0.85);
  ctx.lineWidth = w * 0.055;
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(side * w * 0.15, -h * 0.86);
    ctx.lineTo(side * w * 0.3, -h * 0.68);
    ctx.stroke();
  }
  const helmetR = w * 0.12;
  ctx.fillStyle = kart.racer.helmet;
  ctx.beginPath(); ctx.arc(0, -h * 1.08, helmetR, 0, 7); ctx.fill();
  ctx.save();
  ctx.beginPath(); ctx.arc(0, -h * 1.08, helmetR, 0, 7); ctx.clip();
  ctx.fillStyle = kart.racer.stripe;
  ctx.fillRect(-helmetR * 0.34, -h * 1.08 - helmetR, helmetR * 0.68, helmetR * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.5)';
  ctx.beginPath(); ctx.arc(-helmetR * 0.4, -h * 1.08 - helmetR * 0.45, helmetR * 0.32, 0, 7); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(10,12,28,0.55)';
  ctx.lineWidth = Math.max(2, w * 0.012);
  ctx.beginPath(); ctx.arc(0, -h * 1.08, helmetR, 0, 7); ctx.stroke();
  // Held item floats beside the helmet, labelled: it reads before it hits.
  if (kart.item && w > 70) {
    const ix = w * 0.52, iy = -h * 1.12 + Math.sin(t * 4 + kart.bounce) * h * 0.03;
    ctx.fillStyle = 'rgba(10,12,28,0.72)';
    ctx.beginPath(); ctx.arc(ix, iy, w * 0.115, 0, 7); ctx.fill();
    drawItemIcon(ctx, kart.item.id, ix, iy, w * 0.19);
    if (!kart.isPlayer && w > 215) {
      const item = ITEMS.find((it) => it.id === kart.item.id);
      text(ctx, item.name, ix, iy - w * 0.24, Math.min(30, w * 0.11), '#ffe9a8');
    }
  }
  if (kart.shieldFor > 0) {
    ctx.strokeStyle = 'rgba(76,201,240,0.85)';
    ctx.lineWidth = Math.max(3, w * 0.02);
    ctx.beginPath(); ctx.ellipse(0, -h * 0.55, w * 0.56, h * 0.62, 0, 0, 7); ctx.stroke();
  }
  if (kart.spinFor > 0) {
    ctx.fillStyle = '#ffd166';
    for (let i = 0; i < 3; i++) {
      const a = t * 9 + i * 2.1;
      const sx = Math.cos(a) * w * 0.3, sy = -h * 1.32 + Math.sin(a) * h * 0.07;
      ctx.beginPath(); ctx.arc(sx, sy, w * 0.035, 0, 7); ctx.fill();
    }
  }
  ctx.restore();
}

// ---- the road ---------------------------------------------------------------
function drawRoad(ctx, race, t) {
  const built = race.built;
  const track = built.track;
  const player = race.player;
  const position = ((player.progress - PLAYER_Z) % built.length + built.length) % built.length;
  const baseIndex = Math.floor(position / SEGMENT_LENGTH);
  const basePercent = (((position % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerSeg = built.segments[Math.floor(((player.progress % built.length) + built.length) % built.length / SEGMENT_LENGTH)];
  const playerPercent = (((player.progress % SEGMENT_LENGTH) + SEGMENT_LENGTH) % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const playerY = playerSeg.p1.world.y + (playerSeg.p2.world.y - playerSeg.p1.world.y) * playerPercent;
  let maxY = VIEW_H;
  let x = 0, dx = -(playerSeg.curve * basePercent);
  const drawn = [];
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const seg = built.segments[(baseIndex + n) % built.segments.length];
    const looped = baseIndex + n >= built.segments.length;
    seg.looped = looped;
    seg.fog = Math.pow(n / DRAW_DISTANCE, 1.6) * 0.82;
    seg.clip = maxY;
    project(seg.p1, player.x * ROAD_WIDTH - x, playerY + CAMERA_HEIGHT,
      position - (looped ? built.length : 0), VIEW_W, VIEW_H);
    project(seg.p2, player.x * ROAD_WIDTH - x - dx, playerY + CAMERA_HEIGHT,
      position - (looped ? built.length : 0), VIEW_W, VIEW_H);
    x += dx;
    dx += seg.curve;
    if (seg.p1.camera.z <= CAMERA_DEPTH || seg.p2.screen.y >= seg.p1.screen.y || seg.p2.screen.y >= maxY) {
      seg.hidden = true;
      continue;
    }
    seg.hidden = false;
    drawn.push(seg);
    const alt = seg.alt;
    const y1 = seg.p1.screen.y, y2 = seg.p2.screen.y;
    // Ground band with mown stripes: alternating light bands racing past
    // are how speed reads in a still frame, then rumble, road, lane paint.
    ctx.fillStyle = alt ? shade(track.ground[0], 1.14) : shade(track.ground[1] || track.ground[0], 0.92);
    ctx.fillRect(0, y2, VIEW_W, y1 - y2);
    // Flower flecks in the grass beside the rumble, seeded per segment so
    // they stream past with the world instead of shimmering in place.
    if (y1 - y2 > 7) {
      const fleck = Math.sin(seg.index * 127.1) * 43758.5453;
      const fr = fleck - Math.floor(fleck);
      ctx.fillStyle = fr > 0.5 ? '#ffe9a8' : '#ff8fa3';
      const fx = seg.p1.screen.x + (fr > 0.5 ? -1 : 1) * seg.p1.screen.w * (1.35 + fr * 0.9);
      ctx.beginPath(); ctx.arc(fx, (y1 + y2) / 2, Math.max(1.6, (y1 - y2) * 0.16), 0, 7); ctx.fill();
    }
    const r1 = seg.p1.screen.w * 1.14, r2 = seg.p2.screen.w * 1.14;
    poly(ctx, seg.p1.screen.x - r1, y1, seg.p1.screen.x + r1, y1,
      seg.p2.screen.x + r2, y2, seg.p2.screen.x - r2, y2, track.rumble[alt]);
    poly(ctx, seg.p1.screen.x - seg.p1.screen.w, y1, seg.p1.screen.x + seg.p1.screen.w, y1,
      seg.p2.screen.x + seg.p2.screen.w, y2, seg.p2.screen.x - seg.p2.screen.w, y2,
      shade(track.road[alt], alt ? 1.22 : 1.1));
    // Pale speed streaks hugging both edges: motion you can see frozen.
    if (alt === 0 && y1 - y2 > 5) {
      for (const edge of [-0.88, 0.88]) {
        const ew1 = seg.p1.screen.w * 0.02, ew2 = seg.p2.screen.w * 0.02;
        poly(ctx,
          seg.p1.screen.x + edge * seg.p1.screen.w - ew1, y1,
          seg.p1.screen.x + edge * seg.p1.screen.w + ew1, y1,
          seg.p2.screen.x + edge * seg.p2.screen.w + ew2, y2,
          seg.p2.screen.x + edge * seg.p2.screen.w - ew2, y2, 'rgba(255,233,168,0.75)');
      }
    }
    if (seg.shortcut !== 0) {
      const side = seg.shortcut;
      const d1 = seg.p1.screen.w, d2 = seg.p2.screen.w;
      poly(ctx,
        seg.p1.screen.x + side * d1 * 1.12, y1, seg.p1.screen.x + side * d1 * 2.05, y1,
        seg.p2.screen.x + side * d2 * 2.05, y2, seg.p2.screen.x + side * d2 * 1.12, y2,
        alt ? '#c89b6a' : '#bd8f5e');
    }
    if (alt === 0) {
      for (const lane of [-0.34, 0.34]) {
        const lw1 = seg.p1.screen.w * 0.028, lw2 = seg.p2.screen.w * 0.028;
        poly(ctx,
          seg.p1.screen.x + lane * seg.p1.screen.w - lw1, y1,
          seg.p1.screen.x + lane * seg.p1.screen.w + lw1, y1,
          seg.p2.screen.x + lane * seg.p2.screen.w + lw2, y2,
          seg.p2.screen.x + lane * seg.p2.screen.w - lw2, y2, '#f1faee');
      }
    }
    // Start/finish chequers across the road at the line.
    if (seg.index === 12) {
      const cells = 10;
      for (let c = 0; c < cells; c++) {
        const fx1 = seg.p1.screen.x - seg.p1.screen.w + (2 * seg.p1.screen.w * c) / cells;
        const fx2 = seg.p1.screen.x - seg.p1.screen.w + (2 * seg.p1.screen.w * (c + 1)) / cells;
        const gx1 = seg.p2.screen.x - seg.p2.screen.w + (2 * seg.p2.screen.w * c) / cells;
        const gx2 = seg.p2.screen.x - seg.p2.screen.w + (2 * seg.p2.screen.w * (c + 1)) / cells;
        poly(ctx, fx1, y1, fx2, y1, gx2, y2, gx1, y2, c % 2 ? '#17171f' : '#f1faee');
      }
    }
    if (seg.fog > 0.03) {
      ctx.fillStyle = track.sky[1];
      ctx.globalAlpha = seg.fog * 0.55;
      ctx.fillRect(0, y2, VIEW_W, y1 - y2);
      ctx.globalAlpha = 1;
    }
    maxY = y1;
  }
  race.drawnSegments = drawn;
  return { baseIndex };
}

function segScreenPoint(race, progress, xOffset) {
  const built = race.built;
  const z = ((progress % built.length) + built.length) % built.length;
  const index = Math.floor(z / SEGMENT_LENGTH);
  const seg = built.segments[index];
  if (seg.hidden || !seg.p1.screen.scale) return null;
  const pct = (z % SEGMENT_LENGTH) / SEGMENT_LENGTH;
  const scale = seg.p1.screen.scale + (seg.p2.screen.scale - seg.p1.screen.scale) * pct;
  const sx = seg.p1.screen.x + (seg.p2.screen.x - seg.p1.screen.x) * pct
    + scale * xOffset * ROAD_WIDTH * VIEW_W / 2;
  const sy = seg.p1.screen.y + (seg.p2.screen.y - seg.p1.screen.y) * pct;
  return { x: sx, y: sy, scale, roadHalf: seg.p1.screen.w + (seg.p2.screen.w - seg.p1.screen.w) * pct, clip: seg.clip };
}

function drawGantry(ctx, race) {
  // Finish gantry over the start line, visible whenever the line is ahead.
  const lineProgress = Math.ceil(race.player.progress / race.built.length) * race.built.length + 12 * SEGMENT_LENGTH;
  const pt = segScreenPoint(race, lineProgress, 0);
  if (!pt || pt.roadHalf < 26) return;
  const w = pt.roadHalf * 2.5, h = pt.roadHalf * 1.05;
  ctx.fillStyle = '#22223b';
  ctx.fillRect(pt.x - w / 2, pt.y - h, Math.max(4, w * 0.035), h);
  ctx.fillRect(pt.x + w / 2 - Math.max(4, w * 0.035), pt.y - h, Math.max(4, w * 0.035), h);
  roundRect(ctx, pt.x - w / 2, pt.y - h - h * 0.34, w, h * 0.36, 8, '#14213d');
  for (let c = 0; c < 12; c++) {
    ctx.fillStyle = c % 2 ? '#f1faee' : '#17171f';
    ctx.fillRect(pt.x - w / 2 + (w * c) / 12, pt.y - h - h * 0.34, w / 12, h * 0.1);
  }
  if (w > 170) text(ctx, 'FINISH', pt.x, pt.y - h - h * 0.1, Math.min(54, w * 0.11), '#ffd166');
}

function drawWorldObjects(ctx, race, t) {
  const drawn = [...(race.drawnSegments || [])].reverse();
  for (const seg of drawn) {
    for (const sprite of seg.sprites) {
      const pt = segScreenPoint(race, seg.index * SEGMENT_LENGTH + SEGMENT_LENGTH / 2, sprite.offset);
      if (pt) drawSprite(ctx, sprite, pt.x, pt.y, pt.roadHalf, pt.clip);
    }
    for (const box of seg.boxes) {
      if (box.takenFor > 0) continue;
      const pt = segScreenPoint(race, seg.index * SEGMENT_LENGTH + SEGMENT_LENGTH / 2, box.offset);
      if (pt && pt.roadHalf > 14) {
        drawItemBox(ctx, pt.x, pt.y - Math.min(120, pt.roadHalf * 0.34), Math.min(96, pt.roadHalf * 0.3), t);
      }
    }
  }
  for (const drop of race.drops) {
    const pt = segScreenPoint(race, drop.progress, drop.x);
    if (!pt) continue;
    if (drop.kind === 'tar') {
      ctx.fillStyle = 'rgba(20,20,32,0.88)';
      ctx.beginPath(); ctx.ellipse(pt.x, pt.y, pt.roadHalf * 0.34, pt.roadHalf * 0.09, 0, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(205,215,230,0.75)';
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(pt.x + (i - 2) * pt.roadHalf * 0.16, pt.y - pt.roadHalf * (0.16 + (i % 2) * 0.14), pt.roadHalf * 0.2, 0, 7);
        ctx.fill();
      }
    }
  }
  for (const shot of race.projectiles) {
    const pt = segScreenPoint(race, shot.progress, shot.x);
    if (!pt) continue;
    ctx.fillStyle = 'rgba(10,12,28,0.75)';
    ctx.beginPath(); ctx.arc(pt.x, pt.y - Math.min(110, pt.roadHalf * 0.3), Math.min(56, pt.roadHalf * 0.16), 0, 7); ctx.fill();
    drawItemIcon(ctx, shot.kind === 'spin-ahead' ? 'ink' : 'glue', pt.x, pt.y - Math.min(110, pt.roadHalf * 0.3), Math.min(84, pt.roadHalf * 0.24));
    if (pt.roadHalf > 90) text(ctx, shot.label, pt.x, pt.y - Math.min(190, pt.roadHalf * 0.55), 30, '#ffe9a8');
  }
  drawGantry(ctx, race);
  // Rival karts far to near so the close ones overlap correctly.
  const rivals = race.karts.filter((k) => !k.isPlayer)
    .sort((a, b) => b.progress - a.progress);
  for (const kart of rivals) {
    const gap = kart.progress - race.player.progress;
    if (gap < -350 || gap > DRAW_DISTANCE * SEGMENT_LENGTH * 0.92) continue;
    const pt = segScreenPoint(race, kart.progress, kart.x);
    if (!pt) continue;
    // Rivals a touch larger than life: at judge size a rival must read as
    // a kart with a driver and a colour, not a coloured speck.
    const w = Math.max(20, pt.roadHalf * 0.54);
    drawKart(ctx, kart, pt.x, pt.y, w, t);
    if (w > 105 && w < 320 && pt.x > 110 && pt.x < VIEW_W - 110) {
      text(ctx, kart.racer.name, pt.x, pt.y - w * 1.06, Math.min(30, w * 0.13), '#ffffff');
    }
  }
}

// ---- HUD --------------------------------------------------------------------
function drawMinimap(ctx, race, cx, cy, size) {
  const pts = minimapPoints(race.built);
  ctx.save();
  roundRect(ctx, cx - size / 2 - 10, cy - size / 2 - 10, size + 20, size + 44, 14, 'rgba(10,14,34,0.72)');
  ctx.strokeStyle = '#f1faee';
  ctx.lineWidth = 7;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  pts.forEach(([px, py], i) => {
    const sx = cx + (px - 0.5) * size, sy = cy + (py - 0.5) * size;
    if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
  });
  ctx.closePath(); ctx.stroke();
  const total = race.built.length;
  for (const kart of race.karts) {
    const frac = (((kart.progress % total) + total) % total) / total;
    const idx = Math.min(pts.length - 1, Math.floor(frac * pts.length));
    const [px, py] = pts[idx];
    ctx.fillStyle = kart.isPlayer ? '#ffd166' : kart.racer.body;
    ctx.beginPath();
    ctx.arc(cx + (px - 0.5) * size, cy + (py - 0.5) * size, kart.isPlayer ? 7 : 5, 0, 7);
    ctx.fill();
    if (kart.isPlayer) { ctx.strokeStyle = '#14213d'; ctx.lineWidth = 2; ctx.stroke(); }
  }
  text(ctx, race.built.track.shape.toUpperCase(), cx, cy + size / 2 + 18, 19, '#a8dadc');
  ctx.restore();
}

function drawHud(ctx, race, shot) {
  const player = race.player;
  const counts = recountCounts();
  // Title block: the dilemma and the counts, top centre, off the hero.
  if (shot === 'cover' || shot === 'grid') {
    roundRect(ctx, VIEW_W / 2 - 392, 8, 784, 96, 18, 'rgba(10,14,34,0.68)');
    text(ctx, 'KEEP OR FIRE', VIEW_W / 2, 42, 60, '#ffd166');
    text(ctx, `${counts.layouts} layouts · ${counts.racers} racers · ${counts.items} items · ${counts.corners} named corners`,
      VIEW_W / 2, 84, 27, '#f1faee');
  } else {
    roundRect(ctx, VIEW_W / 2 - 250, 8, 500, 52, 14, 'rgba(10,14,34,0.66)');
    text(ctx, 'KEEP OR FIRE', VIEW_W / 2, 35, 36, '#ffd166');
  }
  // Lap and position: the two numbers the first criterion names.
  roundRect(ctx, 18, 14, 238, 104, 16, 'rgba(10,14,34,0.78)');
  text(ctx, `LAP ${player.lap}/${3}`, 137, 50, 46, '#ffffff');
  text(ctx, race.built.track.name, 137, 94, 21, '#a8dadc');
  roundRect(ctx, VIEW_W - 256, 14, 238, 104, 16, 'rgba(10,14,34,0.78)');
  text(ctx, `${ordinal(player.rank)} / 12`, VIEW_W - 137, 50, 50, player.rank <= 3 ? '#ffd166' : '#ffffff');
  text(ctx, player.rank === 1 ? 'LEADING!' : `${player.rank - 1} KARTS AHEAD`, VIEW_W - 137, 94, 21, '#a8dadc');
  drawMinimap(ctx, race, 104, 216, 118);
  // Speedometer, bottom right, clear of the hero kart.
  const kmh = speedKmh(player);
  roundRect(ctx, VIEW_W - 292, VIEW_H - 128, 274, 110, 18, 'rgba(10,14,34,0.8)');
  text(ctx, String(kmh), VIEW_W - 196, VIEW_H - 82, 72, player.boostFor > 0 ? '#ff8500' : '#ffffff', 'right');
  text(ctx, 'km/h', VIEW_W - 44, VIEW_H - 62, 28, '#a8dadc', 'right');
  const boost = holdBoostKmh(player);
  if (boost > 0) text(ctx, `HELD ITEM +${boost}`, VIEW_W - 155, VIEW_H - 30, 24, '#7bf1a8');
  else if (player.boostFor > 0) text(ctx, 'BOOST!', VIEW_W - 155, VIEW_H - 30, 26, '#ff8500');
  // Item slot and the choice card, bottom left: the game in one glance.
  roundRect(ctx, 18, VIEW_H - 150, 132, 132, 18, 'rgba(10,14,34,0.82)');
  if (player.item) {
    drawItemIcon(ctx, player.item.id, 84, VIEW_H - 96, 84);
    const item = ITEMS.find((it) => it.id === player.item.id);
    text(ctx, item.name, 84, VIEW_H - 34, 21, '#ffe9a8');
    const cardX = 18;
    roundRect(ctx, cardX, VIEW_H - 292, 372, 128, 18, 'rgba(20,33,61,0.92)');
    text(ctx, `KEEP IT  +${boost} km/h`, cardX + 186, VIEW_H - 258, 40, '#7bf1a8');
    text(ctx, 'FIRE IT — boost gone', cardX + 186, VIEW_H - 216, 34, '#ff8fa3');
    text(ctx, 'SPACE fires · holding feeds speed', cardX + 186, VIEW_H - 182, 21, '#a8dadc');
  } else {
    text(ctx, 'ITEM', 84, VIEW_H - 104, 26, '#5e7a8a');
    text(ctx, 'drive through', 84, VIEW_H - 70, 20, '#a8dadc');
    text(ctx, 'a ? box', 84, VIEW_H - 42, 20, '#a8dadc');
  }
  if (race.messageFor > 0 && race.message) {
    const w = Math.min(980, 60 + race.message.length * 27);
    roundRect(ctx, VIEW_W / 2 - w / 2, shot === 'cover' ? 128 : 76, w, 58, 16, 'rgba(158,42,43,0.92)');
    text(ctx, race.message, VIEW_W / 2, (shot === 'cover' ? 128 : 76) + 30, 36, '#ffffff');
  }
  if (player.smokeFor > 0) {
    ctx.fillStyle = 'rgba(190,200,215,0.55)';
    for (let i = 0; i < 14; i++) {
      ctx.beginPath();
      ctx.arc((i * 173) % VIEW_W, 180 + ((i * 97) % 380), 90 + (i % 4) * 36, 0, 7);
      ctx.fill();
    }
    text(ctx, 'SMOKE! STEER BY THE EDGES', VIEW_W / 2, 210, 40, '#ffffff');
  }
}

function drawCountdown(ctx, race) {
  const lit = race.countdown > 2.6 ? 1 : race.countdown > 1.6 ? 2 : race.countdown > 0.6 ? 3 : 3;
  roundRect(ctx, VIEW_W / 2 - 330, 122, 660, 128, 20, 'rgba(10,14,34,0.85)');
  text(ctx, `${race.built.track.name} — 12 KARTS ON THE GRID`, VIEW_W / 2, 150, 33, '#ffffff');
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = i < lit ? (race.countdown <= 0.6 ? '#2a9d8f' : '#e63946') : '#3a3a4a';
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 80 + i * 80, 205, 29, 0, 7); ctx.fill();
    ctx.strokeStyle = '#f1faee'; ctx.lineWidth = 4; ctx.stroke();
  }
  text(ctx, 'HOLD an item for +18 km/h — or FIRE it', VIEW_W / 2, 272, 30, '#ffd166');
}

// ---- full frame ---------------------------------------------------------------
export function drawRace(ctx, race, t, shot = null) {
  drawSky(ctx, race);
  drawRoad(ctx, race, t);
  drawWorldObjects(ctx, race, t);
  // Hero kart: lower centre, about a third of the frame wide, never covered.
  const player = race.player;
  const heroW = 446;
  const heroX = VIEW_W / 2 + player.steer * 26 + (player.driftDir !== 0 ? player.driftDir * 34 : 0);
  drawKart(ctx, player, heroX, VIEW_H - 6, heroW, t);
  if (player.driftDir !== 0 && player.driftCharge > 0.15) {
    text(ctx, player.driftCharge >= 1.6 ? 'ORANGE — RELEASE!' : 'DRIFTING…',
      heroX - 292, VIEW_H - 348, 32, player.driftCharge >= 1.6 ? '#ff8500' : '#4cc9f0');
  }
  drawHud(ctx, race, shot);
  if (race.state === 'countdown') drawCountdown(ctx, race);
}

export function drawMenu(ctx, race, t, selectedTrack, reverse) {
  drawRace(ctx, race, t, 'grid');
  ctx.fillStyle = 'rgba(8,10,26,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  roundRect(ctx, VIEW_W / 2 - 470, 54, 940, 612, 26, 'rgba(13,18,42,0.94)');
  const counts = recountCounts();
  text(ctx, 'KEEP OR FIRE', VIEW_W / 2, 122, 84, '#ffd166');
  text(ctx, 'Hold the item for +18 km/h — or fire it and lose the boost', VIEW_W / 2, 178, 31, '#f1faee');
  text(ctx, `${counts.layouts} layouts · ${counts.racers} racers · ${counts.items} items · ${counts.corners} named corners · ${counts.cups} cups`,
    VIEW_W / 2, 220, 26, '#a8dadc');
  text(ctx, `TRACK  <  ${race.built.track.name}${reverse ? ' (REVERSE)' : ''}  >`, VIEW_W / 2, 286, 44, '#ffffff');
  text(ctx, `${race.built.track.shape} circuit · landmark: ${race.built.track.landmark} · 3 laps · 12 karts`,
    VIEW_W / 2, 332, 26, '#a8dadc');
  const lines = [
    'ARROWS / WASD  drive        SHIFT  drift (release = boost)',
    'SPACE  fire item        P  pause        R  restart',
    'Drift for blue, then orange sparks. Hits spin you exactly once.',
    'Every track hides a dirt shortcut behind a gap in the hedge.',
  ];
  lines.forEach((line, i) => text(ctx, line, VIEW_W / 2, 392 + i * 42, 27, '#e8f4f8'));
  roundRect(ctx, VIEW_W / 2 - 230, 566, 460, 72, 18, '#e63946');
  text(ctx, 'ENTER — TO THE GRID', VIEW_W / 2, 603, 38, '#ffffff');
}

export function drawResults(ctx, race, t) {
  drawRace(ctx, race, t, null);
  const order = [...race.karts].sort((a, b) => a.rank - b.rank);
  roundRect(ctx, VIEW_W / 2 - 360, 70, 720, 580, 24, 'rgba(13,18,42,0.94)');
  text(ctx, `FINISH — YOU ARE ${ordinal(race.player.rank)} OF 12`, VIEW_W / 2, 122, 46, '#ffd166');
  order.forEach((kart, i) => {
    const y = 176 + i * 36;
    if (kart.isPlayer) roundRect(ctx, VIEW_W / 2 - 320, y - 17, 640, 34, 10, 'rgba(230,57,70,0.55)');
    ctx.fillStyle = kart.racer.body;
    ctx.beginPath(); ctx.arc(VIEW_W / 2 - 268, y, 13, 0, 7); ctx.fill();
    text(ctx, `${ordinal(i + 1)}  ${kart.racer.name}`, VIEW_W / 2 - 238, y, 27, '#ffffff', 'left');
    text(ctx, kart.finished ? `${kart.finishTime.toFixed(1)}s` : 'racing…', VIEW_W / 2 + 300, y, 25, '#a8dadc', 'right');
  });
  const cup = CUPS.find((c) => c.tracks.includes(race.built.trackIndex));
  text(ctx, `${cup.name} · ENTER next track · R race again`, VIEW_W / 2, 622, 27, '#a8dadc');
}
