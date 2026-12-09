import test from "node:test";
import assert from "node:assert/strict";
import {ChapterAutoplay} from "../js/world/ChapterAutoplay.js";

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
