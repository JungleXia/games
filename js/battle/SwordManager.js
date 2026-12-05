export function attackTargets(enemies, anchor, mode, count) {
  const available = enemies.filter(enemy => enemy.hp > 0 && enemy !== anchor);
  const size = Math.max(0, count - 1);
  if (!size) return [anchor];
  if (mode === '爆炸' || mode === '分裂' || mode === '弹射') {
    const nearby = available.sort((a, b) => distance(a, anchor) - distance(b, anchor));
    return [anchor, ...nearby.filter(unit => mode !== '爆炸' || distance(unit, anchor) < .32).slice(0, size)];
  }
  const order = mode === '穿透' ? available.filter(unit => Math.abs(unit.y - anchor.y) < .26) : available;
  return [anchor, ...order.slice(0, size)];
}

export const distance = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * .8);
