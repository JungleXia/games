import { items, equip, forge } from "./SwordCultivator.js";
import { library, temper } from "./SwordLibrary.js";
import { useSupply } from "./ChapterSupplies.js";

export class ChapterAutoplay {
  constructor(enabled, { fullAuto = false } = {}) {
    this.enabled = enabled;
    this.fullAuto = fullAuto;
    this.reset();
  }

  reset() {
    this.key = "";
    this.remaining = 0;
  }

  step({ phase, index, missing, settled, canTrial = false, canPractice = false }, dt) {
    let rest = 0;
    if (phase === "ready") {
      if (!missing) rest = this.fullAuto ? 1.2 : 2;
      else if (this.fullAuto && (canTrial || canPractice)) rest = 1.4;
    } else if (phase === "won" && settled) {
      rest = this.fullAuto ? 1.6 : 4;
    } else if (phase === "failed" && this.fullAuto) {
      rest = 2;
    }
    if (!this.enabled || !rest) {
      this.reset();
      return false;
    }
    const key = phase + ":" + index + ":" + (missing ? (canTrial ? "trial" : "practice") : "ok");
    if (this.key !== key) {
      this.key = key;
      this.remaining = rest;
    }
    this.remaining = Math.max(0, this.remaining - dt);
    if (this.remaining > 0) return false;
    this.reset();
    return true;
  }
}

function itemScore(id, slot) {
  const item = items[id] || library[id];
  if (!item) return -1;
  if (slot === "weapon") return (item.power || 0) * 10 + (item.grade || 0);
  if (slot === "armor") return (item.ward || 0) * 10 + (item.power || 0);
  if (slot === "charm") return (item.power || 0) * 6 + (item.ward || 0) * 5;
  if (slot === "seal") return item.cd ? (item.percent || 0) / item.cd : (item.percent || 0);
  return (item.power || 0) * 6 + (item.ward || 0) * 5;
}

// 纯函数：全自动整备（自动择优装备 + 优先装对本关破招功法/禁法 + 自动祭炼飞剑 + 自动精炼禁法）
export function autoOptimizeGear(profile, requiredTech = null) {
  if (!profile?.bag) return { changed: false, notes: [] };
  const notes = [];
  let changed = false;

  const ownedBySlot = { weapon: [], armor: [], charm: [], manual: [], treasure: [], seal: [] };
  for (const [id, count] of Object.entries(profile.bag)) {
    if (!count) continue;
    const item = items[id] || library[id];
    if (item?.slot && ownedBySlot[item.slot]) ownedBySlot[item.slot].push(id);
  }

  for (const [slot, list] of Object.entries(ownedBySlot)) {
    if (!list.length) continue;
    let bestId = null;
    if (requiredTech && list.includes(requiredTech)) {
      bestId = requiredTech;
    } else {
      bestId = list.reduce((best, id) => (itemScore(id, slot) > itemScore(best, slot) ? id : best), list[0]);
    }
    const currentId = profile.equipped?.[slot] || null;
    if (bestId && bestId !== currentId) {
      const mustSwitch = requiredTech && bestId === requiredTech;
      if (mustSwitch || !currentId || itemScore(bestId, slot) > itemScore(currentId, slot)) {
        if (equip(profile, bestId)) {
          changed = true;
          notes.push("装备" + (items[bestId]?.name || library[bestId]?.name || bestId));
        }
      }
    }
  }

  // 自动消耗砺剑砂祭炼（4 砂升 1 重，上限 5 重）
  let forged = 0;
  while (forge(profile)) forged++;
  if (forged > 0) {
    changed = true;
    notes.push("祭炼+" + forged + "（" + profile.forge + "/5重）");
  }

  // 自动消耗庚金精铁精炼当前禁法（3 铁升 1 重，上限 9 重）
  let tempered = 0;
  while (temper(profile)) tempered++;
  if (tempered > 0) {
    changed = true;
    const sealId = profile.equipped.seal;
    notes.push("精炼" + (library[sealId]?.name || "禁法") + "+" + tempered);
  }

  // 三船件齐备时自动合装渡海飞船（永久 +2 护盾，上限 3 套）
  let shipsBuilt = 0;
  while (useSupply(profile, "oar")) shipsBuilt++;
  if (shipsBuilt > 0) {
    changed = true;
    notes.push("合装飞船+" + shipsBuilt + "（" + profile.ships + "/3）");
  }

  return { changed, notes };
}

// 纯函数：全自动托管下的战中与渡劫实时指令决策
export function autoCombatAction(game, cue) {
  if (!game) return null;
  if (game.phase === "trial") {
    if (game.guarded) return null;
    if (cue?.action === "护法" || (!game.liveTiming && game.trialClock <= 0.92)) {
      return "护法";
    }
    return null;
  }
  if (game.phase !== "fight" || game.finisher) return null;
  if (cue) {
    if (cue.action === "护法") {
      return game.shield <= 0 || cue.escort || cue.wardTrial || cue.furnace !== undefined ? "护法" : null;
    }
    if (cue.action === "集火") {
      return "集火";
    }
  }
  if (game.warning > 0 && game.shield <= 0) {
    return "护法";
  }
  const hostFocusCd = game.focusCd?.get?.(game.host) ?? 0;
  if (game.foes?.length > 0 && game.time >= hostFocusCd && game.time >= (game.focusUntil ?? 0)) {
    return "集火";
  }
  return null;
}
