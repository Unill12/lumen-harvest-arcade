// Drawing only: the world's state and the current screen in, pixels out. The 1280x720
// playfield is scaled to fit the window and centred, the margin filled with the backdrop
// colour. A dark void with a starfield, glowing motes, jagged void shards and a harvester
// dish; canvas text for the HUD and the panels. Text that holds a number is rebuilt only
// when the number changes, so a frame allocates nothing.
import { FIELD, FONT, LIVES, PALETTE } from './config.js';
import { KIND_GOLD, KIND_MOTE } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** The panel's width; its height grows with its lines: room for the title, the lines and the prompt. */
const PANEL = { width: 640, top: 150, line: 32, bottom: 72 };
const LIFE_SIZE = 18;
const LIFE_GAP = 10;

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

/** Deterministic starfield: the same stars every visit, placed once at boot. */
function makeStars(count) {
  let seed = 0x9e3779b9;
  const stars = [];
  for (let index = 0; index < count; index += 1) {
    seed = (seed + 0x6d2b79f5) | 0;
    let mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    const first = ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    seed = (seed + 0x6d2b79f5) | 0;
    mixed = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    const second = ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
    stars.push({ x: first * FIELD.width, y: second * (FIELD.groundY - 40), size: 1 + first * 1.8, twinkle: second * Math.PI * 2 });
  }
  return stars;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const stars = makeStars(90);
  let skyGradient = null;
  const scoreLabel = cachedLabel('SCORE ');
  const waveLabel = cachedLabel('WAVE ');
  const finalLabel = cachedLabel('Score ');
  const bestLabel = cachedLabel('Best ');
  const comboLabel = cachedLabel('COMBO x');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
    skyGradient = context.createLinearGradient(0, 0, 0, FIELD.height);
    skyGradient.addColorStop(0, PALETTE.skyDeep);
    skyGradient.addColorStop(1, PALETTE.sky);
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align) {
    if (!fonts.has(size)) fonts.set(size, `bold ${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.fillText(value, x, y);
  }

  function drawGlow(x, y, radius, color) {
    const glow = context.createRadialGradient(x, y, 0, x, y, radius);
    glow.addColorStop(0, color);
    glow.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  /** A shard's jagged outline, fixed by its x so it never wobbles as it falls. */
  function shardPoints(item) {
    const seed = item.x * 0.37;
    const wobble = (n) => Math.sin(seed * (n + 1) * 12.9898) * 0.5 + 0.5;
    const cx = item.x + item.width / 2;
    const top = item.y;
    const bottom = item.y + item.height;
    return [
      [cx, top],
      [item.x + item.width * (0.72 + wobble(1) * 0.2), item.y + item.height * 0.34],
      [item.x + item.width, bottom - 6],
      [cx + (wobble(2) - 0.5) * 14, bottom],
      [item.x, bottom - 8],
      [item.x + item.width * (0.2 + wobble(3) * 0.16), item.y + item.height * 0.3],
    ];
  }

  function drawField(state, time) {
    context.fillStyle = skyGradient;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    for (const star of stars) {
      const alpha = 0.35 + 0.35 * Math.sin(time / 900 + star.twinkle);
      context.fillStyle = `rgba(205, 215, 255, ${alpha.toFixed(2)})`;
      context.fillRect(star.x, star.y, star.size, star.size);
    }
    context.fillStyle = PALETTE.ground;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = PALETTE.horizon;
    context.fillRect(0, FIELD.groundY - 2, FIELD.width, 2);

    const items = state.items;
    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      const cx = item.x + item.width / 2;
      const cy = item.y + item.height / 2;
      if (item.kind === KIND_MOTE) {
        drawGlow(cx, cy, item.width * 1.1, 'rgba(142, 246, 255, 0.35)');
        context.fillStyle = PALETTE.mote;
        context.beginPath();
        context.arc(cx, cy, item.width / 2, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = PALETTE.moteCore;
        context.beginPath();
        context.arc(cx, cy, item.width / 5, 0, Math.PI * 2);
        context.fill();
      } else if (item.kind === KIND_GOLD) {
        drawGlow(cx, cy, item.width * 1.5, 'rgba(255, 215, 94, 0.45)');
        context.fillStyle = PALETTE.gold;
        context.beginPath();
        context.arc(cx, cy, item.width / 2, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = PALETTE.goldCore;
        context.beginPath();
        context.arc(cx, cy, item.width / 4, 0, Math.PI * 2);
        context.fill();
      } else {
        const points = shardPoints(item);
        context.fillStyle = PALETTE.shardDark;
        context.beginPath();
        context.moveTo(points[0][0], points[0][1]);
        for (let p = 1; p < points.length; p += 1) context.lineTo(points[p][0], points[p][1]);
        context.closePath();
        context.fill();
        context.fillStyle = PALETTE.shard;
        context.beginPath();
        context.moveTo(points[0][0], points[0][1] + 4);
        for (let p = 1; p < points.length; p += 1) context.lineTo(points[p][0], points[p][1] + 2);
        context.closePath();
        context.fill();
      }
    }

    const player = state.player;
    // Blink while invulnerable after a hit: hidden on every other tenth of a second.
    if (player.invulnerable === 0 || Math.floor(player.invulnerable * 10) % 2 === 1) {
      const px = player.x + player.width / 2;
      const py = player.y + player.height;
      drawGlow(px, player.y + 4, player.width * 0.75, 'rgba(127, 243, 255, 0.3)');
      context.fillStyle = PALETTE.player;
      context.beginPath();
      context.ellipse(px, py - 4, player.width / 2, player.height - 4, 0, 0, Math.PI);
      context.fill();
      context.fillStyle = PALETTE.playerCore;
      context.beginPath();
      context.arc(px, player.y + 2, 5, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = PALETTE.player;
      context.fillRect(player.x, py - 3, player.width, 3);
    }
  }

  function drawHud(state) {
    context.textBaseline = 'top';
    text(scoreLabel(state.score), 24, 18, 28, PALETTE.text, 'left');
    text(waveLabel(state.wave), FIELD.width / 2, 18, 28, PALETTE.text, 'center');
    const firstLife = FIELD.width - 24 - LIVES * (LIFE_SIZE + LIFE_GAP) + LIFE_GAP;
    text('LIVES', firstLife - 12, 18, 28, PALETTE.text, 'right');
    for (let life = 0; life < LIVES; life += 1) {
      const x = firstLife + life * (LIFE_SIZE + LIFE_GAP) + LIFE_SIZE / 2;
      const y = 24 + LIFE_SIZE / 2;
      context.fillStyle = life < state.lives ? PALETTE.player : PALETTE.ground;
      context.beginPath();
      context.moveTo(x, y - LIFE_SIZE / 2);
      context.lineTo(x + LIFE_SIZE / 2, y);
      context.lineTo(x, y + LIFE_SIZE / 2);
      context.lineTo(x - LIFE_SIZE / 2, y);
      context.closePath();
      context.fill();
    }
    if (state.combo > 1) {
      text(comboLabel(state.combo), 24, 54, 22, PALETTE.gold, 'left');
    }
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.horizon;
    context.lineWidth = 2;
    context.strokeRect(x, y, PANEL.width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 78, 46, PALETTE.text, 'center');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 21, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 38, 23, PALETTE.gold, 'center');
  }

  const TITLE_LINES = [
    'Catch the falling light. Dodge the void shards.',
    'Gold motes pay 50 — but a shard falls beside them.',
    'Every catch grows the combo. A graze pays 5.',
    'Move with ← → or A D.  Pause with P.',
    '',
  ];
  const PAUSED_LINES = ['The void waits for you.'];
  const OVER_LINES = ['', ''];

  /** Paint one frame: the field, then the HUD or a panel for the screen the game is on. */
  function draw(state, screen, best, time) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawField(state, time);
    if (screen === SCREEN_TITLE) {
      TITLE_LINES[4] = bestLabel(best);
      drawPanel('LUMEN HARVEST', TITLE_LINES, 'Press Space or click to start');
      return;
    }
    drawHud(state);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', PAUSED_LINES, 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      OVER_LINES[0] = finalLabel(state.score);
      OVER_LINES[1] = bestLabel(best);
      drawPanel('GAME OVER', OVER_LINES, 'Press Space or click to play again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
