import { clamp } from '../core/GameConfig.js';
import { center } from './FormationManager.js';
import { circlePath } from './BattleSpace.js';

const tau = Math.PI * 2;
const stormStyles = {
  jade: { color:'#83dfbf', core:'#e1ffee', cloud:'#184f52', radius:.066, weight:2.4, shape:[[0,0]] },
  tide: { color:'#6fb9ff', core:'#d6f6ff', cloud:'#1a3c64', radius:.09, weight:3.1, shape:[[-.125,-.065],[.125,.045],[0,0]] },
  violet: { color:'#c090ff', core:'#f6e5ff', cloud:'#342052', radius:.115, weight:4, shape:[[0,-.14],[-.137,.066],[.137,.066],[0,0]] },
  eclipse: { color:'#ff906d', core:'#fff0b5', cloud:'#411e34', radius:.14, weight:4.8, shape:[[-.17,0],[0,-.17],[.17,0],[0,.16],[0,0]] }
};

function line(ctx, path, tint, width) {
  ctx.beginPath();
  for (const [i,p] of path.entries()) {
    if (i === 0) ctx.moveTo(p.x,p.y);
    else ctx.lineTo(p.x,p.y);
  }
  ctx.strokeStyle = tint;
  ctx.lineWidth = width;
  ctx.stroke();
}

function zap(ctx, start, end, tint, core, width, seed, branches) {
  const dx = end.x-start.x, dy = end.y-start.y;
  const length = Math.hypot(dx,dy);
  if (length < 1) return;
  const span = Math.min(30,length*.20);
  const path = [start];
  for (let i=1;i<8;i++) {
    const t=i/8;
    const bend=span*Math.sin(i*7.19+seed)*Math.sin(t*Math.PI);
    path.push({x:start.x+dx*t-dy/length*bend,y:start.y+dy*t+dx/length*bend});
  }
  path.push(end);
  line(ctx,path,tint,width*2.1);
  line(ctx,path,core,width*.61);
  if (branches) {
    for (const i of [2,5]) {
      const p=path[i], side=i===2?1:-1;
      const tip={x:p.x+dx*.20+dy/length*span*side*1.5,y:p.y+dy*.20-dx/length*span*side*1.5};
      line(ctx,[p,{x:(tip.x+p.x)*.5+side*span*.21,y:(tip.y+p.y)*.5},tip],tint,width*.72);
    }
  }
}

function ring(ctx, project, center, radius, tint, width, arc) {
  ctx.beginPath();
  circlePath(ctx,project,center.x,center.y,radius,arc);
  ctx.strokeStyle=tint;
  ctx.lineWidth=width;
  ctx.stroke();
}

export function drawElementalThunder(ctx, visual, camera, progress, quality) {
  const { art, origin, center, direction, marks } = visual;
  const { project, w, h } = camera;
  const detail=quality!=='低';
  const r=Math.min(w,h)/360;
  const power=1-progress;
  const bolts=detail ? marks.slice(0,4) : marks.slice(0,2);
  const anchor=project({...center,z:.055});
  ctx.save();
  ctx.lineJoin='round';
  ctx.lineCap='round';
  ctx.globalAlpha=power**1.15;
  if (art.element==='metal') {
    const from=project({...origin,z:.075});
    const end=project({x:origin.x+Math.cos(direction)*art.reach,y:origin.y+Math.sin(direction)*art.reach,z:.075});
    zap(ctx,from,end,art.color,art.accent,4*r,2,detail);
    for (const point of bolts) {
      zap(ctx,project({...point,z:.39}),project({...point,z:.035}),art.color,art.accent,2*r,9+point.x, false);
    }
  } else if (art.element==='wood') {
    zap(ctx,project({...origin,z:.075}),anchor,art.color,art.accent,3.65*r,center.x*13,detail);
    for (const size of [.045,.075]) ring(ctx,project,center,size*(.5+progress),art.color,1.3*r);
  } else if (art.element==='water') {
    for (const size of [.57,.78,1]) {
      const radius=art.radius*size*(.42+.58*progress);
      const arc={start:direction-art.angle,end:direction+art.angle,closed:false};
      ring(ctx,project,origin,radius,art.color,5*r,arc);
      ring(ctx,project,origin,radius,art.accent,1.8*r,{...arc,z:.022*(1-progress)});
    }
    for (const point of bolts) {
      const from=project({x:point.x-.075,y:point.y-.075,z:.13});
      zap(ctx,from,project({...point,z:.041}),art.color,art.accent,2.3*r,7+point.y,false);
    }
  } else {
    const fire=art.element==='fire';
    const locations=fire && bolts.length ? bolts : [center];
    for (const point of locations) {
      const top=project({x:point.x+(fire?-.065:0),y:point.y,z:fire?.63:.42});
      zap(ctx,top,project({...point,z:.035}),art.color,art.accent,(fire?4.2:6)*r,point.y*19,detail);
    }
    ring(ctx,project,center,art.radius*(.40+progress*.62),art.color,3*r);
    ring(ctx,project,center,art.radius*(.28+progress*.56),art.accent,1.6*r);
    if (!fire) groundCracks(ctx,project,center,art.radius,r,art.color,progress,detail?8:4);
  }
  ctx.restore();
}

// Every storm phase uses these points for both its warning marks and its visible strikes.
export function stormPoints(beat) {
  const shape=stormStyles[beat.theme].shape;
  const turn=beat.theme==='tide' ? (beat.index%2)*Math.PI*.42 : (beat.index-1)*.32;
  const c=Math.cos(turn),s=Math.sin(turn);
  const spread=beat.final ? 1.18 : beat.surge ? 1.07 : 1;
  return shape.map(([x,y])=>({ x:center.x+spread*(x*c-y*s),y:center.y+spread*(x*s+y*c) }));
}

export function drawStormSky(ctx, camera, beat, charge, clock, reduced, fade=1) {
  const { w,h } = camera;
  const style=stormStyles[beat.theme];
  const haze=ctx.createLinearGradient(0,0,0,h*.78);
  haze.addColorStop(0,style.cloud);
  haze.addColorStop(.60,reduced?'#101b31a6':'#101b31b5');
  haze.addColorStop(1,'#101b3110');
  ctx.save();
  ctx.globalAlpha=(.72+charge*.21)*fade;
  ctx.fillStyle=haze;
  ctx.fillRect(0,0,w,h);
  ctx.globalAlpha=(.18+charge*.2)*fade;
  const time = reduced ? 0 : clock;
  const layers = beat.theme==='eclipse' ? 4 : beat.theme==='jade' ? 1 : 2;
  for (let i=0;i<layers;i++) {
    const width=w*(.13+i*.10+charge*.04), height=h*(.033+i*.021);
    ctx.beginPath();
    ctx.ellipse(w*.50,h*(.12+i*.032),width,height,-.08*Math.cos(time+i),time*.7+i,time*.7+i+Math.PI*1.65);
    ctx.strokeStyle=i%2?style.core:style.color;
    ctx.lineWidth=i%2?3:2;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawStormWarning(ctx, camera, beat, charge) {
  const style=stormStyles[beat.theme];
  const { project }=camera;
  ctx.save();
  for (const point of stormPoints(beat)) {
    const radius=style.radius*(beat.final?1.16:1);
    ctx.globalAlpha=.15+charge*.46;
    ring(ctx,project,point,radius,style.color,1.5);
    ctx.globalAlpha=.48+charge*.40;
    ring(ctx,project,point,radius*.65,style.core,1.9,{start:-Math.PI/2,end:-Math.PI/2+tau*charge,closed:false});
  }
  if (beat.guarded) {
    ctx.globalAlpha=.78;
    ring(ctx,project,center,.213,'#ffe0a0',2.4);
    ring(ctx,project,center,.191,'#fff3bd',1.3,{z:.045});
  }
  ctx.restore();
}

function groundCracks(ctx,project,origin,radius,scale,color,progress,count) {
  for (let i=0;i<count;i++) {
    const angle=i/count*tau+progress*.28;
    const range=radius*(.66+(i%3)*.16)*(.54+.46*progress);
    const path=[.16,.41,.67,1].map((step,j)=>{
      const turn=angle+(j%2?.20:-.09);
      return project({x:origin.x+Math.cos(turn)*range*step,y:origin.y+Math.sin(turn)*range*step});
    });
    line(ctx,path,color,Math.max(1,1.75*scale));
  }
}

export function drawStormStrike(ctx, camera, beat, progress, quality, reduced) {
  const style=stormStyles[beat.theme];
  const { project,w,h }=camera;
  const points=stormPoints(beat);
  const size=Math.min(w,h)/360;
  const scale=clamp(size,.65,1.9);
  const bright=beat.final?1.35:beat.surge?1.14:1;
  const time=reduced?.22:progress;
  const detailed=quality!=='低'&&!reduced;
  const core=beat.guarded?'#fff4c6':style.core;
  ctx.save();
  ctx.lineCap='round';
  ctx.lineJoin='round';
  for (const [i,point] of points.entries()) {
    const delay=detailed && beat.theme!=='jade' ? (i%3)*.075 : 0;
    if (progress<delay) continue;
    const pulse=(progress-delay)/(1-delay);
    const p=project({...point,z:beat.guarded?.065:.012});
    const from={x:p.x+(w*.08*Math.cos(i*2.6+beat.index)),y:h*(.055+i%2*.065)};
    const tint=beat.theme==='eclipse'&&i%2 ? '#efc67c' : style.color;
    ctx.globalAlpha=(1-pulse)**1.7*(.79+i/points.length*.21);
    zap(ctx,from,p,tint,core,style.weight*scale*bright,beat.index*2.21+i+Math.floor(time*8)*.37,detailed);
    const radius=style.radius*bright;
    ctx.globalAlpha=(1-pulse)*.77;
    ring(ctx,project,point,radius*(.34+time*.91),tint,2.8*scale);
    if (beat.theme!=='jade') ring(ctx,project,point,radius*(.23+time*.52),core,1.6*scale);
  }
  if (beat.theme==='violet'||beat.theme==='eclipse') {
    ctx.globalAlpha=(1-progress)*.73;
    groundCracks(ctx,project,center,style.radius*1.7*bright,scale,style.color,time,
      beat.theme==='eclipse'&&detailed?12:6);
  }
  if (beat.guarded) {
    ctx.globalAlpha=(1-progress)*.85;
    ring(ctx,project,center,.21,'#ffda94',3.2*scale,{z:.077});
  }
  ctx.restore();
}
