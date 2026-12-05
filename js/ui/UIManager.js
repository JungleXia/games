import { byId, format } from '../core/GameConfig.js';
import { BattleUI } from './BattleUI.js';
import { pages, PanelUI } from './PanelUI.js';
import { icon, button, escape, giftGlyph } from './Markup.js';
import { openTraining } from './TrainingUI.js';

const $ = id => document.getElementById(id);

export class UIManager {
  constructor(engine) {
    this.engine = engine;
    this.battle = new BattleUI(engine);
    this.panels = new PanelUI(engine);
    this.panel = $('panel-page');
    this.dialog = $('dialog');
    $('nav').innerHTML = pages.map(([page,label,glyph]) => '<button type="button" class="nav-button" data-nav="' + page + '">' + icon(glyph) + '<span>' + label + '</span></button>').join('');
    document.querySelector('.settings-link').innerHTML = icon('settings');
    this.bind();
    engine.events.on('change',() => this.render());
    engine.events.on('tick',() => this.render(false));
    engine.events.on('save', time => {
      $('save-state').textContent = '本地已存档 · ' + new Date(time).toLocaleTimeString('zh-CN',{ hour:'2-digit', minute:'2-digit' });
    });
    engine.events.on('storageError', error => { $('save-state').textContent = error; });
    engine.events.on('replaced', () => this.navigate('battle'));
    engine.events.on('skillOffer', () => {
      this.toast('获得参悟机会 · 前往功法页选择一门功法');
    });
    const status = engine.saves.recovery;
    if (status) { $('save-state').textContent = status; this.toast(status); }
    else $('save-state').textContent = '本地存档已就绪';
    this.navigate(location.hash.slice(1) || 'battle');
    if (Object.values(engine.state.cave.offline).some(amount => amount > 0)) this.offlineDialog();
  }

  bind() {
    window.addEventListener('hashchange', () => this.navigate(location.hash.slice(1) || 'battle',false));
    document.addEventListener('pointerdown', () => this.engine.audio.unlock(), { passive:true });
    document.addEventListener('keydown', event => {
      if (!event.repeat) this.engine.audio.unlock();
    });
    document.addEventListener('click', event => {
      const target = event.target.closest('button');
      if (!target || target.disabled) return;
      if (target.dataset.nav) { this.navigate(target.dataset.nav); return; }
      if (target.dataset.action) this.action(target.dataset.action,target.dataset.id,target.dataset.detail);
    });
    document.addEventListener('change', event => {
      const target = event.target;
      if (this.engine.replacing) return;
      if (target.dataset.toggle) this.action(target.dataset.toggle);
      const group = target.dataset.select;
      if (!group) return;
      try {
        const id = target.dataset.id;
        if (group === 'setting') this.engine.setSetting(id,target.value);
        else if (group === 'cave') {
          this.engine.cave.action(id,'assign',Number(target.value));
          this.engine.commit();
        } else this.engine.equip(Number(id),group,target.value);
      } catch (error) { this.toast(error.message); this.render(); }
    });
    $('chat-form').addEventListener('submit', event => {
      event.preventDefault();
      const input = $('chat-input');
      if (this.engine.replacing) return;
      try { this.engine.manualChat(input.value); input.value = ''; }
      catch (error) { this.toast(error.message); }
    });
    $('import-file').addEventListener('change', async event => {
      const file = event.target.files[0];
      event.target.value = '';
      if (!file) return;
      try {
        if (file.size > 2_000_000) throw new Error('存档文件大于 2 MB');
        this.incoming = this.engine.saves.parse(await file.text());
        const player = this.incoming.player;
        this.open('导入存档','<p>已验证存档 · 等级 ' + player.level + ' · 已完成 ' + this.incoming.stages.cleared + ' 关。应用前会备份当前存档。</p>',
          button('应用存档','apply-import','','','primary'));
      } catch (error) { this.toast('导入失败 · ' + error.message); }
    });
  }

  navigate(page, updateHash = true) {
    const next = page === 'settings' || pages.some(item => item[0] === page) ? page : 'battle';
    const moved = this.page !== next;
    this.page = next;
    for (const button of document.querySelectorAll('[data-nav]')) {
      if (button.dataset.nav === next) button.setAttribute('aria-current','page');
      else button.removeAttribute('aria-current');
    }
    $('battle-page').hidden = next !== 'battle';
    this.panel.hidden = next === 'battle';
    if (updateHash && location.hash.slice(1) !== next) location.hash = next;
    if (moved) window.scrollTo(0,0);
    this.render();
  }

  render(full = true) {
    if (this.page === 'battle') this.battle.render();
    else if (full) {
      this.panel.innerHTML = this.panels[this.page]();
      this.panelTime = Date.now();
    } else if (this.page === 'cave' && Date.now() - this.panelTime > 15000 && !this.panel.contains(document.activeElement)) {
      this.engine.cave.advance(Date.now());
      this.render();
    }
  }

  async action(action, id, detail) {
    if (this.engine.replacing) return;
    try {
      if (action === 'filter') { this.panels.filters[id] = detail; this.render(); return; }
      if (action === 'close') { this.dialog.close(); return; }
      if (action === 'gifts') { this.giftsDialog(); return; }
      if (action === 'training') { openTraining(this,detail,id); return; }
      if (action === 'skill-offer') { this.skillsDialog(); return; }
      if (action === 'export') { this.export(); return; }
      if (action === 'import') { $('import-file').click(); return; }
      if (action === 'reset') {
        this.open('重置游戏','<p>将开启一个新存档。当前进度会留在本地备份中。</p>',button('确认重置','apply-reset','','','primary'));
        return;
      }
      if (action === 'backup') {
        if (!this.engine.saves.available) throw new Error('本地存档不可用');
        const backup = await this.engine.saves.database.read('backup');
        if (!backup) throw new Error('还没有本地备份');
        this.incoming = this.engine.saves.parse(this.engine.saves.snapshot(backup));
        this.open('恢复本地备份','<p>恢复至已完成 ' + this.incoming.stages.cleared + ' 关的存档，并备份当前进度。</p>',
          button('恢复备份','apply-import','','','primary'));
        return;
      }
      if (action === 'apply-reset') {
        await this.engine.reset();
        this.dialog.close();
        this.toast('新存档已建立');
        return;
      }
      if (action === 'apply-import') {
        if (!this.incoming) return;
        await this.engine.replace(this.incoming);
        this.incoming = null;
        this.dialog.close();
        this.toast('存档已恢复');
        return;
      }
      this.engine.command(action,id,detail);
      if (this.dialog.open && ['gift','offline','skill','trial'].includes(action)) this.dialog.close();
      if (['offline','task'].includes(action)) this.toast('奖励已领取');
    } catch (error) { this.toast(error.message); }
  }

  open(title, body, options = '') {
    const toast = $('toast');
    if (this.dialog.contains(toast)) document.body.append(toast);
    this.dialog.innerHTML = '<div class="dialog-head"><h2 id="dialog-title">' + escape(title) + '</h2><button class="icon-button" data-action="close" aria-label="关闭">' +
      icon('close') + '</button></div>' + body + (options ? '<div class="dialog-options">' + options + '</div>' : '');
    if (!this.dialog.open) this.dialog.showModal();
  }

  giftsDialog() {
    const options = this.engine.config.gifts.map(item => {
      const left = this.engine.gifts.remaining(item.id);
      return '<button class="secondary" data-action="gift" data-id="' + item.id + '">' + giftGlyph(item) + ' ' + item.name +
        '<small>' + item.grade + ' · ' + item.description + (left ? ' · 冷却 ' + left + ' 秒' : '') + '</small></button>';
    }).join('');
    this.open('模拟礼物','',options);
  }

  skillsDialog() {
    const list = this.engine.state.skills.choices.map(id => {
      const skill = byId(this.engine.config.skills,id);
      return '<button class="secondary" data-action="skill" data-id="' + skill.id + '" data-detail="choice"><strong>' + skill.name +
        '</strong><small>' + skill.flow + ' · ' + skill.description + '</small></button>';
    });
    this.open('功法参悟',list.length ? '<p>选择一门功法学习或提升一级。</p>' : '<p>尚无待选择的功法。</p>',list.join(''));
  }

  offlineDialog() {
    const cave = this.engine.state.cave;
    const loot = Object.entries(cave.offline).map(([id,amount]) => '<p>' + escape(this.engine.itemName(id)) + ' × ' + format(amount) + '</p>').join('');
    this.open('洞府离线收益',loot,button('领取收益','offline','','','primary'));
  }

  export() {
    const engine = this.engine;
    engine.cave.advance(Date.now());
    const data = engine.saves.snapshot(engine.state);
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([data], { type:'application/json' }));
    link.download = '万剑仙劫-青云宗存档.json';
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(link.href),1000);
    this.toast('已导出 JSON 存档');
  }

  toast(message) {
    const node = $('toast');
    node.textContent = message;
    node.hidden = false;
    if (this.dialog.open && !this.dialog.contains(node)) this.dialog.append(node);
    else if (!this.dialog.open && node.parentNode !== document.body) document.body.append(node);
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => { node.hidden = true; },2900);
  }
}
