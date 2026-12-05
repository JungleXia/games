import { clamp } from '../core/GameConfig.js';

export const center = { x: .5, y: .705 };

export function formationPosition(index, total, formation, time) {
  if (total === 1) return { x: center.x, y: center.y + .025 };
  const onInner = total <= 8 || index < 7;
  const slots = total <= 8 ? total : onInner ? 7 : total - 7;
  const n = onInner ? index : index - 7;
  const mode = formation.mode;
  const point = n / slots * Math.PI * 2 + Math.PI / 2;
  const rotation = mode === '环绕' || mode === '剑雨' ? time * .16 : Math.sin(time * .6) * .055;
  const radius = onInner ? .066 + Math.min(total, 8) * .004 : .166;
  const r = mode === '穿透' ? radius * (n % 2 ? .8 : 1.1) : radius;
  const x = Math.cos(point + rotation) * r;
  const y = Math.sin(point + rotation) * r * .99;
  return { x: center.x + x, y: center.y + y };
}

export function evade(current, danger, agility = 1) {
  if (!danger) return current;
  const x = current.x - danger.x;
  const y = current.y - danger.y;
  const length = Math.hypot(x, y);
  if (length >= danger.radius || length < .0001) return current;
  const safe = (danger.radius + .022) / length;
  return { x: clamp(danger.x + x * safe * agility, .11, .89), y: clamp(danger.y + y * safe, .41, .91) };
}
