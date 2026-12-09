import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {MangcangBattle} from "../js/world/MangcangBattle.js";
import {extendCampaign} from "../js/world/Expedition.js";

const config=extendCampaign(JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json",import.meta.url),"utf8")));
function room(now){
  const game=new MangcangBattle(config,74,now);
  Object.assign(game.leader,{xp:1080,realm:1,thunderSeal:true});
  return game;
}

function fill(game){
  for(let i=1;i<=8;i++)game.command("剑客"+i,"1","s"+i);
}
function learn(game,key){
  const profile=game.profiles.get(key);
  profile.bag.manual1=1;profile.equipped.manual="manual1";
}
function warning(game){
  game.nextStrike=99;
  game.tick(game.nextSlam-game.time-1.5);
  assert.ok(game.warning>0);
}

test("第八、九位同名且身份不同，100位援阵保持排位，重复1复用身份",()=>{
  const game=room();
  for(let i=1;i<8;i++)game.command("剑客"+i,"1","s"+i);
  assert.match(game.command("松间客","1","a"),/剑位 8/);
  assert.match(game.command("松间客","1","b"),/援阵 1/);
  assert.match(game.command("松间客","1","a"),/已登记/);
  for(let i=2;i<=100;i++)game.command("援阵客"+i,"1","q"+i);
  assert.equal(game.members.size,8);
  assert.equal(game.roster.support.size,100);
  assert.equal(game.roster.status(game.roster.get("q100")),"援阵 100 / 100");
  assert.notEqual(game.profiles.get("a"),game.profiles.get("b"));
  game.advance();game.tick(.71);
  assert.equal(game.shots.length,9);
});

test("两位援阵同窗各记一次，敌招只打断一次，后入阵与错配不能协破",()=>{
  const game=room();fill(game);
  for(const key of ["a","b","wrong"])game.command(key,"1",key);
  learn(game,"a");learn(game,"b");
  game.advance();warning(game);
  game.command("新人","1","late");learn(game,"late");
  assert.match(game.command("新人","集火","late"),/下一次起手/);
  assert.equal(game.roster.get("late").contributions,0);
  assert.match(game.command("先行","集火","a"),/破去/);
  const impact=game.enemyImpact,until=game.nextSlam;
  assert.match(game.command("后至","集火","b"),/协破/);
  assert.match(game.command("wrong","集火","wrong"),/驭剑千里/);
  for(let i=0;i<5;i++)assert.match(game.command("后至","集火","b"),/已记录/);
  assert.strictEqual(game.enemyImpact,impact);
  assert.equal(game.nextSlam,until);
  assert.equal(game.roster.get("a").contributions,1);
  assert.equal(game.roster.get("b").contributions,1);
  assert.equal(game.roster.get("wrong").contributions,0);
  game.tick(1.6);
  assert.equal(game.hp,100);
});

test("离席不即时换位，收尾锁个人资格，离线贡献入账并按顺序补位",()=>{
  let now=0;
  const game=room(()=>now);fill(game);
  for(const key of ["a","b","idle"])game.command(key,"1",key);
  game.advance();game.tick(.08);
  game.command("a","护法","a");
  for(let i=0;i<10;i++)assert.match(game.command("b","护法","b"),/调息/);
  game.command("idle","小心心","idle");
  assert.equal(game.roster.get("b").contributions,0);
  assert.equal(game.roster.get("idle").contributions,0);
  game.presence("s1","剑客1","leave");
  game.presence("s2","剑客2","disconnect");
  now=59000;
  assert.match(game.presence("s2","改名剑客","reconnect"),/剑位 2/);
  game.presence("a","a","disconnect");
  assert.equal(game.roster.get("a").seat,0);
  assert.equal(game.members.size,8);

  game.foes[0].hp=18;
  game.command(game.host,"集火");
  game.tick(.7);
  assert.ok(game.finisher);
  assert.match(game.command("迟到","1","late"),/候下一战/);
  assert.equal(game.lockedRoster.some(p=>p.key==="late"),false);
  assert.equal(game.lockedRoster.find(p=>p.key==="s1").eligible,true);
  assert.equal(game.lockedRoster.find(p=>p.key==="a").eligible,true);
  assert.equal(game.lockedRoster.find(p=>p.key==="idle").eligible,false);
  game.presence("s3","剑客3","disconnect");now+=60000;
  game.tick(1.7);game.choose(game.choices[0]);game.advance();
  assert.equal(game.roster.get("s3"),undefined);
  assert.equal(game.roster.get("b").seat,1);
  assert.equal(game.roster.get("idle").seat,3);
  assert.equal(game.roster.get("late").seat,0);
  assert.equal(game.roster.get("late").contributions,0);
});

test("失败后重试清掉当场贡献，行囊与房间进度保留",()=>{
  const game=room();fill(game);
  game.command("援阵","1","a");learn(game,"a");
  game.advance();warning(game);
  assert.match(game.command("援阵","集火","a"),/破去/);
  game.hurt(200);
  assert.equal(game.phase,"failed");
  assert.equal(game.lockedRoster,null);
  assert.equal(game.completed,74);
  game.advance();
  assert.equal(game.roster.get("a").contributions,0);
  assert.equal(game.profiles.get("a").equipped.manual,"manual1");
});
