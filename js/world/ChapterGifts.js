import {emptyGiftTotals,giftNames,parseGift} from "./GiftEvents.js";
import {liveId} from "./LiveLink.js";
import {viewerKeyFor} from "./ChapterRoom.js";

const notApplied={
  history:"仅对账",
  outside:"当前时段只鸣谢",
  unseated:"未在阵 · 仅鸣谢",
  full:"血盾已足 · 调息未启动"
};

export function bindGifts(game,store,refresh,localFeedback){
  const session=liveId(),banner=document.getElementById("giftFloat");
  let totals=emptyGiftTotals,ready=false,recent=[],lane=Promise.resolve(),flash=null;
  store.giftTotals().then(value=>{
    if(!ready){totals=value;ready=true;refresh();}
  }).catch(()=>remember("礼物账暂时无法读取，可重试"));

  function remember(text,bannerText=""){
    recent=[{id:liveId(),text},...recent].slice(0,6);
    if(bannerText)flash={text:bannerText,expires:performance.now()+2900};
    localFeedback?.(text);
    refresh();
  }

  function senderKey(event){
    if(event.sender==="host")return game.host;
    if(event.sender.startsWith("viewer:"))return viewerKeyFor(event.name,event.sender.slice(7));
    if(event.sender.startsWith("name:")){
      const name=event.sender.slice(5);
      return name===game.host?"":name;
    }
    return "";
  }

  function receive(input){
    const parsed=parseGift(input);
    const {event}=parsed;
    const key=event?senderKey(event):"";
    const current=!!event && !document.hidden && event.delivery==="live" && event.session===session &&
      !!event.attempt && event.attempt===game.attemptId;
    const eligibility=current?game.giftEligibility(key):"history";
    lane=lane.then(async ()=>{
      if(!event){
        remember(parsed.status==="other-mode"?"已忽略重复计量口径":"礼物待核对 · 缺少可信身份或计数");
        return;
      }
      const result=await store.recordGift(event);
      totals=result.totals;ready=true;
      const title=event.name+" · "+giftNames[event.sku];
      if(result.status==="repeat"){
        const initial=result.prior.delta;
        const original=initial>0?" · 原记 "+initial+" 件":initial<0?" · 原冲正 "+(-initial)+" 件":"";
        remember(title+" · 已处理的礼物回执"+original);
        return;
      }
      if(result.status==="unchanged" || result.status==="other-mode"){
        remember(title+(result.status==="unchanged"?" · 数量未增加":" · 已忽略重复计量口径"));
        return;
      }
      if(result.status==="unverified"){remember(title+" · 礼物待核对");return;}
      if(result.status==="reversed"){remember(title+" · 冲正 "+(-result.delta)+" 件 · 仅对账");return;}

      const canApply=eligibility==="eligible" && event.attempt===game.attemptId && !document.hidden;
      const outcome=canApply?game.applyGift(key):{status:eligibility==="eligible"?"history":eligibility};
      const add=title+" ×"+result.delta;
      const rendered=outcome.status==="aid"?
        ["气血 +"+outcome.healed,"护盾 +"+outcome.shield].filter((_,i)=>i?outcome.shield:outcome.healed).join(" · "):
        outcome.status==="cooldown"?"援礼调息 "+(Math.ceil(outcome.remaining*10)/10).toFixed(1)+" 秒":notApplied[outcome.status];
      const credited=add+" · "+rendered;
      remember(credited,add+(outcome.status==="aid"?" · 援护":" · 鸣谢"));
    }).catch(()=>remember("礼物账暂时无法写入，可重推本笔事件"));
    return lane;
  }

  function hostGift(){
    const id=liveId();
    return receive({id,counter:id,session,sender:"host",name:game.host,sku:"heart",feed:"transaction",
      mode:"single",count:1,delivery:"live",attempt:game.attemptId});
  }

  function show(cue,entryVisible){
    const visible=!!flash && performance.now()<flash.expires && !cue && !entryVisible;
    banner.hidden=!visible;
    if(visible && banner.textContent!==flash.text)banner.textContent=flash.text;
  }

  window.addEventListener("shushan:viewer-gift",event=>receive(event.detail));

  const snapshot=()=>({session,totals,recent});
  return {receive,hostGift,show,snapshot};
}
