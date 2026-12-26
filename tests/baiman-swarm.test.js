import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { MangcangBattle } from "../js/world/MangcangBattle.js";
import { extendCampaign } from "../js/world/Expedition.js";
import { combatCue } from "../js/world/ChapterPerformance.js";
import { baimanFeedback } from "../js/world/BaimanSwarm.js";
import { reward } from "../js/world/SwordCultivator.js";

const config = extendCampaign(JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json", import.meta.url), "utf8")));

function setupStage(index, prepare) {
  const game = new MangcangBattle(config, index);
  Object.assign(game.leader, { realm: 3, xp: 5200, thunderSeal: true });
  prepare?.(game);
  game.advance();
  game.tick(0.05);
  return game;
}

test("第225关金蚕蛊群：化血金刀配护法震散蛊云，分光锁蛊后需新发集火收尾并授随心现化", () => {
  const game = setupStage(224, g => {
    g.leader.bag.JF_04 = 1;
    g.leader.equipped.seal = "JF_04";
  });
  assert.equal(game.stage.name, "百蛮山·金蚕蛊群");
  assert.equal(game.baimanSwarm, true);

  // 触发蛊群合围预警并正确护法破招
  game.nextStrike = Infinity;
  game.tick(game.nextSlam - game.time - 0.8);
  assert.equal(combatCue(game).move, "蛊群合围");
  assert.equal(combatCue(game).action, "护法");
  assert.match(game.command(game.host, "护法"), /破去/);
  assert.match(baimanFeedback(game), /化血金刀震散蛊云/);

  // 压到18血收尾区，开启过旧集火也不能直接跳过分光收拢
  game.focusUntil = game.time + 2;
  game.foes[0].hp = 18;
  game.tick(1.0); // 等待破招反馈结束进入锁蛊阶段
  assert.equal(game.finisher, 0);
  assert.match(game.command(game.host, "集火"), /等待分光收拢/);

  // 分光收拢完成后新发集火触发收尾
  game.tick(0.5);
  assert.equal(game.baimanFinishReady, true);
  assert.equal(combatCue(game).prompt, "集火破蛊");
  assert.match(game.command(game.host, "集火"), /集火破蛊/);
  assert.ok(game.finisher > 0);
  game.tick(1.7);
  assert.equal(game.phase, "won");

  const { drops } = reward(game.leader, 224, true, () => 0.99);
  assert.equal(drops.manual2, 1, "第225关胜后应发放随心现化");
});

test("第250关绿袍老祖：随心现化破母蛊收群，漏招回血，母蛊失势后集火收幡并得二心神功与聚兽幡", () => {
  const game = setupStage(249, g => {
    g.leader.bag.manual2 = 1;
    g.leader.equipped.manual = "manual2";
  });
  assert.equal(game.stage.name, "百蛮山·绿袍老祖");
  assert.equal(game.greenPatriarch, true);

  // 1. 随心现化配集火截断母蛊收群
  game.nextStrike = Infinity;
  game.tick(game.nextSlam - game.time - 0.7);
  assert.equal(combatCue(game).move, "母蛊收群");
  assert.equal(combatCue(game).action, "集火");
  assert.match(game.command(game.host, "集火"), /破去/);
  assert.match(baimanFeedback(game), /随心现化分光断蛊/);

  // 2. 漏招时母蛊收群回补气血
  game.foes[0].hp = 200;
  game.tick(game.nextSlam - game.time + 0.05);
  assert.ok(game.foes[0].hp > 200, "漏破母蛊收群应回补首领气血");
  assert.match(baimanFeedback(game), /母蛊收群回气/);

  // 3. 压到18血以下，等分光锁幡后新发集火收尾
  game.foes[0].hp = 18;
  game.tick(1.0);
  game.tick(0.5);
  assert.equal(game.baimanFinishReady, true);
  assert.equal(combatCue(game).prompt, "集火收幡");
  assert.match(game.command(game.host, "集火"), /集火收幡/);
  game.tick(1.7);
  assert.equal(game.phase, "won");

  const { drops } = reward(game.leader, 249, true, () => 0.99);
  assert.equal(drops.manual6, 1, "第250关胜后应发放二心神功");
  assert.equal(drops.treasure8, 1, "第250关胜后应发放玄阴聚兽幡");
});

test("百蛮首领战在收尾血线防线被击破仍判失败，原关重试复位锁蛊状态", () => {
  const game = setupStage(249, g => {
    g.leader.bag.manual2 = 1;
    g.leader.equipped.manual = "manual2";
  });
  game.nextStrike = Infinity;
  game.hp = 5;
  game.tick(game.nextSlam - game.time - 0.4);
  assert.ok(game.warning > 0);
  // 敌招已起手时将首领压到收尾血线，未破招防线被击破仍应判负
  game.foes[0].hp = 18;
  game.tick(0.5);
  assert.equal(game.phase, "failed");

  game.advance();
  assert.equal(game.phase, "ready");
  assert.equal(game.baimanLockAt, null);
  assert.equal(game.hp, 100);
});
