import { clamp } from '../core/GameConfig.js';
import { hitAmount } from './DamageCalculator.js';
import { center, formationPosition } from './FormationManager.js';
import { dodgePosition, insideDanger, prepareBossSkill } from './BossManager.js';
import { BattleArts } from './BattleArts.js';

const entrance = [[.39,.55],[.18,.70],[.76,.56],[.84,.72],[.27,.79],[.67,.79],[.91,.59],[.11,.58],[.58,.56],[.89,.81],[.21,.56],[.71,.69]];

export class BattleManager {
  constructor(engine) {
    this.engine = engine;
    this.enemies = [];
    this.fighters = new Map();
    this.projectiles = [];
    this.arts = new BattleArts(this);
    this.buffs = {};
    this.time = 0;
    this.waveAge = 0;
    this.wait = engine.config.balance.battle.startDelay;
    this.passive = 0;
    this.special = null;
    this.status = '巡守山门';
    this.nextBeast = 0;
    this.resume = false;
  }

  get config() { return this.engine.config; }
  get balance() { return this.config.balance.battle; }
  get stages() { return this.engine.state.stages; }
  get boss() { return this.enemies.find(enemy => enemy.drop === 'boss'); }
  get currentBossStage() { return this.stages.current % this.balance.bossEvery === 0; }
  get nextBossStage() { return Math.ceil(this.stages.current / this.balance.bossEvery) * this.balance.bossEvery; }
  get gate() { return this.config.balance.cultivation.gates[this.engine.state.player.realm]; }
  get blocked() { return this.stages.current > this.gate && this.stages.current <= this.config.stages.length; }
  get completed() { return this.stages.current > this.config.stages.length; }
  get waveTotal() { return this.currentBossStage ? 1 : this.balance.minWaves; }

  spawn(definition, slot, x, y) {
    const stage = this.stages.current;
    const boss = definition.drop === 'boss';
    const hp = Math.round(this.balance.maxHp * this.balance.hpGrowth ** (stage - 1) * definition.hp * (boss ? this.balance.bossHp : 1));
    return { ...definition, slot, x, y, hp, maxHp: hp, age: 0,
      attack: this.balance.monsterAttack * this.balance.attackGrowth ** (stage - 1) * definition.attack * (boss ? this.balance.bossAttack : 1),
      defense: this.balance.monsterDefense * this.balance.defenseGrowth ** (stage - 1),
      next: 1.5 + slot * .33, phase: 1, flash: 0 };
  }

  openWave(restoring = false) {
    const { stages } = this;
    if (!restoring) stages.wave++;
    this.waveAge = 0;
    this.resume = true;
    const stage = stages.current;
    if (this.currentBossStage) {
      if (!stages.bossDown) {
        const boss = this.config.bosses[(Math.floor(stage / this.balance.bossEvery) - 1) % this.config.bosses.length];
        const entity = this.spawn(boss, 0, .69, .61);
        if (restoring && stages.bossCheckpoint) {
          entity.hp = entity.maxHp * stages.bossCheckpoint.ratio;
          entity.age = stages.bossCheckpoint.age;
          entity.phase = entity.hp / entity.maxHp < entity.phases[1] ? 3 : entity.hp / entity.maxHp < entity.phases[0] ? 2 : 1;
        }
        this.enemies.push(entity);
        this.engine.say(boss.story, 'sys');
        this.engine.banner(boss.name + ' · 降临');
      }
    }
    const amount = this.currentBossStage ? 4 : Math.min(10, 2 + stages.wave + Math.floor(stage / 5));
    for (let index = 0; index < amount; index++) {
      const slot = this.currentBossStage ? index + 1 : index;
      if (stages.defeated.includes(slot)) continue;
      const elite = stage > 1 && (index === amount - 1 && (stages.wave === this.waveTotal || stage > 6));
      const pool = this.config.monsters.filter(enemy => enemy.drop === (elite ? 'elite' : 'normal'));
      const variety = stage === 1 && stages.wave === 1 ? [0, 1, 2][index] : (stage * 3 + stages.wave + index) % pool.length;
      const [x, y] = entrance[this.currentBossStage ? index + 1 : index];
      this.enemies.push(this.spawn(pool[variety % pool.length], slot, x, y));
    }
    this.status = this.currentBossStage ? '首领来袭' : '自动战斗';
  }

  syncFighters(dt, active, formation) {
    const visible = active.slice(0, this.balance.maxFighters);
    const chosen = new Set(active.map(unit => unit.id));
    for (const id of this.fighters.keys()) if (!chosen.has(id)) this.fighters.delete(id);
    active.forEach((unit, index) => {
      const point = formationPosition(index % this.balance.maxFighters, visible.length, formation, this.time);
      let fighter = this.fighters.get(unit.id);
      if (!fighter) {
        fighter = { ...point, unit, next: .22 + (index % 5) * .18, visible: index < this.balance.maxFighters, dodged: false, after: 0, artTimers:{} };
        this.fighters.set(unit.id, fighter);
      }
      fighter.visible = index < this.balance.maxFighters;
      fighter.after -= dt;
      const desired = this.special && fighter.visible ? dodgePosition(point, this.special.areas) : point;
      if (fighter.visible && desired !== point && !fighter.dodged) {
        fighter.dodged = true;
        fighter.after = .5;
        this.engine.events.emit('evade', { x: fighter.x, y: fighter.y, type: unit.type });
      } else if (desired === point) fighter.dodged = false;
      const pace = Math.min(1, dt * (desired === point ? 5 : 10));
      fighter.x += (desired.x - fighter.x) * pace;
      fighter.y += (desired.y - fighter.y) * pace;
    });
  }

  update(dt) {
    this.time += dt;
    const { progression, state } = this.engine;
    const { player } = state;
    const active = progression.active;
    const formation = progression.formation;
    this.syncFighters(dt, active, formation);
    if (player.trial) { this.status = '渡劫护阵'; return; }
    for (const id of Object.keys(this.buffs)) this.buffs[id] = Math.max(0, this.buffs[id] - dt);
    if (this.completed) { this.status = '紫霄已平'; return; }
    if (this.blocked) {
      this.status = '等待境界突破';
      this.passive += dt;
      if (this.passive >= this.balance.gateMeditationInterval) {
        this.passive -= this.balance.gateMeditationInterval;
        this.engine.rewards.grant({ qi: this.balance.gateMeditationQi });
        if (this.engine.progression.count('qi-orb') < 2 && player.minor < 3) this.engine.progression.addItem('qi-orb');
        progression.checkMinor();
      }
      return;
    }
    if (!this.enemies.length) {
      if (this.wait > 0) { this.wait -= dt; return; }
      if (!this.resume && this.stages.wave > 0) this.openWave(true);
      else if (this.resume && this.stages.wave === this.waveTotal) {
        this.engine.rewards.clear();
        this.wait = this.balance.stageDelay;
        this.resume = false;
      } else if (this.waveAge >= this.balance.waveSpacing || this.stages.wave === 0) {
        this.stages.defeated = [];
        this.openWave();
      } else this.waveAge += dt;
      return;
    }
    this.waveAge += dt;
    if (this.special) {
      this.special.remaining -= dt;
      if (this.special.remaining <= 0) {
        const visible = [...this.fighters.values()].filter(unit => unit.visible);
        const safe = visible.filter(unit => !this.special.areas.some(area => insideDanger(unit, area))).length;
        this.damageGate(this.special.damage, 1 - safe / Math.max(visible.length, 1) * .65);
        this.engine.events.emit('dangerBurst', this.special);
        this.special = null;
      }
    }
    for (const enemy of this.enemies) if (enemy.hp > 0) this.updateEnemy(enemy, dt);
    this.updateProjectiles(dt);
    const bonuses = progression.bonuses;
    const combos = progression.combos;
    for (const fighter of this.fighters.values()) {
      fighter.next -= dt;
      if (fighter.next > 0) continue;
      const targets = this.enemies.filter(enemy => enemy.hp > 0);
      if (!targets.length) break;
      const attack = progression.fighter(fighter.unit, bonuses);
      fighter.next = attack.interval / attack.speed * (.93 + Math.random() * .14);
      this.arts.attack(fighter, attack, formation, bonuses, targets, combos);
    }
    if (this.buffs.beast > 0) this.beast(dt);
    this.enemies = this.enemies.filter(enemy => enemy.hp > 0);
    if (!this.enemies.length) {
      this.special = null;
      this.projectiles = [];
      this.wait = this.balance.waveDelay;
      this.status = '收整剑阵';
      this.engine.commit();
    }
    if (player.hp <= 0) {
      progression.heal(progression.maxHp * this.balance.wallRecover);
      this.enemies = [];
      this.special = null;
      this.projectiles = [];
      this.wait = this.balance.stageDelay;
      this.resume = false;
      this.status = '山门护盾重塑';
      this.engine.say('护盾破碎，剑修退守后重新迎战。', 'sys');
      this.engine.banner('重整山门护阵');
      this.engine.commit();
    }
    player.hp = Math.min(progression.maxHp, player.hp + progression.maxHp * .006 * dt);
  }

  updateEnemy(enemy, dt) {
    this.arts.updateEnemy(enemy);
    if (enemy.hp <= 0) return;
    const offsetX = center.x - enemy.x;
    const offsetY = center.y - enemy.y;
    const gap = Math.hypot(offsetX, offsetY);
    const slow = this.arts.slow(enemy);
    const near = enemy.range + (enemy.drop === 'boss' ? 0 : (enemy.slot % 3) * .027);
    enemy.age += dt;
    enemy.flash = Math.max(0, enemy.flash - dt * 2.5);
    if (gap > near) {
      const speed = dt * enemy.speed * slow * (this.engine.progression.formation.mode === '爆炸' && this.engine.progression.active.length >= 18 ? .68 : 1);
      enemy.x += offsetX / gap * speed;
      enemy.y += offsetY / gap * speed;
    }
    enemy.next -= dt * slow;
    if (enemy.next > 0 || gap > near + .006) return;
    const phase = enemy.phase;
    enemy.next = enemy.attackRate / (phase === 3 ? 1.6 : 1);
    if (enemy.drop === 'boss' && phase >= 2 && !this.special) {
      const front = this.fighters.values().next().value;
      this.special = prepareBossSkill(enemy, front);
      enemy.next = Math.max(enemy.next, this.special.duration + .2);
      this.engine.say(enemy.name + ' 施展「' + enemy.skill + '」', 'sys');
    } else {
      this.damageGate(enemy.attack);
      if (enemy.drop !== 'normal' || enemy.slot % 2 === 0) this.engine.events.emit('enemyAttack', { from: enemy, to: center });
    }
  }

  damageGate(attack, dangerScale = 1) {
    const { state, progression } = this.engine;
    const taken = hitAmount(attack, 1, 0, progression.defense, this.balance).damage;
    const count = progression.active.length;
    const guard = count === 1 ? this.balance.guardSolo : progression.formation.count >= 3 ? .83 : 1;
    const cap = progression.maxHp * (this.currentBossStage ? this.balance.maxBossHit : this.balance.maxNormalHit);
    state.player.hp = Math.max(0, state.player.hp - Math.min(cap, taken) * dangerScale * guard *
      (this.buffs.flag > 0 ? .73 : 1) * (1-this.arts.buff('guard')));
  }

  launch(strike) {
    const flight = this.balance.swordFlight[strike.mode];
    const delay = strike.delay ?? 0;
    this.projectiles.push({ ...strike, remaining: flight + delay });
    if (strike.visible) this.engine.events.emit('sword', { ...strike, to: strike.target, flight, delay });
  }

  updateProjectiles(dt) {
    let pending = 0;
    for (const strike of this.projectiles) {
      if (strike.target.hp <= 0 && !strike.impact) continue;
      strike.remaining -= dt;
      if (strike.remaining > 1e-9) {
        this.projectiles[pending++] = strike;
        continue;
      }
      const dealt = this.hit(strike.target, strike.damage, strike.owner, strike.crit,strike.art);
      this.arts.impact(strike,dealt);
    }
    this.projectiles.length = pending;
  }

  hit(enemy, raw, owner, crit = false, art) {
    if (enemy.hp <= 0) return 0;
    let damage = Math.min(enemy.hp, raw);
    if (enemy.drop === 'boss') {
      const limit = enemy.maxHp * Math.max(0, 1 - enemy.age / this.balance.bossWard);
      damage = Math.min(damage, Math.max(0, enemy.hp - limit));
    }
    if (damage <= 0) return 0;
    enemy.hp = Math.max(0, enemy.hp - damage);
    if (enemy.hp < .00001) enemy.hp = 0;
    enemy.flash = .85;
    this.engine.audience.contribute(owner, 'damage', damage);
    this.engine.events.emit('damage', { x: enemy.x, y: enemy.y, damage: Math.ceil(damage), crit, enemy, color:art?.accent });
    if (enemy.drop === 'boss' && enemy.hp > 0) {
      this.stages.bossCheckpoint = { ratio: enemy.hp / enemy.maxHp, age: Math.min(enemy.age, this.balance.bossWard) };
      const phases = enemy.phases;
      const ratio = enemy.hp / enemy.maxHp;
      const phase = ratio < phases[1] ? 3 : ratio < phases[0] ? 2 : 1;
      if (phase > enemy.phase) {
        enemy.phase = phase;
        this.engine.say(enemy.name + (phase === 3 ? ' 进入狂暴！' : ' 凝聚妖力，开始释放绝技。'), 'sys');
        this.engine.banner(phase === 3 ? '首领 · 狂暴' : '首领 · 妖力苏醒');
      }
    }
    if (enemy.hp !== 0) return damage;
    this.stages.defeated.push(enemy.slot);
    if (enemy.drop === 'boss') {
      this.stages.bossDown = true;
      this.stages.bossCheckpoint = null;
      this.special = null;
    }
    const { progression } = this.engine;
    const combo = progression.combos.find(item => item.mode === 'heal');
    if (combo) this.engine.audience.contribute(owner, 'heal', progression.heal(progression.maxHp * combo.effect));
    this.engine.rewards.defeat(enemy, owner);
    this.engine.events.emit('defeat', enemy);
    this.engine.commit(false);
    return damage;
  }

  ultimate(owner, multiplier) {
    const targets = this.enemies.filter(enemy => enemy.hp > 0);
    if (!targets.length) return false;
    const { progression } = this.engine;
    const raw = progression.active.slice(0, 30).reduce((sum, member) => sum + progression.fighter(member).attack, 0) *
      multiplier * (1 + progression.equipped('thunder') * .09 + progression.equipped('fire') * .05);
    this.arts.cast(this.arts.catalog.specials.ultimate,{ from:center, anchor:targets[0], enemies:targets, owner, base:raw, forceCrit:true, announce:true });
    this.engine.events.emit('ultimate', { x: center.x, y: center.y });
    this.engine.banner('万剑归宗');
    return true;
  }

  beast(dt) {
    this.nextBeast -= dt;
    const enemy = this.enemies.find(item => item.hp > 0);
    if (this.nextBeast > 0 || !enemy) return;
    const leader = this.engine.progression.active[0];
    const art = this.arts.catalog.specials.beast;
    this.nextBeast = art.cooldown;
    const from = { x:.62, y:.78 };
    const enemies = this.enemies.filter(unit => unit.hp > 0);
    const target = enemies.reduce((best,unit) => Math.hypot(unit.x-from.x,unit.y-from.y) < Math.hypot(best.x-from.x,best.y-from.y) ? unit : best,enemy);
    this.arts.cast(art,{ from, anchor:target, enemies, owner:this.beastOwner ?? '你', base:this.engine.progression.fighter(leader).attack });
  }

  unlockRecovery() { this.passive = 0; }

  shieldRatio() { return clamp(this.engine.state.player.hp / this.engine.progression.maxHp, 0, 1); }
}
