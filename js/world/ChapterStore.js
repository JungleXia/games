import {newCultivator,reward} from "./SwordCultivator.js";
import {accountGift,emptyGiftTotals,giftKeys,giftTotalsKey} from "./GiftEvents.js";

// Keep battle receipts, personal inventories and the room checkpoint in one transaction.
export class ChapterStore {
  static open() {
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open("shushan-mangcang",1);
      req.onupgradeneeded=()=>{
        for(const store of ["players","room","receipts"]) req.result.createObjectStore(store);
      };
      req.onsuccess=()=>resolve(new ChapterStore(req.result));
      req.onerror=()=>reject(req.error);
    });
  }
  constructor(db) { this.db=db; }
  read(store,key) {
    return new Promise((resolve,reject)=>{
      const req=this.db.transaction(store).objectStore(store).get(key);
      req.onsuccess=()=>resolve(req.result);
      req.onerror=()=>reject(req.error);
    });
  }
  async player(key,name) {
    const profile=await this.read("players",key)||newCultivator(name||key);
    if(name)profile.name=name;
    return profile;
  }
  players() {
    return new Promise((resolve,reject)=>{
      const tx=this.db.transaction("players"),store=tx.objectStore("players");
      const keys=store.getAllKeys(),entries=store.getAll();
      tx.oncomplete=()=>resolve(entries.result.map((p,i)=>[keys.result[i],p.name||keys.result[i]]));
      tx.onabort=()=>reject(tx.error);
    });
  }
  async latestReceipt(){
    const id=await this.read("room","latestReceipt");
    return id?this.read("receipts",id):null;
  }
  change(key,mutate,name=key) {
    return new Promise((resolve,reject)=>{
      const tx=this.db.transaction("players","readwrite");
      const store=tx.objectStore("players"),req=store.get(key);
      let result;
      req.onsuccess=()=>{
        const p=req.result||newCultivator(name);
        const applied=mutate(p);
        if(applied)store.put({...p,name},key);
        result={p:{...p,name},applied};
      };
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(tx.error);
    });
  }
  async giftTotals(){
    return await this.read("room",giftTotalsKey)||emptyGiftTotals;
  }
  recordGift(event){
    const keys=giftKeys(event);
    return new Promise((resolve,reject)=>{
      const tx=this.db.transaction("room","readwrite"),store=tx.objectStore("room");
      const totals=store.get(giftTotalsKey),prior=store.get(keys.receipt),basis=store.get(keys.basis);
      let result;
      basis.onsuccess=()=>{
        result=accountGift(event,totals.result||emptyGiftTotals,prior.result,basis.result);
        if(["repeat","unverified","other-mode"].includes(result.status))return;
        if(result.basis)store.put(result.basis,keys.basis);
        if(result.delta)store.put(result.totals,giftTotalsKey);
        store.put({id:event.id,name:event.name,delta:result.delta,attempt:event.attempt,
          delivery:event.delivery,status:result.status},keys.receipt);
      };
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(tx.error);
    });
  }
  settle(id,stage,roster) {
    const rows=roster.map(entry=>typeof entry==="string"?{key:entry,name:entry,eligible:true}:entry);
    const participants=[...new Map(rows.filter(entry=>entry.eligible).map(entry=>[entry.key,entry])).values()];
    if (!participants.length) throw new Error("战斗缺少参战者");
    return new Promise((resolve,reject)=>{
      const tx=this.db.transaction(["players","room","receipts"],"readwrite");
      const players=tx.objectStore("players"),room=tx.objectStore("room"),receipts=tx.objectStore("receipts");
      let result;
      const existing=receipts.get(id);
      existing.onsuccess=()=>{
        if(existing.result){result=existing.result;return;}
        const req=room.get("completed");
        req.onsuccess=()=>{
          const done=req.result||0;
          result={completed:Math.max(done,stage+1),stage:stage+1,participants:rows,awards:[]};
          room.put(result.completed,"completed");
          room.put(id,"latestReceipt");
          for(const {key,name} of participants){
            const entry=players.get(key);
            entry.onsuccess=()=>{
              const p=entry.result||newCultivator(name);
              result.awards.push({key,name,...reward(p,stage,stage>=done)});
              players.put({...p,name},key);
              if(result.awards.length===participants.length) receipts.put(result,id);
            };
          }
        };
      };
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(tx.error);
    });
  }
}
