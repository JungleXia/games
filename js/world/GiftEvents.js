export const giftNames=Object.freeze({
  heart:"千年肉芝", thunder:"天雷令", twins:"紫青双剑", barge:"元江金船"
});

export const giftAid=Object.freeze({health:8,shield:30,cooldown:12});

const feeds=Object.freeze({transaction:"single",combo:"cumulative"});
const token=value=>typeof value==="string" && value.trim().length<=160?value.trim():"";

export function parseGift(input){
  const id=token(input?.id),session=token(input?.session),sender=token(input?.sender);
  const name=token(input?.name).slice(0,18),sku=token(input?.sku),feed=token(input?.feed);
  const refund=input?.operation==="refund";
  const sourceId=token(input?.sourceId);
  const counter=token(input?.counter);
  const count=input?.count;
  if(!id || !session || !sender || !name || !Object.hasOwn(giftNames,sku) || !Object.hasOwn(feeds,feed) ||
     !Number.isSafeInteger(count) || count<=0 || (refund?!sourceId:!counter)){
    return {status:"unverified"};
  }
  if(!refund && input.mode!==feeds[feed])return {status:"other-mode"};
  return {status:"ready",event:{id,session,sender,name,sku,feed,counter,count,sourceId,refund,
    mode:feeds[feed],delivery:input.delivery==="live"?"live":"history",attempt:token(input.attempt)}};
}

export const giftTotalsKey=["gift","totals"];
export const emptyGiftTotals=Object.freeze({received:0,reversed:0});

export function giftKeys(event){
  const scope=["gift",event.session,event.sender,event.sku];
  return {receipt:[...scope,"delivery",event.id],
    basis:event.refund?[...scope,"delivery",event.sourceId]:[...scope,"counter",event.counter]};
}

export function accountGift(event,totals,prior,basis){
  if(prior)return {status:"repeat",totals,delta:0,prior};
  if(event.refund){
    if(!basis?.delta || basis.delta<=0 || event.count>basis.delta-(basis.reversed||0)){
      return {status:"unverified",totals,delta:0};
    }
    return {status:"reversed",totals:{...totals,reversed:totals.reversed+event.count},delta:-event.count,
      basis:{...basis,reversed:(basis.reversed||0)+event.count}};
  }
  if(basis?.mode && basis.mode!==event.mode)return {status:"other-mode",totals,delta:0};
  const boundary=basis?.count||0;
  const delta=event.mode==="cumulative"?Math.max(0,event.count-boundary):boundary?0:event.count;
  if(!Number.isSafeInteger(totals.received+delta))return {status:"unverified",totals,delta:0};
  if(!delta)return {status:"unchanged",totals,delta:0};
  return {status:"credited",totals:{...totals,received:totals.received+delta},delta,
    basis:{count:event.count,mode:event.mode}};
}
