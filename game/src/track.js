// ROLE: road building for KEEP OR FIRE — turns each track's twelve signed
// bends into a pseudo-3D segment road (curve + hill eased in and out), lays
// item-box rows, corner name boards, roadside landmarks and the one hidden
// dirt shortcut per track, and projects world points to the screen.
import { TRACKS, CORNERS } from './data.js';

export const SEGMENT_LENGTH = 200;
export const ROAD_WIDTH = 2200;
export const RUMBLE_LENGTH = 3;
export const CAMERA_HEIGHT = 1150;
export const CAMERA_DEPTH = 0.66;
export const DRAW_DISTANCE = 110;
export const FOG_DENSITY = 5;

// Deterministic scatter so every load of a track grows the same trees.
function seeded(n) {
  let x = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { x: 0, y: lastY(segments), z: n * SEGMENT_LENGTH }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEGMENT_LENGTH }, camera: {}, screen: {} },
    alt: Math.floor(n / RUMBLE_LENGTH) % 2,
    sprites: [],
    boxes: [],
    shortcut: 0, // -1 left dirt cut, +1 right dirt cut, 0 none
    cornerName: null,
  });
}

function addRoad(segments, enter, hold, leave, curve, dy) {
  const startY = lastY(segments);
  const endY = startY + dy * SEGMENT_LENGTH;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, curve * (n / enter), startY + (endY - startY) * easeInOut(n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, startY + (endY - startY) * easeInOut((enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, curve * (1 - n / leave), startY + (endY - startY) * easeInOut((enter + hold + n) / total));
  }
}

function easeInOut(t) { return t * t * (3 - 2 * t); }

// Build one layout: track `trackIndex`, forward or reverse (curves mirrored
// and run backwards, which is why 12 tracks make 24 layouts).
export function buildTrack(trackIndex, reverse = false) {
  const track = TRACKS[trackIndex];
  const segments = [];
  addRoad(segments, 10, 30, 10, 0, 0); // start/finish straight, grid lives here
  const bends = reverse
    ? [...track.curves].reverse().map((c) => -c)
    : track.curves;
  const cornerStarts = [];
  bends.forEach((curve, i) => {
    cornerStarts.push(segments.length);
    const hill = [0, 6, -4, 10, -8, 3, 12, -6, 5, -10, 7, -3][i % 12];
    addRoad(segments, 22, 26, 22, curve, hill);
    addRoad(segments, 8, 14, 8, 0, -hill / 2);
  });
  addRoad(segments, 10, 20, 10, 0, 0);
  // Close the loop flat so the last segment meets the first without a cliff.
  const drift = lastY(segments);
  segments.forEach((seg, i) => {
    const t = i / segments.length;
    seg.p1.world.y -= drift * t;
    seg.p2.world.y -= drift * ((i + 1) / segments.length);
  });

  // Corner name boards at the entry of each of the twelve bends.
  cornerStarts.forEach((segIndex, c) => {
    const seg = segments[segIndex];
    seg.cornerName = CORNERS[trackIndex][c];
    seg.sprites.push({ type: 'corner-board', offset: bends[c] >= 0 ? -2.1 : 2.1, name: seg.cornerName });
  });

  // Item-box rows: three floating boxes across the road, often enough that
  // the keep-or-fire choice is always live, sparse enough to fight over.
  for (let i = 70; i < segments.length - 30; i += 85) {
    segments[i].boxes = [-0.55, 0, 0.55].map((offset) => ({ offset, takenFor: 0 }));
  }

  // The hidden shortcut: a dirt cut beside bend five, behind a gap in the
  // hedge. Only a small arrow board hints at it; driving it is faster.
  const cutStart = cornerStarts[4] + 6;
  const cutSide = bends[4] >= 0 ? 1 : -1;
  for (let i = cutStart; i < cutStart + 46 && i < segments.length; i++) {
    segments[i].shortcut = cutSide;
  }
  segments[cutStart - 4].sprites.push({ type: 'shortcut-arrow', offset: cutSide * 1.9 });

  // Roadside dressing, dense enough that every frame is full: trees on
  // both verges, festival bunting, grandstands with crowds, lamps,
  // billboards naming the place, and the landmark by the start straight.
  segments.forEach((seg, i) => {
    const r = seeded(i * 3 + trackIndex * 101);
    const r2 = seeded(i * 7 + trackIndex * 57 + 13);
    if (i % 4 === 0 && r > 0.18) {
      seg.sprites.push({ type: r > 0.72 ? 'pine' : 'tree', offset: (r > 0.5 ? 1 : -1) * (1.55 + r * 1.1) });
    }
    if (i % 6 === 3 && r2 > 0.3) {
      seg.sprites.push({ type: r2 > 0.75 ? 'pine' : 'tree', offset: (r2 > 0.5 ? -1 : 1) * (1.9 + r2 * 1.6) });
    }
    if (i % 9 === 4) seg.sprites.push({ type: 'flags', offset: i % 18 === 4 ? -1.5 : 1.5 });
    if (i % 53 === 18) seg.sprites.push({ type: 'stand', offset: i % 106 === 18 ? -3.3 : 3.3 });
    if (i % 23 === 5) seg.sprites.push({ type: 'lamp', offset: i % 46 === 5 ? -1.7 : 1.7 });
    if (i % 61 === 20) seg.sprites.push({ type: 'billboard', offset: i % 122 === 20 ? -3.1 : 3.1, name: track.name });
    if (i % 37 === 11) seg.sprites.push({ type: 'rock', offset: (i % 74 === 11 ? 1 : -1) * 2.0 });
  });
  segments[26].sprites.push({ type: 'landmark', offset: -4.6, landmark: track.landmark });
  segments[30].sprites.push({ type: 'landmark', offset: 5.2, landmark: track.landmark });

  return {
    track, trackIndex, reverse, segments,
    length: segments.length * SEGMENT_LENGTH,
    cornerStarts, cutStart, cutSide,
  };
}

export function findSegment(segments, z) {
  const n = segments.length;
  return segments[Math.floor(z / SEGMENT_LENGTH) % n];
}

// Project one world point through the chase camera into screen space.
export function project(point, cameraX, cameraY, cameraZ, width, height) {
  point.camera.x = (point.world.x || 0) - cameraX;
  point.camera.y = (point.world.y || 0) - cameraY;
  point.camera.z = (point.world.z || 0) - cameraZ;
  point.screen.scale = CAMERA_DEPTH / Math.max(1, point.camera.z);
  point.screen.x = Math.round(width / 2 + point.screen.scale * point.camera.x * width / 2);
  point.screen.y = Math.round(height / 2 - point.screen.scale * point.camera.y * height / 2);
  point.screen.w = Math.round(point.screen.scale * ROAD_WIDTH * width / 2);
}

// Minimap outline: each track's named silhouette (keyhole, horseshoe,
// figure-eight...) as a parametric loop in a unit box, printed under the
// map so the shape is learnable. Dots ride it by race progress.
export function minimapPoints(built) {
  const shape = built.track.shape;
  const pts = [];
  const N = 120;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    let x, y;
    switch (shape) {
      case 'figure-eight':
        x = Math.sin(a); y = Math.sin(a) * Math.cos(a) * 1.4; break;
      case 'keyhole': {
        const r = 0.62 + 0.38 * Math.max(0, Math.sin(a));
        x = Math.cos(a) * r * 0.8; y = Math.sin(a) * r; break;
      }
      case 'horseshoe':
        x = Math.cos(a) * 0.85; y = Math.sin(a) * 0.95 + 0.28 * Math.cos(a * 2); break;
      case 'gear': {
        const r = 0.82 + 0.16 * Math.sign(Math.sin(a * 6));
        x = Math.cos(a) * r; y = Math.sin(a) * r; break;
      }
      case 'star': {
        const r = 0.72 + 0.3 * Math.cos(a * 5);
        x = Math.cos(a) * r; y = Math.sin(a) * r; break;
      }
      case 'wave':
        x = Math.cos(a) * 0.95; y = Math.sin(a) * 0.7 + Math.sin(a * 3) * 0.22; break;
      case 'leaf':
        x = Math.sin(a) * (0.55 + 0.45 * Math.cos(a)); y = Math.cos(a); break;
      case 'crescent':
        x = Math.cos(a) * 0.9 + Math.sin(a) * 0.25; y = Math.sin(a); break;
      case 'anchor':
        x = Math.sin(a) * 0.8; y = Math.cos(a) + 0.3 * Math.sin(a * 2); break;
      case 'hook':
        x = Math.cos(a) * 0.8 + 0.3 * Math.sin(a * 2); y = Math.sin(a) * 0.95; break;
      case 'arch':
        x = Math.cos(a) * 0.95; y = Math.sin(a) * 0.85 - 0.25 * Math.cos(a * 2); break;
      default: // ring
        x = Math.cos(a); y = Math.sin(a) * 0.92;
    }
    pts.push([0.5 + x * 0.44, 0.5 + y * 0.44]);
  }
  return pts;
}
