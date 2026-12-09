import test from "node:test";
import assert from "node:assert/strict";
import {floorRules} from "../js/world/Expedition.js";
import {library,libraryDrops,activeSeal,temper} from "../js/world/SwordLibrary.js";
import {newCultivator,equip} from "../js/world/SwordCultivator.js";
import {MangcangBattle} from "../js/world/MangcangBattle.js";

test("各阶重战可补齐整张剑谱，个人收集跨场保留",()=>{
  const p=newCultivator("青禾");
  for(const s of [25,50,100,225,400,525,725,825,900,950,1000]){
    for(let n=0;n<30;n++){
      const drops={};libraryDrops(p,floorRules(s),drops,()=>.99);
      Object.assign(p.bag,drops);
    }
  }
  for(const [id,item] of Object.entries(library)){
    if(item.slot==="weapon")assert.ok(p.bag[id],item.name);
  }
  assert.equal(Object.values(library).filter(i=>i.slot==="weapon").length,73);
});

test("装备禁法替代本命，九重封顶且精铁扣除正确",()=>{
  const p=newCultivator("青禾");
  Object.assign(p.bag,{S10_01:1,JF_03:1,iron:27});
  equip(p,"S10_01");assert.match(activeSeal(p).name,/上清太乙/);
  equip(p,"JF_03");assert.equal(activeSeal(p).frost,true);
  for(let n=1;n<9;n++)assert.ok(temper(p));
  assert.equal(temper(p),false);assert.equal(p.bag.iron,3);
  assert.ok(activeSeal(p).percent>320);
});

test("寒潮命中后减速，禁法在冷却期内不会重复发动",()=>{
  const g=new MangcangBattle({stages:[{health:1000,foes:1,spawnInterval:1}]});
  g.leader.bag.JF_03=1;equip(g.leader,"JF_03");g.advance();g.tick(.8);
  const foe=g.foes[0],start=foe.z,firstHP=foe.hp;
  assert.equal(foe.slowUntil,3.8);g.tick(1);
  assert.ok(Math.abs(foe.z-start-1.17)<1e-8);
  assert.equal(firstHP-foe.hp,10);
});
