import { newCultivator,stats } from "./SwordCultivator.js";
import {draft,floorRules,requirement,trialFor} from "./Expedition.js";
import {counterHint} from "./Bestiary.js";

import {activeSeal,library,relicEffects} from "./SwordLibrary.js";

import {routes} from "./Lineage.js";
import {isJoin,RoomRoster} from "./RoomRoster.js";
import {defaultLiveTiming,enemyWindupMs,LiveCast,milliseconds} from "./LiveCast.js";
import {giftAid} from "./GiftEvents.js";
import {RiverFurnaceDefense} from "./RiverFurnaceDefense.js";
import {RiverWardTrial,trialWard} from "./RiverWardTrial.js";
import {RiverEscort} from "./RiverEscort.js";
import {RiverSeamBreak,seamSite} from "./RiverSeamBreak.js";
import {baimanFeedbackSeconds,baimanGatherSeconds,baimanFinishInfo} from "./BaimanSwarm.js";
import {seaFeedbackSeconds,seaGatherSeconds,eastSeaFinishInfo} from "./EastSeaVoyage.js";
import {finaleFeedbackSeconds,finaleGatherSeconds,northSeaFinishInfo} from "./NorthSeaFinale.js";
import {palaceFeedbackSeconds,palaceGatherSeconds,palaceFinishInfo} from "./IllusionPalace.js";
import {breathFeedbackSeconds,coldLightGatherSeconds} from "./ColdDrake.js";

export function completedCount(value, total) {
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= total ? n : 0;
}

export class MangcangBattle {
  constructor(config, completed = 0, now = Date.now) {
    this.config = config;
    this.completed = completedCount(completed, config.stages.length);
    this.roster=new RoomRoster(now);
    this.members=this.roster.members;
    this.host = "领剑人";
    this.profiles = new Map([[this.host,newCultivator(this.host)]]);
    this.boons=[];
    this.giftClock=0;
    this.giftAt=0;
    this.nextLiveTiming=null;
    this.liveCastSerial=0;
    this.liveOrderSerial=0;
    this.prepare(Math.min(this.completed, config.stages.length - 1));
    if (this.completed === config.stages.length) this.phase = "book";
  }
  get stage() { return this.config.stages[this.index]; }
  get rules() { return floorRules(this.index+1); }
  get leader(){return this.profiles.get(this.host);}
  get furnaceCast(){return this.liveCast?.move.furnace!==undefined?this.liveCast:null;}
  get wardCast(){return this.liveCast?.move.wardTrial?this.liveCast:null;}
  get escortCast(){return this.liveCast?.move.escort?this.liveCast:null;}
  get seamCast(){return this.liveCast?.move.seamBreak?this.liveCast:null;}
  get roomGuardCast(){return this.furnaceCast||this.wardCast||this.escortCast||this.seamCast;}
  get riverStage(){return this.stage.river===true;}
  get sceneRegion(){return this.riverStage?2:this.rules.realm;}
  get coldFinishReady(){return this.coldDrake?.readyAt!=null && this.time>=this.coldDrake.readyAt;}
  get baimanEncounter(){return Boolean(this.baimanSwarm || this.greenPatriarch);}
  get baimanFinishReady(){return this.baimanEncounter && this.baimanLockAt!==null && this.time>=this.baimanLockAt;}
  get eastSeaFinishReady(){return Boolean(this.eastSeaKind) && this.eastSeaLockAt!==null && this.time>=this.eastSeaLockAt;}
  get northSeaFinishReady(){return Boolean(this.northSeaKind) && this.northSeaLockAt!==null && this.time>=this.northSeaLockAt;}
  get palaceFinishReady(){return Boolean(this.palaceKind) && this.palaceLockAt!==null && this.time>=this.palaceLockAt;}
  get coldBreathCast(){return this.coldDrake && this.phase==="fight"?this.liveCast:null;}
  get attackCaster(){return this.stage.eliteCaptain?this.foes.find(f=>f.captain):this.foes[0];}
  stacks(id){return this.boons.filter(b=>b===id).length;}
  get sand() { return this.config.stages.slice(0,this.completed).reduce((sum,s)=>sum+s.reward,0); }
  get escortX() { return this.index === 1 ? -9 + this.crossing * 18 : 0; }

  prepare(index) {
    this.roster.boundary();
    this.cast=null;
    this.liveTiming=null;
    this.liveCast=null;
    this.liveVerdict=null;
    this.pendingFinisher=false;
    this.lockedRoster=null;
    this.attemptId=null;
    this.index = index;
    this.furnaces=this.stage.furnaceDefense?new RiverFurnaceDefense():
      this.stage.furnacePractice?new RiverFurnaceDefense({practice:true}):null;
    this.wardTrial=this.stage.wardTrial?new RiverWardTrial():null;
    this.escort=this.stage.riverEscort?new RiverEscort():null;
    this.seamBreak=this.stage.seamBreak?new RiverSeamBreak():null;
    this.coldDrake=this.stage.coldDrake?{readyAt:null}:null;
    this.baimanSwarm=Boolean(this.stage.baimanSwarm);
    this.greenPatriarch=Boolean(this.stage.greenPatriarch);
    this.baimanLockAt=null;
    this.eastSeaKind=this.stage.eastSeaKind||null;
    this.eastSeaLockAt=null;
    this.northSeaKind=this.stage.northSeaKind||null;
    this.northSeaLockAt=null;
    this.palaceKind=this.stage.palaceKind||null;
    this.palaceLockAt=null;
    this.phase = "ready";
    this.hp = 100;
    this.spawned = 0;
    this.crossing = 0;
    this.time = 0;
    this.lastWound=-Infinity;this.enemyImpact=null;
    this.nextSpawn = 0;
    this.nextStrike = .7;
    this.relicReady=new Map();this.antidote=false;
    this.sealReady=new Map();this.castNotice="";this.castUntil=0;
    this.nextSlam = index === 2 ? 4 : 5;
    this.warning = 0;
    this.shield = this.stacks("玉壁")*24;
    this.choices=[];
    this.trial=null;
    this.guardAt=this.focusAt=0;
    this.focusUntil = 0;
    this.finisher = 0;
    this.shots = [];
    this.foes = [];
    this.notice = this.stage.objective;
  }

  advance() {
    if (this.phase === "ready") {
      const missing=requirement(this.leader,this.rules);
      if(missing){
        this.trial=trialFor(this.leader,this.rules);
        this.notice=missing;
        if(!this.trial)return;
        if(this.trial.item && (this.leader.bag[this.trial.item]||0)<this.trial.cost)return;
        this.phase="trial";this.trialClock=2;this.strikes=0;this.guarded=false;
        this.liveTiming=this.nextLiveTiming;
        if(this.liveTiming)this.openTrialCast();
        return;
      }
      this.roster.boundary();
      this.liveTiming=this.nextLiveTiming;
      if(this.liveTiming)this.nextSlam=Math.max(this.nextSlam,(this.liveTiming.preview+enemyWindupMs)/1000);
      if(this.furnaces){
        this.furnaces.start(this.liveTiming);
        this.nextSlam=this.furnaces.enemyImpactAt();
      }
      if(this.seamBreak){
        this.seamBreak.start(this.liveTiming);
        this.nextSlam=this.seamBreak.enemyImpactAt();
      }
      this.shield=this.stacks("玉壁")*24;this.phase="fight";
    }
    else if (this.phase === "failed") this.prepare(this.index);
    else if (this.phase === "won" && this.choices.length) return;
    else if (this.phase === "won" && this.index < this.config.stages.length - 1) this.prepare(this.index + 1);
    else if (this.phase === "won") this.phase = "book";
    else if (this.phase === "book") this.prepare(0);
  }

  nameOf(key){return this.roster.get(key)?.name||this.profiles.get(key)?.name||key;}

  presence(key,name,state){
    const reply=this.roster.presence(key,name,state);
    if(state==="leave" && this.phase==="ready")this.roster.boundary();
    return reply?name+" · "+reply:"请先发 1 入阵";
  }

  configureLive(enabled,preview,grace){
    this.nextLiveTiming=enabled?{
      preview:Number.isFinite(preview)?Math.round(Math.min(5000,Math.max(1000,preview))):defaultLiveTiming.preview,
      grace:Number.isFinite(grace)?Math.round(Math.min(1500,Math.max(0,grace))):defaultLiveTiming.grace
    }:null;
  }

  castAudience(move){
    const eligible=new Set([this.host,...this.roster.list().filter(entry=>
      !entry.left && !this.roster.pending.has(entry.key)).map(entry=>entry.key)]);
    const qualified=new Set([...eligible].filter(key=>{
      const profile=this.profiles.get(key);
      return !move.tech || (profile?.bag[move.tech] && Object.values(profile.equipped).includes(move.tech));
    }));
    return {eligible,qualified};
  }

  openCast(move){
    this.cast??={...this.castAudience(move),until:this.nextSlam,credited:new Set(),broken:false};
    return this.cast;
  }

  captureLiveOrder(name,action,key){
    if((!this.liveTiming && !this.roomGuardCast) || !["fight","trial"].includes(this.phase) || this.finisher)return null;
    const cast=this.liveCast;
    if(!cast || action!==cast.move.action)return null;
    if(key!==this.host && !this.roster.inBattle(key))return "先发 1 入阵或恢复席位";
    const result=cast.submit({key,name,action,receivedAt:milliseconds(this.time),sequence:++this.liveOrderSerial});
    if(result==="next")return "已入阵 · 下一次起手可破招";
    if(result==="technique")return counterHint(cast.move);
    if(result==="duplicate")return name+"本招指令已提交 · 等待裁决";
    if(result==="queued")return name+"已提交 · 等待裁决";
    return null;
  }

  counterImpact(caster,progress){
    this.enemyImpact={at:this.time,kind:"counter",progress,sourceId:caster?.id,x:caster?.x,z:caster?.z};
    this.warning=0;
  }

  foeFloor(foe){return foe.boss?18:foe===this.liveCast?.source?1:0;}

  stepLiveCast(caster){
    const timing=this.liveTiming,now=milliseconds(this.time);
    if(!this.liveCast){
      if(this.index===0 || (this.stage.foe && !caster))return;
      if(caster?.boss && caster.hp<=18 && this.time<this.focusUntil)return;
      const impact=milliseconds(this.nextSlam);
      if(now<impact-enemyWindupMs-timing.preview)return;
      const move=this.stage.foe||{action:"护法",attack:this.index===2?"山魈回扑":"追兽扑猿"};
      this.liveCast=this.liveWindow(move,impact,enemyWindupMs,caster);
    }

    const cast=this.liveCast;
    this.warning=now<cast.windup?0:Math.max(.01,(cast.impact-now)/1000);
    const closed=cast.seal(now);
    if(!closed)return;

    this.liveCast=null;
    const [winner,...assists]=closed.orders;
    let text;
    if(winner){
      for(const order of closed.orders){
        this.creditCastOrder(order);
      }
      this.counterImpact(cast.source,.99);
      const helps=assists.length===1?" · "+assists[0].name+"协破":
        assists.length>1?" · "+assists.length+" 人协破":"";
      text=winner.name+"破去「"+cast.move.attack+"」"+helps;
    }else{
      this.enemyStrike(cast.source);
      text=cast.move.attack+" · 截止，敌招命中";
    }
    this.liveVerdict={until:this.time+1.5,action:cast.move.action,text,castId:closed.castId};
    const cadence=this.index<3?(this.index===2?4.5:6):this.rules.cadence;
    const surge=!winner && this.stage.foe?.family==="催潮"?.6:0;
    const spacing=Math.max(cadence-surge,(timing.preview+enemyWindupMs+1)/1000);
    this.nextSlam=this.time+spacing+cast.followupDelay;
  }

  liveWindow(move,impact,windupMs,source,timing=this.liveTiming){
    const id=(this.attemptId||"local")+":cast-"+(++this.liveCastSerial);
    return new LiveCast({id,move,source,impact,windupMs,timing,...this.castAudience(move)});
  }

  creditCastOrder(order){
    const entry=this.members.get(order.key)||this.roster.support.get(order.key);
    if(entry)entry.contributions++;
  }

  foeSlowed(foe){
    return this.time<(foe.slowUntil||0) || this.wardTrial?.slows(foe,this.time);
  }

  stepEscort(){
    const escort=this.escort;
    let cast=this.escortCast;
    if(!cast){
      const next=escort.travel(this.time,this.liveTiming);
      if(escort.crossed){
        const warningMs=(this.liveTiming?.preview||0)+enemyWindupMs;
        this.nextSlam=Math.max(this.nextSlam,(milliseconds(this.time)+warningMs+1)/1000);
      }
      if(!next)return;
      cast=this.liveWindow(next.move,next.impact,enemyWindupMs,null,next.timing);
      this.liveCast=cast;
    }
    const closed=cast.seal(milliseconds(this.time));
    if(!closed)return;
    this.liveCast=null;
    for(const order of closed.orders)this.creditCastOrder(order);
    const guarded=closed.orders.length>0;
    escort.settle(this.time,guarded);
    if(!guarded)this.hurt(this.rules.hit);
  }

  stepWardTrial(){
    const ward=this.wardTrial;
    let cast=this.wardCast;
    if(!cast){
      const next=ward.open(this.time,this.foes,this.liveTiming);
      if(!next)return;
      cast=this.liveWindow(next.move,next.impact,enemyWindupMs,null,next.timing);
      this.liveCast=cast;
    }
    const closed=cast.seal(milliseconds(this.time));
    if(!closed)return;
    this.liveCast=null;
    for(const order of closed.orders)this.creditCastOrder(order);
    ward.settle(this.time,closed.orders.length>0);
    const windup=(this.liveTiming?.preview||0)+enemyWindupMs;
    this.nextSlam=Math.max(this.nextSlam,(milliseconds(this.time)+windup+1)/1000);
  }

  stepFurnaces(){
    const furnaces=this.furnaces;
    let cast=this.furnaceCast;
    if(!cast){
      const next=furnaces.open(this.time);
      if(!next)return;
      cast=this.liveWindow(next.move,next.impact,enemyWindupMs,null,next.timing);
      this.liveCast=cast;
    }
    const closed=cast.seal(milliseconds(this.time));
    if(!closed)return;
    this.liveCast=null;
    for(const order of closed.orders){
      this.creditCastOrder(order);
    }
    const guarded=closed.orders.length>0;
    const damage=furnaces.practice && !guarded?this.hurt(this.rules.hit):0;
    furnaces.settle(this.time,guarded,damage);
    if(this.phase==="failed"){
      this.notice="左炉余波冲垮防线 · 可原关重试";
      return;
    }
    if(furnaces.failed){
      this.phase="failed";
      this.boons=[];
      this.notice=furnaces.last.text+" · 两炉已灭，可原关重试";
    }
  }

  stepSeamBreak(){
    const seam=this.seamBreak;
    let cast=this.seamCast;
    if(!cast){
      const next=seam.open(this.time);
      if(!next)return;
      cast=this.liveWindow(next.move,next.impact,enemyWindupMs,null,next.timing);
      this.liveCast=cast;
    }
    const closed=cast.seal(milliseconds(this.time));
    if(!closed)return;
    this.liveCast=null;
    const [winner,...assists]=closed.orders;
    if(winner){
      for(const order of closed.orders)this.creditCastOrder(order);
      this.counterImpact(seamSite,.99);
      const helps=assists.length===1?" · "+assists[0].name+"协破":
        assists.length>1?" · "+assists.length+" 人协破":"";
      seam.settle(this.time,true,winner.name);
      this.castNotice=seam.last.text+helps;
      this.castUntil=this.time+1.8;
    }else{
      const damage=this.hurt(this.rules.hit);
      seam.settle(this.time,false,"",damage);
      if(this.phase==="failed"){
        this.notice="炉缝寒气冲垮防线 · 可原关重试";
        return;
      }
    }
    const windup=(this.liveTiming?.preview||0)+enemyWindupMs;
    this.nextSlam=Math.max(this.nextSlam,(milliseconds(this.time)+windup+1)/1000);
  }

  openTrialCast(){
    const move={action:"护法",attack:"第 "+(this.strikes+1)+" 重天雷"};
    this.liveCast=this.liveWindow(move,milliseconds(this.time)+this.liveTiming.preview+1000,1000);
  }

  endTrialStrike(guarded){
    if(!guarded){
      this.phase="failed";this.boons=[];
      this.notice="第 "+(this.strikes+1)+" 重渡劫中断，可重新护雷。本次未扣丹药";
      return;
    }
    this.strikes++;this.guarded=false;this.trialClock=2;
    if(this.strikes===this.trial.beats)this.phase="promoting";
  }

  tickTrial(dt){
    if(!this.liveTiming){
      this.trialClock-=dt;
      if(this.trialClock<=0)this.endTrialStrike(this.guarded);
      return;
    }
    this.time+=dt;
    if(!this.liveCast)this.openTrialCast();
    const now=milliseconds(this.time),cast=this.liveCast;
    this.trialClock=Math.max(0,(cast.impact-now)/1000);
    const closed=cast.seal(now);
    if(!closed)return;
    this.liveCast=null;
    const [guard]=closed.orders;
    this.liveVerdict={until:this.time+1.5,action:"护法",castId:cast.id,
      text:guard?guard.name+"护住"+cast.move.attack:cast.move.attack+" · 截止，无有效护法"};
    this.endTrialStrike(!!guard);
  }

  enemyStrike(caster){
    const healthBeforeImpact=this.hp;
    this.enemyImpact={at:this.time,kind:"hit",shielded:this.shield>0,sourceId:caster?.id,x:caster?.x,z:caster?.z};
    const impact=this.index<3?(this.index===2?24:16):this.rules.hit;
    const family=this.stage.foe?.family;
    if(family==="压阵")this.shield=Math.max(0,this.shield-8);
    if(family==="封剑")this.nextStrike=Math.max(this.time,this.nextStrike)+.8;
    if(family==="护身" && caster){
      const hp=caster.hp;
      caster.hp=Math.min(this.stage.health,hp+this.rules.reference);
      this.enemyImpact.healed=caster.hp-hp;
    }
    const damage=this.antidote?impact/2:impact+(family==="毒煞"?8:0);
    if(family==="连击"){this.hurt(damage/2);if(this.hp)this.hurt(damage/2);}
    else this.hurt(damage);
    this.enemyImpact.hpLost=healthBeforeImpact-this.hp;
    this.antidote=false;
    this.warning=0;
  }

  gatherColdLight(){
    if(this.coldDrake.readyAt!==null || this.liveCast || this.warning>0)return;
    if(this.enemyImpact && this.time-this.enemyImpact.at<breathFeedbackSeconds)return;
    this.cast=null;
    this.focusUntil=0;
    this.coldDrake.readyAt=this.time+coldLightGatherSeconds;
  }

  gatherBaimanLock(){
    if(!this.baimanEncounter || this.baimanLockAt!==null || this.liveCast || this.warning>0)return;
    if(this.enemyImpact && this.time-this.enemyImpact.at<baimanFeedbackSeconds)return;
    this.cast=null;
    this.focusUntil=0;
    this.baimanLockAt=this.time+baimanGatherSeconds;
  }

  gatherEastSeaLock(){
    if(!this.eastSeaKind || this.eastSeaLockAt!==null || this.liveCast || this.warning>0)return;
    if(this.enemyImpact && this.time-this.enemyImpact.at<seaFeedbackSeconds)return;
    this.cast=null;
    this.focusUntil=0;
    this.eastSeaLockAt=this.time+seaGatherSeconds;
  }

  gatherNorthSeaLock(){
    if(!this.northSeaKind || this.northSeaLockAt!==null || this.liveCast || this.warning>0)return;
    if(this.enemyImpact && this.time-this.enemyImpact.at<finaleFeedbackSeconds)return;
    this.cast=null;
    this.focusUntil=0;
    this.northSeaLockAt=this.time+finaleGatherSeconds;
  }

  gatherPalaceLock(){
    if(!this.palaceKind || this.palaceLockAt!==null || this.liveCast || this.warning>0)return;
    if(this.enemyImpact && this.time-this.enemyImpact.at<palaceFeedbackSeconds)return;
    this.cast=null;
    this.focusUntil=0;
    this.palaceLockAt=this.time+palaceGatherSeconds;
  }

  beginFinisher(){
    this.lockRoster();
    this.finisher=this.time+1.6;
    this.warning=0;
    this.notice=this.index===2?"山魈回身，英琼从侧后祭出紫郢！":
      this.coldDrake?"寒光锁住螭影，众剑合击！":
      this.baimanEncounter?baimanFinishInfo(this).finisherNotice:
      this.eastSeaKind?eastSeaFinishInfo(this).finisherNotice:
      this.palaceKind?palaceFinishInfo(this).finisherNotice:
      this.northSeaKind?northSeaFinishInfo(this).finisherNotice:
      this.index===824?"紫青双剑收势，试剑功成。":"众剑合击，"+this.stage.name+"败阵！";
  }

  lockRoster(){
    this.lockedRoster??=[{key:this.host,name:this.host,role:"领剑人",eligible:true},...this.roster.participants()];
  }

  command(rawName, rawAction, key, liveChecked=false) {
    const name = String(rawName || "同道").trim().slice(0,12) || "同道";
    const action = rawAction.trim();
    key??=name;
    const active=this.roster.inBattle(key);
    if(this.phase==="trial" && action==="护法" && (key===this.host || active)){
      if(this.liveTiming){
        return (!liveChecked && this.captureLiveOrder(name,action,key)) || "本重护法窗口未开放";
      }
      if(this.trialClock<=1){this.guarded=true;return "已护住本重天雷";}
      return "雷尚未落，余一秒时护法";
    }
    if(isJoin(action)){
      if(key===this.host)return name+"已在阵中";
      const waiting=this.finisher>0 || !["fight","ready"].includes(this.phase);
      if(!this.liveTiming && this.phase==="fight" && this.warning>0 && this.stage.foe)this.openCast(this.stage.foe);
      if(!this.profiles.has(key))this.profiles.set(key,newCultivator(name));
      const before=this.roster.get(key);
      const already=before && !before.left && before.offlineAt===null;
      const seat=this.roster.join(key,name,waiting);
      if(already)return name+"已登记 · "+seat;
      if(seat.startsWith("剑位"))return name+"御剑入阵 · "+seat;
      if(seat.startsWith("援阵"))return name+"加入"+seat+" · 可发「护法」「集火」";
      return name+"已登记 · "+seat;
    }
    if(this.phase==="trial")return action==="护法"?"先发 1 入阵或恢复席位":"渡劫中只接受「护法」";
    if(this.finisher || !["fight","ready"].includes(this.phase))return "此战已结，可发 1 登记下一战";
    if(key!==this.host && this.roster.pending.has(key))return "已登记，下一战可施招";
    if(this.phase!=="fight")return "开战后可施招";
    if(key!==this.host && !active)return "先发 1 入阵或恢复席位";
    const move=this.stage.foe,profile=this.profiles.get(key);
    if((this.liveTiming || this.roomGuardCast) && !liveChecked){
      const reply=this.captureLiveOrder(name,action,key);
      if(reply)return reply;
    }
    let missing=this.liveVerdict?.action===action && this.time<this.liveVerdict.until?" · 上一招已截止":"";
    if(!this.liveTiming && move && action===move.action){
      const cast=this.warning>0?this.openCast(move):this.cast;
      if(cast && this.time<cast.until){
        if(!cast.eligible.has(key))return "已入阵 · 下一次起手可破招";
        if(cast.qualified.has(key)){
          if(cast.credited.has(key))return name+"本招贡献已记录";
          cast.credited.add(key);
          if(active)active.contributions++;
          if(cast.broken)return name+"协破「"+move.attack+"」";
          cast.broken=true;
          const caster=this.attackCaster;
          this.counterImpact(caster,Math.max(0,1-this.warning/1.6));
          this.nextSlam=this.time+this.rules.cadence;
          this.castNotice=name+"破去「"+move.attack+"」";this.castUntil=this.time+1.5;
          return this.castNotice;
        }
        if(cast.broken)return "招式已破 · "+counterHint(move);
        if(active || this.coldDrake || this.riverStage)missing=" · "+counterHint(move);
      }
    }
    if(action==="小心心")return "请从礼物回放发送援礼";
    if(action==="护法"){
      if(this.time<this.guardAt)return "护法尚在调息"+missing;
      const hpBefore=this.hp,shieldBefore=this.shield;
      this.guardAt=this.time+(profile.equipped.manual==="manual1"?3.5:4);
      this.shield=Math.max(this.shield,20+stats(profile).ward);
      this.hp=Math.min(100,this.hp+7*this.stacks("养元"));
      const effective=this.hp>hpBefore || this.shield>shieldBefore;
      if(active && effective){
        active.guards++;
        active.contributions++;
      }
      return name+(effective?"为队伍架起护盾":"当前护盾与气血未变")+missing;
    }
    if (action === "集火") {
      if (!this.foes.length) return "等待敌人现身";
      if(this.coldDrake && this.attackCaster?.hp<=18){
        if(!this.coldFinishReady)return "等待寒光锁住螭影，再发「集火」收尾";
        if(active)active.contributions++;
        this.beginFinisher();
        return name+"集火收尾 · 众剑合击";
      }
      if(this.baimanEncounter && this.attackCaster?.hp<=18){
        if(!this.baimanFinishReady)return "等待分光收拢，再发「集火」收尾";
        if(active)active.contributions++;
        this.beginFinisher();
        return name+baimanFinishInfo(this).prompt+" · 众剑合击";
      }
      if(this.eastSeaKind && this.attackCaster?.hp<=18){
        if(!this.eastSeaFinishReady)return "等待镇海锁潮，再发「集火」收尾";
        if(active)active.contributions++;
        this.beginFinisher();
        return name+eastSeaFinishInfo(this).prompt+" · 众剑合击";
      }
      if(this.northSeaKind && this.attackCaster?.hp<=18){
        if(!this.northSeaFinishReady)return "等待终劫势成，再发「集火」收尾";
        if(active)active.contributions++;
        this.beginFinisher();
        return name+northSeaFinishInfo(this).prompt+" · 众剑合击";
      }
      if(this.palaceKind && this.attackCaster?.hp<=18){
        if(!this.palaceFinishReady)return "等待阵眼显现，再发「集火」收尾";
        if(active)active.contributions++;
        this.beginFinisher();
        return name+palaceFinishInfo(this).prompt+" · 众剑合击";
      }
      if (this.time < this.focusAt) return "集火尚在调息"+missing;
      this.focusAt = this.time + 3;
      this.focusUntil = this.time + 2.5;
      if(active)active.contributions++;
      return name+"号令集火"+missing;
    }
    return "可发送 1、护法、集火";
  }

  giftEligibility(key){
    if(this.phase!=="fight" || this.finisher)return "outside";
    if(key!==this.host && !this.roster.inBattle(key))return "unseated";
    return "eligible";
  }

  applyGift(key){
    const eligibility=this.giftEligibility(key);
    if(eligibility!=="eligible")return {status:eligibility};
    const hp=Math.min(100,this.hp+giftAid.health);
    const shield=Math.max(this.shield,giftAid.shield+stats(this.profiles.get(key)).ward);
    if(this.giftClock<this.giftAt)return {status:"cooldown",remaining:this.giftAt-this.giftClock};
    if(hp===this.hp && shield===this.shield)return {status:"full"};
    const outcome={status:"aid",healed:hp-this.hp,shield:shield-this.shield};
    this.hp=hp;this.shield=shield;this.giftAt=this.giftClock+giftAid.cooldown;
    return outcome;
  }

  hurt(amount) {
    amount=Math.ceil(amount*Math.pow(.88,this.stacks("护脉")));
    const absorbed = Math.min(this.shield,amount);
    if(amount>absorbed)this.lastWound=this.time;
    this.shield -= absorbed;
    this.hp = Math.max(0,this.hp-amount+absorbed);
    if (!this.hp) {
      this.phase="failed";this.boons=[];this.liveCast=null;this.warning=0;
      this.notice="防线失守，本轮奇遇消散，修为与行囊保留";
    }
  }

  spawn() {
    const id = this.spawned++;
    const captain=this.stage.eliteCaptain && id===0;
    this.foes.push({id,captain,x:this.rules.boss ? 0 : [-6,5,-2,7,1,-5,3][id%7],
      z:this.rules.boss || captain ? -5 : -17, hp:this.stage.health, boss:this.rules.boss});
    this.nextSpawn = this.time + this.stage.spawnInterval;
  }

  win() {
    this.lockRoster();
    this.phase="won";
    const first = this.index >= this.completed;
    this.completed = Math.max(this.completed,this.index+1);
    this.choices=this.index+1<this.config.stages.length?draft():[];
    this.notice = first ? "首通 · 砺剑砂 +"+this.stage.reward : "重游告捷";
  }
  choose(id){
    if(this.phase!=="won" || !this.choices.includes(id))return false;
    if(this.boons.length===6)this.boons.shift();
    this.boons.push(id);this.choices=[];return true;
  }

  tick(dt) {
    this.giftClock+=dt;
    if(this.phase==="trial"){
      this.tickTrial(dt);
      return;
    }
    if (this.phase !== "fight") return;
    this.time += dt;
    this.shots = this.shots.filter(s=>this.time-s.at<.45);
    if (this.finisher > 0) {
      if (this.time >= this.finisher) this.win();
      return;
    }
    if (this.spawned<this.stage.foes && this.time>=this.nextSpawn) this.spawn();
    if (this.index===1) this.crossing=Math.min(1,this.time/this.stage.crossingTime);
    for (const foe of this.foes) {
      if(!foe.boss && !foe.captain)foe.z+=dt*1.8*(this.foeSlowed(foe)?trialWard.speed:1);
      if (foe.z>=5) {
        if(foe===this.liveCast?.source){foe.z=4.99;continue;}
        foe.hp=0;
        this.hurt(this.index<3?19:this.rules.hit+7);
        if (this.phase==="failed") return;
      }
    }
    this.foes=this.foes.filter(f=>f.hp>0);
    const caster=this.attackCaster;
    const coldStaggered=this.coldDrake && caster?.hp<=18;
    const baimanStaggered=this.baimanEncounter && caster?.hp<=18;
    const eastSeaStaggered=Boolean(this.eastSeaKind) && caster?.hp<=18;
    const northSeaStaggered=Boolean(this.northSeaKind) && caster?.hp<=18;
    const palaceStaggered=Boolean(this.palaceKind) && caster?.hp<=18;
    if(coldStaggered && !this.liveCast && !this.warning){
      this.gatherColdLight();
      return;
    }
    if(baimanStaggered && !this.liveCast && !this.warning){
      this.gatherBaimanLock();
      return;
    }
    if(eastSeaStaggered && !this.liveCast && !this.warning){
      this.gatherEastSeaLock();
      return;
    }
    if(northSeaStaggered && !this.liveCast && !this.warning){
      this.gatherNorthSeaLock();
      return;
    }
    if(palaceStaggered && !this.liveCast && !this.warning){
      this.gatherPalaceLock();
      return;
    }
    if(this.escort && !this.escort.crossed){
      this.stepEscort();
      if(this.phase==="failed")return;
    }else if(this.seamBreak && !this.seamBreak.done){
      this.stepSeamBreak();
      if(this.phase==="failed")return;
    }else if(this.furnaces && !this.furnaces.passed){
      this.stepFurnaces();
      if(this.phase==="failed")return;
    }else if(this.wardTrial && ["waiting","warning"].includes(this.wardTrial.state)){
      this.stepWardTrial();
    }else if(this.liveTiming){
      this.stepLiveCast(caster);
      if(this.phase==="failed")return;
      if(!this.liveCast && this.pendingFinisher){
        this.pendingFinisher=false;
        if(caster?.boss && caster.hp<=18){this.beginFinisher();return;}
      }
    }else{
      if(this.stage.foe && !caster){this.warning=0;this.cast=null;}
      if(this.cast && this.time>=this.cast.until)this.cast=null;
      if(this.index>0 && (!this.stage.foe || caster) && this.time>=this.nextSlam-1.6){
        this.warning=Math.max(.01,this.nextSlam-this.time);
        if(this.stage.foe && this.time<this.nextSlam)this.openCast(this.stage.foe).until=this.nextSlam;
        if(this.time>=this.nextSlam){
          this.cast=null;
          this.enemyStrike(caster);
          this.nextSlam=this.time+(this.index<3?(this.index===2?4.5:6):this.rules.cadence)-(this.stage.foe?.family==="催潮"?.6:0);
          if(this.phase==="failed")return;
        }
      }
    }
    if(coldStaggered){
      this.gatherColdLight();
      return;
    }
    if(baimanStaggered){
      this.gatherBaimanLock();
      return;
    }
    if(eastSeaStaggered){
      this.gatherEastSeaLock();
      return;
    }
    if(northSeaStaggered){
      this.gatherNorthSeaLock();
      return;
    }
    if(palaceStaggered){
      this.gatherPalaceLock();
      return;
    }
    if (this.time>=this.nextStrike && this.foes.length) {
      this.nextStrike=this.time+.95*Math.pow(.86,this.stacks("流光"));
      const target=this.foes[0];
      const focus=this.time<this.focusUntil;
      const shooters=[this.host,...[...this.members.values()].filter(entry=>!entry.left).map(entry=>entry.key)];
      const weapons=shooters.map(name=>this.profiles.get(name).equipped.weapon);
      const paired=focus && weapons.includes("S10_01") && weapons.includes("S10_02");
      for (const name of shooters) {
        const member=this.members.get(name);
        const seat=member?.seat??0;
        const floor=this.foeFloor(target);
        const profile=this.profiles.get(name),school=library[profile.equipped.weapon]?.school;
        const strength=stats(profile,focus).attack;
        const seal=activeSeal(profile);
        let extra=0;
        const manual=profile.equipped.manual;
        const relic=profile.equipped.treasure;
        if(relic && relicEffects[Number(relic.slice(8))] && this.time>=(this.relicReady.get(name)||0)){
          const [effect,n]=relicEffects[Number(relic.slice(8))];
          this.relicReady.set(name,this.time+10);
          if(effect==="heal")this.hp=Math.min(100,this.hp+n);
          if(effect==="ward")this.shield=Math.min(100,this.shield+n);
          if(effect==="delay"){
            if(this.liveCast && !this.roomGuardCast)this.liveCast.followupDelay+=n;
            else this.nextSlam+=n;
          }
          if(effect==="frost")this.foes.forEach(f=>f.slowUntil=this.time+n);
          if(effect==="strike" || effect==="sweep")extra+=strength*n/100;
          if(effect==="sweep")for(const f of this.foes.slice(1,3))f.hp=Math.max(this.foeFloor(f),f.hp-Math.round(strength*n/100));
          this.castNotice=name+"祭起"+library[relic].name;this.castUntil=this.time+1.5;
        }
        if(manual==="manual5")extra+=strength*.12;
        if(manual==="manual7" && this.warning>0)this.shield=Math.min(100,this.shield+3);
        if(manual==="manual0" && focus)extra+=strength*.1;
        if(manual==="manual3" && this.time-this.lastWound<=5)extra+=strength*.15;
        if(school==="仙" && focus)extra+=strength*.08;
        if((school==="邪" && this.foeSlowed(target)) || (school==="魔" && this.hp<50))extra+=strength*.12;
        if(seal && target.hp>floor && this.time>=(this.sealReady.get(name)||0)){
          extra+=strength*seal.percent/100*(school==="神"?1.08:1)*(school && routes[profile.equipped.seal]?.school===school?1.08:1);
          this.sealReady.set(name,this.time+seal.cd-(manual==="manual2"?2:manual==="manual6" && focus?3:0));
          if(manual==="manual4")this.hp=Math.min(100,this.hp+5);
          this.castNotice=name+"施展"+seal.name;this.castUntil=this.time+1.5;
          if(seal.frost)target.slowUntil=this.time+3;
          if(seal.ward)this.shield=Math.max(this.shield,18);
        }
        if(paired && ["S10_01","S10_02"].includes(profile.equipped.weapon)){
          extra+=strength*.6;this.castNotice="紫青双剑合璧";this.castUntil=this.time+1;
        }
        const damage=Math.min(Math.max(0,target.hp-floor),Math.round(extra+strength*(1+.18*this.stacks("锋鸣"))*(focus ? 1.8+.24*this.stacks("震雷") : 1)));
        target.hp-=damage;
        if(member)member.damage+=damage;
        this.shots.push({at:this.time,seat,targetId:target.id,x:target.x,z:target.z});
      }
      if (target.boss && target.hp<=18) {
        if(this.coldDrake)this.gatherColdLight();
        else if(this.baimanEncounter)this.gatherBaimanLock();
        else if(this.eastSeaKind)this.gatherEastSeaLock();
        else if(this.palaceKind)this.gatherPalaceLock();
        else if(this.northSeaKind)this.gatherNorthSeaLock();
        else if(focus){
          if(this.liveCast)this.pendingFinisher=true;
          else this.beginFinisher();
        }else this.notice="守势已破！发「集火」完成破阵";
      }
      this.foes=this.foes.filter(f=>f.hp>0);
    }
    if(!this.rules.boss && this.spawned===this.stage.foes && !this.foes.length &&
       (!this.furnaces || this.furnaces.passed) && (!this.escort || this.escort.crossed) &&
       (!this.seamBreak || this.seamBreak.done) && (this.index!==1 || this.crossing>=1)){
      if(this.wardCast)this.liveCast=null;
      if(!this.liveCast){
        this.wardTrial?.clear(this.time);
        this.win();
      }
    }
  }
}
