import test from "node:test";
import assert from "node:assert/strict";
import {floorRules,gates,realms,trialFor,requirement,promote,pillCosts,extendCampaign} from "../js/world/Expedition.js";
import {newCultivator,reward} from "../js/world/SwordCultivator.js";
import {MangcangBattle} from "../js/world/MangcangBattle.js";

test("千关成长、前置保底与晋境在最差掉率下仍能推进",()=>{
  const p=newCultivator("领剑人");
  let lastHp=0,lastLevel=0;
  for(let s=1;s<=1000;s++){
    const r=floorRules(s);
    assert.ok(r.level>=lastLevel);lastLevel=r.level;
    if(r.boss && s>=25){assert.ok(r.hp>lastHp);lastHp=r.hp;}
    let attempts=0;
    while(p.xp<30*(r.level-1)**2){
      assert.ok(s>1 && attempts++<20,"修为可通过前关补足 "+s);
      reward(p,s-2,false,()=>.999);
    }
    if(s===3 || gates.slice(1).includes(s)){
      assert.ok(requirement(p,r));const trial=trialFor(p,r);
      assert.ok(promote(p,trial),"丹药保底 "+s);
    }
    assert.equal(requirement(p,r),"","准入 "+s);
    reward(p,s-1,true,()=>.999);
  }
  assert.equal(realms[p.realm],"大乘");
  assert.ok(p.bag.shard>=4);
});

test("修为、丹药、护雷任一不足不得越境，失败清除局内加成",()=>{
  const g=new MangcangBattle(extendCampaign({stages:[{},{},{}]}),25);
  g.leader.thunderSeal=true;
  g.advance();assert.equal(g.phase,"ready");
  g.leader.xp=1000;g.advance();assert.equal(g.phase,"ready");
  g.leader.bag.dan0=pillCosts[0];g.boons=["锋鸣"];g.advance();
  assert.equal(g.phase,"trial");g.tick(2.1);
  assert.equal(g.phase,"failed");assert.equal(g.leader.bag.dan0,1);
  assert.deepEqual(g.boons,[]);
  g.advance();g.advance();
  for(let i=0;i<3;i++){g.tick(1.3);g.command(g.host,"护法");g.tick(.8);}
  assert.equal(g.phase,"promoting");assert.ok(promote(g.leader,g.trial));
  assert.equal(promote(g.leader,g.trial),false);
});
