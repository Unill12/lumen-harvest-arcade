// Lumen Harvest — every tuning number and colour in one place. The playfield is a
// fixed 1280x720 logical area; the renderer scales it to the window, so no rule
// below depends on the screen size.

export const FIELD = { width: 1280, height: 720, groundY: 664 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

export const PLAYER = {
  width: 84,
  height: 26,
  speed: 620,
  invulnerable: 1.5,
};

export const LIVES = 3;

/** Void shards: the danger. They fall faster and more often as the wave climbs. */
export const SHARD = {
  minWidth: 34,
  maxWidth: 96,
  height: 40,
  speed: 250,
  speedPerWave: 32,
  speedJitter: 90,
  interval: 0.7,
  intervalScale: 0.88,
  minInterval: 0.16,
  dodgePoints: 1,
};

/** Light motes: the harvest. Catch them to grow the combo. Spawned slow enough that a
 * good player can catch most of them, so the combo is a skill to keep, not a lottery. */
export const MOTE = {
  size: 22,
  speed: 185,
  speedPerWave: 14,
  interval: 1.15,
  intervalJitter: 0.7,
  points: 10,
};

/** Gold motes: rare, fast, worth five motes — and a shard usually falls beside them. */
export const GOLD = {
  size: 26,
  speed: 330,
  speedPerWave: 20,
  interval: 7,
  intervalJitter: 3,
  points: 50,
};

/** Combo: each catch raises it (gold raises it twice); only a shard hit resets it.
 * A mote that lands uncaught is just lost points — the combo is a streak the player
 * protects by dodging, and gold motes are the risk that pays for it. */
export const COMBO = {
  max: 5,
  grazePoints: 5,
  grazeGap: 30,
};

/** Seconds of play per wave, and the last wave: speeds and spawn rates stop growing there. */
export const WAVE = { seconds: 12, max: 12 };

/** How many falling things can exist at once; the pool is allocated once, at boot. */
export const POOL_SIZE = 72;

export const PALETTE = {
  backdrop: '#070a18',
  sky: '#0d1330',
  skyDeep: '#090d22',
  ground: '#1a2142',
  horizon: '#35e0ff',
  player: '#7ff3ff',
  playerCore: '#ffffff',
  mote: '#8ef6ff',
  moteCore: '#ffffff',
  gold: '#ffd75e',
  goldCore: '#fff3c4',
  shard: '#ff4d6d',
  shardDark: '#8f1030',
  panel: '#141a33',
  text: '#eef1f5',
  muted: '#9aa3b8',
  star: '#cdd7ff',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'lumen-harvest.best';
