import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { Pilgrimage } from "../js/world/Pilgrimage.js";
const read = path => JSON.parse(readFileSync(new URL(path,import.meta.url),"utf8"));
const config = read("../Shushan/Assets/Resources/emei.json");
const rules = read("../data/bosses.json").find(entry=>entry.id==="boss-0");

function fight() {
  const run = new Pilgrimage(config,rules);
  run.command("集火");
  assert.equal(run.enemy,config.bossHp);
  for(let i=0;i<180;i++) run.tick(.02,0,-1);
  assert.equal(run.phase,"duel");
  // Strafe across each projected impact point while holding the attack.
  for(let i=0;i<2000 && run.phase==="duel";i++) {
    run.command("集火");
    run.tick(.02,run.x>=10?-1:run.x<=-10?1:Math.floor(i/28)%2?-1:1,0);
  }
  assert.equal(run.phase,"trial");
  return run;
}

test("慈云山门可从出生点御剑、伏妖、护法并结算或重试",()=>{
  const run=fight();
  for(let i=0;i<500 && run.phase==="trial";i++) {
    if(run.clock<.6) run.command("护法");
    run.tick(.02,0,0);
  }
  assert.equal(run.phase,"clear");
  assert.equal(run.strikes,3);
  assert.equal(new Pilgrimage(config,rules,true).phase,"clear");
  run.command("retry");
  assert.equal(run.phase,"approach");
  assert.equal(run.rewarded,true);
  for(let i=0;i<180;i++) run.tick(.02,0,-1);
  run.command("集火");
  assert.equal(run.enemy,config.bossHp-Math.round(config.hit*config.rewardMultiplier));
});

test("未护法耗尽气血，重试恢复首领和角色状态",()=>{
  const run=fight();
  for(let i=0;i<500;i++) run.tick(.02,0,0);
  assert.equal(run.phase,"fallen");
  run.command("retry");
  assert.equal(run.hp,100);
  assert.equal(run.enemy,config.bossHp);
  assert.equal(run.z,config.spawnZ);
});
