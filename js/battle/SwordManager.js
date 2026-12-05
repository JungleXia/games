export function attackTargets(enemies, anchor, mode, count, origin) {
  const available = enemies.filter(enemy => enemy.hp > 0 && enemy !== anchor);
  const size = Math.max(0, count - 1);
  if (!size) return [anchor];
  if (mode === '弹射') {
    const chain = [anchor];
    while (chain.length < count && available.length) {
      const previous = chain.at(-1);
      available.sort((a,b) => distance(a, previous) - distance(b, previous));
      chain.push(available.shift());
    }
    return chain;
  }
  if (mode === '爆炸' || mode === '分裂') {
    const nearby = available.sort((a, b) => distance(a, anchor) - distance(b, anchor));
    return [anchor, ...nearby.filter(unit => mode !== '爆炸' || distance(unit, anchor) < .32).slice(0, size)];
  }
  const order = mode === '穿透' ? piercingTargets(available, origin, anchor) : available;
  return [anchor, ...order.slice(0, size)];
}

function piercingTargets(available, origin, anchor) {
  const x = anchor.x - origin.x;
  const y = anchor.y - origin.y;
  const length = Math.hypot(x,y);
  if (length < .001) return available;
  return available.map(unit => {
    const dx = unit.x - origin.x;
    const dy = unit.y - origin.y;
    return { unit, along: (dx * x + dy * y) / length, across: Math.abs(dx * y - dy * x) / length };
  }).filter(target => target.along > 0 && target.across < .105)
    .sort((a,b) => a.along - b.along).map(target => target.unit);
}

export const distance = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * .8);
