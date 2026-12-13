// Levels, relics, keepers, and the run state a wrong turn can damage.
export const LEVELS = [
  { name: 'Ember Yard', width: 25, height: 15, seed: 1910, oil: 100, keys: 3, keepers: 2,
    wall: '#26384d', wallTop: '#4d6b86', floor: '#172231', accent: '#ffb84d' },
  { name: 'Rain Cistern', width: 29, height: 17, seed: 2718, oil: 92, keys: 3, keepers: 3,
    wall: '#173c3a', wallTop: '#2e7168', floor: '#102625', accent: '#62e6c8' },
  { name: 'Salt Library', width: 33, height: 19, seed: 3141, oil: 86, keys: 4, keepers: 4,
    wall: '#3d2c50', wallTop: '#6d548c', floor: '#21182e', accent: '#e7b7ff' },
  { name: 'The Ninth Bell', width: 37, height: 21, seed: 4242, oil: 80, keys: 4, keepers: 5,
    wall: '#4d2630', wallTop: '#8a4352', floor: '#2a151c', accent: '#ffd977' },
];
export const RELICS = [
  { id: 'chalk', name: 'White Chalk', glyph: '✎', note: 'Marks a dead end so the map never lies about it again.' },
  { id: 'flare', name: 'Copper Flare', glyph: '✦', note: 'Reveals a ring of corridors and frightens keepers back.' },
  { id: 'compass', name: 'Door Compass', glyph: '➤', note: 'Draws the true next twelve steps, even after a blink.' },
  { id: 'oil', name: 'Sealed Oil', glyph: '◉', note: 'Restores eighteen oil. A wrong turn costs four.' },
];
export const KEEPER_NAMES = ['Moth', 'Sister Ash', 'The Usher', 'Pale Juno', 'Brother Static'];
export function freshRun(levelIndex = 0) {
  const level = LEVELS[levelIndex % LEVELS.length];
  return {
    levelIndex, level, startedAt: performance.now(), elapsed: 0, steps: 0,
    oil: level.oil, keysFound: 0, blinks: 0, wrongTurns: 0, finished: false,
    tools: { chalk: 6, flare: 3, compass: 4 }, message: '', score: 0,
  };
}
export function scoreRun(run, mappedPercent) {
  const timeBonus = Math.max(0, 900 - Math.floor(run.elapsed / 1000) * 3);
  return Math.round(run.keysFound * 350 + mappedPercent * 7 + run.oil * 9 +
    timeBonus - run.wrongTurns * 35 - run.blinks * 12);
}
export function formatTime(ms) {
  const total = Math.max(0, ms / 1000);
  const minutes = Math.floor(total / 60);
  const seconds = total - minutes * 60;
  return String(minutes).padStart(2, '0') + ':' + seconds.toFixed(1).padStart(4, '0');
}
export function keeperIntent(keeper, player) {
  const gap = Math.abs(keeper.x - player.x) + Math.abs(keeper.y - player.y);
  if (gap <= 2) return 'snuffs your lantern';
  if (gap <= 6) return 'follows the light';
  return 'patrols the dark';
}
