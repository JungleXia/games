import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MangcangBattle } from "../js/world/MangcangBattle.js";
import { extendCampaign } from "../js/world/Expedition.js";
import { combatCue } from "../js/world/ChapterPerformance.js";
import { northSeaFeedback } from "../js/world/NorthSeaFinale.js";
import { reward } from "../js/world/SwordCultivator.js";

const config = extendCampaign(JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json", import.meta.url), "utf8")));

function setupFinale(index, prepare) {
  const game = new MangcangBattle(config, index);
  Object.assign(game.leader, { realm: 7, xp: 35000, thunderSeal: true });
  prepare?.(game);
  game.advance();
  game.tick(0.05);
  return game;
}

test("第825关紫青试剑：随心现化接双剑交错试阵，合璧收尾并释读太乙雷经", () => {
  const game = setupFinale(824, g => {
    g.leader.bag.manual2 = 1;
    g.leader.equipped.manual = "manual2";
  });
  assert.equal(game.stage.name, "北海·紫青试剑");
  assert.equal(game.northSeaKind, "twinSwords");

  game.nextStrike = Infinity;
  game.tick(game.nextSlam - game.time - 0.6);
  assert.equal(combatCue(game).move, "双剑交错试阵");
  assert.equal(combatCue(game).action, "护法");
  assert.match(game.command(game.host, "护法"), /破去/);
  assert.match(northSeaFeedback(game), /随心现化稳接紫青双剑/);

  game.foes[0].hp = 18;
  game.tick(1.0);
  game.tick(0.5);
  assert.equal(combatCue(game).prompt, "集火合璧");
  assert.match(game.command(game.host, "集火"), /集火合璧/);
  game.tick(1.7);
  assert.equal(game.phase, "won");

  const { drops } = reward(game.leader, 824, true, () => 0.99);
  assert.equal(drops.JF_14, 1);
  assert.equal(drops.JF_15, 1);
});

test("第900关镇鼎冰龙与第950关金身魔影：破招、开鼎补齐九页参悟无名剑道并破幢开十阶剑池", () => {
  // 第900关：已有前8页残页，第900关补齐第9页自动参悟无名剑道
  const g900 = setupFinale(899, g => {
    g.leader.bag.JF_16 = 1;
    g.leader.equipped.seal = "JF_16";
    g.leader.pageFloors = [100, 200, 300, 400, 500, 600, 700, 800];
  });
  assert.equal(g900.northSeaKind, "iceDragon");
  g900.nextStrike = Infinity;
  g900.tick(g900.nextSlam - g900.time - 0.6);
  assert.match(g900.command(g900.host, "集火"), /破去/);
  assert.match(northSeaFeedback(g900), /都天雷罡击碎鼎室寒气/);
  g900.foes[0].hp = 18;
  g900.tick(1.0);
  g900.tick(0.5);
  assert.equal(combatCue(g900).prompt, "集火开鼎");
  assert.match(g900.command(g900.host, "集火"), /集火开鼎/);
  g900.tick(1.7);
  assert.equal(g900.phase, "won");

  const r900 = reward(g900.leader, 899, true, () => 0.99);
  assert.equal(r900.drops.treasure4, 1, "应获得九疑鼎");
  assert.equal(r900.drops.pages, 1, "应获得第900关残页");
  assert.equal(r900.drops.manual5, 1, "集齐九页残页应参悟无名剑道");

  // 第950关：金身魔影
  const g950 = setupFinale(949, g => {
    g.leader.bag.JF_18 = 1;
    g.leader.equipped.seal = "JF_18";
  });
  assert.equal(g950.northSeaKind, "goldenShadow");
  g950.nextStrike = Infinity;
  g950.tick(g950.nextSlam - g950.time - 0.6);
  assert.match(g950.command(g950.host, "集火"), /破去/);
  assert.match(northSeaFeedback(g950), /阴煞火禁破开护身宝幢/);
  const r950 = reward(g950.leader, 949, true, () => 0.99);
  assert.equal(r950.drops.JF_19, 1);
});

test("第1000关北海终劫龙君：离火真焰截劫潮、集火终劫飞升并验证失败重试复位", () => {
  const game = setupFinale(999, g => {
    g.leader.bag.JF_20 = 1;
    g.leader.equipped.seal = "JF_20";
  });
  assert.equal(game.stage.name, "北海·终劫龙君");
  assert.equal(game.northSeaKind, "finalDragon");

  game.nextStrike = Infinity;
  game.tick(game.nextSlam - game.time - 0.6);
  assert.equal(combatCue(game).move, "北海劫潮");
  assert.match(game.command(game.host, "集火"), /破去/);
  assert.match(northSeaFeedback(game), /离火真焰斩断北海劫潮/);

  game.foes[0].hp = 18;
  game.tick(1.0);
  assert.match(game.command(game.host, "集火"), /等待终劫势成/);
  game.tick(0.5);
  assert.equal(game.northSeaFinishReady, true);
  assert.equal(combatCue(game).prompt, "集火终劫");
  assert.match(game.command(game.host, "集火"), /集火终劫/);
  game.tick(1.7);
  assert.equal(game.phase, "won");
  assert.equal(game.completed, 1000);

  const { drops } = reward(game.leader, 999, true, () => 0.99);
  assert.equal(drops.manual4, 1, "终劫应授寄托元神");
  assert.equal(drops.treasure7, 1, "终劫应得七凰玺");

  // 第1000关无局内奇遇，收剑前行进入千关飞升录
  game.advance();
  assert.equal(game.phase, "book");

  // 失败与重试复位校验
  const fail = setupFinale(999, g => {
    g.leader.bag.JF_20 = 1;
    g.leader.equipped.seal = "JF_20";
  });
  fail.nextStrike = Infinity;
  fail.hp = 5;
  fail.tick(fail.nextSlam - fail.time - 0.4);
  fail.foes[0].hp = 18;
  fail.tick(0.5);
  assert.equal(fail.phase, "failed");
  fail.advance();
  assert.equal(fail.phase, "ready");
  assert.equal(fail.northSeaLockAt, null);
});
