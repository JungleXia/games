export const northSeaFloors = Object.freeze({
  825: "twinSwords",
  900: "iceDragon",
  950: "goldenShadow",
  1000: "finalDragon"
});

export const finaleFeedbackSeconds = 0.95;
export const finaleGatherSeconds = 0.45;

export function northSeaKindFor(floor) {
  return northSeaFloors[floor] || null;
}

export function northSeaFeedback(game) {
  if (!game.northSeaKind || game.phase !== "fight" || game.finisher) return "";
  const impact = game.enemyImpact;
  if (!impact || game.time - impact.at >= finaleFeedbackSeconds) return "";
  const suffix = impact.hpLost ? " · 防线受伤 " + impact.hpLost : " · 护盾挡住冲击";
  if (game.northSeaKind === "twinSwords") {
    return impact.kind === "counter"
      ? "随心现化稳接紫青双剑 · 双剑意蕴已通"
      : "紫青交错连击落阵" + suffix;
  }
  if (game.northSeaKind === "iceDragon") {
    return impact.kind === "counter"
      ? "都天雷罡击碎鼎室寒气 · 冰龙失势"
      : "冰锁鼎足封剑 0.8 秒" + suffix;
  }
  if (game.northSeaKind === "goldenShadow") {
    return impact.kind === "counter"
      ? "阴煞火禁破开护身宝幢 · 十阶剑池松动"
      : "金身回照回补气血 · 魔影未散" + suffix;
  }
  return impact.kind === "counter"
    ? "离火真焰斩断北海劫潮 · 龙君逆鳞大开"
    : "北海劫潮提前压阵" + suffix;
}

const FINALE_INFO = {
  twinSwords: {
    move: "紫青双剑收势合璧",
    prompt: "集火合璧",
    readyNotice: "紫青双剑收势合璧 · 发「集火」完成试剑",
    finisherNotice: "紫青双剑收势，试剑功成！",
    wonCaption: "双剑演武功成 · 释读太乙雷经，剑道已通十阶之门"
  },
  iceDragon: {
    move: "鼎室冰封裂开",
    prompt: "集火开鼎",
    readyNotice: "鼎室冰封裂开 · 发「集火」击退冰龙开鼎室",
    finisherNotice: "众剑破冰开鼎室，镇鼎冰龙伏诛！",
    wonCaption: "九疑鼎入袋 · 补齐九页庚金剑书可参悟「无名剑道」"
  },
  goldenShadow: {
    move: "宝幢碎裂露真身",
    prompt: "集火破幢",
    readyNotice: "宝幢碎裂露真身 · 发「集火」斩破金身魔影",
    finisherNotice: "剑光贯破护身宝幢，十阶剑池豁然洞开！",
    wonCaption: "金身魔影已破 · 十阶剑池已开，紫青名剑可入囊中"
  },
  finalDragon: {
    move: "龙君逆鳞尽露",
    prompt: "集火终劫",
    readyNotice: "龙君逆鳞尽露 · 发「集火」斩尽北海终劫",
    finisherNotice: "万剑归宗斩破北海终劫，龙君伏首，千关飞升！",
    wonCaption: "北海终劫功成 · 习得「寄托元神」，开启凰匣得「七凰玺」"
  }
};

export function northSeaFinishInfo(game) {
  return FINALE_INFO[game.northSeaKind] || FINALE_INFO.finalDragon;
}
