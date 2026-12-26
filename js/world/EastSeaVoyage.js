export const eastSeaFloors = Object.freeze({
  400: "seaKing",
  425: "oar",
  450: "sail",
  475: "rudder"
});

export const seaFeedbackSeconds = 0.95;
export const seaGatherSeconds = 0.45;

export function eastSeaKindFor(floor) {
  return eastSeaFloors[floor] || null;
}

export function eastSeaFeedback(game) {
  if (!game.eastSeaKind || game.phase !== "fight" || game.finisher) return "";
  const impact = game.enemyImpact;
  if (!impact || game.time - impact.at >= seaFeedbackSeconds) return "";
  const suffix = impact.hpLost ? " · 防线受伤 " + impact.hpLost : " · 护盾挡住冲击";
  if (game.eastSeaKind === "seaKing") {
    return impact.kind === "counter"
      ? "小衍神数化开翻潮贯阵 · 稳住东海试航"
      : "托天叉翻潮破盾 · 航道剧震" + suffix;
  }
  if (game.eastSeaKind === "oar") {
    return impact.kind === "counter"
      ? "驭剑千里截断针雨 · 夺取大风橹契机已开"
      : "针雨截帆连击落阵" + suffix;
  }
  if (game.eastSeaKind === "sail") {
    return impact.kind === "counter"
      ? "青城剑禁破开玄甲 · 沉船风帆现形"
      : "玄甲缩壳回气 · 暗流阻航" + suffix;
  }
  return impact.kind === "counter"
    ? "二心神功截断潮头 · 灵遁舵现出潮眼"
    : "潮珠催浪提前扑阵" + suffix;
}

const FINISH_INFO = {
  seaKing: {
    move: "太乙烟罗锁住海蛇王",
    prompt: "集火破潮",
    readyNotice: "太乙烟罗锁住海蛇王 · 发「集火」破潮收尾",
    finisherNotice: "太乙五烟罗罩海，众剑合击斩退海蛇王！",
    wonCaption: "东海试航告捷 · 获「玄金遁水钩与海蛇托天叉」「太乙五烟罗」"
  },
  oar: {
    move: "大风橹离坞现形",
    prompt: "集火夺橹",
    readyNotice: "大风橹离坞现形 · 发「集火」夺橹收尾",
    finisherNotice: "众剑齐出破赤潮，稳收船件「大风橹」！",
    wonCaption: "船件「大风橹」入袋 · 第 450 关取巽风帆，第 475 关取灵遁舵"
  },
  sail: {
    move: "沉船巽风帆浮出水面",
    prompt: "集火收帆",
    readyNotice: "沉船巽风帆浮出水面 · 发「集火」收帆收尾",
    finisherNotice: "剑光劈开玄甲护壳，稳收船件「巽风帆」！",
    wonCaption: "船件「巽风帆」入袋 · 第 475 关取灵遁舵即可合装飞船"
  },
  rudder: {
    move: "潮眼灵遁舵定波现形",
    prompt: "集火定舵",
    readyNotice: "潮眼灵遁舵定波现形 · 发「集火」定舵收尾",
    finisherNotice: "众剑镇海定潮眼，稳收船件「灵遁舵」！",
    wonCaption: "船件「灵遁舵」入袋 · 橹、帆、舵三件齐备可在行囊合装渡海飞船"
  }
};

export function eastSeaFinishInfo(game) {
  return FINISH_INFO[game.eastSeaKind] || FINISH_INFO.seaKing;
}
