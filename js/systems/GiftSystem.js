import { byId } from '../core/GameConfig.js';

export class GiftSystem {
  constructor(engine) {
    this.engine = engine;
    this.autoCooldowns = new Map();
  }

  remaining(id, automatic = false) {
    if (automatic) return Math.max(0, Math.ceil((this.autoCooldowns.get(id) ?? 0) - this.engine.wallTime));
    const ending = this.engine.state.sect.giftCooldowns[id] ?? 0;
    const cooldown = Math.ceil(byId(this.engine.config.gifts, id)?.cooldown ?? 0);
    return Math.max(0, Math.min(cooldown, Math.ceil((ending - Date.now()) / 1000)));
  }

  send(id, owner = '你', item = false) {
    const gift = byId(this.engine.config.gifts, id);
    if (!gift) throw new Error('礼物不存在');
    if (this.engine.paused) throw new Error('请先继续战斗');
    const automatic = owner !== '你';
    const left = this.remaining(id, automatic);
    if (left > 0 && !item) throw new Error(gift.name + '还需冷却 ' + left + ' 秒');
    const { audience, battle, progression, rewards } = this.engine;
    if (id === 'stones') rewards.grant({ stones: gift.effect });
    else if (id === 'heal') audience.contribute(owner, 'heal', progression.heal(progression.maxHp * gift.effect));
    else if (id === 'ultimate') {
      if (this.engine.state.player.trial) throw new Error('渡劫期间请使用镜光护阵');
      if (!battle.ultimate(owner, gift.effect)) throw new Error('没有可攻击的妖魔');
    } else {
      battle.buffs[id] = gift.duration;
      if (id === 'beast') battle.beastOwner = owner;
    }
    if (!item) {
      if (automatic) this.autoCooldowns.set(id, this.engine.wallTime + gift.cooldown);
      else this.engine.state.sect.giftCooldowns[id] = Date.now() + Math.ceil(gift.cooldown * 1000);
    }
    progression.metric('gifts');
    audience.contribute(owner, 'assist', id === 'flag' || id === 'ultimate' ? 3 : 1);
    this.engine.say(owner + ' · ' + gift.name + ' · ' + gift.description, 'gift');
    this.engine.events.emit('giftEffect', id);
    this.engine.commit();
  }
}
