import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {MangcangBattle} from "../js/world/MangcangBattle.js";
import {extendCampaign} from "../js/world/Expedition.js";
import {combatCue} from "../js/world/ChapterPerformance.js";
import {LiveCast,milliseconds} from "../js/world/LiveCast.js";

const cfg=extendCampaign(JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json",import.meta.url),"utf8")));

function at(game,ms){game.tick((ms-milliseconds(game.time))/1000);}
function join(game,key,manual="manual1"){
  game.command(key,"1",key);
  const p=game.profiles.get(key);
  p.bag[manual]=1;p.equipped.manual=manual;
}
function battle(prepare,preview=2000){
  const game=new MangcangBattle(cfg,74);
  Object.assign(game.leader,{xp:1080,realm:1,thunderSeal:true});
  game.leader.bag.manual1=1;game.leader.equipped.manual="manual1";
  prepare?.(game);
  game.configureLive(true,preview,800);
  game.advance();
  game.nextSlam=11.6;
  game.nextStrike=Infinity;
  return game;
}

test("直播裁决采用 8.000 含、12.400 不含，宽限内气血不提前扣除",()=>{
  const cases=[
    [7999,"号令集火","hit"],[8000,"已提交","counter"],[11950,"已提交","counter"],
    [12399,"已提交","counter"],[12400,"上一招已截止","hit"]
  ];
  for(const [received,reply,kind] of cases){
    const game=battle();
    at(game,received);
    assert.match(game.command(game.host,"集火"),new RegExp(reply),String(received));
    if(received<12400){
      assert.equal(game.enemyImpact,null);
      at(game,12399);
      assert.equal(combatCue(game).phase,"grace");
      assert.equal(game.hp,100);
      at(game,12400);
    }
    const impact=game.enemyImpact;
    assert.equal(impact.kind,kind);
    assert.equal(game.hp,kind==="counter"?100:100-game.rules.hit);
    assert.equal(game.liveCast,null);
    at(game,12500);
    assert.strictEqual(game.enemyImpact,impact);
  }
});

test("封口取接入序号最小者，已接入的宽限指令可在 12.500 批量裁决",()=>{
  const move={action:"集火",tech:"manual1"};
  const keys=new Set(["a","b"]);
  const window=new LiveCast({id:"ciyun",move,impact:11600,timing:{preview:2000,grace:800},eligible:keys,qualified:keys});
  const packet=(key,sequence,receivedAt)=>({key,action:"集火",sequence,receivedAt});
  assert.equal(window.submit(packet("b",82,11950)),"queued");
  assert.equal(window.submit(packet("a",81,11950)),"queued");
  assert.equal(window.submit(packet("b",83,12000)),"duplicate");
  assert.equal(window.submit({...packet("a",80,12500),clientTime:10000}),"outside");
  assert.equal(window.seal(12399),null);
  const result=window.seal(12500);
  assert.deepEqual(result.orders.map(o=>[o.key,o.sequence]),[["a",81],["b",82]]);
  assert.equal(window.seal(12501),null);
  assert.equal(window.submit(packet("a",84,12000)),"outside");
});

test("预告首刻冻结功法与身份，正确词不消耗普通集火调息",()=>{
  const game=battle(g=>{join(g,"前席","manual0");join(g,"援甲");join(g,"援乙");});
  at(game,8000);
  assert.equal(combatCue(game).phase,"preview");
  assert.match(game.command("前席","集火"),/第 50 关.*驭剑千里/);
  join(game,"迟到者");
  assert.match(game.command("迟到者","集火"),/下一次起手/);
  game.focusAt=30;
  assert.match(game.command("援甲","集火"),/已提交/);
  assert.match(game.command("援乙","集火"),/已提交/);
  assert.match(game.command("援乙","集火"),/已提交/);
  assert.equal(game.focusUntil,0);
  assert.equal(game.roster.get("援乙").contributions,0);
  at(game,12400);
  assert.match(game.liveVerdict.text,/援甲破去.*援乙协破/);
  assert.equal(game.roster.get("援甲").contributions,1);
  assert.equal(game.roster.get("援乙").contributions,1);
  assert.equal(game.roster.get("迟到者").contributions,0);
});

test("宽预告只在下一战应用新配置，后续窗口在上一招裁决之后打开",()=>{
  const game=battle(undefined,5000);
  at(game,5000);
  const first=game.liveCast;
  assert.equal(first.opens,5000);
  game.configureLive(true,1000,0);
  assert.deepEqual(game.liveTiming,{preview:5000,grace:800});
  at(game,12400);
  assert.equal(game.liveCast,null);
  assert.ok(milliseconds(game.nextSlam)-1600-5000>first.closes);
  at(game,milliseconds(game.nextSlam)-1600-5000);
  assert.notEqual(game.liveCast.id,first.id);
  assert.equal(game.liveCast.closes-game.liveCast.impact,800);
  game.prepare(74);game.advance();
  assert.deepEqual(game.liveTiming,{preview:1000,grace:0});
  assert.equal(game.liveCast,null);
  assert.equal(game.liveVerdict,null);
});

test("已开始的敌招在截止前保留收尾，防线失守时不触发胜利",()=>{
  for(const hp of [100,1]){
    const game=battle();
    at(game,7999);
    assert.equal(game.command(game.host,"集火"),"领剑人号令集火");
    game.foes[0].hp=19;game.nextStrike=8;game.hp=hp;
    at(game,8000);
    assert.equal(game.pendingFinisher,true);
    assert.equal(game.finisher,0);
    at(game,11999);
    assert.equal(game.finisher,0);
    assert.equal(game.hp,hp);
    at(game,12400);
    assert.equal(game.enemyImpact.kind,"hit");
    if(hp>1)assert.ok(game.finisher>game.time);
    else{
      assert.equal(game.phase,"failed");
      assert.equal(game.finisher,0);
      assert.equal(game.lockedRoster,null);
      game.advance();
      assert.equal(game.pendingFinisher,false);
    }
  }
});

test("基础护法无需功法，零宽限在名义落点裁决",()=>{
  const game=new MangcangBattle(cfg,2);
  Object.assign(game.leader,{xp:30,thunderSeal:true});
  game.configureLive(true,2000,0);game.advance();game.nextStrike=Infinity;
  at(game,400);
  assert.equal(combatCue(game).action,"护法");
  assert.match(game.command(game.host,"护法"),/已提交/);
  at(game,4000);
  assert.equal(game.enemyImpact.kind,"counter");
  assert.equal(game.hp,100);
  assert.equal(game.shield,0);
});

test("已亮出的精英敌招保留施法者到截止，裁决后恢复击杀",()=>{
  const game=new MangcangBattle(cfg,54);
  Object.assign(game.leader,{xp:1080,realm:1,thunderSeal:true});
  game.leader.bag.manual1=1;game.leader.equipped.manual="manual1";
  game.configureLive(true,2000,800);game.advance();game.nextStrike=Infinity;
  at(game,1400);
  const caster=game.attackCaster;
  assert.equal(game.liveCast.source,caster);
  caster.hp=1;game.nextStrike=1.5;
  at(game,1500);
  assert.equal(caster.hp,1);
  assert.ok(game.foes.includes(caster));
  assert.match(game.command(game.host,game.stage.foe.action),/已提交/);
  game.nextStrike=5.8;
  at(game,5800);
  assert.equal(game.enemyImpact.kind,"counter");
  assert.equal(game.foes.includes(caster),false);
});
