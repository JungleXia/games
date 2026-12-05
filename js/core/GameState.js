import { localDay } from './GameConfig.js';

export const metrics = ['cleared','kills','recruits','gifts','bosses','trials','builds','artifacts','learned'];
export const emptyMetrics = () => Object.fromEntries(metrics.map(key => [key, 0]));

export function makeCharacter(id, type, owner) {
  return { id, type, owner, level: 1, realm: 0, sword: 'sword-0', artifact: '', skill: '', active: true };
}

export function newGame(config, now = Date.now()) {
  const initial = config.balance.initial;
  return {
    player: { level: initial.level, realm: 0, minor: 0, qi: 0, cultivation: 0, realmKills: 0, stones: initial.stones, exp: 0, hp: initial.hp, trialAttempts: 0, trial: null },
    characters: [makeCharacter(1, 0, '你')],
    inventory: { items: { ...initial.inventory }, swordLevels: {} },
    artifacts: {},
    skills: { levels: {}, choices: [] },
    formations: { seen: ['独孤剑意'] },
    sect: { name: '青云宗', ranks: {}, mvp: [], mvpStage: 0, giftCooldowns: {}, metrics: emptyMetrics() },
    cave: { rooms: Object.fromEntries(config.buildings.map(room => [room.id, { level: 1, stored: 0, assigned: 0 }])), offline: {}, accounted: now },
    stages: { current: 1, cleared: 0, wave: 0, defeated: [], bossDown: false, bossCheckpoint: null },
    achievements: { claimed: [], day: localDay(new Date(now)), daily: emptyMetrics() },
    battleLogs: [],
    settings: { auto: true, autoTrial: true, danmaku: true, speed: 1, music: false, sound: true, quality: '高', density: '标准' },
    saveMeta: { version: 1, savedAt: now }
  };
}
