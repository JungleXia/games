import { bandPath, circlePath } from './BattleSpace.js';
import { drawElementalThunder } from './ThunderVisuals.js';

const tau = Math.PI*2;

export const artRecipes = {
  'silver-cut':['cut','sparks'],
  'frost-bloom':['crystals','frostRing'],
  'fire-ring':['fire','rings'],
  'chain-bolt':['bolts','nodes'],
  'gold-lance':['lance','diamonds'],
  'blood-crescent':['crescent','claws'],
  'cloud-rain':['rain','mist'],
  'void-spiral':['void','spiral','diamonds'],
  phoenix:['wings','fire','embers'],
  'mirror-beam':['mirror','lance','shield'],
  'five-thunder':['bolts','runeRing','shock'],
  'taiji-field':['taiji','runeRing','rings'],
  'twin-cross':['cross','nodes','sparks'],
  'jade-comet':['comet','petals'],
  'prism-fan':['crystals','fan','diamonds'],
  'razor-line':['lance','cut','rays'],
  'fire-pillar':['pillar','fire','embers'],
  'element-wheel':['elements','runeRing'],
  'sky-bolt':['bolts','shock'],
  'gold-bell':['bell','rings'],
  'clear-wave':['mist','rings','petals'],
  lotus:['petals','lotus','runeRing'],
  'crimson-scissors':['cross','crescent'],
  'soul-vortex':['spiral','mist','nodes'],
  'ink-steps':['void','comet','nodes'],
  'square-grid':['grid','runeRing'],
  'talisman-rain':['scrolls','rain'],
  'seal-stamp':['seal','grid','shock'],
  'portal-hop':['portal','nodes'],
  'blink-slash':['portal','cut','rays'],
  'star-collapse':['void','stars','runeRing'],
  'mountain-cleave':['lance','crescent','mist'],
  'frost-spear':['crystals','lance','frostRing'],
  'red-feather':['wings','petals','shock'],
  'monk-dome':['shield','bell'],
  'healing-links':['nodes','petals','spiral'],
  'hollow-split':['portal','cross','void'],
  'mirror-shards':['mirror','crystals','fan'],
  'ember-storm':['rain','fire','embers'],
  'lightning-net':['bolts','nodes','grid'],
  'cross-portal':['portal','cross','rays'],
  'scarlet-drain':['void','spiral','crescent'],
  'rune-crown':['grid','elements','runeRing'],
  'heaven-rain':['rain','rings','stars','rays'],
  'beast-claw':['claws','mist','sparks'],
  'metal-thunder':['lance','cut','sparks'],
  'wood-thunder':['roots','nodes'],
  'water-thunder':['waves','crystals'],
  'fire-thunder':['fire','flameSpire','embers'],
  'earth-thunder':['rubble','shock','shield'],
  'wolf-fangs':['fangs','claws'],
  'bat-rake':['wings','claws','mist'],
  'venom-pool':['poison','rings'],
  'fox-gale':['waves','frostRing','petals'],
  'stone-crush':['rubble','shock'],
  'web-trap':['web','runeRing'],
  'rust-borer':['spines','lance','embers'],
  'mantis-sickles':['shear','cross'],
  'ape-quake':['rubble','rings','shock'],
  'willow-bind':['roots','mist'],
  'tiger-roar':['waves','fangs','shock'],
  'fire-feathers':['wings','fire','rain'],
  'stag-ice':['spines','crystals','frostRing'],
  'soul-cleaver':['shear','void','lance'],
  'tortoise-break':['rubble','shell','lance'],
  'boss-brush':['crescent','cut','embers'],
  'dragon-surge':['waves','lance','mist'],
  'demon-spark':['flameSpire','void'],
  'demon-rift':['shear','rubble','crescent','rays'],
  'dragon-tide':['waves','spines','shock','mist'],
  'nether-embers':['flameSpire','spiral','runeRing','embers'],
  'silk-sting':['sparks','wings','runeRing'],
  'scorpion-spore':['poison','spines','mist'],
  'banner-gust':['scrolls','waves','sparks'],
  'ghost-burn':['flameSpire','nodes','fire'],
  'banner-bite':['fangs','scrolls','claws'],
  'bone-hinge':['shell','shear','cut'],
  'centipede-scorch':['fire','spines','rings'],
  'minor-shadow':['void','claws','comet'],
  'broken-echo':['mirror','rays','petals'],
  'bone-wisp':['runeRing','nodes','waves'],
  'xin-bloodknife':['crescent','poison','rays'],
  'yin-swords':['lance','spines','nodes'],
  'yu-ink-poison':['seal','poison','scrolls'],
  'ge-soul-flame':['flameSpire','waves','petals'],
  'ice-track':['crystals','spines','waves','rings'],
  'jade-elder':['wings','sparks','spiral'],
  'silkworm-deluge':['wings','spiral','stars','poison'],
  'venom-command':['waves','poison','claws'],
  'venom-fence':['poison','runeRing','roots','shock'],
  'corpse-sigil':['scrolls','void','rays'],
  'beast-banner':['scrolls','fangs','grid','waves'],
  'ghost-mace':['rubble','shell','void'],
  'five-ghosts':['shell','nodes','runeRing','bolts'],
  'mirror-well':['mirror','clear-sheen','diamonds'],
  'mirror-prison':['mirror','grid','crystals','rays'],
  'scarlet-form':['claws','lance','void'],
  'blood-refraction':['cross','crescent','void','spiral']
};

function stroke(ctx, points, color, width = 2) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const next of points.slice(1)) ctx.lineTo(...next);
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.stroke();
}

function ellipse(ctx,x,y,rx,ry,color,width=2,angle=0) {
  ctx.beginPath();
  ctx.ellipse(x,y,Math.max(.1,rx),Math.max(.1,ry),angle,0,tau);
  ctx.strokeStyle=color;
  ctx.lineWidth=width;
  ctx.stroke();
}

function polygon(ctx,points,color) {
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  for (const next of points.slice(1)) ctx.lineTo(...next);
  ctx.closePath();
  ctx.fillStyle=color;
  ctx.fill();
}

function lightning(ctx,x0,y0,x1,y1,seed,color,width) {
  const dx=x1-x0,dy=y1-y0, span=Math.min(13,Math.hypot(dx,dy)*.16);
  const angle=Math.atan2(dy,dx)+Math.PI/2;
  const path=[[x0,y0]];
  for (let n=1;n<7;n++) {
    const bend=Math.sin(n*2.4+seed)*span;
    path.push([x0+dx*n/7+Math.cos(angle)*bend,y0+dy*n/7+Math.sin(angle)*bend]);
  }
  path.push([x1,y1]);
  stroke(ctx,path,color,width);
  stroke(ctx,path,'#fff8ec',Math.max(1,width*.36));
}

export function drawArtRange(ctx, visual, camera, alpha = .8) {
  const { art, origin, center, direction, marks } = visual;
  const { project,w,h } = camera;
  ctx.save();
  ctx.beginPath();
  if (art.geometry === 'radius') circlePath(ctx,project,center.x,center.y,art.radius);
  else if (art.geometry === 'fan') {
    circlePath(ctx,project,origin.x,origin.y,art.radius,{start:direction-art.angle,end:direction+art.angle,sector:true});
  } else if (art.geometry === 'line') bandPath(ctx,project,origin.x,origin.y,direction,0,art.reach,art.radius);
  else if (art.geometry === 'field') bandPath(ctx,project,.5,.5,0,-.465,.465,.42);
  else if (art.geometry === 'chain') {
    for (const mark of marks) circlePath(ctx,project,mark.x,mark.y,.023);
  } else circlePath(ctx,project,center.x,center.y,.035);
  ctx.fillStyle=art.color;
  ctx.globalAlpha=alpha*.10;
  ctx.fill();
  ctx.strokeStyle=art.accent;
  ctx.globalAlpha=alpha*.65;
  ctx.setLineDash([.012*Math.min(w,h),.009*Math.min(w,h)]);
  ctx.lineWidth=1.35;
  ctx.stroke();
  ctx.restore();
}

export function drawArtProjectile(ctx,art,x,y,angle,size,image) {
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.shadowColor=art.color;
  ctx.shadowBlur=10;
  if (image) {
    ctx.rotate(Math.PI/4);
    ctx.drawImage(image,-size*.51,-size*.51,size*1.15,size*1.15);
  } else {
    const heavy = art.mode === '剑雨' ? 1.32 : 1;
    polygon(ctx,[[-size*.8,0],[-size*.28,-size*.15],[size*.94*heavy,0],[-size*.28,size*.15]],art.accent);
    stroke(ctx,[[-size*.52,0],[size*.75*heavy,0]],art.color,2);
  }
  ctx.restore();
}

const layers = {
  cut(ctx,f) {
    ctx.beginPath(); ctx.arc(-f.r*.39,0,f.r*.86,-.72,.72); ctx.strokeStyle=f.accent;ctx.lineWidth=3;ctx.stroke();
    ctx.beginPath(); ctx.arc(-f.r*.22,0,f.r*.76,-.64,.64); ctx.strokeStyle=f.color;ctx.lineWidth=5;ctx.stroke();
  },
  crescent(ctx,f) {
    ctx.beginPath();ctx.moveTo(-f.r*.83,-f.r*.48);ctx.quadraticCurveTo(f.r*.9,-f.r*.16,f.r*.87,f.r*.64);
    ctx.quadraticCurveTo(f.r*.15,f.r*.10,-f.r*.83,-f.r*.48);ctx.fillStyle=f.color;ctx.fill();
  },
  sparks(ctx,f) {
    for(let n=0;n<f.count;n++){
      const a=n/f.count*tau+f.t, r=f.r*(.23+f.t*.72);
      stroke(ctx,[[Math.cos(a)*r*.63,Math.sin(a)*r*.44],[Math.cos(a)*r,Math.sin(a)*r*.7]],f.accent,1.5);
    }
  },
  crystals(ctx,f) {
    for(let n=0;n<f.count;n++){
      const a=n/f.count*tau;
      ctx.save();ctx.rotate(a);ctx.translate(f.r*.42,0);
      polygon(ctx,[[0,-f.r*.13],[f.r*.53,0],[0,f.r*.13],[-f.r*.14,0]],n%2?f.color:f.accent);
      stroke(ctx,[[0,0],[f.r*.52,0]],f.color,1);
      ctx.restore();
    }
  },
  frostRing(ctx,f) { ellipse(ctx,0,0,f.r*.89,f.r*.57,f.accent,3);ellipse(ctx,0,0,f.r*.67,f.r*.41,f.color,1.5); },
  rings(ctx,f) { for(let n=1;n<=3;n++)ellipse(ctx,0,0,f.r*n/3,f.r*n*.165,n===3?f.accent:f.color,1.4+n*.5); },
  fire(ctx,f) {
    for(let n=0;n<f.count;n++){
      const a=n/f.count*tau+f.t*.7, x=Math.cos(a)*f.r*.71,y=Math.sin(a)*f.r*.40;
      ctx.beginPath();ctx.moveTo(x-f.r*.13,y);ctx.quadraticCurveTo(x-f.r*.15,y-f.r*.34,x+f.r*.13,y-f.r*(.37+.14*Math.sin(n)));
      ctx.quadraticCurveTo(x+f.r*.03,y-f.r*.13,x+f.r*.15,y);ctx.closePath();ctx.fillStyle=n%3?f.color:f.accent;ctx.fill();
    }
  },
  embers(ctx,f) { layers.sparks(ctx,{...f,r:f.r*.75});layers.sparks(ctx,{...f,t:f.t+.34,r:f.r*1.09}); },
  bolts(ctx,f) {
    const total=Math.min(f.count,7);
    for(let n=0;n<total;n++) {
      const x=(n-(total-1)/2)*f.r/(total>4?3.1:2.25);
      lightning(ctx,x+f.r*.20,-f.r*(.95+f.t*.32),x,Math.sin(n*2)*f.r*.38,n,f.color,3.8);
    }
  },
  nodes(ctx,f) {
    for(let n=0;n<f.marks.length;n++){
      const [x,y]=f.marks[n];
      const previous=f.marks[n-1];
      if(previous)lightning(ctx,...previous,x,y,n,f.color,2.4);
      ellipse(ctx,x,y,8+f.t*8,5+f.t*5,f.accent,2);
    }
  },
  lance(ctx,f) {
    polygon(ctx,[[-f.r*1.05,-f.r*.07],[f.r*.66,-f.r*.17],[f.r*1.30,0],[f.r*.66,f.r*.17],[-f.r*1.05,f.r*.07]],f.color);
    stroke(ctx,[[-f.r*1.1,0],[f.r*1.32,0]],f.accent,3);
  },
  diamonds(ctx,f) {
    for(let n=0;n<f.count;n++){
      const a=n/f.count*tau+f.t, x=Math.cos(a)*f.r,y=Math.sin(a)*f.r*.67;
      polygon(ctx,[[x-4,y],[x,y-7],[x+4,y],[x,y+7]], f.accent);
    }
  },
  rain(ctx,f) {
    for(let n=0;n<f.count;n++){
      const x=Math.sin(n*2.39)*f.r*.91,y=Math.cos(n*2.39)*f.r*.45;
      stroke(ctx,[[x-f.r*.34,y-f.r*(.61-f.t*.18)],[x,y]],n%3?f.color:f.accent,n%3?2:3.6);
      polygon(ctx,[[x-4,y-5],[x+2,y+4],[x+3,y-9]],f.accent);
    }
  },
  mist(ctx,f) { ellipse(ctx,0,0,f.r*.98,f.r*.37,f.color,5);ellipse(ctx,f.r*.28,-5,f.r*.61,f.r*.18,f.accent,2); },
  void(ctx,f) {
    const r=f.r*.56, fog=ctx.createRadialGradient(0,0,1,0,0,r);
    fog.addColorStop(0,'#170d2b');fog.addColorStop(.61,'#36234c');fog.addColorStop(1,'#2d184800');
    ctx.fillStyle=fog;ctx.fillRect(-r,-r,r*2,r*2);ellipse(ctx,0,0,r,r*.67,f.color,2.5);
  },
  spiral(ctx,f) {
    for(let i=0;i<2;i++) {
      const points=[];
      for(let n=0;n<22;n++){
        const a=n*.27+i*Math.PI+f.t*4, r=f.r*(1-n/24);
        points.push([Math.cos(a)*r,Math.sin(a)*r*.67]);
      }
      stroke(ctx,points,i?f.accent:f.color,3);
    }
  },
  wings(ctx,f) {
    for(const sign of [-1,1]) {
      ctx.beginPath();ctx.moveTo(0,12);ctx.quadraticCurveTo(sign*f.r*1.1,f.r*.25,sign*f.r*.97,-f.r*.78);
      ctx.quadraticCurveTo(sign*f.r*.51,-f.r*.26,0,12);ctx.fillStyle=f.color;ctx.fill();
      for(let n=1;n<=5;n++)stroke(ctx,[[0,9],[sign*f.r*.61,-f.r*n*.095],[sign*f.r*(.78+n*.04),-f.r*(.25+n*.10)]],f.accent,1.5);
    }
  },
  mirror(ctx,f) { ellipse(ctx,0,-f.r*.13,f.r*.38,f.r*.44,f.accent,4);ellipse(ctx,0,-f.r*.13,f.r*.29,f.r*.33,f.color,2); },
  'clear-sheen'(ctx,f) { ellipse(ctx,0,0,f.r*.82,f.r*.46,f.accent,1.6,-.33);layers.sparks(ctx,f); },
  shield(ctx,f) {
    ctx.beginPath();ctx.ellipse(0,0,f.r*.75,f.r*.58,0,Math.PI,tau);ctx.strokeStyle=f.accent;ctx.lineWidth=3;ctx.stroke();
    ellipse(ctx,0,0,f.r*.75,f.r*.24,f.color,2);
  },
  runeRing(ctx,f) {
    ellipse(ctx,0,0,f.r*.95,f.r*.61,f.color,2);
    for(let n=0;n<f.count;n++){
      const a=n/f.count*tau+f.t*.6,x=Math.cos(a)*f.r*.82,y=Math.sin(a)*f.r*.50;
      stroke(ctx,[[x-3,y-3],[x,y],[x+4,y-3],[x+1,y+5]],f.accent,1.6);
    }
  },
  shock(ctx,f) { ellipse(ctx,0,0,f.r*1.05,f.r*.49,f.accent,4*(1-f.t)+1); },
  taiji(ctx,f) {
    const r=f.r*.52;
    ellipse(ctx,0,0,r*1.5,r*.75,f.accent,3);
    ctx.beginPath();ctx.arc(0,0,r,Math.PI,0);ctx.arc(r*.50,0,r*.50,0,Math.PI);ctx.arc(-r*.50,0,r*.50,0,Math.PI,true);
    ctx.fillStyle=f.color;ctx.fill();
    ellipse(ctx,-r*.5,0,4,4,f.accent,2);ellipse(ctx,r*.5,0,4,4,f.accent,2);
  },
  cross(ctx,f) {
    stroke(ctx,[[-f.r*.91,-f.r*.65],[f.r*.94,f.r*.53]],f.color,5);
    stroke(ctx,[[-f.r*.92,f.r*.61],[f.r*.86,-f.r*.63]],f.accent,4);
  },
  comet(ctx,f) {
    stroke(ctx,[[-f.r,-f.r*.14],[-f.r*.62,-f.r*.52],[f.r*.66,-f.r*.06],[f.r,0]],f.color,4);
    ellipse(ctx,f.r*.68,-f.r*.07,f.r*.22,f.r*.12,f.accent,3);
  },
  petals(ctx,f) {
    for(let n=0;n<f.count;n++){
      const a=n/f.count*tau+f.t*.45;
      ellipse(ctx,Math.cos(a)*f.r*.57,Math.sin(a)*f.r*.39,f.r*.15,f.r*.065,n%2?f.accent:f.color,2,a);
    }
  },
  fan(ctx,f) {
    for(let n=0;n<f.count;n++){
      const a=(n/(f.count-1)-.5)*1.6;
      stroke(ctx,[[0,0],[Math.cos(a)*f.r,Math.sin(a)*f.r]],n%2?f.accent:f.color,2);
    }
  },
  rays(ctx,f){
    for(let n=0;n<f.count;n++){
      const a=n/f.count*tau;
      stroke(ctx,[[Math.cos(a)*f.r*.54,Math.sin(a)*f.r*.42],[Math.cos(a)*f.r*1.11,Math.sin(a)*f.r*.77]],f.accent,1.3);
    }
  },
  pillar(ctx,f) {
    polygon(ctx,[[-f.r*.35,0],[-f.r*.23,-f.r*.78],[0,-f.r*1.34],[f.r*.28,-f.r*.78],[f.r*.34,0]],f.color);
    stroke(ctx,[[0,8],[0,-f.r*.98]],f.accent,4);
  },
  elements(ctx,f) {
    const elements=['#8de6ba','#fce68e','#80bfff','#f88d77','#e0a9ff'];
    for(let n=0;n<5;n++){
      const a=n/5*tau+f.t, x=Math.cos(a)*f.r*.76, y=Math.sin(a)*f.r*.50;
      ellipse(ctx,x,y,f.r*.17,f.r*.17,elements[n],3);ellipse(ctx,x,y,f.r*.09,f.r*.09,f.accent,2);
    }
  },
  bell(ctx,f) {
    ctx.beginPath();ctx.moveTo(-f.r*.58,0);ctx.quadraticCurveTo(-f.r*.29,-f.r*.44,-f.r*.29,-f.r*.57);
    ctx.quadraticCurveTo(0,-f.r*.95,f.r*.29,-f.r*.57);ctx.quadraticCurveTo(f.r*.29,-f.r*.44,f.r*.58,0);
    ctx.strokeStyle=f.accent;ctx.lineWidth=4;ctx.stroke();ellipse(ctx,0,0,f.r*.58,f.r*.16,f.color,3.5);
  },
  lotus(ctx,f) {
    for(let n=0;n<8;n++){
      const a=n/8*tau+f.t*.4;
      ctx.save();ctx.rotate(a);
      ctx.beginPath();ctx.moveTo(0,0);ctx.quadraticCurveTo(f.r*.18,-f.r*.25,f.r*.86,0);
      ctx.quadraticCurveTo(f.r*.18,f.r*.25,0,0);ctx.strokeStyle=n%2?f.color:f.accent;ctx.lineWidth=2;ctx.stroke();ctx.restore();
    }
  },
  grid(ctx,f){
    ctx.save();ctx.rotate(Math.PI/4+f.t*.18);
    for(let i=1;i<=3;i++){
      const s=f.r*.26*i;
      ctx.strokeStyle=i===2?f.accent:f.color;ctx.lineWidth=1.8;ctx.strokeRect(-s,-s,s*2,s*2);
    }
    ctx.restore();
  },
  scrolls(ctx,f) {
    for(let n=0;n<f.count;n++){
      const x=Math.sin(n*2.6)*f.r*.78,y=Math.cos(n*2.6)*f.r*.61;
      ctx.fillStyle=n%2?f.color:f.accent;ctx.fillRect(x-3,y-9,6,14);
      stroke(ctx,[[x-1,y-6],[x+2,y-1],[x,y+2]],'#91563a',1);
    }
  },
  seal(ctx,f) {
    const s=f.r*.40;
    ctx.strokeStyle=f.color;ctx.lineWidth=4;ctx.strokeRect(-s,-s,s*2,s*2);
    stroke(ctx,[[-s*.66,-s*.28],[s*.66,-s*.28],[s*.66,s*.34],[-s*.25,s*.34],[-s*.25,-s*.7]],f.accent,2.6);
  },
  portal(ctx,f) {
    ellipse(ctx,-f.r*.37,0,f.r*.25,f.r*.55,f.color,4,-.28);
    ellipse(ctx,f.r*.43,0,f.r*.25,f.r*.55,f.accent,3,.28);
  },
  stars(ctx,f) {
    for(let n=0;n<f.count;n++){
      const a=n*2.399+f.t*.3,r=f.r*(.27+(n%5)*.16),x=Math.cos(a)*r,y=Math.sin(a)*r*.66;
      polygon(ctx,[[x,y-8],[x+2,y-2],[x+7,y],[x+2,y+2],[x,y+8],[x-2,y+2],[x-7,y],[x-2,y-2]],n%2?f.accent:f.color);
    }
  },
  claws(ctx,f) {
    for(let n=-1;n<=1;n++){
      ctx.beginPath();ctx.moveTo(-f.r*.88,n*11-10);ctx.quadraticCurveTo(0,n*12+4,f.r*.86,n*12+22);
      ctx.strokeStyle=n===0?f.accent:f.color;ctx.lineWidth=n===0?4:3;ctx.stroke();
    }
  },
  fangs(ctx,f) {
    for (const side of [-1,1]) {
      for (let row=0;row<4;row++) {
        const x=(row-1.5)*f.r*.36, y=side*f.r*.48;
        polygon(ctx,[[x-f.r*.13,y],[x+f.r*.09,y],[x+f.r*.14,y-side*f.r*.41]],row%2?f.color:f.accent);
      }
    }
  },
  waves(ctx,f) {
    for(let n=1;n<=4;n++){
      ctx.beginPath();
      ctx.moveTo(-f.r*.96,-f.r*.47+n*f.r*.21);
      ctx.bezierCurveTo(-f.r*.32,-f.r*.98+n*f.r*.20,f.r*.30,f.r*.06+n*f.r*.18,f.r*.98,-f.r*.57+n*f.r*.19);
      ctx.lineWidth=2+n*.7;ctx.strokeStyle=n%2?f.color:f.accent;ctx.stroke();
    }
  },
  poison(ctx,f) {
    for (let row=0;row<6;row++) {
      const angle=row*2.399+f.t, r=f.r*(.3+(row%3)*.2);
      const x=Math.cos(angle)*r,y=Math.sin(angle)*r*.53-f.t*12;
      ellipse(ctx,x,y,4+f.r*.085,3+f.r*.065,row%2?f.color:f.accent,2.6);
    }
  },
  rubble(ctx,f) {
    for(let n=0;n<7;n++){
      const a=n*tau/7+f.t*.31,r=f.r*(.26+f.t*.57);
      const x=Math.cos(a)*r,y=Math.sin(a)*r*.49;
      const s=f.r*(.08+(n%3)*.04);
      polygon(ctx,[[x-s,y],[x-s*.4,y-s],[x+s*.4,y-s*.7],[x+s,y+s*.4],[x-s*.2,y+s]],n%3?f.color:f.accent);
    }
  },
  web(ctx,f) {
    for(let n=0;n<8;n++){
      const a=n*tau/8;
      stroke(ctx,[[0,0],[Math.cos(a)*f.r,Math.sin(a)*f.r*.64]],f.accent,1.2);
    }
    for(const radius of [.3,.56,.88]) {
      const points=Array.from({ length:9 },(_,i)=>[Math.cos(i*tau/8)*f.r*radius,Math.sin(i*tau/8)*f.r*radius*.64]);
      stroke(ctx,points,f.color,2);
    }
  },
  roots(ctx,f) {
    for(let n=0;n<6;n++){
      const x=(n-2.5)*f.r*.3;
      const bend=Math.sin(n*2.1)*f.r*.21;
      stroke(ctx,[[x,f.r*.53],[x+bend,.16*f.r],[x-bend,-.21*f.r],[x+bend,-.54*f.r]],f.color,3.6);
      stroke(ctx,[[x+bend,.16*f.r],[x+f.r*.22,.12*f.r],[x+f.r*.27,-.06*f.r]],f.accent,1.6);
    }
  },
  spines(ctx,f) {
    for(let n=0;n<6;n++){
      const x=(n-2.5)*f.r*.29, y=Math.cos(n)*f.r*.15;
      polygon(ctx,[[x-f.r*.085,y],[x+f.r*.049,y-f.r*(.31+(n%3)*.13)],[x+f.r*.09,y+.05*f.r]],n%2?f.accent:f.color);
    }
  },
  shear(ctx,f) {
    for(const side of [-1,1]){
      ctx.beginPath();ctx.moveTo(-f.r*.8,side*f.r*.49);
      ctx.quadraticCurveTo(-f.r*.05,-side*f.r*.26,f.r*.91,side*f.r*.26);
      ctx.strokeStyle=side===1?f.accent:f.color;ctx.lineWidth=4;ctx.stroke();
    }
  },
  shell(ctx,f) {
    for (const x of [-.32,.32]) {
      const points=Array.from({length:7},(_,i)=>[f.r*(x+.41*Math.cos(i*tau/6)),f.r*.37*Math.sin(i*tau/6)]);
      stroke(ctx,points,f.accent,3);
    }
  },
  flameSpire(ctx,f) {
    for (let n=0;n<4;n++) {
      const x=(n-1.5)*f.r*.35, size=f.r*(.63+(n%3)*.13);
      polygon(ctx,[[x-size*.15,0],[x+size*.13,-size*.32],[x-size*.04,-size],[x+size*.34,-size*.29],[x+size*.19,0]],n%2?f.accent:f.color);
    }
  }
};

const directed = new Set(['line','fan']);

export function drawArtImpact(ctx,visual,camera,time,quality = '高',texture) {
  const { art, center, origin, aim, marks } = visual;
  const { w:width,h:height,project }=camera;
  const progress = Math.min(1,Math.max(0,time));
  if (art.element) drawElementalThunder(ctx,visual,camera,progress,quality);
  const p=project(art.geometry==='field'?{x:.5,y:.58}:center);
  const size = Math.min(width,height)*p.scale;
  const radius = Math.max(20,Math.min(size*.46,size*(art.radius || .10)*(art.geometry==='line' ? 3.5 : 1.45)));
  const x=p.x,y=p.y-8*p.scale;
  let angle=0;
  if (directed.has(art.geometry)) {
    const a=project(aim),o=project(origin);
    angle=Math.atan2(a.y-o.y,a.x-o.x);
  }
  ctx.save();
  ctx.translate(x,y);
  ctx.rotate(angle);
  ctx.globalAlpha = (1-progress)**1.12;
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.shadowColor=art.color;
  ctx.shadowBlur=quality==='高'?12:0;
  if (texture?.width && texture.height) {
    const extent=radius*(1.3+progress*.6);
    const scale=Math.min(extent*2.18/texture.width,extent*1.75/texture.height);
    const tw=texture.width*scale, th=texture.height*scale;
    ctx.save();
    ctx.globalCompositeOperation='screen';
    ctx.globalAlpha*=quality==='低'?.56:.84;
    ctx.shadowBlur=0;
    ctx.drawImage(texture,-tw/2,-th*.6,tw,th);
    ctx.restore();
  }
  const cos=Math.cos(angle),sin=Math.sin(angle);
  const spec = { r:radius*(.69+progress*.58), t:progress, color:art.color, accent:art.accent,
    count:quality==='低'?Math.min(art.motifs,6):art.motifs, marks: marks.map(mark => {
      const p=project(mark);
      const dx=p.x-x,dy=p.y-y;
      return [dx*cos+dy*sin,dy*cos-dx*sin];
    }) };
  for (const layer of artRecipes[art.style]) layers[layer](ctx,spec);
  ctx.restore();
}

export function drawMonsterImpact(ctx,cast,camera,progress,quality,texture) {
  const { profile } = cast;
  for (const area of cast.areas) {
    const center = area.kind === 'fan' ? { x:area.x+Math.cos(area.angle)*area.radius*.58,
      y:area.y+Math.sin(area.angle)*area.radius*.58 } : { x:area.x,y:area.y };
    const directed = area.kind === 'band' || area.kind === 'fan';
    const angle = area.angle ?? cast.heading;
    const aim = { x:center.x+Math.cos(angle)*.13, y:center.y+Math.sin(angle)*.13 };
    const art = { style:profile.style, color:profile.color, accent:profile.accent, motifs:5,
      geometry:directed ? 'line' : 'radius', radius:area.kind==='band' ? area.radius*1.12 : area.radius };
    drawArtImpact(ctx,{ art, center, origin:center, aim, marks:[] },camera,progress,quality,texture);
  }
}
