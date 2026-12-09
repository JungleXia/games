import test from "node:test";
import assert from "node:assert/strict";
import {MangcangBattle} from "../js/world/MangcangBattle.js";
import {extendCampaign} from "../js/world/Expedition.js";
import {milliseconds} from "../js/world/LiveCast.js";
import {escortStops,riverEscortFloor} from "../js/world/RiverEscort.js";
import {reward} from "../js/world/SwordCultivator.js";

const config=extendCampaign({stages:[{},{},{}]});
const at=(game,time)=>game.tick((time-milliseconds(game.time))/1000);

function battle(live=false,prepare){
  const game=new MangcangBattle(config,riverEscortFloor-1);
  Object.assign(game.leader,{realm:1,xp:1514,thunderSeal:true});
  prepare?.(game);
  if(live)game.configureLive(true);
  game.advance();
  game.nextStrike=Infinity;
  return game;
}

function clearEarly(game){
  while(game.spawned<game.stage.foes)game.spawn();
  game.foes=[];
}

test("第83关提前清完五只追兵后仍需护虫过线，沿用常规奖励",()=>{
  const game=battle();
  assert.equal(game.stage.foes,5);
  assert.equal(game.rules.realm,1);
  assert.equal(game.escort.progress,0);
  clearEarly(game);
  game.shield=20;
  const windows=[[1000,2600],[3900,5500],[6800,8400]];
  for(const [index,[open,close]] of windows.entries()){
    at(game,open);
    assert.equal(game.escort.progress,escortStops[index].progress);
    assert.equal(game.escortCast.move.stop,index);
    assert.equal(game.escortCast.move.attack,escortStops[index].attack);
    assert.equal(game.escortCast.closes,close);
    if(index!==1)assert.match(game.command(game.host,"护法"),/已提交/);
    at(game,close);
    assert.equal(game.escort.last.guarded,index!==1);
    assert.equal(game.phase,"fight");
  }
  assert.equal(game.escort.crossed,false);
  assert.equal(game.hp,100);
  assert.equal(game.shield,20-game.rules.hit);
  at(game,9100);
  assert.equal(game.escort.progress,1);
  assert.equal(game.escort.crossed,true);
  assert.equal(game.phase,"won");
  assert.equal(game.completed,83);
  const expectedXP=game.rules.xp;
  const {xp,drops}=reward(game.leader,82,true,()=>.99);
  assert.equal(xp,expectedXP);
  assert.deepEqual(drops,{sand:3});
});

test("虫身先过线时仍要退敌，直播宽限可协作护虫且每窗只记一次",()=>{
  const game=battle(true,trial=>{
    for(let i=0;i<9;i++)trial.command("道友"+i,"1");
  });
  while(game.spawned<game.stage.foes)game.spawn();
  for(const foe of game.foes)foe.z=-60;
  const windows=[[1000,5400],[6700,11100],[12400,16800]];
  for(const [index,[open,close]] of windows.entries()){
    at(game,open);
    assert.equal(game.escortCast.move.stop,index);
    assert.equal(game.escortCast.view(open).phase,"preview");
    at(game,close-1);
    assert.equal(game.escortCast.view(close-1).phase,"grace");
    assert.match(game.command("道友8","护法"),/已提交/);
    assert.match(game.command("道友8","护法"),/已提交/);
    assert.equal(game.roster.get("道友8").contributions,index);
    at(game,close);
    assert.equal(game.escort.last.guarded,true);
    assert.equal(game.roster.get("道友8").contributions,index+1);
    assert.equal(game.enemyImpact,null);
  }
  at(game,17500);
  assert.equal(game.escort.crossed,true);
  assert.equal(game.hp,100);
  assert.equal(game.phase,"fight");
  assert.ok(game.foes.length>0);
  assert.equal(game.liveCast,null);
  at(game,17501);
  assert.equal(game.liveCast.move.attack,"卷浪");
  assert.equal(game.escortCast,null);
  at(game,game.liveCast.closes);
  clearEarly(game);
  game.tick(.05);
  assert.equal(game.phase,"won");
});

test("漏护按规则伤防线，败局重试从原位起步且保留个人进度",()=>{
  const game=battle();
  game.leader.bag.dan1=2;
  at(game,1000);at(game,2600);
  assert.equal(game.escort.last.guarded,false);
  assert.equal(game.hp,100-game.rules.hit);
  assert.equal(game.escort.stop,1);
  game.hp=game.rules.hit;
  at(game,3900);at(game,5500);
  assert.equal(game.phase,"failed");
  assert.equal(game.completed,82);
  assert.equal(game.lockedRoster,null);
  assert.equal(game.leader.xp,1514);
  assert.equal(game.leader.bag.dan1,2);
  game.advance();
  assert.equal(game.phase,"ready");
  assert.equal(game.escort.progress,0);
  assert.equal(game.escort.stop,0);
  assert.equal(game.escort.last,null);
  assert.equal(game.escortCast,null);
});
