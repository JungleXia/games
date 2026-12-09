import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {MangcangBattle} from "../js/world/MangcangBattle.js";
import {extendCampaign} from "../js/world/Expedition.js";
import {combatCue} from "../js/world/ChapterPerformance.js";
import {milliseconds} from "../js/world/LiveCast.js";
import {trialWard} from "../js/world/RiverWardTrial.js";
import {reward} from "../js/world/SwordCultivator.js";

const config=extendCampaign(JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json",import.meta.url),"utf8")));
const at=(game,time)=>game.tick((time-milliseconds(game.time))/1000);

function battle(live=false,prepare){
  const game=new MangcangBattle(config,97);
  Object.assign(game.leader,{realm:1,xp:1924,thunderSeal:true});
  prepare?.(game);
  if(live)game.configureLive(true);
  game.advance();
  game.nextStrike=Infinity;game.nextSpawn=Infinity;
  return game;
}

function enter(game){
  game.spawn();
  game.foes.at(-1).x=trialWard.x;
  game.foes.at(-1).z=trialWard.z;
  game.nextSpawn=Infinity;
  game.tick(.05);
}

test("水怪入圈才开启护法，宽限内有效，减速只作用于圈内并持续五秒",()=>{
  const game=battle(true);
  game.spawn();
  game.foes[0].x=20;
  game.foes[0].z=trialWard.z;
  game.tick(.05);
  assert.equal(combatCue(game),null);
  assert.match(game.command(game.host,"护法"),/护盾/);
  enter(game);
  assert.equal(combatCue(game).wardTrial,true);
  assert.equal(combatCue(game).action,"护法");
  const close=game.wardCast.closes;
  at(game,close-1);
  assert.equal(combatCue(game).phase,"grace");
  assert.match(game.command(game.host,"护法"),/已提交/);
  assert.equal(game.wardTrial.activeUntil,0);
  at(game,close);
  assert.equal(game.wardTrial.state,"lit");
  assert.ok(Math.abs(game.wardTrial.activeUntil-game.time-5)<1e-6);
  const outside=game.foes[0],inside=game.foes[1];
  outside.z=inside.z=trialWard.z;
  const baseline=inside.z;
  game.tick(.1);
  assert.ok(Math.abs(inside.z-baseline-.1*1.8*.65)<1e-6);
  assert.ok(Math.abs(outside.z-baseline-.1*1.8)<1e-6);
  const end=game.wardTrial.activeUntil;
  assert.ok(game.wardTrial.slows({...inside,z:trialWard.z},end-.001));
  assert.equal(game.wardTrial.slows({...inside,z:trialWard.z},end),false);
});

test("同窗只记一次贡献，过时清敌仍可通过且试障不进个人行囊",()=>{
  const game=battle(false,g=>{
    for(let i=0;i<9;i++)g.command("同道"+i,"1");
  });
  enter(game);
  const close=game.wardCast.closes;
  assert.match(game.command("同道8","护法"),/已提交/);
  assert.match(game.command("同道8","护法"),/已提交/);
  at(game,close);
  assert.equal(game.roster.get("同道8").contributions,1);
  const missed=battle();
  enter(missed);
  at(missed,missed.wardCast.closes);
  assert.equal(missed.wardTrial.state,"missed");
  missed.spawned=missed.stage.foes;
  missed.foes=[];
  missed.tick(.05);
  assert.equal(missed.phase,"won");
  const {drops}=reward(missed.leader,97,true,()=>.99);
  assert.equal(drops.treasure18,undefined);
  assert.equal(drops.JF_03,undefined);
});

test("提前清场会演示水影，即刻结算，不接收旧试障窗口",()=>{
  for(const armed of [false,true]){
    const game=battle(true);
    if(armed)enter(game);
    game.spawned=game.stage.foes;
    game.foes=[];
    game.tick(.05);
    assert.equal(game.phase,"won");
    assert.equal(game.completed,98);
    assert.equal(game.wardCast,null);
    assert.equal(game.wardTrial.demo,true);
    assert.equal(game.wardTrial.activeUntil,0);
  }
});
