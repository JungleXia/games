import { byId } from '../core/GameConfig.js';

export class TribulationSystem {
  constructor(engine) { this.engine = engine; }
  get player() { return this.engine.state.player; }
  get config() { return this.engine.config.balance.cultivation; }
  get pill() { return this.config.pills[this.player.realm]; }
  get ready() {
    return Boolean(this.pill && this.player.minor === 3 && this.player.qi >= this.engine.progression.qiCap &&
      this.engine.progression.count(this.pill) && this.engine.state.stages.cleared >= this.config.gates[this.player.realm]);
  }

  get instruction() {
    if (!this.pill) return '已抵达最高境界';
    if (this.ready) return '灵气圆满，迎接九道天雷';
    if (this.player.minor !== 3) return '斩妖积累修为与灵气珠，修至圆满';
    if (!this.engine.progression.count(this.pill)) return '需获得' + byId(this.engine.config.items, this.pill).name;
    if (this.engine.state.stages.cleared < this.config.gates[this.player.realm]) return '需通关第 ' + this.config.gates[this.player.realm] + ' 关';
    return '继续积累灵气';
  }

  start() {
    if (this.player.trial) return;
    if (!this.ready) throw new Error(this.instruction);
    this.player.trialAttempts++;
    this.player.trial = { hits: 0, uses: 0, integrity: 100, timer: this.config.trialInterval, shield: false };
    this.engine.paused = false;
    this.engine.say('劫云压境 · 宗门弟子结阵护法。', 'sys');
    this.engine.banner('九重天劫');
    this.engine.commit();
  }

  shield() {
    const trial = this.player.trial;
    if (!trial || trial.shield || trial.uses >= this.config.shieldUses) return;
    trial.uses++;
    trial.shield = true;
    this.engine.commit();
  }

  update(dt) {
    const trial = this.player.trial;
    if (!trial) return;
    trial.timer = Math.max(0, trial.timer - dt);
    if (trial.timer > 0) return;
    trial.timer = this.config.trialInterval;
    trial.hits++;
    const progression = this.engine.progression;
    const rule = this.config;
    const guards = Math.min(rule.trialMaxGuards, progression.active.length) * rule.trialGuard + progression.equipped('array') * rule.trialArtifact;
    const shield = trial.shield ? rule.trialShield + progression.equipped('mirror') * rule.trialMirror : 0;
    const force = Math.max(2, rule.trialBase + trial.hits * rule.trialStep + this.player.realm * rule.trialRealm - guards - shield);
    trial.integrity = Math.max(0, trial.integrity - force);
    this.engine.events.emit('lightning', { guarded: trial.shield, index: trial.hits });
    trial.shield = false;
    if (trial.hits === this.config.trialStrikes) {
      const passed = trial.integrity > 0;
      this.player.trial = null;
      if (passed) {
        progression.addItem(this.pill, -1);
        this.player.realm++;
        this.player.minor = 0;
        this.player.qi = 0;
        this.player.realmKills = 0;
        this.player.hp = progression.maxHp;
        progression.metric('trials');
        this.engine.updateFormation();
        this.engine.say('九雷尽散，宗门突破至' + progression.realmLabel + '！', 'sys');
        this.engine.banner('渡劫成功 · ' + progression.realmLabel);
      } else {
        this.player.qi = Math.floor(this.player.qi * (1 - this.config.failCost));
        this.engine.say('护阵未能撑过天雷。灵气折损，可养息再试。', 'sys');
        this.engine.banner('渡劫失利');
        this.engine.battle.unlockRecovery();
      }
    }
    this.engine.commit();
  }
}
