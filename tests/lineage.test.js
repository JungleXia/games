import test from "node:test";
import assert from "node:assert/strict";
import {routes,goods,masteryRank,pageFloors,encounters} from "../js/world/Lineage.js";
import {newCultivator,reward,equip,stats} from "../js/world/SwordCultivator.js";
import {extendCampaign,floorRules} from "../js/world/Expedition.js";
import {useSupply} from "../js/world/ChapterSupplies.js";

test("千关胜利结算逐一兑现师承、敌宝、丹材和独立残页",()=>{
  const p=newCultivator("剑客"),stages=extendCampaign({stages:[{},{},{}]}).stages;
  for(let n=1;n<=1000;n++){
    const {drops}=reward(p,n-1,true,()=>.99);
    for(const [id,r] of Object.entries({...routes,...goods}))if(r.floor===n){
      assert.equal(stages[n-1].name,encounters[n]);
      assert.ok(drops[id],n+" "+id);
    }
  }
  assert.deepEqual(p.pageFloors,pageFloors);
  assert.equal(reward(p,899,false).drops.pages,undefined);
  assert.equal(p.bag.manual5,1);
  const late=newCultivator("后入阵");reward(late,899,false);
  assert.equal(late.bag.manual5,undefined);
  for(const n of pageFloors.slice(0,-1))reward(late,n-1,false);
  assert.equal(late.bag.manual5,1);
});
test("配剑即时生效，随身告捷才修持，船件与朱果逐份结算",()=>{
  const p=newCultivator("剑客");reward(p,4,true);equip(p,"manual0");
  const initial=stats(p).attack;
  for(let i=0;i<20;i++)reward(p,0,false);
  assert.equal(masteryRank(p,"manual0"),5);assert.ok(stats(p).attack>initial);
  p.bag.S01_2=1;equip(p,"S01_2");const mismatch=stats(p).attack;
  equip(p,"qingfeng");assert.ok(stats(p).attack>mismatch);
  for(const n of [425,450])reward(p,n-1,true);
  assert.equal(useSupply(p,"oar"),false);assert.equal(p.bag.oar,1);
  reward(p,474,true);assert.ok(useSupply(p,"rudder"));assert.equal(p.ships,1);
  assert.equal(useSupply(p,"sail"),false);
  p.bag.fruit=11;for(let i=0;i<10;i++)assert.ok(useSupply(p,"fruit"));
  assert.equal(useSupply(p,"fruit"),false);assert.equal(p.bag.fruit,1);
});
