export const palaceFloors = Object.freeze({
  525: "fireGate",
  600: "taiyin",
  700: "lotusLamp",
  800: "thunderSpirit"
});

export const palaceFeedbackSeconds = 0.95;
export const palaceGatherSeconds = 0.45;

export function palaceKindFor(floor) {
  return palaceFloors[floor] || null;
}

export function palaceFeedback(game) {
  if (!game.palaceKind || game.phase !== "fight" || game.finisher) return "";
  const impact = game.enemyImpact;
  if (!impact || game.time - impact.at >= palaceFeedbackSeconds) return "";
  const suffix = impact.hpLost ? " · 防线受伤 " + impact.hpLost : " · 护盾挡住冲击";
  if (game.palaceKind === "fireGate") {
    return impact.kind === "counter"
      ? "随心现化分光化焰 · 火门夹击落空"
      : "火门阵符连击焚阵" + suffix;
  }
  if (game.palaceKind === "taiyin") {
    return impact.kind === "counter"
      ? "雷网劈开太阴落潮 · 阵眼显现"
      : "太阴落潮催阵提前扑击" + suffix;
  }
  if (game.palaceKind === "lotusLamp") {
    return impact.kind === "counter"
      ? "斩仙煞禁断绝灯影续命 · 莲华灯归位"
      : "灯前魔影借光回血" + suffix;
  }
  return impact.kind === "counter"
    ? "煅金诀击碎太乙雷符 · 紫云雷阵松动"
    : "雷符锁剑推迟下一剑 0.8 秒" + suffix;
}

const PALACE_INFO = {
  fireGate: {
    move: "火门阵符松动",
    prompt: "集火破门",
    readyNotice: "火门阵符松动 · 发「集火」破火门取合剑诀",
    finisherNotice: "周轻云并剑破火门，身剑合一剑意已明！",
    wonCaption: "火门已破 · 习得「身剑合一」，收火门太阴石刻"
  },
  taiyin: {
    move: "太阴阵眼尽露",
    prompt: "集火夺幡",
    readyNotice: "太阴阵眼尽露 · 发「集火」破太阴阵夺幡",
    finisherNotice: "众剑合击破太阴元象，稳收「太阴元象幡」！",
    wonCaption: "太阴阵破 · 「太阴元象幡」与第 6 页残页入袋"
  },
  lotusLamp: {
    move: "五彩灯影归正",
    prompt: "集火护灯",
    readyNotice: "五彩灯影归正 · 发「集火」驱散灯前魔影",
    finisherNotice: "五彩莲华光耀幻波池，魔影尽散！",
    wonCaption: "护灯功成 · 优昙神尼赐「五彩莲华灯」，收第 7 页残页"
  },
  thunderSpirit: {
    move: "紫云太乙雷阵瓦解",
    prompt: "集火揭符",
    readyNotice: "紫云太乙雷阵瓦解 · 发「集火」揭取太古金符",
    finisherNotice: "万剑镇紫云雷阵，太古金符应声而落！",
    wonCaption: "紫云破阵 · 「太古金符」与第 8 页残页入袋，前路直指大乘北海"
  }
};

export function palaceFinishInfo(game) {
  return PALACE_INFO[game.palaceKind] || PALACE_INFO.fireGate;
}
