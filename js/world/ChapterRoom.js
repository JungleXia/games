import {isJoin,spectatorSeats} from "./RoomRoster.js";
import {defaultLiveTiming} from "./LiveCast.js";

const el=id=>document.getElementById(id);
export const viewerKeyFor=(name,viewerId)=>viewerId?"\u001fviewer:"+viewerId:name;
const knownPresence=new Set(["leave","disconnect","reconnect"]);

export function bindRoom(game,store,{report,refresh,entrySound}){
  const panel=el("roomPanel"),select=el("roomViewer"),nameField=el("name");
  let latest=null,actingAs=null,orders=Promise.resolve(),demo=0,optionsKey="";
  const seen=new Set();
  const optIn=el("liveEnabled"),preview=el("livePreview"),grace=el("liveGrace"),delay=el("viewerDelay");
  function configure(){
    const previewMs=Number.isFinite(preview.valueAsNumber)?Math.round(preview.valueAsNumber*1000):defaultLiveTiming.preview;
    const graceMs=Number.isFinite(grace.valueAsNumber)?Math.round(grace.valueAsNumber*1000):defaultLiveTiming.grace;
    game.configureLive(optIn.checked,previewMs,graceMs);
    if(game.nextLiveTiming){
      preview.value=game.nextLiveTiming.preview/1000;
      grace.value=game.nextLiveTiming.grace/1000;
    }
    refresh();
  }
  for(const control of [optIn,preview,grace])control.addEventListener("change",configure);

  function receipt(result){
    latest=result;
    const details=el("roomReceipt"),rows=el("roomReceiptRows");
    details.hidden=!result?.participants;
    if(details.hidden)return;
    el("roomReceiptTitle").textContent="第 "+result.stage+" 关回执 · "+result.awards.length+" 人获奖";
    const awards=new Map(result.awards.map(award=>[award.key,award]));
    rows.replaceChildren(...result.participants.map(p=>{
      const line=document.createElement("li"),award=awards.get(p.key);
      const role=p.role+(p.place?" "+p.place:"")+(p.role==="援阵"?" · 有效贡献 "+p.contributions:"");
      line.textContent=p.name+" · "+role+" · "+(award?"已入账，修为 +"+award.xp:"本战无有效贡献");
      return line;
    }));
  }

  function show(){
    const lineup=game.roster.list().filter(entry=>!entry.left);
    const support=lineup.filter(entry=>!entry.seat&&!game.roster.pending.has(entry.key)).length;
    const pending=lineup.filter(entry=>game.roster.pending.has(entry.key)).length;
    el("members").textContent="观众剑位 "+game.members.size+"/"+spectatorSeats+" · 援阵 "+support+(pending?" · 候战 "+pending:"");
    if(!panel.open)return;
    const activeTiming=game.liveTiming;
    el("liveTimingStatus").textContent=activeTiming?
      "本战预告 "+(activeTiming.preview/1000)+" 秒，宽限 "+(activeTiming.grace/1000)+" 秒。设置调整从下次开战起生效。":
      "开战和渡劫前启用，预告可提交，截止才裁决。";
    const values=lineup.map(entry=>[entry.key,entry.name+" · "+
      (entry.seat?"剑位 "+entry.seat:game.roster.pending.has(entry.key)?"候战":"援阵")]);
    const signature=JSON.stringify(values);
    if(signature!==optionsKey){
      const previous=select.value;
      select.replaceChildren(new Option("选择已登记道友",""),
        ...values.map(([key,label])=>new Option(label,key)));
      if(game.roster.get(previous) && !game.roster.get(previous).left)select.value=previous;
      optionsKey=signature;
    }
    const selected=game.roster.get(select.value);
    el("seatStatus").textContent=selected?
      game.roster.status(selected)+" · 有效贡献 "+selected.contributions+
        (selected.offlineAt!==null?" · 已断线":" · 在线")+
        (!selected.seat && !game.roster.pending.has(selected.key)?
          (selected.contributions?" · 已取得本战奖励资格":" · 有效助战后可领战利品"):""):
      "选一位道友，代发「护法」或「集火」，也可回放离席和重连。";
    for(const id of ["actAs","roomDisconnect","roomReconnect","roomLeave"]){
      el(id).disabled=!selected || (id==="roomDisconnect" && selected.offlineAt!==null) ||
        (id==="roomReconnect" && selected.offlineAt===null);
    }
    el("fillSeats").disabled=game.phase!=="ready" || !!el("fillSeats").dataset.filling;
  }

  function presenceReply(key,name,state){
    const reply=game.presence(key,name,state);
    if(state!=="reconnect")return reply;
    const row=latest?.participants?.find(p=>p.key===key);
    if(!row)return reply;
    const message="第 "+latest.stage+" 关"+(row.eligible?"奖励已入账":"无有效贡献");
    return game.roster.get(key)?reply+" · "+message:name+" · "+message+" · 发 1 参与当前房间";
  }

  async function receive({key,name,text,state,attemptAtReceive,reply,liveChecked,coldFinishAtReceive}){
    if(reply){report(reply);return;}
    if(state){report(presenceReply(key,name,state));return;}
    const joining=isJoin(text);
    if(joining && !game.profiles.has(key))game.profiles.set(key,await store.player(key,name));
    if(!joining && attemptAtReceive!==game.attemptId){report("旧战指令 · 已忽略");return;}
    if(text==="集火" && game.coldFinishReady && !coldFinishAtReceive){
      report("寒光锁定后，请重新发「集火」收尾");return;
    }
    const visible=game.members.has(key);
    report(game.command(name,text,key,liveChecked));
    if(!visible && game.members.has(key))entrySound();
  }

  function enqueue(detail){
    const name=typeof detail?.name==="string"?detail.name.replace(/[\x00-\x1f]/g,"").trim().slice(0,12):"";
    const state=knownPresence.has(detail?.state)?detail.state:"";
    const text=typeof detail?.text==="string"?detail.text.trim():"";
    if(!name || (!text && !state))return orders;
    const viewerId=typeof detail.viewerId==="string"?detail.viewerId.trim():"";
    const id=typeof detail.id==="string"?detail.id.trim():"";
    if(viewerId.length>200 || id.length>200)return orders;
    const key=detail.key||viewerKeyFor(name,viewerId);
    if(key===game.host){report("请另取一个观众道号");return orders;}
    const attemptAtReceive=game.attemptId;
    let reply=null;
    if(id && seen.has(id))reply="重复事件 · 已处理";
    if(id)seen.add(id);
    if(!reply && detail.attemptId && detail.attemptId!==attemptAtReceive)reply="旧战事件 · 已忽略";
    if(!reply && detail.castId && detail.castId!==game.liveCast?.id){
      reply=game.escort && text==="护法"?"该停点护法已截止":"旧招指令 · 已忽略";
    }
    const liveChecked=!!(game.liveTiming || game.roomGuardCast) && !state && !isJoin(text);
    if(!reply && game.liveTiming && state && game.roster.get(key))reply=presenceReply(key,name,state);
    if(!reply && liveChecked)reply=game.captureLiveOrder(name,text,key);
    const job={key,name,text,state,attemptAtReceive,reply,liveChecked,coldFinishAtReceive:game.coldFinishReady};
    orders=orders.then(()=>receive(job)).catch(()=>report("暂时无法读取道友存档")).finally(refresh);
    return orders;
  }

  window.addEventListener("shushan:viewer-chat",event=>{
    const {name,viewerId,id,text,attemptId,castId}=event.detail||{};
    enqueue({name,viewerId,id,text,attemptId,castId});
  });
  window.addEventListener("shushan:viewer-presence",event=>{
    const {name,viewerId,id,state}=event.detail||{};
    enqueue({name,viewerId,id,state});
  });
  function sendChat(job,seconds){
    job={...job,text:typeof job.text==="string"?job.text.trim():""};
    const transport=Math.min(5,Math.max(0,Number(seconds)||0));
    if(game.liveTiming && ["fight","trial"].includes(game.phase) && transport && ["集火","护法"].includes(job.text)){
      job.attemptId??=game.attemptId;
      if(game.phase==="trial" || (game.roomGuardCast && job.text==="护法") ||
        (game.coldBreathCast && job.text==="集火"))job.castId??=game.liveCast?.id;
      report("模拟传输中 · "+transport+" 秒后接入");
      setTimeout(()=>enqueue(job),transport*1000);
    }else enqueue(job);
  }
  el("orders").onsubmit=event=>{
    event.preventDefault();
    sendChat({key:actingAs,name:nameField.value,text:el("command").value},delay.valueAsNumber);
  };
  nameField.addEventListener("input",()=>{actingAs=null;});

  panel.addEventListener("toggle",show);
  select.onchange=show;
  el("actAs").onclick=()=>{
    const entry=game.roster.get(select.value);
    if(!entry)return;
    actingAs=entry.key;
    nameField.value=entry.name;
    el("command").value="护法";
    el("command").focus();
    report("正在代发 · "+entry.name+" · "+game.roster.status(entry));
  };
  for(const [id,state] of [["roomDisconnect","disconnect"],["roomReconnect","reconnect"],["roomLeave","leave"]]){
    el(id).onclick=()=>{
      const entry=game.roster.get(select.value);
      if(entry)enqueue({key:entry.key,name:entry.name,state});
    };
  }
  el("fillSeats").onclick=async ()=>{
    const button=el("fillSeats");
    if(game.phase!=="ready" || button.dataset.filling)return;
    button.dataset.filling="true";
    button.disabled=true;
    const support=[...game.roster.support.values()].filter(entry=>!entry.left).length;
    const count=spectatorSeats-game.members.size+Math.max(0,2-support);
    for(let i=0;i<count;i++){
      demo++;
      await enqueue({viewerId:"room-demo-"+demo,name:"演阵客"+demo,text:"1"});
    }
    const first=[...game.roster.support.values()].find(entry=>!entry.left);
    if(first){select.value=first.key;show();}
    delete button.dataset.filling;
    show();
  };
  return {show,receipt,enqueue,sendChat};
}
