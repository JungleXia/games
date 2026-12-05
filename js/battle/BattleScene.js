import { assetUrl, byId, clamp } from '../core/GameConfig.js';
import { center } from './FormationManager.js';
import { drawArtImpact, drawArtProjectile, drawArtRange } from './AttackVisuals.js';

const tau = Math.PI * 2;
const runePatterns = [7,4,2,1,0,3,5,6];
const runeText = ['乾','兑','离','震','巽','坎','艮','坤'];

function oval(ctx, x, y, rx, ry, fill, stroke, width = 1) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(.1, rx), Math.max(.1, ry), 0, 0, tau);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = width; ctx.strokeStyle = stroke; ctx.stroke(); }
}

function line(ctx, points, color, width = 1) {
  ctx.beginPath();
  points.forEach(([x,y], index) => index ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function blade(ctx, x, y, angle, length, tint, glow = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  if (glow) { ctx.shadowBlur = 9; ctx.shadowColor = tint; }
  ctx.beginPath();
  ctx.moveTo(-length * .58, 0);
  ctx.lineTo(-length * .34, -length * .14);
  ctx.lineTo(length * .7, -length * .045);
  ctx.lineTo(length, 0);
  ctx.lineTo(length * .7, length * .045);
  ctx.lineTo(-length * .34, length * .14);
  ctx.closePath();
  const grad = ctx.createLinearGradient(-length * .58, 0, length, 0);
  grad.addColorStop(0, 'transparent');
  grad.addColorStop(.52, tint);
  grad.addColorStop(.91, '#fffef0');
  grad.addColorStop(1, tint);
  ctx.fillStyle = grad;
  ctx.fill();
  line(ctx, [[-length * .07,-length * .15],[-length * .12,length * .15]], tint, Math.max(1, length * .07));
  ctx.restore();
}

function drawSigil(ctx, x, y, rx, ry, time, formation, trial) {
  const shade = trial ? '218,175,250' : '254,220,147';
  const c = alpha => 'rgba(' + shade + ',' + alpha + ')';
  const scale = Math.min(rx / 180, ry / 89);
  ctx.save();
  ctx.translate(x,y);
  ctx.scale(1, ry / rx);
  const halo = ctx.createRadialGradient(0,0,rx * .08,0,0,rx * 1.14);
  halo.addColorStop(0,c(.14));
  halo.addColorStop(.69,c(.075));
  halo.addColorStop(.9,c(.18));
  halo.addColorStop(1,c(0));
  oval(ctx,0,0,rx*1.14,rx*1.14,halo);
  ctx.shadowColor = c(.7);
  ctx.shadowBlur = 11;
  for (const [radius, alpha, width] of [[1,.92,1.55],[.972,.71,1],[.887,.73,1.2],[.809,.64,1],[.62,.78,1.2],[.582,.37,.9],[.352,.88,1.8]]) {
    oval(ctx,0,0,rx*radius,rx*radius,null,c(alpha),width/Math.max(.6,ry/rx));
  }
  ctx.shadowBlur = 0;
  for (let i = 0; i < 96; i++) {
    const a = i/96*tau + time*.045;
    const from = i % 4 === 0 ? .894 : .925;
    line(ctx, [[Math.cos(a)*rx*from,Math.sin(a)*rx*from],[Math.cos(a)*rx*.959,Math.sin(a)*rx*.959]], c(i % 4 ? .40 : .86), 1.1);
  }
  for (let index = 0; index < 8; index++) {
    const angle = index / 8 * tau + time * .08 + Math.PI / 8;
    const r = rx*.712;
    ctx.save();
    ctx.rotate(angle);
    for (let row = 0; row < 3; row++) {
      const split = !(runePatterns[index] & (1 << row));
      const x2 = r + (row - 1) * rx * .031;
      const span = rx * .056;
      if (split) {
        line(ctx,[[x2,-span],[x2,-span*.18]],c(.91),3.3);
        line(ctx,[[x2,span*.18],[x2,span]],c(.91),3.3);
      } else line(ctx,[[x2,-span],[x2,span]],c(.93),3.3);
    }
    const edge = rx * .799;
    line(ctx,[[rx*.63,0],[r,-rx*.105],[edge,0],[r,rx*.105],[rx*.63,0]],c(.4),1.2);
    ctx.restore();
    const tx = Math.cos(angle + Math.PI / 8) * rx * .853;
    const ty = Math.sin(angle + Math.PI / 8) * rx * .853;
    ctx.font = '600 ' + Math.max(10, 18 * scale) + 'px serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = c(.92);
    ctx.fillText(runeText[index], tx, ty);
  }
  if (formation.count > 1) {
    const corners = Math.min(9,Math.max(3,formation.count));
    const points = [];
    for (let i=0;i<=corners;i++) {
      const a=tau*i/corners-time*.14;
      points.push([Math.cos(a)*rx*.57,Math.sin(a)*rx*.57]);
    }
    line(ctx,points,c(.66),1.5);
  }
  ctx.save();
  ctx.rotate(time * -.12);
  const yin = rx * .34;
  ctx.beginPath();
  ctx.arc(0, 0, yin, -Math.PI/2, Math.PI/2);
  ctx.arc(0, yin/2, yin/2, Math.PI/2, -Math.PI/2, true);
  ctx.arc(0, -yin/2, yin/2, Math.PI/2, -Math.PI/2);
  ctx.fillStyle = c(.59);
  ctx.fill();
  oval(ctx,0,yin*.5,yin*.093,yin*.093,c(.87));
  oval(ctx,0,-yin*.5,yin*.093,yin*.093,'rgba(27,63,62,.82)');
  ctx.restore();
  ctx.restore();
}

export function mountBattleScene(engine, root) {
  const Phaser = window.Phaser;
  class BattleScene extends Phaser.Scene {
    preload() {
      for (const member of engine.config.characters) this.load.image(member.sprite, assetUrl('assets/characters/' + member.sprite + '.webp'));
      for (const enemy of engine.config.monsters) this.load.image(enemy.sprite, assetUrl('assets/monsters/' + enemy.sprite + '.webp'));
      for (const enemy of engine.config.bosses) this.load.image(enemy.sprite, assetUrl('assets/bosses/' + enemy.sprite + '.webp'));
      for (const sword of engine.config.swords) this.load.image(sword.id,assetUrl('assets/swords/'+sword.id+'.webp'));
      for (const item of engine.config.artifacts) this.load.image('relic-'+item.id,assetUrl('assets/artifacts/'+item.id+'.webp'));
    }
    create() {
      this.paint = this.textures.createCanvas('battle-paint', this.scale.width, this.scale.height);
      this.add.image(0, 0, 'battle-paint').setOrigin(0);
      this.canvas = this.paint.context;
      this.fx = [];
      this.artFX = [];
      this.floaters = [];
      this.anim = 0;
      this.colorWeather = ['#e4e8ce','#f6dd8d','#c8eced','#e6c28b','#f2f6e9','#dbc6ff'];
      this.weather = Array.from({ length: 58 }, () => ({ x: Math.random(), y: Math.random(), s: .1 + Math.random(), z: Math.random() }));
      const add = (name, life) => data => {
        if (this.fx.length >= 100) this.fx.shift();
        const duration = name === 'sword' ? data.delay + data.flight + .17 : life;
        this.fx.push({ name, life: duration, age: 0, ...data, from: data.from && { x: data.from.x, y: data.from.y }, to: data.to && { x: data.to.x, y: data.to.y } });
      };
      for (const [name, life] of Object.entries({ sword: .48, enemyAttack: .37, evade: .48, defeat: .63, lightning: .66, dangerBurst: .55, ultimate: .94 })) {
        engine.events.on(name, add(name, life));
      }
      engine.events.on('artCast', visual => {
        if (this.artFX.filter(effect => effect.cast).length >= 7) return;
        this.artFX.push({ ...visual, age:0, life:.87, cast:true });
      });
      engine.events.on('artImpact', visual => {
        if (this.artFX.length >= 34) {
          if (!visual.announce) return;
          const index = this.artFX.findIndex(effect => !effect.announce);
          this.artFX.splice(Math.max(0,index),1);
        }
        this.artFX.push({ ...visual, age:0, life:visual.announce ? .68 : .40, cast:false });
      });
      engine.events.on('lightning', () => {
        if (this.artFX.length < 34) this.artFX.push({
          art:engine.config['combat-arts'].specials.trial, origin:center, aim:center, center,
          direction:0, marks:[], age:0, life:.65, cast:false
        });
      });
      const float = data => {
        if (this.floaters.length >= 24 || (engine.state.settings.density === '少量' && this.floaters.length >= 8)) this.floaters.shift();
        this.floaters.push({ ...data, age: 0, drift: Math.random() * 20 - 10 });
      };
      engine.events.on('damage',float);
      engine.events.on('artHeal', healed => float({ x:center.x, y:center.y, damage:'+'+healed, color:'#a8f5b4' }));
      engine.events.on('replaced', () => {
        this.fx.length = 0;
        this.artFX.length = 0;
        this.floaters.length = 0;
      });
      this.scale.on('resize', ({ width, height }) => this.paint.setSize(width, height));
    }
    update(_, delta) {
      const settings = engine.state.settings;
      const dt = Math.min(.055, delta / 1000);
      const moving = !engine.paused && !document.hidden;
      if (moving) {
        this.anim += dt;
        this.fx = this.fx.filter(effect => (effect.age += dt * (effect.name === 'sword' ? settings.speed : 1)) < effect.life);
        this.artFX = this.artFX.filter(effect => (effect.age += dt) < effect.life);
        this.floaters = this.floaters.filter(effect => (effect.age += dt) < .8);
      }
      const ctx = this.canvas;
      const w = this.paint.width;
      const h = this.paint.height;
      if (!w || !h) return;
      const unit = Math.min(w / 860, h / 435);
      const tight = w/h < 1.45;
      const battle = engine.battle;
      const formation = engine.progression.formation;
      const trial = engine.state.player.trial;
      if (!root.offsetParent) return;
      ctx.clearRect(0,0,w,h);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const projection = (point, rise = 0) => [point.x * w, point.y * h - rise];
      const midX = center.x * w, midY = center.y * h;
      const fxScale = Math.max(.63,unit);
      if (trial) {
        ctx.fillStyle = 'rgba(27,23,53,.37)';
        ctx.fillRect(0,0,w,h);
      }
      this.atmosphere(ctx,w,h,settings,trial);
      const ringX = w * (tight ? .31 : .253);
      const ringY = h * .213;
      drawSigil(ctx, midX, midY, ringX, ringY, this.anim, formation, trial);
      if (battle.special) {
        const progress = 1 - battle.special.remaining / battle.special.duration;
        this.drawDanger(ctx, battle.special, w, h, progress);
      }
      if (battle.arts.buff('guard')) oval(ctx,midX,midY,ringX*.92,ringY*.91,null,'#b5f1c6',2.3);
      for (const effect of this.artFX) {
        if (effect.cast) drawArtRange(ctx,effect,w,h,.79*(1-effect.age/effect.life));
      }
      const density = settings.density === '少量' ? 4 : settings.density === '充足' ? 11 : 7;
      for (let i=0;i<density;i++) {
        const a = i/density*tau + this.anim * (formation.mode === '环绕' ? .65 : .27);
        const x = midX + Math.cos(a)*ringX*.92;
        const y = midY + Math.sin(a)*ringY*.90 - 16 * fxScale;
        ctx.globalAlpha = .56 + .22 * Math.sin(this.anim * 2 + i);
        blade(ctx,x,y,Math.atan2(Math.cos(a)*ringY,-Math.sin(a)*ringX)-.4,17*fxScale,i%3 ? '#a5efec' : '#ffe1a2',settings.quality !== '低');
      }
      ctx.globalAlpha = 1;
      const fighters = [...battle.fighters.values()].filter(fighter => fighter.visible)
        .map(fighter => ({ ...fighter, member: byId(engine.config.characters, fighter.unit.type) }));
      if (battle.buffs.beast > 0) {
        const y = .78 + Math.sin(this.anim * 3) * .008;
        fighters.push({ x: .62, y, summoned: true, member: { sprite: 'monster_ink_012', tint: '#b2f1bd' } });
      }
      const entities = [...battle.enemies.filter(enemy => enemy.hp > 0), ...fighters].sort((a,b) => a.y - b.y);
      for (const actor of entities) {
        const [x,y] = projection(actor);
        const bob = Math.sin(this.anim * (actor.member ? 2.9 : 5) + (actor.unit?.id ?? actor.slot ?? 0)) * 2 * fxScale;
        const boss = actor.drop === 'boss';
        const elite = actor.drop === 'elite';
        const height = Math.max(tight ? 39 : 48, fxScale * (actor.member ? 108 : elite ? 104 : 70)) * (boss ? 2.06 : 1);
        const side = height * (boss ? 1.28 : 1);
        const shadowWidth = side * .32;
        const tint = actor.member?.tint ?? (boss ? '#ef896b' : '#e69189');
        oval(ctx,x,y+2,shadowWidth,shadowWidth*.23,'rgba(18,41,41,.61)',tint,actor.member ? 1.35 : .9);
        if (boss) oval(ctx,x,y+5,shadowWidth*1.25,shadowWidth*.34,'rgba(126,32,46,.16)','#e99c73',1.1);
        if (actor.burning) oval(ctx,x,y,shadowWidth*.82,shadowWidth*.24,null,'#ff9867',1.7);
        if (battle.arts.slow(actor) < 1) oval(ctx,x,y+4,shadowWidth*.78,shadowWidth*.27,null,'#98eeff',1.6);
        if (actor.expose?.until > battle.time) oval(ctx,x,y-2,shadowWidth*.66,shadowWidth*.21,null,'#dd9af7',1.5);
        if (actor.after > 0) {
          ctx.globalAlpha = .26;
          this.sprite(ctx,actor.member.sprite,x-10, y+2, side, height, false);
          ctx.globalAlpha = 1;
        }
        if (settings.quality === '高') {
          ctx.shadowBlur = boss ? 17 : actor.member ? 12 : 7;
          ctx.shadowColor = actor.flash > .3 ? '#ffb09b' : tint;
        }
        if (actor.summoned) ctx.globalAlpha = .78;
        this.sprite(ctx,actor.member?.sprite ?? actor.sprite,x,y+bob,side,height,
          Boolean(!actor.member && (actor.x > .5) !== actor.sprite.startsWith('boss_dragon')));
        ctx.globalAlpha = 1;
        ctx.shadowBlur = 0;
        if (!actor.member || actor.unit?.id === 1) {
          const meterY = y-height*.85+bob-6;
          const width = (boss ? 53 : 28) * fxScale;
          const pct = actor.member ? battle.shieldRatio() : clamp(actor.hp/actor.maxHp,0,1);
          ctx.fillStyle = '#1d3136';
          ctx.fillRect(x-width/2,meterY,width,3);
          ctx.fillStyle = actor.member ? '#b2d2a6' : boss ? '#fb997a' : '#cb766d';
          ctx.fillRect(x-width/2,meterY,width*pct,2);
        }
      }
      for (const effect of this.fx) this.drawEffect(ctx,effect,w,h,fxScale,projection,settings);
      for (const effect of this.artFX) {
        if (effect.cast) this.drawCast(ctx,effect,projection,fxScale);
        else drawArtImpact(ctx,effect,w,h,effect.age/effect.life,settings.quality);
      }
      for (const f of this.floaters) {
        ctx.globalAlpha = Math.max(0,1-f.age/.82);
        ctx.font = (f.crit ? 'bold ' : '600 ') + Math.round((f.crit ? 21 : 15)*fxScale) + 'px system-ui';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#344038';
        ctx.lineWidth = 2.6;
        ctx.fillStyle = f.crit ? '#ffdc84' : f.color ?? '#fff2ce';
        const x = f.x*w+f.drift, y=f.y*h - (f.enemy?.drop === 'boss' ? 105 : 52)*fxScale-f.age*57;
        ctx.strokeText(f.damage,x,y);
        ctx.fillText(f.damage,x,y);
      }
      ctx.globalAlpha = 1;
      this.paint.refresh();
    }
    sprite(ctx, key, x, y, maxWidth, maxHeight, flip) {
      if (!this.textures.exists(key)) return;
      const source = this.textures.get(key).getSourceImage();
      const scale = Math.min(maxWidth/source.width,maxHeight/source.height);
      const w = source.width * scale, h = source.height * scale;
      if (flip) {
        ctx.save();
        ctx.translate(x,y);
        ctx.scale(-1,1);
        ctx.drawImage(source,-w/2,-h,w,h);
        ctx.restore();
      } else ctx.drawImage(source,x-w/2,y-h,w,h);
    }
    drawCast(ctx,effect,projection,scale) {
      const t = effect.age/effect.life;
      const [x,y] = projection(effect.origin,(91+t*29)*scale);
      ctx.save();
      ctx.globalAlpha = Math.min(1,(1-t)*2);
      ctx.shadowColor = effect.art.color;
      ctx.shadowBlur = 8;
      if (effect.relic) this.sprite(ctx,'relic-'+effect.relic,x,y+4*scale,56*scale,55*scale,false);
      ctx.textAlign = 'center';
      ctx.font = '700 ' + Math.max(11,Math.round(16*scale)) + 'px system-ui';
      ctx.lineWidth = 3;
      ctx.strokeStyle = '#18262e';
      ctx.fillStyle = effect.art.accent;
      ctx.strokeText(effect.art.label,x,y-4);
      ctx.fillText(effect.art.label,x,y-4);
      ctx.restore();
    }
    atmosphere(ctx,w,h,settings,trial) {
      const weather = trial ? 5 : (engine.stage?.weather ?? 0);
      const count = settings.density === '少量' ? 12 : settings.density === '充足' ? 58 : 34;
      if (weather === 0 && settings.quality !== '低') {
        const x = w * (.42 + Math.sin(this.anim*.11)*.16);
        const mist = ctx.createRadialGradient(x,h*.62,0,x,h*.62,w*.57);
        mist.addColorStop(0,'#e2f3e11c');
        mist.addColorStop(1,'#d7e9df00');
        ctx.fillStyle = mist;
        ctx.fillRect(0,0,w,h);
      }
      for (const p of this.weather.slice(0,count)) {
        const x = ((p.x + this.anim * .011 * p.s) % 1)*w;
        const y = ((p.y + this.anim*(weather === 2 ? .16 : .027)*p.s)%1)*h;
        ctx.globalAlpha = p.z * (.58 + .19*Math.sin(this.anim*2 + p.s*10));
        if (weather === 2) line(ctx,[[x,y],[x-5*p.s,y+13*p.s]],this.colorWeather[weather],1);
        else if (weather === 3) oval(ctx,x,y,2.9*p.s+1,.9*p.s+.5,this.colorWeather[weather]);
        else oval(ctx,x,y,1.5*p.s+.65,1.5*p.s+.65,this.colorWeather[weather]);
      }
      ctx.globalAlpha = 1;
    }
    drawDanger(ctx, effect, w, h, progress, burst = false) {
      const amount = burst ? 1 - progress : .17 + progress * .32;
      ctx.save();
      ctx.scale(w,h);
      for (const area of effect.areas) {
        ctx.save();
        ctx.translate(area.x,area.y);
        ctx.rotate(area.angle ?? 0);
        ctx.beginPath();
        if (area.kind === 'circle') ctx.arc(0,0,area.radius,0,tau);
        else ctx.rect(-area.extent,-area.radius,area.extent * 2,area.radius * 2);
        ctx.fillStyle = effect.color;
        ctx.globalAlpha = amount * (burst ? .65 : .61);
        ctx.fill();
        ctx.globalAlpha = burst ? amount : .87;
        ctx.lineWidth = 1.65 / Math.min(w,h);
        ctx.strokeStyle = effect.color;
        if (!burst) ctx.setLineDash([.016,.011]);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    }
    drawEffect(ctx,e,w,h,scale,projection,settings) {
      const t = e.age/e.life;
      const gold = '#fbe0a3';
      if (e.name === 'sword' || e.name === 'enemyAttack') {
        if (e.name === 'sword' && e.age < e.delay) return;
        const [x0,y0] = projection(e.from, e.name === 'sword' ? 37 * scale : 20 * scale);
        const [x1,y1] = projection(e.target ?? e.to, 30 * scale);
        const color = e.color ?? '#eb9a83';
        const rain = e.mode === '剑雨';
        const curve = ({ 追踪: -.19, 穿透: 0, 环绕: -.36, 弹射: .15, 分裂: -.12, 爆炸: -.25 })[e.mode] ?? -.08;
        const lateral = e.mode === '环绕' ? .11 : e.mode === '分裂' ? ((e.variant ?? 0) - 1) * .09 : 0;
        const path = p => rain
          ? [x1 + (p-1)*w*.27, y1 + (p-1)*h*.8]
          : [x0+(x1-x0)*p + Math.sin(p*Math.PI)*w*lateral,
             y0+(y1-y0)*p + Math.sin(p*Math.PI)*h*curve];
        const p = clamp(e.flight ? (e.age-e.delay)/e.flight : t*1.4,0,1);
        const trace = [];
        for (let i=7;i>=0;i--) trace.push(path(Math.max(0,p-i*.082)));
        const [x,y] = trace.at(-1), [px,py] = trace.at(-2);
        ctx.globalAlpha = p === 1 ? Math.min(.96,(e.life-e.age)/.16) : .96;
        if (settings.quality !== '低') {
          ctx.shadowBlur = 13;
          ctx.shadowColor = color;
          line(ctx,trace,color,3.1*scale);
        }
        line(ctx,trace,e.accent ?? '#f6fff2',e.art?2.0*scale:1.3*scale);
        if (x !== px || y !== py) {
          const angle = Math.atan2(y-py,x-px);
          if (e.art) drawArtProjectile(ctx,e.art,x,y,angle,(e.sprite ? 41 : rain ? 33 : 27)*scale,
            e.sprite && this.textures.exists(e.sprite) ? this.textures.get(e.sprite).getSourceImage() : null);
          else blade(ctx,x,y,angle,(rain?29:20)*scale,color,settings.quality !== '低');
        }
        ctx.shadowBlur = 0;
        if (p === 1) oval(ctx,x1,y1,(7+11*t)*scale,(7+11*t)*scale,null,color,1.4);
      } else if (e.name === 'dangerBurst') {
        this.drawDanger(ctx,e,w,h,t,true);
      } else if (e.name === 'lightning') {
        const [x,y] = projection(center);
        const color = e.guarded ? '#ffedb7' : '#d4aaff';
        ctx.globalAlpha = (1-t)*.26;
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = 1-t;
        ctx.shadowColor = color;
        ctx.shadowBlur = settings.quality === '低' ? 0 : 21;
        const points = [[x+w*.04,0]];
        for (let i=1;i<9;i++) points.push([x+(i%2?1:-1)*w*.042*Math.sin(i*1.12+e.index),y*i/9]);
        points.push([x,y]);
        line(ctx,points,color,6*scale);
        line(ctx,points,'#fffbf4',2*scale);
        ctx.shadowBlur = 0;
      } else {
        const [x,y] = projection(e.x === undefined ? center : e);
        const r = (e.name === 'ultimate' ? w*.37 : 55*scale)*Math.max(.1,t);
        ctx.globalAlpha = 1-t;
        const tint = e.name === 'defeat' ? '#ee9c77' : gold;
        oval(ctx,x,y,r,r*.39,null,tint,2.4*scale);
        if (e.name === 'ultimate') {
          for (let i=0;i<17;i++) {
            const a=i/17*tau+t*.7;
            blade(ctx,x+Math.cos(a)*r,y+Math.sin(a)*r*.48-28*scale,a,24*scale,gold);
          }
        }
      }
      ctx.globalAlpha = 1;
    }
  }
  const size = () => ({ width: Math.max(320,Math.round(root.clientWidth)), height: Math.max(250,Math.round(root.clientHeight)) });
  const game = new Phaser.Game({
    type: Phaser.CANVAS, parent: root, ...size(), transparent: true, banner: false,
    audio: { noAudio: true }, fps: { target: 60 }, scene: BattleScene
  });
  const observer = new ResizeObserver(() => {
    if (root.clientWidth && root.clientHeight) {
      const { width,height } = size();
      game.scale.resize(width,height);
    }
  });
  observer.observe(root);
  return game;
}
