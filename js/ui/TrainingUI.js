import { assetUrl, byId } from '../core/GameConfig.js';
import { artMultiplier, describeArt, selectForArt } from '../battle/AttackGeometry.js';
import { drawArtImpact, drawArtProjectile, drawArtRange, drawMonsterImpact } from '../battle/AttackVisuals.js';
import { flightTrace } from '../battle/FlightPath.js';
import { defendersInZones, describeMonsterSkill, drawMonsterZones, monsterPose, prepareMonsterSkill } from '../battle/MonsterArts.js';
import { effectAsset, effectTexture, surfaceSize } from '../battle/ArtAssets.js';
import { battleCamera } from '../battle/BattleSpace.js';
import { fighterPose } from '../battle/ActorMotion.js';
import { drawBillboard, drawContactShadow, drawPlatform } from '../battle/SpatialVisuals.js';
import { drawStormSky, drawStormStrike, drawStormWarning } from '../battle/ThunderVisuals.js';
import { center as arenaCenter } from '../battle/FormationManager.js';
import { tribulationBeat, tribulationTier } from '../systems/TribulationRules.js';
import { escape } from './Markup.js';

const groups = {
  swords:'飞剑', artifacts:'法宝', skills:'功法', characters:'弟子绝技', combos:'功法合招', specials:'特殊招式'
};
const enemyGroups = { normal:'小怪', elite:'精英', boss:'首领' };
const origin = { x:.23,y:.64 };
const dummies = [
  [.45,.56],[.48,.65],[.52,.49],[.60,.58],[.68,.46],[.70,.68],[.81,.53],[.31,.76],[.16,.72]
].map(([x,y]) => ({ x,y,hp:1000 }));

function drawTrialPreview(ctx,camera,tier,age,quality,reduced) {
  let start=0,latest=null,warning=null;
  for (let index=1;index<=tier.strikes;index++) {
    const beat=tribulationBeat(tier,index);
    if (age<start+beat.interval) {
      warning=beat;
      break;
    }
    start+=beat.interval;
    latest=beat;
  }
  const glow=warning ? Math.min(1,(age-start)/warning.interval) : 1;
  const lifespan=latest?.final?.90:.64;
  const fading=Math.max(0,1-(age-start)/lifespan);
  drawStormSky(ctx,camera,warning??latest,glow,age,reduced,warning?1:fading);
  drawPlatform(ctx,camera,arenaCenter,.247,true,quality!=='低');
  if (warning) drawStormWarning(ctx,camera,warning,glow);
  if (latest && fading>0) drawStormStrike(ctx,camera,latest,1-fading,quality,reduced);
  return { warning, latest, playing:Boolean(warning||fading>0) };
}

export function openTraining(ui, firstGroup, firstId) {
  const { config } = ui.engine;
  const catalog = config['combat-arts'];
  const roster = [...config.monsters,...config.bosses];
  const foes = Object.fromEntries(roster.map(enemy => [enemy.id,{ ...enemy, phase:1 }]));
  for (const boss of config.bosses) foes[boss.id+'-rage']={ ...boss, phase:3 };
  const rules=config.balance.cultivation;
  const option = (value,label) => '<option value="'+escape(value)+'">'+escape(label)+'</option>';
  const choices = Object.entries(groups).map(([group,title]) => '<optgroup label="' + title + '">' +
    Object.entries(catalog[group]).filter(([,art])=>!art.element).map(([id,art]) => {
      const prefix = group === 'artifacts' ? byId(config.artifacts,id).name + ' · ' :
        group === 'characters' ? byId(config.characters,Number(id)).name + ' · ' : '';
      return option(group+'/'+id,prefix+art.label);
    }).join('') + '</optgroup>').join('') +
    '<optgroup label="五行雷法">'+Object.entries(catalog.skills).filter(([,art])=>art.element).map(([id,art])=>
      option('skills/'+id,art.label)).join('')+'</optgroup>' +
    '<optgroup label="渡劫">'+Object.entries(rules.trialTiers).map(([id,tier])=>
      option('trials/'+id,tier.name)).join('')+'</optgroup>' +
    '<optgroup label="弟子弹道 · 普通飞剑">'+config.characters.map(member =>
      option('trajectories/'+member.id,member.name+' · '+member.aspect+' · '+member.trajectory.label)).join('')+'</optgroup>' +
    Object.entries(enemyGroups).map(([tier,title])=>'<optgroup label="'+title+'">'+Object.entries(foes)
      .filter(([,enemy])=>enemy.drop===tier).map(([key,enemy])=>
        option('monsters/'+key,enemy.name+' · '+enemy.skill+(enemy.phase===3?'（狂暴）':''))).join('')+'</optgroup>').join('');
  ui.open('招式演武',
    '<label class="training-select">招式 <select id="art-catalog">' + choices + '</select></label>' +
    '<canvas class="training-canvas" aria-label="攻击范围及命中目标演示"></canvas>' +
    '<div class="training-details"><p data-art-stats></p><p data-art-effects></p><p data-art-reference hidden></p></div>' +
    '<p class="training-help">点击场内木桩切换目标。演示以 100 攻击力、零防御、无暴击计算。</p>' +
    '<button type="button" class="primary" data-training-replay>再次施展</button>');
  const dialog = ui.dialog;
  const menu = dialog.querySelector('#art-catalog');
  const canvas = dialog.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const stats = dialog.querySelector('[data-art-stats]');
  const effects = dialog.querySelector('[data-art-effects]');
  const reference = dialog.querySelector('[data-art-reference]');
  const help = dialog.querySelector('.training-help');
  const requested = firstGroup + '/' + firstId;
  if (Array.from(menu.options).some(option => option.value === requested)) menu.value = requested;

  let anchor = dummies[0];
  let start;
  let art;
  let sprite;
  let relic;
  let enemy;
  let enemyImage;
  let disciple;
  let discipleImage;
  let effectImage;
  let trajectory;
  let selection;
  let frame;
  let trial;
  let sounded=0;
  const windup=.26;
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)');
  const replay = () => {
    start = performance.now();
    sounded=0;
    if (trial) {
      effects.textContent='劫雷预警与正式渡劫同步 · 镜光护阵 '+trial.shields+' 次';
    } else if (enemy) {
      selection = prepareMonsterSkill({ ...enemy,...origin,attack:100 },anchor,config['monster-arts'][enemy.id]);
      const description = describeMonsterSkill(selection);
      stats.textContent = description.stats;
      effects.textContent = description.effects;
    } else {
      selection = selectForArt(art,origin,anchor,dummies);
      ui.engine.audio.playArt(art);
    }
    const id=trial ? null : effectTexture(enemy ? selection.profile.style : art.style);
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
    trial = group === 'trials' ? tribulationTier(rules,0,{strikes:Number(id)}) : null;
    enemyImage = null;
    const skill = group === 'skills' ? byId(config.skills,id) : null;
    reference.textContent=[enemy?.family,enemy?.reference,skill?.source].filter(Boolean).join(' · ');
    reference.hidden=!reference.textContent;
    help.hidden=Boolean(trial);
    if (trial) {
      replay();
      return;
    }
    if (enemy) {
      enemyImage = new Image();
      enemyImage.src = assetUrl('assets/'+(enemy.drop==='boss'?'bosses/':'monsters/')+enemy.sprite+'.webp');
      replay();
      return;
    }
    art = group === 'trajectories' ? catalog.swords['sword-0'] : catalog[group][id];
    disciple = group === 'trajectories' || group === 'characters' ? byId(config.characters,Number(id)) : config.characters[0];
    trajectory = group === 'trajectories' || group === 'characters' ? disciple.trajectory : undefined;
    if (discipleImage?.dataset.key!==disciple.sprite) {
      discipleImage=new Image();
      discipleImage.dataset.key=disciple.sprite;
      discipleImage.src=assetUrl('assets/characters/'+disciple.sprite+'.webp');
    }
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
    if (trial) return;
    const box = canvas.getBoundingClientRect();
    const { project }=battleCamera(box.width,box.height);
    const x=event.clientX-box.left,y=event.clientY-box.top;
    const distance=point=>{
      const p=project({...point,z:.022});
      return Math.hypot(p.x-x,p.y-y);
    };
    anchor = dummies.reduce((nearest,point)=>distance(point)<distance(nearest)?point:nearest);
    replay();
  });
  const paint = now => {
    if (!dialog.open || !canvas.isConnected) return;
    const w = Math.round(canvas.clientWidth), h = Math.round(canvas.clientHeight);
    const quality=ui.engine.state.settings.quality;
    const surface=surfaceSize(w,h,window.devicePixelRatio || 1,quality);
    if (canvas.width!==surface.width || canvas.height!==surface.height) {
      canvas.width=surface.width;
      canvas.height=surface.height;
    }
    ctx.setTransform(surface.ratio,0,0,surface.ratio,0,0);
    const camera=battleCamera(w,h);
    const { project }=camera;
    const movement=reducedMotion.matches?.34:1;
    const painted=effectImage?.complete && effectImage.naturalWidth ? effectImage : null;
    const age = (now-start)/1000;
    ctx.clearRect(0,0,w,h);
    if (trial) {
      const {warning,latest,playing}=drawTrialPreview(ctx,camera,trial,age,quality,reducedMotion.matches);
      const beat=warning??latest;
      stats.textContent=trial.name+' · '+(warning?'第 '+beat.index+' / '+trial.strikes+' 重 · 基础威力 '+beat.force.toFixed(1):'演示结束');
      if (latest && sounded<latest.index) {
        sounded=latest.index;
        ui.engine.audio.playStorm(latest);
      }
      if (playing) frame=requestAnimationFrame(paint);
      return;
    }
    const monster = enemy ? selection : null;
    const marks = monster ? defendersInZones(dummies,monster.areas) : art.power ? selection.targets : [];
    const stage = { ...selection, art, marks };
    const accent = monster ? monster.profile.accent : art.accent;
    drawPlatform(ctx,camera,{x:.50,y:.60},.35,false,quality!=='低');
    if (monster) drawMonsterZones(ctx,monster,camera,.32+Math.min(1,age/monster.duration)*.45);
    else drawArtRange(ctx,stage,camera,1);
    for (const dummy of dummies) {
      const { x,y,scale }=project(dummy);
      const hit=marks.includes(dummy);
      drawContactShadow(ctx,{x,y},11*scale,0);
      ctx.beginPath();ctx.ellipse(x,y,8*scale,4*scale,0,0,Math.PI*2);ctx.fillStyle=hit?'#e9dcaa':'#788f85';ctx.fill();
      ctx.fillStyle=hit?'#fdefc0':'#899088';ctx.fillRect(x-1.5*scale,y-15*scale,3*scale,15*scale);
      if (dummy===anchor) {
        ctx.beginPath();ctx.arc(x,y-7,10,0,Math.PI*2);ctx.strokeStyle=accent;ctx.stroke();
      }
    }
    if (monster) {
      const after = age-monster.duration;
      const pose = monsterPose({ ...monster, remaining:Math.max(0,-after) },Math.max(0,after)/.37);
      if (enemyImage?.complete && enemyImage.naturalWidth) {
        const foot={x:origin.x+pose.x*movement,y:origin.y+pose.y*movement};
        const point=project({...foot,z:pose.lift*movement});
        const height=(enemy.drop==='boss'?84:67)*point.scale;
        drawContactShadow(ctx,project(foot),height*.42,pose.lift*movement);
        drawBillboard(ctx,enemyImage,point,height*1.18,height,
          {...pose,roll:pose.tilt*movement,yaw:pose.yaw*movement,bend:pose.bend*movement,drag:pose.drag*movement});
      }
      if (after>=0) {
        const period=monster.profile.after?.[1];
        const pulses=monster.profile.after?.[0] ?? 0;
        const tick=period ? Math.min(pulses,Math.floor(after/period)) : 0;
        const fxAge=after-tick*(period ?? 0);
        if (fxAge<.58) drawMonsterImpact(ctx,monster,camera,fxAge/.58,quality,painted);
        ctx.fillStyle=accent;ctx.font='700 13px system-ui';ctx.textAlign='center';
        for (const target of marks) {
          const p=project({...target,z:.104});
          ctx.fillText('−'+Math.round(monster.damage*(tick?monster.profile.after[2]:1)),p.x,p.y);
        }
      }
      if (age < monster.duration+Math.max(.8,(monster.profile.after?.[0] ?? 0)*(monster.profile.after?.[1] ?? 0)+.5)) frame=requestAnimationFrame(paint);
      return;
    }
    const activeAge=age-windup;
    const pose=fighterPose({actor:{...origin,member:disciple},aim:anchor,releaseAge:activeAge<0?Infinity:activeAge,
      anticipation:activeAge<0?Math.min(1,age/windup):0,strong:true,clock:age});
    const foot={x:origin.x+pose.x*movement,y:origin.y+pose.y*movement};
    const point=project({...foot,z:pose.z*movement});
    const height=68*point.scale;
    drawContactShadow(ctx,project(foot),height*.33,pose.z*movement);
    if (discipleImage?.complete) drawBillboard(ctx,discipleImage,point,height,height,
      {...pose,roll:pose.roll*movement,yaw:pose.yaw*movement,bend:pose.bend*movement,drag:pose.drag*movement},pose.face===-1);
    if (relic?.complete && relic.naturalWidth && age<1) ctx.drawImage(relic,point.x-18,point.y-height-15,36,36);
    const launch=fighterPose({actor:{...origin,member:disciple},aim:anchor,releaseAge:0,strong:true});
    for (const [index,target] of marks.entries()) {
      const from=art.geometry==='chain' && index ? {...marks[index-1],z:.035} :
        {x:origin.x+launch.x*movement,y:origin.y+launch.y*movement,z:.085+launch.z*movement};
      const flight = config.balance.battle.swordFlight[art.mode]*(trajectory?.flight ?? 1);
      const delay = art.geometry==='chain' ? index*flight : 0;
      const progress = (activeAge-delay)/flight;
      const {x:tx,y:ty}=project({...target,z:.034});
      if (progress>=0 && progress<1) {
        const path=flightTrace(from,{...target,z:.034},camera,{ mode:art.mode, trajectory, variant:index },progress);
        ctx.strokeStyle=art.color;ctx.lineWidth=2;
        for (const segment of path.segments) {
          ctx.beginPath();ctx.moveTo(segment[0][0],segment[0][1]);
          for (const [px,py] of segment.slice(1)) ctx.lineTo(px,py);
          ctx.stroke();
        }
        drawArtProjectile(ctx,art,path.x,path.y,path.angle,29*path.scale,sprite?.complete && sprite.naturalWidth ? sprite : null);
      }
      if (progress>=1) {
        const elapsed=activeAge-delay-flight;
        if (art.element==='wood' && elapsed<.68) {
          drawArtImpact(ctx,{...stage,origin:from,center:target,marks:[target]},camera,elapsed/.68,quality,painted);
        }
        ctx.font='700 13px system-ui';ctx.textAlign='center';ctx.fillStyle=art.accent;
        ctx.fillText(Math.round(100*artMultiplier(art,index)),tx,ty-18-Math.min(14,elapsed*24));
      }
    }
    const effectAge=activeAge-config.balance.battle.swordFlight[art.mode]*(trajectory?.flight ?? 1);
    if (effectAge>=0 && effectAge<.84 && art.element!=='wood') drawArtImpact(ctx,stage,camera,effectAge/.84,quality,painted);
    const runtime=art.element==='wood' ? Math.max(1.6,marks.length*config.balance.battle.swordFlight[art.mode]+.68) : 1.6;
    if (activeAge < runtime) frame = requestAnimationFrame(paint);
  };
  choose();
}
