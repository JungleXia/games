import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {MangcangBattle} from "../js/world/MangcangBattle.js";
import {extendCampaign} from "../js/world/Expedition.js";
import {combatCue} from "../js/world/ChapterPerformance.js";
import {milliseconds} from "../js/world/LiveCast.js";
import {coldBreathFeedback} from "../js/world/ColdDrake.js";
import {reward} from "../js/world/SwordCultivator.js";

const config=extendCampaign(JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json",import.meta.url),"utf8")));
const at=(game,ms)=>game.tick((ms-milliseconds(game.time))/1000);

function battle({live=false,seal="JF_01",prepare}={}){
  const game=new MangcangBattle(config,99);
  Object.assign(game.leader,{realm:2,xp:1920,thunderSeal:true});
  game.leader.bag[seal]=1;
  game.leader.equipped.seal=seal;
  prepare?.(game);
  if(live)game.configureLive(true);
  game.advance();
  game.nextStrike=30;
  return game;
}

test("寒螭吐息可被地阴火术截断，护法只挡伤害，漏招推迟下一剑",()=>{
  const correct=battle();
  at(correct,3900);
  assert.equal(combatCue(correct).mark,"ice");
  assert.match(correct.command(correct.host,"集火"),/破去「冰雾封炉」/);
  assert.equal(correct.enemyImpact.kind,"counter");
  assert.equal(correct.hp,100);
  assert.equal(correct.nextStrike,30);
  assert.equal(combatCue(correct),null);
  assert.match(coldBreathFeedback(correct),/地阴火术截断冰雾/);

  const wrong=battle({seal:"JF_02"});
  at(wrong,3900);
  assert.match(wrong.command(wrong.host,"集火"),/地阴火术/);
  assert.equal(wrong.enemyImpact,null);
  assert.match(wrong.command(wrong.host,"护法"),/护盾/);
  at(wrong,5000);
  assert.equal(wrong.enemyImpact.kind,"hit");
  assert.equal(wrong.enemyImpact.shielded,true);
  assert.ok(wrong.enemyImpact.hpLost<wrong.rules.hit);
  assert.equal(wrong.nextStrike,30.8);
  assert.match(coldBreathFeedback(wrong),/受封 0.8 秒/);
});

test("收尾等原吐息裁决和寒光收拢，旧集火不能沿用，满座援阵也能完成收尾",()=>{
  const game=battle({live:true,prepare(g){
    for(let i=0;i<9;i++)g.command("观众"+i,"1");
  }});
  at(game,1300);
  assert.match(game.command(game.host,"集火"),/号令集火/);
  game.foes[0].hp=19;
  game.nextStrike=1.4;
  at(game,1400);
  assert.equal(game.foes[0].hp,18);
  assert.equal(combatCue(game).phase,"preview");
  assert.match(game.command(game.host,"集火"),/已提交/);
  at(game,5799);
  assert.equal(combatCue(game).phase,"grace");
  assert.equal(game.enemyImpact,null);
  assert.equal(game.finisher,0);
  at(game,5800);
  assert.equal(game.enemyImpact.kind,"counter");
  assert.equal(combatCue(game),null);
  assert.match(game.command(game.host,"集火"),/等待寒光/);
  at(game,6760);
  assert.equal(combatCue(game),null);
  at(game,7250);
  assert.equal(combatCue(game).finisher,true);
  assert.equal(game.focusUntil,0);
  assert.equal(game.liveCast,null);
  at(game,15000);
  assert.equal(game.phase,"fight");
  assert.equal(combatCue(game).finisher,true);
  assert.match(game.command("观众8","集火"),/集火收尾/);
  assert.equal(combatCue(game),null);
  assert.equal(game.roster.get("观众8").contributions,1);
  assert.match(game.command("观众8","集火"),/已结/);
  at(game,16650);
  assert.equal(game.phase,"won");
  assert.equal(game.completed,100);
  assert.equal(game.lockedRoster.find(p=>p.key==="观众8").eligible,true);
  const {drops}=reward(game.leader,99,true,()=>.99);
  assert.equal(drops.treasure18,1);
  assert.equal(drops.JF_03,1);
  assert.equal(drops.pages,1);
});

test("尚在吐息中打到收尾血量，防线被击破仍然失败，重试回到新战斗",()=>{
  const game=battle({live:true});
  at(game,1420);
  at(game,3440);
  game.foes[0].hp=18;
  game.hp=1;
  at(game,5800);
  assert.equal(game.phase,"failed");
  assert.equal(game.coldDrake.readyAt,null);
  assert.equal(game.finisher,0);
  assert.equal(game.completed,99);
  game.advance();
  assert.equal(game.phase,"ready");
  assert.equal(game.hp,100);
  assert.equal(game.enemyImpact,null);
  assert.equal(game.coldDrake.readyAt,null);
  assert.equal(combatCue(game),null);
  assert.equal(game.leader.bag.treasure18,undefined);
});