export const swarmFloor = 225;
export const greenPatriarchFloor = 250;
export const baimanFeedbackSeconds = 0.95;
export const baimanGatherSeconds = 0.45;

export function baimanFeedback(game) {
  if (!game.baimanEncounter || game.phase !== "fight" || game.finisher) return "";
  const impact = game.enemyImpact;
  if (!impact || game.time - impact.at >= baimanFeedbackSeconds) return "";
  if (game.baimanSwarm) {
    return impact.kind === "counter"
      ? "化血金刀震散蛊云 · 毒势大减"
      : "蛊群毒云侵阵 · 附加毒煞" + (impact.hpLost ? " · 防线受伤 " + impact.hpLost : " · 护盾挡住冲击");
  }
  return impact.kind === "counter"
    ? "随心现化分光断蛊 · 母蛊反噬"
    : "母蛊收群回气 · 毒坛压阵" + (impact.hpLost ? " · 防线受伤 " + impact.hpLost : " · 护盾挡住冲击");
}

export function baimanFinishInfo(game) {
  if (game.baimanSwarm) {
    return {
      move: "极乐分光锁住蛊云",
      prompt: "集火破蛊",
      readyNotice: "极乐分光锁住蛊云 · 发「集火」破蛊收尾",
      finisherNotice: "极乐童子分光现身，随心现化破尽蛊云！"
    };
  }
  return {
    move: "随心现化断绝母蛊",
    prompt: "集火收幡",
    readyNotice: "母蛊失势 · 发「集火」收伏玄阴聚兽幡",
    finisherNotice: "随心现化斩断母蛊，众剑合击收伏玄阴聚兽幡！"
  };
}
