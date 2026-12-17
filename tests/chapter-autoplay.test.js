import test from "node:test";
import assert from "node:assert/strict";
import {ChapterAutoplay, autoCombatAction, autoOptimizeGear} from "../js/world/ChapterAutoplay.js";
import {newCultivator} from "../js/world/SwordCultivator.js";

test("自动推进仅在开战条件满足或胜利已存档时倒计时",()=>{
  const auto=new ChapterAutoplay(true);
  const ready={phase:"ready",index:0,missing:"",settled:false};
  for(const phase of ["fight","trial","failed","promoting","book"]){
    assert.equal(auto.step({...ready,phase},20),false);
  }
  assert.equal(auto.step({...ready,missing:"须完成三重试雷"},20),false);
  assert.equal(auto.step(ready,1),false);
  assert.equal(auto.step(ready,1),true);
  const won={...ready,phase:"won"};
  assert.equal(auto.step(won,20),false);
  assert.equal(auto.step({...won,settled:true},3),false);
  assert.equal(auto.step({...won,settled:true},1),true);
});

test("切换关卡重新倒计时，关闭后保留手动推进",()=>{
  const auto=new ChapterAutoplay(true);
  const ready={phase:"ready",index:2,missing:"",settled:false};
  assert.equal(auto.step(ready,1.5),false);
  assert.equal(auto.step({...ready,index:3},1),false);
  auto.enabled=false;
  assert.equal(auto.step({...ready,index:3},10),false);
  assert.equal(auto.remaining,0);
  auto.enabled=true;
  assert.equal(auto.step({...ready,index:3},1),false);
  assert.equal(auto.step({...ready,index:3},1),true);
});

test("全自动托管支持自动开渡劫、失败重试、缺门槛修炼及战中看招应对",()=>{
  const auto=new ChapterAutoplay(true,{fullAuto:true});
  // 第3关满足渡劫条件时自动开启渡劫
  assert.equal(auto.step({phase:"ready",index:2,missing:"须完成三重试雷",settled:false,canTrial:true},1.5),true);
  // 渡劫中断/战败时自动重新整队
  assert.equal(auto.step({phase:"failed",index:2,missing:"",settled:false},2.1),true);
  // 缺修为/缺丹时自动回上一关修炼
  assert.equal(auto.step({phase:"ready",index:25,missing:"修为不足",settled:false,canTrial:false,canPractice:true},1.5),true);

  // 渡劫落雷最后1秒自动护法
  assert.equal(autoCombatAction({phase:"trial",guarded:false,trialClock:0.8,liveTiming:false},null),"护法");
  assert.equal(autoCombatAction({phase:"trial",guarded:true,trialClock:0.5,liveTiming:false},null),null);
  // 战斗预警与收尾自动应对
  assert.equal(autoCombatAction({phase:"fight",shield:0,warning:1.0,foes:[{id:1}]},{action:"护法"}),"护法");
  assert.equal(autoCombatAction({phase:"fight",shield:20,warning:0,foes:[{id:1}]},{action:"集火"}),"集火");
  // 无预警且冷却完成时自动集火清怪
  assert.equal(autoCombatAction({phase:"fight",host:"领剑人",shield:0,warning:0,time:5,focusUntil:0,focusCd:new Map(),foes:[{id:1}]},null),"集火");
});

test("自动整备优先装备更强装备与本关破招功法，并自动祭炼与精炼禁法",()=>{
  const p=newCultivator("领剑人");
  p.bag.fang=1;
  p.bag.hide=1;
  p.bag.knot=1;
  p.bag.JF_01=1;
  p.bag.manual0=1;
  p.bag.sand=9;
  p.bag.iron=6;

  const res=autoOptimizeGear(p,"JF_01");
  assert.equal(res.changed,true);
  assert.equal(p.equipped.weapon,"fang","应自动装备威力更高的魈牙短剑");
  assert.equal(p.equipped.armor,"hide","应自动装备魈皮护腕");
  assert.equal(p.equipped.charm,"knot","应自动装备松纹剑穗");
  assert.equal(p.equipped.seal,"JF_01","应优先装备破招所需的地阴火术");
  assert.equal(p.equipped.manual,"manual0","应自动装备已习得功法");
  assert.equal(p.forge,2,"9份砺剑砂应自动祭炼2重，余1砂");
  assert.equal(p.bag.sand,1);
  assert.equal(p.sealRanks.JF_01,3,"6块精铁应自动精炼禁法2重至3重");
  assert.equal(p.bag.iron,0);
});
