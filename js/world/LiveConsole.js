import {LiveLink,liveId} from "./LiveLink.js";
import {blessings} from "./Expedition.js";

const el=id=>document.getElementById(id);
const room=new URLSearchParams(location.search).get("room");
let state=null,receivedAt=0,choiceSignature="";
const giftMemory="wanjian-gift-replay";
const savedGifts=readGiftMemory();
let lastGift=savedGifts.lastGift||null,lastSingle=savedGifts.lastSingle||null,giftSignature="";

function readGiftMemory(){
  try{return JSON.parse(sessionStorage.getItem(giftMemory))||{};}catch{return {};}
}

function rememberGift(event){
  if(event.mode==="single" && event.operation!=="refund")lastSingle=event;
  lastGift=event;
  try{sessionStorage.setItem(giftMemory,JSON.stringify({lastGift,lastSingle}));}catch{}
  syncGiftButtons();
}

function syncGiftButtons(){
  el("giftRepeat").disabled=!lastGift;
  el("giftRefund").disabled=!lastSingle;
}

function newGift(feed,counter,count){
  const name=el("viewer").value.trim(),viewer=el("viewerId").value.trim();
  if(!name || !state?.gifts?.session){
    el("viewer").focus();
    return null;
  }
  return {id:liveId(),session:state.gifts.session,attempt:state.attemptId,
    name,sender:viewer?"viewer:"+viewer:"name:"+name,sku:el("giftSku").value,
    feed,mode:feed==="transaction"?"single":"cumulative",counter,count,delivery:"live"};
}

function sendGift(event,keep=true){
  if(!event)return;
  if(keep)rememberGift(event);
  send("gift",{gift:event});
}

function showGifts(gifts){
  if(!gifts)return;
  const {received,reversed}=gifts.totals;
  el("giftTotal").textContent="礼物净额 "+(received-reversed)+" 件 · 已记 "+received+" · 冲正 "+reversed;
  const signature=gifts.recent.map(r=>r.id).join(",");
  if(signature===giftSignature)return;
  el("giftReceipts").replaceChildren(...gifts.recent.map(receipt=>{
    const line=document.createElement("li");line.textContent=receipt.text;return line;
  }));
  giftSignature=signature;
}
const link=new LiveLink(room,receive,status=>{
  const text={connected:"局域网已连接，等待战况",connecting:"等待手机应用应答",
    disconnected:"配对连接已断开",failed:"局域网连接失败，可重新配对"};
  el("peerStatus").textContent=text[status]||"等待配对";
  if(status==="connected"){
    el("pairing").open=false;
    window.scrollTo(0,0);
    link.send({kind:"hello"});
  }
});

function send(kind,detail={}){
  if(state)link.send({id:liveId(),attemptId:state.attemptId,kind,...detail});
}

function receive(message){
  if(message?.kind!=="state")return;
  state=message;receivedAt=performance.now();
  render();
}

function render(){
  const connected=!!state && performance.now()-receivedAt<4000;
  el("connection").textContent=connected?
    state.visible?"直播画面已连接":"画面在后台，切回直播页继续":
    "等待直播画面连接";
  for(const id of ["controls","chatControls"])el(id).disabled=!connected || !state.visible;
  el("timingControls").disabled=!connected;
  el("giftControls").disabled=!connected;
  if(!connected)return;
  showGifts(state.gifts);
  el("battleTitle").textContent="第 "+state.floor+" 关 · "+state.title;
  el("onAirCue").textContent=state.cue;
  el("stageStatus").textContent=state.status;
  el("stageHealth").value=state.hp;
  el("feedback").textContent=state.feedback;
  el("advance").textContent=state.phaseText;
  el("advance").disabled=!state.canAdvance;
  for(const b of document.querySelectorAll("[data-action]")){
    b.disabled=state.phase!=="fight" && !(state.phase==="trial" && b.dataset.action==="护法");
  }
  const choices=state.canChoose?state.choices:[];
  const signature=choices.join(",");
  if(signature!==choiceSignature){
    el("choices").replaceChildren(...choices.map(id=>{
      const button=document.createElement("button");
      button.textContent=id+" · "+blessings[id];
      button.onclick=()=>send("choose",{choice:id});
      return button;
    }));
    choiceSignature=signature;
  }
  el("choices").hidden=!choices.length;
  if(!el("timing").matches(":focus-within")){
    el("enabled").checked=!!state.nextTiming;
    if(state.nextTiming){
      el("preview").value=state.nextTiming.preview/1000;
      el("grace").value=state.nextTiming.grace/1000;
    }
  }
  el("currentTiming").textContent=state.liveTiming?
    "当前预告 "+(state.liveTiming.preview/1000)+" 秒 · 宽限 "+(state.liveTiming.grace/1000)+" 秒":"等待下一场开战或渡劫";
}

function castIdFor(action){
  const guard=action==="护法" && (state.phase==="trial" || state.guardObjective);
  return guard || action==="集火" && state.breath?state.castId:undefined;
}

el("advance").onclick=()=>send("advance");
for(const button of document.querySelectorAll("[data-action]")){
  button.onclick=()=>send("action",{action:button.dataset.action,
    castId:castIdFor(button.dataset.action)});
}
el("chat").onsubmit=event=>{
  event.preventDefault();
  const text=el("text").value.trim();
  send("chat",{name:el("viewer").value,viewerId:el("viewerId").value,text,
    castId:castIdFor(text),delay:el("delay").valueAsNumber});
};
el("fill").onclick=()=>send("fill");
el("entry").onclick=()=>send("entry",{name:el("viewer").value});
el("giftForm").onsubmit=event=>{
  event.preventDefault();
  sendGift(newGift("transaction",liveId(),1));
};
el("giftCombo").onclick=()=>{
  const group=liveId();
  for(const count of [1,3,2,3])sendGift(newGift("combo",group,count));
};
el("giftRepeat").onclick=()=>{
  if(lastGift)sendGift({...lastGift,delivery:"history"},false);
};
el("giftRefund").onclick=()=>{
  if(!lastSingle)return;
  sendGift({...lastSingle,id:"refund-"+lastSingle.id,sourceId:lastSingle.id,
    delivery:"history",operation:"refund"},false);
};
syncGiftButtons();
el("timing").onsubmit=event=>{
  event.preventDefault();
  send("timing",{enabled:el("enabled").checked,preview:el("preview").valueAsNumber*1000,grace:el("grace").valueAsNumber*1000});
};
el("answerButton").onclick=async ()=>{
  const button=el("answerButton"),status=el("peerStatus");
  button.disabled=true;
  try{
    el("answer").value=await link.answer(el("offer").value.trim());
    status.textContent="将应答口令复制回手机直播页";
    el("answer").focus();el("answer").select();
  }catch{status.textContent="无法读取邀请口令，请重新生成并完整粘贴";}
  finally{button.disabled=false;}
};

if(!room)el("pairing").open=true;
link.send({kind:"hello"});
setInterval(()=>{
  if(!state || performance.now()-receivedAt>=3000){render();link.send({kind:"hello"});}
},1000);
