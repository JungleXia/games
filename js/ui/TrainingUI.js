import { assetUrl, byId } from '../core/GameConfig.js';
import { artMultiplier, describeArt, selectForArt } from '../battle/AttackGeometry.js';
import { drawArtImpact, drawArtProjectile, drawArtRange, drawMonsterImpact } from '../battle/AttackVisuals.js';
import { flightTrace } from '../battle/FlightPath.js';
import { defendersInZones, describeMonsterSkill, drawMonsterZones, monsterPose, prepareMonsterSkill } from '../battle/MonsterArts.js';
import { effectAsset, effectTexture, surfaceSize } from '../battle/ArtAssets.js';
import { escape } from './Markup.js';

const groups = {
  swords:'飞剑', artifacts:'法宝', skills:'功法', characters:'弟子绝技', combos:'功法合招', specials:'特殊招式'
};
const origin = { x:.23,y:.64 };
const dummies = [
  [.45,.56],[.48,.65],[.52,.49],[.60,.58],[.68,.46],[.70,.68],[.81,.53],[.31,.76],[.16,.72]
].map(([x,y]) => ({ x,y,hp:1000 }));

export function openTraining(ui, firstGroup, firstId) {
  const { config } = ui.engine;
  const catalog = config['combat-arts'];
  const roster = [...config.monsters,...config.bosses];
  const foes = Object.fromEntries(roster.map(enemy => [enemy.id,{ ...enemy, phase:1 }]));
  for (const boss of config.bosses) foes[boss.id+'-rage']={ ...boss, phase:3 };
  const option = (value,label) => '<option value="'+escape(value)+'">'+escape(label)+'</option>';
  const choices = Object.entries(groups).map(([group,title]) => '<optgroup label="' + title + '">' +
    Object.entries(catalog[group]).map(([id,art]) => {
      const prefix = group === 'artifacts' ? byId(config.artifacts,id).name + ' · ' :
        group === 'characters' ? byId(config.characters,Number(id)).name + ' · ' : '';
      return option(group+'/'+id,prefix+art.label);
    }).join('') + '</optgroup>').join('') +
    '<optgroup label="弟子弹道 · 普通飞剑">'+config.characters.map(member =>
      option('trajectories/'+member.id,member.name+' · '+member.aspect+' · '+member.trajectory.label)).join('')+'</optgroup>' +
    '<optgroup label="妖魔和首领招式">'+Object.entries(foes).map(([key,enemy]) =>
      option('monsters/'+key,enemy.name+' · '+enemy.skill+(enemy.phase===3?'（狂暴）':''))).join('')+'</optgroup>';
  ui.open('招式演武',
    '<label class="training-select">招式 <select id="art-catalog">' + choices + '</select></label>' +
    '<canvas class="training-canvas" aria-label="攻击范围及命中目标演示"></canvas>' +
    '<div class="training-details"><p data-art-stats></p><p data-art-effects></p></div>' +
    '<p class="training-help">点击场内木桩切换目标。演示以 100 攻击力、零防御、无暴击计算。</p>' +
    '<button type="button" class="primary" data-training-replay>再次施展</button>');
  const dialog = ui.dialog;
  const menu = dialog.querySelector('#art-catalog');
  const canvas = dialog.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const stats = dialog.querySelector('[data-art-stats]');
  const effects = dialog.querySelector('[data-art-effects]');
  const requested = firstGroup + '/' + firstId;
  if (Array.from(menu.options).some(option => option.value === requested)) menu.value = requested;

  let anchor = dummies[0];
  let start;
  let art;
  let sprite;
  let relic;
  let enemy;
  let enemyImage;
  let effectImage;
  let trajectory;
  let selection;
  let frame;
  const replay = () => {
    start = performance.now();
    if (enemy) {
      selection = prepareMonsterSkill({ ...enemy,...origin,attack:100 },anchor,config['monster-arts'][enemy.id]);
      const description = describeMonsterSkill(selection);
      stats.textContent = description.stats;
      effects.textContent = description.effects;
    } else {
      selection = selectForArt(art,origin,anchor,dummies);
      ui.engine.audio.playArt(art);
    }
    const id=effectTexture(enemy ? selection.profile.style : art.style);
    if (id && effectImage?.dataset.key !== id) {
      effectImage=new Image();
      effectImage.dataset.key=id;
      effectImage.src=assetUrl(effectAsset(id));
    }
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(paint);
  };
  const choose = () => {
    const [group,id] = menu.value.split('/');
    enemy = group === 'monsters' ? foes[id] : null;
    enemyImage = null;
    if (enemy) {
      enemyImage = new Image();
      enemyImage.src = assetUrl('assets/'+(enemy.drop==='boss'?'bosses/':'monsters/')+enemy.sprite+'.webp');
      replay();
      return;
    }
    art = group === 'trajectories' ? catalog.swords['sword-0'] : catalog[group][id];
    trajectory = group === 'trajectories' || group === 'characters' ? byId(config.characters,Number(id)).trajectory : undefined;
    const description = describeArt(art);
    stats.textContent = description.stats;
    effects.textContent = [trajectory?.label,description.effects].filter(Boolean).join(' · ');
    sprite = group === 'swords' || group === 'trajectories' ? new Image() : null;
    relic = group === 'artifacts' ? new Image() : null;
    if (sprite) sprite.src = assetUrl('assets/swords/'+(group==='trajectories'?'sword-0':id)+'.webp');
    if (relic) relic.src = assetUrl('assets/artifacts/'+id+'.webp');
    replay();
  };
  menu.addEventListener('change',choose);
  dialog.querySelector('[data-training-replay]').addEventListener('click',replay);
  canvas.addEventListener('pointerdown',event => {
    const box = canvas.getBoundingClientRect();
    const x = (event.clientX-box.x)/box.width, y = (event.clientY-box.y)/box.height;
    anchor = dummies.reduce((nearest,point) =>
      Math.hypot(point.x-x,point.y-y) < Math.hypot(nearest.x-x,nearest.y-y) ? point : nearest);
    replay();
  });
  const paint = now => {
    if (!dialog.open || !canvas.isConnected) return;
    const w = Math.round(canvas.clientWidth), h = Math.round(canvas.clientHeight);
    const surface=surfaceSize(w,h,window.devicePixelRatio || 1,ui.engine.state.settings.quality);
    if (canvas.width!==surface.width || canvas.height!==surface.height) {
      canvas.width=surface.width;
      canvas.height=surface.height;
    }
    ctx.setTransform(surface.ratio,0,0,surface.ratio,0,0);
    const painted=effectImage?.complete && effectImage.naturalWidth ? effectImage : null;
    const age = (now-start)/1000;
    const monster = enemy ? selection : null;
    const marks = monster ? defendersInZones(dummies,monster.areas) : art.power ? selection.targets : [];
    const stage = { ...selection, art, marks };
    const accent = monster ? monster.profile.accent : art.accent;
    ctx.clearRect(0,0,w,h);
    for (const ratio of [.36,.65,.92]) {
      ctx.beginPath();
      ctx.ellipse(w*.5,h*.65,w*.47*ratio,h*.37*ratio,0,0,Math.PI*2);
      ctx.strokeStyle='#cbaf7040';
      ctx.stroke();
    }
    if (monster) drawMonsterZones(ctx,monster,w,h,.32+Math.min(1,age/monster.duration)*.45);
    else drawArtRange(ctx,stage,w,h,1);
    for (const dummy of dummies) {
      const x=dummy.x*w, y=dummy.y*h;
      const hit=marks.includes(dummy);
      ctx.beginPath();ctx.ellipse(x,y,8,5,0,0,Math.PI*2);ctx.fillStyle=hit?'#e9dcaa':'#788f85';ctx.fill();
      ctx.fillStyle=hit?'#fdefc0':'#899088';ctx.fillRect(x-1.5,y-15,3,15);
      if (dummy===anchor) {
        ctx.beginPath();ctx.arc(x,y-7,10,0,Math.PI*2);ctx.strokeStyle=accent;ctx.stroke();
      }
    }
    if (monster) {
      const after = age-monster.duration;
      const pose = monsterPose({ ...monster, remaining:Math.max(0,-after) },Math.max(0,after)/.37);
      if (enemyImage?.complete && enemyImage.naturalWidth) {
        const height=66,width=height*enemyImage.naturalWidth/enemyImage.naturalHeight;
        ctx.save();ctx.translate((origin.x+pose.x)*w,(origin.y+pose.y-pose.lift)*h);ctx.rotate(pose.tilt);ctx.scale(pose.wide,pose.tall);
        ctx.drawImage(enemyImage,-width/2,-height,width,height);ctx.restore();
      }
      if (after>=0) {
        const period=monster.profile.after?.[1];
        const pulses=monster.profile.after?.[0] ?? 0;
        const tick=period ? Math.min(pulses,Math.floor(after/period)) : 0;
        const fxAge=after-tick*(period ?? 0);
        if (fxAge<.58) drawMonsterImpact(ctx,monster,w,h,fxAge/.58,'高',painted);
        ctx.fillStyle=accent;ctx.font='700 13px system-ui';ctx.textAlign='center';
        for (const target of marks) ctx.fillText('−'+Math.round(monster.damage*(tick?monster.profile.after[2]:1)),target.x*w,target.y*h-22);
      }
      if (age < monster.duration+Math.max(.8,(monster.profile.after?.[0] ?? 0)*(monster.profile.after?.[1] ?? 0)+.5)) frame=requestAnimationFrame(paint);
      return;
    }
    const x = origin.x*w;
    const y = origin.y*h;
    ctx.fillStyle='#8addc6';ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fill();
    if (relic?.complete && relic.naturalWidth && age < .9) ctx.drawImage(relic,x-20,y-56,40,40);
    for (const [index,target] of marks.entries()) {
      const from = art.geometry==='chain' && index ? marks[index-1] : origin;
      const flight = config.balance.battle.swordFlight[art.mode]*(trajectory?.flight ?? 1);
      const delay = art.geometry==='chain' ? index*flight : 0;
      const progress = (age-delay)/flight;
      const tx=target.x*w, ty=target.y*h-7;
      if (progress>=0 && progress<1) {
        const path=flightTrace([from.x*w,from.y*h-8],[tx,ty],{w,h},{ mode:art.mode, trajectory, variant:index },progress);
        ctx.strokeStyle=art.color;ctx.lineWidth=2;
        for (const segment of path.segments) {
          ctx.beginPath();ctx.moveTo(segment[0][0],segment[0][1]);
          for (const [px,py] of segment.slice(1)) ctx.lineTo(px,py);
          ctx.stroke();
        }
        drawArtProjectile(ctx,art,path.x,path.y,path.angle,28,sprite?.complete && sprite.naturalWidth ? sprite : null);
      }
      if (progress>=1) {
        ctx.font='700 13px system-ui';ctx.textAlign='center';ctx.fillStyle=art.accent;
        ctx.fillText(Math.round(100*artMultiplier(art,index)),tx,ty-18-Math.min(14,(age-delay-flight)*24));
      }
    }
    const effectAge=age-config.balance.battle.swordFlight[art.mode]*(trajectory?.flight ?? 1);
    if (effectAge>=0 && effectAge<.84) drawArtImpact(ctx,stage,w,h,effectAge/.84,'高',painted);
    if (age < 1.6) frame = requestAnimationFrame(paint);
  };
  choose();
}
