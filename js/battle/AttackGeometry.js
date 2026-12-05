const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
const point = entity => ({ x:entity.x, y:entity.y });

export function selectForArt(art, from, anchor, enemies) {
  const origin = point(from);
  const aim = point(anchor);
  const center = art.areaAt === 'self' ? origin : aim;
  const direction = Math.atan2(aim.y-origin.y,aim.x-origin.x);
  const alive = enemies.filter(enemy => enemy.hp > 0);
  let targets;
  switch (art.geometry) {
    case 'single':
      targets = anchor.hp > 0 ? [anchor] : [];
      break;
    case 'radius':
      targets = alive.filter(enemy => distance(enemy,center) <= art.radius)
        .sort((a,b) => distance(a,center)-distance(b,center)).slice(0,art.targets);
      break;
    case 'line': {
      const x = Math.cos(direction), y = Math.sin(direction);
      targets = alive.map(enemy => {
        const dx=enemy.x-origin.x, dy=enemy.y-origin.y;
        return { enemy, along:dx*x+dy*y, across:Math.abs(dx*y-dy*x) };
      }).filter(hit => hit.along >= 0 && hit.along <= art.reach && hit.across <= art.radius)
        .sort((a,b) => a.along-b.along).slice(0,art.targets).map(hit => hit.enemy);
      break;
    }
    case 'fan':
      targets = alive.filter(enemy => {
        const angle = Math.atan2(enemy.y-origin.y,enemy.x-origin.x)-direction;
        return distance(enemy,origin) <= art.radius && Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle))) <= art.angle;
      }).sort((a,b) => distance(a,origin)-distance(b,origin)).slice(0,art.targets);
      break;
    case 'chain': {
      targets = anchor.hp > 0 ? [anchor] : [];
      const pool = alive.filter(enemy => enemy !== anchor);
      while (targets.length && targets.length < art.targets && pool.length) {
        const previous = targets.at(-1);
        pool.sort((a,b) => distance(a,previous)-distance(b,previous));
        if (distance(pool[0],previous)>art.radius) break;
        targets.push(pool.shift());
      }
      break;
    }
    case 'field':
      targets = alive.slice(0,art.targets);
      break;
  }
  const primary = targets.indexOf(anchor);
  if (primary > 0) targets.unshift(targets.splice(primary,1)[0]);
  return { origin, aim, center, direction, targets };
}

export function artMultiplier(art, index) {
  return art.power * (index === 0 ? 1 : art.falloff ?? .63);
}

export function describeArt(art) {
  const pct = value => Math.round(value*100) + '%';
  const reach = {
    single: '单体追踪',
    radius: (art.areaAt === 'self' ? '以施术者为中心' : '以目标为中心') + ' · 半径 ' + pct(art.radius),
    line: '直线长 ' + pct(art.reach) + ' · 半宽 ' + pct(art.radius),
    fan: '扇形半径 ' + pct(art.radius) + ' · 开角 ' + Math.round(art.angle*360/Math.PI) + '°',
    chain: '弹射 · 每跳最远 ' + pct(art.radius),
    field: '全场'
  }[art.geometry];
  const stats = art.power
    ? reach + ' · 至多 ' + art.targets + ' 个目标 · 主目标 ' + pct(art.power) + ' 攻击力' +
      (art.targets > 1 ? ' · 其余 ' + pct(artMultiplier(art,1)) : '')
    : '劫雷按渡劫护阵独立结算，镜光可抵挡下一击';
  const effects = [];
  if (art.cooldown) effects.push('间隔 ' + art.cooldown + ' 秒');
  if (art.pierce) effects.push('忽略 ' + pct(art.pierce) + ' 防御');
  if (art.slow) effects.push('减速 ' + pct(1-art.slow[0]) + ' · ' + art.slow[1] + ' 秒');
  if (art.expose) effects.push('破防 ' + pct(art.expose[0]) + ' · ' + art.expose[1] + ' 秒');
  if (art.burn) effects.push('灼伤 ' + art.burn[1] + ' 次 · 每次 ' + pct(art.burn[0]) + ' 命中伤害');
  if (art.drain) effects.push('命中伤害的 ' + pct(art.drain) + ' 补充护盾');
  if (art.heal) effects.push('回复 ' + pct(art.heal) + ' 最大护盾');
  if (art.guard) effects.push('减伤 ' + pct(art.guard[0]) + ' · ' + art.guard[1] + ' 秒');
  if (art.boost) effects.push('全队增伤 ' + pct(art.boost[0]) + ' · ' + art.boost[1] + ' 秒');
  if (art.crit) effects.push('暴击率 +' + pct(art.crit));
  return { stats, effects:effects.join(' · ') };
}
