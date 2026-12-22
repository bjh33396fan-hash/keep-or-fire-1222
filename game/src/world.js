// ROLE: race simulation for KEEP OR FIRE — twelve karts, three laps, drift
// charge, item boxes, and the keep-or-fire rule itself: holding an item
// feeds +6/+12/+18 km/h, firing it spends that boost. Hits spin a kart
// exactly one full turn. The dirt shortcut is faster than the road it cuts.
import { ITEMS, RACERS, HOLD_BOOST_KMH, LAPS_PER_RACE, KARTS_PER_RACE } from './data.js';
import { buildTrack, findSegment, SEGMENT_LENGTH } from './track.js';

export const MAX_SPEED = 12000;          // world units per second
export const BASE_TOP_KMH = 132;         // what the speedometer calls MAX_SPEED
const ACCEL = MAX_SPEED / 4.2;
const BRAKE = -MAX_SPEED / 1.1;
const DECEL = -MAX_SPEED / 6;
const OFFROAD_LIMIT = MAX_SPEED * 0.38;
const CENTRIFUGAL = 0.31;

export function speedKmh(kart) {
  return Math.round(kart.speed / MAX_SPEED * BASE_TOP_KMH);
}

// Whole seconds held -> boost tier. This is the number on the choice card.
export function holdBoostKmh(kart) {
  if (!kart.item) return 0;
  const tier = Math.min(3, Math.floor(kart.item.heldFor + 0.2));
  return HOLD_BOOST_KMH[tier];
}

function topSpeed(kart) {
  let top = MAX_SPEED * (1 + holdBoostKmh(kart) / BASE_TOP_KMH);
  if (kart.boostFor > 0) top += 3000;
  if (kart.slowFor > 0) top *= 0.55;
  return top;
}

function makeKart(racerIndex, gridSlot, isPlayer) {
  const row = Math.floor(gridSlot / 2);
  return {
    racer: RACERS[racerIndex], racerIndex, isPlayer,
    x: gridSlot % 2 === 0 ? -0.45 : 0.45,
    progress: -row * 620 - (gridSlot % 2) * 180, // grid slots behind the line
    speed: 0, steer: 0, bounce: Math.random() * 6,
    item: null, shieldFor: 0, boostFor: 0, slowFor: 0, smokeFor: 0,
    spinFor: 0, spinAngle: 0, hopFor: 0, bumpFor: 0,
    driftDir: 0, driftCharge: 0, driftBoostReady: 0,
    finished: false, finishTime: 0, lap: 1, rank: gridSlot + 1,
    aiWander: Math.random() * 6.28, aiUseAt: 0, nameFlash: 0,
  };
}

// A fresh race: you plus eleven rivals drawn from the sixteen-racer roster,
// rotated by track so each cup round fields a different eleven.
export function createRace(trackIndex, reverse = false) {
  const built = buildTrack(trackIndex, reverse);
  const rivals = [];
  for (let i = 0; i < KARTS_PER_RACE - 1; i++) {
    rivals.push(1 + ((trackIndex * 5 + i) % (RACERS.length - 1)));
  }
  const karts = [makeKart(0, 7, true)]; // you start 8th: comebacks are the game
  rivals.forEach((racerIndex, i) => {
    const slot = i < 7 ? i : i + 1;
    karts.push(makeKart(racerIndex, slot, false));
  });
  return {
    built, karts, player: karts[0],
    time: 0, countdown: 3.6, state: 'countdown',
    projectiles: [], drops: [], events: [], message: '', messageFor: 0,
    winner: null,
  };
}

export function say(race, text, seconds = 2.2) {
  race.message = text;
  race.messageFor = seconds;
  race.events.push(text);
}

function segmentOf(race, kart) {
  const z = ((kart.progress % race.built.length) + race.built.length) % race.built.length;
  return findSegment(race.built.segments, z);
}

function rankKarts(race) {
  const order = [...race.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.progress - a.progress;
  });
  order.forEach((kart, i) => { kart.rank = i + 1; });
  return order;
}

export function standings(race) { return rankKarts(race); }

// A hit spins the kart exactly once: 360 degrees over 1.2 seconds, then
// grip returns. A paper kite eats the hit instead and is spent.
export function spinKart(race, kart, cause) {
  if (kart.spinFor > 0 || kart.finished) return false;
  if (kart.shieldFor > 0) {
    kart.shieldFor = 0;
    if (kart.isPlayer) say(race, 'KITE ATE THE HIT!');
    return false;
  }
  kart.spinFor = 1.2;
  kart.spinAngle = 0;
  kart.driftDir = 0;
  kart.driftCharge = 0;
  if (kart.isPlayer) say(race, `${cause} — SPUN A FULL TURN!`);
  return true;
}

function nearestAhead(race, kart, maxGap) {
  let best = null, bestGap = maxGap;
  for (const other of race.karts) {
    if (other === kart) continue;
    const gap = other.progress - kart.progress;
    if (gap > 0 && gap < bestGap) { best = other; bestGap = gap; }
  }
  return best;
}

function nearestBehind(race, kart, maxGap) {
  let best = null, bestGap = maxGap;
  for (const other of race.karts) {
    if (other === kart) continue;
    const gap = kart.progress - other.progress;
    if (gap > 0 && gap < bestGap) { best = other; bestGap = gap; }
  }
  return best;
}

// Fire the held item. The hold boost dies with it — that is the whole game.
export function fireItem(race, kart) {
  if (!kart.item || kart.spinFor > 0) return false;
  const item = ITEMS.find((it) => it.id === kart.item.id);
  const spent = holdBoostKmh(kart);
  kart.item = null;
  if (kart.isPlayer) say(race, spent > 0 ? `FIRED ${item.name} — +${spent} km/h GONE` : `FIRED ${item.name}!`);
  switch (item.kind) {
    case 'spin-ahead':
    case 'slow-ahead':
      race.projectiles.push({
        kind: item.kind, owner: kart, x: kart.x,
        progress: kart.progress + 260, speed: kart.speed + 5200, life: 2.6,
        label: item.name, color: item.color,
      });
      break;
    case 'pull': {
      const target = nearestAhead(race, kart, 9000);
      kart.boostFor = Math.max(kart.boostFor, 1.6);
      if (target) kart.x += Math.sign(target.x - kart.x) * 0.3;
      break;
    }
    case 'hop-boost':
      kart.hopFor = 0.65;
      kart.boostFor = Math.max(kart.boostFor, 1.1);
      break;
    case 'smoke': {
      const behind = nearestBehind(race, kart, 5200);
      race.drops.push({ kind: 'smoke', owner: kart, x: kart.x, progress: kart.progress - 300, life: 7 });
      if (behind) behind.smokeFor = 2.4;
      break;
    }
    case 'shield':
      kart.shieldFor = 14;
      break;
    case 'spin-near':
      for (const other of race.karts) {
        if (other !== kart && Math.abs(other.progress - kart.progress) < 1150) {
          spinKart(race, other, 'BRASS BELL');
        }
      }
      kart.bellFor = 0.7;
      break;
    case 'slick':
      race.drops.push({ kind: 'tar', owner: kart, x: kart.x, progress: kart.progress - 320, life: 16 });
      break;
    case 'boost':
      kart.boostFor = Math.max(kart.boostFor, 2.2);
      break;
  }
  return true;
}

// Item draw: the further back you are, the stronger the box feels. Leaders
// mostly get defence; the tail gets comebacks. That is criterion two.
function drawItem(rank) {
  const pool = rank <= 3
    ? ['kite', 'smoke', 'tar', 'spring', 'glue']
    : rank <= 7
      ? ['ink', 'glue', 'magnet', 'spring', 'chili', 'smoke', 'bell']
      : ['ink', 'magnet', 'chili', 'bell', 'spring', 'glue', 'kite'];
  return pool[Math.floor(Math.random() * pool.length)];
}

function tryPickup(race, kart) {
  if (kart.item) return;
  const seg = segmentOf(race, kart);
  for (const box of seg.boxes) {
    if (box.takenFor <= 0 && Math.abs(kart.x - box.offset) < 0.38) {
      box.takenFor = 6;
      kart.item = { id: drawItem(kart.rank), heldFor: 0 };
      kart.aiUseAt = race.time + 2.5 + Math.random() * 4;
      if (kart.isPlayer) {
        const item = ITEMS.find((it) => it.id === kart.item.id);
        say(race, `${item.name}! KEEP IT +18 OR FIRE IT`, 2.6);
      }
      return;
    }
  }
}

function driveKart(race, kart, dt, input) {
  const seg = segmentOf(race, kart);
  const speedPct = kart.speed / MAX_SPEED;
  const onShortcut = seg.shortcut !== 0 && Math.sign(kart.x) === seg.shortcut && Math.abs(kart.x) > 0.95;
  const offRoad = Math.abs(kart.x) > 1 && !onShortcut;

  if (kart.spinFor > 0) {
    kart.spinFor -= dt;
    kart.spinAngle = Math.min(360, kart.spinAngle + dt * 300);
    kart.speed = Math.max(0, kart.speed - MAX_SPEED * dt * 0.9);
    input = { steer: 0, throttle: false, brake: false, drift: false };
  }

  // Steering, then the bend throws you outward unless you drift through it.
  const steerPower = dt * 1.65 * Math.min(1, speedPct * 1.6);
  kart.steer = input.steer;
  kart.x += input.steer * steerPower * (kart.driftDir !== 0 ? 1.15 : 1);
  kart.x -= steerPower * speedPct * seg.curve * CENTRIFUGAL * (kart.driftDir !== 0 ? 0.45 : 1);

  // Drift: hold drift while steering at speed to charge blue, then orange
  // sparks; release to spend the charge as a boost you can read on screen.
  const wantDrift = input.drift && input.steer !== 0 && kart.speed > MAX_SPEED * 0.52 && !offRoad;
  if (wantDrift && kart.driftDir === 0) { kart.driftDir = input.steer; kart.driftCharge = 0; }
  if (kart.driftDir !== 0) {
    if (!input.drift || kart.speed < MAX_SPEED * 0.3) {
      if (kart.driftCharge >= 1.6) { kart.boostFor = Math.max(kart.boostFor, 1.5); if (kart.isPlayer) say(race, 'ORANGE DRIFT BOOST!'); }
      else if (kart.driftCharge >= 0.7) { kart.boostFor = Math.max(kart.boostFor, 0.8); if (kart.isPlayer) say(race, 'DRIFT BOOST!'); }
      kart.driftDir = 0;
      kart.driftCharge = 0;
    } else {
      kart.driftCharge += dt;
      kart.speed -= MAX_SPEED * dt * 0.045;
    }
  }

  const top = offRoad ? Math.min(topSpeed(kart), OFFROAD_LIMIT) : topSpeed(kart);
  if (input.throttle) kart.speed += ACCEL * dt * (kart.boostFor > 0 ? 1.7 : 1);
  else kart.speed += DECEL * dt;
  if (input.brake) kart.speed += BRAKE * dt;
  kart.speed = Math.max(0, Math.min(kart.speed, top + (kart.speed > top ? -MAX_SPEED * dt * 0.5 : 0)));
  if (kart.speed > top) kart.speed = Math.max(top, kart.speed - MAX_SPEED * dt * 0.8);
  kart.x = Math.max(-2.6, Math.min(2.6, kart.x));

  // The dirt cut is genuinely shorter: progress runs 35% fast on it.
  kart.progress += kart.speed * dt * (onShortcut ? 1.35 : 1);
  if (onShortcut && kart.isPlayer && !kart.shortcutTold) {
    kart.shortcutTold = true;
    say(race, 'SHORTCUT! THE DIRT CUT IS FASTER', 2.6);
  }

  const newLap = Math.min(LAPS_PER_RACE, Math.floor(Math.max(0, kart.progress) / race.built.length) + 1);
  if (newLap > kart.lap) {
    kart.lap = newLap;
    if (kart.isPlayer) say(race, newLap === LAPS_PER_RACE ? 'FINAL LAP!' : `LAP ${newLap} OF ${LAPS_PER_RACE}`);
  }
  if (!kart.finished && kart.progress >= LAPS_PER_RACE * race.built.length) {
    kart.finished = true;
    kart.finishTime = race.time;
    if (!race.winner) race.winner = kart;
    if (kart.isPlayer) say(race, `FINISH! ${ordinal(kart.rank)} OF ${KARTS_PER_RACE}`, 5);
  }
  tryPickup(race, kart);
}

export function ordinal(n) {
  return n + (['th', 'st', 'nd', 'rd'][((n % 100) > 10 && (n % 100) < 14) ? 0 : Math.min(n % 10, 4)] || 'th');
}

function aiInput(race, kart, dt) {
  const seg = segmentOf(race, kart);
  const ahead = findSegment(race.built.segments,
    (((kart.progress + 2600) % race.built.length) + race.built.length) % race.built.length);
  kart.aiWander += dt * 0.7;
  // Racing line: hug the inside of the bend coming up, wander a little,
  // and step aside rather than rear-end the kart in front.
  let targetX = -ahead.curve * 0.11 + Math.sin(kart.aiWander) * 0.22;
  const front = nearestAhead(race, kart, 900);
  if (front && Math.abs(front.x - kart.x) < 0.5) targetX = front.x + (kart.x >= front.x ? 0.75 : -0.75);
  targetX = Math.max(-0.85, Math.min(0.85, targetX));
  const steer = Math.max(-1, Math.min(1, (targetX - kart.x) * 2.4));
  // Skill and a gentle rubber band keep the pack honest but beatable.
  const gapToPlayer = kart.progress - race.player.progress;
  const band = Math.max(-0.045, Math.min(0.045, -gapToPlayer / 260000));
  const skillTop = MAX_SPEED * (0.86 + kart.racer.speed * 0.016 + band);
  const curveTop = MAX_SPEED * (1 - Math.min(0.34, Math.abs(ahead.curve) * 0.045) * (1.15 - kart.racer.grip * 0.05));
  const want = Math.min(skillTop * (1 + holdBoostKmh(kart) / BASE_TOP_KMH), Math.max(curveTop, MAX_SPEED * 0.62));
  return {
    steer,
    throttle: kart.speed < want,
    brake: kart.speed > want * 1.12 && Math.abs(seg.curve) > 3.5,
    drift: Math.abs(ahead.curve) > 3.6 && kart.speed > MAX_SPEED * 0.66,
  };
}

function bumpKarts(race) {
  for (let i = 0; i < race.karts.length; i++) {
    for (let j = i + 1; j < race.karts.length; j++) {
      const a = race.karts[i], b = race.karts[j];
      if (Math.abs(a.progress - b.progress) < 230 && Math.abs(a.x - b.x) < 0.44) {
        const push = (a.x <= b.x ? -1 : 1) * 0.06;
        a.x += push; b.x -= push;
        const slower = Math.min(a.speed, b.speed);
        a.speed = Math.min(a.speed, slower + 500);
        b.speed = Math.min(b.speed, slower + 500);
        a.bumpFor = b.bumpFor = 0.25;
      }
    }
  }
}

function stepProjectilesAndDrops(race, dt) {
  for (const shot of race.projectiles) {
    shot.progress += shot.speed * dt;
    shot.life -= dt;
    for (const kart of race.karts) {
      if (kart === shot.owner || shot.life <= 0) continue;
      if (Math.abs(kart.progress - shot.progress) < 300 && Math.abs(kart.x - shot.x) < 0.55) {
        if (shot.kind === 'spin-ahead') {
          if (spinKart(race, kart, shot.label) && shot.owner.isPlayer) {
            say(race, `${shot.label} HIT ${kart.racer.name} — FULL SPIN!`);
          }
        } else {
          kart.slowFor = 2.6;
          if (shot.owner.isPlayer) say(race, `GLUE ON ${kart.racer.name}!`);
        }
        shot.life = 0;
      }
    }
  }
  race.projectiles = race.projectiles.filter((s) => s.life > 0);
  for (const drop of race.drops) {
    drop.life -= dt;
    for (const kart of race.karts) {
      if (kart === drop.owner) continue;
      if (Math.abs(kart.progress - drop.progress) < 260 && Math.abs(kart.x - drop.x) < 0.5) {
        if (drop.kind === 'tar') spinKart(race, kart, 'TAR SLICK');
        else kart.smokeFor = Math.max(kart.smokeFor, 1.6);
      }
    }
  }
  race.drops = race.drops.filter((d) => d.life > 0);
}

// One simulation step. `input` is the player's {steer, throttle, brake, drift}.
export function stepRace(race, dt, input) {
  race.events = [];
  if (race.messageFor > 0) race.messageFor -= dt;
  if (race.state === 'countdown') {
    race.countdown -= dt;
    if (race.countdown <= 0) { race.state = 'racing'; say(race, 'GO!', 1.2); }
    return race;
  }
  race.time += dt;
  for (const seg of race.built.segments) {
    for (const box of seg.boxes) if (box.takenFor > 0) box.takenFor -= dt;
  }
  for (const kart of race.karts) {
    if (kart.item) kart.item.heldFor += dt;
    for (const key of ['shieldFor', 'boostFor', 'slowFor', 'smokeFor', 'hopFor', 'bumpFor', 'bellFor']) {
      if (kart[key] > 0) kart[key] -= dt;
    }
    kart.bounce += dt * (4 + kart.speed / MAX_SPEED * 9);
    if (kart.finished) {
      kart.speed = Math.max(MAX_SPEED * 0.4, kart.speed - MAX_SPEED * dt * 0.2);
      kart.progress += kart.speed * dt;
      continue;
    }
    driveKart(race, kart, dt, kart.isPlayer ? input : aiInput(race, kart, dt));
    if (!kart.isPlayer && kart.item && race.time >= kart.aiUseAt) fireItem(race, kart);
  }
  bumpKarts(race);
  stepProjectilesAndDrops(race, dt);
  rankKarts(race);
  if (race.player.finished) race.state = 'finished';
  return race;
}

export { SEGMENT_LENGTH };
