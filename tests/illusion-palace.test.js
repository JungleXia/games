import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MangcangBattle } from "../js/world/MangcangBattle.js";
import { extendCampaign } from "../js/world/Expedition.js";
import { combatCue } from "../js/world/ChapterPerformance.js";
import { palaceFeedback } from "../js/world/IllusionPalace.js";
import { reward } from "../js/world/SwordCultivator.js";

const config = extendCampaign(JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json", import.meta.url), "utf8")));

function setupPalace(index, realm, xp, prepare) {
  const game = new MangcangBattle(config, index);
  Object.assign(game.leader, { realm, xp, thunderSeal: true });
  prepare?.(game);
  game.advance();
  game.tick(0.05);
  return game;
}

test("第525关火门镇将与第600关太阴阵灵：破招、阵眼收尾并得身剑合一与太阴元象幡", () => {
  const g525 = setupPalace(524, 5, 16000, g => {
    g.leader.bag.manual2 = 1;
    g.leader.equipped.manual = "manual2";
  });
  assert.equal(g525.palaceKind, "fireGate");
  g525.nextStrike = Infinity;
  g525.tick(g525.nextSlam - g525.time - 0.6);
  assert.match(g525.command(g525.host, "护法"), /破去/);
  assert.match(palaceFeedback(g525), /随心现化分光化焰/);
  g525.foes[0].hp = 18;
  g525.tick(1.0);
  g525.tick(0.5);
  assert.equal(combatCue(g525).prompt, "集火破门");
  assert.match(g525.command(g525.host, "集火"), /集火破门/);
  g525.tick(1.7);
  assert.equal(g525.phase, "won");
  const r525 = reward(g525.leader, 524, true, () => 0.99);
  assert.equal(r525.drops.manual3, 1);
  assert.equal(r525.drops.JF_09, 1);

  const g600 = setupPalace(599, 5, 20000, g => {
    g.leader.bag.JF_10 = 1;
    g.leader.equipped.seal = "JF_10";
  });
  assert.equal(g600.palaceKind, "taiyin");
  g600.nextStrike = Infinity;
  g600.tick(g600.nextSlam - g600.time - 0.6);
  assert.match(g600.command(g600.host, "集火"), /破去/);
  assert.match(palaceFeedback(g600), /雷网劈开太阴落潮/);
  const r600 = reward(g600.leader, 599, true, () => 0.99);
  assert.equal(r600.drops.treasure3, 1);
  assert.equal(r600.drops.pages, 1);
});

test("第700关灯前魔影与第800关太乙雷灵：护灯揭符、收尾奖励与失败重试复位", () => {
  const g700 = setupPalace(699, 5, 24000, g => {
    g.leader.bag.JF_13 = 1;
    g.leader.equipped.seal = "JF_13";
  });
  assert.equal(g700.palaceKind, "lotusLamp");
  g700.nextStrike = Infinity;
  g700.tick(g700.nextSlam - g700.time - 0.6);
  assert.match(g700.command(g700.host, "集火"), /破去/);
  assert.match(palaceFeedback(g700), /斩仙煞禁断绝灯影续命/);
  const r700 = reward(g700.leader, 699, true, () => 0.99);
  assert.equal(r700.drops.treasure5, 1);
  assert.equal(r700.drops.pages, 1);

  const g800 = setupPalace(799, 6, 30000, g => {
    g.leader.bag.JF_12 = 1;
    g.leader.equipped.seal = "JF_12";
  });
  assert.equal(g800.palaceKind, "thunderSpirit");
  g800.nextStrike = Infinity;
  g800.tick(g800.nextSlam - g800.time - 0.6);
  assert.match(g800.command(g800.host, "集火"), /破去/);
  assert.match(palaceFeedback(g800), /煅金诀击碎太乙雷符/);
  g800.foes[0].hp = 18;
  g800.tick(1.0);
  assert.match(g800.command(g800.host, "集火"), /等待阵眼显现/);
  g800.tick(0.5);
  assert.equal(combatCue(g800).prompt, "集火揭符");
  assert.match(g800.command(g800.host, "集火"), /集火揭符/);
  g800.tick(1.7);
  assert.equal(g800.phase, "won");
  const r800 = reward(g800.leader, 799, true, () => 0.99);
  assert.equal(r800.drops.treasure6, 1);
  assert.equal(r800.drops.pages, 1);

  // 失败重试复位校验
  const fail = setupPalace(799, 6, 30000, g => {
    g.leader.bag.JF_12 = 1;
    g.leader.equipped.seal = "JF_12";
  });
  fail.nextStrike = Infinity;
  fail.hp = 5;
  fail.tick(fail.nextSlam - fail.time - 0.4);
  fail.foes[0].hp = 18;
  fail.tick(0.5);
  assert.equal(fail.phase, "failed");
  fail.advance();
  assert.equal(fail.phase, "ready");
  assert.equal(fail.palaceLockAt, null);
});
