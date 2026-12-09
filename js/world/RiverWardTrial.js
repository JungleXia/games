import {enemyWindupMs,milliseconds} from "./LiveCast.js";

export const wardTrialFloor=98;
export const trialWard=Object.freeze({x:-1.5,z:-11.5,radiusX:7.5,radiusZ:5.3,seconds:5,speed:.65});
const localTiming=Object.freeze({preview:0,grace:0});
const move=Object.freeze({attack:"水怪入障",action:"护法",wardTrial:true});

export class RiverWardTrial {
  constructor(){
    this.state="waiting";
    this.activeUntil=0;
    this.demo=false;
  }

  contains(foe){
    if(foe.boss || foe.captain)return false;
    const x=(foe.x-trialWard.x)/trialWard.radiusX,z=(foe.z-trialWard.z)/trialWard.radiusZ;
    return x*x+z*z<=1;
  }

  open(time,foes,liveTiming){
    if(this.state!=="waiting" || !foes.some(foe=>this.contains(foe)))return null;
    this.state="warning";
    const timing=liveTiming??localTiming;
    return {move,timing,impact:milliseconds(time)+timing.preview+enemyWindupMs};
  }

  settle(time,success){
    this.state=success?"lit":"missed";
    if(success)this.activeUntil=time+trialWard.seconds;
  }

  slows(foe,time){return time<this.activeUntil && this.contains(foe);}

  clear(time){
    this.demo=this.state==="waiting" || this.state==="warning" || this.activeUntil>time;
    if(this.state==="warning")this.state="waiting";
  }
}
