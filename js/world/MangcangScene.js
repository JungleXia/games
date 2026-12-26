import * as T from "../../assets/vendor/three-r160.module.js";

import {EncounterEffects,shankui,yude,templeCourt} from "./ChapterPerformance.js";
import {templeMaster,CiyunArts,ciyunFrame,ciyunMark} from "./CiyunMasters.js";
import {library} from "./SwordLibrary.js";
import {PaintedActors} from "./PaintedActors.js?v=20261213b";
import {ChapterBackdrop} from "./ChapterBackdrop.js";
import {lateEncounterArt,regionalArt} from "./CampaignArt.js";
import {shankuiMotion,shankuiSwordTime} from "./ShankuiPerformance.js";
import {forestMove} from "./ForestPerformance.js";
import {RiverFurnaceArts} from "./RiverFurnaceArts.js";
import {RiverWardArts} from "./RiverWardArts.js";
import {ColdDrakeArts,coldDrakePose} from "./ColdDrakeArts.js";
import {riverWave} from "./RiverApproach.js";
import {RiverEscortArts} from "./RiverEscortArts.js";
import {RiverSeamArts} from "./RiverSeamArts.js";
import {BaimanSwarmArts} from "./BaimanSwarmArts.js";
import {EastSeaVoyageArts} from "./EastSeaVoyageArts.js";
import {NorthSeaFinaleArts} from "./NorthSeaFinaleArts.js";
import {IllusionPalaceArts} from "./IllusionPalaceArts.js";
import {createCameraState, stepCameraRig} from "./CameraRig.js";
import {DioramaStage} from "./DioramaStage.js";
import {SwordVfx, computeSwordArc} from "./SwordVfx.js?v=20261213b";

const encounterArt={
  4:{name:"trialApe",widths:[2.9,3.15,4.0,3.4]},
  14:{name:"twinSnake",widths:[3.2,3.45,3.7,3.35]},
  19:{name:"beautyPython",widths:[3.3,3.65,3.95,3.5]},
  24:{name:"stoneSnake",widths:[4.2,4.45,4.7,4.3]},
  29:{name:"mao",widths:[2.0,2.9,3.25,2.5]},
  34:{name:"qin",widths:[2.35,2.95,3.75,2.9]},
  39:{name:"yude",widths:[2.25,2.75,3.45,2.7]},
  49:{name:"fayuan",widths:[1.95,2.2,2.9,2.25]},
  54:{name:"yuChiyuan",widths:[1.85,2.75,3.4,2.5]},
  64:{name:"zhuE",widths:[2.25,2.7,3.1,2.8]},
  74:{name:"zhitong",widths:[2.2,3.15,2.25,2.9]},
  84:{name:"yagada",widths:[2.1,3.1,3.6,2.75]},
  89:{name:"luoNiao",widths:[2.15,2.9,3.4,2.7]}
};

const ciyunStrikes={
  54:{pose:0,width:5.4,toPlayer:true},
  64:{pose:1,width:4.0,toPlayer:false},
  84:{pose:2,width:5.7,toPlayer:true},
  89:{pose:3,width:4.8,toPlayer:true}
};

const attackFamilyFrame={"连击":0,"压阵":1,"封剑":2,"毒煞":3,"护身":4,"催潮":5};

export class MangcangScene {
  constructor(container) {
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true});
    this.renderer=renderer;
    container.append(renderer.domElement);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.6));
    renderer.outputColorSpace=T.SRGBColorSpace;
    this.scene=new T.Scene();
    this.landColor=new T.Color(0xc3d7ca);
    this.scene.background=this.landColor;
    this.backdrop=new ChapterBackdrop(container);
    this.scene.fog=new T.FogExp2(0xbbd0c2,.013);
    this.camera=new T.PerspectiveCamera(44,1,.1,300);
    this.hemiLight=new T.HemisphereLight(0xffefd7,0x587366,2.2);
    this.scene.add(this.hemiLight);
    this.dirLight=new T.DirectionalLight(0xffdda0,2.3);
    this.dirLight.position.set(-18,40,-10);
    this.scene.add(this.dirLight);
    this.diorama=new DioramaStage(this.scene,this.hemiLight,this.dirLight);
    this.swordVfx=new SwordVfx(this.scene);
    this.cameraState=createCameraState();
    this.enemyHits=new Map();
    this.tilt={x:0,y:0,targetX:0,targetY:0};
    container.addEventListener("pointermove",e=>{
      const r=container.getBoundingClientRect();
      if(!r.width||!r.height)return;
      this.tilt.targetX=((e.clientX-r.left)/r.width-.5)*2;
      this.tilt.targetY=((e.clientY-r.top)/r.height-.5)*2;
    },{passive:true});
    container.addEventListener("pointerleave",()=>{this.tilt.targetX=0;this.tilt.targetY=0;},{passive:true});
    container.addEventListener("pointerup",()=>{this.tilt.targetX=0;this.tilt.targetY=0;},{passive:true});
    this.reducedMotion=window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches??false;
    this.forms={box:new T.BoxGeometry(),orb:new T.IcosahedronGeometry(1,1),
      trunk:new T.CylinderGeometry(.82,1,1,8), peak:new T.ConeGeometry(1,1,7)};
    this.materials=new Map();
    this.buildValley();
    this.valley=new T.Group();
    for(const m of [...this.scene.children])if(m.isMesh)this.valley.add(m);
    this.scene.add(this.valley);
    this.temple=templeCourt(this);this.effects=new EncounterEffects(this);this.ciyunArts=new CiyunArts(this);
    this.art=new PaintedActors();
    this.furnaceArts=null;
    this.wardArts=null;
    this.coldDrakeArts=null;
    this.riverEscortArts=null;
    this.seamArts=null;
    this.baimanArts=null;
    this.eastSeaArts=null;
    this.northSeaArts=null;
    this.palaceArts=null;
    this.valleyProps=[
      {position:[-10,0,-9],pose:0,width:9.4},
      {position:[11,0,-12],pose:0,width:11},
      {position:[-7,0,-5],pose:2,width:3.9},
      {position:[8,0,-6],pose:3,width:3.1}
    ].map(prop=>{
      const sprite=this.group();
      this.valley.add(sprite);
      sprite.position.set(...prop.position);
      return {...prop,sprite};
    });
    this.shankuiPine=this.group();
    this.valley.add(this.shankuiPine);
    this.shankuiPine.position.set(-3.35,0,-5.1);
    this.shankuiPine.visible=false;
    this.forestStrike=this.group();
    this.forestDebris=this.group();
    this.paintedWard=this.group();
    this.paintedSwordArc=this.group();
    this.ciyunStrike=this.group();
    this.campaignStrike=this.group();
    this.cultivationFlash=this.group();
    this.trialArt={marker:this.group(),strike:this.group(),flash:this.group(),at:-Infinity};
    this.enemies=new Map();
    this.fighters=new Map();
    this.hero=this.person(0x8b483d);
    this.hero.position.set(6.9,0,-2);
    this.caption(this.hero,"李英琼",4.4);
    this.teacher=this.group();
    this.teacher.position.set(8,.1,-1);
    this.caption(this.teacher,"醉道人",4.4);
    this.teacher.visible=false;
    this.apes=[this.beast(false),this.beast(false),this.beast(false)];
    this.ring=this.mesh(new T.TorusGeometry(2.9,.09,5,45),0xc65036);
    this.ring.rotation.x=Math.PI/2;
    this.shield=this.mesh(new T.TorusGeometry(3.2,.10,5,45),0xdfc86e);
    this.shield.rotation.x=Math.PI/2;
    this.purple=this.blade(0xa678ff);
    this.purple.scale.setScalar(2);
    this.resizeObserver=new ResizeObserver(()=>{
      const {clientWidth:w,clientHeight:h}=container;
      if(!w||!h)return;
      renderer.setSize(w,h,false);
      this.camera.aspect=w/h;
      this.camera.position.set(4,18,Math.max(27,24/this.camera.aspect));
      this.camera.lookAt(0,1,-4);
      this.camera.updateProjectionMatrix();
    });
    this.resizeObserver.observe(container);
  }
  mesh(form,color,parent=this.scene) {
    if(!this.materials.has(color)) this.materials.set(color,new T.MeshStandardMaterial({color,flatShading:true,roughness:1}));
    const m=new T.Mesh(form,this.materials.get(color));
    parent.add(m);
    return m;
  }
  piece(type,color,x,y,z,sx,sy,sz,parent=this.scene) {
    const m=this.mesh(this.forms[type],color,parent);
    m.position.set(x,y,z);
    m.scale.set(sx,sy,sz);
    return m;
  }
  paintSurface(mesh,filename,repeat,color,loaded){
    const url=new URL("../../assets/production/web/"+filename+".webp",import.meta.url);
    new T.TextureLoader().load(url.href,texture=>{
      texture.colorSpace=T.SRGBColorSpace;
      texture.wrapS=texture.wrapT=T.RepeatWrapping;
      texture.repeat.set(...repeat);
      texture.anisotropy=Math.min(4,this.renderer.capabilities.getMaxAnisotropy());
      mesh.material.map=texture;
      mesh.material.color.set(color);
      mesh.material.needsUpdate=true;
      loaded?.(texture);
    });
  }
  buildValley() {
    const p=this.piece.bind(this);
    const ground=p("box",0x819a71,0,-1.2,0,180,2,180);
    this.paintSurface(ground,"mangcang-floor-material",[25,25],0xa1aaa3);
    const stream=p("box",0x519896,0,-.09,1.6,7,.15,135);
    this.paintSurface(stream,"stream-material",[1,18],0xa0b1a8,t=>{this.streamMap=t;});
    for(let i=0;i<22;i++) p("orb",0x96c5ae,(i%3-1)*1.9,0,(i*7)%52-22,1.3,.08,.22);
    const log=p("trunk",0x74583f,0,.62,2,.85,11,.85);
    log.rotation.z=Math.PI/2;
    const deck=p("box",0x9f895a,0,1.17,2,11,.19,1.1);
    this.paintSurface(log,"bridge-material",[2,1],0xb1a090,temp=>{
      const top=temp.clone();
      top.rotation=Math.PI/2;
      top.repeat.set(2,1);
      deck.material.map=top;
      deck.material.color.set(0xb1a090);
      deck.material.needsUpdate=true;
    });
    const batches=new Map();
    for(const m of this.scene.children.filter(o=>o.isMesh)){
      const key=m.geometry.uuid+m.material.uuid;
      if(!batches.has(key))batches.set(key,[]);
      batches.get(key).push(m);
    }
    for(const list of batches.values()){
      if(list.length<2)continue;
      const batch=new T.InstancedMesh(list[0].geometry,list[0].material,list.length);
      list.forEach((m,i)=>{m.updateMatrix();batch.setMatrixAt(i,m.matrix);this.scene.remove(m);});
      this.scene.add(batch);
    }
  }
  group(){
    const group=new T.Group();this.scene.add(group);return group;
  }
  person(robe){
    const g=this.group(),p=(...args)=>this.piece(...args,g);
    p("peak",robe,0,1.1,0,.92,2.2,.8);
    p("orb",robe,0,1.95,0,.58,.65,.37);
    for(const side of [-1,1]){
      p("trunk",robe,.58*side,1.86,-.08,.23,.82,.23).rotation.z=side*.48;
      p("orb",0xd8ae8c,.77*side,1.52,-.1,.16,.19,.16);
    }
    p("orb",0xd8ae8c,0,2.8,0,.44,.55,.45);
    p("orb",0x373a34,0,3.28,-.05,.39,.28,.38);
    p("box",0xd5bc85,0,1.35,0,1.08,.18,.8);
    return g;
  }
  beast(boss,hostile=false,name="山魈"){
    const g=this.group();
    const fur=boss?0x633a30:hostile?0x534e42:0x9b7752;
    const p=(...args)=>this.piece(...args,g);
    p("orb",fur,0,1.04,0,.72,1,.56);
    p("orb",fur,0,1.95,.12,.53,.52,.43);
    p("orb",boss?0xa45840:0xceaa80,0,1.86,.46,.43,.32,.19);
    for(const sign of [-1,1]){
      p("orb",fur,sign*.69,.95,.14,.28,.95,.3).rotation.z=sign*.2;
      p("orb",fur,sign*.38,.42,-.07,.25,.48,.29);
      if(boss)p("peak",0xd6c4a4,sign*.25,1.61,.55,.09,.42,.1).rotation.z=Math.PI;
    }
    if(boss){g.scale.setScalar(2.15);this.caption(g,name,3.2);}
    return g;
  }
  enemy(game,foe){
    const main=foe.boss||foe.captain,name=game.stage.foe?.name||"山魈";
    if(main && game.index===2)return shankui(this);
    if(main && ciyunMark(game.index))return templeMaster(this,game.index);
    if(main && game.index===39)return yude(this);
    if(game.riverStage && !(main && [84,89].includes(game.index))){
      const g=this.beast(false,true);
      if(main)this.caption(g,name,3.7);
      return g;
    }
    if(!game.riverStage && game.index>=25 && game.index<99 && !main){
      const monk=this.person(0x57463d);
      this.piece("box",0xbbb7a3,.89,1.95,.18,.15,1.35,.11,monk).rotation.z=-.25;
      return monk;
    }
    if(main && [15,20,25].includes(game.index+1)){
      const snake=this.group(),tone=game.index===19?0x50755d:0x786143;
      for(let i=0;i<10;i++){const a=i*.58;this.piece("orb",tone,Math.sin(a)*1.6,.38+i*.14,Math.cos(a)*1.15,.72,.55,.84,snake);}
      for(const sign of (game.index===14?[-1,1]:[0])){
        const x=-.8+sign*.55;
        this.piece("orb",tone,x,2.1,.96,.61,.56,.87,snake);
        this.piece("orb",0xd4b765,x+.27,2.28,1.56,.11,.09,.08,snake);
      }
      this.caption(snake,name.split("·").pop(),3.3);return snake;
    }
    if(main && [30,35,40,50,55,65,75,85,90,125,250,325,350].includes(game.index+1)){
      const g=this.person(game.index===249?0x40592f:0x804645);
      g.scale.setScalar(1.65);this.caption(g,name.split("·").pop(),4);
      return g;
    }
    return this.beast(main,true,main?name:game.stage.name);
  }
  blade(color){
    const g=this.group();
    this.piece("peak",color,0,.8,0,.19,2,.14,g);
    this.piece("box",0xd5ab5b,0,-.18,0,.65,.13,.14,g);
    this.piece("box",0x624733,0,-.46,0,.13,.5,.13,g);
    return g;
  }
  caption(parent,text,y){
    const canvas=document.createElement("canvas");canvas.width=384;canvas.height=64;
    const c=canvas.getContext("2d");c.font='bold 32px "Microsoft YaHei",sans-serif';c.textAlign="center";
    c.lineWidth=5;c.strokeStyle="#153029";c.strokeText(text,192,44);c.fillStyle="#fff6da";c.fillText(text,192,44);
    const texture=new T.CanvasTexture(canvas);
    const s=new T.Sprite(new T.SpriteMaterial({map:texture,depthTest:false}));
    parent.add(s);s.position.y=y;s.scale.set(7.4,1.25,1);s.renderOrder=2;return s;
  }
  drawEncounterArt(game,shankuiFrame,forestFrame,templeFrame) {
    const {index, warning, time, enemyImpact} = game;
    const impactAge = time - (enemyImpact?.at ?? -Infinity);
    const reacting = impactAge >= 0 && impactAge < .4;
    const windup = warning > 0;
    const strikePose = reacting ? 3 : windup ? (warning < .44 ? 2 : 1) : 0;

    const featured=encounterArt[index] ?? lateEncounterArt[index+1];


    for (const foe of game.foes) {
      const model = this.enemies.get(foe.id);
      if (index < 2) this.art.draw(model, "chaser", index === 1 ? strikePose : 0, 2.65);
      else if (shankuiFrame && foe.boss) this.drawShankui(model,shankuiFrame);
      else if (game.stage.foe?.name?.includes("木魃")) {
        const pose=forestFrame?.sourceId===foe.id?forestFrame.pose:0;
        this.art.draw(model,"wood",pose,game.rules.elite?3.55:2.75);
      }
      else if (featured && (foe.captain || foe.boss)) {
        const pose=game.coldDrake?coldDrakePose(game):
          ciyunMark(index)?(templeFrame?.sourceId===foe.id?templeFrame.pose:0):
          reacting && enemyImpact.kind==="counter"?3:reacting?2:windup?1:0;
        this.art.draw(model,featured.name,pose,featured.widths[pose]);
      }else if(game.riverStage){
        const regional=regionalArt[2];
        const caster=game.liveCast?.source||game.attackCaster;
        const pose=enemyImpact?.sourceId===foe.id && reacting?strikePose:caster===foe && windup?strikePose:0;
        this.art.draw(model,regional.name,pose,regional.widths[pose]*(foe.captain?1.48:1.14));
        const sprite=model.userData.artSprite;
        if(sprite)sprite.material.color.set(game.wardTrial?.slows(foe,time)?0xa7daec:foe.captain?0xd9ffe6:0xffffff);
      }else if (index>=25 && index<99 && ![84,89].includes(index) && !foe.captain && !foe.boss) {
        const widths=[2.7,3.2,2.05,1.9];
        this.art.draw(model,"ciyunGuard",strikePose,widths[strikePose]);
      }else if(index>=99){
        const regional=regionalArt[game.rules.realm];
        if(regional)this.art.draw(model,regional.name,strikePose,regional.widths[strikePose]);
      }
    }
  }
  drawShankui(model,frame) {
    const extra={brace:0,spring:1,back:2,recover:3};
    const fallback={brace:1,spring:2,back:3,recover:3};
    const pose=frame.pose;
    const alternate=typeof pose==="string" && this.art.frames.has("shankui-turns");
    this.art.draw(model,alternate?"shankui-turns":"shankui",alternate?extra[pose]:fallback[pose]??pose,frame.width);
    const {body,arms,caption}=model.userData.pose;
    const sprite=model.userData.artSprite;
    caption.visible=frame.opacity>.55;
    if(sprite?.visible){
      sprite.material.rotation=frame.lean;
      sprite.material.opacity=frame.opacity;
      sprite.scale.y*=frame.squash;
      caption.position.y=sprite.scale.y*.95+.58;
      if(model.userData.artShadow)model.userData.artShadow.visible=frame.opacity>.45;
    }else{
      body.scale.y=frame.squash;
      body.rotation.x=frame.pose==="back"?.4:.08;
      for(const arm of arms)arm.rotation.x=frame.pose===2?-1.3:0;
    }
  }
  drawForestStrike(game,frame) {
    const cut=!frame?.preparing && game.enemyImpact?.kind==="counter";
    const wood=frame?.kind==="wood";
    this.forestStrike.visible=Boolean(frame && (!wood || frame.progress>0));
    this.forestDebris.visible=Boolean(frame && cut);
    if(!this.forestStrike.visible)return;

    const pose=wood?0:cut?2:1;
    const size=wood?2.8+frame.progress*.8:3.5+frame.progress*1.8;
    this.forestStrike.position.set(frame.x,frame.y+.25,frame.z);
    this.art.draw(this.forestStrike,"forest-strikes",pose,size);
    const effect=this.forestStrike.userData.artSprite;
    if(effect)effect.material.opacity=frame.preparing?.74:1-frame.progress;

    if(this.forestDebris.visible){
      this.forestDebris.position.set(frame.x,.45,frame.z);
      this.art.draw(this.forestDebris,"forest-strikes",3,2.2+frame.progress*2.1);
      const debris=this.forestDebris.userData.artSprite;
      if(debris)debris.material.opacity=1-frame.progress;
    }
  }
  drawCiyunStrike(game) {
    const effect=ciyunStrikes[game.index], recent=game.enemyImpact;
    const caster=effect && game.foes.find(foe=>foe.captain || foe.boss);
    const age=game.time-(recent?.at ?? -Infinity);
    const hit=recent?.kind==="hit" && age>=0 && age<.46;
    const opening=game.warning>0 && game.warning<=.48;
    this.ciyunStrike.visible=Boolean(caster && game.phase==="fight" && (opening || hit));
    if(!this.ciyunStrike.visible)return;
    const flight=hit?Math.min(1,age/.32):0;
    const reach=effect.toPlayer?flight:0;
    this.ciyunStrike.position.set(caster.x*(1-reach),1.1-.7*reach,caster.z+(5-caster.z)*reach);
    this.art.draw(this.ciyunStrike,"ciyunStrikes",effect.pose,effect.width*(.7+.46*flight));
  }
  drawCampaignEffects(game) {
    const foe=game.stage.foe;
    const impact=game.enemyImpact;
    const age=game.time-(impact?.at ?? -Infinity);
    const hit=impact?.kind==="hit" && age>=0 && age<.48;
    const wave=riverWave(game);
    const outline=game.warning>0 && game.warning<=(wave?1.05:.4);
    const caster=!game.coldDrake && (game.index>=99 || wave) && foe?game.liveCast?.source||game.attackCaster:null;
    const cut=wave && impact?.kind==="counter" && age>=0 && age<.48;
    const source=wave && (cut || hit)?impact:caster;
    this.campaignStrike.visible=Boolean(source && game.phase==="fight" && !game.finisher && (outline||hit||cut));
    if(this.campaignStrike.visible){
      const guarding=foe.family==="护身";
      const flight=cut?.18:hit&&!guarding?Math.min(1,age/.35):0;
      const waveRise=wave && outline?1-game.warning/1.05:1;
      const offset=wave && outline?.85:0;
      this.campaignStrike.position.set(source.x*(1-flight),wave?.65:.9,source.z+(5-source.z)*flight+offset);
      const width=wave?3.95+.5*waveRise+1.45*flight:3.1+2.1*flight;
      this.art.draw(this.campaignStrike,"regional-strikes",cut?0:attackFamilyFrame[foe.family]??0,width);
      const sprite=this.campaignStrike.userData.artSprite;
      if(sprite)sprite.material.opacity=wave?(cut||hit?1-age/.57:.5+.5*waveRise):1;
    }

    const shot=game.shots[0], notice=game.castNotice || "";
    const flash=shot && game.time-shot.at<.28 && game.time<game.castUntil;
    const hasTechnique=notice.includes("施展") || notice.includes("合璧") || notice.includes("祭起");
    this.cultivationFlash.visible=Boolean(game.phase==="fight" && flash && hasTechnique);
    if(this.cultivationFlash.visible){
      const pose=notice.includes("合璧")?3:/雷|电/.test(notice)?0:/火|焰/.test(notice)?1:/冰|潮|寒/.test(notice)?2:/佛|宝幢/.test(notice)?4:5;
      this.cultivationFlash.position.set(shot.x,.75,shot.z);
      this.art.draw(this.cultivationFlash,"cultivation-elements",pose,3.25);
    }
  }
  drawTrialArt(game,now) {
    const art=this.trialArt;
    const active=game.phase==="trial";
    if(art.active && art.index===game.index && (!active || game.strikes!==art.strikes))art.at=now;
    if(art.index!==game.index)art.at=-Infinity;
    art.index=game.index;art.active=active;art.strikes=game.strikes;

    const age=game.coldDrake && game.phase==="fight"?Infinity:now-art.at;
    art.marker.visible=active;
    art.strike.visible=age>=0 && age<230;
    art.flash.visible=age>=0 && age<500;
    art.marker.position.set(0,.12,5);
    art.strike.position.set(0,.35,5);
    art.flash.position.set(0,.16,5);
    if(art.marker.visible){
      const width=game.guarded?5.4:5.3+1.6*Math.min(1,game.trialClock/2);
      this.art.draw(art.marker,"lightning",0,width);
    }
    if(art.strike.visible)this.art.draw(art.strike,"lightning",2,2.9);
    if(art.flash.visible)this.art.draw(art.flash,"lightning",3,5.2+age*.003);
  }
  draw(game){
    const t=game.time;
    const isShankui=game.index===2;
    const mountainBoss=isShankui?game.foes.find(foe=>foe.boss):null;
    const focusFoe=mountainBoss||game.foes.find(f=>f.boss||f.captain)||game.foes[0];
    this.tilt.x+=(this.tilt.targetX-this.tilt.x)*.12;
    this.tilt.y+=(this.tilt.targetY-this.tilt.y)*.12;
    const rig=stepCameraRig(this.cameraState,{
      aspect:this.camera.aspect||.5625,
      time:t,
      phase:game.phase,
      warning:game.warning,
      finisher:Boolean(game.finisher),
      isShankui,
      coldDrake:Boolean(game.coldDrake),
      guarded:Boolean(game.shield>0||game.guarded),
      enemyImpact:game.enemyImpact,
      trialImpactAt:Number.isFinite(this.trialArt.at)?this.trialArt.at/1000:-Infinity,
      focusX:focusFoe?.x??0,
      focusZ:focusFoe?.z??-3.8,
      tiltX:this.tilt.x,
      tiltY:this.tilt.y,
      reducedMotion:this.reducedMotion
    });
    this.camera.position.set(rig.x,rig.y,rig.z);
    this.camera.lookAt(rig.lookX,rig.lookY,rig.lookZ);
    if(Math.abs(this.camera.zoom-rig.zoom)>.0005){
      this.camera.zoom=rig.zoom;
      this.camera.updateProjectionMatrix();
    }
    const shankuiFrame=mountainBoss?shankuiMotion(game,mountainBoss):null;
    const forestFrame=forestMove(game);
    if(game.index>2 && game.index<25)this.art.load("forest-strikes");
    if(game.riverStage)this.art.load(regionalArt[2].name);
    if(riverWave(game))this.art.load("regional-strikes");
    const temple=!game.riverStage && game.index>=25 && game.index<99 && ![84,89].includes(game.index);
    const painted=this.backdrop.draw(game);
    this.scene.background=painted?null:this.landColor;
    this.temple.visible=temple && !painted;
    this.valley.visible=!temple && !painted;
    this.diorama.update(t,game,painted);
    if(this.streamMap && this.valley.visible)this.streamMap.offset.y=(t*.045)%1;
    for(const {sprite,pose,width} of this.valleyProps){
      sprite.visible=game.index<25;
      if(sprite.visible)this.art.draw(sprite,"props",pose,width);
    }
    this.shankuiPine.visible=game.index===2;
    if(this.shankuiPine.visible){
      this.art.load("shankui-turns");
      this.art.draw(this.shankuiPine,"props",0,5.2);
    }
    const teachingSword=game.index===4 || game.index===49;
    const teaching=teachingSword || game.index===14 || game.index===19;
    if(teaching)this.art.load("teacher");
    this.teacher.visible=teaching && game.phase==="won";
    if(this.teacher.visible)this.art.draw(this.teacher,"teacher",teachingSword?3:2,teachingSword?2.05:2.75);
    this.hero.visible=game.index<3;
    if(this.hero.visible){
      const finishTime=game.finisher?t-(game.finisher-1.6):-1;
      const pose=finishTime<0?0:finishTime<.24?1:finishTime<.88?2:3;
      this.art.draw(this.hero,"yingqiong",pose,[2.15,3.35,3.65,2.25][pose]);
    }
    this.apes.forEach((g,i)=>{
      g.visible=game.index<2;
      g.position.set((game.index===1?game.escortX:-5)+i*.82,game.index===1 && Math.abs(game.escortX)<5?1.2:0,2.1+(i%2)*.85);
      g.rotation.y=Math.PI*.43;
      g.position.y+=Math.abs(Math.sin(t*4+i))*.12;
      const walking=game.index===1 && game.phase==="fight" && game.crossing<1;
      this.art.draw(g,"escort",walking?1+Math.floor(t*4+i)%2:0,i===0?2.25:1.7);
    });
    for(const [id,g] of this.enemies){
      if(this.lastStage!==game.index || !game.foes.some(f=>f.id===id)){
        g.traverse(child=>{
          if(!child.isSprite)return;
          if(!child.userData.sharedArt)child.material.map?.dispose();
          child.material.dispose();
        });
        this.scene.remove(g);this.enemies.delete(id);
      }
    }
    this.lastStage=game.index;
    for(const foe of game.foes){
      if(!this.enemies.has(foe.id))this.enemies.set(foe.id,this.enemy(game,foe));
      const g=this.enemies.get(foe.id);
      const hitAge=t-(this.enemyHits.get(foe.id)??-Infinity);
      const recoil=hitAge>=0 && hitAge<.18?Math.sin((hitAge/.18)*Math.PI):0;
      g.position.set(foe.x,Math.abs(Math.sin(t*3+foe.id))*.13+recoil*.12,foe.z-recoil*.42);
      g.rotation.y=game.finisher?Math.PI*.6:Math.sin(t*1.5)*.15;
      g.visible=!game.finisher || t<game.finisher-.5;
      const spr=g.userData.artSprite;
      if(spr && !game.riverStage){
        spr.material.color.setHex(recoil>.25?0xfff0c8:0xffffff);
      }
      if(foe===mountainBoss){
        g.position.y=shankuiFrame.y;
        g.position.z=shankuiFrame.z;
        g.rotation.y=shankuiFrame.pose==="back"?Math.PI*.84:0;
        g.visible=shankuiFrame.opacity>0;
      }else if(game.coldDrake && foe.boss && game.warning>0){
        const reach=1-game.warning/1.6;
        g.position.z=foe.z+.7*reach;
        g.position.x=foe.x-.28*reach;
      }else if(forestFrame?.kind==="wood" && forestFrame.sourceId===foe.id){
        g.position.set(forestFrame.x,forestFrame.y,forestFrame.z);
      }
    }
    this.effects.draw(game,this.enemies);
    const templeFrame=ciyunFrame(game);
    this.drawEncounterArt(game,shankuiFrame,forestFrame,templeFrame);
    this.drawForestStrike(game,forestFrame);
    this.drawCiyunStrike(game);
    this.drawCampaignEffects(game);
    if(game.furnaces)this.furnaceArts??=new RiverFurnaceArts(this);
    this.furnaceArts?.draw(this,game);
    if(game.wardTrial)this.wardArts??=new RiverWardArts(this);
    this.wardArts?.draw(this,game,performance.now());
    if(game.coldDrake){
      this.art.load("cold-drake-fx");
      this.coldDrakeArts??=new ColdDrakeArts(this);
    }
    this.coldDrakeArts?.draw(this,game);
    if(game.escort)this.riverEscortArts??=new RiverEscortArts(this);
    this.riverEscortArts?.draw(this,game);
    if(game.seamBreak)this.seamArts??=new RiverSeamArts(this);
    this.seamArts?.draw(this,game);
    if(game.baimanEncounter)this.baimanArts??=new BaimanSwarmArts(this);
    this.baimanArts?.draw(this,game);
    if(game.eastSeaKind)this.eastSeaArts??=new EastSeaVoyageArts(this);
    this.eastSeaArts?.draw(this,game);
    if(game.northSeaKind)this.northSeaArts??=new NorthSeaFinaleArts(this);
    this.northSeaArts?.draw(this,game);
    if(game.palaceKind)this.palaceArts??=new IllusionPalaceArts(this);
    this.palaceArts?.draw(this,game);
    this.ciyunArts.draw(templeFrame,ciyunMark(game.index)?this.enemies.get(game.attackCaster?.id):null);
    const now=performance.now();
    const names=[game.host,...game.members.keys()];
    for(const [key,{body,sword}] of this.fighters){
      if(names.includes(key))continue;
      for(const actor of [body,sword]){
        actor.traverse(child=>{
          if(!child.isSprite)return;
          if(!child.userData.sharedArt)child.material.map?.dispose();
          child.material.dispose();
        });
        this.scene.remove(actor);
      }
      this.fighters.delete(key);
    }
    const activeTrails=new Set();
    names.forEach(name=>{
      const member=game.members.get(name),i=member?.seat??0,label=game.nameOf(name);
      if(!this.fighters.has(name)){
        const robes=[0x396b76,0x53866d,0x756385,0x9b6947];
        const body=this.person(robes[i%robes.length]);
        const tag=this.caption(body,label,3.95);
        const sword=this.blade(i?0x9ad4bc:0xf7e1a3);
        // 脚踏御剑飞行底座（水平悬浮灵剑 + 脚底青金云气光环）
        const mount=new T.Group();
        mount.userData.keepVisible=true;
        const mountBlade=this.blade(i?0x84e3c8:0xffe49c);
        this.scene.remove(mountBlade);
        mountBlade.rotation.set(-Math.PI/2,0,0);
        mountBlade.scale.set(1.25,1.35,1.25);
        mountBlade.position.set(0,-.14,.25);
        const cloudRing=new T.Mesh(
          new T.TorusGeometry(.95,.05,8,32),
          new T.MeshBasicMaterial({color:i?0x8ef0d4:0xffe394,transparent:true,opacity:.58,depthWrite:false,blending:T.AdditiveBlending})
        );
        cloudRing.rotation.x=Math.PI/2;
        cloudRing.position.y=-.22;
        mount.add(mountBlade,cloudRing);
        body.add(mount);
        this.fighters.set(name,{body,sword,mount,cloudRing,tag,label,entered:i===0?now-650:now});
      }
      const fighter=this.fighters.get(name),{body,sword,mount,cloudRing,entered}=fighter;
      if(fighter.label!==label){
        body.remove(fighter.tag);
        fighter.tag.material.map.dispose();fighter.tag.material.dispose();
        fighter.tag=this.caption(body,label,3.95);fighter.label=label;
      }
      body.visible=sword.visible=!member?.left;
      const weapon=game.profiles.get(name)?.equipped.weapon;
      const tint=library[weapon]?.color;
      this.art.draw(sword,"weapon:"+weapon,0,1.8);
      if(tint && sword.userData.tint!==tint){
        if(!this.materials.has(tint))this.materials.set(tint,new T.MeshStandardMaterial({color:tint,flatShading:true}));
        sword.children[0].material=this.materials.get(tint);sword.userData.tint=tint;
      }else if(!tint && sword.userData.tint){
        sword.children[0].material=this.materials.get(i?0x9ad4bc:0xf7e1a3);delete sword.userData.tint;
      }
      const remaining=Math.pow(1-Math.min(1,(now-entered)/650),2);
      const patrolX=Math.sin(t*1.15+i*1.35)*.45;
      const hover=Math.sin(t*2.8+i*1.1)*.16;
      const x=(i%5-2)*3.1+patrolX,z=5+Math.floor(i/5)*3;
      body.position.set(x+(i%2?1:-1)*6*remaining,.76+hover+3.2*remaining,z+3*remaining);
      body.rotation.z=remaining*(i%2?.18:-.18)-Math.cos(t*1.15+i*1.35)*.05;
      if(cloudRing){
        cloudRing.rotation.z=t*2.4+i;
        const pulse=.92+.12*Math.sin(t*4+i);
        cloudRing.scale.setScalar(pulse);
      }
      if(mount)mount.visible=body.visible;
      sword.rotation.set(-Math.PI/2,0,0);
      sword.position.copy(body.position);
      sword.position.y-=.12;
      const shot=game.shots.find(s=>s.seat===i);
      const pose=remaining>.18?1:remaining>0?2:shot?3:0;
      this.art.draw(body,"cultivator",pose,[2.25,3.05,3.15,2.9][pose]);
      if(shot){
        const progress=Math.min(1,(t-shot.at)/.45);
        const target=this.enemies.get(shot.targetId)?.position;
        const startPos={x:body.position.x,y:body.position.y+1.15,z:body.position.z-.2};
        const targetPos={x:target?.x??shot.x,y:1.55+(target?.y??0),z:target?.z??shot.z};
        const arc=computeSwordArc(startPos,targetPos,i,progress);
        sword.position.set(arc.x,arc.y,arc.z);
        sword.rotation.set(-Math.PI/2+Math.atan2(arc.dy,Math.hypot(arc.dx,arc.dz))*.45,0,-Math.atan2(arc.dx,-arc.dz));
        const trailColor=tint||(i?0x9ad4bc:0xf7e1a3);
        this.swordVfx.updateTrail(i,startPos,targetPos,progress,trailColor);
        activeTrails.add(i);
        const shotKey=i+":"+shot.at.toFixed(3);
        if(arc.impactMoment && !this.swordVfx.firedShots.has(shotKey)){
          this.swordVfx.firedShots.add(shotKey);
          this.swordVfx.triggerBurst(targetPos.x,targetPos.y,targetPos.z,t,trailColor);
          if(shot.targetId!==undefined)this.enemyHits.set(shot.targetId,t);
          if(i===0)this.swordVfx.spawnCallout("hit",targetPos.x,targetPos.y+1.8,targetPos.z,t);
        }
        body.rotation.x=-.14*Math.sin(progress*Math.PI);
      }else{
        body.rotation.x=0;
      }
    });
    this.swordVfx.hideUnusedTrails(activeTrails);
    const leaderPos=this.fighters.get(game.host)?.body?.position??null;
    this.swordVfx.update(t,game,leaderPos);
    this.ring.visible=!game.coldDrake && !riverWave(game) && game.warning>0 && game.phase==="fight";
    this.shield.visible=game.shield>0 && game.phase==="fight";
    for(const ring of [this.ring,this.shield])ring.position.set(game.index===1?game.escortX:0,1.4,game.index===1?2:5);
    if(forestFrame?.kind==="wood")this.ring.position.y=.13;
    this.ring.scale.setScalar(.72+game.warning*.28);
    const finishElapsed=game.finisher?t-(game.finisher-1.6):0;
    this.purple.visible=Boolean(shankuiFrame && game.phase==="fight" && game.finisher && finishElapsed>=.24 && finishElapsed<1.39);
    if(this.purple.visible){
      const outbound=Math.min(1,(finishElapsed-.24)/(shankuiSwordTime-.24));
      const returning=Math.max(0,(finishElapsed-.86)/.53);
      const travel=outbound*(1-returning);
      this.purple.position.set(6.9+(mountainBoss.x-6.9)*travel,2.85+2.2*Math.sin(Math.PI*travel),
        -2+(shankuiFrame.z+2)*travel);
      this.purple.rotation.z=1.42;
      this.art.draw(this.purple,"weapon:S10_01",0,2.75);
    }
    this.paintedWard.visible=game.index<3 && this.effects.ward.visible;
    if(this.paintedWard.visible){
      this.paintedWard.position.copy(this.effects.ward.position);
      this.art.draw(this.paintedWard,"cues",1,5.9);
      const ward=this.paintedWard.userData.artSprite;
      if(ward && isShankui){
        let strength=2.6*this.effects.ward.material.opacity;
        if(shankuiFrame?.pose==="back")strength*=.63;
        ward.material.opacity=strength;
      }else if(ward)ward.material.opacity=1;
    }
    this.paintedSwordArc.visible=this.purple.visible;
    if(this.paintedSwordArc.visible){
      this.paintedSwordArc.position.copy(this.purple.position);
      this.art.draw(this.paintedSwordArc,"cues",2,4.4);
      const arc=this.paintedSwordArc.userData.artSprite;
      if(arc)arc.material.rotation=1.15;
    }
    this.drawTrialArt(game,now);
    this.renderer.render(this.scene,this.camera);
  }
}
