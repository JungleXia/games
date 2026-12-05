import { assetUrl, byId, format } from '../core/GameConfig.js';
import { icon, escape, button, select, meter } from './Markup.js';

export const pages = [
  ['battle','战场','blades'],['characters','弟子','users'],['artifacts','法宝','relic'],
  ['skills','功法','book'],['cave','洞府','cave'],['inventory','背包','bag'],['tasks','任务','scroll']
];

function card(title, glyph, body) {
  return '<article class="panel-card"><h2>' + icon(glyph) + escape(title) + '</h2>' + body + '</article>';
}
const meta = value => '<p class="meta">' + escape(value) + '</p>';
const text = value => '<p>' + escape(value) + '</p>';
const actions = (...list) => '<div class="card-actions">' + list.join('') + '</div>';
const empty = label => '<div class="empty">' + escape(label) + '</div>';

export class PanelUI {
  constructor(engine) {
    this.engine = engine;
    this.tabs = {};
    this.last = '';
    this.filters = { characters:'全部', artifacts:'全部', skills:'全部', inventory:'全部', tasks:'主线任务' };
  }

  get config() { return this.engine.config; }
  get state() { return this.engine.state; }
  get progression() { return this.engine.progression; }

  layout(page, title, description, content, categories = [], extras = '') {
    const label = pages.find(item => item[0] === page)?.[1] ?? '设置';
    return '<div class="panel-heading"><div><div class="eyebrow"><span></span><span>青云宗 · ' + label + '</span></div><h1>' + title + '</h1><p class="panel-intro">' + description + '</p></div></div>' +
      (categories.length ? '<div class="panel-tabs" aria-label="' + label + '分类">' + categories.map(category => '<button data-action="filter" data-id="' + page +
        '" data-detail="' + escape(category) + '" aria-pressed="' + (this.filters[page] === category) + '">' + escape(category) + '</button>').join('') + '</div>' : '') +
      extras + '<div class="panel-grid">' + content + '</div>';
  }

  characters() {
    const active = this.progression.active;
    const filter = this.filters.characters;
    const roster = this.state.characters.filter(member => filter === '全部' || filter === '出战' && member.active || filter === '待命' && !member.active);
    const catalog = this.config.characters;
    const cards = filter === '名册' ? catalog.map(profile => card(profile.name,'users',
      '<div class="character-banner"><img src="' + assetUrl('assets/characters/' + profile.sprite + '.webp') + '" alt="" loading="lazy"></div>' +
      meta(profile.role + ' · ' + profile.skill) + text(profile.description) + text('灵相 '+profile.aspect+' · '+profile.trajectory.label) +
      text(this.state.characters.some(member => member.type === profile.id) ? '已招募' : '发送「加入」可招募后续弟子。') +
      actions(button('预览绝技','training',profile.id,'characters'),button('预览弹道','training',profile.id,'trajectories'))))
      : roster.map(member => {
        const profile = byId(catalog,member.type);
        const { attack,hp,defense,speed,crit,count } = this.progression.fighter(member);
        const description = '气血 ' + format(hp) + ' · 剑伤 ' + format(attack) + ' · 防御 ' + format(defense) +
          ' · 攻速 ' + speed.toFixed(2) + ' · 暴击 ' + Math.round(crit*100) + '% · 飞剑 ' + count;
        const swords = this.config.swords.filter(sword => this.progression.count(sword.id));
        const artifacts = this.config.artifacts.filter(item => this.state.artifacts[item.id]);
        const skills = this.config.skills.filter(item => this.state.skills.levels[item.id]);
        return card(profile.name,'users',
          '<div class="character-banner"><img src="' + assetUrl('assets/characters/' + profile.sprite + '.webp') + '" alt="" loading="lazy"></div>' +
          meta('#' + member.id + ' · ' + member.owner + ' · ' + (member.active ? '出战' : '待命') + ' · ' + this.config.balance.cultivation.realms[member.realm] + ' · 等级 ' + member.level) +
          text(profile.role + ' · ' + profile.skill + '。' + profile.description) + text(description) + text('灵相 '+profile.aspect+' · '+profile.trajectory.label) +
          '<div class="card-controls">' +
          select('飞剑','sword',member.id,swords.map(sword => [sword.id,sword.name]),member.sword) +
          select('法宝','artifact',member.id,[['','未装备'],...artifacts.map(item => [item.id,item.name])],member.artifact) +
          select('功法','skill',member.id,[['','未装备'],...skills.map(item => [item.id,item.name])],member.skill) + '</div>' +
          actions(button('升级 · ' + format(this.progression.memberCost(member)) + ' 灵石','member',member.id,'level','primary',member.level >= 100),
            button('弟子突破','member',member.id,'realm','secondary',member.realm >= this.state.player.realm),
            button(member.active ? '改为待命' : '设为出战','member',member.id,'active','secondary',member.active && active.length === 1),
            button('预览绝技','training',profile.id,'characters'),button('预览弹道','training',profile.id,'trajectories')));
      });
    return this.layout('characters','青云弟子',this.state.characters.length + ' 名已招募 · ' + active.length + ' 名出战',cards.join('') || empty('暂无符合条件的弟子。'),
      ['全部','出战','待命','名册']);
  }

  artifacts() {
    const filter = this.filters.artifacts;
    const training = this.progression.training;
    const list = this.config.artifacts.filter(item => filter === '全部' || item.category === filter);
    const cards = list.map(item => {
      const owned = this.state.artifacts[item.id];
      const wearer = this.state.characters.find(member => member.artifact === item.id);
      const banner = '<div class="character-banner"><img src="' + assetUrl('assets/artifacts/' + item.id + '.webp') + '" alt="" loading="lazy"></div>';
      return card(item.name,'relic',banner + meta(item.category + ' · ' + (owned ? '等级 ' + owned.level + ' / 强化 +' + owned.refine : '尚未收集')) +
        text(item.skill + ' · ' + item.description) + (wearer ? text('已由 ' + byId(this.config.characters,wearer.type).name + ' 装备') : '') +
        (owned ? actions(button('升级 · ' + training.artifactUpgrade * owned.level + ' 灵石 + ' + training.artifactLevelShards + ' 碎片','artifact',item.id,'level','primary',owned.level >= 10),
          button('强化','artifact',item.id,'refine','secondary',owned.refine >= 5),
          button('装备','artifact',item.id,'equip','secondary',Boolean(wearer)),
          button('预览法宝','training',item.id,'artifacts'))
          : actions(button('合成 · ' + training.artifactUnlock + ' 灵石 + ' + training.artifactShards + ' 碎片','artifact',item.id,'unlock','primary',this.progression.count('shard') < training.artifactShards),
            button('预览法宝','training',item.id,'artifacts'))));
    });
    return this.layout('artifacts','藏锋阁','已收集 ' + Object.keys(this.state.artifacts).length + ' / ' + this.config.artifacts.length + ' 件法宝 · 法宝碎片 ' + this.progression.count('shard'),
      cards.join(''),['全部',...new Set(this.config.artifacts.map(item => item.category))]);
  }

  skills() {
    const filter = this.filters.skills;
    const cards = this.config.skills.filter(item => filter === '全部' || filter === item.flow).map(item => {
      const level = this.state.skills.levels[item.id] ?? 0;
      const combos = this.config.combos.filter(combo => combo.ids.includes(item.id)).map(combo => {
        const other = byId(this.config.skills,combo.ids.find(id => id !== item.id));
        return '与' + other.name + '组合：' + combo.name + (this.progression.combos.includes(combo) ? '（已激活）' : '');
      });
      return card(item.name,'book',meta(item.flow + ' · ' + (level ? level + ' / 3 级' : '未学习')) +
        text(item.description) + combos.map(text).join('') +
        actions(button(level === 3 ? '已圆满' : (level ? '升至 ' + (level + 1) + ' 级' : '研习') + ' · ' + (level + 1) + ' 残页','skill',item.id,'study','primary',level === 3),
          button('预览功法','training',item.id,'skills')));
    });
    const free = this.state.skills.choices.length ? actions(button('参悟功法 · 三选一','skill-offer','','','primary')) : '';
    return this.layout('skills','问道经阁','已有 ' + Object.keys(this.state.skills.levels).length + ' 门功法 · 功法残页 ' + this.progression.count('page'),
      cards.join(''),['全部',...new Set(this.config.skills.map(item => item.flow))],free);
  }

  cave() {
    const engine = this.engine;
    const cave = engine.cave;
    const state = cave.data;
    const offline = Object.entries(state.offline).map(([id,count]) => engine.itemName(id) + ' × ' + format(count)).join(' · ');
    const ceiling = Math.min(this.config.balance.cave.max,2 + this.state.player.realm);
    const cards = this.config.buildings.map(building => {
      const room = state.rooms[building.id];
      const taken = new Set(Object.values(state.rooms).filter(item => item !== room).map(item => item.assigned));
      const people = [['0','未派遣'],...this.state.characters.filter(member => !taken.has(member.id)).map(member => [member.id,byId(this.config.characters,member.type).name + ' #' + member.id])];
      return card(building.name,building.icon,meta(room.level + ' / ' + ceiling + ' 级 · 每小时 ' + engine.itemName(building.resource) + ' +' + cave.rate(building).toFixed(1)) +
        text(building.description) + '<div class="card-controls">' + select('驻守弟子','cave',building.id,people,room.assigned) + '</div>' +
        actions(button('领取 ' + format(room.stored),'cave',building.id,'claim','primary',room.stored < 1),button('升级 · ' + format(cave.cost(room)) + ' 灵石','cave',building.id,'upgrade','secondary',room.level >= ceiling)));
    });
    const overview = '<div class="cave-banner"><strong>青云洞天</strong>' + (offline ? button('领取离线收益','offline','','','primary') : '') + '</div>' +
      (offline ? '<p class="panel-intro offline-line">离线收益 · ' + escape(offline) + '</p>' : '');
    return this.layout('cave','青云洞府','六座建筑持续产出 · 单次离线收益上限 ' + this.config.balance.cave.limit + ' 小时',cards.join(''),[],overview);
  }

  inventory() {
    const metaItems = [
      ...this.config.items,
      ...this.config.swords.map(item => ({ ...item, category:'飞剑',origin:item.id === 'sword-0' ? '弟子入门配备' : '首领战利品',sell:58 })),
      ...this.config.artifacts.map(item => ({ ...item, category:'法宝',origin:'首领掉落或碎片合成',sell:0,artifact:true }))
    ];
    const filter = this.filters.inventory;
    const cards = metaItems.filter(item => filter === '全部' || filter === item.category)
      .filter(item => (item.id === 'stones' ? this.state.player.stones : item.artifact ? this.state.artifacts[item.id] : this.progression.count(item.id))).map(item => {
        const count = item.id === 'stones' ? this.state.player.stones : item.artifact ? 1 : this.progression.count(item.id);
        const sword = item.category === '飞剑';
        const buttons = [];
        if (sword) buttons.push(button('装备给首位出战弟子','inventory',item.id,'use','primary'),button('强化 · ' + (this.state.inventory.swordLevels[item.id] ?? 1) + ' 级','inventory',item.id,'enhance'),button('预览飞剑','training',item.id,'swords'));
        if (item.artifact) buttons.push(button('装备法宝','artifact',item.id,'equip','primary',this.state.characters.some(member => member.artifact === item.id)),button('预览法宝','training',item.id,'artifacts'));
        if (item.id === 'qi-orb' || item.id === 'spirit-pearl') buttons.push(button('服用','inventory',item.id,'use','primary'));
        if (item.id === 'herb') buttons.push(button('炼制筑基丹 · 4 株','inventory',item.id,'use','primary'));
        if (item.id === 'beast') buttons.push(button('召唤灵兽','inventory',item.id,'use','primary'));
        if (item.id.startsWith('pill-') && this.engine.tribulation.pill === item.id) buttons.push(button('开启渡劫','trial','','','primary',!this.engine.tribulation.ready));
        if (item.sell) buttons.push(button('出售 · +' + item.sell + ' 灵石','inventory',item.id,'sell'));
        return card(item.name,sword ? 'sword' : item.artifact ? 'relic' : item.icon ?? 'bag',
          (sword ? '<div class="character-banner sword-banner"><img src="' + assetUrl('assets/swords/' + item.id + '.webp') + '" alt="" loading="lazy"></div>' : '') + meta(item.category + ' · 持有 ' + format(count)) + text(item.description) + text('来源 · ' + item.origin) + (buttons.length ? actions(...buttons) : ''));
      });
    return this.layout('inventory','行囊','战利品、飞剑与修炼材料',cards.join('') || empty('这一分类暂时没有道具。'),['全部',...new Set(metaItems.map(item => item.category))]);
  }

  tasks() {
    this.progression.daily();
    const labels = { cleared:'完成关卡',kills:'击杀妖魔',recruits:'招募弟子',gifts:'送出礼物',bosses:'击败首领',trials:'渡劫成功',builds:'升级建筑',artifacts:'获得法宝',learned:'学习功法' };
    const categories = ['主线任务','每日任务','成就任务','境界任务'];
    const completion = this.state.achievements.claimed;
    const cards = this.config.tasks.filter(task => task.category === this.filters.tasks).map(task => {
      const progress = Math.min(task.goal,this.progression.taskProgress(task));
      const ready = progress >= task.goal;
      const taken = completion.includes(task.id);
      return card(task.name,'scroll',text(labels[task.metric] + ' ' + task.goal + ' 次 · 奖励 ' + task.reward + ' 灵石') +
        '<p class="task-progress">' + progress + ' / ' + task.goal + '</p>' + meter(progress/task.goal*100,task.name) +
        actions(button(taken ? '已领取' : ready ? '领取奖励' : '进行中','task',task.id,'','primary',taken || !ready)));
    });
    return this.layout('tasks','宗门历练','每日试炼按本地日期刷新 · 已领取 ' + completion.length + ' 项',
      cards.join(''),categories,actions(button('领取全部可领奖励','all','','','primary')));
  }

  settings() {
    const settings = this.state.settings;
    const checks = [['music','古琴配乐'],['sound','战斗音效'],['danmaku','显示弹幕'],['auto','自动直播'],['autoTrial','自动渡劫']].map(([key,label]) =>
      '<label class="settings-row">' + label + '<input type="checkbox" data-toggle="' + key + '"' + (settings[key]?' checked':'') + '></label>').join('');
    const variants = [['speed','战斗倍速',this.config.balance.speeds.map(speed => [speed,speed+'×'])],['quality','画质',['低','标准','高'].map(t => [t,t])],['density','特效密度',['少量','标准','充足'].map(t => [t,t])]];
    const selectors = variants.map(([id,label,choices]) => '<div class="settings-row">' + select(label,'setting',id,choices,settings[id]) + '</div>').join('');
    return this.layout('settings','游戏设置','战斗、声音与本地存档',
      card('直播和声音','settings',checks) + card('战斗画面','formation',selectors) +
      card('本地存档','shield',text('进度保存在此浏览器。可以导出或导入 JSON 存档。') +
        actions(button('导出存档','export','','','primary'),button('导入存档','import'),button('恢复备份','backup'),button('重置游戏','reset'))));
  }
}
