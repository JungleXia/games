import { byId } from '../core/GameConfig.js';
import { hitAmount } from './DamageCalculator.js';
import { selectForArt, artMultiplier } from './AttackGeometry.js';
import { attackTargets, distance } from './SwordManager.js';

export class BattleArts {
  constructor(battle) {
    this.battle = battle;
    this.engine = battle.engine;
    this.catalog = this.engine.config['combat-arts'];
    this.comboTimers = new Map();
    this.wards = {};
  }

  buff(key) {
    const active = this.wards[key];
    return active?.until > this.battle.time ? active.power : 0;
  }

  applyBuff(key, pair) {
    if (!pair) return;
    const [power, duration] = pair;
    if (power >= this.buff(key)) this.wards[key] = { power, until:this.battle.time + duration };
  }

  attack(fighter, stats, formation, bonuses, enemies, unlockedCombos) {
    const unit = fighter.unit;
    const ranked = [...enemies].sort((a,b) => distance(fighter,a)-distance(fighter,b));
    const boss = this.battle.boss;
    const anchor = boss?.hp > 0 && Math.random() < .55 ? boss : ranked[(unit.id - 1) % Math.min(ranked.length,3)];
    const { config } = this.engine;
    const sword = this.catalog.swords[stats.sword.id];
    const base = stats.attack * formation.power * (1 + bonuses.formation + this.buff('boost')) *
      (this.battle.buffs.sword > 0 ? byId(config.gifts,'sword').effect : 1) *
      (this.battle.buffs.flag > 0 ? byId(config.gifts,'flag').effect : 1) * (fighter.visible ? 1 : .42);
    const trajectory = byId(config.characters,unit.type).trajectory;
    const details = { from:fighter, anchor, enemies, owner:unit.owner, base, crit:stats.crit, visible:fighter.visible, trajectory };
    if (fighter.visible) this.engine.events.emit('fighterAction',{ id:unit.id, x:anchor.x,y:anchor.y });
    this.cast(sword, { ...details, base:base*(1+(stats.count-1)*.28), sprite:stats.sword.id });

    if (stats.sword.id === 'sword-0' && formation.targets > 1) {
      for (const target of attackTargets(enemies,anchor,formation.mode,formation.targets,fighter).slice(1)) {
        const hit = hitAmount(base*.24,1,stats.crit,this.defense(target),this.battle.balance);
        this.battle.launch({ from:fighter, target, mode:formation.mode,color:'#dcf4de',owner:unit.owner, ...hit, visible:fighter.visible, trajectory });
      }
    }

    const gear = this.engine.state.artifacts[unit.artifact];
    const skills = this.engine.state.skills.levels;
    const options = [];
    if (gear) options.push(['artifact:'+unit.artifact, this.catalog.artifacts[unit.artifact], 1+(gear.level-1)*.075+gear.refine*.045, 2.6]);
    if (unit.skill) options.push(['skill:'+unit.skill, this.catalog.skills[unit.skill], 1+((skills[unit.skill] ?? 1)-1)*.20, 2.1]);
    options.push(['innate',this.catalog.characters[unit.type],1,3.6]);
    for (const [key, art, rank, opening] of options) {
      fighter.artTimers[key] ??= this.battle.time + opening + (unit.id % 4)*.36;
      if (fighter.artTimers[key] > this.battle.time) continue;
      if (this.cast(art,{ ...details, base:base*rank, announce:true, relic:key.startsWith('artifact:') ? unit.artifact : '' })) {
        fighter.artTimers[key] = this.battle.time + art.cooldown;
        break;
      }
    }

    if (!fighter.visible || (this.nextCombo ?? 6) > this.battle.time) return;
    for (const combo of unlockedCombos) {
      const key = combo.ids.join('+');
      if ((this.comboTimers.get(key) ?? 0) > this.battle.time) continue;
      if (!this.cast(this.catalog.combos[key],{ ...details, announce:true })) continue;
      this.comboTimers.set(key,this.battle.time+this.catalog.combos[key].cooldown);
      this.nextCombo = this.battle.time + 1.1;
      break;
    }
  }

  cast(art, { from, anchor, enemies, owner, base, crit = 0, visible = true, announce = false, sprite, relic, forceCrit = false, trajectory }) {
    const selection = selectForArt(art,from,anchor,enemies);
    const { targets, origin, aim, center, direction } = selection;
    const supported = art.guard || art.heal || art.boost;
    if (!targets.length && !supported) return false;
    this.applyBuff('guard',art.guard);
    this.applyBuff('boost',art.boost);
    if (art.heal) this.restoreShield(owner,this.engine.progression.maxHp*art.heal);
    const visual = { art, origin, aim, center, direction, relic, announce, fighterId:from.unit?.id,
      marks:targets.slice(0,12).map(unit => ({ x:unit.x,y:unit.y })) };
    if (visible && announce) this.engine.events.emit('artCast',visual);
    if (visible && !targets.length) this.engine.events.emit('artImpact',visual);
    const chain = art.geometry === 'chain';
    for (const [index,target] of targets.entries()) {
      const launchFrom = chain && index ? targets[index-1] : from;
      const branch = Boolean(chain && art.element);
      const impact = visible && (branch || index===0) ? visual : null;
      const amount = hitAmount(base,artMultiplier(art,index),crit+(art.crit ?? 0),
        this.defense(target)*(1-(art.pierce ?? 0)),this.battle.balance,forceCrit);
      this.battle.launch({ from:launchFrom, target, mode:art.mode, owner, ...amount,
        art, color:art.color, accent:art.accent, sprite, visible:visible && index < 6, variant:index, trajectory,
        delay:chain ? index*this.battle.balance.swordFlight[art.mode]*(trajectory?.flight ?? 1) : 0,
        impact, branch });
    }
    return true;
  }

  defense(enemy) {
    return enemy.defense * (1-(enemy.expose?.until > this.battle.time ? enemy.expose.power : 0));
  }

  slow(enemy) {
    return enemy.slow?.until > this.battle.time ? enemy.slow.factor : 1;
  }

  impact(strike, damage) {
    const { art, target, owner } = strike;
    if (strike.impact) {
      const visual = strike.branch ? { ...strike.impact, origin:strike.from, center:target, marks:[target] } : strike.impact;
      this.engine.events.emit('artImpact',visual);
    }
    if (!art || !damage) return;
    const boss = target.drop === 'boss';
    if (target.hp > 0) {
      if (art.slow) {
        const [factor, seconds] = art.slow;
        const adjusted = boss ? (1+factor)/2 : factor;
        if (adjusted <= this.slow(target)) target.slow = { factor:adjusted, until:this.battle.time+seconds*(boss ? .55 : 1) };
      }
      if (art.expose) {
        const [power, seconds] = art.expose;
        if (target.expose?.until <= this.battle.time || power >= (target.expose?.power ?? 0)) target.expose = { power, until:this.battle.time+seconds };
      }
      if (art.burn) {
        const [scale,ticks,interval] = art.burn;
        const tick = damage*scale;
        if (!target.burning || tick >= target.burning.damage) {
          target.burning = { damage:tick, ticks, interval, next:Math.min(target.burning?.next ?? Infinity,this.battle.time+interval), owner, art };
        }
      }
    }
    if (art.drain) this.restoreShield(owner,damage*art.drain);
  }

  restoreShield(owner,amount) {
    const recovered = this.engine.progression.heal(amount);
    this.engine.audience.contribute(owner,'heal',recovered);
    if (recovered >= 1) this.engine.events.emit('artHeal',Math.round(recovered));
  }

  updateEnemy(enemy) {
    const burn = enemy.burning;
    if (!burn || burn.next > this.battle.time) return;
    this.battle.hit(enemy,burn.damage,burn.owner,false,burn.art);
    burn.next += burn.interval;
    if (--burn.ticks === 0) enemy.burning = null;
  }
}
