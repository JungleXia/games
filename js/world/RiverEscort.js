import {enemyWindupMs,milliseconds} from "./LiveCast.js";

export const riverEscortFloor=83;
export const escortStops=Object.freeze([
  {site:"浅滩",attack:"护虫过滩",progress:.23,travelMs:1000},
  {site:"冰纹",attack:"护虫避冰",progress:.52,travelMs:1300},
  {site:"石隙",attack:"护虫过缝",progress:.82,travelMs:1300}
]);
const exitTravelMs=700;
const localTiming=Object.freeze({preview:0,grace:0});

export class RiverEscort {
  constructor(){
    this.progress=0;
    this.crossed=false;
    this.stop=0;
    this.last=null;
    this.segmentAt=0;
  }

  travel(time,liveTiming){
    const stop=escortStops[this.stop];
    const from=escortStops[this.stop-1]?.progress??0;
    const to=stop?.progress??1;
    const now=milliseconds(time);
    const elapsed=now-this.segmentAt;
    const duration=stop?.travelMs??exitTravelMs;
    this.progress=elapsed>=duration?to:from+(to-from)*elapsed/duration;
    if(elapsed<duration)return null;
    if(!stop){
      this.crossed=true;
      return null;
    }
    const timing=liveTiming??localTiming;
    const move={action:"护法",attack:stop.attack,escort:true,stop:this.stop};
    return {move,impact:now+timing.preview+enemyWindupMs,timing};
  }

  settle(time,guarded){
    const index=this.stop++;
    const {site}=escortStops[index];
    this.segmentAt=milliseconds(time);
    this.last={index,at:time,guarded,text:site+(guarded?"已护住":"漏护 · 寒气冲阵")};
  }
}
