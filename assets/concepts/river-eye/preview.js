const el=id=>document.getElementById(id);
const canvas=el("arena"),ctx=canvas.getContext("2d");
const reducedMotion=matchMedia("(prefers-reduced-motion: reduce)");
const tabs=[...document.querySelectorAll("[data-floor]")];
const buttons=[...document.querySelectorAll("[data-order]")];
const cue=el("cue");
const curves={preview:2000,windup:1600,grace:800,spacing:6000};
const duration=curves.preview+curves.windup+curves.grace;
const furnaceNames=["左炉","中炉","右炉"];
const floors={
  94:{title:"三炉接力",goal:"三炉依次告警。发「护法」至少守住两炉。",action:"护法"},
  98:{title:"江心试障",goal:"看水怪进圈，再发「护法」点亮寒光。观察五秒减速。",action:"护法"},
  100:{title:"水眼寒螭",goal:"试演已过结丹雷。装地阴火术截吐息，再另发一次集火完成收尾。",action:"集火"}
};
const furnacePositions=[[104,449],[225,384],[346,449]];
const fxCells=[
  [129,14,432,590],
  [636,266,600,243],
  [36,760,588,365],
  [708,683,506,430]
];
const dragonPoses=[[119,93,443,473],[651,94,482,476],[67,669,503,494],[660,669,493,500]];
const cultivatorPose=[76,4,425,622];
let floor=94,assetsReady=false,run=null;
const assets={};
const load=(id,path)=>new Promise((resolve,reject)=>{
  const image=new Image();
  image.onload=()=>{assets[id]=image;resolve();};
  image.onerror=reject;
  image.src=path;
});
const say=(text,caption="")=>{
  el("result").textContent=text;
  el("outcome").textContent=caption;
};
const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));

function select(next){
  floor=next;run=null;
  for(const tab of tabs)tab.setAttribute("aria-pressed",String(Number(tab.dataset.floor)===floor));
  el("title").textContent=floors[floor].title;
  el("goal").textContent=floors[floor].goal;
  el("loadout").hidden=floor!==100;
  say("选「开演」，按画面提示发指令。");
  syncControls();
}

function syncControls(){
  const active=run && !run.finished;
  el("start").disabled=!assetsReady || !!active;
  el("start").textContent=active?"试演中":run?"再演一次":"开演";
  el("seal").disabled=!!active;
  for(const b of buttons)b.disabled=!active;
}

function start(){
  if(!assetsReady || (run && !run.finished))return;
  const now=performance.now();
  run={start:now,opens:now+(floor===98?2000:850),index:0,accepted:false,lastImpact:null,
    saved:0,lamps:[null,null,null],activeUntil:0,doneAt:0,finishing:false,finished:false};
  say(floor===98?"等水怪踏进霜圈。":"等待第一道预告。");
  syncControls();
}

function command(action){
  if(!run || run.finished)return;
  const now=performance.now();
  if(run.finishing){
    if(run.doneAt)return;
    if(now-run.lastImpact.at<1100){say("等冰雾结果落定，再发收尾集火。");return;}
    if(action==="集火"){
      run.doneAt=now+900;
      say("集火完成，寒光牵住了螭影。","集火收尾");
    }
    return;
  }
  if(run.activeUntil || run.doneAt || now<run.opens || now>=run.opens+duration){
    say("当前没有可提交的预警。");return;
  }
  if(action!==floors[floor].action){
    say("当前需要「"+floors[floor].action+"」。");return;
  }
  if(floor===100 && !el("seal").checked){
    say("普通集火照常出剑。截吐息需要地阴火术。");return;
  }
  if(run.accepted){say("本次指令已提交。");return;}
  run.accepted=true;
  say("已提交「"+action+"」，等待本次裁决。");
}

function finish(text){
  run.finished=true;
  say(text,text);
  syncControls();
}

function update(now){
  if(!run || run.finished)return;
  if(run.doneAt){
    if(now>=run.doneAt)finish(run.finishing?"寒螭试演通过 · 正式奖励在胜利结算后入袋":
      "试障漏按 · 正式关仍可清敌通过");
    return;
  }
  if(run.activeUntil){
    if(now>=run.activeUntil)finish("试障完成 · 寒光试样留在场内");
    return;
  }
  if(run.finishing || now<run.opens+duration)return;

  const success=run.accepted;
  run.lastImpact={at:now,success,index:run.index};
  run.accepted=false;
  if(floor===94){
    run.lamps[run.index]=success;
    if(success)run.saved++;
    run.index++;
    if(run.index-run.saved>=2){finish("两炉已灭 · 重试守炉");return;}
    if(run.index===3){finish("守住 "+run.saved+" / 3 炉 · 可进入试障");return;}
    say(furnaceNames[run.index-1]+(success?"已护住":"已熄灭"),"守住 "+run.saved+" / 3 炉");
    run.opens+=curves.spacing;
  }else if(floor===98){
    if(success){
      run.activeUntil=now+5000;
      say("试障已点亮，圈内水怪降至原速度的65%。","试障 · 减速五秒");
    }else{
      run.doneAt=now+1300;
      say("试障漏按，水怪没有减速。","试障未点亮");
    }
  }else{
    run.finishing=true;
    say(success?"地阴火术截断吐息。等待收尾提示，再发一次集火。":
      "冰雾命中，下一剑延后0.8秒。随后仍可尝试收尾。",
      success?"冰雾已截断":"冰雾封炉");
  }
}

function renderCue(now){
  const ready=run && !run.finished && !run.doneAt && !run.activeUntil;
  const elapsed=ready?now-run.opens:-1;
  const finisher=ready && run.finishing && now-run.lastImpact.at>=1100;
  const timing=ready && !run.finishing && elapsed>=0 && elapsed<duration;
  cue.hidden=!(finisher||timing);
  if(cue.hidden)return;
  const phase=finisher?"收尾":elapsed<curves.preview?"预告":elapsed<curves.preview+curves.windup?"起手":"宽限";
  const subject=floor===94?furnaceNames[run.index]:floor===98?"水怪入障":"冰雾封炉";
  cue.dataset.phase=phase;cue.dataset.action=floors[floor].action;
  cue.querySelector("span").textContent=finisher?"寒光已牵住螭影":
    subject+" · "+phase+(floor===100?" · 地阴火术":"");
  cue.querySelector("strong").textContent=finisher?"集火收尾":
    phase==="预告"?"准备「"+floors[floor].action+"」":
    phase==="宽限"?"等待裁决 · 仍可发「"+floors[floor].action+"」":"发「"+floors[floor].action+"」";
  cue.style.setProperty("--progress",finisher?1:clamp(elapsed/duration));
}
function sprite(image,box,x,y,width,alpha=1,scale=1){
  const [sx,sy,sw,sh]=box,h=width*sh/sw*scale,w=width*scale;
  ctx.globalAlpha=alpha;
  ctx.drawImage(image,sx,sy,sw,sh,x-w/2,y-h,w,h);
  ctx.globalAlpha=1;
}

function fx(index,x,y,width,alpha=1){
  sprite(assets.fx,fxCells[index],x,y,width,alpha);
}

function shadow(x,y,width,opacity=.23){
  ctx.save();ctx.globalAlpha=opacity;ctx.fillStyle="#0d2625";
  ctx.beginPath();ctx.ellipse(x,y,width,Math.max(5,width*.24),0,0,Math.PI*2);ctx.fill();ctx.restore();
}

function draw94(now,elapsed,impactAge){
  furnacePositions.forEach(([x,y],index)=>{
    const active=run && run.index===index && elapsed>=0 && elapsed<duration && !run.finished;
    const saved=run?.lamps[index];
    shadow(x,y-2,29);
    if(saved===true)fx(1,x,y+18,109,.85);
    if(active)fx(1,x,y+19,128,.36+clamp(elapsed/duration)*.22);
    const width=96,height=width*fxCells[0][3]/fxCells[0][2];
    ctx.save();
    if(!active){
      ctx.beginPath();
      ctx.rect(x-width/2,y-height*.60,width,height*.60);
      ctx.clip();
    }
    ctx.filter=saved===false?"grayscale(1) brightness(.54)":active?"brightness(1.16)":"brightness(.82)";
    fx(0,x,y,width);
    ctx.restore();
    if(active || saved!==null && saved!==undefined){
      ctx.textAlign="center";ctx.font="18px Microsoft YaHei";
      ctx.fillStyle=saved===false?"#d6dacc":saved===true?"#b0ffe7":"#fff3cb";
      ctx.fillText(furnaceNames[index]+(saved===true?" ✓":saved===false?" ×":""),x,y+32);
    }
  });
  if(run?.lastImpact && impactAge<620){
    const [x,y]=furnacePositions[run.lastImpact.index];
    fx(run.lastImpact.success?1:2,x,y+12,120+impactAge*.07,1-impactAge/620);
  }
}

function draw98(now,elapsed){
  const active=run?.activeUntil>now;
  const pulse=reducedMotion.matches?0:Math.sin(now/215)*.065;
  fx(1,225,428,265,active?.98:elapsed>=0?.68+pulse:.27);
  const age=run?Math.max(0,now-run.start):0;
  const entry=clamp((age-450)/1550);
  const trapped=run?.activeUntil?clamp(1-(run.activeUntil-now)/5000):0;
  const x=117+entry*119+trapped*48*.65,y=405+entry*6+trapped*3;
  shadow(x,y,35);sprite(assets.mob,mobPose,x,y,90);
  if(active){
    ctx.font="21px Microsoft YaHei";ctx.textAlign="center";ctx.fillStyle="#f4faed";
    ctx.fillText("减速 "+Math.max(0,(run.activeUntil-now)/1000).toFixed(1)+" 秒",225,457);
  }
}

function draw100(now,elapsed,impactAge){
  const armed=run && !run.finishing && !run.finished;
  const charged=armed && elapsed>=curves.preview;
  const landing=run?.lastImpact && impactAge<1000;
  const victory=run?.doneAt || run?.finished;
  const pose=victory?3:landing?(run.lastImpact.success?3:2):charged?(elapsed>3200?2:1):0;
  const depth=charged?clamp((elapsed-curves.preview)/curves.windup):0;
  const recoil=landing && run.lastImpact.success?1-impactAge/1000:0;
  const x=269-depth*24+recoil*17,y=431+depth*25-recoil*8;
  shadow(x,y-5,91);
  sprite(assets.dragon,dragonPoses[pose],x,y,226+depth*18,victory?.76:1);
  const target={x:127,y:509};
  shadow(target.x,target.y,25);fx(0,target.x,target.y,76,.87);
  if(charged)fx(2,178+depth*12,500+depth*14,201+depth*25,.4+depth*.43);
  if(landing){
    const cut=run.lastImpact.success;
    fx(cut?3:2,cut?179:target.x,cut?504:537,cut?202:232,1-impactAge/1000);
  }
  if(run?.finishing && impactAge>=1000)fx(1,x-5,y+25,298,victory?.95:.65);
}

function frame(now){
  update(now);renderCue(now);
  ctx.clearRect(0,0,450,800);
  if(assetsReady){
    const elapsed=run?now-run.opens:-1;
    const impactAge=run?.lastImpact?now-run.lastImpact.at:Infinity;
    if(floor===94)draw94(now,elapsed,impactAge);
    if(floor===98)draw98(now,elapsed);
    if(floor===100)draw100(now,elapsed,impactAge);
    const playerX=floor===100?236:217,playerY=floor===100?531:562;
    shadow(playerX,playerY-2,24);
    sprite(assets.player,cultivatorPose,playerX,playerY,58);
  }
  requestAnimationFrame(frame);
}

const mobPose=[206,1,449,436];
for(const tab of tabs)tab.onclick=()=>select(Number(tab.dataset.floor));
for(const button of buttons)button.onclick=()=>command(button.dataset.order);
el("start").onclick=start;
select(94);
Promise.all([
  load("fx","river-fx-study.png"),
  load("mob","../../production/web/water-scale.webp"),
  load("dragon","../../production/web/cold-drake-clean.webp"),
  load("player","../../production/web/sword-cultivator-alpha.webp")
]).then(()=>{
  assetsReady=true;syncControls();
}).catch(()=>{el("start").textContent="素材加载失败";say("请检查岷江素材文件和预览所在目录。");});
requestAnimationFrame(frame);
