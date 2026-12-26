import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MangcangBattle } from "../js/world/MangcangBattle.js";
import { extendCampaign } from "../js/world/Expedition.js";
import { combatCue } from "../js/world/ChapterPerformance.js";
import { milliseconds } from "../js/world/LiveCast.js";
import { reward } from "../js/world/SwordCultivator.js";

const config = extendCampaign(JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json", import.meta.url), "utf8")));
const at = (game, time) => game.tick((time - milliseconds(game.time)) / 1000);

function battle(live = false, prepare) {
  const game = new MangcangBattle(config, 87);
  Object.assign(game.leader, { realm: 1, xp: 1650, thunderSeal: true });
  game.leader.bag.JF_01 = 1;
  game.leader.equipped.seal = "JF_01";
  prepare?.(game);
  if (live) game.configureLive(true);
  game.advance();
  return game;
}

test("第88关炉外截炼：地阴火术配集火正确破招，卷浪错开，提前清敌等裁决后单次结算", () => {
  const game = battle();
  assert.equal(game.stage.name, "岷江水眼·截断续炼");
  assert.equal(game.stage.foe.name, "水眼青鳞怪");
  assert.equal(game.rules.realm, 1);
  assert.equal(game.rules.level, 8);
  assert.equal(game.stage.foes, 5);

  // 提前清完5只追兵，验证不会跳过炉缝续炼裁决
  for (let i = 0; i < 5; i++) game.spawn();
  game.foes = [];

  at(game, 1100);
  const cue = combatCue(game);
  assert.equal(cue.move, "炉缝续炼");
  assert.equal(cue.action, "集火");
  assert.equal(cue.seam, true);
  assert.equal(game.phase, "fight");

  // 卷浪时间必须排在炉缝续炼裁决完毕之后
  assert.ok(game.nextSlam > 2.7, "青鳞怪卷浪窗口应与炉缝续炼严格错开");

  assert.match(game.command(game.host, "集火"), /已提交/);
  assert.match(game.command(game.host, "集火"), /已提交/);

  at(game, 2700);
  assert.equal(game.seamBreak.broken, true);
  assert.equal(game.seamBreak.state, "broken");
  assert.equal(game.phase, "won");
  assert.equal(game.completed, 88);

  // 常规第88关单次结算（无多余额外装备）
  const { xp, drops } = reward(game.leader, 87, true, () => 0.99);
  assert.equal(xp, game.rules.xp);
  assert.deepEqual(drops, { sand: game.rules.sand });
});

test("第88关错配或漏招：未装地阴火术无法截炼，截止承受常规冲击且护盾正常挡伤", () => {
  const game = battle(false, g => {
    delete g.leader.equipped.seal;
  });
  game.nextStrike = Infinity;
  at(game, 1100);
  assert.match(game.command(game.host, "集火"), /地阴火术/);

  // 护法架盾后截止，防线应先消耗护盾再扣血
  const hpBefore = game.hp;
  at(game, 2700);
  assert.equal(game.seamBreak.broken, false);
  assert.equal(game.seamBreak.state, "missed");
  assert.ok(game.hp < hpBefore, "无护盾漏招应扣除防线气血");
  assert.equal(game.phase, "fight");
});

test("第88关直播协作破招与失败重试：防线归零重试时炉缝状态复位，行囊与进度不变", () => {
  const liveGame = battle(true, g => {
    g.command("道友甲", "1");
    g.command("道友乙", "1");
    for (const key of ["道友甲", "道友乙"]) {
      const p = g.profiles.get(key);
      p.bag.JF_01 = 1;
      p.equipped.seal = "JF_01";
    }
  });
  liveGame.nextStrike = Infinity;
  at(liveGame, 1100);
  assert.equal(combatCue(liveGame).phase, "preview");
  liveGame.command("晚到者", "1");
  at(liveGame, 5499);
  assert.equal(combatCue(liveGame).phase, "grace");
  assert.match(liveGame.command("晚到者", "集火"), /下一次起手/);
  assert.match(liveGame.command("道友甲", "集火"), /已提交/);
  assert.match(liveGame.command("道友乙", "集火"), /已提交/);
  at(liveGame, 5500);
  assert.equal(liveGame.seamBreak.broken, true);
  assert.equal(liveGame.roster.get("道友甲").contributions, 1);
  assert.equal(liveGame.roster.get("道友乙").contributions, 1);
  assert.equal(liveGame.roster.get("晚到者").contributions, 0);

  // 失败与重试用例
  const failGame = battle(false, g => {
    delete g.leader.equipped.seal;
    g.leader.bag.dan1 = 1;
  });
  failGame.nextStrike = Infinity;
  failGame.hp = 5;
  at(failGame, 1100);
  at(failGame, 2700);
  assert.equal(failGame.phase, "failed");
  assert.match(failGame.notice, /炉缝寒气冲垮防线/);
  assert.equal(failGame.completed, 87);
  assert.equal(failGame.leader.xp, 1650);
  assert.equal(failGame.leader.bag.dan1, 1);

  failGame.advance();
  assert.equal(failGame.phase, "ready");
  assert.equal(failGame.seamBreak.state, "waiting");
  assert.equal(failGame.seamBreak.broken, false);
  assert.equal(failGame.liveCast, null);
});
