// Rainline GP — configuration: the circuit, the cars, the race and the rain.
//
// Everything tunable lives here so the rest of the game reads constants,
// never magic numbers. The circuit is the "Vireo Loop", a fictional night
// street circuit: a long harbour straight, a right-hand hairpin, an
// S-curve complex, a top straight and a tight final chicane.

export const VIEW_W = 1280;
export const VIEW_H = 720;

// --- the circuit -----------------------------------------------------------
// Control points of the centreline, in world units. The loop is closed:
// Catmull-Rom joins the last point back to the first. Y grows downwards.
export const TRACK_POINTS = [
  [900, 1400], [1500, 1400], [1980, 1360], [2240, 1180], [2220, 900],
  [1980, 700], [1650, 760], [1420, 560], [1080, 440], [680, 470],
  [380, 620], [300, 900], [360, 1120], [330, 1280], [400, 1380],
];
export const TRACK_HALF_WIDTH = 64; // asphalt half-width, world units
export const TRACK_SAMPLES = 720; // spline samples around the loop
export const CHECKPOINTS = 8; // gates around the loop that validate a lap

// --- the race --------------------------------------------------------------
export const TOTAL_LAPS = 3;
export const FIELD_SIZE = 6; // player + 5 rivals
export const KMH_PER_PX = 0.36; // world px/s -> displayed km/h
export const COUNTDOWN_MS = 3000; // 3 red lights, then green
export const FALSE_START_PENALTY_S = 5;

// --- the cars --------------------------------------------------------------
// Three cars the player can pick. Each plays differently: top speed,
// acceleration and grip trade against each other, so the choice matters
// on a wet track where grip is already scarce.
export const PLAYER_CARS = [
  {
    id: 'vireo',
    name: 'Vireo S',
    blurb: 'Balanced — quick everywhere, forgiving in the wet.',
    color: '#ffcf3f',
    accent: '#1a1a22',
    topSpeed: 560,
    accel: 330,
    grip: 1.0,
    shape: 'coupe',
  },
  {
    id: 'kestrel',
    name: 'Kestrel R',
    blurb: 'Top speed 230 km/h — but it slides if you brake late.',
    color: '#37c8ff',
    accent: '#10202e',
    topSpeed: 640,
    accel: 285,
    grip: 0.85,
    shape: 'gt',
  },
  {
    id: 'bulwark',
    name: 'Bulwark GT',
    blurb: 'Grips like a limpet — slowest on the straight, fastest out of corners.',
    color: '#ff5d5d',
    accent: '#2e1010',
    topSpeed: 500,
    accel: 385,
    grip: 1.16,
    shape: 'hatch',
  },
];

// The five rivals: distinct colours and silhouettes, distinct skill, so the
// field is a set of characters, not five copies of one car. Each one carries
// a full car spec (top speed, acceleration, grip) like the player's cars:
// the physics reads those numbers, so a rival without them would not move.
export const RIVALS = [
  { name: 'Mara Voss', color: '#7dff6a', accent: '#0e2410', skill: 1.0, shape: 'coupe', lateral: -26, topSpeed: 560, accel: 330, grip: 1.0 },
  { name: 'Ilya Sorren', color: '#ff8ad8', accent: '#2a1024', skill: 0.97, shape: 'gt', lateral: 24, topSpeed: 545, accel: 320, grip: 0.98 },
  { name: 'Dario Flint', color: '#ff9a3d', accent: '#2a1a08', skill: 0.95, shape: 'hatch', lateral: -10, topSpeed: 530, accel: 335, grip: 0.97 },
  { name: 'June Okafor', color: '#b78cff', accent: '#1c1030', skill: 0.93, shape: 'estate', lateral: 12, topSpeed: 515, accel: 325, grip: 0.95 },
  { name: 'Petr Halden', color: '#e8e8e8', accent: '#222222', skill: 0.9, shape: 'gt', lateral: -34, topSpeed: 500, accel: 315, grip: 0.93 },
];

// --- the rain --------------------------------------------------------------
// Rain gets heavier every lap: lap 1 drizzle, lap 2 rain, lap 3 a storm.
// Intensity scales the streaks, the spray and how much grip the wet
// asphalt takes away.
export const RAIN_BY_LAP = [0.45, 0.8, 1.25];
export const PUDDLE_GRIP = 0.55; // grip multiplier while crossing a puddle
export const OFFTRACK_GRIP = 0.5;
export const OFFTRACK_TOP = 0.55; // top-speed fraction off the asphalt

// --- look ------------------------------------------------------------------
export const PALETTE = {
  night: '#0a0e1a',
  cityBlock: '#101728',
  cityBlock2: '#0d1322',
  water: '#0a2036',
  waterLine: '#16456b',
  asphalt: '#232833',
  asphaltWet: '#2a3040',
  edgeLine: '#e8e8e8',
  curbRed: '#d84040',
  curbWhite: '#e8e8e8',
  grass: '#0e1f16',
  hudPanel: 'rgba(8, 12, 24, 0.72)',
  hudText: '#f2f5ff',
  hudDim: '#9fb0d8',
  hudAmber: '#ffcf3f',
  hudGreen: '#7dff6a',
  hudRed: '#ff5d5d',
  rain: 'rgba(170, 200, 255, 0.35)',
};
