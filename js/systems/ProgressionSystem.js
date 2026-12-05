import { byId, clamp, localDay } from '../core/GameConfig.js';
import { emptyMetrics, makeCharacter } from '../core/GameState.js';

export class ProgressionSystem {
  constructor(engine) { this.engine = engine; }
  get state() { return this.engine.state; }
  get config() { return this.engine.config; }
  get training() { return this.config.balance.training; }
  count(id) { return this.state.inventory.items[id] ?? 0; }

  daily() {
    const data = this.state.achievements;
    const day = localDay();
    if (data.day === day) return;
    data.day = day;
    data.daily = emptyMetrics();
    data.claimed = data.claimed.filter(id => !id.startsWith('daily-'));
  }

  metric(id, amount = 1) {
    this.daily();
    this.state.sect.metrics[id] += amount;
    this.state.achievements.daily[id] += amount;
  }

  addItem(id, amount = 1) {
    const items = this.state.inventory.items;
    const count = (items[id] ?? 0) + amount;
    if (count < 0) throw new Error('材料不足');
    if (count === 0) delete items[id];
    else items[id] = count;
  }

  spend(stones, materials = {}) {
    if (this.state.player.stones < stones) throw new Error('灵石不足');
    for (const [id, amount] of Object.entries(materials)) {
      if (this.count(id) < amount) throw new Error((byId(this.config.items, id)?.name ?? '材料') + '不足');
    }
    this.state.player.stones -= stones;
    for (const [id, amount] of Object.entries(materials)) this.addItem(id, -amount);
  }

  get qiCap() {
    const { qi, qiGrowth } = this.config.balance.cultivation;
    return Math.ceil(qi * (1 + this.state.player.realm * qiGrowth));
  }

  addQi(amount) {
    const player = this.state.player;
    player.cultivation += amount;
    player.qi = Math.min(this.qiCap, player.qi + amount);
    this.checkMinor();
  }

  checkMinor() {
    const { player } = this.state;
    const { thresholds, kills, minors } = this.config.balance.cultivation;
    while (player.minor < 3 && player.qi / this.qiCap * 100 >= thresholds[player.minor] && player.realmKills >= kills[player.minor] && this.count('qi-orb')) {
      this.addItem('qi-orb', -1);
      player.minor++;
      this.engine.say('修为精进，已达' + minors[player.minor] + '。', 'sys');
    }
  }

  get realmLabel() {
    const { realm, minor } = this.state.player;
    const { realms, minors } = this.config.balance.cultivation;
    return realms[realm] + minors[minor];
  }

  get active() { return this.state.characters.filter(character => character.active); }

  get formation() {
    const count = this.active.length;
    return this.config.formations.reduce((best,item) => item.count <= count && item.realm <= this.state.player.realm ? item : best);
  }

  get bonuses() {
    const stats = { attack: 0, speed: 0, guard: 0, crit: 0, formation: 0 };
    for (const definition of this.config.skills) {
      if (this.state.skills.levels[definition.id]) stats[definition.stat] += definition.value * this.state.skills.levels[definition.id] * .3;
    }
    for (const combo of this.combos) if (combo.mode === 'formation') stats.formation += combo.effect;
    return stats;
  }

  get combos() {
    return this.config.combos.filter(combo => combo.ids.every(id => this.state.skills.levels[id]));
  }

  stageMastery(key) {
    const growth = this.config.balance.growth;
    return growth[key] ** Math.max(0, this.state.stages.cleared - growth.stageMasteryStart);
  }

  get maxHp() {
    const { initial, growth } = this.config.balance;
    const { level, realm, minor } = this.state.player;
    const mirror = this.equipped('mirror');
    return Math.round(initial.hp * Math.pow(growth.hp, Math.min(level - 1, 120)) * (1 + realm * growth.realm + minor * growth.minor + this.bonuses.guard + mirror * .16) * this.stageMastery('stageShield'));
  }

  get defense() {
    const { initial, growth } = this.config.balance;
    return initial.defense * Math.pow(growth.defense, Math.min(this.state.player.level - 1, 100)) + this.equipped('mirror') * 35;
  }

  equipped(id) {
    if (!this.state.artifacts[id]) return 0;
    const wearing = this.active.some(member => member.artifact === id);
    const item = this.state.artifacts[id];
    return wearing ? item.level + item.refine * .4 : 0;
  }

  get power() {
    const { attack, defense } = this.config.balance.initial;
    const fighters = this.active;
    return Math.round(this.maxHp * .43 + (attack + defense) * (1 + this.state.player.realm * .4) + fighters.reduce((sum, unit) => sum + (unit.level + unit.realm) * 58, 0) * this.formation.power);
  }

  fighter(member, bonus = this.bonuses) {
    const { initial, growth, battle } = this.config.balance;
    const { level, realm, minor } = this.state.player;
    const profile = byId(this.config.characters, member.type);
    const sword = byId(this.config.swords, member.sword);
    const artifact = byId(this.config.artifacts, member.artifact);
    const skill = byId(this.config.skills, member.skill);
    const technique = skill ? skill.value * this.state.skills.levels[skill.id] : 0;
    const gear = artifact ? this.state.artifacts[artifact.id] : null;
    const swordLevel = this.state.inventory.swordLevels[sword.id] ?? 1;
    const attack = initial.attack * profile.cap * Math.pow(growth.attack, Math.min(level - 1, 105)) *
      (1 + realm * growth.realm + minor * growth.minor + bonus.attack) * (1 + (member.level - 1) * this.training.attackLevel + member.realm * this.training.attackRealm) *
      sword.mult * this.stageMastery('stageAttack') * (1 + (swordLevel - 1) * .14) *
      (artifact ? artifact.mult + (gear.level - 1) * .11 + gear.refine * .08 : 1) *
      (1 + (skill?.stat === 'attack' ? technique : 0));
    return {
      attack, hp: Math.round(initial.hp * Math.pow(growth.hp, member.level - 1)), defense: Math.round(initial.defense * Math.pow(growth.defense, member.level - 1)),
      speed: profile.speed * (1 + bonus.speed + (skill?.stat === 'speed' ? technique : 0) + (artifact?.id === 'twin' ? .18 : 0)),
      crit: .09 + bonus.crit + (skill?.stat === 'crit' ? technique : 0) + (profile.id === 5 ? .08 : 0),
      interval: battle.attackInterval, sword, count: initial.swords + Math.floor(member.realm / 2)
    };
  }

  recruit(owner) {
    const roster = this.state.characters;
    if (roster.length >= this.config.balance.recruit.max) throw new Error('宗门名册已满');
    if (owner !== '你' && roster.some(member => member.owner === owner)) throw new Error('这位观众已经加入宗门');
    this.spend(this.config.balance.recruit.cost);
    this.addItem('sword-0');
    const member = makeCharacter(roster.length + 1, roster.length % this.config.characters.length, owner);
    roster.push(member);
    this.metric('recruits');
    this.engine.audience.contribute(owner, 'summon', 1);
    this.engine.say(owner + ' 御剑入阵 · ' + byId(this.config.characters, member.type).name, 'sys');
    this.engine.updateFormation();
    this.engine.commit();
  }

  equip(member, field, id) {
    if (field === 'sword') {
      const uses = this.state.characters.filter(other => other !== member && other.sword === id).length;
      if (!byId(this.config.swords, id) || this.count(id) <= uses) throw new Error('该飞剑没有空闲数量');
    } else {
      if (id && !Object.hasOwn(field === 'artifact' ? this.state.artifacts : this.state.skills.levels, id)) throw new Error('尚未获得');
      if (id && field === 'artifact' && this.state.characters.some(other => other !== member && other.artifact === id)) throw new Error('这件法宝已被其他弟子装备');
    }
    member[field] = id;
  }

  memberAction(id, action) {
    const member = this.state.characters.find(unit => unit.id === id);
    if (!member) throw new Error('弟子不存在');
    if (action === 'level') {
      if (member.level >= 100) throw new Error('弟子已达最高等级');
      this.spend(this.memberCost(member));
      member.level++;
    } else if (action === 'realm') {
      if (member.realm >= this.state.player.realm) throw new Error('宗门境界还需提升');
      if (member.level < this.training.realmMinLevel + member.realm * this.training.realmLevelStep) throw new Error('弟子等级未达要求');
      this.spend(this.training.realmCost + member.realm * this.training.realmCostGrowth, { 'qi-orb': this.training.realmOrbs });
      member.realm++;
    } else if (action === 'active') {
      if (member.active && this.active.length === 1) throw new Error('至少需要一名弟子出战');
      if (!member.active && Object.values(this.state.cave.rooms).some(room => room.assigned === member.id)) throw new Error('请先结束该弟子的洞府派遣');
      member.active = !member.active;
    }
    this.engine.updateFormation();
  }

  memberCost(member) { return Math.round(this.training.levelCost * this.training.levelCostGrowth ** (member.level - 1)); }

  artifactAction(id, action) {
    const definition = byId(this.config.artifacts, id);
    if (!definition) throw new Error('未知法宝');
    const item = this.state.artifacts[id];
    if (action === 'unlock' && !item) {
      this.spend(this.training.artifactUnlock, { shard: this.training.artifactShards });
      this.addArtifact(id);
    } else if (!item) throw new Error('尚未获得');
    else if (action === 'level' && item.level < 10) {
      this.spend(this.training.artifactUpgrade * item.level, { shard: this.training.artifactLevelShards });
      item.level++;
    } else if (action === 'refine' && item.refine < 5) {
      this.spend(this.training.artifactRefine * (1 + item.refine), { stone: this.training.artifactRefineStones + item.refine });
      item.refine++;
    } else if (action === 'equip') {
      const target = this.active.find(member => !member.artifact) ?? this.active[0];
      this.equip(target, 'artifact', id);
    }
  }

  addArtifact(id) {
    if (this.state.artifacts[id]) return false;
    this.state.artifacts[id] = { level: 1, refine: 0 };
    this.metric('artifacts');
    this.engine.say('获得法宝 · ' + byId(this.config.artifacts, id).name, 'sys');
    return true;
  }

  skillAction(id, choice = false) {
    if (!byId(this.config.skills, id)) throw new Error('未知功法');
    const skills = this.state.skills;
    const level = skills.levels[id] ?? 0;
    if (level === 3) throw new Error('功法已达三级');
    if (choice && !skills.choices.includes(id)) throw new Error('该功法不在本次参悟选项中');
    if (!choice) this.spend(this.training.skillLearn + level * this.training.skillUpgrade, { page: 1 + level });
    skills.levels[id] = level + 1;
    if (!level) this.metric('learned');
    if (choice) skills.choices = [];
  }

  rollSkills() {
    const skills = this.state.skills;
    if (skills.choices.length) return;
    const pool = this.config.skills.filter(skill => (skills.levels[skill.id] ?? 0) < 3);
    while (skills.choices.length < 3 && pool.length) {
      let point = Math.random() * pool.reduce((sum, item) => sum + item.weight * (skills.levels[item.id] ? .6 : 1), 0);
      const selected = pool.findIndex(item => (point -= item.weight * (skills.levels[item.id] ? .6 : 1)) <= 0);
      skills.choices.push(pool.splice(Math.max(0, selected), 1)[0].id);
    }
    if (skills.choices.length) this.engine.events.emit('skillOffer', skills.choices);
  }

  inventoryAction(id, action) {
    const item = byId(this.config.items, id);
    const sword = byId(this.config.swords, id);
    if (!this.count(id)) throw new Error('道具不足');
    if (action === 'sell') {
      if (sword && this.state.characters.filter(member => member.sword === id).length >= this.count(id)) throw new Error('请先卸下正在装备的飞剑');
      this.addItem(id, -1);
      this.state.player.stones += sword ? 58 : item.sell;
    } else if (sword && action === 'enhance') {
      const level = this.state.inventory.swordLevels[id] ?? 1;
      if (level >= 10) throw new Error('飞剑已达十级');
      this.spend(this.training.swordEnhance * level, { stone: level });
      this.state.inventory.swordLevels[id] = level + 1;
    } else if (action === 'use') {
      if (id === 'qi-orb' || id === 'spirit-pearl') {
        if (this.state.player.qi >= this.qiCap) throw new Error('灵气已满');
        this.addItem(id, -1);
        this.addQi(id === 'qi-orb' ? this.config.drops.changes.qiOrb : this.config.drops.changes.spiritPearl);
      } else if (id === 'herb') {
        this.spend(0, { herb: 4 });
        this.addItem('pill-1');
      } else if (id === 'beast') {
        this.engine.gifts.send('beast', '你', true);
        this.addItem(id, -1);
      } else if (sword) this.equip(this.active[0], 'sword', id);
    }
  }

  taskProgress(task) {
    const source = task.category === '每日任务' ? this.state.achievements.daily : this.state.sect.metrics;
    return source[task.metric];
  }

  claimTask(id) {
    this.daily();
    const task = byId(this.config.tasks, id);
    if (!task || this.taskProgress(task) < task.goal || this.state.achievements.claimed.includes(id)) return false;
    this.state.achievements.claimed.push(id);
    this.state.player.stones += task.reward;
    return true;
  }

  gainExp(amount) {
    const player = this.state.player;
    const { exp, expCurve } = this.config.balance.growth;
    player.exp += amount;
    while (player.level < 10000 && player.exp >= exp * player.level ** expCurve) {
      player.exp -= Math.ceil(exp * player.level ** expCurve);
      const oldMax = this.maxHp;
      player.level++;
      player.hp += this.maxHp - oldMax;
      this.engine.say('宗门等级提升至 ' + player.level + '。', 'sys');
    }
    player.exp = Math.max(0, player.exp);
  }

  heal(amount) {
    const previous = this.state.player.hp;
    this.state.player.hp = clamp(previous + amount, 0, this.maxHp);
    return this.state.player.hp - previous;
  }
}
