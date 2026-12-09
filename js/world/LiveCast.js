export const enemyWindupMs=1600;
export const milliseconds=seconds=>Math.floor(seconds*1000+1e-7);
export const defaultLiveTiming=Object.freeze({preview:2000,grace:800});

export class LiveCast {
  constructor({id,move,source,impact,timing,eligible,qualified,windupMs=enemyWindupMs}){
    this.id=id;
    this.move=move;
    this.source=source;
    this.impact=impact;
    this.windup=impact-windupMs;
    this.opens=this.windup-timing.preview;
    this.closes=impact+timing.grace;
    this.eligible=eligible;
    this.qualified=qualified;
    this.orders=new Map();
    this.sealed=false;
    this.followupDelay=0;
  }

  // The local ingress stamps both fields before the UI's asynchronous order queue.
  submit(order){
    const {key,action,receivedAt,sequence}=order;
    if(this.sealed || action!==this.move.action || receivedAt<this.opens || receivedAt>=this.closes)return "outside";
    if(!this.eligible.has(key))return "next";
    if(!this.qualified.has(key))return "technique";
    const earlier=this.orders.get(key);
    if(!earlier || sequence<earlier.sequence)this.orders.set(key,order);
    return earlier?"duplicate":"queued";
  }

  view(now){
    if(this.sealed || now<this.opens || now>=this.closes)return null;
    if(now<this.windup)return {phase:"preview",remaining:this.windup-now,progress:(now-this.opens)/(this.windup-this.opens)};
    if(now<this.impact)return {phase:"windup",remaining:this.impact-now,progress:(now-this.windup)/(this.impact-this.windup)};
    return {phase:"grace",remaining:this.closes-now,progress:1};
  }

  seal(now){
    if(this.sealed || now<this.closes)return null;
    this.sealed=true;
    return {castId:this.id,orders:[...this.orders.values()].sort((a,b)=>a.sequence-b.sequence)};
  }
}
