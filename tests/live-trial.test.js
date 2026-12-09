import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {MangcangBattle} from "../js/world/MangcangBattle.js";
import {extendCampaign,promote} from "../js/world/Expedition.js";
import {LiveCast,milliseconds} from "../js/world/LiveCast.js";
import {combatCue} from "../js/world/ChapterPerformance.js";

const config=extendCampaign(JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json",import.meta.url),"utf8")));
function trial(floor=26){
  const game=new MangcangBattle(config,floor-1);
  Object.assign(game.leader,{xp:480,thunderSeal:floor===26});
  if(floor===26)game.leader.bag.dan0=2;
  game.command("松间客","1");
  game.configureLive(true,2000,800);
  game.advance();
  assert.equal(game.phase,"trial");
  return game;
}
function at(game,ms){game.tick((ms-milliseconds(game.time))/1000);}

test("直播护雷窗为一秒起手，11.799可护、11.800截止",()=>{
  const roster=new Set(["viewer"]);
  for(const [receivedAt,expected] of [[11799,"queued"],[11800,"outside"]]){
    const cast=new LiveCast({id:"trial",move:{action:"护法"},impact:11000,
      timing:{preview:2000,grace:800},eligible:roster,qualified:roster,windupMs:1000});
    assert.equal(cast.windup,10000);
    assert.equal(cast.opens,8000);
    assert.equal(cast.view(11000).phase,"grace");
    assert.equal(cast.submit({key:"viewer",action:"护法",receivedAt,sequence:1}),expected);
    assert.equal(cast.seal(11800).orders.length,expected==="queued"?1:0);
  }
});

test("筑基逐重预告并只在封口时通过，最终确认只扣一份丹",()=>{
  const game=trial();
  for(let round=1;round<=3;round++){
    const cast=game.liveCast;
    assert.equal(combatCue(game).phase,"preview");
    assert.equal(combatCue(game).move,"第 "+round+" 重天雷");
    assert.equal(game.command(game.host,"小心心"),"渡劫中只接受「护法」");
    assert.equal(game.liveCast.orders.size,0);
    at(game,cast.closes-1);
    assert.equal(combatCue(game).phase,"grace");
    assert.match(game.command("松间客","护法"),/已提交/);
    assert.match(game.command("松间客","护法"),/已提交/);
    assert.equal(cast.orders.size,1);
    assert.equal(game.strikes,round-1);
    assert.equal(game.leader.bag.dan0,2);
    at(game,cast.closes);
    assert.equal(game.strikes,round);
    assert.equal(game.liveCast,null);
    assert.equal(game.leader.bag.dan0,2);
    if(round<3){
      game.tick(.001);
      assert.notEqual(game.liveCast.id,cast.id);
      assert.ok(game.liveCast.opens>cast.closes);
      assert.equal(game.liveCast.orders.size,0);
    }
  }
  assert.equal(game.phase,"promoting");
  assert.equal(promote(game.leader,game.trial),true);
  assert.equal(promote(game.leader,game.trial),false);
  assert.equal(game.leader.realm,1);
  assert.equal(game.leader.bag.dan0,1);
});

test("漏第二重时保留丹药和修为，整队重试从第一重开始",()=>{
  const game=trial();
  game.command(game.host,"护法");
  at(game,game.liveCast.closes);
  game.tick(.001);
  const second=game.liveCast.id;
  at(game,game.liveCast.closes);
  assert.equal(game.phase,"failed");
  assert.match(game.notice,/第 2 重.*未扣丹药/);
  assert.equal(game.leader.bag.dan0,2);
  assert.equal(game.leader.realm,undefined);
  game.advance();game.advance();
  assert.equal(game.phase,"trial");
  assert.equal(game.strikes,0);
  assert.notEqual(game.liveCast.id,second);
});

test("三重雷印沿用直播护法窗，无丹药也能确认初次试雷",()=>{
  const game=trial(3);
  for(let i=0;i<3;i++){
    assert.match(game.command(game.host,"护法"),/已提交/);
    at(game,game.liveCast.closes);
    if(i<2)game.tick(.001);
  }
  assert.equal(game.phase,"promoting");
  assert.equal(promote(game.leader,game.trial),true);
  assert.equal(game.leader.thunderSeal,true);
  assert.equal(game.leader.bag.dan0,undefined);
});
