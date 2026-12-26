import {foeFor,counterHint} from "./Bestiary.js";
import {encounters} from "./Lineage.js";
import {furnaceFloor,furnacePracticeFloor} from "./RiverFurnaceDefense.js";
import {wardTrialFloor} from "./RiverWardTrial.js";
import {coldDrakeFloor} from "./ColdDrake.js";
import {riverApproach,riverBeat} from "./RiverApproach.js";
import {riverEscortFloor} from "./RiverEscort.js";
import {seamBreakFloor} from "./RiverSeamBreak.js";
import {swarmFloor,greenPatriarchFloor} from "./BaimanSwarm.js";
import {eastSeaKindFor} from "./EastSeaVoyage.js";
import {northSeaKindFor} from "./NorthSeaFinale.js";
import {palaceKindFor} from "./IllusionPalace.js";
// Milestones retain the realm / level anchors from worksheet 02 of the balance book.
export const realms=["炼气","筑基","结丹","元婴","化神","炼虚","合体","大乘"];
export const gates=[1,26,100,225,400,501,701,801];
export const milestones=[[1,1],[3,2],[12,3],[25,4],[26,5],[50,6],[65,7],[85,8],[100,9],[125,10],[150,11],[190,12],[225,13],[265,14],[300,15],[350,16],[400,17],[425,18],[450,19],[500,20],[501,21],[550,22],[600,23],[675,24],[701,25],[725,26],[765,27],[800,28],[801,29],[900,30],[950,31],[1000,32]];
export const threshold=level=>30*(level-1)**2;
const lastReached=(list,s)=>list.reduce((i,n,k)=>n<=s?k:i,0);
const levels=milestones.map(row=>row[0]);
export const pillNames=["归元培气丹","破境丹","凝婴宝丹","渡劫护心丹","飞升护心丹","太乙洗髓丹","天一真水"];
export const pillCosts=[1,2,3,3,5,5,6];
export function floorRules(s) {
  if(!Number.isInteger(s)||s<1||s>1000)throw new RangeError("关数须在 1–1000 之间");
  const band=lastReached(levels,s),level=band+1,realm=lastReached(gates,s);
  const boss=s===3 || s%25===0, elite=!boss && s%5===0;
  // Reference a same-level sword cultivator with five forge ranks and local-tier equipment.
  const reference=Math.round((8+2*(level-1)+5+(4+3*realm)+(2+realm))*1.25*(1+.14*realm));
  const hits=boss?12+.032*s:elite?3+.004*s:1.5+.0018*s;
  const hp=s<=3?[25,28,180][s-1]:Math.round(reference*hits);
  const next=milestones[band+1];
  const xp=s<=3?[10,20,40][s-1]:next?Math.ceil((threshold(level+1)-threshold(level))/(next[0]-levels[band])):120;
  const sand=s<=3?[2,3,5][s-1]:2+realm+(boss?5:elite?2:0);
  return {s,level,realm,boss,elite,hp,xp,sand,reference,hits,hit:s<=3?[19,16,24][s-1]:Math.round((boss?20:12)+.024*s),cadence:s<=3?[0,6,4.5][s-1]:5.5-2*s/1000,
    seal:s>=3,realmGate:gates.includes(s)&&s>1};
}
const blessings={
  锋鸣:"剑伤 +18%",流光:"出剑间隔缩短 14%",玉壁:"开战护盾 +24",
  养元:"每次护法恢复 7 气血",震雷:"集火额外造成 24% 剑伤",护脉:"所受伤害减少 12%"
};
export {blessings};
export function draft(random=Math.random){
  const pool=Object.keys(blessings);
  return Array.from({length:3},()=>pool.splice(Math.floor(random()*pool.length),1)[0]);
}
export function requirement(p,r){
  const level=1+Math.floor(Math.sqrt(p.xp/30));
  if(level<r.level)return "修为不足：需等级 "+r.level+"（"+threshold(r.level)+" 修为）";
  if(r.seal && !p.thunderSeal)return "须完成三重试雷";
  if((p.realm||0)<r.realm)return "须渡劫晋入"+realms[r.realm];
  return "";
}
export function trialFor(p,r){
  if(p.xp<threshold(r.level))return null;
  if(r.seal && !p.thunderSeal)return {seal:true,beats:3,name:"三重试雷",cost:0};
  const tier=p.realm||0;
  if(tier>=r.realm)return null;
  return {tier,beats:Math.min(9,3+tier),name:realms[tier+1]+"天劫",cost:pillCosts[tier],item:"dan"+tier};
}
export function promote(p,trial){
  if(trial.seal){p.thunderSeal=true;return true;}
  if((p.realm||0)!==trial.tier || (p.bag[trial.item]||0)<trial.cost)return false;
  p.bag[trial.item]-=trial.cost;p.realm=trial.tier+1;
  return true;
}
export function extendCampaign(config){
  const lands=["莽苍山","慈云寺","岷江水眼","百蛮山","东海","幻波池","紫云宫","北海龙渊"];
  for(let s=4;s<=1000;s++){
    const r=floorRules(s);
    const foe=foeFor(r),furnaceDefense=s===furnaceFloor,furnacePractice=s===furnacePracticeFloor,wardTrial=s===wardTrialFloor,coldDrake=s===coldDrakeFloor;
    const river=riverApproach(s),beat=riverBeat(s),riverEscort=s===riverEscortFloor,seamBreak=s===seamBreakFloor;
    const baimanSwarm=s===swarmFloor,greenPatriarch=s===greenPatriarchFloor,eastSeaKind=eastSeaKindFor(s),northSeaKind=northSeaKindFor(s),palaceKind=palaceKindFor(s);
    const name=furnaceDefense?"岷江水眼 · 三炉接力":wardTrial?"岷江水眼 · 江心试障":
      encounters[s]||(river?"岷江水眼":lands[r.realm])+"·"+(beat?.name||foe.name);
    const objective=furnaceDefense?"护住至少两炉并击退水眼青鳞怪。告警时发「护法」。":
      furnacePractice?"左炉试火告警时发「护法」护炉，清敌后准备第94关三炉接力。":
      wardTrial?"水怪入圈时发「护法」点亮试障，随后清敌。正式法宝在第100关领取。":
      riverEscort?"护青牛越过石隙安全线并清完追兵。虫身停步告警时发「护法」。":
      seamBreak?"炉缝起霜时以地阴火术配「集火」截断续炼，清敌救出青牛。":
      coldDrake?"装备地阴火术，冰雾预警时发「集火」破招。寒光锁住螭影后，再发「集火」收尾。":
      baimanSwarm?"装备化血金刀，蛊群合围时发「护法」震散蛊云。极乐分光锁蛊后，再发「集火」破蛊收尾。":
      greenPatriarch?"装备随心现化，母蛊收群时发「集火」分光断蛊。母蛊失势后，再发「集火」收伏玄阴聚兽幡。":
      eastSeaKind==="seaKing"?"装备小衍神数，翻潮贯阵时发「护法」稳住航道。烟罗锁潮后，再发「集火」破潮收尾。":
      eastSeaKind==="oar"?"装备驭剑千里，针雨截帆时发「护法」破招，夺取船件「大风橹」。":
      eastSeaKind==="sail"?"装备青城剑禁，缩甲藏息时发「集火」破甲，夺取船件「巽风帆」。":
      eastSeaKind==="rudder"?"装备二心神功，潮头赶浪时发「集火」定波，夺取船件「灵遁舵」。":
      palaceKind==="fireGate"?"装备随心现化，火门夹击时发「护法」化焰。火门松动后发「集火」破门。":
      palaceKind==="taiyin"?"装备雷网禁法，太阴落潮时发「集火」截潮。阵眼显现后发「集火」夺幡。":
      palaceKind==="lotusLamp"?"装备斩仙煞禁，借光续命时发「集火」断光。五彩灯影归正后发「集火」护灯。":
      palaceKind==="thunderSpirit"?"装备煅金诀，雷符锁剑时发「集火」碎符。雷阵瓦解后发「集火」揭取太古金符。":
      northSeaKind==="twinSwords"?"装备随心现化，双剑交错试阵时发「护法」接招。收势合璧时发「集火」功成。":
      northSeaKind==="iceDragon"?"装备都天雷罡图，冰锁鼎足时发「集火」破冰。鼎室裂开后发「集火」开鼎。":
      northSeaKind==="goldenShadow"?"装备阴煞火禁，金身回照时发「集火」破幢，开启十阶剑池。":
      northSeaKind==="finalDragon"?"装备离火真焰，北海劫潮时发「集火」截潮。逆鳞尽露时发「集火」斩尽终劫。":
      foe.implement+" · "+foe.attack+"："+foe.consequence+"。"+counterHint(foe)+"可截断本招。";
    config.stages.push({foe,name,objective,furnaceDefense,furnacePractice,wardTrial,coldDrake,river,beat,riverEscort,seamBreak,baimanSwarm,greenPatriarch,eastSeaKind,northSeaKind,palaceKind,
      eliteCaptain:r.elite && (!!encounters[s] || river),health:r.hp,
      foes:r.boss?1:r.elite?3:5+Math.floor(r.realm/3),spawnInterval:2.3,reward:r.sand});
  }
  return config;
}
