// The platform adapter supplies a stable event id, viewer id and display name.
export class RoomArrival {
  constructor(show,now=()=>performance.now()) {
    this.show=show;
    this.now=now;
    this.seen=new Map();
    this.recent=new Map();
    this.queue=[];
    this.extra=0;
    this.next=0;
  }
  receive(event) {
    if(typeof event?.id!=="string" || typeof event.viewerId!=="string" || typeof event.name!=="string")return false;
    const name=event.name.trim().slice(0,18),id=event.id.trim(),viewer=event.viewerId.trim();
    if(!name || !id || !viewer || id.length>200 || viewer.length>200)return false;
    const time=this.now();
    for(const [key,until] of this.seen)if(until<=time)this.seen.delete(key);
    for(const [key,until] of this.recent)if(until<=time)this.recent.delete(key);
    if(this.seen.has(id))return false;
    this.seen.set(id,time+120000);
    if(this.seen.size>2048)this.seen.delete(this.seen.keys().next().value);
    if(this.recent.has(viewer))return false;
    this.recent.set(viewer,time+10000);
    if(this.recent.size>2048)this.recent.delete(this.recent.keys().next().value);
    if(this.queue.length<3)this.queue.push(name);
    else this.extra++;
    this.tick();
    return true;
  }
  tick() {
    const time=this.now();
    if(!this.queue.length || time<this.next)return;
    const name=this.queue.shift(), others=this.queue.length ? 0 : this.extra;
    if(others)this.extra=0;
    this.next=time+2100;
    this.show(name,others);
  }
}
