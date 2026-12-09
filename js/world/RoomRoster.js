export const spectatorSeats=8;
export const isJoin=action=>["1","御剑入阵","入阵","加入"].includes(action);

export class RoomRoster {
  constructor(now=Date.now) {
    this.now=now;
    this.members=new Map();
    this.support=new Map();
    this.pending=new Map();
  }
  get(key){
    return this.pending.get(key)||this.members.get(key)||this.support.get(key);
  }
  list(){
    return [...new Map([...this.members,...this.support,...this.pending]).values()];
  }
  status(entry){
    if(entry.left)return "已离席";
    if(entry.seat)return "剑位 "+entry.seat;
    if(this.pending.has(entry.key))return "候下一战";
    const queue=[...this.support.values()].filter(p=>!p.left);
    return "援阵 "+(queue.indexOf(entry)+1)+" / "+queue.length;
  }
  expired(entry){
    return entry.offlineAt!==null && this.now()-entry.offlineAt>=60000;
  }
  inBattle(key){
    const entry=this.members.get(key)||this.support.get(key);
    return entry && !entry.left && entry.offlineAt===null ? entry : null;
  }
  seat(entry){
    const taken=new Set([...this.members.values()].map(p=>p.seat));
    for(let i=1;i<=spectatorSeats;i++){
      if(taken.has(i))continue;
      entry.seat=i;this.members.set(entry.key,entry);return;
    }
    this.support.set(entry.key,entry);
  }
  join(key,name,waiting){
    const known=this.get(key);
    if(known && !known.left && !this.expired(known)){
      known.name=name;known.offlineAt=null;
      return this.status(known);
    }
    if(known)known.left=true;
    const entry={key,name,seat:0,damage:0,guards:0,contributions:0,offlineAt:null,left:false};
    if(waiting || known)this.pending.set(key,entry);
    else this.seat(entry);
    return this.status(entry);
  }
  presence(key,name,state){
    const entry=this.get(key);
    if(!entry || entry.left)return "";
    if(state==="reconnect")return "已重连 · "+this.join(key,name,false);
    if(state==="disconnect"){
      entry.offlineAt??=this.now();
      return "已断线 · 保留席位 60 秒";
    }
    if(state==="leave"){
      entry.left=true;
      return "已离席 · 空位战间递补";
    }
    return "";
  }
  boundary(){
    for(const list of [this.members,this.support,this.pending]){
      for(const [key,entry] of list){
        if(entry.left || this.expired(entry))list.delete(key);
        else{
          entry.damage=0;
          entry.guards=0;
          entry.contributions=0;
        }
      }
    }
    for(const [key,entry] of this.support){
      if(this.members.size>=spectatorSeats)break;
      if(entry.offlineAt!==null)continue;
      this.support.delete(key);this.seat(entry);
    }
    for(const [key,entry] of this.pending){
      if(entry.offlineAt!==null)continue;
      this.pending.delete(key);this.seat(entry);
    }
  }
  participants(){
    const rows=(entries,role)=>[...entries.values()].map(({key,name,contributions,seat},i)=>({
      key,name,contributions,role,place:seat||i+1,eligible:!!seat || contributions>0
    }));
    return [...rows(this.members,"剑位"),...rows(this.support,"援阵")];
  }
}
