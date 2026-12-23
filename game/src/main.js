// ROLE: game shell for KEEP OR FIRE — menu, countdown grid, the race loop,
// pause and results, keyboard/mouse/touch input, small WebAudio bleeps, and
// the four deterministic screenshot scenes (?shot=cover|grid|hit|finish)
// rendered from the real simulation, never composited.
import { TRACKS, ITEMS } from './data.js';
import { createRace, stepRace, fireItem, say } from './world.js';
import { drawRace, drawMenu, drawResults, VIEW_W, VIEW_H } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(location.search);
const shot = params.get('shot');

let trackIndex = 0;
let reverse = false;
let race = createRace(trackIndex, reverse);
let screen = 'menu'; // menu | race | results
let paused = false;
const keys = new Set();
let mouseSteer = 0;
let audio = null;

function beep(freq, seconds = 0.09, type = 'square') {
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audio.createOscillator();
    const gain = audio.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.05, audio.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + seconds);
    osc.connect(gain).connect(audio.destination);
    osc.start();
    osc.stop(audio.currentTime + seconds);
  } catch { /* sound is decoration; silence is fine */ }
}

function newRace() {
  race = createRace(trackIndex, reverse);
  race.skyOffset = 0;
  race.hillOffset = 0;
  paused = false;
}

function startRace() {
  newRace();
  screen = 'race';
  beep(440, 0.12);
}

const KEYMAP = {
  ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
  ShiftLeft: 'drift', ShiftRight: 'drift', KeyX: 'drift',
};

window.addEventListener('keydown', (event) => {
  if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space'].includes(event.code)) {
    event.preventDefault();
  }
  if (event.repeat) return;
  const action = KEYMAP[event.code];
  if (action) keys.add(action);
  if (screen === 'menu') {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
      trackIndex = (trackIndex + TRACKS.length - 1) % TRACKS.length;
      newRace();
    }
    if (event.code === 'ArrowRight' || event.code === 'KeyD') {
      trackIndex = (trackIndex + 1) % TRACKS.length;
      newRace();
    }
    if (event.code === 'KeyV') { reverse = !reverse; newRace(); }
    if (event.code === 'Enter' || event.code === 'Space') startRace();
    return;
  }
  if (event.code === 'Space' && screen === 'race' && race.state === 'racing') {
    if (fireItem(race, race.player)) beep(880, 0.1, 'sawtooth');
  }
  if (event.code === 'KeyP') paused = !paused;
  if (event.code === 'KeyR') startRace();
  if (event.code === 'Enter' && screen === 'results') {
    trackIndex = (trackIndex + 1) % TRACKS.length;
    startRace();
  }
  if (event.code === 'Escape') { screen = 'menu'; newRace(); }
});
window.addEventListener('keyup', (event) => {
  const action = KEYMAP[event.code];
  if (action) keys.delete(action);
});
canvas.addEventListener('pointermove', (event) => {
  const rect = canvas.getBoundingClientRect();
  mouseSteer = ((event.clientX - rect.left) / rect.width - 0.5) * 2;
});
canvas.addEventListener('pointerdown', () => {
  if (screen === 'menu') startRace();
  else if (screen === 'race' && race.state === 'racing') {
    if (fireItem(race, race.player)) beep(880, 0.1, 'sawtooth');
  }
});

function playerInput() {
  let steer = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
  if (steer === 0 && Math.abs(mouseSteer) > 0.35 && keys.has('up')) {
    steer = Math.sign(mouseSteer);
  }
  return {
    steer,
    throttle: keys.has('up') || shot === 'autopilot',
    brake: keys.has('down'),
    drift: keys.has('drift'),
  };
}

// ---- deterministic screenshot scenes, built from the real simulation -------
function placeRivalsAhead(gaps) {
  const rivals = race.karts.filter((k) => !k.isPlayer);
  rivals.forEach((kart, i) => {
    if (i < gaps.length) {
      kart.progress = race.player.progress + gaps[i][0];
      kart.x = gaps[i][1];
      kart.speed = 10400 - i * 260;
    } else {
      kart.progress = race.player.progress - 900 - (i - gaps.length) * 1100;
      kart.x = (i % 3 - 1) * 0.5;
      kart.speed = 9800;
    }
  });
  const order = [...race.karts].sort((a, b) => b.progress - a.progress);
  order.forEach((kart, i) => { kart.rank = i + 1; });
}

function setupShot(name) {
  newRace();
  screen = 'race';
  const player = race.player;
  const length = race.built.length;
  if (name === 'cover') {
    // Mid-drift on lap 2 in third, ink pot held long enough for the full
    // +18: two big rivals right ahead to fire at, two more alongside
    // behind, item-box row coming up, choice card live. A fight for the
    // lead reads better than a queue of distant specks.
    race.state = 'racing';
    player.progress = length + 1076 * 200;
    player.x = -0.12;
    player.speed = 13600;
    player.steer = 1;
    player.driftDir = 1;
    player.driftCharge = 1.9;
    player.item = { id: 'ink', heldFor: 3.4 };
    player.lap = 2;
    placeRivalsAhead([
      [1150, -0.55], [1850, 0.48],
    ]);
    const rivals = race.karts.filter((k) => !k.isPlayer);
    rivals[2].progress = player.progress - 330;
    rivals[2].x = -0.92;
    rivals[3].progress = player.progress - 430;
    rivals[3].x = 0.95;
    rivals[1].item = { id: 'bell', heldFor: 1.2 };
    rivals[0].item = { id: 'kite', heldFor: 0.4 };
    rivals[0].driftDir = 1;
    rivals[0].driftCharge = 1.0;
    say(race, 'TWO AHEAD — INK HELD, +18 IN HAND', 99);
  } else if (name === 'grid') {
    race.state = 'countdown';
    race.countdown = 2.0;
    race.karts.forEach((kart) => { kart.speed = 0; });
  } else if (name === 'hit') {
    // The ink lands: the rival ahead spins a full turn, stars out,
    // and the place changes hands. The boost is spent and gone.
    race.state = 'racing';
    player.progress = length + 1066 * 200;
    player.x = -0.1;
    player.speed = 11400;
    player.lap = 2;
    placeRivalsAhead([
      [1950, 0.58], [3600, -0.42], [5500, 0.45], [7700, -0.2],
    ]);
    const victim = race.karts.filter((k) => !k.isPlayer)[0];
    victim.spinFor = 0.75;
    victim.spinAngle = 150;
    victim.speed = 4200;
    race.projectiles.push({
      kind: 'spin-ahead', owner: player, x: 0.34,
      progress: player.progress + 1180, speed: 0, life: 9,
      label: 'INK POT', color: '#2b2b4f',
    });
    say(race, `INK HIT ${victim.racer.name} — FULL SPIN! PLACE GAINED`, 99);
  } else if (name === 'finish') {
    // Crossing first under the gantry on the final lap, chili flames lit.
    race.state = 'racing';
    player.progress = 3 * length - 1500;
    player.x = 0;
    player.speed = 14200;
    player.boostFor = 1.4;
    player.lap = 3;
    placeRivalsAhead([]);
    const chasers = race.karts.filter((k) => !k.isPlayer);
    chasers[0].progress = player.progress - 760;
    chasers[0].x = -0.78;
    chasers[1].progress = player.progress - 980;
    chasers[1].x = 0.8;
    say(race, 'FINISH! 1st OF 12', 99);
  }
  race.messageFor = 99;
}

if (shot && ['cover', 'grid', 'hit', 'finish'].includes(shot)) setupShot(shot);
if (shot === 'autopilot') { startRace(); race.countdown = 0.01; }

// Exposed for the playtest harness: the same state the player sees.
window.__keepOrFire = {
  get race() { return race; },
  get screen() { return screen; },
  items: ITEMS.length,
  start: startRace,
};

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  let dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  const t = now / 1000;
  if (!shot || shot === 'autopilot') {
    if (screen === 'race' && !paused) {
      const before = race.state;
      stepRace(race, dt, playerInput());
      const segCurve = race.built.segments[
        Math.floor(((race.player.progress % race.built.length) + race.built.length)
          % race.built.length / 200)].curve;
      race.skyOffset = (race.skyOffset || 0) + segCurve * race.player.speed * dt * 0.004;
      race.hillOffset = (race.hillOffset || 0) + segCurve * race.player.speed * dt * 0.012;
      if (before === 'countdown' && race.state === 'racing') beep(990, 0.18);
      if (race.state === 'finished' && screen === 'race') {
        screen = 'results';
        beep(660, 0.16); setTimeout(() => beep(880, 0.16), 160);
      }
      for (const event of race.events) {
        if (event.includes('!')) beep(740, 0.07);
      }
    }
  }
  if (screen === 'menu') drawMenu(ctx, race, t, trackIndex, reverse);
  else if (screen === 'results') drawResults(ctx, race, t);
  else drawRace(ctx, race, t, shot);
  if (paused && screen === 'race') {
    ctx.fillStyle = 'rgba(8,10,26,0.55)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.font = '900 64px "Arial Black", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('PAUSED — P TO RESUME', VIEW_W / 2, VIEW_H / 2);
  }
}
requestAnimationFrame(frame);
