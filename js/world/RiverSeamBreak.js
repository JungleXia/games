import { enemyWindupMs, milliseconds } from "./LiveCast.js";

export const seamBreakFloor = 88;
export const seamSite = Object.freeze({ name: "水眼丹炉", x: 0, z: -5.8 });

const firstOpen = 1100;
const localTiming = Object.freeze({ preview: 0, grace: 0 });

export class RiverSeamBreak {
  constructor() {
    this.state = "waiting"; // waiting | warning | broken | missed
    this.broken = false;
    this.last = null;
  }

  start(liveTiming) {
    this.timing = liveTiming ?? localTiming;
    this.openAt = firstOpen;
    this.duration = this.timing.preview + enemyWindupMs + this.timing.grace;
  }

  get done() {
    return this.state === "broken" || this.state === "missed";
  }

  // 确保水眼青鳞怪的「卷浪」严格排在炉缝续炼裁决完毕之后
  enemyImpactAt() {
    return (this.openAt + this.duration + this.timing.preview + enemyWindupMs + 1) / 1000;
  }

  open(time) {
    if (this.state !== "waiting" || milliseconds(time) < this.openAt) return null;
    this.state = "warning";
    const move = {
      action: "集火",
      attack: "炉缝续炼",
      tech: "JF_01",
      seamBreak: true
    };
    return {
      move,
      impact: this.openAt + this.timing.preview + enemyWindupMs,
      timing: this.timing
    };
  }

  settle(time, broken, winnerName = "", damage = 0) {
    this.broken = Boolean(broken);
    this.state = broken ? "broken" : "missed";
    const text = broken
      ? (winnerName ? winnerName + "以地阴火术切断炉缝续炼 · 炉盖松动" : "地阴火术切断炉缝续炼 · 炉盖松动")
      : damage > 0
        ? "炉缝寒气外溢 · 防线受伤 " + damage
        : "护盾挡住炉缝寒气";
    this.last = { at: time, broken: this.broken, damage, text };
    return text;
  }
}
