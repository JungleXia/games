import {enemyWindupMs,milliseconds} from "./LiveCast.js";

export const furnaceFloor=94;
export const furnaceSites=Object.freeze([
  {name:"左炉",x:-5.1,z:-.7},
  {name:"中炉",x:0,z:-6.3},
  {name:"右炉",x:5.1,z:-.7}
]);

const firstOpen=850;
const spacing=6000;
const required=2;
const localTiming=Object.freeze({preview:0,grace:0});

export class RiverFurnaceDefense {
  constructor(){
    this.results=Array(furnaceSites.length).fill("waiting");
    this.current=0;
    this.last=null;
  }
  start(liveTiming){
    this.timing=liveTiming??localTiming;
    this.nextAt=firstOpen;
    this.duration=this.timing.preview+enemyWindupMs+this.timing.grace;
    this.spacing=Math.max(spacing,this.duration+1);
  }
  get protected(){return this.results.filter(status=>status==="protected").length;}
  get passed(){return this.current===furnaceSites.length && this.protected>=required;}
  get failed(){return this.current-this.protected>furnaceSites.length-required;}

  // Schedule only after the final furnace window is closed.
  enemyImpactAt(){
    return (this.nextAt+(furnaceSites.length-1)*this.spacing+this.duration+
      this.timing.preview+enemyWindupMs+1)/1000;
  }

  open(time){
    if(this.current>=furnaceSites.length || milliseconds(time)<this.nextAt)return null;
    const site=furnaceSites[this.current];
    const move={action:"护法",attack:site.name+"告警",furnace:this.current};
    return {move,impact:this.nextAt+this.timing.preview+enemyWindupMs,timing:this.timing};
  }

  settle(time,guarded){
    const index=this.current;
    const {name}=furnaceSites[index];
    this.current++;
    this.results[index]=guarded?"protected":"quenched";
    this.last={index,at:time,guarded,text:name+(guarded?"已护住":"已熄灭")};
    this.nextAt+=this.spacing;
    return this.last.text;
  }
}
