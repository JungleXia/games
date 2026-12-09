import {LiveLink,liveId} from "./LiveLink.js";

const el=id=>document.getElementById(id);
const actions=new Set(["护法","集火","小心心"]);
const states=new Set(["leave","disconnect","reconnect"]);

export function bindLiveStage(game,room,{report,refresh,previewEntry,gifts}){
  const roomId=liveId(),used=new Set();
  const consoleLink=el("liveConsoleLink");
  let serialized="",sentAt=0,lastCue=null;
  consoleLink.href="./live-console.html?room="+encodeURIComponent(roomId);
  consoleLink.onclick=event=>{
    const controls=window.open(consoleLink.href,"wanjian-controls","popup,width=510,height=860");
    if(controls){event.preventDefault();controls.opener=null;controls.focus();}
  };
  function show(cue,force=false){
    lastCue=cue;

    const advance=el("advance"),phase=game.phase;
    const snapshot={kind:"state",visible:!document.hidden,phase,title:el("title").textContent,
      floor:game.index+1,attemptId:game.attemptId,hp:game.hp,shield:game.shield,
      phaseText:advance.textContent,canAdvance:!advance.disabled,
      action:cue?.action||"",castId:cue?.castId||"",guardObjective:cue?.escort===true || cue?.furnace!==undefined || cue?.wardTrial===true,
      breath:cue?.breath===true,cue:cue?el("battleCue").innerText:"",
      status:el("status").textContent,feedback:el("feedback").textContent,
      choices:phase==="won"?[...game.choices]:[],
      canChoose:el("draft").childElementCount>0,
      liveTiming:game.liveTiming,nextTiming:game.nextLiveTiming,gifts:gifts.snapshot()};
    const now=performance.now(),state=JSON.stringify(snapshot);
    if(force || serialized!==state || now-sentAt>=1000){
      link.send(snapshot);
      serialized=state;sentAt=now;
    }
  }

  const link=new LiveLink(roomId,receive,status=>{
    const labels={connected:"局域网控台已连接",connecting:"正在配对",disconnected:"控台连接已断开",failed:"配对失败，可重新生成邀请口令"};
    el("stagePeerStatus").textContent=labels[status]||"等待控台应答";
    show(lastCue,true);
  });

  function receive(message){
    if(message?.kind==="hello"){show(lastCue,true);return;}
    if(typeof message?.id!=="string" || message.id.length>100 || used.has(message.id))return;
    used.add(message.id);
    if(message.kind==="gift"){void gifts.receive(message.gift);return;}
    if(message.attemptId && message.attemptId!==game.attemptId){report("旧场控台指令已忽略");refresh();return;}
    if(message.kind==="timing"){
      game.configureLive(message.enabled===true,message.preview,message.grace);
      refresh();return;
    }
    if(document.hidden){report("请保持直播画面在前台");show(lastCue,true);return;}
    if(message.kind==="advance")el("advance").click();
    if(message.kind==="action" && actions.has(message.action)){
      if(message.castId && message.castId!==game.liveCast?.id){
        report(message.action==="集火" && game.coldDrake?"冰雾破招窗口已截止":
          game.escort && message.action==="护法"?"该停点护法已截止":
          game.furnaces?"该炉护法已截止":game.wardTrial?"试障护法已截止":"本重护法已截止");
        refresh();return;
      }
      document.querySelector('button[data-action="'+message.action+'"]').click();
    }
    if(message.kind==="choose" && el("draft").childElementCount && game.choices.includes(message.choice)){
      game.choose(message.choice);refresh();
    }
    if(message.kind==="entry" && typeof message.name==="string")previewEntry(message.name);
    if(message.kind==="fill")el("fillSeats").click();
    if(message.kind==="chat" && typeof message.name==="string" && typeof message.text==="string"){
      room.sendChat({id:message.id,name:message.name,viewerId:message.viewerId,
        text:message.text,attemptId:message.attemptId,castId:message.castId},message.delay);
    }
    if(message.kind==="presence" && states.has(message.state)){
      room.enqueue({id:message.id,name:message.name,viewerId:message.viewerId,state:message.state});
    }
  }

  document.addEventListener("visibilitychange",()=>show(lastCue,true));
  const invite=el("stageInvite"),answer=el("stageAnswer");
  el("stageOffer").onclick=async ()=>{
    const button=el("stageOffer");button.disabled=true;
    el("stagePeerStatus").textContent="正在生成邀请口令";
    try{
      invite.value=await link.offer();
      el("stagePeerStatus").textContent="复制邀请口令到控台";
      invite.focus();invite.select();
    }catch{el("stagePeerStatus").textContent="无法生成邀请口令，请检查浏览器连接设置";}
    finally{button.disabled=false;}
  };
  el("stageConnect").onclick=async ()=>{
    try{
      await link.connect(answer.value.trim());
      if(link.peer?.connectionState!=="connected")el("stagePeerStatus").textContent="应答已应用，等待局域网连接";
    }catch{el("stagePeerStatus").textContent="请粘贴与本次邀请对应的应答口令";}
  };
  return {show};
}
