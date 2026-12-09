import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import * as T from "../assets/vendor/three-r160.module.js";
import {MangcangBattle} from "../js/world/MangcangBattle.js";
import {extendCampaign} from "../js/world/Expedition.js";
import {combatCue} from "../js/world/ChapterPerformance.js";
import {CiyunArts,ciyunFeedback,ciyunFrame} from "../js/world/CiyunMasters.js";
import {equip,reward} from "../js/world/SwordCultivator.js";

const config=extendCampaign(JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json",import.meta.url),"utf8")));

function windup(game,floor) {
  game.prepare(floor-1);
  game.advance();
  game.spawn();
  game.time=game.nextSlam-.04;
  game.warning=.04;
  game.nextStrike=game.nextSlam+.2;
  game.foes[0].hp=18;
}

test("慈云寺师承在第5、50、75关依序发放，必须装对剑诀才能截断当次施法",()=>{
  const game=new MangcangBattle(config);
  Object.assign(game.leader,{xp:1080,realm:1,thunderSeal:true});
  assert.equal(reward(game.leader,4,true,()=>.99).drops.manual0,1);
  assert.equal(game.leader.bag.manual1,undefined);

  windup(game,50);
  assert.equal(combatCue(game).move,"回锋锁路");
  assert.equal(game.command(game.host,"集火"),"领剑人号令集火");
  game.tick(.06);
  assert.ok(game.nextStrike>game.time+.8);
  assert.match(ciyunFeedback(game),/回锋扫阵 · 飞剑受封/);

  assert.equal(equip(game.leader,"manual0"),true);
  windup(game,50);
  const strike=game.nextStrike;
  assert.equal(game.command(game.host,"集火"),"领剑人破去「回锋锁路」");
  game.tick(.06);
  assert.equal(game.nextStrike,strike);
  assert.equal(game.hp,100);
  assert.equal(combatCue(game).move,"守势已破");
  assert.equal(reward(game.leader,49,true,()=>.99).drops.manual1,1);

  windup(game,75);
  assert.equal(combatCue(game).move,"三光封门");
  assert.equal(game.command(game.host,"集火"),"领剑人号令集火");
  game.tick(.06);
  assert.match(ciyunFeedback(game),/三光合门 · 飞剑受封/);
  assert.equal(equip(game.leader,"manual1"),true);
  windup(game,75);
  assert.equal(game.command(game.host,"集火"),"领剑人破去「三光封门」");
  assert.equal(ciyunFeedback(game),"驭剑千里分光 · 三光散去");
  assert.equal(reward(game.leader,74,true,()=>.99).drops.treasure9,1);
  game.prepare(75);
  assert.equal(ciyunFrame(game),null);
  assert.equal(ciyunFeedback(game),"");
});

test("法元单剑回锋、智通三光分栏，破招只在中断处碎开",()=>{
  const scene={scene:new T.Scene(),forms:{box:new T.BoxGeometry()},
    blade:()=>new T.Group(),group:()=>new T.Group()};
  const effects=new CiyunArts(scene);
  const base={x:0,z:-5,progress:.65,fade:0,state:"windup"};
  effects.draw({...base,kind:"sword"});
  assert.equal(effects.sword.visible,true);
  assert.equal(effects.gate.visible,false);
  assert.ok(effects.sword.position.x>4 && effects.sword.position.z<5);

  effects.draw({...base,kind:"sword",state:"hit",progress:1});
  assert.ok(effects.sword.position.distanceTo(new T.Vector3(0,1.5,5))<.01);
  assert.equal(effects.pulse.visible,true);

  effects.draw({...base,kind:"gate"});
  assert.equal(effects.sword.visible,false);
  assert.equal(effects.gate.visible,true);
  assert.equal(effects.pulse.visible,false);
  const width=effects.bars[2][0].position.x-effects.bars[0][0].position.x;

  effects.draw({...base,kind:"gate",state:"counter",fade:.25});
  assert.equal(effects.sparks.visible,true);
  assert.equal(effects.pulse.visible,false);
  assert.ok(effects.bars[2][0].position.x-effects.bars[0][0].position.x>width);
  assert.ok(effects.bars[2][0].position.z<5);

  effects.draw(null);
  assert.equal(effects.gate.visible,false);
  assert.equal(effects.sparks.visible,false);
});
