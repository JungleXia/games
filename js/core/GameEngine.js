import { byId, copy } from './GameConfig.js';
import { EventBus } from './EventBus.js';
import { newGame } from './GameState.js';
import { SaveManager } from '../database/SaveManager.js';
import { BattleManager } from '../battle/BattleManager.js';
import { ProgressionSystem } from '../systems/ProgressionSystem.js';
import { RewardSystem } from '../systems/RewardSystem.js';
import { CaveSystem } from '../systems/CaveSystem.js';
import { TribulationSystem } from '../systems/TribulationSystem.js';
import { AudienceSystem } from '../systems/AudienceSystem.js';
import { GiftSystem } from '../systems/GiftSystem.js';
import { AudioSystem } from '../systems/AudioSystem.js';

export class GameEngine {
  constructor(config) {
    this.config = config;
    this.events = new EventBus();
    this.saves = new SaveManager(config, this.events);
    this.wallTime = 0;
    this.accumulator = 0;
    this.paused = false;
    this.lastMessage = 0;
    this.saveAt = 0;
    this.renderAt = 0;
  }

  async initialize() {
    this.state = await this.saves.load();
    this.progression = new ProgressionSystem(this);
    this.rewards = new RewardSystem(this);
    this.cave = new CaveSystem(this);
    this.tribulation = new TribulationSystem(this);
    this.audio = new AudioSystem(this);
    this.restartCombat();
    this.progression.daily();
    this.cave.advance(Date.now(), true);
    this.currentFormation = this.progression.formation.name;
    this.state.player.hp = Math.min(this.state.player.hp, this.progression.maxHp);
    if (this.state.player.hp <= 0) this.progression.heal(this.progression.maxHp * this.config.balance.battle.wallRecover);
    await this.saves.save(this.state);
  }

  restartCombat() {
    this.battle = new BattleManager(this);
    this.audience = new AudienceSystem(this);
    this.gifts = new GiftSystem(this);
  }

  get stage() {
    return this.config.stages[Math.min(this.state.stages.current, this.config.stages.length) - 1];
  }

  run() {
    this.lastFrame = performance.now();
    this.saveAt = Date.now();
    const tick = now => {
      const dt = Math.max(0, Math.min(.15, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      if (!document.hidden) {
        this.advance(dt);
        if (now >= this.renderAt) {
          this.renderAt = now + 170;
          this.events.emit('tick');
        }
      }
      const wall = Date.now();
      if (!this.replacing && wall - this.saveAt >= this.config.balance.saving.every) {
        this.cave.advance(wall);
        this.saves.save(this.state);
        this.saveAt = wall;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
    window.addEventListener('pagehide', () => this.savePage());
    document.addEventListener('visibilitychange', () => {
      if (this.replacing) return;
      if (document.hidden) this.savePage();
      else {
        this.cave.advance(Date.now(), true);
        this.commit();
      }
    });
  }

  advance(dt) {
    if (this.paused || this.replacing) return;
    this.wallTime += dt;
    this.audience.update(dt);
    this.audio.update(dt);
    this.tribulation.startAutomatically();
    this.accumulator += dt * (this.state.player.trial ? 1 : this.state.settings.speed);
    const step = this.config.balance.battle.step;
    while (this.accumulator + 1e-9 >= step) {
      this.accumulator -= step;
      if (this.state.player.trial) {
        this.battle.update(step);
        this.tribulation.update(step);
      } else this.battle.update(step);
    }
  }

  savePage() {
    if (this.replacing) return;
    this.cave.advance(Date.now());
    this.saves.save(this.state);
  }

  say(text, type = 'sys', owner = '') {
    if (type !== 'chat') {
      this.state.battleLogs.push({ text, at: Date.now() });
      this.state.battleLogs = this.state.battleLogs.slice(-this.config.balance.battle.maxLogs);
    }
    this.events.emit('message', { text, type, owner });
  }

  banner(text) { this.events.emit('banner', text); }

  commit(refresh = true) {
    if (this.replacing) return;
    if (!document.hidden) this.cave.advance(Date.now());
    this.saves.save(this.state);
    if (refresh) this.events.emit('change');
  }

  updateFormation() {
    const name = this.progression.formation.name;
    if (this.currentFormation === name) return;
    this.currentFormation = name;
    if (!this.state.formations.seen.includes(name)) this.state.formations.seen.push(name);
    this.say('剑阵已变 · ' + name, 'sys');
    this.banner(name);
  }

  manualChat(text) {
    if (Date.now() - this.lastMessage < 550) throw new Error('请稍后再发一条弹幕');
    this.lastMessage = Date.now();
    this.audience.receive('你', text);
  }

  claimAll() {
    this.progression.daily();
    const tasks = this.config.tasks.filter(task => this.progression.claimTask(task.id)).length;
    const offline = this.cave.claimOffline();
    if (!tasks && !offline) { this.say('暂时没有可领取的奖励。', 'sys'); return; }
    this.say('已领取 ' + tasks + ' 项任务奖励' + (offline ? '及离线收益。' : '。'), 'sys');
    this.commit();
  }

  toggle(name) {
    if (name === 'pause') {
      this.paused = !this.paused;
      this.events.emit('change');
      return;
    }
    const settings = this.state.settings;
    if (name === 'speed') {
      const speeds = this.config.balance.speeds;
      settings.speed = speeds[(speeds.indexOf(settings.speed) + 1) % speeds.length];
    } else settings[name] = !settings[name];
    this.commit();
  }

  setSetting(name, value) {
    if (name === 'speed') value = Number(value);
    if (name === 'quality' && !['高','标准','低'].includes(value) ||
      name === 'density' && !['少量','标准','充足'].includes(value) ||
      name === 'speed' && !this.config.balance.speeds.includes(value)) throw new Error('设置值无效');
    this.state.settings[name] = value;
    this.commit();
  }

  equip(memberId, field, id) {
    const member = this.state.characters.find(item => item.id === memberId);
    if (!member) throw new Error('弟子不存在');
    this.progression.equip(member, field, id);
    this.commit();
  }

  command(action, id, extra) {
    switch (action) {
      case 'auto': case 'autoTrial': case 'pause': case 'danmaku': case 'speed': case 'music': case 'sound':
        this.toggle(action); return;
      case 'join': this.progression.recruit('你'); this.audio.play('recruit'); return;
      case 'gift': this.gifts.send(id); return;
      case 'trial': this.tribulation.start(); return;
      case 'shield': this.tribulation.shield(); return;
      case 'member': this.progression.memberAction(Number(id), extra); break;
      case 'artifact': this.progression.artifactAction(id, extra); break;
      case 'skill': this.progression.skillAction(id, extra === 'choice'); break;
      case 'inventory': this.progression.inventoryAction(id, extra); break;
      case 'cave': this.cave.action(id, extra); break;
      case 'offline': if (!this.cave.claimOffline()) throw new Error('暂无离线收益'); break;
      case 'task': if (!this.progression.claimTask(id)) throw new Error('任务尚不可领取'); break;
      case 'all': this.claimAll(); return;
      default: return;
    }
    this.audio.play(action === 'skill' ? 'choice' : 'click');
    this.commit();
  }

  async replace(state) {
    if (this.replacing) throw new Error('正在应用另一份存档');
    this.replacing = true;
    try {
      const previous = copy(this.state);
      state.cave.accounted = Date.now();
      if (!await this.saves.save(state, previous)) throw new Error('IndexedDB 写入失败，无法应用存档');
      this.state = state;
      this.paused = false;
      this.wallTime = 0;
      this.lastMessage = 0;
      this.accumulator = 0;
      this.restartCombat();
      this.currentFormation = this.progression.formation.name;
      this.events.emit('replaced');
      this.events.emit('change');
    } finally { this.replacing = false; }
  }

  reset() { return this.replace(newGame(this.config)); }

  itemName(id) {
    if (id === 'qi') return '灵气 / 修为';
    return byId(this.config.items,id)?.name ?? byId(this.config.swords,id)?.name ?? id;
  }
}
