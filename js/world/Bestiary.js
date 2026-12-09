import {sealRecords} from "./SwordRecords.js";
import {encounters,routes,sealRoute} from "./Lineage.js";
import {riverApproach} from "./RiverApproach.js";

// Equipment and moves without a chapter citation are campaign adaptations.
const moves={
  压阵:["护法","重击削去至多 8 点盾，再判定扑阵伤害"],
  连击:["护法","两段连击，各结算一半扑阵伤害"],
  封剑:["集火","命中后推迟队伍的下一剑 0.8 秒"],
  催潮:["集火","命中后使下一次扑阵提前 0.6 秒"],
  毒煞:["护法","附加 8 点毒伤；避毒灵丹抵消毒伤并减半本次冲击"],
  护身:["集火","命中后回补领头敌人一剑之力的气血"]
};
// Floor, implement (or anatomy), attack, move family, previously taught technique, source chapter.
const named=[
 [5,"猿臂","抱石扑阵","压阵",""],[15,"双首蛇牙","左右交噬","连击","manual0"],
 [20,"蟒尾","卷石横扫","压阵","manual0"],[25,"石鳞","盘穴换鳞","护身","JF_01"],
 [30,"戒刀","横刀截路","压阵","manual0",10],[35,"火符","符火逼剑","封剑","manual0",35],
 [55,"掌雷","两雷交发","连击","manual1",40],[65,"铁掌","合掌护身","护身","JF_02",40],
 [85,"紫金钵盂","黄沙魔火","封剑","manual1",83],
 [40,"追魂红砂","红砂合围","毒煞","manual0",36],[50,"飞剑","回锋锁路","封剑","manual0",71],
 [75,"三道光华","三光封门","封剑","manual1",12],[90,"白骨丧门箭","连珠索命","连击","manual1",20],
 [100,"寒螭吐息","冰雾封炉","封剑","JF_01"],[125,"白骨锁心锤","五骨叩心","压阵","JF_03",89],
 [150,"火鳞","甩鳞催浪","催潮","JF_03"],[175,"古木","飞枝双落","连击","manual1"],
 [200,"阴风阵旗","卷旗藏形","护身","JF_05"],[225,"百毒金蚕蛊","蛊群合围","毒煞","JF_04",110],
 [250,"百毒金蚕蛊","母蛊收群","护身","manual2",110],[275,"毒囊","双涎扑面","毒煞","JF_03"],
 [300,"青城试剑石","回身护石","护身","manual2"],[325,"魔坛骨铃","摄魂摇铃","封剑","JF_06"],
 [350,"飞叉","双叉下击","连击","manual7"],[375,"蛊翼","群翼催毒","毒煞","JF_07"],
 [400,"托天叉","翻潮贯阵","压阵","manual7"],[425,"散花针匣","针雨截帆","连击","manual1"],
 [450,"玄甲","缩甲藏息","护身","JF_08"],[475,"潮珠","潮头赶浪","催潮","manual6"],
 [500,"离火鳞","离焰封江","封剑","JF_03"],[525,"火门阵符","火门夹击","连击","manual2"],
 [550,"玄冥雷网","雷网收口","封剑","manual3"],[575,"冰门阵盘","冰壁回合","护身","JF_09"],
 [600,"太阴元象幡","太阴落潮","催潮","JF_10"],[625,"炼丹炉","炉火倒灌","压阵","JF_11"],
 [650,"日月双幡","日月轮转","连击","manual6"],[675,"泥犁幡","双幡摄剑","封剑","JF_07"],
 [700,"五彩灯影","借光续命","护身","JF_13"],[725,"水府令旗","水眼叠浪","催潮","manual7"],
 [750,"镇水铜环","铜环压舷","压阵","manual3"],[775,"海蛟双角","挑浪连刺","连击","JF_11"],
 [800,"太乙雷符","雷符锁剑","封剑","JF_12"],[825,"紫青双剑","双剑交错试阵","连击","manual2"],
 [850,"都天雷幡","十二雷门齐开","压阵","JF_14"],[875,"元辰星图","星位回环","护身","JF_15"],
 [900,"鼎室寒气","冰锁鼎足","封剑","JF_16"],[925,"豸煌旗","群妖夺阵","催潮","manual5"],
 [950,"护身宝幢","金身回照","护身","JF_18"],[975,"离火剑焰","双焰逆卷","连击","JF_19"],
 [1000,"龙君逆鳞","北海劫潮","催潮","JF_20"]
];
const regions=[
 ["木魃","树梢木刺","穿林夺路","封剑",""],["慈云刀僧","戒刀","双刀夹击","连击","manual0"],
 ["水眼青鳞怪","背鳍","卷浪","催潮","manual1"],["阴风洞毒蝎","尾钩","钩尾散毒","毒煞","JF_04"],
 ["东海巡礁水妖","分水叉","抵潮破盾","压阵","manual2"],["幻波池守门魔影","幻镜","折光护身","护身","manual7"],
 ["紫云宫巡海灵兽","水环","潮环锁剑","封剑","manual3"],["北海寒蛟","冰牙","碎冰叠浪","连击","JF_11"]
];
const elites=["林间木魃王","慈云守殿僧","水眼鳞将","阴风洞蝎王","东海巡礁将","幻波池镜卫","紫云水府巡将","北海冰蛟卫"];
function profile(name,implement,attack,family,tech,chapter){
  const [action,consequence]=moves[family];
  return {name,implement,attack,family,tech,chapter,action,consequence};
}
export const namedFoes=new Map(named.map(([s,...args])=>[s,profile(encounters[s],...args)]));
export function foeFor(r){
  if(r.s<4)return null;
  if(namedFoes.has(r.s))return namedFoes.get(r.s);
  const region=riverApproach(r.s)?2:r.realm;
  const [mob,...args]=regions[region];
  return profile(r.elite?elites[region]:mob,...args);
}
export function counterHint(foe){
  const index=Number(foe.tech.slice(3))-1;
  const r=foe.tech.startsWith("JF_")?{name:sealRecords[index][1],floor:sealRoute(index)[0]}:routes[foe.tech];
  return (r?"装备第 "+r.floor+" 关的「"+r.name+"」，":"使用基础剑术，")+"预警时发「"+foe.action+"」";
}
