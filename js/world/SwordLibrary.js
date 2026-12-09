import {swordRecords,sealRecords} from "./SwordRecords.js";

const gradeStarts=[5,26,100,225,400,501,701,801,900,950];
import {routes,goods,pageFloors,encounters,sealRoute,swordExamples} from "./Lineage.js";
const grades=["一","二","三","四","五","六"];
const colors={仙:"#68dabd",佛:"#ffd879",神:"#8dcaff",邪:"#c989ee",魔:"#ef7772"};
const swordTraits={仙:"集火时剑伤另加 8%",佛:"护法多给 3 盾",神:"禁法追加伤害提高 8%",邪:"对减速目标剑伤另加 12%",魔:"防线半血以下剑伤另加 12%"};
export const library={};

for(const [id,name,label,cd,percent] of sealRecords){
  const grade=grades.indexOf(label[0])+1;
  const [floor,via,school]=sealRoute(Number(id.slice(3))-1);
  routes[id]={name,floor,via,school,slot:"seal"};
  const frost=["JF_03","JF_10","JF_11"].includes(id),ward=["JF_06","JF_19"].includes(id);
  library[id]={name,grade,slot:"seal",cd,percent,frost,ward,description:label+" · 每 "+cd+" 秒随下一剑发动，追加 "+percent+"% 单剑伤害。"+(frost?"命中后使行进中的小怪减速 35%，持续三秒。":ward?"同时为队伍补至至少 18 点护盾。":"")};
}
const swordsByGrade=Array.from({length:10},()=>[]);
for(const [key,name,grade,school,origin,innate,tint] of swordRecords){
  const id=({"S01_1":"qingfeng","S02_1":"sword1","S04_3":"sword3"})[key]||key;
  swordsByGrade[grade-1].push(id);
  const power=grade===1?0:3*grade+1;
  library[id]={name,grade,school,slot:"weapon",power,color:tint||colors[school]||"#b7c9eb",origin,innate,
    description:grade+"阶 · "+school+"系 · 威力 +"+power+" · "+(swordTraits[school]||"")+" · "+origin+" · 第 "+gradeStarts[grade-1]+" 关起进入当阶剑池"+(innate?" · "+innate:"")};
}
const effects=["集火追加 10% 剑伤","护法调息缩短半秒","禁法调息缩短两秒","受伤后五秒内剑伤提高 15%","发动禁法恢复队伍 5 气血","每剑追加 12% 剑伤","集火时禁法调息再缩短三秒","扑阵预警期间出剑补 3 盾"];
export const relicEffects=[
 ["ward",10],["strike",90],["heal",10],["frost",4],["ward",25],["heal",18],["delay",1],["sweep",90],
 ["sweep",65],["heal",8],["sweep",45],["strike",75],["sweep",35],["strike",80],["ward",22],["sweep",85],["heal",12],["sweep",95],["frost",5],["ward",18],["sweep",60]
];
for(const [id,r] of Object.entries(routes)){
  const source="第 "+r.floor+" 关「"+encounters[r.floor]+"」 · "+r.via;
  const pair="配"+swordExamples[r.school]+"等"+r.school+"系剑";
  if(r.slot==="seal"){library[id].description+=" "+source+"。"+pair+"；同系使禁法追加伤害提高 8%。";continue;}
  const i=Number(id.replace(/\D/g,""));
  const power=r.slot==="manual"?[1,2,4,6,8,6,3,2][i]:[0,5,2,6,4][i]??3;
  const ward=r.slot==="manual"?[0,2,4,6,8,0,3,5][i]:[6,0,8,4,12][i]??4;
  let effect=effects[i];
  if(r.slot==="treasure"){
    const [type,n]=relicEffects[i];
    effect="每十秒随剑发动："+({ward:"补 "+n+" 盾（上限 100）",strike:"追加 "+n+"% 剑伤",sweep:"对至多三敌各追加 "+n+"% 剑伤",heal:"回复 "+n+" 气血",frost:"使行进中的敌人减速 "+n+" 秒",delay:"将下一次扑阵推迟 "+n+" 秒"})[type];
  }
  library[id]={name:r.name,slot:r.slot,power,ward,description:source+"。"+effect+"。"+pair+"额外加 2 剑伤。装备后每胜五场升一重，每重加 1 剑伤、1 护盾，最高五重。"};
}
for(const [id,g] of Object.entries(goods))library[id]={name:g.name,description:"第 "+g.floor+" 关「"+encounters[g.floor]+"」 · "+g.via+"。"+g.use+"。"+g.pair+"。"};
library.pages={name:"庚金剑书残页",description:"第100至900关，每百关各藏独立一页。收齐九页即参悟无名剑道。"};
library.iron={name:"先天庚金精铁",description:"精英与妖王各掉一块。三块可将当前装备的禁法提升一重，最高九重。"};

export function temper(p){
  const id=p.equipped.seal;
  if(!library[id] || !p.bag[id] || (p.bag.iron||0)<3 || (p.sealRanks?.[id]||1)>=9)return false;
  p.bag.iron-=3;
  p.sealRanks??={};p.sealRanks[id]=(p.sealRanks[id]||1)+1;
  return true;
}
export function activeSeal(p){
  const chosen=p.equipped.seal,weapon=library[p.equipped.weapon];
  if(chosen && library[chosen])return {...library[chosen],percent:library[chosen].percent*(1+.05*((p.sealRanks?.[chosen]||1)-1))};
  if(weapon?.innate){
    const grade=weapon.innate.includes("无上")?6:weapon.innate.includes("玄妙")?5:4;
    return {name:weapon.innate,cd:[12,14,16][grade-4],percent:[400,580,900][grade-4]};
  }
  return null;
}
export function libraryDrops(p,r,drops,random){
  if(r.s<5 || !(r.boss||r.elite))return;
  drops.iron=1;
  function unlock(pool){
    const missing=pool.filter(id=>!p.bag[id] && !drops[id]);
    if(missing.length)drops[missing[Math.floor(random()*missing.length)]]=1;
  }
  const tier=gradeStarts.filter(s=>s<=r.s).length;
  if(r.boss || r.s===5 || random()<.25)unlock(swordsByGrade[tier-1]);
  practiceReward(p,r,drops);
}
function practiceReward(p,r,drops){
  for(const [id,route] of Object.entries(routes)){
    if(route.floor===r.s && id!=="manual5" && !p.bag[id])drops[id]=1;
  }
  for(const [id,g] of Object.entries(goods))if(g.floor===r.s)drops[id]=1;
  if(pageFloors.includes(r.s)){
    p.pageFloors??=[];
    if(!p.pageFloors.includes(r.s)){
      p.pageFloors.push(r.s);drops.pages=1;
      if(p.pageFloors.length===9)drops.manual5=1;
    }
  }
}
export function libraryPreview(s){
  const tier=gradeStarts.filter(n=>n<=s).length;
  const entries=Object.values({...routes,...goods}).filter(i=>i.floor===s).map(i=>i.via+" · "+i.name);
  if(pageFloors.includes(s))entries.push("本关独立剑书残页一页");
  return tier+"阶剑池 · 精英 25%，妖王必抽未藏飞剑，收齐即止。必出庚金精铁。"+entries.join("；");
}
