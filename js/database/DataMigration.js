import { copy, byId } from '../core/GameConfig.js';
import { metrics, newGame } from '../core/GameState.js';
import { matchingBossCheckpoint } from '../battle/Encounter.js';
import { tribulationBeat, tribulationTier } from '../systems/TribulationRules.js';

const plain = value => value && typeof value === 'object' && !Array.isArray(value);
const whole = (value, min = 0, max = 1e15) => Number.isSafeInteger(value) && value >= min && value <= max;
const number = (value, min = 0, max = 1e18) => typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;

function requireValid(condition, field) {
  if (!condition) throw new Error('存档字段无效：' + field);
}

function record(value, keys, check, label) {
  requireValid(plain(value), label);
  for (const [key, entry] of Object.entries(value)) {
    requireValid(keys.includes(key) && check(entry), label + '.' + key);
  }
}

export function validateAndMigrate(input, config) {
  requireValid(plain(input), '根对象');
  const source = input.game ?? input;
  requireValid(plain(source) && plain(source.player) && Array.isArray(source.characters), '玩家与弟子');
  const version = source.saveMeta?.version ?? input.version ?? 0;
  requireValid(whole(version, 0, 1), '版本');
  const base = newGame(config);
  const state = copy(source);
  if (version === 0) {
    for (const [key, value] of Object.entries(base)) {
      if (Array.isArray(value)) state[key] ??= value;
      else state[key] = { ...value, ...state[key] };
    }
  }
  for (const name of Object.keys(base)) {
    requireValid(name in state && (Array.isArray(base[name]) ? Array.isArray(state[name]) : plain(state[name])), name);
  }
  const { player, inventory, settings, cave, stages, sect, skills, achievements } = state;
  const { balance } = config;
  requireValid(whole(player.realm, 0, balance.cultivation.realms.length - 1) && whole(player.minor, 0, 3), '境界');
  requireValid(whole(player.level, 1, 10000) && whole(player.realmKills) && whole(player.trialAttempts), '修炼');
  for (const key of ['hp','qi','cultivation','stones','exp']) requireValid(number(player[key]), key);
  if (player.trial !== null) {
    const trial = player.trial;
    const rules = balance.cultivation;
    requireValid(plain(trial) && Boolean(rules.pills[player.realm]), '渡劫');
    if (trial.strikes === undefined) Object.assign(trial, { strikes: 9, legacy: true });
    requireValid(trial.legacy === true ? trial.strikes === 9 :
      trial.legacy === undefined && trial.strikes === rules.trialByRealm[player.realm], '渡劫重数');
    const tier = tribulationTier(rules, player.realm, trial);
    requireValid(whole(trial.hits, 0, tier.strikes - 1) && whole(trial.uses, 0, tier.shields) &&
      number(trial.integrity, 0, 150) && typeof trial.shield === 'boolean', '渡劫');
    const { interval } = tribulationBeat(tier, trial.hits + 1);
    requireValid(number(trial.timer, 0, interval), '劫雷倒计时');
  }
  const artifactIds = config.artifacts.map(item => item.id);
  const skillIds = config.skills.map(item => item.id);
  const swordIds = config.swords.map(item => item.id);
  const lootIds = [...swordIds, ...config.items.map(item => item.id)];
  record(inventory.items, lootIds, count => whole(count), '背包');
  record(inventory.swordLevels, swordIds, level => whole(level, 1, 10), '飞剑');
  record(state.artifacts, artifactIds, entry => plain(entry) && whole(entry.level, 1, 10) && whole(entry.refine, 0, 5), '法宝');
  record(skills.levels, skillIds, level => whole(level, 1, 3), '功法');
  requireValid(Array.isArray(skills.choices) && skills.choices.length <= 3 && new Set(skills.choices).size === skills.choices.length && skills.choices.every(id => skillIds.includes(id)), '悟道选项');
  const roster = state.characters;
  requireValid(roster.length >= 1 && roster.length <= balance.recruit.max, '弟子数量');
  const ids = new Set();
  for (const member of roster) {
    requireValid(plain(member) && whole(member.id, 1, balance.recruit.max) && !ids.has(member.id) && byId(config.characters, member.type) && whole(member.level, 1, 100) && whole(member.realm, 0, balance.cultivation.realms.length - 1) &&
      typeof member.active === 'boolean' && typeof member.owner === 'string' && member.owner.length <= 24 && swordIds.includes(member.sword) && (!member.artifact || Object.hasOwn(state.artifacts, member.artifact)) && (!member.skill || Object.hasOwn(skills.levels, member.skill)), '弟子属性');
    ids.add(member.id);
  }
  requireValid(roster.some(member => member.active), '出战弟子');
  for (const sword of swordIds) {
    requireValid(roster.filter(member => member.sword === sword).length <= (inventory.items[sword] ?? 0), '飞剑分配');
  }
  for (const id of artifactIds) requireValid(roster.filter(member => member.artifact === id).length <= 1, '法宝分配');
  requireValid(plain(cave.rooms) && number(cave.accounted), '洞府');
  for (const building of config.buildings) {
    const room = cave.rooms[building.id];
    requireValid(plain(room) && whole(room.level, 1, balance.cave.max) && number(room.stored) && (room.assigned === 0 || ids.has(room.assigned)), '洞府建筑');
  }
  const assigned = Object.values(cave.rooms).map(room => room.assigned).filter(Boolean);
  requireValid(new Set(assigned).size === assigned.length, '洞府派遣');
  record(cave.offline, [...lootIds, 'qi'], amount => whole(amount), '离线收益');
  requireValid(whole(stages.current, 1, config.stages.length + 1) && whole(stages.cleared, 0, config.stages.length) &&
    stages.current === stages.cleared + 1 && whole(stages.wave, 0, balance.battle.minWaves) &&
    Array.isArray(stages.defeated) && stages.defeated.length <= 12 && stages.defeated.every(slot => whole(slot, 0, 11)) &&
    typeof stages.bossDown === 'boolean', '关卡');
  stages.bossCheckpoint ??= null;
  requireValid(stages.bossCheckpoint === null || plain(stages.bossCheckpoint) && !stages.bossDown &&
    number(stages.bossCheckpoint.ratio, Number.MIN_VALUE, 1) && number(stages.bossCheckpoint.age, 0, balance.battle.bossWard) &&
    (stages.bossCheckpoint.id===undefined||byId(config.bosses,stages.bossCheckpoint.id)) &&
    (stages.bossCheckpoint.phase===undefined||whole(stages.bossCheckpoint.phase,1,3)), '首领进度');
  stages.bossCheckpoint=matchingBossCheckpoint(config,stages.current,stages.bossCheckpoint);
  requireValid(typeof sect.name === 'string' && sect.name.length > 0 && sect.name.length <= 24 && plain(sect.ranks) && Object.keys(sect.ranks).length <= 200, '宗门');
  const validRank = rank => plain(rank) && ['damage','kills','heal','summon','assist'].every(key => number(rank[key]));
  for (const [name, rank] of Object.entries(sect.ranks)) requireValid(name.length <= 24 && validRank(rank), '战功');
  requireValid(Array.isArray(sect.mvp) && sect.mvp.length <= 3 && sect.mvp.every(row => plain(row) && typeof row.name === 'string' && row.name.length <= 24 && validRank(row) && number(row.score)), 'MVP');
  sect.mvpStage ??= sect.mvp.length ? Math.floor(stages.cleared / balance.battle.bossEvery) * balance.battle.bossEvery : 0;
  requireValid(whole(sect.mvpStage, 0, stages.cleared) && sect.mvpStage % balance.battle.bossEvery === 0, 'MVP关卡');
  sect.giftCooldowns ??= {};
  record(sect.giftCooldowns, config.gifts.map(gift => gift.id), value => whole(value, 0, 8640000000000000), '礼物冷却');
  for (const key of metrics) requireValid(whole(sect.metrics?.[key]) && whole(achievements.daily?.[key]), '任务计数');
  requireValid(typeof achievements.day === 'string' && /^\d{4}-\d{1,2}-\d{1,2}$/.test(achievements.day) && Array.isArray(achievements.claimed) &&
    achievements.claimed.length <= 80 && achievements.claimed.every(id => config.tasks.some(task => task.id === id)), '任务领取');
  requireValid(Array.isArray(state.formations.seen) && state.formations.seen.length <= config.formations.length &&
    state.formations.seen.every(name => config.formations.some(formation => formation.name === name)), '剑阵');
  requireValid(state.battleLogs.length <= balance.battle.maxLogs && state.battleLogs.every(log => plain(log) && typeof log.text === 'string' && log.text.length <= 150 && number(log.at)), '战斗记录');
  if (settings.autoTrial === undefined) settings.autoTrial = base.settings.autoTrial;
  requireValid(['auto','autoTrial','danmaku','music','sound'].every(key => typeof settings[key] === 'boolean') && balance.speeds.includes(settings.speed) && ['低','标准','高'].includes(settings.quality) &&
    ['少量','标准','充足'].includes(settings.density), '设置');
  requireValid(number(state.saveMeta.savedAt), '保存时间');
  state.saveMeta.version = 1;
  return Object.fromEntries(Object.keys(base).map(name => [name, state[name]]));
}
