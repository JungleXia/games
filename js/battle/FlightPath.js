const pi = Math.PI;

export function flightPoint(from, to, size, { mode, trajectory, variant = 0 }, progress) {
  const p = Math.min(1,Math.max(0,progress));
  const { w, h } = size;
  if (p === 1) return [...to,trajectory?.kind === 'blink' ? 2 : 0];
  const arc = Math.sin(p*pi);
  const strength = trajectory?.sway ?? 0;
  const rain = mode === '剑雨';
  const sx = rain ? to[0]-w*.26 : from[0];
  const sy = rain ? to[1]-h*.66 : from[1];
  let t = p;
  let dx = mode === '分裂' ? (variant-1)*.067*w*arc : 0;
  let dy = ({ 追踪:-.095, 穿透:0, 环绕:-.17, 弹射:.082, 分裂:-.06, 爆炸:-.115 })[mode] ?? 0;
  dy *= h*arc;
  let phase = 0;
  const fixedLine = mode === '穿透';
  const sway = strength*(fixedLine ? .24 : rain ? .5 : 1);
  const screenWing = Math.sign(to[0]-sx) || 1;
  switch (trajectory?.kind) {
    case 'direct':
      t = p*(.78+.22*p);
      dy *= .40;
      break;
    case 'orbit':
      t = p*p*(3-2*p);
      dx += screenWing*w*.16*Math.sin(t*pi*2)*arc*sway;
      dy -= h*.15*arc*sway;
      break;
    case 'plunge':
      t = p**1.3;
      dx -= screenWing*w*.10*arc*sway;
      dy -= h*.30*Math.sin((p**.67)*pi)*sway;
      break;
    case 'arc':
      t = p**1.12;
      dy -= h*.26*arc*sway;
      break;
    case 'weave':
      dx += w*.035*Math.sin(p*pi*4)*arc*sway;
      dy += h*.14*Math.sin(p*pi*4)*arc*sway;
      break;
    case 'blink':
      phase = p < .28 ? 0 : p < .66 ? 1 : 2;
      t = phase === 0 ? p*.68 : phase === 1 ? .43+(p-.28)*.59 : .81+(p-.66)*.19/.34;
      dx += screenWing*w*.014*arc*sway;
      dy += h*(phase===1 ? -.09 : .029)*arc*sway;
      break;
  }
  if (mode === '环绕') dx += w*.055*arc;
  return [sx+(to[0]-sx)*t+dx,sy+(to[1]-sy)*t+dy,phase];
}

export function flightTrace(from,to,size,style,progress) {
  const trace = [];
  for (let step=8;step>=0;step--) trace.push(flightPoint(from,to,size,style,Math.max(0,progress-step*.063)));
  const [x,y,phase] = trace.at(-1);
  const [px,py] = trace.at(-2);
  const segments = trace.reduce((parts,current) => {
    if (!parts.length || parts.at(-1).at(-1)[2] !== current[2]) parts.push([]);
    parts.at(-1).push(current);
    return parts;
  },[]);
  const last = segments.at(-1).length > 1;
  return { segments,x,y,phase,angle:last && (x!==px || y!==py) ? Math.atan2(y-py,x-px) : Math.atan2(to[1]-from[1],to[0]-from[0]) };
}
