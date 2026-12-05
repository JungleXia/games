import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { test } from 'node:test';
import { configFiles } from '../js/core/GameConfig.js';
import { GameEngine } from '../js/core/GameEngine.js';
import { newGame } from '../js/core/GameState.js';
import { validateAndMigrate } from '../js/database/DataMigration.js';
import { dodgePosition, insideDanger, prepareBossSkill } from '../js/battle/BossManager.js';
import { artMultiplier, selectForArt } from '../js/battle/AttackGeometry.js';
import { artRecipes } from '../js/battle/AttackVisuals.js';
import { flightPoint, flightTrace } from '../js/battle/FlightPath.js';
import { battleCamera, bandPath, travelPoint } from '../js/battle/BattleSpace.js';
import { fighterPose, walkPose } from '../js/battle/ActorMotion.js';
import { effectAsset, effectKeys, effectTexture, surfaceSize } from '../js/battle/ArtAssets.js';
import { defendersInZones, monsterPose, prepareMonsterSkill } from '../js/battle/MonsterArts.js';
import { bossForStage, waveRoster } from '../js/battle/Encounter.js';
import { stormPoints } from '../js/battle/ThunderVisuals.js';
import { tribulationBeat, tribulationDamage, tribulationTier } from '../js/systems/TribulationRules.js';

const config = Object.fromEntries(await Promise.all(configFiles.map(async name => {
  const contents = await readFile(new URL('../data/' + name + '.json', import.meta.url),'utf8');
  return [name, JSON.parse(contents)];
})));

globalThis.document = { hidden: false };

async function start(state = newGame(config)) {
  const engine = new GameEngine(config);
  engine.saves.load = async () => state;
  await engine.initialize();
  return engine;
}

test('快速清场后只等待换波时长，下一波自动生成并能受击', async () => {
  const engine=await start();
  const { battle }=engine;
  const step=battle.balance.step;
  battle.update(step);
  assert.equal(battle.enemies.length,3);
  for (const enemy of battle.enemies) battle.hit(enemy,enemy.hp,'你');
  battle.update(step);
  assert.equal(battle.enemies.length,0);
  const rest=Math.round(battle.balance.waveDelay/step);
  for (let i=1;i<rest;i++) battle.update(step);
  assert.equal(battle.stages.wave,1);
  battle.update(step);
  assert.equal(battle.stages.wave,2);
  assert.equal(battle.enemies.length,4);
  assert.equal(battle.hit(battle.enemies[0],1,'你'),1);
});

test('恢复已清场的存档会结算并进入下一关，渡劫后新关恢复出怪', async () => {
  const saved=newGame(config);
  Object.assign(saved.stages,{current:3,cleared:2,wave:1,bossDown:true,defeated:[0,1,2,3,4]});
  saved.player.minor=3;
  const engine=await start(validateAndMigrate(saved,config));
  const { battle,tribulation }=engine;
  const step=battle.balance.step;
  engine.state.player.qi=engine.progression.qiCap;
  engine.progression.addItem(tribulation.pill);
  battle.update(step);
  assert.equal(battle.enemies.length,0);
  battle.update(step);
  assert.equal(battle.stages.current,4);
  assert.equal(battle.blocked,true);
  assert.equal(tribulation.ready,true);
  assert.equal(engine.state.sect.metrics.bosses,0);
  tribulation.start();
  const trial=tribulation.player.trial;
  for (let i=0;i<trial.strikes;i++) {
    if (i%3===1) tribulation.shield();
    tribulation.update(trial.timer);
  }
  assert.equal(battle.blocked,false);
  battle.update(step);
  assert.equal(battle.stages.wave,1);
  assert.ok(battle.enemies.length>0);
});

test('三、六、九、十二重劫各有不同节奏、预警落点和伤害，镜光仅抵挡一击', async () => {
  const rules=config.balance.cultivation;
  const tiers=[0,2,4,6].map(realm=>tribulationTier(rules,realm));
  assert.deepEqual(tiers.map(tier=>tier.strikes),[3,6,9,12]);
  assert.deepEqual(tiers.map(tier=>tier.shields),[1,2,3,5]);
  assert.deepEqual(tiers.map(tier=>stormPoints(tribulationBeat(tier,1)).length),[1,3,4,5]);
  let previous=0;
  for (const tier of tiers) {
    const beats=Array.from({length:tier.strikes},(_,i)=>tribulationBeat(tier,i+1));
    assert.ok(new Set(beats.map(beat=>beat.interval)).size>1);
    assert.ok(beats.at(-1).force>beats.at(-2).force);
    const total=beats.reduce((sum,beat)=>sum+tribulationDamage(rules,beat,{realm:0,disciples:1,array:0,mirror:0}),0);
    assert.ok(total>previous);
    previous=total;
  }
  const engine=await start();
  const { player }=engine.state;
  const { tribulation }=engine;
  Object.assign(engine.state.stages,{current:4,cleared:3});
  Object.assign(player,{minor:3,qi:engine.progression.qiCap});
  engine.progression.addItem(tribulation.pill);
  tribulation.start();
  const raw=tribulation.nextBeat.damage;
  tribulation.shield();
  tribulation.shield();
  assert.ok(tribulation.nextBeat.damage<raw);
  assert.equal(player.trial.uses,1);
  const events=[];
  engine.events.on('lightning',beat=>events.push(beat));
  while (player.trial) tribulation.update(player.trial.timer);
  assert.deepEqual(events.map(beat=>beat.guarded),[true,false,false]);
  assert.equal(player.realm,1);
});

test('旧版中途存档继续剩余的九重劫，保留次数、护阵和已经布下的镜光', async () => {
  const state=newGame(config);
  state.settings.autoTrial=false;
  Object.assign(state.stages,{current:4,cleared:3});
  Object.assign(state.player,{minor:3,trial:{hits:7,uses:2,integrity:52,timer:.45,shield:true}});
  state.inventory.items['pill-1']=1;
  const migrated=validateAndMigrate(state,config);
  assert.deepEqual(migrated.player.trial,{...state.player.trial,strikes:9,legacy:true});
  const engine=await start(migrated);
  const beats=[];
  engine.events.on('lightning',beat=>beats.push(beat));
  while (engine.state.player.trial) engine.tribulation.update(engine.state.player.trial.timer);
  assert.deepEqual(beats.map(beat=>[beat.index,beat.guarded]),[[8,true],[9,false]]);
  assert.ok(beats.every(beat=>beat.interval===1.05));
  assert.equal(engine.state.player.realm,1);
  assert.equal(engine.progression.count('pill-1'),0);
});

test('自动渡劫设置可随存档保留，暂停或关闭自动时不会发起渡劫', async () => {
  const state=newGame(config);
  delete state.settings.autoTrial;
  assert.equal(validateAndMigrate(state,config).settings.autoTrial,true);
  Object.assign(state.settings,{auto:false,autoTrial:false,speed:3});
  Object.assign(state.stages,{current:4,cleared:3});
  state.player.minor=3;
  const engine=await start(validateAndMigrate(state,config));
  engine.state.player.qi=engine.progression.qiCap;
  engine.progression.addItem(engine.tribulation.pill);
  engine.advance(.1);
  assert.equal(engine.state.player.trial,null);
  engine.command('pause');
  engine.command('autoTrial');
  engine.advance(.1);
  assert.equal(engine.state.player.trial,null);
  engine.command('pause');
  engine.advance(.1);
  const trial=engine.state.player.trial;
  assert.equal(trial.strikes,3);
  assert.ok(Math.abs(trial.timer-(engine.tribulation.tier.timing[0]-.1))<1e-8);
  assert.equal(engine.state.player.trialAttempts,1);
  assert.equal(engine.state.settings.auto,false);
});

test('十二重劫会自动用镜光抵挡重雷和末雷，并在成功后恢复出怪', async () => {
  const state=newGame(config);
  Object.assign(state.stages,{current:22,cleared:21});
  Object.assign(state.player,{realm:6,minor:3});
  state.settings.auto=false;
  const disciple=state.characters[0];
  state.characters=Array.from({length:12},(_,index)=>({...disciple,id:index+1}));
  state.inventory.items[disciple.sword]=state.characters.length;
  const engine=await start(validateAndMigrate(state,config));
  engine.state.player.qi=engine.progression.qiCap;
  engine.progression.addItem(engine.tribulation.pill);
  const beats=[];
  engine.events.on('lightning',beat=>beats.push(beat));
  engine.advance(.05);
  assert.equal(engine.state.player.trial.uses,0);
  for (let i=0;i<400 && engine.state.player.trial;i++) engine.advance(.05);
  assert.equal(beats.length,12);
  assert.deepEqual(beats.filter(beat=>beat.guarded).map(beat=>beat.index),[6,9,10,11,12]);
  assert.equal(engine.state.player.realm,7);
  assert.equal(engine.progression.count('pill-4'),0);
  engine.advance(.05);
  assert.ok(engine.battle.enemies.length>0);
});

test('飞剑抵达后才结算伤害，重复目标只发放一次击杀奖励', async () => {
  const engine = await start();
  const battle = engine.battle;
  battle.openWave();
  const [target] = battle.enemies;
  const before = engine.state.player.stones;
  const flight = config.balance.battle.swordFlight['追踪'];
  const strike = { target, mode:'追踪', owner:'你', damage:target.hp };
  battle.launch(strike);
  battle.launch(strike);
  battle.updateProjectiles(flight / 2);
  assert.equal(target.hp,target.maxHp);
  assert.equal(engine.state.player.stones,before);
  battle.updateProjectiles(flight / 2);
  assert.equal(target.hp,0);
  assert.equal(engine.state.sect.metrics.kills,1);
  assert.equal(engine.state.player.stones,before + config.drops.normal.stones);
  assert.equal(battle.projectiles.length,0);
});

test('三位首领的狂暴预警使用不同范围，剑修能离开判定区域', () => {
  const aim = { x:.5, y:.70 };
  const skills = config.bosses.slice(0,3).map(boss => prepareBossSkill({ ...boss, phase:3, x:.69, y:.61 },aim));
  assert.deepEqual(skills.map(skill => skill.areas.map(area => area.kind)),[
    ['band'],['band','band'],['circle','circle','circle']
  ]);
  for (const skill of skills) {
    assert.ok(skill.areas.some(area => insideDanger(aim,area)));
    const safe = dodgePosition(aim,skill.areas);
    assert.ok(!skill.areas.some(area => insideDanger(safe,area)));
  }
});

test('首领关清场后结算最后一击，结算结果可在刷新后读取', async () => {
  const state = newGame(config);
  Object.assign(state.stages,{ current:3, cleared:2 });
  const engine = await start(state);
  const battle = engine.battle;
  battle.openWave();
  const boss = battle.boss;
  boss.age = config.balance.battle.bossWard;
  battle.hit(boss,boss.hp,'云间客');
  assert.equal(state.sect.mvp.length,0);
  for (const target of battle.enemies) battle.hit(target,target.hp,'鹤归山');
  engine.rewards.clear();
  const restored = validateAndMigrate(state,config);
  assert.equal(restored.sect.mvpStage,3);
  assert.equal(restored.sect.mvp.find(row => row.name === '鹤归山').kills,4);
  assert.deepEqual(restored.sect.ranks,{});
  assert.ok(restored.artifacts.mirror);
});

test('旧存档可继续游玩，手动礼物冷却保留且自动礼物独立计时', async () => {
  const old = newGame(config);
  delete old.sect.giftCooldowns;
  delete old.sect.mvpStage;
  const engine = await start(validateAndMigrate(old,config));
  engine.gifts.send('stones');
  const saved = validateAndMigrate(engine.state,config);
  const restarted = await start(saved);
  assert.ok(restarted.gifts.remaining('stones') > 0);
  assert.throws(() => restarted.gifts.send('stones'),/冷却/);
  assert.equal(restarted.gifts.remaining('stones',true),0);
  restarted.gifts.send('stones','云间客');
  assert.ok(restarted.gifts.remaining('stones',true) > 0);
  saved.sect.giftCooldowns.stones = Date.now() - 1000;
  assert.equal(restarted.gifts.remaining('stones'),0);
});

test('全部招式均有独立视觉组合与命中参数', () => {
  const catalog = config['combat-arts'];
  assert.deepEqual(Object.values(catalog).map(group => Object.keys(group).length),[8,5,23,6,6,2]);
  const attacks = Object.values(catalog).flatMap(Object.values);
  const recipes = attacks.map(art => {
    assert.ok(config.balance.battle.swordFlight[art.mode],art.label);
    assert.ok(artRecipes[art.style]?.length,art.label);
    return artRecipes[art.style].join('+');
  });
  assert.equal(new Set(recipes).size,attacks.length);
  assert.equal(new Set(attacks.map(art => [art.geometry,art.areaAt,art.radius,art.power,art.targets].join('|'))).size,attacks.length);
});

test('五行雷法可以学习并装备，按各自范围和效果结算', async () => {
  const engine=await start();
  engine.state.player.stones=20000;
  engine.state.inventory.items.page=10;
  const catalog=config['combat-arts'].skills;
  const from={x:.2,y:.6};
  const positions=[[.5,.6],[.5,.7],[.7,.6],[.28,.63],[.86,.81]];
  const outcomes={};
  const signatures=new Set();
  for (const skill of config.skills.filter(skill=>skill.flow==='雷法')) {
    engine.progression.skillAction(skill.id);
    engine.equip(1,'skill',skill.id);
    assert.equal(engine.state.characters[0].skill,skill.id);
    const targets=positions.map(([x,y])=>({x,y,hp:1000,maxHp:1000,drop:'normal',defense:140}));
    const art=catalog[skill.id];
    const { targets:chosen }=selectForArt(art,from,targets[0],targets);
    signatures.add(chosen.map(target=>targets.indexOf(target)).sort().join(','));
    assert.ok(engine.battle.arts.cast(art,{from,anchor:targets[0],enemies:targets,base:100,owner:'你',visible:false}));
    engine.battle.updateProjectiles(3);
    outcomes[art.element]=targets;
  }
  assert.equal(signatures.size,5);
  assert.ok(outcomes.metal[0].expose);
  assert.ok(engine.battle.arts.slow(outcomes.wood[2])<1);
  assert.equal(engine.battle.arts.slow(outcomes.water[0]),.48);
  assert.equal(outcomes.fire[0].burning.ticks,3);
  assert.equal(outcomes.earth[0].hp,1000);
  assert.ok(outcomes.earth[3].hp<1000);
  assert.equal(engine.battle.arts.buff('guard'),.25);
});

test('同一批目标按剑气长度、范围和弹射距离分别判定', () => {
  const swords = config['combat-arts'].swords;
  const from = { x:.2,y:.6 };
  const anchor = { x:.5,y:.6,hp:1000 };
  const close = { x:.5,y:.68,hp:1000 };
  const outer = { x:.62,y:.6,hp:1000 };
  const far = { x:.95,y:.63,hp:1000 };
  const enemies = [anchor,close,outer,far];
  const hits = id => selectForArt(swords[id],from,anchor,enemies).targets;
  assert.deepEqual(hits('sword-1'),[anchor,close]);
  assert.deepEqual(hits('sword-2'),[anchor,close,outer]);
  assert.deepEqual(hits('sword-3'),[anchor,close,outer]);
  assert.deepEqual(hits('sword-4'),[anchor,outer]);
  assert.ok(artMultiplier(swords['sword-4'],1) < artMultiplier(swords['sword-4'],0));
});

test('灼伤、减速、护盾与伤害数字来自真实战斗结算', async () => {
  const engine = await start();
  const { battle } = engine;
  const catalog = config['combat-arts'];
  const target = { hp:1000, maxHp:1000, x:.49, y:.62, drop:'normal', defense:0 };
  const from = { x:.24,y:.62 };
  const details = { from, anchor:target, enemies:[target], base:100, owner:'你', visible:false };
  battle.arts.cast(catalog.swords['sword-2'],details);
  battle.updateProjectiles(1);
  assert.equal(target.hp,896);
  assert.equal(target.burning.ticks,3);
  battle.time=target.burning.next;
  battle.arts.updateEnemy(target);
  assert.ok(Math.abs(target.hp-(896-104*.16))<1e-7);
  battle.arts.cast(catalog.swords['sword-1'],details);
  battle.updateProjectiles(1);
  assert.equal(battle.arts.slow(target),.55);
  engine.state.player.hp=500;
  battle.arts.cast(catalog.artifacts.mirror,details);
  assert.equal(battle.arts.buff('guard'),.25);
  assert.equal(engine.state.player.hp,535);
});

test('装备的飞剑、法宝、功法和弟子绝技都在正式战斗中触发', async () => {
  const state = newGame(config);
  const unit = state.characters[0];
  state.inventory.items['sword-1']=1;
  unit.sword='sword-1';
  state.artifacts.mirror={level:1,refine:0};
  unit.artifact='mirror';
  unit.skill='skill-0';
  state.skills.levels['skill-0']=1;
  state.skills.levels['skill-1']=1;
  const engine = await start(state);
  const moves = new Set();
  const expected = ['寒冰剑','镜光护阵','飞剑术','青云一剑','飞剑分裂'];
  engine.events.on('sword', shot => { if (shot.art) moves.add(shot.art.label); });
  engine.events.on('artCast', shot => moves.add(shot.art.label));
  // Some moves wait for a target within reach after their opening cooldown.
  for (let step=0;step<1200 && !expected.every(label => moves.has(label));step++) engine.advance(.1);
  for (const label of expected) assert.ok(moves.has(label),label);
});

test('六名弟子装备同一飞剑时飞行路线不同，最终均抵达命中点', () => {
  const from={x:.15,y:.72,z:.06}, to={x:.62,y:.51,z:.09}, camera=battleCamera(700,370);
  const paths=config.characters.map(({trajectory}) => {
    const style={ mode:'追踪',trajectory };
    const { phase:opening,...start }=flightPoint(from,to,style,0);
    const { phase:ending,...end }=flightPoint(from,to,style,1);
    assert.deepEqual(start,from);
    assert.deepEqual(end,to);
    assert.equal(opening,0);
    assert.equal(ending,trajectory.kind==='blink'?2:0);
    return [.22,.38,.67,.82].map(p=>Object.values(flightPoint(from,to,style,p)).join(':')).join('|');
  });
  assert.equal(new Set(paths).size,6);
  assert.ok(flightTrace(from,to,camera,{mode:'追踪',trajectory:config.characters[5].trajectory},.8).segments.length>1);
});

test('透视中前后排、腾空与地面预警使用同一世界坐标', () => {
  for (const [w,h] of [[360,320],[960,480]]) {
    const {project}=battleCamera(w,h,{panX:2,panY:3,zoom:1.02});
    const far=project({x:.65,y:.44});
    const near=project({x:.65,y:.82});
    const air=project({x:.65,y:.82,z:.12});
    assert.ok(near.y>far.y && near.scale>far.scale && near.x>far.x);
    assert.ok(air.y<near.y && air.scale>near.scale);
    const corners=[];
    const add=(x,y)=>corners.push({x,y});
    bandPath({moveTo:add,lineTo:add,closePath(){}},project,.5,.65,0,-.2,.2,.08);
    const boundary=project({x:.7,y:.57});
    assert.ok(Math.abs(corners[1].x-boundary.x)<1e-6 && Math.abs(corners[1].y-boundary.y)<1e-6);
    assert.deepEqual(travelPoint({x:.75,y:.75,prevX:.25,prevY:.25},.5),{x:.5,y:.5});
  }
});

test('弟子的蓄力、出剑和闪避有高度变化，怪物的预警衔接命中帧', () => {
  const actor={x:.4,y:.73,member:config.characters[2]};
  const aim={x:.64,y:.68};
  const wind=fighterPose({actor,aim,anticipation:.65});
  const slash=fighterPose({actor,aim,releaseAge:0});
  const rest=fighterPose({actor,aim,releaseAge:2});
  const dodge=fighterPose({actor:{...actor,after:.25,dodgeAngle:Math.PI},aim});
  assert.ok(wind.x<0 && slash.x>0 && slash.z>wind.z && rest.z===0 && dodge.z>0);
  assert.ok(Number.isFinite(walkPose({hover:true,step:.10},1,false).z));
  for (const foe of [...config.bosses,...config.monsters]) {
    const cast=prepareMonsterSkill({...foe,x:.35,y:.58,phase:3,attack:100},aim,config['monster-arts'][foe.id]);
    const before=monsterPose({...cast,remaining:cast.duration*.0001});
    const impact=monsterPose({...cast,remaining:0});
    assert.ok(Math.abs(before.x-impact.x)<.0001 && Math.abs(before.lift-impact.lift)<.0001,foe.id);
  }
});

test('三十九种敌人的招式具有独立动作、特效与判定组合', () => {
  const roster=[...config.monsters,...config.bosses];
  const catalog=config['monster-arts'];
  const profiles=roster.map(enemy=>catalog[enemy.id]);
  const target={ x:.56,y:.67 };
  assert.equal(Object.keys(catalog).length,39);
  assert.equal(new Set(profiles.map(art=>art.pose)).size,39);
  assert.equal(new Set(profiles.map(art=>artRecipes[art.style].join('+'))).size,39);
  assert.equal(new Set(profiles.map(art=>[art.shape,art.length,art.width,art.damage].join(':'))).size,39);
  const moves=roster.map(enemy=>prepareMonsterSkill({ ...enemy,x:.36,y:.62,attack:100,phase:1 },target,catalog[enemy.id]));
  const traces=moves.map(move=>JSON.stringify(monsterPose({ ...move,remaining:move.duration*.47 })));
  assert.equal(new Set(traces).size,39);
  for(const enemy of config.bosses) {
    const cast=prepareMonsterSkill({ ...enemy,x:.36,y:.62,attack:100,phase:3 },target,catalog[enemy.id]);
    assert.equal(cast.empowered,true);
    assert.ok(artRecipes[cast.profile.style]);
  }
});

test('九位首领和三十种随从在战役中均有登场；第一位首领保持原顺序', () => {
  const bosses = new Set();
  const crews = new Set();
  for (const { id } of config.stages) {
    const boss = bossForStage(config,id);
    if (boss) bosses.add(boss.id);
    for (let wave=1;wave<=(boss ? 1 : config.balance.battle.minWaves);wave++) {
      for (const mob of waveRoster(config,id,wave,boss)) {
        assert.ok(mob,'关卡 '+id+' 的波次 '+wave);
        crews.add(mob.id);
      }
    }
  }
  assert.deepEqual([...bosses].sort(),config.bosses.map(boss=>boss.id).sort());
  assert.deepEqual([...crews].sort(),config.monsters.map(mob=>mob.id).sort());
  assert.equal(bossForStage(config,3).id,'boss-0');
  assert.equal(bossForStage(config,12).name,'绿袍老祖');
  assert.deepEqual(waveRoster(config,12,1,bossForStage(config,12)).map(mob=>mob.name),['金蚕蛊','百蛮毒蝎','金蚕蛊','辛辰子']);
});

test('旧存档保留已经结算的随从与首领奖励，新首领使用自己的血量', async () => {
  const old=newGame(config);
  Object.assign(old.stages,{ current:12,cleared:11,wave:1,defeated:[2],bossCheckpoint:{ratio:.33,age:27} });
  const restored=validateAndMigrate(old,config);
  assert.equal(restored.stages.bossCheckpoint,null);
  const engine=await start(restored);
  engine.battle.openWave(true);
  assert.equal(engine.battle.boss.name,'绿袍老祖');
  assert.equal(engine.battle.boss.hp,engine.battle.boss.maxHp);
  assert.ok(!engine.battle.enemies.some(enemy=>enemy.slot===2));
  const settled=newGame(config);
  Object.assign(settled.stages,{ current:12,cleared:11,wave:1,defeated:[0,2],bossDown:true });
  const loaded=await start(validateAndMigrate(settled,config));
  loaded.battle.openWave(true);
  assert.equal(loaded.battle.boss,undefined);
  const former=newGame(config);
  Object.assign(former.stages,{current:3,cleared:2,wave:1,bossCheckpoint:{ratio:.5,age:18}});
  assert.equal(validateAndMigrate(former,config).stages.bossCheckpoint.ratio,.5);
});

test('新增首领狂暴形状可区分，邓隐只能在实际命中时汲取护盾', async () => {
  const catalog=config['monster-arts'];
  const aim={x:.52,y:.68};
  const casts=config.bosses.slice(3).map(boss=>prepareMonsterSkill({...boss,phase:3,x:.69,y:.61,attack:100},aim,catalog[boss.id]));
  assert.deepEqual(casts.map(cast=>cast.areas.map(area=>area.kind)),[
    ['circle','circle','circle','circle','circle'],['annulus','band'],['band','band','band'],
    ['circle','circle','circle','circle','circle'],['circle','circle','circle','circle'],['band','band']
  ]);
  assert.equal(new Set(casts.map(cast=>JSON.stringify(cast.areas))).size,6);
  const state=newGame(config);
  Object.assign(state.stages,{current:45,cleared:44});
  const engine=await start(state);
  const { battle }=engine;
  const defender={x:.06,y:.41,visible:true};
  const boss=battle.spawn(bossForStage(config,45),0,.69,.61);
  boss.hp=boss.maxHp*.26;
  boss.phase=3;
  const cast=casts.at(-1);
  battle.fighters.set(1,defender);
  const before=boss.hp;
  assert.equal(defendersInZones([defender],cast.areas).length,0);
  battle.resolveMonsterCast(cast,1,boss);
  assert.equal(boss.hp,before);
  Object.assign(defender,aim);
  battle.resolveMonsterCast(cast,1,boss);
  assert.ok(boss.hp>before);
  assert.equal(state.stages.bossCheckpoint.id,'boss-8');
  assert.equal(state.stages.bossCheckpoint.phase,3);
});

test('怪物环形和扇形范围排除安全位置，蛛网命中才减速并持续伤害', async () => {
  const engine=await start();
  const { battle }=engine;
  const catalog=config['monster-arts'];
  const enemy={ ...config.monsters[8],x:.50,y:.60,attack:100 };
  const center={ x:.50,y:.60 };
  const ring=prepareMonsterSkill(enemy,{x:.66,y:.60},catalog[enemy.id]);
  assert.deepEqual(defendersInZones([center,{ x:.65,y:.60 },{ x:.76,y:.60 }],ring.areas),[{ x:.65,y:.60 }]);
  const wolf={ ...config.monsters[0],x:.50,y:.60,attack:100 };
  const fan=prepareMonsterSkill(wolf,{x:.66,y:.60},catalog[wolf.id]);
  assert.deepEqual(defendersInZones([{ x:.42,y:.60 },{ x:.66,y:.60 },{ x:.54,y:.82 }],fan.areas),[{ x:.66,y:.60 }]);
  const spider={ ...config.monsters[5],x:.49,y:.55,attack:100 };
  const cast=prepareMonsterSkill(spider,{x:.56,y:.64},catalog[spider.id]);
  const defender={ x:.10,y:.10,visible:true };
  battle.fighters.set(1,defender);
  assert.equal(battle.resolveMonsterCast(cast),0);
  assert.equal(battle.fighterTempo(defender),1);
  Object.assign(defender,cast.aim);
  assert.ok(battle.resolveMonsterCast(cast)>0);
  assert.equal(battle.fighterTempo(defender),cast.profile.snare[0]);
  battle.hazards.push({ ...cast,ticks:2,next:0 });
  const shield=engine.state.player.hp;
  battle.updateHazards();
  assert.ok(engine.state.player.hp<shield);
  assert.equal(battle.hazards[0].ticks,1);
});

test('怪物蓄力阶段不扣护盾，命中瞬间才扣除', async () => {
  const engine=await start();
  const { battle }=engine;
  const enemy=battle.spawn(config.monsters[0],0,.50,.57);
  enemy.next=0;
  battle.enemies.push(enemy);
  battle.fighters.set(1,{ x:.56,y:.68,visible:true });
  const shield=engine.state.player.hp;
  battle.updateEnemy(enemy,.05);
  assert.ok(enemy.cast);
  assert.equal(engine.state.player.hp,shield);
  battle.updateEnemy(enemy,enemy.cast.duration*.5);
  assert.equal(engine.state.player.hp,shield);
  battle.updateEnemy(enemy,enemy.cast.remaining);
  assert.ok(engine.state.player.hp<shield);
  assert.ok(enemy.released);
});

test('所有玩家招式、妖魔招式和狂暴招式都有对应手绘纹理', async () => {
  const attacks=Object.values(config['combat-arts']).flatMap(Object.values);
  const creatureArts=Object.values(config['monster-arts']);
  const styles=[...attacks.map(art=>art.style),...creatureArts.flatMap(art=>[art.style,art.empowered].filter(Boolean))];
  const textures=new Set(styles.map(effectTexture));
  assert.deepEqual([...textures].sort(),[...effectKeys].sort());
  const signatures=await Promise.all([...textures].map(async id => {
    const bytes=await readFile(new URL('../'+effectAsset(id),import.meta.url));
    return bytes.toString('ascii',8,12);
  }));
  assert.ok(signatures.every(signature=>signature==='WEBP'));
});

test('高画质的 360 CSS 像素战场可绘制到 1440 像素，并限制大型画布内存', () => {
  assert.deepEqual(surfaceSize(360,270,4,'高'),{ ratio:4,width:1440,height:1080 });
  assert.deepEqual(surfaceSize(360,270,4,'标准'),{ ratio:2,width:720,height:540 });
  const wide=surfaceSize(1100,850,3,'高');
  assert.ok(wide.width<=1440 && wide.height<=2200 && wide.width*wide.height<=2201500);
});
