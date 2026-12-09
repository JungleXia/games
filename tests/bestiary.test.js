import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {extendCampaign,floorRules} from "../js/world/Expedition.js";
import {foeFor,namedFoes} from "../js/world/Bestiary.js";
import {routes,encounters} from "../js/world/Lineage.js";
import {MangcangBattle} from "../js/world/MangcangBattle.js";
import {reward,equip} from "../js/world/SwordCultivator.js";
import {combatCue} from "../js/world/ChapterPerformance.js";
import {riverWaveFeedback} from "../js/world/RiverApproach.js";

test("全千关的敌招只用前关已经发放的功法破解",()=>{
  const config=extendCampaign({stages:[{},{},{}]}),party=new MangcangBattle(config);
  for(let s=1;s<=1000;s++){
    const foe=foeFor(floorRules(s));
    if(encounters[s])assert.equal(namedFoes.get(s)?.name,encounters[s]);
    if(foe?.tech){
      assert.ok(routes[foe.tech].floor<s,s+" 前置关序");
      assert.ok(party.leader.bag[foe.tech],s+" 首通路径应已拾取");
    }
    reward(party.leader,s-1,true,()=>.99);
  }
});
function sandFight(prepare){
  const g=new MangcangBattle(extendCampaign({stages:[{},{},{}]}),39);
  g.leader.xp=3000;g.leader.realm=1;g.leader.thunderSeal=true;
  prepare?.(g);
  g.advance();g.nextStrike=99;g.tick(3.5);
  return g;
}
test("俞德红砂能由已入阵道友截断；空手护法与避毒丹各自结算",()=>{
  const g=sandFight(party=>{
    party.command("同道","1");
    const p=party.profiles.get("同道");p.bag.manual0=1;equip(p,"manual0");
  });
  assert.match(g.command("旁观者","护法"),/先发/);
  assert.match(g.command("同道","护法"),/破去/);
  g.tick(1.5);assert.equal(g.hp,100);
  const plain=sandFight();plain.tick(1.5);assert.equal(plain.hp,100-plain.rules.hit-8);
  const pill=sandFight();pill.antidote=true;pill.tick(1.5);
  assert.equal(pill.hp,100-Math.ceil(pill.rules.hit/2));assert.equal(pill.antidote,false);
});


test("岷江敌群自第76与80关首见，绑定实际关序，既有具名战和成长门槛沿用",()=>{
  const campaign=extendCampaign({stages:[{},{},{}]});
  const data=JSON.parse(readFileSync(new URL("../docs/千关策划数据基线.json",import.meta.url),"utf8"));
  assert.equal(data.enemies.find(e=>e.id==="E0101").first,76);
  assert.equal(data.enemies.find(e=>e.id==="E0105").first,80);
  for(let floor=76;floor<=99;floor++){
    const stage=campaign.stages[floor-1],rules=floorRules(floor);
    const planned=data.floors[floor-1];
    const enemy=data.enemies.find(e=>e.id===planned.enemy);
    assert.equal(stage.name,planned.name, floor);
    assert.equal(stage.foe.name,enemy.name, floor);
    assert.equal(stage.foes,rules.elite?3:5, floor);
    assert.equal(stage.health,rules.hp, floor);
    assert.equal(stage.reward,rules.sand, floor);
    assert.equal(rules.realm,1);
    assert.equal(stage.foe.tech,"manual1");
  }
  assert.equal(campaign.stages[74].river,false);
  assert.equal(campaign.stages[84].foe.attack,"黄沙魔火");
  assert.equal(campaign.stages[89].foe.attack,"连珠索命");
  assert.equal(campaign.stages[99].foe.attack,"冰雾封炉");
  assert.equal(reward(new MangcangBattle(campaign).leader,98,true,()=>.99).drops.dan1,2);
});

function shoreFight(floor,{live=false,manual="manual1"}={}){
  const game=new MangcangBattle(extendCampaign({stages:[{},{},{}]}),floor-1);
  Object.assign(game.leader,{xp:1534,realm:1,thunderSeal:true});
  game.leader.bag[manual]=1;
  equip(game.leader,manual);
  if(live)game.configureLive(true);
  game.advance();
  game.nextStrike=40;
  return game;
}

test("青鳞怪的卷浪在直播宽限内可截断，错配命中后按规则催潮",()=>{
  const correct=shoreFight(76,{live:true});
  correct.tick(3.5);
  correct.tick(1.65);
  const cue=combatCue(correct);
  assert.equal(cue.mark,"wave");
  assert.equal(cue.action,"集火");
  assert.equal(cue.phase,"grace");
  assert.match(correct.command(correct.host,"集火"),/已提交/);
  correct.tick(.65);
  assert.equal(correct.hp,100);
  assert.equal(correct.enemyImpact.kind,"counter");
  assert.match(riverWaveFeedback(correct),/驭剑千里截浪/);
  const wrong=shoreFight(76,{live:true,manual:"manual0"});
  wrong.tick(3.5);
  wrong.tick(1.65);
  assert.match(wrong.command(wrong.host,"集火"),/第 50 关.*驭剑千里/);
  wrong.tick(.65);
  assert.equal(wrong.hp,100-wrong.rules.hit);
  assert.match(riverWaveFeedback(wrong),/卷浪拍阵/);
  assert.ok(Math.abs(correct.nextSlam-wrong.nextSlam-.6)<1e-7);
});

test("第80关鳞将领头施法，随从被击退不换施法者，失败重试恢复阵容",()=>{
  const game=shoreFight(80,{live:true});
  game.tick(1.45);
  const captain=game.foes[0];
  assert.equal(captain.captain,true);
  assert.equal(game.liveCast.source,captain);
  game.tick(2.3);
  assert.equal(game.foes.length,2);
  assert.equal(game.foes[1].captain,false);
  game.foes[1].hp=0;
  game.hp=1;
  game.tick(2.1);
  assert.equal(game.phase,"failed");
  assert.equal(game.completed,79);
  game.advance();
  game.advance();
  game.tick(.05);
  assert.equal(game.hp,100);
  assert.equal(game.attackCaster.captain,true);
  assert.equal(game.attackCaster.hp,game.stage.health);
});
