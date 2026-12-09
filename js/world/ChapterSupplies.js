import {temper} from "./SwordLibrary.js";
const field=new Set(["firePaper","antidote","fungus","venomWine","springWine","wine"]);
export const fieldSupply=id=>field.has(id);
export function useSupply(p,id){
  if(!(p.bag[id]>0))return false;
  if(id==="crystal"){
    p.bag.iron=(p.bag.iron||0)+3;
    if(!temper(p)){p.bag.iron-=3;return false;}
  }else if(id==="fruit" || id==="wood"){
    const key=id==="fruit"?"fruitUses":"sheaths",limit=id==="fruit"?10:5;
    if((p[key]||0)>=limit)return false;
    p[key]=(p[key]||0)+1;
  }else if(["oar","sail","rudder"].includes(id)){
    if((p.ships||0)>=3 || !["oar","sail","rudder"].every(k=>p.bag[k]>0))return false;
    for(const k of ["oar","sail","rudder"])p.bag[k]--;
    p.ships=(p.ships||0)+1;return true;
  }else if(id==="boneStone")p.bone=p.bone==="剑骨"?"护骨":"剑骨";
  else if(id==="goldPill")p.xp+=120;
  else if(!field.has(id))return false;
  p.bag[id]--;return true;
}
export function fieldEffect(g,id){
  if(id==="firePaper"){for(const f of g.foes.slice(0,3))f.hp=Math.max(g.foeFloor(f),f.hp-24);g.foes=g.foes.filter(f=>f.hp>0);}
  if(id==="wine"){g.hp=Math.min(100,g.hp+12);g.shield=Math.max(g.shield,18);}
  if(id==="fungus")g.hp=Math.min(100,g.hp+35);
  if(id==="antidote")g.antidote=true;
  if(id==="springWine")g.focusUntil=Math.max(g.focusUntil,g.time)+4;
  if(id==="venomWine")for(const f of g.foes)f.slowUntil=Math.max(f.slowUntil||0,g.time+5);
}
