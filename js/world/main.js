import { CloudValley } from "./CloudValley.js";
import { Pilgrimage, saveKey } from "./Pilgrimage.js";

async function read(path) {
  const response = await fetch(path);
  if (!response.ok) throw new Error(path);
  return response.json();
}

async function enter() {
  const [config, bosses] = await Promise.all([read("Shushan/Assets/Resources/emei.json"),read("data/bosses.json")]);
  const scene = new CloudValley(document.querySelector("#world"),config);
  let cleared = false;
  try { cleared = localStorage.getItem(saveKey) === "1"; } catch {}
  const game = new Pilgrimage(config,bosses.find(entry=>entry.id==="boss-0"),cleared);
  const pressed = new Set(), touches = new Map();
  const actions = {f:"御剑",j:"集火",k:"护法"};
  window.addEventListener("keydown",event=>{
    const key = event.key.toLowerCase();
    if (event.target.matches("button") && key===" ") return;
    if ("wasd".includes(key) || key in actions) event.preventDefault();
    pressed.add(key);
    if (key in actions && !event.repeat) game.command(actions[key]);
  });
  window.addEventListener("keyup",event=>pressed.delete(event.key.toLowerCase()));
  window.addEventListener("blur",()=>{pressed.clear();touches.clear();});
  for (const button of document.querySelectorAll("[data-dir]")) {
    button.onpointerdown=event=>{
      button.setPointerCapture(event.pointerId);
      touches.set(event.pointerId,button.dataset.dir);
    };
    button.onlostpointercapture=event=>touches.delete(event.pointerId);
  }
  for (const button of document.querySelectorAll("[data-act]")) button.onclick=()=>game.command(button.dataset.act);
  const strike=document.querySelector('[data-act="集火"]');
  strike.onpointerdown=event=>{
    strike.setPointerCapture(event.pointerId);
    touches.set(event.pointerId,"j");
  };
  strike.onlostpointercapture=event=>touches.delete(event.pointerId);
  const titles = {approach:"沿山道向前 · 探慈云地宫",duel:config.boss,trial:"三重青霄劫",fallen:"兵解归山",clear:"慈云山门已平"};
  const task=document.querySelector("#task"), vitals=document.querySelector("#vitals"), life=document.querySelector("#life"), message=document.querySelector("#message"), retry=document.querySelector('[data-act="retry"]');
  let last=performance.now(), saveFailed=false;
  const frame=now=>{
    const dt=Math.min(.06,(now-last)/1000);
    last=now;
    const keys=new Set([...pressed,...touches.values()]);
    if (keys.has("j")) game.command("集火");
    const phase=game.phase;
    game.tick(dt,Number(keys.has("d"))-Number(keys.has("a")),Number(keys.has("s"))-Number(keys.has("w")));
    if (phase!=="clear" && game.phase==="clear") {
      try {localStorage.setItem(saveKey,"1");} catch {saveFailed=true;}
    }
    task.textContent=titles[game.phase];
    life.value=Math.max(0,game.hp);
    const status=game.phase==="duel" ? "妖气 "+Math.ceil(game.enemy/config.bossHp*100)+"%" : "距山门 "+Math.round(game.range)+" 米";
    vitals.textContent=(game.rewarded ? config.reward : config.sword)+" · "+["步行","低飞","穿云"][game.flight]+" · "+status;
    const notes={approach:game.notice || "循石径向北，靠近山门出剑",duel:game.warning?"杖影将落，横移避开脚下朱圈":"按住 J 连续出剑，留意禅杖落点",trial:"第 "+(game.strikes+1)+" 重 · "+game.clock.toFixed(1)+" 秒后落雷 · 落雷前护法",fallen:"气血耗尽，可重入山门再战",clear:"获赐"+config.reward+(saveFailed?" · 本机无法保存":" · 首通已录")};
    message.textContent=notes[game.phase];
    retry.hidden=!["clear","fallen"].includes(game.phase);
    scene.draw(game);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
enter().catch(error=>{
  document.querySelector("#task").textContent="山门未能开启";
  document.querySelector("#message").textContent="请从本地服务打开，并启用浏览器硬件加速。";
  console.error(error);
});
