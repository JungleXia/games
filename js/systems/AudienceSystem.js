import { format, pick, range } from '../core/GameConfig.js';

const names = ['云间客','鹤归山','长风问剑','听雨眠','青灯照夜','竹下闲人','弦上月','南枝未眠','溪云过客','白鹭归松','雪满衣','山月知我','沧海拾星','栖霞剑客','一壶春','雁过云台','苍松客','青璃','南浦无声','江枫','寒潭行者','温玉','山鬼听风','问月人','流萤照衣','南柯梦客','松间白石','雾里看山','枕剑','不渡川','拾一片云','烟雨归人','闻溪','三更听雪','晚照遥','落叶舟','青衫客','舒云','川上行','折柳','听松','花间鹤','逍遥散人','落日藏锋','孤舟听潮','山茶','观星客','浮玉','秋水凝光','江畔客','夜光杯','东林渔火','旧山青','越人歌','鹿鸣谷','霜钟','雾山僧','白云舟','剪烛','墨松','溪中月','灵犀','锦石','宿鹤','折桂','晚来风','退潮时','琴月','渡水','持节','白石郎','倚危楼','听晚钟','云中弦','顾雨','晚雪','抱琴'];
const phrases = ['宗主威武！','这剑气好生凌厉。','我在云端观战。','求仙丹！','斩妖除魔！','紫气东来。','山门有我辈守着。','这一战定能守住。','好一招御剑术！','剑阵变了，快看！','妖气愈重了。','万剑归宗！'];
const rankKeys = ['damage','kills','heal','summon','assist'];

export class AudienceSystem {
  constructor(engine) {
    this.engine = engine;
    this.next = 1.6;
    this.presence = 4;
    const roster = engine.config.balance.recruit;
    this.targetCount = Math.floor(range(roster.audience));
    this.viewers = names.slice(0, this.targetCount).map((name, index) => ({
      name, identity: ['云游散修','青云香客','山外剑友','御剑来客'][index % 4],
      gifts: {}, last: -100
    }));
    this.count = Math.min(28, this.targetCount);
    this.shownNames = this.viewers.slice(0, 3).map(viewer => viewer.name);
  }

  update(dt) {
    if (!this.engine.state.settings.auto) return;
    this.presence -= dt;
    if (this.presence <= 0) {
      this.presence = range([3, 6]);
      this.count = Math.max(20, Math.min(this.viewers.length, this.count + pick([-1, 1, 1, 2, 3])));
    }
    this.next -= dt;
    if (this.next > 0) return;
    const config = this.engine.config.balance.recruit;
    this.next = range(config.autoInterval);
    const available = this.viewers.filter(viewer => this.engine.wallTime - viewer.last > 11);
    const viewer = pick(available);
    if (!viewer) return;
    viewer.last = this.engine.wallTime;
    const { progression, state, gifts } = this.engine;
    const softCap = config.realmCaps[state.player.realm];
    const chance = Math.random();
    if (progression.active.length < softCap && progression.active.length > 0 &&
      state.player.stones >= config.cost && !state.characters.some(member => member.owner === viewer.name) &&
      (chance < config.autoJoin || progression.active.length < 3 && state.stages.current >= 2)) {
      this.receive(viewer.name, '加入');
    } else if (chance > 1 - config.autoGift && !state.player.trial) {
      const choices = this.engine.config.gifts.filter(gift => (gift.id !== 'ultimate' || state.stages.current >= 3 && this.engine.battle.enemies.some(enemy => enemy.hp > 0)) && (gift.id !== 'heal' || state.player.hp < progression.maxHp * .88));
      const gift = pick(choices);
      if (gifts.remaining(gift.id, true) === 0) {
        gifts.send(gift.id, viewer.name);
        viewer.gifts[gift.id] = (viewer.gifts[gift.id] ?? 0) + 1;
      } else this.receive(viewer.name, pick(phrases));
    } else this.receive(viewer.name, pick(phrases));
  }

  receive(owner, text) {
    const command = text.trim();
    if (!command) return;
    this.engine.say(command, 'chat', owner);
    const { progression, battle } = this.engine;
    switch (command) {
      case '加入':
      case '招募剑修':
        progression.recruit(owner);
        break;
      case '释放技能':
        this.engine.gifts.send('ultimate', owner);
        break;
      case '查看战力':
        this.engine.say('当前宗门战力 ' + format(progression.power), 'sys');
        break;
      case '查看境界':
        this.engine.say('当前境界 · ' + progression.realmLabel + ' · 灵气 ' + format(progression.state.player.qi) + '/' + progression.qiCap, 'sys');
        break;
      case '查看BOSS':
      case '查看boss':
        this.engine.say(battle.boss ? battle.boss.name+' · 第 '+battle.boss.phase+' 阶段' :
          battle.nextBoss ? '第 '+battle.nextBossStage+' 关首领 · '+battle.nextBoss.name : '青云宗已击退所有首领。','sys');
        break;
      case '领取奖励':
        this.engine.claimAll();
        break;
    }
  }

  contribute(owner, key, amount) {
    if (!amount) return;
    const ranks = this.engine.state.sect.ranks;
    if (!Object.hasOwn(ranks, owner)) ranks[owner] = Object.fromEntries(rankKeys.map(field => [field, 0]));
    ranks[owner][key] += amount;
  }

  get standings() {
    const pool = Object.entries(this.engine.state.sect.ranks).map(([name, stat]) => ({
      name, ...stat, score: Math.floor(stat.damage / 20 + stat.kills * 10 + stat.heal / 12 + stat.summon * 12 + stat.assist * 4)
    }));
    return pool.sort((a, b) => b.score - a.score || b.kills - a.kills || a.name.localeCompare(b.name, 'zh')).slice(0, 3);
  }

  displayRanks(rows) {
    const ranked = [...rows];
    const source = ['你', ...this.shownNames];
    for (const name of source) {
      if (ranked.length >= 3) break;
      if (!ranked.some(item => item.name === name)) ranked.push({ name, kills: 0, damage: 0, score: 0 });
    }
    return ranked;
  }

  settle(stage) {
    const top = this.standings;
    this.engine.state.sect.mvp = top;
    this.engine.state.sect.mvpStage = stage;
    if (top.length) this.engine.say('本场 MVP · ' + top[0].name + ' · ' + format(top[0].score) + ' 战功', 'sys');
  }
}
