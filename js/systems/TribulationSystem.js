import { byId } from '../core/GameConfig.js';
import { tribulationBeat, tribulationDamage, tribulationTier } from './TribulationRules.js';

export class TribulationSystem {
  constructor(engine) { this.engine = engine; }
  get player() { return this.engine.state.player; }
  get config() { return this.engine.config.balance.cultivation; }
  get pill() { return this.config.pills[this.player.realm]; }
  get tier() { return tribulationTier(this.config, this.player.realm, this.player.trial); }
  get nextBeat() {
    const trial = this.player.trial;
    if (!trial) return null;
    const beat = tribulationBeat(this.tier, trial.hits + 1);
    return { ...beat, guarded: trial.shield, damage: this.damage(beat, trial.shield) };
  }
  get ready() {
    return Boolean(this.pill && this.player.minor === 3 && this.player.qi >= this.engine.progression.qiCap &&
      this.engine.progression.count(this.pill) && this.engine.state.stages.cleared >= this.config.gates[this.player.realm]);
  }

  get instruction() {
    if (!this.pill) return '已抵达最高境界';
    if (this.ready) return '灵气圆满，即可迎接' + this.tier.name;
    if (this.player.minor !== 3) return '斩妖积累修为与灵气珠，修至圆满';
    if (!this.engine.progression.count(this.pill)) return '需获得' + byId(this.engine.config.items, this.pill).name;
    if (this.engine.state.stages.cleared < this.config.gates[this.player.realm]) return '需通关第 ' + this.config.gates[this.player.realm] + ' 关';
    return '继续积累灵气';
  }

  start() {
    if (this.player.trial) return;
    if (!this.ready) throw new Error(this.instruction);
    const tier = this.tier;
    this.player.trialAttempts++;
    this.player.trial = { strikes: tier.strikes, hits: 0, uses: 0, integrity: 100, timer: tier.timing[0], shield: false };
    this.engine.paused = false;
    this.engine.say(tier.name+'将至，宗门弟子结阵护法。', 'sys');
    this.engine.commit();
  }

  shield() {
    const trial = this.player.trial;
    if (!trial || trial.shield || trial.uses >= this.tier.shields) return;
    trial.uses++;
    trial.shield = true;
    this.engine.commit();
  }

  damage(beat, guarded) {
    const progression = this.engine.progression;
    return tribulationDamage(this.config, beat, {
      realm: this.player.realm, disciples: progression.active.length,
      array: progression.equipped('array'), mirror: progression.equipped('mirror'), guarded
    });
  }

  update(dt) {
    const trial = this.player.trial;
    if (!trial) return;
    trial.timer = Math.max(0, trial.timer - dt);
    if (trial.timer > 1e-9) return;
    const tier = this.tier;
    const beat = this.nextBeat;
    const rule = this.config;
    trial.hits++;
    trial.integrity = Math.max(0, trial.integrity - beat.damage);
    this.engine.events.emit('lightning', beat);
    trial.shield = false;
    if (beat.final) {
      const progression = this.engine.progression;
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
        this.engine.say(tier.name+'已渡过，宗门突破至' + progression.realmLabel + '！', 'sys');
        this.engine.banner('渡劫成功 · ' + progression.realmLabel);
      } else {
        this.player.qi = Math.floor(this.player.qi * (1 - this.config.failCost));
        this.engine.say('护阵未能撑过天雷。灵气折损，可养息再试。', 'sys');
        this.engine.banner('渡劫失利');
        this.engine.battle.unlockRecovery();
      }
    } else trial.timer = tribulationBeat(tier, trial.hits + 1).interval;
    this.engine.commit();
  }
}
