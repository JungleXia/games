import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {MangcangBattle} from "../js/world/MangcangBattle.js";
import {extendCampaign} from "../js/world/Expedition.js";
import {combatCue} from "../js/world/ChapterPerformance.js";
import {milliseconds} from "../js/world/LiveCast.js";
import {reward} from "../js/world/SwordCultivator.js";

const config=extendCampaign(JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json",import.meta.url),"utf8")));
const at=(game,time)=>game.tick((time-milliseconds(game.time))/1000);

function battle(live=false,prepare){
  const game=new MangcangBattle(config,93);
  Object.assign(game.leader,{realm:1,xp:1804,thunderSeal:true});
  prepare?.(game);
  if(live)game.configureLive(true);
  game.advance();
  return game;
}

test("三炉接力沿用筑基门槛，清敌后仍等三炉裁决，两炉通过才发常规关卡奖励",()=>{
  const game=battle();
  assert.equal(game.stage.foe.name,"水眼青鳞怪");
  assert.equal(game.rules.realm,1);
  assert.equal(game.rules.level,8);
  assert.equal(game.stage.foes,5);
  assert.equal(game.rules.xp,30);
  for(let i=0;i<5;i++)game.spawn();
  game.foes=[];
  at(game,850);
  assert.equal(combatCue(game).move,"左炉告警");
  assert.match(game.command(game.host,"护法"),/已提交/);
  assert.match(game.command(game.host,"护法"),/已提交/);
  at(game,2450);
  assert.equal(game.phase,"fight");
  assert.equal(game.furnaces.protected,1);

  at(game,6850);at(game,8450);
  assert.equal(game.furnaces.results[1],"quenched");
  assert.equal(game.phase,"fight");
  at(game,12850);
  assert.match(game.command(game.host,"护法"),/已提交/);
  at(game,14450);
  assert.equal(game.phase,"won");
  assert.equal(game.completed,94);
  assert.equal(game.furnaces.protected,2);
  const {xp,drops}=reward(game.leader,93,true,()=>.99);
  assert.equal(xp,30);
  assert.deepEqual(drops,{sand:3});
});

test("直播宽限允许协作护炉，普通卷浪顺延，同一炉不会重复增加贡献",()=>{
  const game=battle(true,g=>{
    for(let i=0;i<8;i++)g.command("同道"+i,"1");
    g.command("援阵甲","1");g.command("援阵乙","1");
  });
  game.nextStrike=Infinity;
  at(game,850);
  assert.equal(combatCue(game).phase,"preview");
  assert.equal(combatCue(game).action,"护法");
  assert.equal(combatCue(game).furnace,0);
  game.command("晚到者","1");
  at(game,5249);
  assert.equal(combatCue(game).phase,"grace");
  assert.match(game.command("晚到者","护法"),/下一次起手/);
  assert.match(game.command("援阵甲","护法"),/已提交/);
  assert.match(game.command("援阵甲","护法"),/已提交/);
  assert.match(game.command("援阵乙","护法"),/已提交/);
  assert.ok(!game.enemyImpact);
  at(game,5250);
  assert.equal(game.roster.get("援阵甲").contributions,1);
  assert.equal(game.roster.get("援阵乙").contributions,1);
  assert.equal(game.roster.get("晚到者").contributions,0);
  assert.equal(game.furnaces.protected,1);
  assert.ok(!game.enemyImpact);
  assert.ok(game.nextSlam-3.6>17.25);
});

test("漏两炉失败，原关重试时炉位和法窗复位，修为、进度及行囊不变",()=>{
  const game=battle();
  game.leader.bag.dan1=2;
  game.nextStrike=Infinity;
  at(game,850);at(game,2450);at(game,6850);at(game,8450);
  assert.equal(game.phase,"failed");
  assert.match(game.notice,/两炉已灭/);
  assert.equal(game.completed,93);
  assert.equal(game.lockedRoster,null);
  assert.equal(game.leader.xp,1804);
  assert.equal(game.leader.bag.dan1,2);
  game.advance();
  assert.equal(game.phase,"ready");
  assert.deepEqual(game.furnaces.results,["waiting","waiting","waiting"]);
  assert.equal(game.liveCast,null);
});
