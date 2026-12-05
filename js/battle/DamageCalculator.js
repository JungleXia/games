import { clamp } from '../core/GameConfig.js';

export function hitAmount(attack, multiplier, critChance, defense, balance) {
  const crit = Math.random() < clamp(critChance, 0, .85);
  const final = attack * multiplier * (crit ? balance.crit : 1) * (1 - defense / (defense + balance.defenseScale));
  return { damage: Math.max(1, Math.round(final)), crit };
}
