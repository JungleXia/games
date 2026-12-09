export const saveKey = "shushan.emei.first-clear.v1";

export class Pilgrimage {
  constructor(config, bossRules, completed = false, rewarded = completed) {
    this.config = config;
    this.rules = bossRules;
    this.rewarded = rewarded;
    this.x = 0;
    this.z = config.spawnZ;
    this.height = 0;
    this.flight = 1;
    this.phase = completed ? "clear" : "approach";
    this.hp = 100;
    this.enemy = completed ? 0 : config.bossHp;
    this.cooldown = 0;
    this.clock = 0;
    this.strikes = 0;
    this.guard = 0;
    this.warning = null;
    this.flash = 0;
    this.notice = "";
  }

  get range() {
    return Math.hypot(this.x, this.z - this.config.bossZ, this.height - 3);
  }

  command(action) {
    if (action === "retry") {
      if (["fallen", "clear"].includes(this.phase)) Object.assign(this, new Pilgrimage(this.config, this.rules, false, this.rewarded));
      return;
    }
    if (["fallen", "clear"].includes(this.phase)) return;
    if (action === "御剑") this.flight = (this.flight + 1) % this.config.flight.length;
    if (action === "护法" && this.phase === "trial" && this.cooldown <= 0) {
      this.guard = 1.2;
      this.cooldown = 1.8;
    }
    if (action !== "集火" || this.cooldown > 0 || this.phase === "trial") return;
    if (this.range > this.config.range) {
      this.notice = "靠近慈云山门再出剑";
      return;
    }
    this.cooldown = 0.48;
    this.flash = 0.26;
    const damage = Math.round(this.config.hit * (this.rewarded ? this.config.rewardMultiplier : 1));
    this.enemy = Math.max(0, this.enemy - damage);
    this.phase = this.enemy ? "duel" : "trial";
    if (!this.enemy) {
      this.clock = 2.6;
      this.warning = null;
      this.notice = "妖僧伏诛，三重青霄劫将至";
    }
  }

  tick(dt, dx, dz) {
    if (["fallen", "clear"].includes(this.phase)) return;
    const limit = this.config.size / 2;
    const length = Math.max(1, Math.hypot(dx, dz));
    const speed = [12, 32, 52][this.flight];
    this.x = Math.max(-limit, Math.min(limit, this.x + dx / length * speed * dt));
    this.z = Math.max(-limit, Math.min(limit, this.z + dz / length * speed * dt));
    this.height += (this.config.flight[this.flight] - this.height) * Math.min(1, 4 * dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    this.flash = Math.max(0, this.flash - dt);
    this.guard = Math.max(0, this.guard - dt);
    if (this.phase === "approach" && this.range <= this.config.range) {
      this.phase = "duel";
      this.notice = "禅杖起雾，留意脚下";
      this.clock = 1;
    }
    if (this.phase === "trial") {
      this.clock -= dt;
      if (this.clock <= 0) {
        this.hp -= this.guard > 0 ? 3 : 37;
        this.strikes++;
        this.clock = 2.6;
        if (this.hp <= 0) this.phase = "fallen";
        else if (this.strikes >= this.config.trialStrikes) {
          this.rewarded = true;
          this.phase = "clear";
        }
      }
    } else if (this.phase === "duel") {
      this.clock -= dt;
      if (this.clock > 0) return;
      const stage = this.rules.phases.filter(p => this.enemy <= this.config.bossHp * p).length;
      if (this.warning) {
        const {x, z, height, radius} = this.warning;
        if (Math.hypot(this.x - x, this.z - z, this.height - height) <= radius) this.hp -= 15 + stage * 4;
        this.warning = null;
        this.clock = this.rules.attackRate - stage * 0.55;
        if (this.hp <= 0) this.phase = "fallen";
      } else if (this.range <= this.config.range + 12) {
        this.warning = {x:this.x, z:this.z, height:this.height, radius:6 + stage * 2};
        this.clock = this.rules.telegraph.windup;
      }
    }
  }
}
