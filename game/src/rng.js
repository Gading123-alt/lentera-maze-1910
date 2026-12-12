// Deterministic seeded randomness: the same seed always grows the same maze,
// so a screenshot, a hint and a replay all agree about the walls.
export function makeRng(seed) {
  let state = (seed >>> 0) || 0x9e3779b9;
  return function next() {
    state ^= state << 13; state >>>= 0;
    state ^= state >> 17;
    state ^= state << 5; state >>>= 0;
    return state / 4294967296;
  };
}

export function rngInt(rng, bound) {
  return Math.floor(rng() * bound);
}

export function shuffle(rng, list) {
  for (let i = list.length - 1; i > 0; i--) {
    const j = rngInt(rng, i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
