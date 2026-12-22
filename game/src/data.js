// ROLE: data tables for KEEP OR FIRE — 12 tracks (24 layouts forward/reverse),
// 16 racers, 9 original items, 144 named corners, 6 cups. Every count the
// title, cover and README quote is recounted from these tables, never typed twice.
// The dilemma: an item you HOLD keeps feeding speed (+6, then +12, then +18 km/h);
// the moment you FIRE it at the kart ahead, that boost is gone.

export const HOLD_BOOST_KMH = [0, 6, 12, 18]; // by whole seconds held, capped
export const LAPS_PER_RACE = 3;
export const KARTS_PER_RACE = 12;

// Nine original items. `kind` says what firing does; `reads` is the one-line
// warning a rival sees before it lands, drawn over the kart that holds it.
export const ITEMS = [
  { id: 'ink',    name: 'INK POT',     kind: 'spin-ahead', color: '#2b2b4f', reads: 'INK — spins the kart ahead' },
  { id: 'magnet', name: 'MAGNET',      kind: 'pull',       color: '#d7263d', reads: 'MAGNET — pulls you to the kart ahead' },
  { id: 'spring', name: 'SPRING',      kind: 'hop-boost',  color: '#f4b41a', reads: 'SPRING — hop and boost' },
  { id: 'smoke',  name: 'SMOKE JAR',   kind: 'smoke',      color: '#8d99ae', reads: 'SMOKE — blinds the kart behind' },
  { id: 'glue',   name: 'GLUE BLOB',   kind: 'slow-ahead', color: '#e9c46a', reads: 'GLUE — slows the kart ahead' },
  { id: 'kite',   name: 'PAPER KITE',  kind: 'shield',     color: '#2a9d8f', reads: 'KITE — shields one hit' },
  { id: 'bell',   name: 'BRASS BELL',  kind: 'spin-near',  color: '#e76f51', reads: 'BELL — spins karts beside you' },
  { id: 'tar',    name: 'TAR BUCKET',  kind: 'slick',      color: '#3d405b', reads: 'TAR — slick patch behind you' },
  { id: 'chili',  name: 'CHILI FLASK', kind: 'boost',      color: '#ef476f', reads: 'CHILI — straight-line boost' },
];

// Sixteen racers, each a colour, a helmet stripe and three honest stats.
// Twelve of them line up in any one race: you plus eleven of these.
export const RACERS = [
  { name: 'YOU',    body: '#e63946', helmet: '#ffd166', stripe: '#1d3557', speed: 5, grip: 5, nerve: 5 },
  { name: 'MIRA',   body: '#457b9d', helmet: '#f1faee', stripe: '#e63946', speed: 6, grip: 4, nerve: 6 },
  { name: 'OTTO',   body: '#2a9d8f', helmet: '#264653', stripe: '#e9c46a', speed: 4, grip: 7, nerve: 4 },
  { name: 'PIP',    body: '#f4a261', helmet: '#9b2226', stripe: '#ffffff', speed: 7, grip: 3, nerve: 7 },
  { name: 'SABLE',  body: '#6d597a', helmet: '#ffb4a2', stripe: '#355070', speed: 5, grip: 6, nerve: 6 },
  { name: 'JUNIPER',body: '#40916c', helmet: '#d8f3dc', stripe: '#1b4332', speed: 4, grip: 8, nerve: 3 },
  { name: 'KODA',   body: '#4361ee', helmet: '#4cc9f0', stripe: '#7209b7', speed: 6, grip: 5, nerve: 5 },
  { name: 'VERA',   body: '#bc4749', helmet: '#f2e8cf', stripe: '#386641', speed: 7, grip: 4, nerve: 6 },
  { name: 'TAM',    body: '#e9c46a', helmet: '#264653', stripe: '#e76f51', speed: 3, grip: 8, nerve: 4 },
  { name: 'NOOR',   body: '#9d4edd', helmet: '#ffea00', stripe: '#3c096c', speed: 6, grip: 4, nerve: 7 },
  { name: 'BRIX',   body: '#606c38', helmet: '#dda15e', stripe: '#283618', speed: 5, grip: 5, nerve: 3 },
  { name: 'LUMEN',  body: '#ff8fa3', helmet: '#590d22', stripe: '#ffb3c1', speed: 4, grip: 6, nerve: 5 },
  { name: 'FEN',    body: '#118ab2', helmet: '#073b4c', stripe: '#ffd166', speed: 7, grip: 3, nerve: 6 },
  { name: 'ORLA',   body: '#ef476f', helmet: '#fff3b0', stripe: '#9e2a2b', speed: 5, grip: 7, nerve: 5 },
  { name: 'CASTOR', body: '#8ecae6', helmet: '#023047', stripe: '#ffb703', speed: 6, grip: 6, nerve: 4 },
  { name: 'WREN',   body: '#a7c957', helmet: '#386641', stripe: '#f2e8cf', speed: 4, grip: 7, nerve: 6 },
];

// Corner names: 12 prefixes x 12 suffixes, paired per track so every one of
// the 144 corners on the 12 tracks carries its own name on the roadside board.
const CORNER_HEADS = ['Amber', 'Bramble', 'Cinder', 'Dunlin', 'Ember', 'Frost',
  'Gannet', 'Harbour', 'Ivy', 'Juniper', 'Kestrel', 'Lantern'];
const CORNER_TAILS = ['Hairpin', 'Sweep', 'Elbow', 'Chicane', 'Drop', 'Kink',
  'Carousel', 'Bend', 'Hook', 'Esses', 'Climb', 'Gate'];

// Twelve tracks. `shape` is the minimap outline (a memorable silhouette:
// keyhole, figure-eight, horseshoe...), `landmark` the big roadside building
// that tells you where you are, `curves` the signed bend sequence the road
// builder lays down, `sky`/`ground`/`road` the palette. Every track also
// hides one shortcut: a dirt cut behind a gap in the hedge, signposted only
// by a small arrow board you learn by trying.
export const TRACKS = [
  { name: 'LANTERN QUAY',   shape: 'keyhole',    landmark: 'lighthouse', sky: ['#7ec8e3', '#dff3fb'], ground: ['#3f9e4d', '#358a41'], road: ['#4a4e57', '#43474f'], rumble: ['#e63946', '#f1faee'], curves: [0, 2, -3, 4, 0, -5, 3, 6, -2, 0, 5, -4] },
  { name: 'WINDMILL FIELDS',shape: 'horseshoe',  landmark: 'windmill',   sky: ['#8ecae6', '#fef9e7'], ground: ['#e9c46a', '#dfb84f'], road: ['#5a4a42', '#52423b'], rumble: ['#ffffff', '#bc4749'], curves: [3, 0, -4, 2, 6, 0, -2, -6, 4, 0, -3, 5] },
  { name: 'CINDER RIDGE',   shape: 'figure-eight', landmark: 'volcano',  sky: ['#f4a261', '#fdebd0'], ground: ['#6d597a', '#5f4c68'], road: ['#3d405b', '#363952'], rumble: ['#f4b41a', '#22223b'], curves: [-5, 5, 0, -6, 3, 3, -4, 0, 6, -3, 2, -2] },
  { name: 'FROST HARBOUR',  shape: 'anchor',     landmark: 'crane',      sky: ['#a8dadc', '#f1faee'], ground: ['#edf6f9', '#ddeef2'], road: ['#457b9d', '#3e6f8e'], rumble: ['#e63946', '#ffffff'], curves: [0, -2, 4, -4, 0, 5, -5, 2, 0, -3, 6, -6] },
  { name: 'BRAMBLE HOLLOW', shape: 'leaf',       landmark: 'treehouse',  sky: ['#95d5b2', '#eafff1'], ground: ['#2d6a4f', '#255c43'], road: ['#6f4e37', '#634631'], rumble: ['#ffd166', '#1b4332'], curves: [4, -4, 6, 0, -6, 2, -2, 5, -5, 0, 3, -3] },
  { name: 'DUNLIN DUNES',   shape: 'crescent',   landmark: 'sphinx-rock',sky: ['#ffd6a5', '#fff3e0'], ground: ['#e9c46a', '#e0b656'], road: ['#9c6644', '#8f5d3d'], rumble: ['#ffffff', '#e76f51'], curves: [2, 6, -2, 0, 4, -6, 0, 3, -4, 5, 0, -5] },
  { name: 'KESTREL CLIFFS', shape: 'hook',       landmark: 'observatory',sky: ['#b8b8ff', '#f3f0ff'], ground: ['#7f8c8d', '#6f7c7d'], road: ['#3a3a4a', '#33333f'], rumble: ['#ffd166', '#3a3a4a'], curves: [6, 0, -6, 6, 0, -3, 3, -5, 5, 0, -2, 2] },
  { name: 'IVY AQUEDUCT',   shape: 'arch',       landmark: 'aqueduct',   sky: ['#a7c957', '#f4f9e4'], ground: ['#386641', '#2f5737'], road: ['#7f5539', '#714c33'], rumble: ['#f2e8cf', '#386641'], curves: [0, 3, 3, -5, 0, -5, 4, 4, 0, -6, 2, -2] },
  { name: 'EMBER FOUNDRY',  shape: 'gear',       landmark: 'chimney',    sky: ['#5a189a', '#e0aaff'], ground: ['#3c096c', '#33085c'], road: ['#4a4e69', '#41445e'], rumble: ['#ff8500', '#22223b'], curves: [-3, 0, 5, -5, 6, 0, -6, 2, -2, 4, 0, -4] },
  { name: 'GANNET COVE',    shape: 'wave',       landmark: 'cliff-arch', sky: ['#48cae4', '#e0fbfc'], ground: ['#90e0a8', '#7fd196'], road: ['#5e60ce', '#5254ba'], rumble: ['#ffffff', '#0077b6'], curves: [5, -5, 0, 2, -2, 6, -6, 0, 4, -4, 3, -3] },
  { name: 'AMBER STEPPE',   shape: 'ring',       landmark: 'watchtower', sky: ['#ffb703', '#fff8e1'], ground: ['#bc8a3c', '#a87c34'], road: ['#6a4c2f', '#5d4229'], rumble: ['#ffffff', '#9e2a2b'], curves: [2, 2, -3, 0, 5, -5, 0, -2, 6, -6, 4, 0] },
  { name: 'HARBOUR LIGHTS', shape: 'star',       landmark: 'ferris',     sky: ['#14213d', '#3a506b'], ground: ['#1d3557', '#182c49'], road: ['#2b2d42', '#25273a'], rumble: ['#ffd166', '#e63946'], curves: [0, -6, 4, 0, 6, -4, 0, 5, -5, 3, 0, -3] },
];

// Six cups of two tracks each, in championship order.
export const CUPS = [
  { name: 'LANTERN CUP', tracks: [0, 1] },
  { name: 'CINDER CUP', tracks: [2, 3] },
  { name: 'BRAMBLE CUP', tracks: [4, 5] },
  { name: 'KESTREL CUP', tracks: [6, 7] },
  { name: 'EMBER CUP', tracks: [8, 9] },
  { name: 'HARBOUR CUP', tracks: [10, 11] },
];

// The 144 corner names, built once from the head/tail tables: track t,
// corner c is CORNER_HEADS[(t + c) % 12] + ' ' + CORNER_TAILS[c].
export const CORNERS = TRACKS.map((track, t) =>
  CORNER_TAILS.map((tail, c) => `${CORNER_HEADS[(t + c) % 12]} ${tail}`));

// Recount every number the entry quotes, straight from the tables above.
export function recountCounts() {
  return {
    tracks: TRACKS.length,
    layouts: TRACKS.length * 2,
    racers: RACERS.length,
    items: ITEMS.length,
    corners: CORNERS.reduce((sum, list) => sum + list.length, 0),
    cups: CUPS.length,
  };
}

// The submission title: the dilemma in one line, then the recounted numbers.
export function entryTitle() {
  const n = recountCounts();
  return `KEEP OR FIRE — hold the item for +18 km/h or fire it to spin the kart ahead: ` +
    `${n.layouts} layouts, ${n.racers} racers, ${n.items} items, ${n.corners} named corners`;
}
