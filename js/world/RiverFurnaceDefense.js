import {enemyWindupMs,milliseconds} from "./LiveCast.js";

export const furnaceFloor=94;
export const furnacePracticeFloor=92;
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
  constructor({practice=false}={}){
    this.practice=practice;
    this.sites=practice?[furnaceSites[0]]:furnaceSites;
    this.required=practice?0:required;
    this.results=Array(this.sites.length).fill("waiting");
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
  get passed(){return this.current===this.sites.length && this.protected>=this.required;}
  get failed(){return !this.practice && this.current-this.protected>this.sites.length-this.required;}

  // Schedule only after the final furnace window is closed.
  enemyImpactAt(){
    return (this.nextAt+(this.sites.length-1)*this.spacing+this.duration+
      this.timing.preview+enemyWindupMs+1)/1000;
  }

  open(time){
    if(this.current>=this.sites.length || milliseconds(time)<this.nextAt)return null;
    const site=this.sites[this.current];
    const move={action:"护法",attack:this.practice?site.name+"试火":site.name+"告警",furnace:this.current};
    return {move,impact:this.nextAt+this.timing.preview+enemyWindupMs,timing:this.timing};
  }

  settle(time,guarded,damage=0){
    const index=this.current;
    const {name}=this.sites[index];
    this.current++;
    this.results[index]=guarded?"protected":"quenched";
    const text=guarded
      ? (this.practice?name+"试火已护住 · 第94关需连护三炉":name+"已护住")
      : (this.practice
          ? (damage>0?name+"试火熄灭 · 防线受伤 "+damage:name+"试火熄灭 · 护盾挡住余波")
          : name+"已熄灭");
    this.last={index,at:time,guarded,damage,text};
    this.nextAt+=this.spacing;
    return this.last.text;
  }
}
