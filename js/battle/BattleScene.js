import { assetUrl, clamp } from '../core/GameConfig.js';
import { center } from './FormationManager.js';
import { drawArtImpact, drawArtProjectile, drawArtRange, drawMonsterImpact } from './AttackVisuals.js';
import { drawMonsterZones, monsterPose } from './MonsterArts.js';
import { flightTrace } from './FlightPath.js';
import { effectAsset, effectKeys, effectTexture, surfaceSize } from './ArtAssets.js';
import { battleCamera, circlePath, travelPoint } from './BattleSpace.js';
import { fighterPose, walkPose } from './ActorMotion.js';
import { drawBillboard, drawContactShadow, drawPlatform } from './SpatialVisuals.js';
import { drawStormSky, drawStormStrike, drawStormWarning } from './ThunderVisuals.js';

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

export function mountBattleScene(engine, root, onReady) {
  const Phaser = window.Phaser;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const arena = root.closest('.arena');
  const members = new Map(engine.config.characters.map(member => [member.id, member]));
  const measure = () => {
    const w=Math.max(320,Math.round(root.clientWidth));
    const h=Math.max(250,Math.round(root.clientHeight));
    return surfaceSize(w,h,window.devicePixelRatio || 1,engine.state.settings.quality);
  };
  let surface = measure();
  class BattleScene extends Phaser.Scene {
    preload() {
      for (const member of engine.config.characters) this.load.image(member.sprite, assetUrl('assets/characters/' + member.sprite + '.webp'));
      for (const enemy of engine.config.monsters) this.load.image(enemy.sprite, assetUrl('assets/monsters/' + enemy.sprite + '.webp'));
      for (const enemy of engine.config.bosses) this.load.image(enemy.sprite, assetUrl('assets/bosses/' + enemy.sprite + '.webp'));
      this.load.image('qilin',assetUrl('assets/monsters/qilin.webp'));
      for (const sword of engine.config.swords) this.load.image(sword.id,assetUrl('assets/swords/'+sword.id+'.webp'));
      for (const item of engine.config.artifacts) this.load.image('relic-'+item.id,assetUrl('assets/artifacts/'+item.id+'.webp'));
      for (const id of effectKeys) this.load.image(id,assetUrl(effectAsset(id)));
    }
    create() {
      this.paint = this.textures.createCanvas('battle-paint', this.scale.width, this.scale.height);
      this.add.image(0, 0, 'battle-paint').setOrigin(0);
      this.canvas = this.paint.context;
      this.fx = [];
      this.artFX = [];
      this.enemyFX = [];
      this.floaters = [];
      this.particles = [];
      this.actions = new Map();
      this.hits = new WeakMap();
      this.cameraKick = null;
      this.parallax = '';
      this.focus = .5;
      this.anim = 0;
      this.colorWeather = ['#e4e8ce','#f6dd8d','#c8eced','#e6c28b','#f2f6e9','#dbc6ff'];
      this.weather = Array.from({ length: 58 }, () => ({ x: Math.random(), y: Math.random(), s: .1 + Math.random(), z: Math.random() }));
      const add = (name, life) => data => {
        if (this.fx.length >= 100) this.fx.shift();
        const duration = name === 'sword' ? data.delay + data.flight + .17 : life;
        let from=data.from && {x:data.from.x,y:data.from.y,z:.083};
        if (name==='sword' && data.from.unit && !data.delay) {
          const pose=fighterPose({ actor:{...data.from,member:members.get(data.from.unit.type)},aim:data.to,
            releaseAge:0,strong:this.actions.get(data.from.unit.id)?.strong,clock:this.anim });
          const movement=reducedMotion.matches?.34:1;
          from={ x:from.x+pose.x*movement,y:from.y+pose.y*movement,z:from.z+pose.z*movement };
        }
        this.fx.push({ name, life:duration, age:0, ...data,from });
      };
      for (const [name, life] of Object.entries({ sword: .48, evade: .48, defeat: .63, ultimate: .94 })) {
        engine.events.on(name, add(name, life));
      }
      engine.events.on('evade', point => this.scatter(point,'#b5dddb',4));
      engine.events.on('fighterAction', action => this.actions.set(action.id,{ ...action, at:engine.battle.time }));
      engine.events.on('monsterImpact', cast => {
        if (this.enemyFX.length >= 18) this.enemyFX.shift();
        this.enemyFX.push({ ...cast, age:0, life:cast.pulse ? .32 : cast.empowered ? .71 : .51 });
        if (cast.pulse) return;
        for (const area of cast.areas.slice(0,3)) this.scatter(area,cast.profile.accent,cast.empowered?8:4);
        if (cast.empowered) this.impulse(cast.origin,cast.aim,1);
      });
      engine.events.on('artCast', visual => {
        const action=this.actions.get(visual.fighterId);
        if (action) action.strong=true;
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
        if (visual.announce) this.scatter(visual.center,visual.art.accent,6);
      });
      engine.events.on('lightning', beat => {
        add('lightning',beat.final?.90:.64)(beat);
        const strength={jade:.31,tide:.48,violet:.66,eclipse:.85}[beat.theme];
        this.impulse({x:.43,y:.29},center,strength*(beat.final?1.19:1));
      });
      engine.events.on('ultimate', () => this.impulse({x:.5,y:.84},center,.85));
      const float = data => {
        if (this.floaters.length >= 24 || (engine.state.settings.density === '少量' && this.floaters.length >= 8)) this.floaters.shift();
        this.floaters.push({ ...data, age: 0, drift: Math.random() * 20 - 10 });
      };
      engine.events.on('damage', data => {
        float(data);
        if (!data.enemy) return;
        const { enemy }=data;
        this.hits.set(enemy,{ at:this.anim, strength:data.crit?1:.44 });
        if(data.crit) this.scatter(enemy,data.color??'#ffe1a2',3);
      });
      engine.events.on('defeat', enemy => this.scatter(enemy,'#f4bc84',enemy.drop==='boss'?12:5));
      engine.events.on('artHeal', healed => float({ x:center.x, y:center.y, damage:'+'+healed, color:'#a8f5b4' }));
      engine.events.on('monsterDamage', hit => float({ x:center.x+.02, y:center.y+.02, damage:'−'+hit.amount, color:hit.color }));
      engine.events.on('monsterHeal', heal => float({ x:heal.x,y:heal.y-.11,damage:'+'+heal.amount,color:'#e8a795' }));
      engine.events.on('replaced', () => {
        this.fx.length = 0;
        this.artFX.length = 0;
        this.enemyFX.length = 0;
        this.floaters.length = 0;
        this.particles.length = 0;
        this.actions.clear();
        this.hits = new WeakMap();
        this.cameraKick = null;
        this.focus=.5;
      });
      this.scale.on('resize', ({ width, height }) => this.paint.setSize(width, height));
      onReady();
    }
    update(time, delta) {
      const settings = engine.state.settings;
      const dt = Math.min(.055, delta / 1000);
      const moving = !engine.paused && !document.hidden;
      if (moving) {
        this.anim += dt;
        this.fx = this.fx.filter(effect => (effect.age += dt * (effect.name === 'sword' ? settings.speed : 1)) < effect.life);
        this.artFX = this.artFX.filter(effect => (effect.age += dt) < effect.life);
        this.enemyFX = this.enemyFX.filter(effect => (effect.age += dt) < effect.life);
        this.floaters = this.floaters.filter(effect => (effect.age += dt) < .8);
        this.particles = this.particles.filter(particle => (particle.age+=dt)<particle.life);
      }
      const interval=moving ? settings.quality==='低'?30:0 : 120;
      if (time-(this.renderedAt??-Infinity)<interval) return;
      this.renderedAt=time;
      const ctx = this.canvas;
      const ratio=surface.ratio;
      const w = this.paint.width/ratio;
      const h = this.paint.height/ratio;
      if (!w || !h) return;
      const unit = Math.min(w / 860, h / 435);
      const tight = w/h < 1.45;
      const battle = engine.battle;
      const formation = engine.progression.formation;
      const trial = engine.state.player.trial;
      if (!root.offsetParent) return;
      ctx.setTransform(ratio,0,0,ratio,0,0);
      ctx.clearRect(0,0,w,h);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      const fxScale = Math.max(.63,unit);
      const camera=this.makeCamera(w,h,battle,moving?dt:0,reducedMotion.matches);
      const { project }=camera;
      const middle=project(center);
      const fraction=clamp(engine.accumulator/battle.balance.step,0,1);
      this.atmosphere(ctx,camera,settings,trial);
      const beat=engine.tribulation.nextBeat;
      const charge=beat ? clamp(1-trial.timer/beat.interval,0,1) : 0;
      const fall=beat ? null : this.fx.find(effect=>effect.name==='lightning'&&effect.final);
      if (beat || fall) drawStormSky(ctx,camera,beat??fall,charge,this.anim,reducedMotion.matches,fall?1-fall.age/fall.life:1);
      const radius=tight?.234:.247;
      drawPlatform(ctx,camera,center,radius,trial,settings.quality!=='低');
      const back=project({x:center.x,y:center.y-radius*.88});
      const front=project({x:center.x,y:center.y+radius*.88});
      const ringX = w*radius*.88*middle.scale;
      const ringY = (front.y-back.y)*.48;
      const sigilY=(front.y+back.y)*.5;
      drawSigil(ctx,middle.x,sigilY,ringX,ringY,reducedMotion.matches?0:this.anim,formation,trial);
      if (beat) drawStormWarning(ctx,camera,beat,charge);
      for (const pool of battle.hazards) drawMonsterZones(ctx,pool,camera,.16,true);
      for (const enemy of battle.enemies) {
        const cast = enemy.cast;
        if (!cast) continue;
        const progress = 1-cast.remaining/cast.duration;
        drawMonsterZones(ctx,cast,camera,(cast.empowered ? .26 : .15)+progress*.35);
      }
      for (const effect of this.enemyFX) {
        drawMonsterZones(ctx,effect,camera,(1-effect.age/effect.life)*.40,true);
      }
      if (battle.arts.buff('guard')) oval(ctx,middle.x,sigilY,ringX*.92,ringY*.91,null,'#b5f1c6',2.3);
      for (const effect of this.artFX) {
        if (effect.cast) drawArtRange(ctx,effect,camera,.79*(1-effect.age/effect.life));
      }
      const layers=[];
      const labels=[];
      const density = settings.density === '少量' ? 4 : settings.density === '充足' ? 11 : 7;
      const orbitClock=reducedMotion.matches?0:this.anim;
      for (let i=0;i<density;i++) {
        const angle=i/density*tau+orbitClock*(formation.mode==='环绕'?.65:.27);
        const ground={ x:center.x+Math.cos(angle)*radius*.87,y:center.y+Math.sin(angle)*radius*.81 };
        const z=.052+Math.sin(angle*2+orbitClock*2)*.025;
        const point=project({ ...ground,z });
        const ahead=project({ x:center.x+Math.cos(angle+.1)*radius*.87,
          y:center.y+Math.sin(angle+.1)*radius*.81,z });
        const tint=i%3?'#a5efec':'#ffe1a2';
        const draw=()=>{
          ctx.globalAlpha=.55+Math.sin(angle+orbitClock*2)*.19;
          blade(ctx,point.x,point.y,Math.atan2(ahead.y-point.y,ahead.x-point.x),16*fxScale*point.scale,tint,settings.quality!=='低');
          ctx.globalAlpha=1;
        };
        layers.push({ depth:ground.y,draw });
      }
      const fighters=[...battle.fighters.values()].filter(fighter=>fighter.visible)
        .map(fighter=>({ ...fighter,member:members.get(fighter.unit.type) }));
      if (battle.buffs.beast>0) fighters.push({ x:.62,y:.80,step:.10,summoned:true,member:{sprite:'qilin',tint:'#b2f1bd'} });
      const foes=battle.enemies.filter(enemy=>enemy.hp>0);
      const leading=battle.boss?.hp>0 ? battle.boss : foes.reduce((nearest,enemy)=>
        !nearest||Math.hypot(enemy.x-center.x,enemy.y-center.y)<Math.hypot(nearest.x-center.x,nearest.y-center.y)?enemy:nearest,null);
      for (const actor of [...foes,...fighters]) {
        const frame=this.actorFrame(actor,battle,camera,leading,fxScale,tight,reducedMotion.matches,fraction);
        this.drawActorGround(ctx,frame,battle);
        layers.push({depth:frame.depth,draw:()=>this.drawActor(ctx,frame,settings,reducedMotion.matches)});
        labels.push(frame);
      }
      for (const effect of this.fx) {
        if (effect.name==='defeat' && effect.sprite && !reducedMotion.matches && settings.quality!=='低') {
          layers.push({depth:effect.y,draw:()=>this.drawDefeated(ctx,effect,camera,fxScale)});
        }
        if (effect.name!=='sword' || effect.age<effect.delay) continue;
        const path=this.swordPath(effect,camera,fxScale,settings,fraction);
        if (!reducedMotion.matches && settings.quality!=='低') {
          drawContactShadow(ctx,project({...path.point,z:0}),8*fxScale*path.scale,path.point.z,.51);
        }
        layers.push({depth:path.point.y,draw:()=>this.drawSword(ctx,effect,path,fxScale,settings)});
      }
      layers.sort((a,b)=>a.depth-b.depth);
      for (const layer of layers) layer.draw();
      this.drawParticles(ctx,camera,fxScale,reducedMotion.matches);
      for (const effect of this.fx) {
        if (effect.name!=='sword') this.drawEffect(ctx,effect,camera,fxScale,settings,reducedMotion.matches);
      }
      for (const effect of this.enemyFX) {
        drawMonsterImpact(ctx,effect,camera,effect.age/effect.life,settings.quality,this.effectImage(effect.profile.style));
      }
      for (const effect of this.artFX) {
        if (effect.cast) this.drawCast(ctx,effect,camera,fxScale);
        else drawArtImpact(ctx,effect,camera,effect.age/effect.life,settings.quality,this.effectImage(effect.art.style));
      }
      for (const frame of labels) this.drawActorLabel(ctx,frame,battle,fxScale);
      for (const f of this.floaters) {
        ctx.globalAlpha = Math.max(0,1-f.age/.82);
        ctx.font = (f.crit ? 'bold ' : '600 ') + Math.round((f.crit ? 21 : 15)*fxScale) + 'px system-ui';
        ctx.textAlign = 'center';
        ctx.strokeStyle = '#344038';
        ctx.lineWidth = 2.6;
        ctx.fillStyle = f.crit ? '#ffdc84' : f.color ?? '#fff2ce';
        const p=project(f);
        const x=p.x+(reducedMotion.matches?0:f.drift);
        const y=p.y-(f.enemy?.drop==='boss'?105:52)*fxScale*p.scale-f.age*(reducedMotion.matches?16:57);
        ctx.strokeText(f.damage,x,y);
        ctx.fillText(f.damage,x,y);
      }
      ctx.globalAlpha = 1;
      this.paint.refresh();
    }
    makeCamera(w,h,battle,dt,reduced) {
      if (reduced) {
        this.setParallax(0,0);
        return battleCamera(w,h);
      }
      const target=battle.boss?.x ?? .5;
      this.focus+=(target-this.focus)*(1-Math.exp(-dt*3.3));
      let panX=(.5-this.focus)*w*.11;
      let panY=Math.sin(this.anim*.54)*h*.005;
      let zoom=1;
      if (this.cameraKick) {
        const { age,x,y,power }=this.cameraKick;
        const shake=Math.sin(age*31)*(1-Math.min(1,age/.34))**2*power;
        panX+=x*shake*Math.min(w*.025,11);
        panY+=y*shake*Math.min(h*.028,10);
        zoom+=Math.sin(Math.PI*Math.min(1,age/.40))*power*.024;
        this.cameraKick.age+=dt;
        if (age>=.41) this.cameraKick=null;
      }
      this.setParallax(panX*.38,panY*.30);
      return battleCamera(w,h,{panX,panY,zoom});
    }
    setParallax(x,y) {
      const offset=`translate3d(${Math.round(x*2)/2}px,${Math.round(y*2)/2}px,0)`;
      if (offset===this.parallax) return;
      this.parallax=offset;
      arena?.style.setProperty('--arena-pan',offset);
    }
    impulse(origin,aim,power) {
      if (reducedMotion.matches) return;
      const heading=Math.atan2(aim.y-origin.y,aim.x-origin.x);
      this.cameraKick={ age:0,x:Math.cos(heading),y:Math.sin(heading),power };
    }
    actorFrame(actor,battle,camera,leading,scale,tight,reduced,fraction) {
      const boss=actor.drop==='boss',elite=actor.drop==='elite';
      const cast=actor.cast ?? actor.released?.cast;
      const hover=actor.summoned||['dive','rise','boss-float','boss-climb','wisp-hover'].includes(actor.attackArt?.pose);
      const extra=fraction*battle.balance.step;
      let pose;
      const action=actor.unit && this.actions.get(actor.unit.id);
      if (actor.member && !actor.summoned) {
        const anticipation=leading ? clamp(1-(actor.next-extra)/.25,0,1) : 0;
        const aim=anticipation>0 ? leading : action ?? leading ?? {x:actor.x+.1,y:actor.y};
        pose=fighterPose({ aim,actor,releaseAge:action?battle.time+extra-action.at:Infinity,anticipation,
          strong:action?.strong,clock:this.anim });
      } else if (cast) {
        const recovery=actor.released ? (battle.time+extra-actor.released.at)/.30 : 0;
        const remaining=actor.cast ? Math.max(.000001,cast.remaining-extra) : 0;
        const motion=monsterPose({...cast,remaining},recovery);
        const hoverBlend=remaining>0?remaining/cast.duration:clamp(recovery,0,1);
        const floating=hover ? walkPose({...actor,hover,step:0},this.anim,boss).z*hoverBlend : 0;
        pose={...motion,z:motion.lift+floating,roll:motion.tilt};
      } else {
        pose=walkPose({...actor,hover},this.anim,boss);
      }
      const hit=this.hits.get(actor);
      const recoil=hit ? Math.max(0,1-(this.anim-hit.at)/.21)**2*hit.strength : 0;
      const direction=Math.sign(actor.x-center.x)||1;
      const motion=reduced?.34:1;
      pose.roll=(pose.roll+direction*recoil*.23)*motion;
      pose.yaw*=motion;
      pose.bend=(pose.bend??0)*motion;
      pose.drag=(pose.drag??0)*motion;
      pose.z*=motion;
      pose.wide=1+(pose.wide-1+recoil*.08)*motion;
      pose.tall=1+(pose.tall-1-recoil*.10)*motion;
      const foot=travelPoint(actor,fraction);
      foot.x+=(pose.x+direction*recoil*.013)*motion;
      foot.y+=pose.y*motion;
      const ground=camera.project(foot);
      const point=camera.project({...foot,z:pose.z});
      const height=Math.max(tight?47:52,scale*(actor.member?(tight?124:115):elite?112:82))*(boss?1.94:1)*point.scale;
      const flip=actor.member ? pose.face===-1 : (actor.x>.5)!==actor.sprite.startsWith('boss_dragon');
      const tint=actor.member?.tint ?? (actor.attackArt?.accent ?? '#ef896b');
      return { actor,pose,cast,boss,ground,point,height,side:height*(boss?1.23:1),flip,tint,
        recoil,depth:foot.y };
    }
    drawActorGround(ctx,{ actor,boss,side,ground,pose,tint },battle) {
      const {x,y}=ground;
      const r=side*(boss?.40:.30);
      drawContactShadow(ctx,ground,r,pose.z);
      if (boss && actor.phase>1) oval(ctx,x,y+4,r*.85,r*.22,'#7e202e33',tint,1.25);
      if (actor.burning) oval(ctx,x,y,r*.77,r*.24,null,'#ff9867',1.7);
      if (battle.arts.slow(actor)<1) oval(ctx,x,y+3,r*.73,r*.24,null,'#98eeff',1.6);
      if (actor.expose?.until>battle.time) oval(ctx,x,y-2,r*.68,r*.21,null,'#dd9af7',1.5);
      if (battle.fighterTempo(actor)<1) oval(ctx,x,y+3,r*.91,r*.27,null,'#d4baed',1.7);
    }
    drawActor(ctx,frame,settings,reduced) {
      const { actor,point,side,height,pose,flip,boss,tint,recoil }=frame;
      const key=actor.member?.sprite ?? actor.sprite;
      if (!this.textures.exists(key)) {
        oval(ctx,point.x,point.y-height*.32,side*.24,height*.33,'#2d3840',tint);
        oval(ctx,point.x,point.y-height*.67,side*.12,height*.10,tint);
        return;
      }
      const image=this.textures.get(key).getSourceImage();
      if (!reduced && (actor.after>0 || (pose.fade??0)>.1)) {
        const angle=actor.dodgeAngle ?? (flip?Math.PI:0);
        const fade=actor.after>0 ? actor.after/.5 : pose.fade;
        ctx.globalAlpha=fade*.30;
        drawBillboard(ctx,image,{x:point.x-Math.cos(angle)*side*.22,y:point.y-Math.sin(angle)*height*.16},
          side,height,pose,flip);
      }
      ctx.globalAlpha=actor.summoned?.76:1;
      if (settings.quality==='高' && (boss||actor.cast||recoil>.15)) {
        ctx.shadowBlur=boss?12:7;
        ctx.shadowColor=recoil>.15?'#ffd7af':tint;
      }
      const costume=settings.quality==='低'?{...pose,bend:0,drag:0}:pose;
      drawBillboard(ctx,image,point,side,height,costume,flip);
      ctx.shadowBlur=0;
      ctx.globalAlpha=1;
    }
    drawDefeated(ctx,actor,camera,scale) {
      if (!this.textures.exists(actor.sprite)) return;
      const t=actor.age/actor.life;
      const direction=Math.sign(actor.x-.5)||1;
      const big=actor.drop==='boss';
      const point=camera.project({x:actor.x+direction*t*.025,y:actor.y,z:Math.sin(Math.PI*t)*.025});
      const height=(big?150:actor.drop==='elite'?104:82)*scale*point.scale;
      ctx.globalAlpha=(1-t)**2*.69;
      drawBillboard(ctx,this.textures.get(actor.sprite).getSourceImage(),point,height*(big?1.23:1),height,
        { roll:direction*t*.77,yaw:direction*(.06+t*.48),wide:1+t*.15,tall:1-t*.43,bend:direction*t*.22 },
        (actor.x>.5)!==actor.sprite.startsWith('boss_dragon'));
      ctx.globalAlpha=1;
    }
    drawActorLabel(ctx,{ actor,point,height,pose,boss,cast },battle,scale) {
      if (actor.member && actor.unit?.id!==1) return;
      const x=clamp(point.x,17,this.paint.width/surface.ratio-17);
      const y=clamp(point.y-height*pose.tall*.84-5,actor.cast&&!boss?25:9,this.paint.height/surface.ratio-4);
      if (actor.cast && !boss) this.drawMonsterName(ctx,cast,x,y-9,scale);
      const width=(boss?54:28)*scale;
      const pct=actor.member ? battle.shieldRatio() : clamp(actor.hp/actor.maxHp,0,1);
      ctx.fillStyle='#1d3136';
      ctx.fillRect(x-width/2,y,width,3);
      ctx.fillStyle=actor.member?'#b2d2a6':boss?'#fb997a':'#cb766d';
      ctx.fillRect(x-width/2,y,width*pct,2);
    }
    scatter(point,color,count) {
      const settings=engine.state.settings;
      if (reducedMotion.matches) return;
      const limit=settings.density==='少量'?24:settings.density==='充足'?100:62;
      const amount=settings.quality==='低'?Math.min(2,count):count;
      for (let i=0;i<amount;i++) {
        if (this.particles.length>=limit) this.particles.shift();
        const angle=Math.random()*tau, speed=.05+Math.random()*.20;
        this.particles.push({ x:point.x,y:point.y,dx:Math.cos(angle)*speed,dy:Math.sin(angle)*speed,
          kick:.15+Math.random()*.41,age:0,life:.24+Math.random()*.33,color });
      }
    }
    drawParticles(ctx,camera,scale,reduced) {
      if (reduced) return;
      for (const p of this.particles) {
        const z=Math.max(0,(p.kick-p.age*.80)*p.age);
        const position=camera.project({x:p.x+p.dx*p.age,y:p.y+p.dy*p.age,z});
        ctx.globalAlpha=.86*(1-p.age/p.life);
        oval(ctx,position.x,position.y,2.3*scale*position.scale,1.2*scale*position.scale,p.color);
      }
      ctx.globalAlpha=1;
    }
    effectImage(style) {
      const id=effectTexture(style);
      return id && this.textures.exists(id) ? this.textures.get(id).getSourceImage() : null;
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
    drawCast(ctx,effect,camera,scale) {
      const t = effect.age/effect.life;
      const {x,y}=camera.project({...effect.origin,z:(91+t*29)*scale/camera.h});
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
    drawMonsterName(ctx,cast,x,y,scale) {
      ctx.save();
      ctx.shadowBlur=0;
      ctx.font='700 '+Math.max(10,Math.round(13*scale))+'px system-ui';
      ctx.textAlign='center';
      ctx.lineWidth=2.8;
      ctx.strokeStyle='#251923';
      ctx.fillStyle=cast.profile.accent;
      ctx.strokeText(cast.label,x,y);
      ctx.fillText(cast.label,x,y);
      ctx.restore();
    }
    atmosphere(ctx,camera,settings,trial) {
      const { w,h,project }=camera;
      const weather=trial ? 5 : (engine.stage?.weather ?? 0);
      const count=settings.density==='少量' ? 12 : settings.density==='充足' ? 58 : 34;
      const time=reducedMotion.matches?0:this.anim;
      if (settings.quality!=='低') {
        for (const [base,y,r,opacity,speed] of [[.25,.45,.52,.15,.12],[.72,.66,.38,.10,.19]]) {
          const mist=project({x:base+Math.sin(time*speed)*.19,y,z:.04});
          const haze=ctx.createRadialGradient(0,0,0,0,0,1);
          haze.addColorStop(0,weather===5?'rgba(213,182,245,'+opacity+')':'rgba(210,237,222,'+opacity+')');
          haze.addColorStop(1,'#d7e9df00');
          ctx.save();
          ctx.translate(mist.x,mist.y);
          ctx.scale(w*r,h*.15*mist.scale);
          ctx.fillStyle=haze;
          ctx.fillRect(-1,-1,2,2);
          ctx.restore();
        }
      }
      for (let i=0;i<count;i++) {
        const p=this.weather[i];
        const x=((p.x+time*.011*p.s)%1)*1.28-.14;
        const y=((p.y+time*.039*p.s)%1)*.81+.16;
        const z=weather===2 ? .39-.39*((time*.81+p.z)%1) : p.z*.32;
        const pos=project({x,y,z});
        const unit=p.s*pos.scale;
        ctx.globalAlpha=p.z*(.48+.14*Math.sin(time*2+p.s*10));
        if (weather===2) line(ctx,[[pos.x,pos.y],[pos.x-5*unit,pos.y+13*unit]],this.colorWeather[weather],1);
        else if (weather===3) oval(ctx,pos.x,pos.y,2.4*unit+1,.8*unit+.5,this.colorWeather[weather]);
        else oval(ctx,pos.x,pos.y,1.5*unit+.65,1.5*unit+.65,this.colorWeather[weather]);
      }
      ctx.globalAlpha=1;
    }
    swordPath(effect,camera,scale,settings,fraction) {
      const target=effect.target ?? effect.to;
      const to={...travelPoint(target,fraction),z:(target.drop==='boss'?86:39)*scale/camera.h};
      const progress=clamp((effect.age-effect.delay)/effect.flight,0,1);
      const steps=settings.quality==='低' || reducedMotion.matches ? 4 : 8;
      return { ...flightTrace(effect.from,to,camera,effect,progress,steps),progress };
    }
    drawSword(ctx,e,path,scale,settings) {
      const { segments,x,y,angle,progress }=path;
      const tint=e.color;
      const rain=e.mode==='剑雨';
      const glows=settings.quality==='高';
      const unit=scale*path.scale;
      ctx.globalAlpha=progress===1 ? Math.min(.96,(e.life-e.age)/.16) : .96;
      const opacity=ctx.globalAlpha;
      for (const [index,segment] of segments.entries()) {
        for (let i=1;i<segment.length;i++) {
          const tail=i/segment.length;
          ctx.globalAlpha=opacity*tail;
          line(ctx,[segment[i-1],segment[i]],tint,(glows?6.4:3.3)*unit*tail);
          line(ctx,[segment[i-1],segment[i]],e.accent??'#f6fff2',1.65*unit);
        }
        ctx.globalAlpha=opacity;
        if (index>0) oval(ctx,segment[0][0],segment[0][1],7*unit,11*unit,null,e.accent??tint,1.3);
      }
      if (e.art) drawArtProjectile(ctx,e.art,x,y,angle,(e.sprite?40:rain?34:28)*unit,
        e.sprite && this.textures.exists(e.sprite) ? this.textures.get(e.sprite).getSourceImage() : null);
      else blade(ctx,x,y,angle,(rain?29:20)*unit,tint,glows);
      if (progress===1) oval(ctx,x,y,8*unit,8*unit,null,tint,1.3);
      ctx.globalAlpha=1;
    }
    drawEffect(ctx,e,camera,scale,settings,reduced) {
      const {project}=camera;
      const t=e.age/e.life;
      const gold='#fbe0a3';
      if (e.name==='lightning') {
        drawStormStrike(ctx,camera,e,t,settings.quality,reduced);
      } else {
        const p=e.x===undefined ? center : e;
        const radius=(e.name==='ultimate'?.33:.095)*(reduced?.7:Math.max(.1,t));
        ctx.globalAlpha=1-t;
        const tint=e.name==='defeat'?'#ee9c77':gold;
        ctx.beginPath();
        circlePath(ctx,project,p.x,p.y,radius);
        ctx.strokeStyle=tint;
        ctx.lineWidth=2.4*scale;
        ctx.stroke();
        if (e.name==='ultimate') {
          for (let i=0;i<13;i++) {
            const a=i/13*tau+t*.7;
            const pos=project({x:p.x+Math.cos(a)*radius,y:p.y+Math.sin(a)*radius,z:.085});
            blade(ctx,pos.x,pos.y,a,24*scale*pos.scale,gold,settings.quality==='高');
          }
        }
      }
      ctx.globalAlpha=1;
    }
  }
  const game = new Phaser.Game({
    type: Phaser.CANVAS, parent: root, width:surface.width, height:surface.height, transparent: true, banner: false,
    audio: { noAudio: true }, fps: { target: 60 }, scene: BattleScene
  });
  const syncSurface = () => {
    if (root.clientWidth && root.clientHeight) {
      const next=measure();
      if (next.width===surface.width && next.height===surface.height && next.ratio===surface.ratio) return;
      surface=next;
      game.scale.resize(surface.width,surface.height);
    }
  };
  const observer = new ResizeObserver(syncSurface);
  observer.observe(root);
  engine.events.on('change',syncSurface);
  return game;
}
