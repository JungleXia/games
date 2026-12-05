import { byId } from '../core/GameConfig.js';

const launchBosses = ['boss-0','boss-1','boss-2'];

export function legacyBossId(stage,bossEvery) {
  return launchBosses[(Math.floor(stage/bossEvery)-1)%launchBosses.length];
}

export function bossForStage(config,stage) {
  const { bossEvery }=config.balance.battle;
  if (stage<1||stage>config.stages.length||stage%bossEvery!==0) return null;
  return byId(config.bosses,config.encounters.bosses[stage] ?? legacyBossId(stage,bossEvery));
}

export function waveRoster(config,stage,wave,boss) {
  const authored=boss && config.encounters.entourages[boss.id];
  if(authored) return authored.map(id=>byId(config.monsters,id));
  const region=config.encounters.regions.find(zone=>stage>=zone.first&&stage<=zone.last);
  const normal=region.normal;
  const elite=region.elite;
  const count=boss ? 4 : Math.min(10,2+wave+Math.floor(stage/5));
  return Array.from({length:count},(_,index)=>{
    const finalWave=boss || wave===config.balance.battle.minWaves;
    const pool=stage>1&&index===count-1&&(finalWave||stage>6) ? elite : normal;
    const seed=stage===1&&wave===1 ? index : stage*3+wave+index;
    // Advance the last-slot offset separately so the elite pool cycles across each territory.
    const variety=pool===elite && region.first>1 ? (stage-region.first)*2+wave : seed;
    return byId(config.monsters,pool[variety%pool.length]);
  });
}

export function matchingBossCheckpoint(config,stage,checkpoint) {
  if (!checkpoint) return null;
  const boss=bossForStage(config,stage);
  const saved=checkpoint.id ?? legacyBossId(stage,config.balance.battle.bossEvery);
  return boss && saved===boss.id ? checkpoint : null;
}
