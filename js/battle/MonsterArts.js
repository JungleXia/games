import { clamp } from '../core/GameConfig.js';
import { insideDanger, prepareBossSkill } from './BossManager.js';
import { bandPath, circlePath } from './BattleSpace.js';

const takePoint = unit => ({ x:unit.x, y:unit.y });
const circle = (center,radius) => ({ kind:'circle', ...center, radius });

export function prepareMonsterSkill(enemy, target, profile) {
  const origin = takePoint(enemy);
  const aim = takePoint(target);
  const heading = Math.atan2(aim.y-origin.y,aim.x-origin.x);
  const focus = profile.aim === 'self' ? origin : aim;
  const { shape, length, width } = profile;
  const lane = angle => ({ kind:'band', x:origin.x+Math.cos(angle)*length/2,
    y:origin.y+Math.sin(angle)*length/2, angle, extent:length/2, radius:width });
  let areas;
  switch (shape) {
    case 'fan':
      areas = [{ kind:'fan', ...origin, radius:length, angle:heading, halfAngle:width }];
      break;
    case 'lane':
      areas = [lane(heading)];
      break;
    case 'fork':
      areas = Array.from({ length:profile.arms }, (_,i) => lane(heading+(i-(profile.arms-1)/2)*profile.spread));
      break;
    case 'scatter':
      areas = [circle(aim,width)];
      for (let i=1;i<profile.spots;i++) {
        const a=heading+(i%2 ? -1 : 1)*Math.PI/2.8;
        areas.push(circle({ x:clamp(aim.x+Math.cos(a)*length,.10,.90),
          y:clamp(aim.y+Math.sin(a)*length,.36,.91) },width*.88));
      }
      break;
    case 'annulus':
      areas = [{ kind:'annulus', ...focus, radius:length, inner:width }];
      break;
    default:
      areas = [circle(focus,width)];
  }
  const cast = {
    label:enemy.skill, profile, origin, aim, heading, areas, color:profile.color,
    duration:profile.windup, remaining:profile.windup, damage:enemy.attack*profile.damage
  };
  if (enemy.drop === 'boss' && enemy.phase >= 2) {
    Object.assign(cast,prepareBossSkill(enemy,target),{
      empowered:true, profile:{ ...profile,style:profile.empowered }, chip:.25
    });
  }
  return cast;
}

export function defendersInZones(defenders,areas) {
  return defenders.filter(unit => areas.some(area => insideDanger(unit,area)));
}

export function describeMonsterSkill(cast) {
  const pct = value => Math.round(value*100)+'%';
  const zone = cast.areas[0];
  let span;
  if (zone.kind==='band') span='直线长 '+pct(zone.extent*2)+' · 半宽 '+pct(zone.radius);
  else if (zone.kind==='fan') span='扇形半径 '+pct(zone.radius)+' · 开角 '+Math.round(zone.halfAngle*360/Math.PI)+'°';
  else if (zone.kind==='annulus') span='环形内圈半径 '+pct(zone.inner)+' · 外圈半径 '+pct(zone.radius);
  else span='圆形半径 '+pct(zone.radius);
  if (cast.areas.length>1) span=cast.areas.length+' 处判定区 · '+span;
  const { after,snare,pierce } = cast.profile;
  const effects = [];
  if (after) effects.push('余留 '+after[0]+' 次 · 每次 '+pct(after[2])+' 初段伤害');
  if (snare) effects.push('迟滞 '+pct(1-snare[0])+' · '+snare[1]+' 秒');
  if (pierce) effects.push('忽略 '+pct(pierce)+' 防御');
  if (cast.empowered && cast.profile.leech) effects.push('命中弟子时可吸收伤害治疗自身');
  if (cast.chip) effects.push('避开会降低首领余波伤害');
  return { stats:span+' · 蓄力 '+cast.duration+' 秒 · 基础伤害 '+Math.round(cast.damage),effects:effects.join(' · ') };
}

// Offset is relative to the combat position. Sprite motion shares the fixed, previewed attack zone.
const motions = {
  pounce:    { back:.23, drive:.70, rise:.052, wind:.013, tilt:.31, squash:.20 },
  dive:      { back:.10, drive:.68, rise:.041, wind:.166, tilt:.41, squash:.12 },
  coil:      { back:.02, drive:.29, rise:.028, wind:.018, tilt:.17, squash:.44, sway:.027 },
  tail:      { back:.14, drive:.28, rise:.038, wind:.037, tilt:-.28, squash:.13, sway:.063 },
  hammer:    { back:.10, drive:.11, rise:.010, wind:.062, tilt:.28, squash:.36 },
  weave:     { back:.10, drive:.05, rise:.012, wind:.031, tilt:-.11, squash:.21, sway:.038 },
  ram:       { back:.34, drive:.70, rise:.012, wind:0, tilt:.20, squash:.27 },
  shears:    { back:.17, drive:.37, rise:.042, wind:.030, tilt:.65, squash:.06, sway:.051 },
  leap:      { back:.04, drive:.28, rise:.084, wind:.111, tilt:.21, squash:.27 },
  root:      { back:0, drive:0, rise:0, wind:0, tilt:-.22, squash:.36, sway:.024 },
  roar:      { back:.20, drive:.13, rise:.026, wind:.051, tilt:-.23, squash:.20 },
  rise:      { back:.06, drive:.23, rise:.124, wind:.16, tilt:-.44, squash:.14, sway:.04 },
  rear:      { back:.21, drive:.31, rise:.064, wind:.104, tilt:.53, squash:.19 },
  greatslash:{ back:.28, drive:.37, rise:.038, wind:.032, tilt:.86, squash:.18 },
  roll:      { back:.25, drive:.78, rise:.018, wind:.012, tilt:1.51, squash:.24 },
  'boss-cut':{ back:.17, drive:.22, rise:.036, wind:.054, tilt:.70, squash:.22 },
  'boss-climb':{ back:.04, drive:.14, rise:.16, wind:.11, tilt:-.38, squash:.15, sway:.082 },
  'boss-float':{ back:0, drive:.05, rise:.091, wind:.086, tilt:.11, squash:.11, sway:.043 }
};

export function monsterPose(cast, recovery = 0) {
  const { origin, aim, duration, remaining, profile } = cast;
  const p = clamp(1-remaining/duration,0,1);
  const motion = profile.motion ?? motions[profile.pose];
  const warning = remaining > 0;
  const ease = t => t*t*(3-2*t);
  const lunge = ease(clamp((p-.77)/.23,0,1));
  const draw = warning ? ease(Math.min(1,p/.69))*(1-lunge) : 0;
  const strike = warning ? lunge : 1-ease(clamp(recovery,0,1));
  const slam = profile.pose==='hammer' || profile.pose==='ram' || profile.pose==='dive';
  const crest = motion.rise*(slam ? .28 : .80);
  const lift = draw*motion.wind+strike*crest;
  const reach = strike*motion.drive-draw*motion.back;
  const side = Math.sign(aim.x-origin.x) || 1;
  const sway = (motion.sway ?? 0)*Math.sin(p*Math.PI*1.4+recovery*4)*Math.max(draw,strike);
  const landing = slam ? .30*Math.sin(clamp(recovery*2.2,0,1)*Math.PI) : 0;
  return {
    x:clamp((aim.x-origin.x)*reach,-.25,.25),
    y:clamp((aim.y-origin.y)*reach,-.19,.19)+sway,
    lift, tilt:side*motion.tilt*(strike-draw*.48),
    yaw:side*(strike*.38+draw*.27),
    bend:side*(strike*.18-draw*.31)*Math.min(1,.3+Math.abs(motion.tilt)),
    drag:side*(draw*.06-landing*.40),
    wide:1+motion.squash*draw*.35+strike*.10+landing,
    tall:1-motion.squash*draw+strike*motion.squash*.4-landing*.75
  };
}

export function drawMonsterZones(ctx,cast,camera,amount,burst = false) {
  const color = cast.profile?.color ?? cast.color;
  const accent = cast.profile?.accent ?? cast.color;
  const { project,w,h } = camera;
  ctx.save();
  for (const area of cast.areas) {
    ctx.beginPath();
    const { kind,radius,x,y,angle } = area;
    if (kind === 'circle' || kind === 'annulus') {
      circlePath(ctx,project,x,y,radius);
      if (kind==='annulus') circlePath(ctx,project,x,y,area.inner);
    } else if (kind === 'fan') {
      circlePath(ctx,project,x,y,radius,{start:angle-area.halfAngle,end:angle+area.halfAngle,sector:true});
    } else bandPath(ctx,project,x,y,angle,-area.extent,area.extent,radius);
    ctx.fillStyle=color;
    ctx.globalAlpha=amount*(burst ? .65 : .6);
    ctx.fill('evenodd');
    ctx.globalAlpha=burst ? amount : .84;
    ctx.lineWidth=1.6;
    ctx.strokeStyle=accent;
    if (!burst) ctx.setLineDash([.016*Math.min(w,h),.010*Math.min(w,h)]);
    ctx.stroke();
  }
  ctx.restore();
}
