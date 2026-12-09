import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {MangcangBattle} from "../js/world/MangcangBattle.js";
import {extendCampaign} from "../js/world/Expedition.js";
import {combatCue} from "../js/world/ChapterPerformance.js";
import {forestMove,stoneSnakeFeedback,woodLandingZ} from "../js/world/ForestPerformance.js";
import {equip,reward} from "../js/world/SwordCultivator.js";

const config=extendCampaign(JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json",import.meta.url),"utf8")));

function fight(floor){
  const game=new MangcangBattle(config);
  game.leader.xp=306;game.leader.thunderSeal=true;
  game.prepare(floor-1);game.advance();game.spawn();
  game.nextStrike=Infinity;
  game.time=game.nextSlam-.04;game.warning=.04;
  return game;
}

test("第10关只给实际施法的木魃切俯冲，被基础集火打断后按原路线退回",()=>{
  const game=fight(10);game.spawn();
  const [caster,other]=game.foes;
  const dive=forestMove(game);
  assert.equal(combatCue(game).action,"集火");
  assert.equal(dive.sourceId,caster.id);
  assert.notEqual(dive.sourceId,other.id);
  assert.ok(dive.z>caster.z && dive.z<woodLandingZ);
  assert.match(game.command(game.host,"集火"),/破去/);
  const cut=forestMove(game);
  assert.equal(cut.sourceId,caster.id);
  assert.ok(Math.abs(cut.z-dive.z)<.00001);
  assert.equal(caster.z,-17);
  game.time+=.53;
  assert.equal(forestMove(game),null);
});

test("第5关授法后，第25关未装时照常回气，装备地阴火术才能截断",()=>{
  const first=fight(25);
  const {drops}=reward(first.leader,4,true,()=>.99);
  assert.equal(drops.JF_01,1);
  first.foes[0].hp=110;
  assert.match(first.command(first.host,"集火"),/号令集火/);
  first.tick(.06);
  assert.equal(first.enemyImpact.kind,"hit");
  assert.ok(first.enemyImpact.healed>0);
  assert.equal(first.foes[0].hp,110+first.enemyImpact.healed);
  assert.match(stoneSnakeFeedback(first),/回气 \+/);

  const next=fight(25);
  reward(next.leader,4,true,()=>.99);
  assert.equal(equip(next.leader,"JF_01"),true);
  next.foes[0].hp=110;
  assert.match(next.command(next.host,"集火"),/破去/);
  assert.equal(stoneSnakeFeedback(next),"地阴火术破鳞 · 回气已截断");
  next.tick(.06);
  assert.equal(next.foes[0].hp,110);
});
