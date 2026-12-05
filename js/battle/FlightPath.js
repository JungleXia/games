const pi = Math.PI;

export function flightPoint(from, to, { mode, trajectory, variant = 0 }, progress) {
  const p = Math.min(1,Math.max(0,progress));
  if (p === 1) return { ...to,phase:trajectory?.kind === 'blink' ? 2 : 0 };
  const arc = Math.sin(p*pi);
  const strength = trajectory?.sway ?? 0;
  const rain = mode === '剑雨';
  const sx = rain ? to.x-.23 : from.x;
  const sy = rain ? to.y-.16 : from.y;
  const sz = rain ? .69 : from.z;
  const heading = Math.atan2(to.y-sy,to.x-sx);
  let t = p;
  let lateral = mode === '分裂' ? (variant-1)*.047*arc : 0;
  if (mode === '环绕') lateral += .071*arc;
  let rise = (({ 追踪:.10, 穿透:.015, 环绕:.14, 弹射:.025, 分裂:.083, 爆炸:.15 })[mode] ?? 0)*arc;
  let phase = 0;
  const sway = strength*(mode==='穿透' ? .34 : rain ? .5 : 1);
  switch (trajectory?.kind) {
    case 'direct':
      t = p*(.78+.22*p);
      rise *= .43;
      break;
    case 'orbit':
      t = p*p*(3-2*p);
      lateral += .19*Math.sin(t*pi*2)*arc*sway;
      rise += .095*arc*(1.1+Math.cos(t*pi*2))*sway;
      break;
    case 'plunge':
      t = p**1.65;
      lateral -= .10*arc*sway;
      rise += .32*Math.sin((p**.64)*pi)*sway;
      break;
    case 'arc':
      t = p**1.12;
      lateral += .085*arc*sway;
      rise += .22*arc*sway;
      break;
    case 'weave':
      lateral += .12*Math.sin(p*pi*4)*arc*sway;
      rise += .09*(1+Math.cos(p*pi*4))*arc*sway;
      break;
    case 'blink':
      phase = p < .28 ? 0 : p < .66 ? 1 : 2;
      t = phase === 0 ? p*.68 : phase === 1 ? .43+(p-.28)*.59 : .81+(p-.66)*.19/.34;
      lateral += (phase===1?-.047:.027)*arc*sway;
      rise += (phase===1?.11:.024)*arc*sway;
      break;
  }
  return {
    x:sx+(to.x-sx)*t-Math.sin(heading)*lateral,
    y:sy+(to.y-sy)*t+Math.cos(heading)*lateral,
    z:sz+(to.z-sz)*t+rise,phase
  };
}

export function flightTrace(from,to,camera,style,progress,steps=8) {
  const segments=[];
  let phase=-1;
  let point,head,tail;
  for (let i=steps;i>=0;i--) {
    point=flightPoint(from,to,style,Math.max(0,progress-i*.051));
    head=camera.project(point);
    if (point.phase!==phase) {
      segments.push([]);
      phase=point.phase;
    }
    tail=segments.at(-1).at(-1);
    segments.at(-1).push([head.x,head.y]);
  }
  const start=camera.project(from),end=camera.project(to);
  const angle=tail&&(tail[0]!==head.x||tail[1]!==head.y) ?
    Math.atan2(head.y-tail[1],head.x-tail[0]) : Math.atan2(end.y-start.y,end.x-start.x);
  return { segments,...head,angle,point };
}
