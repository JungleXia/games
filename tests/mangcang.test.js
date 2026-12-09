import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {MangcangBattle} from "../js/world/MangcangBattle.js";
import {RoomArrival} from "../js/world/RoomArrival.js";
import {promote} from "../js/world/Expedition.js";
import {newCultivator,stats,equip,forge,consumePill,reward,levelOf} from "../js/world/SwordCultivator.js";
const config=JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json",import.meta.url),"utf8"));

test("进房去重、密集提示合并，离开后可再次显示",()=>{
  let t=0;
  const log=[],events=new RoomArrival((...args)=>log.push(args),()=>t);
  const send=(id,viewerId)=>events.receive({id,viewerId,name:viewerId});
  assert.equal(send("1","青禾"),true);
  assert.equal(send("1","青禾"),false);
  assert.equal(send("2","青禾"),false);
  for(let i=3;i<9;i++)send(String(i),"同道"+i);
  for(let i=0;i<3;i++){t+=2100;events.tick();}
  assert.deepEqual(log,[["青禾",0],["同道3",0],["同道4",0],["同道5",3]]);
  t=12000;
  assert.equal(send("9","青禾"),true);
});

test("零礼物独播可护猿、引魈转身，英琼终结并解锁重游",()=>{
  const g=new MangcangBattle(config);
  for(let i=0;i<3;i++){
    assert.equal(g.index,i);
    g.advance();
    if(i===2){
      assert.equal(g.phase,"trial");
      while(g.phase==="trial"){
        if(g.trialClock<.7)g.command(g.host,"护法");
        g.tick(.05);
      }
      assert.equal(g.phase,"promoting");promote(g.leader,g.trial);
      g.prepare(i);g.advance();
    }
    for(let n=0;n<2200 && g.phase==="fight";n++){
      if(g.warning)g.command(g.host,"护法");
      if(i===2 && g.foes[0]?.hp<=18)g.command(g.host,"集火");
      g.tick(.05);
    }
    assert.equal(g.phase,"won");
    if(i===1)assert.equal(g.crossing,1);
    if(i===2)assert.ok(g.finisher);
    reward(g.leader,i,true);
    if(g.choices.length)g.choose(g.choices[0]);
    g.advance();
  }
  assert.equal(g.phase,"book");
  assert.equal(new MangcangBattle(config,g.completed).phase,"book");
});

test("弹幕成员占独立席位，援护有冷却，失守只重试当前关",()=>{
  const g=new MangcangBattle(config,2);
  g.leader.xp=30;g.leader.thunderSeal=true;
  g.command("松风","1");g.command("松风","1");
  assert.equal(g.members.size,1);
  g.profiles.get("松风").path="阵修";
  g.advance();
  g.command("松风","护法");
  assert.equal(g.shield,26);
  assert.match(g.command("松风","护法"),/调息/);
  for(let i=0;i<1000 && g.phase==="fight";i++)g.tick(.05);
  assert.equal(g.phase,"failed");
  g.advance();assert.equal(g.index,2);assert.equal(g.completed,2);
});

test("首斩保底、重复装备折砂、装备祭炼与修为产生实战属性",()=>{
  const p=newCultivator("领剑人"),base=stats(p).attack;
  const first=reward(p,2,true,()=>.2);
  assert.deepEqual(first.drops,{sand:5,fang:1,pill:1});
  assert.equal(p.seenZiying,true);
  assert.equal(levelOf(p),2);
  assert.equal(equip(p,"hide"),false);
  assert.equal(equip(p,"fang"),true);
  assert.ok(stats(p).attack>base);
  assert.equal(forge(p),true);
  assert.equal(forge(p),false);
  assert.equal(p.bag.sand,1);
  assert.deepEqual(reward(p,2,false,()=>.9).drops,{sand:4});
  assert.equal(reward(p,2,false,()=>.2).drops.hide,1);
  assert.equal(reward(p,2,false,()=>.6).drops.knot,1);
  assert.equal(consumePill(p),true);
});
