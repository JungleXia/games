export class RewardSystem {
  constructor(engine) { this.engine = engine; }
  get state() { return this.engine.state; }
  get config() { return this.engine.config; }

  grant({ stones = 0, exp = 0, qi = 0 }, scale = 1) {
    const progression = this.engine.progression;
    const earned = Math.round(stones * scale);
    this.state.player.stones += earned;
    progression.gainExp(Math.round(exp * scale));
    progression.addQi(Math.round(qi * scale));
    return earned;
  }

  defeat(enemy, owner) {
    const { progression, audience } = this.engine;
    const { stages, player } = this.state;
    const stage = stages.current;
    const drop = this.config.drops[enemy.drop];
    const scale = 1 + (stage - 1) * .055;
    player.realmKills++;
    progression.metric('kills');
    audience.contribute(owner, 'kills', 1);
    for (const [id, probability] of Object.entries(drop.loot)) {
      if (Math.random() < probability || id === 'qi-orb' && enemy.slot % 2 === 0) progression.addItem(id);
    }
    const stones = this.grant(drop, scale);
    if (enemy.drop === 'boss') {
      progression.metric('bosses');
      const index = Math.floor(stage / this.config.balance.battle.bossEvery) - 1;
      const pill = this.config.balance.cultivation.pills[player.realm];
      if (pill) progression.addItem(pill, 2);
      const id = ['mirror','fire','thunder','array','twin'][index % this.config.artifacts.length];
      if (progression.addArtifact(id)) {
        const target = progression.active.find(member => !member.artifact);
        if (target) progression.equip(target, 'artifact', id);
      } else progression.addItem('shard', 2);
      const sword = this.config.swords[1 + index % (this.config.swords.length - 1)];
      progression.addItem(sword.id);
      progression.rollSkills();
      this.engine.say(enemy.name + ' 已伏诛 · 灵石 +' + stones + ' · 获得' + sword.name, 'sys');
    } else if (enemy.drop === 'elite') {
      this.engine.say('击破 ' + enemy.name + ' · 灵石 +' + stones, 'sys');
    }
  }

  clear() {
    const { stages } = this.state;
    const completed = stages.current;
    const stones = this.grant(this.config.drops.clear, 1 + completed * .07);
    stages.cleared = completed;
    stages.current++;
    stages.wave = 0;
    stages.defeated = [];
    stages.bossDown = false;
    stages.bossCheckpoint = null;
    this.engine.progression.metric('cleared');
    this.engine.progression.heal(this.engine.progression.maxHp * this.config.balance.battle.stageRecover);
    if (completed % this.config.balance.battle.bossEvery === 0) {
      this.engine.audience.settle(completed);
      this.state.sect.ranks = {};
    }
    this.engine.say('第 ' + completed + ' 关告捷 · 灵石 +' + stones, 'sys');
    this.engine.banner('第 ' + completed + ' 关 · 告捷');
    this.engine.commit();
  }
}
