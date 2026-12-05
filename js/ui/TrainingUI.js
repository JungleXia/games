import { assetUrl, byId } from '../core/GameConfig.js';
import { artMultiplier, describeArt, selectForArt } from '../battle/AttackGeometry.js';
import { drawArtImpact, drawArtProjectile, drawArtRange } from '../battle/AttackVisuals.js';
import { escape } from './Markup.js';

const groups = {
  swords:'飞剑', artifacts:'法宝', skills:'功法', characters:'弟子绝技', combos:'功法合招', specials:'特殊招式'
};
const origin = { x:.23,y:.64 };
const dummies = [
  [.45,.56],[.48,.65],[.52,.49],[.60,.58],[.68,.46],[.70,.68],[.81,.53],[.31,.76],[.16,.72]
].map(([x,y]) => ({ x,y,hp:1000 }));

export function openTraining(ui, firstGroup, firstId) {
  const { config } = ui.engine;
  const catalog = config['combat-arts'];
  const choices = Object.entries(groups).map(([group,title]) => '<optgroup label="' + title + '">' +
    Object.entries(catalog[group]).map(([id,art]) => {
      const prefix = group === 'artifacts' ? byId(config.artifacts,id).name + ' · ' :
        group === 'characters' ? byId(config.characters,Number(id)).name + ' · ' : '';
      return '<option value="' + escape(group+'/'+id) + '">' + escape(prefix+art.label) + '</option>';
    }).join('') + '</optgroup>').join('');
  ui.open('招式演武',
    '<label class="training-select">招式 <select id="art-catalog">' + choices + '</select></label>' +
    '<canvas class="training-canvas" aria-label="攻击范围及命中目标演示"></canvas>' +
    '<div class="training-details"><p data-art-stats></p><p data-art-effects></p></div>' +
    '<p class="training-help">点击场内木桩切换目标。演示以 100 攻击力、零防御、无暴击计算。</p>' +
    '<button type="button" class="primary" data-training-replay>再次施展</button>');
  const dialog = ui.dialog;
  const menu = dialog.querySelector('#art-catalog');
  const canvas = dialog.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  const stats = dialog.querySelector('[data-art-stats]');
  const effects = dialog.querySelector('[data-art-effects]');
  const requested = firstGroup + '/' + firstId;
  if (Array.from(menu.options).some(option => option.value === requested)) menu.value = requested;

  let anchor = dummies[0];
  let start;
  let art;
  let sprite;
  let relic;
  let selection;
  let frame;
  const replay = () => {
    start = performance.now();
    selection = selectForArt(art,origin,anchor,dummies);
    ui.engine.audio.playArt(art);
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(paint);
  };
  const choose = () => {
    const [group,id] = menu.value.split('/');
    art = catalog[group][id];
    const description = describeArt(art);
    stats.textContent = description.stats;
    effects.textContent = description.effects;
    sprite = group === 'swords' ? new Image() : null;
    relic = group === 'artifacts' ? new Image() : null;
    if (sprite) sprite.src = assetUrl('assets/swords/'+id+'.webp');
    if (relic) relic.src = assetUrl('assets/artifacts/'+id+'.webp');
    replay();
  };
  menu.addEventListener('change',choose);
  dialog.querySelector('[data-training-replay]').addEventListener('click',replay);
  canvas.addEventListener('pointerdown',event => {
    const box = canvas.getBoundingClientRect();
    const x = (event.clientX-box.x)/box.width, y = (event.clientY-box.y)/box.height;
    anchor = dummies.reduce((nearest,point) =>
      Math.hypot(point.x-x,point.y-y) < Math.hypot(nearest.x-x,nearest.y-y) ? point : nearest);
    replay();
  });
  const paint = now => {
    if (!dialog.open || !canvas.isConnected) return;
    const w = Math.round(canvas.clientWidth), h = Math.round(canvas.clientHeight);
    if (canvas.width !== w || canvas.height !== h) { canvas.width=w; canvas.height=h; }
    const age = (now-start)/1000;
    const { targets } = selection;
    const marks = art.power ? targets : [];
    const stage = { ...selection, art, marks };
    ctx.clearRect(0,0,w,h);
    for (const ratio of [.36,.65,.92]) {
      ctx.beginPath();
      ctx.ellipse(w*.5,h*.65,w*.47*ratio,h*.37*ratio,0,0,Math.PI*2);
      ctx.strokeStyle='#cbaf7040';
      ctx.stroke();
    }
    drawArtRange(ctx,stage,w,h,1);
    for (const dummy of dummies) {
      const x=dummy.x*w, y=dummy.y*h;
      const hit=marks.includes(dummy);
      ctx.beginPath();ctx.ellipse(x,y,8,5,0,0,Math.PI*2);ctx.fillStyle=hit?'#e9dcaa':'#788f85';ctx.fill();
      ctx.fillStyle=hit?'#fdefc0':'#899088';ctx.fillRect(x-1.5,y-15,3,15);
      if (dummy===anchor) {
        ctx.beginPath();ctx.arc(x,y-7,10,0,Math.PI*2);ctx.strokeStyle=art.accent;ctx.stroke();
      }
    }
    const x = origin.x*w;
    const y = origin.y*h;
    ctx.fillStyle='#8addc6';ctx.beginPath();ctx.arc(x,y,6,0,Math.PI*2);ctx.fill();
    if (relic?.complete && relic.naturalWidth && age < .9) ctx.drawImage(relic,x-20,y-56,40,40);
    for (const [index,target] of marks.entries()) {
      const from = art.geometry==='chain' && index ? marks[index-1] : origin;
      const flight = config.balance.battle.swordFlight[art.mode];
      const delay = art.geometry==='chain' ? index*flight : 0;
      const progress = (age-delay)/flight;
      const tx=target.x*w, ty=target.y*h-7;
      if (progress>=0 && progress<1) {
        const rain=art.mode==='剑雨';
        const sx=rain?tx-w*.23:from.x*w, sy=rain?ty-h*.64:from.y*h-8;
        const px=sx+(tx-sx)*progress, py=sy+(ty-sy)*progress;
        ctx.beginPath();ctx.moveTo(sx+(tx-sx)*Math.max(0,progress-.24),sy+(ty-sy)*Math.max(0,progress-.24));ctx.lineTo(px,py);
        ctx.strokeStyle=art.color;ctx.lineWidth=2;ctx.stroke();
        drawArtProjectile(ctx,art,px,py,Math.atan2(ty-sy,tx-sx),28,sprite?.complete && sprite.naturalWidth ? sprite : null);
      }
      if (progress>=1) {
        ctx.font='700 13px system-ui';ctx.textAlign='center';ctx.fillStyle=art.accent;
        ctx.fillText(Math.round(100*artMultiplier(art,index)),tx,ty-18-Math.min(14,(age-delay-flight)*24));
      }
    }
    const effectAge=age-config.balance.battle.swordFlight[art.mode];
    if (effectAge>=0 && effectAge<.84) drawArtImpact(ctx,stage,w,h,effectAge/.84);
    if (age < 1.6) frame = requestAnimationFrame(paint);
  };
  choose();
}
