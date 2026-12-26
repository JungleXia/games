import { MangcangBattle } from "./MangcangBattle.js";
import { MangcangScene } from "./MangcangScene.js?v=20261213b";
import { ChapterStore } from "./ChapterStore.js";
import { RoomArrival } from "./RoomArrival.js";
import {bindRoom} from "./ChapterRoom.js";
import {bindGifts} from "./ChapterGifts.js";
import {bindLiveStage} from "./LiveStage.js";
import {liveId} from "./LiveLink.js";
import {extendCampaign,realms,requirement,trialFor,promote,blessings,threshold} from "./Expedition.js";
import { items,paths,levelOf,stats,equip,forge,consumePill,shankuiLoot } from "./SwordCultivator.js";

import {library,libraryPreview,temper} from "./SwordLibrary.js";

import {goods,masteryRank,routes} from "./Lineage.js";
import {fieldSupply,useSupply,fieldEffect} from "./ChapterSupplies.js";

import {combatCue} from "./ChapterPerformance.js";
import {coldBreathFeedback} from "./ColdDrake.js";
import {baimanFeedback,baimanFinishInfo} from "./BaimanSwarm.js";
import {eastSeaFeedback,eastSeaFinishInfo} from "./EastSeaVoyage.js";
import {northSeaFeedback,northSeaFinishInfo} from "./NorthSeaFinale.js";
import {palaceFeedback,palaceFinishInfo} from "./IllusionPalace.js";
import {riverWaveFeedback} from "./RiverApproach.js";
import {shankuiLanding} from "./ShankuiPerformance.js";
import {stoneSnakeFeedback} from "./ForestPerformance.js";
import {ciyunFeedback,ciyunMark} from "./CiyunMasters.js";
import {inventoryIcon} from "./InventoryArt.js";
import {ChapterAudio} from "./ChapterAudio.js";
import {counterHint} from "./Bestiary.js";
import {furnaceSites} from "./RiverFurnaceDefense.js";
import {ChapterAutoplay,autoCombatAction,autoOptimizeGear} from "./ChapterAutoplay.js?v=20261213b";

const el=id=>document.getElementById(id);
const node=(tag,text)=>Object.assign(document.createElement(tag),{textContent:text});
const liveView=new URLSearchParams(location.search).get("view")==="live";
const autoplayKey="wanjian:chapter-autoplay";
function autoplayPreference(){
  try{return localStorage.getItem(autoplayKey)!=="off";}catch{return true;}
}
if(liveView)document.body.dataset.view="live";


async function enter(){
  const response=await fetch("Shushan/Assets/Resources/mangcang.json");
  if(!response.ok)throw new Error("关卡卷宗读取失败");
  const config=extendCampaign(await response.json()),store=await ChapterStore.open();
  const game=new MangcangBattle(config,await store.read("room","completed"));
  const autoplay=new ChapterAutoplay(!liveView && autoplayPreference(),{fullAuto:!liveView && autoplayPreference()});
  const fold=el("stageFold"),tools=el("chapterTools"),quick=[...document.querySelectorAll("[data-quick]")];
  fold.onclick=()=>{
    tools.hidden=!tools.hidden;
    fold.setAttribute("aria-expanded",String(!tools.hidden));
    fold.textContent=tools.hidden?"展开战况":"收起战况";
  };
  el("stageAuto").hidden=el("stageBag").hidden=liveView;
  if(!liveView)el("stageChoices").append(el("draft"));
  el("stageAuto").onclick=()=>{
    autoplay.enabled=!autoplay.enabled;
    autoplay.fullAuto=autoplay.enabled;
    autoplay.reset();
    try{localStorage.setItem(autoplayKey,autoplay.enabled?"on":"off");}catch{}
    update();
  };
  el("stageBag").onclick=()=>el("profile").click();
  el("stageAdvance").onclick=()=>el("advance").click();
  for(const btn of quick)btn.onclick=()=>document.querySelector('button[data-action="'+btn.dataset.quick+'"]').click();
  if(liveView)game.configureLive(true);
  game.profiles.set(game.host,await store.player(game.host));
  const scene=new MangcangScene(el("arena"));
  const audio=new ChapterAudio(), sound=el("sound");
  sound.onclick=()=>{
    const on=audio.toggle(game.sceneRegion);
    sound.setAttribute("aria-pressed",String(on));
    sound.textContent=on?"声音开":"静音";
  };
  document.addEventListener("visibilitychange",()=>audio.syncMusic(game.sceneRegion));
  let receiptId="",settling=false,settled=false,busy=false,savingError=false;
  let breakthroughHint="",breakthroughUntil=0;
  const report=msg=>{el("feedback").textContent=msg;};
  const room=bindRoom(game,store,{report,refresh:update,entrySound:()=>audio.play("entry-sword")});
  store.latestReceipt().then(room.receipt).catch(()=>report("最近战果回执读取失败"));
  const arrival=el("arrival");
  let hideArrival;
  const entries=new RoomArrival((name,others)=>{
    arrival.querySelector("span").textContent=others ? name+" 等 "+(others+1)+" 位道友进入山门" : name+" 进入山门";
    arrival.hidden=false;
    arrival.classList.remove("entering");
    void arrival.offsetWidth;
    arrival.classList.add("entering");
    clearTimeout(hideArrival);
    hideArrival=setTimeout(()=>{arrival.hidden=true;},2000);
  });
  window.addEventListener("shushan:viewer-enter",event=>entries.receive(event.detail));
  function previewEntry(rawName){
    const name=rawName.trim().slice(0,18);
    if(!name){report("请先填写观众道号");return;}
    if(!entries.receive({id:liveId(),viewerId:"local:"+name,name}))report("该道友刚刚进房");
  }
  el("previewEntry").onclick=()=>previewEntry(el("name").value);
  const gifts=bindGifts(game,store,update,liveView?null:report);
  const liveStage=liveView?bindLiveStage(game,room,{report,refresh:update,previewEntry,gifts}):null;
  el("lootList").textContent="个人首斩必得"+items[shankuiLoot.first].name+"。重战每人获得一件："+shankuiLoot.equipment.map(e=>items[e.id].name+" "+e.weight+"%").join("、")+"。已有装备折为砺剑砂 ×"+shankuiLoot.duplicateSand+"；另有 "+shankuiLoot.medicineChance*100+"% 概率获得回元散。";

  const shankuiPreview=el("lootList").textContent;
  let displayedFloor=-1;
  function showFloor(){
    if(displayedFloor===game.index)return;
    displayedFloor=game.index;
    audio.syncMusic(game.sceneRegion);
    const r=game.rules;
    document.querySelector("header p").textContent="第 "+r.s+" 关 · "+realms[r.realm];
    document.querySelector("header h1").textContent=game.stage.name;
    el("pool").hidden=r.s<3;
    el("pool").querySelector("summary").textContent=r.s===3?"山魈掉落":"本关掉落";
    const preview=["过关修为 +"+r.xp+"，首通砺剑砂 ×"+r.sand+"，重战 ×"+(1+r.realm)+"。"];
    if(r.boss)preview.push("必出一件装备，已有装备折为 3 砂。回元散另有 50% 概率掉落。");
    if(r.realm<7)preview.push("破境丹材基础掉率 "+(r.boss?65:r.elite?30:6)+"%，第十五次必出，晋境前一关给足所需丹材。");
    if(r.s>=501 && r.boss)preview.push("剑意残片掉率 12%，第五次必出。");
    if(r.s>=5 && (r.boss||r.elite))preview.push(libraryPreview(r.s));
    el("lootList").textContent=r.s===3?shankuiPreview:preview.join("");
  }

  async function settle(){
    if(settling || settled)return;
    settling=true;savingError=false;
    try{
      const result=await store.settle(receiptId,game.index,game.lockedRoster);
      game.completed=Math.max(game.completed,result.completed);
      await Promise.all(result.awards.map(async award=>{
        const key=award.key??award.name;
        game.profiles.set(key,await store.player(key,game.nameOf(key)));
      }));
      room.receipt(result);
      el("awards").replaceChildren(...result.awards.map(award=>{
        const list=node("div",award.name+" · 修为 +"+award.xp);
        const spoils=node("ul","");
        spoils.className="loot-icons";
        for(const [id,count] of Object.entries(award.drops)){
          const source=routes[id]?.via || goods[id]?.via;
          const item=node("li",(source?source+" · ":"")+items[id].name+" ×"+count);
          const icon=inventoryIcon(id);
          if(icon)item.prepend(icon);
          spoils.append(item);
        }
        list.append(spoils);
        return list;
      }));
      settled=true;
      game.lastLootAt=performance.now();
      audio.play("loot-reward");
      if(!liveView && autoplay.fullAuto){
        const nextIdx=Math.min(999,Math.max(game.index+1,game.completed));
        const nextStage=game.stages?.[nextIdx];
        const nextTech=nextStage?.seamBreak?"JF_01":nextStage?.foe?.tech||null;
        let autoNotes=[];
        const {p:optimized,applied}=await store.change(game.host,c=>{
          const res=autoOptimizeGear(c,nextTech);
          autoNotes=res.notes;
          return res.changed;
        });
        game.profiles.set(game.host,optimized);
        if(applied && autoNotes.length){
          breakthroughHint="自动整备 · "+autoNotes.join("、");
          breakthroughUntil=performance.now()+3500;
          report(breakthroughHint);
        }
      }
    }catch{savingError=true;report("战利品尚未写入，可重试结算。");}
    finally{settling=false;update();}
  }

  function update(){
    const phase=game.phase;
    const cue=combatCue(game);
    const banner=el("battleCue"),furnaces=game.furnaces;
    banner.hidden=!cue;
    const furnaceHud=el("furnaceProgress");
    furnaceHud.hidden=!furnaces || phase==="trial" || phase==="promoting";
    if(!furnaceHud.hidden){
      const labels={waiting:"待命",warning:"告警",protected:"护住",quenched:"熄灭"};
      for(const [index,pill] of Array.from(furnaceHud.children).entries()){
        const visible=index<furnaces.sites.length;
        pill.hidden=!visible;
        if(!visible)continue;
        const state=cue?.furnace===index?"warning":furnaces.results[index];
        const label=furnaces.sites[index].name+" · "+labels[state];
        pill.dataset.state=state;
        if(pill.textContent!==label)pill.textContent=label;
      }
    }
    const ward=game.wardTrial,escort=game.escort,objectiveHud=el("wardProgress");
    const showWard=!!ward && !["trial","promoting","failed"].includes(phase);
    const showEscort=!!escort && ["fight","won"].includes(phase);
    const escortProgress=showEscort?
      (escort.crossed?"已过安全线":"护送 "+Math.floor(escort.progress*100)+"%")+" · 退敌 "+(game.spawned-game.foes.length)+"/"+game.stage.foes:"";
    const escortResult=escort?.last && game.time-escort.last.at<1.2?escort.last.text:"";
    objectiveHud.hidden=!(showWard || showEscort);
    objectiveHud.dataset.purpose=showEscort?"escort":"ward";
    const remaining=ward?Math.max(0,ward.activeUntil-game.time):0;
    if(showWard){
      const text=phase==="won"?ward.demo?"水影示范 · 场内试障":ward.state==="missed"?"水怪已退 · 试障未点亮":"水怪已退 · 试障结束":
        ward.state==="waiting"?"试障 · 等水怪入圈":ward.state==="warning"?"水怪入圈 · 发「护法」":
        ward.state==="missed"?"已错过试障 · 继续清敌":remaining>0?"寒光减速 · "+remaining.toFixed(1)+" 秒":"试障结束 · 清剩余水怪";
      if(objectiveHud.textContent!==text)objectiveHud.textContent=text;
      objectiveHud.dataset.lit=String(remaining>0 || !!ward.demo);
    }else if(showEscort){
      if(objectiveHud.textContent!==escortProgress)objectiveHud.textContent=escortProgress;
      objectiveHud.dataset.lit=String(escort.crossed);
    }
    const templeRoute=ciyunMark(game.index)?routes[game.stage.foe.tech]:null;
    const templeManual=templeRoute && game.leader.bag[game.stage.foe.tech];
    const templeEquipped=templeManual && game.leader.equipped.manual===game.stage.foe.tech;
    const coldSeal=game.coldDrake || game.seamBreak || game.index===24?
      (game.leader.bag.JF_01?(game.leader.equipped.seal==="JF_01"?"地阴火术":"需装地阴火术"):"第5关学地阴火术"):"";
    const breathResult=coldBreathFeedback(game),waveResult=riverWaveFeedback(game),baimanResult=baimanFeedback(game),eastSeaResult=eastSeaFeedback(game),northSeaResult=northSeaFeedback(game),palaceResult=palaceFeedback(game);
    if(cue){
      banner.dataset.action=cue.action;
      banner.dataset.mark=cue.mark||"";
      banner.dataset.phase=cue.phase||"";
      banner.dataset.castId=cue.castId||"";
      const seal=phase==="fight" && (cue.breath || cue.seam || game.index===24 && (game.warning>0||cue.phase))?coldSeal:"";
      const manual=cue.mark && templeRoute?(templeEquipped?templeRoute.name:templeManual?"需装"+templeRoute.name:"第"+templeRoute.floor+"关学"+templeRoute.name):
        cue.mark==="wave"?(game.leader.equipped.manual==="manual1"?"驭剑千里":game.leader.bag.manual1?"需装驭剑千里":"第50关学驭剑千里"):"";
      const timing=cue.phase?(Math.ceil(cue.remaining/100)/10).toFixed(1)+"秒":"";
      const call="发「"+cue.action+"」";
      const prompt=cue.finisher?(cue.prompt||"集火收尾"):cue.escort?call:
        cue.phase==="grace"?"等待裁决":cue.phase==="preview"?"准备「"+cue.action+"」":call;
      const supplement=cue.phase==="grace"?(cue.escort?"宽限":"仍可"+call):seal||manual;
      banner.querySelector("small").textContent=[cue.move,supplement,timing].filter(Boolean).join(" · ");
      banner.querySelector("strong").textContent=prompt;
      banner.style.setProperty("--cue-progress",cue.progress);
    }
    el("number").textContent="第 "+(game.index+1)+" / 1000 关 · "+realms[game.rules.realm]+" · 等级 "+game.rules.level;
    el("title").textContent=phase==="book"?"千关飞升":game.stage.name;
    el("objective").textContent=phase==="book"?"北海劫尽，千关已录。":game.stage.objective;
    el("hpLabel").textContent=game.index===1?"猩猿气血":"防线气血";
    el("health").value=game.hp;
    el("hpText").textContent=game.hp+" / 100"+(game.shield?" · 盾 "+game.shield:"");
    const boss=game.foes.find(f=>f.boss);
    let status=game.notice;
    if(phase==="fight" && !game.finisher){
      const encounter=breathResult||baimanResult||eastSeaResult||palaceResult||northSeaResult||waveResult||stoneSnakeFeedback(game)||ciyunFeedback(game);
      if(cue?.phase){
        const windowText=cue.phase==="preview"?"预告已开，可提交":
          cue.phase==="grace"?(cue.escort?"宽限内仍可提交":"宽限倒计时，暂缓结算"):"招式起手，可提交";
        const answer=cue.escort?" · 发「护法」护住青牛":cue.wardTrial?" · 发「护法」点亮寒光":
          cue.furnace!==undefined?" · 发「护法」护炉":game.stage.foe?" · "+counterHint(game.stage.foe):"";
        status=cue.move+" · "+windowText+answer;
      }else if(cue?.finisher)status=game.baimanEncounter?baimanFinishInfo(game).readyNotice:game.eastSeaKind?eastSeaFinishInfo(game).readyNotice:game.palaceKind?palaceFinishInfo(game).readyNotice:game.northSeaKind?northSeaFinishInfo(game).readyNotice:"寒光锁住螭影 · 发「集火」收尾";
      else if(game.warning>0 && game.stage.foe)status=game.stage.foe.attack+" · "+game.warning.toFixed(1)+"秒 · "+counterHint(game.stage.foe);
      else if(game.warning>0)status="危险 · "+game.warning.toFixed(1)+" 秒后"+(game.index===1?"追兽扑向猩猿":game.index===2?"山魈回扑":"妖魔扑阵")+"，可用护法";
      else if(encounter)status=encounter;
      else if(shankuiLanding(game)){
        const {hpLost,shielded}=game.enemyImpact;
        status=hpLost===0?"护盾挡住回扑":shielded?"护盾化去部分冲击 · 防线受伤 "+hpLost:"山魈落地 · 防线受伤 "+hpLost;
      }
      else if(boss && boss.hp>18)status="妖王气血 "+Math.ceil(boss.hp)+" / "+game.stage.health;
      else if(game.index===1)status="过木进度 "+Math.round(game.crossing*100)+"%";
      else if(game.index===0)status="追兽已至 "+game.spawned+" / "+game.stage.foes;
    }
    if(ward && phase==="fight"){
      status=[objectiveHud.textContent,"退敌 "+(game.spawned-game.foes.length)+" / "+game.stage.foes,
        cue || game.warning>0?status:""].filter(Boolean).join(" · ");
    }
    if(furnaces && phase==="fight"){
      const progress=furnaces.practice
        ? (furnaces.protected?"左炉试火已护住":"左炉试火 · "+(furnaces.current?"已裁决":"待告警"))+" · 退敌 "+(game.spawned-game.foes.length)+" / "+game.stage.foes
        : "护住 "+furnaces.protected+" / 3 炉 · 退敌 "+(game.spawned-game.foes.length)+" / "+game.stage.foes;
      const latest=furnaces.last && game.time-furnaces.last.at<1.5?furnaces.last.text:"";
      status=[progress,latest,cue||game.warning>0?status:""].filter(Boolean).join(" · ");
    }
    if(escort && phase==="fight"){
      status=[escortProgress,cue?status:escortResult||waveResult].filter(Boolean).join(" · ");
    }
    const missing=requirement(game.leader,game.rules),trial=trialFor(game.leader,game.rules);
    if(phase==="ready" && missing)status=missing+(trial?.item?" · "+items[trial.item].name+" "+(game.leader.bag[trial.item]||0)+"/"+trial.cost:"");
    if(phase==="trial"){
      const instruction=game.liveTiming?
        (cue?.phase==="grace"?"等待本重裁决":cue?"可提交「护法」":"准备下一重"):
        game.trialClock.toFixed(1)+" 秒落雷 · "+(game.guarded?"护法已就绪":"最后一秒按护法");
      status=game.trial.name+" · "+(game.strikes+1)+"/"+game.trial.beats+" 重 · "+instruction;
    }
    const verdict=game.liveVerdict;
    const liveResult=verdict && game.time<verdict.until && !(game.coldDrake && (cue?.finisher || game.finisher))?" · "+verdict.text:"";
    el("status").textContent=status+liveResult+(phase==="fight" && game.time<game.castUntil?" · "+game.castNotice:"");
    let caption=phase==="ready"?["猿声穿林，前面有人斗剑。","倒木横溪，猩猿正从林间奔来。","英琼提剑立在山魈斜后。"][game.index]||"":"";
    if(phase==="ready" && templeRoute){
      caption=templeEquipped?templeRoute.name+"已装备 · 预警时发「集火」":
        templeManual?"开战前在行囊装备「"+templeRoute.name+"」":"第"+templeRoute.floor+"关可习得「"+templeRoute.name+"」";
    }else if(phase==="won" && settled && game.index===49 && game.leader.bag.manual1){
      caption="醉道人授驭剑千里 · 装备后可破第75关三光封门";
    }else if(phase==="won" && settled && game.index===74 && game.leader.bag.treasure9){
      caption="魔佛陀已入袋 · 荆棘送来岷江水眼帖";
    }else if(phase==="won" && settled && game.index===4 && game.leader.bag.JF_01 && game.leader.bag.manual0){
      caption="李英琼示出入青冥，醉道人授地阴火术 · 第25关可破换鳞，第50关可截回锋";
    }else if(phase==="won" && settled && game.index===24 && game.leader.bag.dan0){
      caption="归元培气丹已入袋 · 第26关渡筑基劫";
    }else if(phase==="fight" && game.finisher){
      caption=game.notice;
    }
    if(liveView && game.trial){
      if(phase==="failed")caption=game.notice;
      else if(phase==="promoting")caption="护雷全部通过 · 正在录入境界";
      else if(phase==="trial" && liveResult)caption=verdict.text;
    }
    if(furnaces){
      if(phase==="failed")caption=game.notice;
      else if(phase==="won" && settled)caption=furnaces.practice?(furnaces.protected?"左炉试火已稳 · 备战第94关三炉接力":"清敌通过 · 第94关需至少护住两炉"):"守住 "+furnaces.protected+" / 3 炉 · 战利品已入袋";
      else if(phase==="fight" && !cue && furnaces.last && game.time-furnaces.last.at<1.2)caption=furnaces.last.text;
    }
    if(game.coldDrake){
      if(phase==="ready")caption=coldSeal==="地阴火术"?"地阴火术已装备 · 冰雾预警时发「集火」":coldSeal;
      else if(phase==="fight" && !cue && breathResult)caption=breathResult;
      else if(phase==="failed")caption=game.notice;
      else if(phase==="won" && settled)caption="百毒寒光障已入袋 · 查阅战利品";
    }
    if(game.baimanEncounter){
      if(phase==="fight" && !cue && baimanResult)caption=baimanResult;
      else if(phase==="failed")caption=game.notice;
      else if(phase==="won" && settled){
        caption=game.baimanSwarm
          ? "极乐童子授「随心现化」 · 第 250 关可破绿袍母蛊收群"
          : "绿袍败退 · 习得「二心神功」，收伏「玄阴聚兽幡」";
      }
    }
    if(game.eastSeaKind){
      if(phase==="fight" && !cue && eastSeaResult)caption=eastSeaResult;
      else if(phase==="failed")caption=game.notice;
      else if(phase==="won" && settled)caption=eastSeaFinishInfo(game).wonCaption;
    }
    if(game.northSeaKind){
      if(phase==="fight" && !cue && northSeaResult)caption=northSeaResult;
      else if(phase==="failed")caption=game.notice;
      else if(phase==="won" && settled)caption=northSeaFinishInfo(game).wonCaption;
    }
    if(game.palaceKind){
      if(phase==="fight" && !cue && palaceResult)caption=palaceResult;
      else if(phase==="failed")caption=game.notice;
      else if(phase==="won" && settled)caption=palaceFinishInfo(game).wonCaption;
    }
    if(ward && phase==="failed")caption=game.notice;
    if(ward && phase==="won" && settled)caption=ward.demo?"水影示范 · 正式法宝第100关领取":"战利品已入袋 · 第100关炼成寒光障";
    const beat=game.stage.beat;
    if(beat && phase==="ready" && !missing)caption=beat.ready;
    else if(beat && phase==="won" && settled)caption=beat.won;
    else if(beat && phase==="failed")caption=game.notice;
    else if(!cue && waveResult)caption=waveResult;
    if(escort){
      if(phase==="ready" && !missing)caption="预警时发「护法」。护青牛越过安全线，并清除追兵。";
      else if(phase==="fight" && !cue && escortResult)caption=escortResult;
      else if(phase==="failed")caption="防线失守 · "+(liveView?"在弹幕控台":"点")+"「重新整队」";
    }
    if(game.seamBreak){
      const seam=game.seamBreak;
      if(phase==="ready" && !missing)caption=coldSeal==="地阴火术"?"地阴火术已装备 · 炉缝起霜时发「集火」截炼":"炉缝续炼需装地阴火术 · "+coldSeal;
      else if(phase==="fight" && !cue && seam.last && game.time-seam.last.at<1.6)caption=seam.last.text;
      else if(phase==="won" && settled)caption=seam.broken?"截炼功成，荆棘掀盖救出青牛并带走炉纹拓片":"清敌破围，荆棘掀盖救出青牛并带走炉纹拓片";
      else if(phase==="failed")caption=game.notice;
    }
    if(phase==="ready" && performance.now()<breakthroughUntil)caption=breakthroughHint;
    if(!liveView){
      if(phase==="ready" && missing)caption=status;
      if(phase==="failed" && !caption)caption=game.notice;
      if(phase==="won" && settled && !caption)caption=game.notice;
      if(phase==="won" && savingError)caption="战利品尚未写入，请重试结算";
    }
    el("caption").textContent=caption;
    el("stageHp").value=game.hp;
    el("stageVitalsText").textContent=el("hpText").textContent;
    const labels={ready:missing?(trial?"开始渡劫":"修为不足"):"开战",trial:"正在渡劫",promoting:"确认渡劫成果",fight:"交战中",failed:"重新整队",book:"重游莽苍",won:savingError?"重试结算":!settled?"结算中":game.choices.length?"先选一道奇遇":"收剑前行"};
    el("advance").textContent=labels[phase];
    el("advance").disabled=["fight","trial"].includes(phase) || settling || busy || (phase==="won" && settled && game.choices.length>0) || (phase==="ready" && missing && (!trial || (trial.item && (game.leader.bag[trial.item]||0)<trial.cost)));
    el("rematch").hidden=game.completed<3 || !["book","ready"].includes(phase);
    el("revisit").hidden=!["book","ready"].includes(phase) || !game.completed;
    el("destination").max=game.completed;
    el("practice").hidden=phase!=="ready" || game.index<1;
    el("frontier").hidden=phase!=="ready" || game.index>=Math.min(999,game.completed);
    el("build").textContent="领剑人 "+realms[game.leader.realm||0]+" "+levelOf(game.leader)+"级 · 本轮："+(game.boons.join("、")||"尚无奇遇");
    const choosing=phase==="won" && settled && game.choices.length>0;
    const draft=el("draft"),stageChoices=el("stageChoices");
    if(choosing && !draft.childElementCount){
      for(const id of game.choices){
        const button=node("button",id+" · "+blessings[id]);
        button.onclick=()=>{game.choose(id);update();};
        draft.append(button);
      }
    }else if(!choosing && draft.childElementCount)draft.replaceChildren();
    stageChoices.hidden=liveView || !choosing;
    const fighting=phase==="fight" || phase==="trial";
    el("playControls").hidden=liveView || choosing;
    el("stageAdvance").hidden=fighting;
    el("stageAdvance").disabled=el("advance").disabled;
    el("stageAdvance").textContent=labels[phase];
    for(const btn of quick)btn.hidden=!fighting || (phase==="trial" && btn.dataset.quick!=="护法");
    const autoButton=el("stageAuto");
    autoButton.setAttribute("aria-pressed",String(autoplay.enabled));
    const autoLabel=autoplay.fullAuto?"全自动":"自动推进";
    autoButton.textContent=!autoplay.enabled?"手动推进":autoplay.remaining>0?autoLabel+" "+Math.ceil(autoplay.remaining)+"秒":autoLabel;
    showFloor();
    for(const btn of document.querySelectorAll("[data-action]"))btn.disabled=phase!=="fight" && !(phase==="trial" && btn.dataset.action==="护法");
    room.show();
    gifts.show(cue,!arrival.hidden);
    liveStage?.show(cue);
  }
  el("advance").onclick=advance;
  function advance(){
    if(settling || busy)return;
    autoplay.reset();
    if(game.phase==="promoting"){void confirmTrial();return;}
    if(game.phase==="won" && !settled){void settle();return;}
    if(game.phase==="ready"){
      receiptId=liveId();game.attemptId=receiptId;settled=false;savingError=false;
    }
    el("awards").replaceChildren();
    game.advance();report("");update();
  }
  async function confirmTrial(){
    if(busy)return;
    busy=true;
    try{
      const trial=game.trial;
      const {p,applied}=await store.change(game.host,c=>promote(c,trial));
      game.profiles.set(game.host,p);game.prepare(game.index);
      if(applied){
        breakthroughHint=trial.item?realms[p.realm]+"渡劫成功 · 已消耗 "+trial.cost+" 份"+items[trial.item].name:"三重试雷通过 · 雷印已录";
        breakthroughUntil=performance.now()+6000;
      }
      report(applied?"渡劫成功，雷印已录":"请核对最新丹药与境界");
    }catch{report("雷印尚未写入，可重试确认");}finally{busy=false;update();}
  }
  function travel(index){autoplay.reset();game.boons=[];game.prepare(index);el("awards").replaceChildren();update();}
  el("revisit").onsubmit=e=>{
    e.preventDefault();
    const n=el("destination").valueAsNumber;
    if(Number.isInteger(n) && n>=1 && n<=game.completed && ["book","ready"].includes(game.phase))travel(n-1);
  };
  el("practice").onclick=()=>travel(game.index-1);
  el("frontier").onclick=()=>travel(Math.min(game.completed,999));
  el("rematch").onclick=()=>{
    travel(2);
    el("awards").replaceChildren();
    report("");update();
  };
  for(const btn of document.querySelectorAll("[data-action]"))btn.onclick=()=>{
    if(btn.dataset.action==="小心心"){void gifts.hostGift();return;}
    report(game.command(game.host,btn.dataset.action));update();
  };

  function character(){
    const key=el("who").value,p=game.profiles.get(key);
    const inBattle=key===game.host || (game.members.has(key) && game.roster.inBattle(key));
    if(!p)return;
    const panel=el("character"),s=stats(p),level=levelOf(p);
    panel.replaceChildren(node("p",p.path+" · "+realms[p.realm||0]+" · 等级 "+level+" · 修为 "+p.xp+(level<32?" / "+threshold(level+1):"")),
      node("p","出剑 "+s.attack+" · 护法加成 "+s.ward+" · 祭炼 "+p.forge+"/5"),
      node("p","斩魈 "+p.bossKills+" 次"+(p.seenZiying?" · 图鉴《初见紫郢》":"")),
      node("h3","剑路"));
    if(p.pageFloors?.length)panel.append(node("p","剑书残页 "+p.pageFloors.length+"/9 · 已取得于第 "+p.pageFloors.slice().sort((a,b)=>a-b).join("、")+" 关"));
    function button(label,fn,disabled=false){
      const b=node("button",label);b.disabled=disabled||busy;b.onclick=fn;panel.append(b);
    }
    async function change(mutate,after){
      if(busy)return;
      busy=true;character();
      try{
        const {p:updated,applied}=await store.change(key,mutate,game.nameOf(key));
        game.profiles.set(key,updated);
        if(applied && after)after();
      }catch{report("角色更改未能保存");}
      finally{busy=false;character();update();}
    }
    for(const path of Object.keys(paths))button(path,()=>change(c=>{c.path=path;return true;}),p.path===path || game.phase==="fight");
    panel.append(node("p",paths[p.path]+(game.phase==="fight"?" · 战后可换剑路":"")),node("h3","装备与道具"));
    for(const [id,count] of Object.entries(p.bag)){
      if(!count || !items[id])continue;
      const item=items[id];
      const itemLabel=node("p",item.name+" ×"+count+" · "+item.description);
      const icon=inventoryIcon(id);
      if(icon)itemLabel.prepend(icon);
      panel.append(itemLabel);
      if(item.slot)button(p.equipped[item.slot]===id?"已装备":"装备"+item.name,()=>change(c=>equip(c,id)),p.equipped[item.slot]===id || game.phase==="fight");
      if(id==="iron")button("精炼当前禁法 · 3 精铁",()=>change(temper),count<3 || !p.equipped.seal || (p.sealRanks?.[p.equipped.seal]||1)>=9);
      if(item.slot==="seal")panel.append(node("small","禁法 "+(p.sealRanks?.[id]||1)+" / 9 重，每升一重追加伤害提高 5% 基础值。"));
      if(p.equipped.seal===id)button("卸下禁法，使用剑上本命禁法",()=>change(c=>{delete c.equipped.seal;return true;}));
      if(routes[id] && ["manual","treasure"].includes(item.slot))panel.append(node("small","修持 "+masteryRank(p,id)+"/5 重 · 已随身告捷 "+(p.practice?.[id]||0)+"/20 场"));
      if(goods[id]){
        const field=fieldSupply(id);
        const disabled=field?(game.phase!=="fight" || !inBattle || (id==="venomWine" && !game.foes.some(f=>!f.boss)) || (id==="firePaper" && !game.foes.length)):game.phase==="fight";
        button("使用"+item.name,()=>change(c=>useSupply(c,id),()=>{fieldEffect(game,id);}),disabled || !useSupply(structuredClone(p),id));
      }
      if(id==="sand")button("祭炼 · 消耗 4 砂",()=>change(forge),count<4 || p.forge>=5);
      if(id==="pill")button("服用回元散",()=>change(consumePill,()=>{game.hp=Math.min(100,game.hp+20);}),!inBattle || game.phase!=="fight" || game.hp>=100);
    }
    const catalog=node("details","");catalog.append(node("summary","查看飞剑、禁法与奇珍图鉴"));
    const catalogItems={...library,...Object.fromEntries(Object.entries(items).filter(([id])=>/^dan\d$|^(pill|sand|intent|shard)$/.test(id)))};
    let loaded=false;
    catalog.addEventListener("toggle",()=>{
      if(!catalog.open || loaded)return;
      loaded=true;
      const records=document.createDocumentFragment();
      for(const [id,item] of Object.entries(catalogItems)){
        const row=node("p",(p.bag[id]?"已得 · ":"未藏 · ")+item.name+"　"+item.description);
        const icon=inventoryIcon(id);
        if(icon)row.prepend(icon);
        records.append(row);
      }
      catalog.append(records);
    });
    panel.append(catalog);
  }
  el("profile").onclick=async ()=>{
    if(busy || settling)return;
    const select=el("who");
    busy=true;
    try{
      const people=new Map([[game.host,game.host],...await store.players()]);
      for(const entry of game.roster.list())people.set(entry.key,entry.name);
      select.replaceChildren(...Array.from(people,([key,name])=>new Option(name,key)));
      game.profiles.set(game.host,await store.player(game.host));
      el("sheet").showModal();
    }catch{report("角色行囊读取失败");}
    finally{busy=false;character();}
  };
  el("who").onchange=async ()=>{
    const key=el("who").value,name=el("who").selectedOptions[0]?.text;
    try{game.profiles.set(key,await store.player(key,name));character();}
    catch{report("道友存档读取失败");}
  };
  let last=performance.now(),hudAt=0,autoCmdAt=0;
  function frame(now){
    const dt=Math.min(.08,(now-last)/1000);last=now;
    entries.tick();
    if(!el("sheet").open && !busy && !document.hidden){
      const before=game.phase, strikes=game.strikes;
      game.tick(dt);
      audio.battle(game,before,strikes);
      if(before==="trial" && game.phase==="promoting")void confirmTrial();
      if(before==="fight" && game.phase==="won")void settle();
      if(!settling && tools.hidden && (!liveView && autoplay.enabled)){
        const phase=game.phase;
        if(autoplay.fullAuto && (phase==="fight" || phase==="trial") && now>=autoCmdAt){
          if(phase==="fight" && game.hp<=45 && (game.leader.bag.pill||0)>0 && !busy){
            busy=true;
            store.change(game.host,consumePill).then(({p,applied})=>{
              game.profiles.set(game.host,p);
              if(applied){game.hp=Math.min(100,game.hp+20);report("自动服用回元散 · 气血 +20");}
            }).catch(()=>{}).finally(()=>{busy=false;});
            autoCmdAt=now+600;
          }else{
            const action=autoCombatAction(game,combatCue(game));
            if(action){
              game.command(game.host,action);
              autoCmdAt=now+220;
            }
          }
        }
        const missing=phase==="ready" && requirement(game.leader,game.rules);
        const trial=phase==="ready" && missing?trialFor(game.leader,game.rules):null;
        const canTrial=Boolean(trial && (!trial.item || (game.leader.bag[trial.item]||0)>=trial.cost));
        const canPractice=Boolean(phase==="ready" && missing && !canTrial && game.index>0);
        if(autoplay.step({phase,index:game.index,missing,settled,canTrial,canPractice},dt)){
          if(phase==="won" && game.choices.length)game.choose(game.choices[0]);
          const frontierIdx=Math.min(999,game.completed);
          if(phase==="ready" && canPractice){
            travel(game.index-1);
          }else if(autoplay.fullAuto && phase==="won" && game.index<frontierIdx){
            travel(frontierIdx);
          }else{
            advance();
          }
        }
      }
    }
    if(now>=hudAt){update();hudAt=now+100;}
    scene.draw(game);requestAnimationFrame(frame);
  }
  update();requestAnimationFrame(frame);
}

enter().catch(error=>{
  el("title").textContent="山门未能开启";
  el("status").textContent="请从本地服务打开，并允许浏览器使用图形加速和本地存储。";
  el("caption").textContent=el("status").textContent;
  console.error(error);
});
