import { byId, clamp } from '../core/GameConfig.js';

export class CaveSystem {
  constructor(engine) { this.engine = engine; }
  get data() { return this.engine.state.cave; }

  rate(building) {
    const room = this.data.rooms[building.id];
    const assignment = this.engine.config.balance.cave.assignment;
    return building.rate * room.level * (room.assigned ? assignment : 1);
  }

  advance(now, offline = false) {
    const cave = this.data;
    const cap = this.engine.config.balance.cave.limit;
    const elapsed = clamp((now - cave.accounted) / 3600000, 0, cap);
    cave.accounted = Math.max(cave.accounted, now);
    if (elapsed === 0) return;
    for (const building of this.engine.config.buildings) {
      const room = cave.rooms[building.id];
      const output = this.rate(building) * elapsed;
      if (offline) {
        const full = Math.floor(output);
        if (full) cave.offline[building.resource] = (cave.offline[building.resource] ?? 0) + full;
        room.stored += output - full;
      } else room.stored += output;
      room.stored = Math.min(room.stored, this.rate(building) * cap);
    }
  }

  grant(id, amount) {
    if (id === 'stones') this.engine.rewards.grant({ stones: amount });
    else if (id === 'qi') this.engine.rewards.grant({ qi: amount });
    else this.engine.progression.addItem(id, amount);
  }

  claimOffline() {
    const loot = Object.entries(this.data.offline);
    if (!loot.length) return false;
    this.data.offline = {};
    for (const [id, amount] of loot) this.grant(id, amount);
    return true;
  }

  action(id, action, memberId = 0) {
    this.advance(Date.now());
    const building = byId(this.engine.config.buildings, id);
    if (!building) throw new Error('建筑不存在');
    const room = this.data.rooms[id];
    const progression = this.engine.progression;
    if (action === 'claim') {
      const quantity = Math.floor(room.stored);
      if (quantity <= 0) throw new Error('尚无可领取的产出');
      room.stored -= quantity;
      this.grant(building.resource, quantity);
    } else if (action === 'upgrade') {
      const ceiling = Math.min(this.engine.config.balance.cave.max, 2 + this.engine.state.player.realm);
      if (room.level >= ceiling) throw new Error('请提升宗门境界以解锁更高建筑等级');
      progression.spend(this.cost(room));
      room.level++;
      progression.metric('builds');
    } else if (action === 'assign') {
      const members = this.engine.state.characters;
      const member = members.find(item => item.id === memberId);
      if (memberId && (!member || Object.values(this.data.rooms).some(other => other !== room && other.assigned === memberId))) throw new Error('该弟子已被派往其他建筑');
      if (member?.active && progression.active.length === 1) throw new Error('至少需要一名弟子出战');
      if (member) member.active = false;
      room.assigned = memberId;
      this.engine.updateFormation();
    }
  }

  cost(room) {
    const { startCost, growth } = this.engine.config.balance.cave;
    return Math.round(startCost * growth ** (room.level - 1));
  }
}
