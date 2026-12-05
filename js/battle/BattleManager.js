import { clamp } from '../core/GameConfig.js';
import { hitAmount } from './DamageCalculator.js';
import { center, formationPosition } from './FormationManager.js';
import { dodgePosition } from './BossManager.js';
import { defendersInZones, prepareMonsterSkill } from './MonsterArts.js';
import { BattleArts } from './BattleArts.js';
import { bossForStage, matchingBossCheckpoint, waveRoster } from './Encounter.js';

const entrance = [[.39,.55],[.18,.70],[.76,.56],[.84,.72],[.27,.79],[.67,.79],[.91,.59],[.11,.58],[.58,.56],[.89,.81],[.21,.56],[.71,.69]];

export class BattleManager {
  constructor(engine) {
    this.engine = engine;
    this.enemies = [];
    this.fighters = new Map();
    this.projectiles = [];
    this.hazards = [];
    this.arts = new BattleArts(this);
    this.buffs = {};
    this.time = 0;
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
  get nextBoss() { return bossForStage(this.config,this.nextBossStage); }
  get gate() { return this.config.balance.cultivation.gates[this.engine.state.player.realm]; }
  get blocked() { return this.stages.current > this.gate && this.stages.current <= this.config.stages.length; }
  get completed() { return this.stages.current > this.config.stages.length; }
  get waveTotal() { return this.currentBossStage ? 1 : this.balance.minWaves; }

  spawn(definition, slot, x, y) {
    const stage = this.stages.current;
    const boss = definition.drop === 'boss';
    const hp = Math.round(this.balance.maxHp * this.balance.hpGrowth ** (stage - 1) * definition.hp * (boss ? this.balance.bossHp : 1));
    return { ...definition, slot, x, y, hp, maxHp: hp, age: 0, attackArt:this.config['monster-arts'][definition.id],
      attack: this.balance.monsterAttack * this.balance.attackGrowth ** (stage - 1) * definition.attack * (boss ? this.balance.bossAttack : 1),
      defense: this.balance.monsterDefense * this.balance.defenseGrowth ** (stage - 1),
      next: (boss ? 1.5 : .92) + slot * .34, phase: 1, flash: 0 };
  }

  openWave(restoring = false) {
    const { stages } = this;
    if (!restoring) stages.wave++;
    this.resume = true;
    const stage = stages.current;
    const currentBoss=bossForStage(this.config,stage);
    if (currentBoss) {
      if (!stages.bossDown) {
        const entity = this.spawn(currentBoss,0,.69,.61);
        const checkpoint = restoring&&matchingBossCheckpoint(this.config,stage,stages.bossCheckpoint);
        if (checkpoint) {
          entity.hp = entity.maxHp*checkpoint.ratio;
          entity.age = checkpoint.age;
          entity.phase = checkpoint.phase ?? (checkpoint.ratio<entity.phases[1] ? 3 : checkpoint.ratio<entity.phases[0] ? 2 : 1);
        }
        this.enemies.push(entity);
        this.engine.say(currentBoss.story,'sys');
        this.engine.banner(currentBoss.name+' · 降临');
      }
    }
    for (const [index,definition] of waveRoster(this.config,stage,stages.wave,currentBoss).entries()) {
      const slot = currentBoss ? index+1 : index;
      if (stages.defeated.includes(slot)) continue;
      const [x, y] = entrance[this.currentBossStage ? index + 1 : index];
      this.enemies.push(this.spawn(definition,slot,x,y));
    }
    this.status = this.currentBossStage ? '首领来袭' : '自动战斗';
  }

  syncFighters(dt, active, formation) {
    const visible = active.slice(0, this.balance.maxFighters);
    const chosen = new Set(active.map(unit => unit.id));
    const danger = this.enemies.filter(enemy => enemy.cast).flatMap(enemy => enemy.cast.areas);
    for (const pool of this.hazards) danger.push(...pool.areas);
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
      const desired = danger.length && fighter.visible ? dodgePosition(point,danger) : point;
      if (fighter.visible && desired !== point && !fighter.dodged) {
        fighter.dodged = true;
        fighter.after = .5;
        fighter.dodgeAngle = Math.atan2(desired.y-fighter.y,desired.x-fighter.x);
        this.engine.events.emit('evade', { x: fighter.x, y: fighter.y, type: unit.type });
      } else if (desired === point) fighter.dodged = false;
      const pace = Math.min(1, dt * (desired === point ? 5 : 10) * this.fighterTempo(fighter));
      fighter.prevX=fighter.x;
      fighter.prevY=fighter.y;
      fighter.step = Math.hypot(desired.x-fighter.x,desired.y-fighter.y)*pace/Math.max(dt,.001);
      fighter.x += (desired.x - fighter.x) * pace;
      fighter.y += (desired.y - fighter.y) * pace;
    });
  }

  fighterTempo(fighter) { return fighter.snared?.until > this.time ? fighter.snared.factor : 1; }

  update(dt) {
    this.time += dt;
    const { progression, state } = this.engine;
    const { player } = state;
    const active = progression.active;
    const formation = progression.formation;
    this.syncFighters(dt, active, formation);
    for (const enemy of this.enemies) {
      enemy.prevX=enemy.x;
      enemy.prevY=enemy.y;
      enemy.step=0;
    }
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
      this.wait = Math.max(0,this.wait-dt);
      if (this.wait > 1e-9) return;
      if (!this.resume && this.stages.wave > 0) this.openWave(true);
      else if (this.resume && this.stages.wave >= this.waveTotal) {
        this.engine.rewards.clear();
        this.resume = false;
      } else {
        this.stages.defeated = [];
        this.openWave();
      }
      return;
    }
    this.updateHazards();
    for (const enemy of this.enemies) if (enemy.hp > 0) this.updateEnemy(enemy, dt);
    this.updateProjectiles(dt);
    const bonuses = progression.bonuses;
    const combos = progression.combos;
    for (const fighter of this.fighters.values()) {
      fighter.next -= dt * this.fighterTempo(fighter);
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
      this.hazards = [];
      this.wait = this.stages.wave >= this.waveTotal ? this.balance.stageDelay : this.balance.waveDelay;
      this.status = '收整剑阵';
      this.engine.commit();
    }
    if (player.hp <= 0) {
      progression.heal(progression.maxHp * this.balance.wallRecover);
      this.enemies = [];
      this.special = null;
      this.projectiles = [];
      this.hazards = [];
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
    const slow = this.arts.slow(enemy);
    const art = enemy.attackArt;
    enemy.age += dt;
    enemy.flash = Math.max(0,enemy.flash-dt*2.5);
    if (enemy.cast) {
      enemy.cast.remaining -= dt;
      if (enemy.cast.remaining <= 1e-9) {
        const cast = enemy.cast;
        cast.remaining = 0;
        const hit = this.resolveMonsterCast(cast,1,enemy);
        enemy.released = { cast, at:this.time };
        enemy.cast = null;
        if (this.special === cast) this.special = null;
        this.engine.events.emit('monsterImpact',{ ...cast, hit });
        if (cast.empowered) this.engine.events.emit('dangerBurst',cast);
        if (art.after) this.hazards.push({ ...cast, ticks:art.after[0], next:this.time+art.after[1] });
      }
      return;
    }
    enemy.next -= dt*slow;
    if (!enemy.released || this.time-enemy.released.at >= .30) enemy.released = null;
    if (enemy.released) return;

    const dx = center.x-enemy.x;
    const dy = center.y-enemy.y;
    const gap = Math.hypot(dx,dy);
    const footprint = art.shape === 'circle' ? art.width : art.length;
    const near = art.aim === 'self' ? Math.min(enemy.range,footprint*.78) :
      Math.min(enemy.range+(enemy.slot%3)*.027,art.castRange*.79);
    if (gap > near && enemy.drop !== 'boss') {
      const speed = dt*enemy.speed*slow*(this.engine.progression.formation.mode === '爆炸' && this.engine.progression.active.length >= 18 ? .68 : 1);
      enemy.x += dx/gap*speed;
      enemy.y += dy/gap*speed;
      enemy.step=speed/Math.max(dt,.001);
    }
    if (enemy.next > 0) return;
    const visible = [...this.fighters.values()].filter(unit => unit.visible);
    const front = visible.reduce((best,unit) =>
      Math.hypot(unit.x-enemy.x,unit.y-enemy.y) < Math.hypot(best.x-enemy.x,best.y-enemy.y) ? unit : best,visible[0] ?? center);
    const empowered = enemy.drop === 'boss' && enemy.phase >= 2;
    if (!empowered && Math.hypot(front.x-enemy.x,front.y-enemy.y) > art.castRange) return;
    if (enemy.drop !== 'boss' && this.enemies.filter(unit => unit.drop !== 'boss' && unit.cast).length >= this.balance.monsterCastLimit) return;
    enemy.next = Math.max(.25,(enemy.attackRate-art.windup)/(enemy.phase===3 ? 1.45 : 1));
    const cast = prepareMonsterSkill(enemy,front,art);
    if (empowered) {
      this.special = cast;
      this.engine.say(enemy.name+' 施展「'+enemy.skill+'」','sys');
    }
    enemy.cast = cast;
    this.engine.events.emit('monsterCast',cast);
  }

  updateHazards() {
    for (const pool of this.hazards) {
      if (pool.next > this.time) continue;
      const [,period,damage] = pool.profile.after;
      const hit = this.resolveMonsterCast(pool,damage);
      this.engine.events.emit('monsterImpact',{ ...pool, hit, pulse:true });
      pool.next += period;
      pool.ticks--;
    }
    this.hazards = this.hazards.filter(pool => pool.ticks > 0);
  }

  resolveMonsterCast(cast, ratio = 1, attacker) {
    const visible = [...this.fighters.values()].filter(unit => unit.visible);
    const caught = defendersInZones(visible,cast.areas);
    const { snare,pierce } = cast.profile;
    if (snare) {
      const [factor,seconds] = snare;
      for (const fighter of caught) {
        if (factor <= this.fighterTempo(fighter)) fighter.snared = { factor,until:this.time+seconds };
      }
    }
    if (!caught.length && !cast.chip) return 0;
    const coverage = caught.length/Math.max(visible.length,1);
    const exposure = cast.chip ? cast.chip+(1-cast.chip)*coverage : .72+.28*coverage;
    const dealt = this.damageGate(cast.damage*ratio,exposure,pierce ?? 0);
    if (dealt >= 1) this.engine.events.emit('monsterDamage',{ amount:Math.round(dealt),color:cast.profile.accent });
    if (attacker && caught.length && cast.empowered && cast.profile.leech) {
      const [scale,cap]=cast.profile.leech;
      const healing=Math.min(attacker.maxHp-attacker.hp,dealt*scale,attacker.maxHp*cap);
      if(healing>0) {
        attacker.hp+=healing;
        this.saveBossCheckpoint(attacker);
        this.engine.events.emit('monsterHeal',{ x:attacker.x,y:attacker.y,amount:Math.round(healing) });
      }
    }
    return dealt;
  }

  damageGate(attack,dangerScale = 1,pierce = 0) {
    const { state,progression } = this.engine;
    const taken = hitAmount(attack,1,0,progression.defense*(1-pierce),this.balance).damage;
    const count = progression.active.length;
    const guard = count===1 ? this.balance.guardSolo : progression.formation.count>=3 ? .83 : 1;
    const cap = progression.maxHp*(this.currentBossStage ? this.balance.maxBossHit : this.balance.maxNormalHit);
    const before = state.player.hp;
    state.player.hp = Math.max(0,before-Math.min(cap,taken)*dangerScale*guard*
      (this.buffs.flag>0 ? .73 : 1)*(1-this.arts.buff('guard')));
    return before-state.player.hp;
  }

  launch(strike) {
    const flight = this.balance.swordFlight[strike.mode]*(strike.trajectory?.flight ?? 1);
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
      const phases = enemy.phases;
      const ratio = enemy.hp / enemy.maxHp;
      const phase = ratio < phases[1] ? 3 : ratio < phases[0] ? 2 : 1;
      if (phase > enemy.phase) {
        enemy.phase = phase;
        this.engine.say(enemy.name + (phase === 3 ? ' 进入狂暴！' : ' 凝聚妖力，开始释放绝技。'), 'sys');
        this.engine.banner(phase === 3 ? '首领 · 狂暴' : '首领 · 妖力苏醒');
      }
      this.saveBossCheckpoint(enemy);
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

  saveBossCheckpoint(enemy) {
    this.stages.bossCheckpoint = {
      id:enemy.id, ratio:enemy.hp/enemy.maxHp, age:Math.min(enemy.age,this.balance.bossWard), phase:enemy.phase
    };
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
