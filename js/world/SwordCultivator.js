import {floorRules,gates,pillNames,pillCosts,realms} from "./Expedition.js";
import {library,libraryDrops} from "./SwordLibrary.js";
import {routes,masteryRank,practice} from "./Lineage.js";
export const paths = {
  剑修:"直刺威力提高 25%",
  雷修:"集火期间剑伤提高 60%",
  阵修:"每次全队护法多承受 6 点伤害"
};

export const items = {
  qingfeng:{name:"青锋剑",slot:"weapon",power:0,description:"入门制式，剑光轻捷"},
  fang:{name:"魈牙短剑",slot:"weapon",power:4,description:"以山魈獠牙为锋，出剑威力 +4"},
  hide:{name:"魈皮护腕",slot:"armor",ward:5,description:"每次护法的护盾 +5"},
  knot:{name:"松纹剑穗",slot:"charm",power:2,ward:2,description:"出剑威力 +2，护盾 +2"},
  pill:{name:"回元散",description:"战中服用，队伍气血恢复 20"},
  sand:{name:"砺剑砂",description:"消耗 4 份祭炼剑术，永久出剑威力 +1，最高五重"}
};

export const shankuiLoot = {
  first:"fang",
  equipment:[{id:"hide",weight:40},{id:"knot",weight:35},{id:"fang",weight:25}],
  medicineChance:.5,
  duplicateSand:3
};
pillNames.forEach((name,i)=>{items["dan"+i]={name,description:"第 "+Math.max(4,gates[i])+" 至 "+(gates[i+1]-1)+" 关可得，末关保底 "+pillCosts[i]+" 份。晋入"+realms[i+1]+"成功时消耗，适配各系剑修。"};});
items.shard={name:"名剑残片",description:"每集齐 50 枚自动合成一份永久剑意，出剑威力 +5"};
items.intent={name:"名剑剑意",description:"每份永久增加 5 点基础剑伤"};
const swordNames=["青锋剑","松纹青钢剑","碧水剑","奔雷剑","青莲剑","龙泉剑","星辰剑","太清剑"];
for(let tier=1;tier<realms.length;tier++){
  items["sword"+tier]={name:swordNames[tier],slot:"weapon",power:4+tier*3,description:"出剑威力 +"+(4+tier*3)};
  items["robe"+tier]={name:realms[tier]+"护衣",slot:"armor",ward:5+2*tier,description:"护法时额外护盾 +"+(5+2*tier)};
  items["tassel"+tier]={name:realms[tier]+"剑穗",slot:"charm",power:2+tier,ward:2+tier,description:"出剑与护盾各 +"+(2+tier)};
}

Object.assign(items,library);

export function newCultivator(name) {
  return {name,path:"剑修",xp:0,forge:0,bossKills:0,seenZiying:false,
    bag:{qingfeng:1,pill:1},equipped:{weapon:"qingfeng",armor:null,charm:null}};
}

export function levelOf(p) {
  return Math.min(32,1+Math.floor(Math.sqrt(p.xp/30)));
}

export function stats(p,focused=false) {
  const gear=Object.values(p.equipped).map(id=>items[id]).filter(Boolean);
  const trained=[p.equipped.manual,p.equipped.treasure].filter(id=>routes[id]);
  const mastery=trained.reduce((sum,id)=>sum+masteryRank(p,id)-1,0);
  const pair=trained.filter(id=>routes[id].school===items[p.equipped.weapon]?.school).length;
  const base=mastery+2*pair+(p.fruitUses||0)+(p.bone==="剑骨"?3:0)+8+2*(levelOf(p)-1)+p.forge+5*(p.bag.intent||0)+gear.reduce((sum,i)=>sum+(i.power||0),0);
  const multiplier=p.path==="剑修" ? 1.25 : p.path==="雷修" && focused ? 1.6 : 1;
  return {attack:Math.round(base*multiplier*(1+.14*(p.realm||0))),ward:mastery+(p.sheaths||0)+2*(p.ships||0)+(p.bone==="护骨"?4:0)+(p.path==="阵修"?6:0)+(items[p.equipped.weapon]?.school==="佛"?3:0)+gear.reduce((sum,i)=>sum+(i.ward||0),0)};
}

export function equip(p,id) {
  if (!items[id]?.slot || !p.bag[id]) return false;
  p.equipped[items[id].slot]=id;
  return true;
}

export function forge(p) {
  if ((p.bag.sand||0)<4 || p.forge>=5) return false;
  p.bag.sand-=4;
  p.forge++;
  return true;
}

export function consumePill(p) {
  if (!p.bag.pill) return false;
  p.bag.pill--;
  return true;
}

export function reward(p,stage,firstForRoom,random=Math.random) {
  const r=floorRules(stage+1),xp=r.xp;
  practice(p);
  p.xp+=xp;
  const drops={sand:firstForRoom ? r.sand : 1+r.realm};
  if (r.boss) {
    if(stage===2)p.seenZiying=true;
    let gear=shankuiLoot.first;
    if(stage!==2 || p.bossKills>0){
      const pool=shankuiLoot.equipment;
      let ticket=random()*pool.reduce((sum,row)=>sum+row.weight,0);
      gear=pool.find(row=>(ticket-=row.weight)<0).id;
    }
    if(r.realm>0){
      const ids=["sword"+r.realm,"robe"+r.realm,"tassel"+r.realm];
      gear=ids[{fang:0,hide:1,knot:2}[gear]];
      const missing=ids.filter(id=>!p.bag[id]);
      if(p.bag[gear] && missing.length && (p.gearMisses||0)>=2)gear=missing[0];
      p.gearMisses=p.bag[gear] && missing.length?(p.gearMisses||0)+1:0;
    }
    if (p.bag[gear]) drops.sand+=shankuiLoot.duplicateSand;
    else drops[gear]=1;
    if (random()<shankuiLoot.medicineChance) drops.pill=1;
    if(stage===2)p.bossKills++;
  }
  if(r.s>=4 && r.realm<7){
    const beforeGate=r.s===gates[r.realm+1]-1;
    const chance=r.boss?.65:r.elite?.30:.06;
    const misses=(p.danMisses||0)+1;
    if(beforeGate || misses>=15 || random()<chance){
      drops["dan"+r.realm]=beforeGate?pillCosts[r.realm]:1;
      p.danMisses=0;
    }else p.danMisses=misses;
  }
  if(r.s>=501 && r.boss){
    const misses=(p.shardMisses||0)+1;
    if(misses>=5 || random()<.12){drops.shard=1;p.shardMisses=0;}else p.shardMisses=misses;
  }
  libraryDrops(p,r,drops,random);
  for (const [id,n] of Object.entries(drops)) p.bag[id]=(p.bag[id]||0)+n;
  if(p.bag.shard>=50){p.bag.shard-=50;p.bag.intent=(p.bag.intent||0)+1;drops.intent=1;}
  return {xp,drops};
}
