import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {MangcangBattle} from "../js/world/MangcangBattle.js";
import {extendCampaign} from "../js/world/Expedition.js";
import {accountGift,emptyGiftTotals,giftKeys,parseGift} from "../js/world/GiftEvents.js";

const config=extendCampaign(JSON.parse(readFileSync(new URL("../Shushan/Assets/Resources/mangcang.json",import.meta.url),"utf8")));
const sample={session:"current-room",sender:"viewer:42",name:"松间客",sku:"heart",feed:"combo",
  mode:"cumulative",counter:"combo-01",id:"delivery-01",count:1,delivery:"live",attempt:"trial-01"};

function fakeLedger(){
  let totals=emptyGiftTotals;
  const rows=new Map();
  return input=>{
    const parsed=parseGift(input);
    if(!parsed.event)return parsed;
    const keys=giftKeys(parsed.event),receipt=JSON.stringify(keys.receipt),basis=JSON.stringify(keys.basis);
    const result=accountGift(parsed.event,totals,rows.get(receipt),rows.get(basis));
    totals=result.totals;
    if(result.basis)rows.set(basis,result.basis);
    if(!["unverified","repeat","other-mode"].includes(result.status))rows.set(receipt,{delta:result.delta});
    return result;
  };
}

test("连击累计1→3→2→3只记三件，混合逐件口径和重复回调不重计",()=>{
  const ledger=fakeLedger();
  const receipts=[1,3,2,3].map((count,i)=>ledger({...sample,id:"combo-"+i,count}));
  assert.deepEqual(receipts.map(receipt=>receipt.delta),[1,2,0,0]);
  assert.deepEqual(receipts.at(-1).totals,{received:3,reversed:0});
  assert.equal(ledger({...sample,id:"combo-1",count:3}).status,"repeat");
  assert.equal(ledger({...sample,id:"single-copy",mode:"single",count:3}).status,"other-mode");
  assert.equal(ledger({...sample,id:"foreign-feed",feed:"transaction",mode:"single"}).status,"other-mode");
  assert.equal(ledger({...sample,counter:"",id:"missing-counter"}).status,"unverified");
});

test("独立交易按原交易号去重，冲正按原回执的剩余数量",()=>{
  const ledger=fakeLedger();
  const event={...sample,feed:"transaction",mode:"single",counter:"trade-a"};
  assert.equal(ledger(event).delta,1);
  assert.equal(ledger({...event,id:"different-retry-id"}).delta,0);
  assert.equal(ledger({...event,id:"trade-b-delivery",counter:"trade-b"}).delta,1);
  const refund={...event,operation:"refund",id:"refund-a",sourceId:event.id};
  assert.deepEqual(ledger(refund).totals,{received:2,reversed:1});
  assert.equal(ledger(refund).status,"repeat");
  assert.equal(ledger({...refund,id:"second-refund"}).status,"unverified");
  assert.equal(ledger({...refund,id:"bad-batch",session:"other-session"}).status,"unverified");
});

function fight(){
  const game=new MangcangBattle(config,74);
  Object.assign(game.leader,{xp:1080,realm:1,thunderSeal:true});
  for(const key of ["a","b","c"])game.command(key,"1");
  game.advance();
  game.hp=50;
  return game;
}

test("同秒礼物共用调息，11.999秒仍调息，12.000秒再次援护",()=>{
  const game=fight();
  assert.deepEqual(game.applyGift("a"),{status:"aid",healed:8,shield:30});
  assert.equal(game.hp,58);
  assert.equal(game.applyGift("b").status,"cooldown");
  game.nextSlam=Infinity;game.nextStrike=Infinity;
  game.tick(11.999);
  assert.equal(game.applyGift("b").status,"cooldown");
  assert.equal(game.hp,58);
  game.tick(12-game.giftClock);
  assert.deepEqual(game.applyGift("c"),{status:"aid",healed:8,shield:0});
  assert.equal(game.hp,66);
});

test("满血满盾、未入阵、掉线、收尾和渡劫不会启动礼物调息",()=>{
  const game=fight();
  game.hp=100;game.shield=80;
  assert.equal(game.applyGift("a").status,"full");
  assert.equal(game.giftAt,0);
  game.hp=50;
  assert.equal(game.applyGift("路过").status,"unseated");
  game.presence("a","a","disconnect");
  assert.equal(game.applyGift("a").status,"unseated");
  game.finisher=1;
  assert.equal(game.applyGift("b").status,"outside");
  game.finisher=0;game.phase="trial";
  assert.equal(game.applyGift("c").status,"outside");
  assert.equal(game.giftAt,0);
  assert.equal(game.hp,50);
  assert.equal(game.shield,80);
  assert.ok(!game.guarded);
});

test("援阵者可受理礼物援护，但赠礼与弹幕礼物字样都不授予掉落资格",()=>{
  const game=new MangcangBattle(config,74);
  Object.assign(game.leader,{xp:1080,realm:1,thunderSeal:true});
  for(let i=0;i<8;i++)game.command("席位"+i,"1");
  game.command("援阵","1");
  game.advance();game.hp=50;
  assert.match(game.command("援阵","小心心"),/礼物回放/);
  assert.equal(game.hp,50);
  assert.equal(game.applyGift("援阵").status,"aid");
  game.win();
  assert.equal(game.lockedRoster.find(row=>row.key==="援阵").eligible,false);
  assert.equal(game.lockedRoster.find(row=>row.key==="援阵").contributions,0);
  assert.ok(!game.lockedRoster.some(row=>row.key==="路过"));
});

test("战间进退不会重置房间调息，等待满12秒后才可再次援护",()=>{
  const game=fight();
  assert.equal(game.applyGift("a").status,"aid");
  game.prepare(75);game.tick(8);game.advance();
  game.hp=50;
  assert.equal(game.applyGift("b").remaining,4);
  game.tick(4);
  assert.equal(game.applyGift("b").status,"aid");
});
