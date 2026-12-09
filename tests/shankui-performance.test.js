import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {MangcangBattle} from "../js/world/MangcangBattle.js";
import {combatCue} from "../js/world/ChapterPerformance.js";
import {shankuiLanding,shankuiLandingZ,shankuiMotion,shankuiSwordTime} from "../js/world/ShankuiPerformance.js";

const config=JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json",import.meta.url),"utf8"));

test("山魈回扑与落地在同一地面位置衔接，回位贴回原站位",()=>{
  const game={index:2,phase:"fight",warning:1.6,time:4,finisher:0};
  const foe={z:-5,hp:100};
  assert.equal(shankuiMotion(game,foe).pose,"brace");
  game.warning=.37;
  const spring=shankuiMotion(game,foe);
  assert.equal(spring.pose,"spring");
  game.warning=.0001;
  const leap=shankuiMotion(game,foe);
  assert.ok(leap.z>shankuiLandingZ-.004 && leap.y<.004);
  game.warning=0;
  game.enemyImpact={at:4,kind:"hit",hpLost:24};
  const landing=shankuiMotion(game,foe);
  assert.deepEqual([landing.pose,landing.z,landing.y],[3,shankuiLandingZ,0]);
  game.time=4.6;
  assert.equal(shankuiMotion(game,foe).pose,"recover");
  game.time=4.73;
  assert.equal(shankuiMotion(game,foe).z,foe.z);
});

test("已有扑击预警优先显示护法，预警结束后显示露背与集火",()=>{
  const foe={boss:true,z:-5,hp:18};
  const game={index:2,phase:"fight",warning:.75,time:5,finisher:0,foes:[foe],stage:{}};
  assert.equal(combatCue(game).action,"护法");
  assert.equal(shankuiMotion(game,foe).pose,"brace");
  game.warning=0;
  assert.equal(combatCue(game).action,"集火");
  assert.equal(shankuiMotion(game,foe).pose,"back");
  game.finisher=game.time+1.6;
  game.time+=shankuiSwordTime-.03;
  assert.equal(shankuiMotion(game,foe).squash,1);
  game.time+=.1;
  assert.ok(shankuiMotion(game,foe).squash<1);
});

test("落地反馈使用回扑的实际扣血，整好耗尽护盾也可判全挡",()=>{
  for(const [shield,result,hpLost] of [[0,"hit",24],[20,"absorb",4],[24,"block",0]]){
    const game=new MangcangBattle(config);
    game.leader.xp=30;game.leader.thunderSeal=true;
    game.prepare(2);
    game.advance();
    game.shield=shield;
    game.time=3.98;
    game.tick(.04);
    assert.equal(game.enemyImpact.hpLost,hpLost);
    assert.equal(shankuiLanding(game).result,result);
    assert.equal(game.hp,100-hpLost);
  }
});
