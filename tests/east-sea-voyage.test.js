import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MangcangBattle } from "../js/world/MangcangBattle.js";
import { extendCampaign } from "../js/world/Expedition.js";
import { combatCue } from "../js/world/ChapterPerformance.js";
import { eastSeaFeedback } from "../js/world/EastSeaVoyage.js";
import { reward } from "../js/world/SwordCultivator.js";
import { useSupply } from "../js/world/ChapterSupplies.js";
import { autoOptimizeGear } from "../js/world/ChapterAutoplay.js";

const config = extendCampaign(JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json", import.meta.url), "utf8")));

function setupEastSea(index, prepare) {
  const game = new MangcangBattle(config, index);
  Object.assign(game.leader, { realm: 4, xp: 10000, thunderSeal: true });
  prepare?.(game);
  game.advance();
  game.tick(0.05);
  return game;
}

test("第400关海蛇王：小衍神数破翻潮贯阵，烟罗锁潮后集火破潮并得太乙五烟罗", () => {
  const game = setupEastSea(399, g => {
    g.leader.bag.manual7 = 1;
    g.leader.equipped.manual = "manual7";
  });
  assert.equal(game.stage.name, "东海·海蛇王");
  assert.equal(game.eastSeaKind, "seaKing");

  game.nextStrike = Infinity;
  game.tick(game.nextSlam - game.time - 0.7);
  assert.equal(combatCue(game).move, "翻潮贯阵");
  assert.equal(combatCue(game).action, "护法");
  assert.match(game.command(game.host, "护法"), /破去/);
  assert.match(eastSeaFeedback(game), /小衍神数化开翻潮贯阵/);

  game.foes[0].hp = 18;
  game.tick(1.0);
  assert.match(game.command(game.host, "集火"), /等待镇海锁潮/);
  game.tick(0.5);
  assert.equal(game.eastSeaFinishReady, true);
  assert.equal(combatCue(game).prompt, "集火破潮");
  assert.match(game.command(game.host, "集火"), /集火破潮/);
  game.tick(1.7);
  assert.equal(game.phase, "won");

  const { drops } = reward(game.leader, 399, true, () => 0.99);
  assert.equal(drops.treasure13, 1);
  assert.equal(drops.treasure19, 1);
});

test("第425/450/475关三船件独立取得：缺件不得合装，橹帆舵齐备后自动合装渡海飞船", () => {
  // 第425关：大风橹
  const g425 = setupEastSea(424, g => {
    g.leader.bag.manual1 = 1;
    g.leader.equipped.manual = "manual1";
  });
  assert.equal(g425.eastSeaKind, "oar");
  g425.nextStrike = Infinity;
  g425.tick(g425.nextSlam - g425.time - 0.6);
  assert.match(g425.command(g425.host, "护法"), /破去/);
  assert.match(eastSeaFeedback(g425), /驭剑千里截断针雨/);
  g425.foes[0].hp = 18;
  g425.tick(1.0);
  g425.tick(0.5);
  assert.equal(combatCue(g425).prompt, "集火夺橹");
  assert.match(g425.command(g425.host, "集火"), /集火夺橹/);
  g425.tick(1.7);
  assert.equal(g425.phase, "won");
  const r425 = reward(g425.leader, 424, true, () => 0.99);
  assert.equal(r425.drops.oar, 1);
  assert.equal(useSupply(g425.leader, "oar"), false, "仅得大风橹缺帆与舵不得合装");

  // 第450关：巽风帆
  const g450 = setupEastSea(449, g => {
    g.leader.bag.oar = 1;
    g.leader.bag.JF_08 = 1;
    g.leader.equipped.seal = "JF_08";
  });
  assert.equal(g450.eastSeaKind, "sail");
  g450.nextStrike = Infinity;
  g450.tick(g450.nextSlam - g450.time - 0.6);
  assert.match(g450.command(g450.host, "集火"), /破去/);
  assert.match(eastSeaFeedback(g450), /青城剑禁破开玄甲/);
  const r450 = reward(g450.leader, 449, true, () => 0.99);
  assert.equal(r450.drops.sail, 1);
  assert.equal(useSupply(g450.leader, "sail"), false, "缺灵遁舵仍不得合装");

  // 第475关：灵遁舵 -> 三件齐备自动合装飞船
  const g475 = setupEastSea(474, g => {
    g.leader.bag.oar = 1;
    g.leader.bag.sail = 1;
    g.leader.bag.manual6 = 1;
    g.leader.equipped.manual = "manual6";
  });
  assert.equal(g475.eastSeaKind, "rudder");
  g475.nextStrike = Infinity;
  g475.tick(g475.nextSlam - g475.time - 0.6);
  assert.match(g475.command(g475.host, "集火"), /破去/);
  assert.match(eastSeaFeedback(g475), /二心神功截断潮头/);
  const r475 = reward(g475.leader, 474, true, () => 0.99);
  assert.equal(r475.drops.rudder, 1);

  const opt = autoOptimizeGear(g475.leader);
  assert.equal(opt.changed, true);
  assert.equal(g475.leader.ships, 1, "橹帆舵三件齐备应自动合装1艘渡海飞船");
  assert.equal(g475.leader.bag.oar, 0);
  assert.equal(g475.leader.bag.sail, 0);
  assert.equal(g475.leader.bag.rudder, 0);
});

test("东海首领战起手中防线归零仍判负，原关重试复位锁潮状态", () => {
  const game = setupEastSea(474, g => {
    g.leader.bag.manual6 = 1;
    g.leader.equipped.manual = "manual6";
  });
  game.nextStrike = Infinity;
  game.hp = 5;
  game.tick(game.nextSlam - game.time - 0.4);
  assert.ok(game.warning > 0);
  game.foes[0].hp = 18;
  game.tick(0.5);
  assert.equal(game.phase, "failed");

  game.advance();
  assert.equal(game.phase, "ready");
  assert.equal(game.eastSeaLockAt, null);
  assert.equal(game.hp, 100);
});
