import { clamp } from '../core/GameConfig.js';
import { center } from './FormationManager.js';

const dodgeDirections = Array.from({ length: 12 }, (_, index) => {
  const angle = index * Math.PI / 6;
  return { x: Math.cos(angle), y: Math.sin(angle) };
});

export function prepareBossSkill(enemy, front) {
  const { pattern, color, windup, width, damage } = enemy.telegraph;
  const enraged = enemy.phase === 3;
  const aim = front ?? center;
  const radius = width * (enraged ? 1.2 : 1);
  const ring = (x,y,r=radius) => ({kind:'circle',x:clamp(x,.10,.90),y:clamp(y,.38,.93),radius:r});
  const band = (x,y,angle,extent,r=radius) => ({kind:'band',x,y,angle,extent,radius:r});
  let areas;
  if (pattern === 'cleave') {
    const angle = Math.atan2(aim.y - enemy.y, aim.x - enemy.x);
    areas = [{ kind: 'band', x: aim.x, y: aim.y, angle, extent: .66, radius }];
  } else if (pattern === 'tide') {
    const tide = y => ({ kind: 'band', x: .5, y, angle: 0, extent: .53, radius });
    areas = [tide(aim.y)];
    if (enraged) areas.push(tide(aim.y - .17));
  } else if (pattern==='swarm') {
    areas=[ring(aim.x,aim.y),ring(aim.x-.14,aim.y+.078,radius*.83),ring(aim.x+.14,aim.y-.075,radius*.83)];
    if (enraged) areas.push(ring(aim.x-.16,aim.y-.089,radius*.77),ring(aim.x+.16,aim.y+.085,radius*.77));
  } else if (pattern==='venom') {
    const halo={kind:'annulus',x:aim.x,y:aim.y,radius,inner:radius*.50};
    areas=[halo];
    if (enraged) areas.push(band(aim.x,aim.y,Math.PI/2,.25,.021));
  } else if (pattern==='banners') {
    const widths=enraged ? [-.19,0,.19] : [-.095,.095];
    areas=widths.map(offset=>band(clamp(aim.x+offset,.12,.88),.68,Math.PI/2,.27));
  } else if (pattern==='pentacle') {
    const spacing=enraged ? .133 : .159;
    areas=Array.from({length:5},(_,i)=>{
      const angle=i*Math.PI*2/5-Math.PI/2;
      return ring(aim.x+Math.cos(angle)*spacing,aim.y+Math.sin(angle)*spacing*.76,radius*.75);
    });
  } else if (pattern==='reflections') {
    const mirror=Math.abs(1-aim.x*2)<.13 ? aim.x-.19 : 1-aim.x;
    areas=[ring(aim.x,aim.y),ring(mirror,aim.y-.05,radius*.89)];
    if (enraged) areas.push(ring(aim.x+.17,aim.y+.09,radius*.74),ring(mirror-.11,aim.y+.11,radius*.74));
  } else if (pattern==='blood-cross') {
    const angle=Math.atan2(aim.y-enemy.y,aim.x-enemy.x);
    areas=[band(aim.x,aim.y,angle,.67)];
    if (enraged) areas.push(band(aim.x,aim.y,angle+Math.PI*.52,.52,radius*.88));
  } else {
    areas = [{ kind: 'circle', x: aim.x, y: aim.y, radius }];
    if (enraged) {
      areas.push({ kind: 'circle', x: clamp(aim.x - .16, .15, .85), y: aim.y + .04, radius: radius * .8 });
      areas.push({ kind: 'circle', x: clamp(aim.x + .16, .15, .85), y: aim.y - .05, radius: radius * .8 });
    }
  }
  return { label: enemy.skill, color, areas, duration: windup, remaining: windup, damage: enemy.attack * damage[enraged ? 1 : 0] };
}

export function insideDanger(point, area, padding = 0) {
  const x = point.x - area.x;
  const y = point.y - area.y;
  const distance = Math.hypot(x,y);
  if (area.kind === 'circle') return distance <= area.radius + padding;
  if (area.kind === 'annulus') return distance <= area.radius+padding && distance >= area.inner-padding;
  if (area.kind === 'fan') {
    if (distance > area.radius+padding) return false;
    if (distance <= padding || distance < .001) return true;
    const difference = Math.atan2(y,x)-area.angle;
    return Math.abs(Math.atan2(Math.sin(difference),Math.cos(difference))) <= area.halfAngle + Math.atan2(padding,distance);
  }
  const along = x * Math.cos(area.angle) + y * Math.sin(area.angle);
  const across = -x * Math.sin(area.angle) + y * Math.cos(area.angle);
  return Math.abs(along) <= area.extent + padding && Math.abs(across) <= area.radius + padding;
}

export function dodgePosition(point, areas) {
  if (!areas.some(area => insideDanger(point, area))) return point;
  let nearest = point;
  let best = Infinity;
  for (const length of [.055, .105, .16, .22]) {
    if (best <= length ** 2) break;
    for (const direction of dodgeDirections) {
      const x = clamp(point.x + direction.x * length, .11, .89);
      const y = clamp(point.y + direction.y * length, .41, .91);
      const distance = (point.x - x) ** 2 + (point.y - y) ** 2;
      const candidate = { x, y };
      if (distance < best && !areas.some(area => insideDanger(candidate, area, .015))) {
        nearest = candidate;
        best = distance;
      }
    }
  }
  return nearest;
}
