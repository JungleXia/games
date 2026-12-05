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
import { effectAsset, effectKeys, effectTexture, surfaceSize } from '../js/battle/ArtAssets.js';
import { defendersInZones, monsterPose, prepareMonsterSkill } from '../js/battle/MonsterArts.js';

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
  const skills = config.bosses.map(boss => prepareBossSkill({ ...boss, phase:3, x:.69, y:.61 },aim));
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
  assert.deepEqual(Object.values(catalog).map(group => Object.keys(group).length),[8,5,18,6,6,3]);
  const attacks = Object.values(catalog).flatMap(Object.values);
  const recipes = attacks.map(art => {
    assert.ok(config.balance.battle.swordFlight[art.mode],art.label);
    assert.ok(artRecipes[art.style]?.length,art.label);
    return artRecipes[art.style].join('+');
  });
  assert.equal(new Set(recipes).size,attacks.length);
  assert.equal(new Set(attacks.map(art => [art.geometry,art.areaAt,art.radius,art.power,art.targets].join('|'))).size,attacks.length);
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
  engine.events.on('sword', shot => { if (shot.art) moves.add(shot.art.label); });
  engine.events.on('artCast', shot => moves.add(shot.art.label));
  for (let step=0;step<260;step++) engine.advance(.1);
  for (const label of ['寒冰剑','镜光护阵','飞剑术','青云一剑','飞剑分裂']) assert.ok(moves.has(label),label);
});

test('六名弟子装备同一飞剑时飞行路线不同，最终均抵达命中点', () => {
  const from=[100,265], to=[410,173], size={ w:700,h:370 };
  const paths=config.characters.map(({trajectory}) => {
    const style={ mode:'追踪',trajectory };
    assert.deepEqual(flightPoint(from,to,size,style,0).slice(0,2),from);
    assert.deepEqual(flightPoint(from,to,size,style,1).slice(0,2),to);
    return [.22,.38,.67,.82].map(p=>flightPoint(from,to,size,style,p).join(':')).join('|');
  });
  assert.equal(new Set(paths).size,6);
  assert.ok(flightTrace(from,to,size,{mode:'追踪',trajectory:config.characters[5].trajectory},.8).segments.length>1);
});

test('十八种怪物的招式具有独立动作、特效与判定组合', () => {
  const roster=[...config.monsters,...config.bosses];
  const catalog=config['monster-arts'];
  const profiles=roster.map(enemy=>catalog[enemy.id]);
  const target={ x:.56,y:.67 };
  assert.equal(Object.keys(catalog).length,18);
  assert.equal(new Set(profiles.map(art=>art.pose)).size,18);
  assert.equal(new Set(profiles.map(art=>artRecipes[art.style].join('+'))).size,18);
  assert.equal(new Set(profiles.map(art=>[art.shape,art.length,art.width,art.damage].join(':'))).size,18);
  const moves=roster.map(enemy=>prepareMonsterSkill({ ...enemy,x:.36,y:.62,attack:100,phase:1 },target,catalog[enemy.id]));
  const traces=moves.map(move=>JSON.stringify(monsterPose({ ...move,remaining:move.duration*.47 })));
  assert.equal(new Set(traces).size,18);
  for(const enemy of config.bosses) {
    const cast=prepareMonsterSkill({ ...enemy,x:.36,y:.62,attack:100,phase:3 },target,catalog[enemy.id]);
    assert.equal(cast.empowered,true);
    assert.ok(artRecipes[cast.profile.style]);
  }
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
