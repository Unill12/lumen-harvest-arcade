// The game's rules and state, with no drawing and no browser in it: the harvester,
// the pool of falling motes, gold motes and void shards, spawning, collisions, the
// combo, grazes, score, lives and waves. step() advances one fixed step and returns
// what happened as bit flags, so the caller can react without the world knowing
// about screens or sound. Nothing here allocates after createWorld returns.
import { COMBO, FIELD, GOLD, LIVES, MOTE, PLAYER, POOL_SIZE, SHARD, WAVE } from './config.js';

export const KIND_MOTE = 0;
export const KIND_SHARD = 1;
export const KIND_GOLD = 2;

export const EVENT_HIT = 1;
export const EVENT_MOTE = 2;
export const EVENT_OVER = 4;
export const EVENT_GOLD = 8;
export const EVENT_GRAZE = 16;

function overlaps(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function createWorld(random) {
  const player = { x: 0, y: FIELD.groundY - PLAYER.height, width: PLAYER.width, height: PLAYER.height, invulnerable: 0 };
  const items = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    items.push({ active: false, kind: KIND_MOTE, x: 0, y: 0, width: 0, height: 0, speed: 0, grazed: false });
  }
  const state = {
    player, items, score: 0, lives: LIVES, wave: 1, combo: 1,
    elapsed: 0, shardTimer: 0, moteTimer: 0, goldTimer: 0,
  };

  function reset() {
    player.x = (FIELD.width - player.width) / 2;
    player.invulnerable = 0;
    for (const item of items) {
      item.active = false;
      item.grazed = false;
    }
    state.score = 0;
    state.lives = LIVES;
    state.wave = 1;
    state.combo = 1;
    state.elapsed = 0;
    state.shardTimer = SHARD.interval;
    state.moteTimer = MOTE.interval;
    state.goldTimer = GOLD.interval;
  }

  function freeItem() {
    for (let index = 0; index < items.length; index += 1) if (!items[index].active) return items[index];
    return null;
  }

  function shardSpeed() {
    return SHARD.speed + SHARD.speedPerWave * (state.wave - 1) + random() * SHARD.speedJitter;
  }

  function spawnShardAt(x) {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_SHARD;
    item.grazed = false;
    item.width = SHARD.minWidth + random() * (SHARD.maxWidth - SHARD.minWidth);
    item.height = SHARD.height;
    item.x = Math.min(FIELD.width - item.width, Math.max(0, x));
    item.y = -item.height;
    item.speed = shardSpeed();
  }

  function spawnShard() {
    spawnShardAt(random() * FIELD.width);
  }

  function spawnMote() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_MOTE;
    item.grazed = false;
    item.width = MOTE.size;
    item.height = MOTE.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = MOTE.speed + MOTE.speedPerWave * (state.wave - 1);
  }

  /** A gold mote falls fast, and a shard usually falls beside it: the risk pays 50. */
  function spawnGold() {
    const item = freeItem();
    if (item === null) return;
    item.active = true;
    item.kind = KIND_GOLD;
    item.grazed = false;
    item.width = GOLD.size;
    item.height = GOLD.size;
    item.x = random() * (FIELD.width - item.width);
    item.y = -item.height;
    item.speed = GOLD.speed + GOLD.speedPerWave * (state.wave - 1);
    if (random() < 0.6) {
      const offset = 80 + random() * 90;
      const side = random() < 0.5 ? -1 : 1;
      spawnShardAt(item.x + side * offset);
    }
  }

  function shardInterval() {
    return Math.max(SHARD.minInterval, SHARD.interval * SHARD.intervalScale ** (state.wave - 1));
  }

  function moteInterval() {
    return Math.max(0.3, MOTE.interval * 0.92 ** (state.wave - 1));
  }

  function raiseCombo(by) {
    state.combo = Math.min(COMBO.max, state.combo + by);
  }

  /**
   * One fixed step. `direction` is -1, 0 or 1 (left, still, right). With `harmless` set (the title
   * screen's backdrop) things fall but nothing touches the player and nothing scores.
   */
  function step(dt, direction, harmless) {
    let events = 0;
    state.elapsed += dt;
    state.wave = Math.min(WAVE.max, 1 + Math.floor(state.elapsed / WAVE.seconds));

    player.x = Math.min(FIELD.width - player.width, Math.max(0, player.x + direction * PLAYER.speed * dt));
    if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);

    state.shardTimer -= dt;
    if (state.shardTimer <= 0) {
      spawnShard();
      state.shardTimer += shardInterval();
    }
    state.moteTimer -= dt;
    if (state.moteTimer <= 0) {
      spawnMote();
      state.moteTimer += moteInterval() + random() * MOTE.intervalJitter;
    }
    state.goldTimer -= dt;
    if (state.goldTimer <= 0) {
      spawnGold();
      state.goldTimer += GOLD.interval + random() * GOLD.intervalJitter;
    }

    for (let index = 0; index < items.length; index += 1) {
      const item = items[index];
      if (!item.active) continue;
      item.y += item.speed * dt;
      if (item.y > FIELD.groundY) {
        item.active = false;
        // A shard that reaches the ground is dodged: +1. A mote that lands uncaught
        // is just lost points — only a shard hit breaks the combo.
        if (item.kind === KIND_SHARD && !harmless) state.score += SHARD.dodgePoints;
        continue;
      }
      if (harmless) continue;
      if (item.kind === KIND_SHARD) {
        if (overlaps(item, player)) {
          if (player.invulnerable === 0) {
            item.active = false;
            state.lives -= 1;
            state.combo = 1;
            player.invulnerable = PLAYER.invulnerable;
            events |= EVENT_HIT;
            if (state.lives === 0) {
              events |= EVENT_OVER;
              break;
            }
          }
        } else if (!item.grazed && item.y + item.height > player.y - 46 && item.y < player.y + player.height + 10) {
          // A shard slipping past within a hair of the dish is a graze: +5, combo kept.
          const gapLeft = player.x - (item.x + item.width);
          const gapRight = item.x - (player.x + player.width);
          const gap = Math.max(gapLeft, gapRight);
          if (gap > 0 && gap <= COMBO.grazeGap) {
            item.grazed = true;
            state.score += COMBO.grazePoints;
            events |= EVENT_GRAZE;
          }
        }
        continue;
      }
      if (!overlaps(item, player)) continue;
      item.active = false;
      if (item.kind === KIND_GOLD) {
        state.score += GOLD.points * state.combo;
        raiseCombo(2);
        events |= EVENT_GOLD;
      } else {
        state.score += MOTE.points * state.combo;
        raiseCombo(1);
        events |= EVENT_MOTE;
      }
    }
    return events;
  }

  reset();
  return { state, reset, step };
}
