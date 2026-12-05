import { byId, format } from '../core/GameConfig.js';
import { icon, escape, meter } from './Markup.js';

const $ = id => document.getElementById(id);

export class BattleUI {
  constructor(engine) {
    this.engine = engine;
    this.values = new WeakMap();
    this.nodes = Object.fromEntries(['chapter','stage-title','stage-story','live-label','audience-count','stats','arena','stage-pill','wave-pill','arena-banner','boss-bar','formation','hp','combat-status','auto','pause','speed','rank-scope','ranks','messages','danmaku-toggle','gift-buttons'].map(id => [id,$(id)]));
    $('rank-title').insertAdjacentHTML('afterbegin',icon('trophy'));
    this.rankView = null;
    this.nodes['rank-scope'].addEventListener('click', () => {
      this.rankView = this.nodes['rank-scope'].getAttribute('aria-pressed') !== 'true';
      this.render();
    });
    $('feed-title').insertAdjacentHTML('afterbegin',icon('chat'));
    $('interaction-title').insertAdjacentHTML('afterbegin',icon('gift'));
    $('interaction-title').nextElementSibling.innerHTML = '<button class="plain-button small" data-action="training">招式演武</button> <button class="plain-button small" data-action="gifts">更多礼物</button>';
    engine.events.on('message', data => this.message(data));
    engine.events.on('banner', text => this.banner(text));
    engine.events.on('replaced', () => {
      this.rankView = null;
      this.resetMessages();
    });
    this.resetMessages();
  }

  set(id, content, html = false) {
    const node = this.nodes[id];
    if (this.values.get(node) === content) return;
    const focused = html && node.contains(document.activeElement) ? document.activeElement : null;
    if (html) node.innerHTML = content;
    else node.textContent = content;
    this.values.set(node,content);
    if (focused?.dataset.action) {
      const replacement = [...node.querySelectorAll('[data-action]')].find(button => button.dataset.action === focused.dataset.action && button.dataset.id === focused.dataset.id);
      replacement?.focus({ preventScroll:true });
    }
  }

  resetMessages() {
    const root = this.nodes.messages;
    root.replaceChildren();
    this.message({ type:'sys', text:'青云宗开阵，输入「加入」召唤剑修。' });
    for (const log of this.engine.state.battleLogs.slice(-5)) this.message({ type:'sys', text:log.text });
    if (!this.engine.state.battleLogs.length) this.message({ type:'chat', owner:'云间客', text:'山门已开，静候诸位剑友。' });
  }

  banner(text) {
    const target = this.nodes['arena-banner'];
    this.set('arena-banner',text);
    target.hidden = false;
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => { target.hidden = true; }, 2350);
  }

  message(data) {
    const root = this.nodes.messages;
    const atBottom = root.scrollHeight - root.clientHeight - root.scrollTop < 29;
    const row = document.createElement('div');
    row.className = 'message ' + data.type;
    if (data.owner) {
      const name = document.createElement('b');
      name.textContent = data.owner;
      row.append(name);
    }
    row.append(document.createTextNode(data.text));
    root.append(row);
    if (root.childElementCount > 45) root.firstElementChild.remove();
    if (atBottom) root.scrollTop = root.scrollHeight;
  }

  render() {
    const eng = this.engine;
    const { progression, state, audience, battle, stage, tribulation } = eng;
    const { settings, player, stages } = state;
    const active = progression.active.length;
    const nowTitle = battle.completed ? '紫霄归静' : stage.title;
    this.set('chapter',stage.chapter);
    this.set('stage-title',nowTitle);
    this.set('stage-story',battle.completed ? '五方妖患已平，青云宗仍在云海守望。' : eng.config.stories[stage.id - 1].text);
    this.nodes['live-label'].classList.toggle('off', !settings.auto);
    this.nodes['live-label'].querySelector('strong').textContent = settings.auto ? '直播中' : '直播关闭';
    this.set('audience-count',settings.auto ? audience.count + ' 人观战' : '自动直播已停');
    const stageValue = battle.completed ? '全卷通关' : '第 ' + stage.id + ' 关';
    const pct = player.qi / progression.qiCap * 100;
    const stats = [
      ['realm','jade','宗门境界',progression.realmLabel,'realm-value'],
      ['sword','red','宗门战力',format(progression.power)],
      ['crystal','gold','灵石',format(player.stones)],
      ['users','jade','出战剑修',active + ' 人']
    ];
    const cards = stats.map(([name,tone,label,value,klass]) => '<div class="stat"><span class="stat-icon ' + tone + '">' + icon(name) + '</span><div class="stat-detail"><span class="stat-label">' + label + '</span><strong class="' + (klass ?? '') + '">' + value + '</strong></div></div>');
    cards.push('<div class="stat qi"><span class="stat-icon jade">' + icon('qi') + '</span><div class="stat-detail"><span class="stat-label"><span>灵气进度</span><span>' + Math.floor(pct) + '%</span></span><strong class="qi-value">' + format(player.qi) + ' / ' + progression.qiCap + '</strong>' + meter(pct,'灵气进度') + '</div></div>');
    this.set('stats',cards.join(''),true);
    this.nodes.arena.dataset.scene = stage.scene;
    this.nodes.arena.classList.toggle('in-trial',Boolean(player.trial));
    this.set('stage-pill',icon('flag') + stageValue + ' <span>·</span> ' + escape(nowTitle),true);
    this.set('wave-pill',player.trial ? '天雷 ' + player.trial.hits + ' / ' + eng.config.balance.cultivation.trialStrikes :
      battle.currentBossStage && !battle.blocked ? '首领战' : battle.completed ? '守阵完成' : battle.blocked ? '境界考验' : '第 ' + Math.max(1,stages.wave) + ' / ' + battle.waveTotal + ' 波');
    const boss = battle.boss;
    this.nodes['boss-bar'].hidden = !boss;
    if (boss) {
      const cast = battle.special;
      const warning = cast ? '<div class="boss-cast"><strong>' + escape(cast.label) + '</strong><span>' +
        Math.max(0,cast.remaining).toFixed(1) + ' 秒</span></div>' + meter((1 - cast.remaining / cast.duration) * 100,'技能蓄力') : '';
      this.nodes['boss-bar'].classList.toggle('casting',Boolean(cast));
      this.set('boss-bar',escape(boss.name) + ' · 第 ' + boss.phase + ' 阶段 · ' + format(boss.hp) + ' / ' + format(boss.maxHp) + meter(boss.hp/boss.maxHp*100,'首领生命') + warning,true);
    }
    this.set('formation',icon('formation') + '<div><strong>' + progression.formation.name + '</strong><small>' + active + ' 名剑修 <span>·</span> ' + battle.enemies.length + ' 只妖魔</small></div>',true);
    const hpPct = player.trial ? player.trial.integrity : battle.shieldRatio() * 100;
    this.set('hp','<strong>' + (player.trial ? '渡劫护阵' : '山门护盾') + '</strong>' + meter(hpPct,'护盾') +
      '<small>' + (player.trial ? Math.ceil(hpPct) + '% · 镜光 ' + (eng.config.balance.cultivation.shieldUses - player.trial.uses) + ' 次' : format(player.hp) + ' / ' + format(progression.maxHp)) + '</small>',true);
    this.set('combat-status',eng.paused ? '已暂停' : battle.status);
    this.nodes.auto.setAttribute('aria-pressed',String(settings.auto));
    this.set('auto',settings.auto ? '自动直播' : '直播已停');
    this.set('pause',icon(eng.paused ? 'play' : 'pause'),true);
    this.nodes.pause.setAttribute('aria-label',eng.paused ? '继续战斗' : '暂停战斗');
    this.nodes.pause.title = this.nodes.pause.getAttribute('aria-label');
    this.set('speed',settings.speed + '×');
    this.nodes['danmaku-toggle'].setAttribute('aria-pressed',String(settings.danmaku));
    this.set('danmaku-toggle',settings.danmaku ? '弹幕开启' : '弹幕隐藏');
    this.nodes.messages.hidden = !settings.danmaku;
    const standings = audience.standings;
    const hasPrevious = state.sect.mvp.length > 0;
    const last = hasPrevious && (this.rankView ?? !standings.length);
    const scope = this.nodes['rank-scope'];
    scope.disabled = !hasPrevious;
    scope.setAttribute('aria-pressed',String(last));
    scope.title = hasPrevious ? '切换本场贡献与上场结算' : '击败首领后可查看上场结算';
    this.set('rank-scope',last ? (state.sect.mvpStage ? '第 ' + state.sect.mvpStage + ' 关结算' : '上场结算') : '本场贡献');
    this.set('ranks',audience.displayRanks(last ? state.sect.mvp : standings).map((item,index) => '<div class="rank"><span class="place">' +
      (index === 0 ? icon('trophy') : '0' + (index + 1)) + '</span><span class="avatar" data-tone="' + index + '">' + escape(item.name.slice(0,1)) +
      '</span><span><strong>' + escape(item.name === '你' ? '你 · 青云宗主' : item.name) + '</strong><small>击杀 ' + format(item.kills) + ' · 伤害 ' + format(item.damage) +
      '</small></span><span class="score" title="贡献积分">' + format(item.score) + '<small>' + (last && index === 0 && item.score ? 'MVP' : '战功') + '</small></span></div>').join(''),true);
    const join = { id:'', name:'加入宗门', description:eng.config.balance.recruit.cost + ' 灵石 / 人', icon:'users', tone:'jade' };
    const gifts = [join,...['stones','heal','sword','ultimate'].map(id => byId(eng.config.gifts,id))];
    const tail = player.trial
      ? { id:'', name:'镜光护阵', description:player.trial.shield ? '已布下镜光' : '抵御下一道雷', icon:'shield', tone:'gold', action:'shield' }
      : tribulation.ready ? { id:'', name:'开启渡劫', description:'九道天雷', icon:'spark', tone:'gold', action:'trial' } : null;
    if (tail) gifts[gifts.length-1] = tail;
    this.set('gift-buttons',gifts.map(gift => {
      const action = gift.action ?? (gift.id ? 'gift' : 'join');
      const cooldown = gift.id ? eng.gifts.remaining(gift.id) : 0;
      const title = gift.id === 'ultimate' ? '万剑归宗' : gift.name;
      const detail = cooldown ? cooldown + ' 秒后可用' : gift.description;
      const badge = cooldown ? '<span class="gift-cooldown" aria-hidden="true">' + cooldown + '秒</span>' : '';
      return '<button class="gift-button ' + ((gift.id === 'ultimate' || tail === gift) ? 'ultimate' : '') + '" data-action="' + action + '" data-id="' + gift.id + '" title="' + escape(detail) + '"><span class="gift-icon ' + gift.tone + '">' +
        icon(gift.icon) + '</span><span><strong>' + title + '</strong><small>' + detail + '</small></span>' + badge + '</button>';
    }).join(''),true);
  }
}
