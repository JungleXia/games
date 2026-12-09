export const coldDrakeFloor=100;
export const breathFeedbackSeconds=.95;
export const coldLightGatherSeconds=.45;

export function coldBreathFeedback(game){
  if(!game.coldDrake || game.phase!=="fight" || game.finisher)return "";
  const impact=game.enemyImpact;
  if(!impact || game.time-impact.at>=breathFeedbackSeconds)return "";
  return impact.kind==="counter"?"地阴火术截断冰雾":
    "冰雾落炉 · 飞剑受封 0.8 秒"+(impact.hpLost?" · 防线受伤 "+impact.hpLost:" · 护盾挡住伤害");
}