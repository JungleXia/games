import * as T from "../../assets/vendor/three-r160.module.js";
import {shankuiLanding,shankuiLandingZ} from "./ShankuiPerformance.js";
import {ciyunMark} from "./CiyunMasters.js";
import {milliseconds} from "./LiveCast.js";
import {riverWave} from "./RiverApproach.js";
import {baimanFinishInfo} from "./BaimanSwarm.js";
import {eastSeaFinishInfo} from "./EastSeaVoyage.js";
import {northSeaFinishInfo} from "./NorthSeaFinale.js";
import {palaceFinishInfo} from "./IllusionPalace.js";

const clamp=x=>Math.max(0,Math.min(1,x));
const joint=(parent,x,y,z)=>{
  const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g;
};
export function combatCue(game){
  if(!["fight","trial"].includes(game.phase) || game.finisher)return null;
  const mark=game.phase==="trial"?"":ciyunMark(game.index);
  const timing=game.liveCast?.view(milliseconds(game.time));
  if(timing){
    const {id,move}=game.liveCast;
    const breath=!!game.coldBreathCast,escort=move.escort===true,seam=move.seamBreak===true;
    const cueMark=escort?"escort":(breath||seam)?"ice":riverWave(game,move)?"wave":mark;
    return {castId:id,action:move.action,move:move.attack,mark:cueMark,breath,escort,seam,
      furnace:move.furnace,wardTrial:move.wardTrial,...timing};
  }
  if(game.phase==="trial"){
    if(game.liveTiming || game.trialClock>1 || game.guarded)return null;
    return {action:"护法",move:"落雷 · 第 "+(game.strikes+1)+" 重",progress:1-game.trialClock};
  }
  if(game.coldDrake){
    if(game.warning>0)return {action:"集火",move:game.stage.foe.attack,progress:clamp(1-game.warning/1.6),mark:"ice",breath:true};
    if(game.coldFinishReady)return {action:"集火",move:"寒光锁住螭影",progress:1,mark:"cold-finish",finisher:true};
    return null;
  }
  if(game.baimanEncounter){
    if(game.warning>0)return {action:game.stage.foe.action,move:game.stage.foe.attack,progress:clamp(1-game.warning/1.6),mark:"baiman"};
    if(game.baimanFinishReady){
      const info=baimanFinishInfo(game);
      return {action:"集火",move:info.move,progress:1,mark:"cold-finish",finisher:true,prompt:info.prompt};
    }
    return null;
  }
  if(game.eastSeaKind){
    if(game.warning>0)return {action:game.stage.foe.action,move:game.stage.foe.attack,progress:clamp(1-game.warning/1.6),mark:"wave"};
    if(game.eastSeaFinishReady){
      const info=eastSeaFinishInfo(game);
      return {action:"集火",move:info.move,progress:1,mark:"cold-finish",finisher:true,prompt:info.prompt};
    }
    return null;
  }
  if(game.northSeaKind){
    if(game.warning>0)return {action:game.stage.foe.action,move:game.stage.foe.attack,progress:clamp(1-game.warning/1.6),mark:"ice"};
    if(game.northSeaFinishReady){
      const info=northSeaFinishInfo(game);
      return {action:"集火",move:info.move,progress:1,mark:"cold-finish",finisher:true,prompt:info.prompt};
    }
    return null;
  }
  if(game.palaceKind){
    if(game.warning>0)return {action:game.stage.foe.action,move:game.stage.foe.attack,progress:clamp(1-game.warning/1.6),mark:"sword"};
    if(game.palaceFinishReady){
      const info=palaceFinishInfo(game);
      return {action:"集火",move:info.move,progress:1,mark:"cold-finish",finisher:true,prompt:info.prompt};
    }
    return null;
  }
  const boss=game.foes.find(f=>f.boss);
  if(boss && boss.hp<=18 && !(game.warning>0 && (game.index===2 || game.index===24 || mark)))return {action:"集火",move:game.index===2?"山魈露背":"守势已破",progress:1};
  if(!game.warning)return null;
  return {action:game.stage.foe?.action||"护法",move:game.stage.foe?.attack||(game.index===2?"山魈回扑":"追兽扑猿"),
    progress:clamp(1-game.warning/1.6),mark:riverWave(game)?"wave":mark};
}
export function templeCourt(scene){
  const root=scene.group();
  const p=(...args)=>scene.piece(...args,root);
  p("box",0x7a8174,0,-1.2,-4,180,2,180);
  for(let i=0;i<12;i++)p("peak",0x718581,(i-6)*11,5,-40-i%3*5,12,22+i%4*2,13);
  p("box",0x88867c,0,.02,-4,40,.4,38);
  for(let i=0;i<10;i++)p("box",i%2?0xb8aa91:0xc2b69f,0,.25,-19+3*i,7,.12,2.88);
  for(const x of [-14,14]){
    p("box",0xa98064,x,1.85,-4,.75,3.6,32);
    p("box",0x48525a,x,3.9,-4,1.25,.48,33);
  }
  for(const x of [-8,-4,4,8])p("trunk",0x914d37,x,3.3,-15,.55,6.3,.55);
  p("box",0x9c7961,0,3,-16.2,17,5.8,.65);
  p("box",0x57392e,0,2.6,-15.6,4.4,5,.7);
  for(const side of [-1,1]){
    p("box",0x38474a,0,7,-15+side*1.5,20,.54,3.8).rotation.x=side*.34;
    for(const x of [-9.9,9.9])p("box",0x46565a,x,6.85,-15+side*2.6,2.2,.35,2.6).rotation.z=Math.sign(x)*.34;
    const x=side*6;
    p("trunk",0x876f58,x,1,-9,.55,2,.55);
    p("orb",0xe2a454,x,2.45,-9,.66,.77,.66);
    p("peak",0x465254,x,3.45,-9,.95,.85,.95);
  }
  p("box",0x9d733e,0,5.35,-15,4.5,1.25,.22);
  const plaque=joint(root,0,5.35,-14.75);scene.caption(plaque,"慈云寺",0);
  root.visible=false;return root;
}
export function shankui(scene){
  const root=scene.group(),body=joint(root,0,0,0);
  const p=(parent,type,col,x,y,z,a,b,c)=>scene.piece(type,col,x,y,z,a,b,c,parent);
  p(body,"orb",0x473c38,0,2.2,0,1.42,1.65,.9);
  p(body,"orb",0x826047,0,2.8,.55,.95,1.08,.48);
  p(body,"orb",0x45352e,0,4,.12,1,1,.85);
  p(body,"orb",0xb75338,0,3.85,.79,.68,.47,.29);
  const arms=[];
  for(const sign of [-1,1]){
    p(body,"orb",0xcfaf65,sign*.38,4.19,.84,.15,.1,.08);
    p(body,"peak",0xe4cf9a,sign*.46,3.59,1,.18,.64,.15).rotation.z=Math.PI;
    p(body,"orb",0x443831,sign*.72,.72,0,.45,.78,.55);
    const a=joint(body,sign*1.14,3.17,.05);arms.push(a);
    p(a,"orb",0x524136,sign*.24,-.84,.02,.50,1.15,.50);
    p(a,"orb",0x654d3c,sign*.42,-2.04,.22,.43,.9,.47);
    for(let j=0;j<3;j++)p(a,"peak",0xd2b981,sign*(.22+.17*j),-2.98,.47,.09,.42,.1).rotation.z=Math.PI;
  }
  const caption=scene.caption(root,"山魈",5.9);
  caption.scale.x=5.5;
  root.userData.pose={body,arms,caption};
  return root;
}
export function yude(scene){
  const root=scene.person(0x803e31);
  const arm=joint(root,.62,2.12,.30);
  scene.piece("orb",0xb85338,.28,.04,.28,.51,.36,.56,arm);
  scene.piece("orb",0xe3b293,.5,.09,.57,.2,.18,.2,arm);
  scene.piece("orb",0x874a29,.56,.03,.75,.36,.47,.36,arm);
  scene.piece("orb",0xb47530,.56,.48,.75,.23,.26,.23,arm);
  scene.piece("trunk",0x513021,.56,.75,.75,.14,.19,.14,arm);
  scene.piece("orb",0xdec2aa,0,2.85,.19,.46,.48,.4,root);
  for(let i=0;i<7;i++)scene.piece("orb",0xe3bf7c,(i-3)*.15,2.01+Math.abs(i-3)*.09,.37,.09,.10,.09,root);
  root.scale.setScalar(1.75);root.userData.pose={arm};scene.caption(root,"俞德",4.45);return root;
}
// One instanced draw call for the grains and one for the impact fragments.
export class EncounterEffects{
  constructor(scene){
    this.sand=this.cloud(scene,136,0xb82c1b);
    this.dust=this.cloud(scene,26,0xc5a57a);
    this.landingRing=new T.Mesh(new T.RingGeometry(.88,1,48),
      new T.MeshBasicMaterial({color:0xe0b37b,transparent:true,depthWrite:false}));
    this.landingRing.rotation.x=-Math.PI/2;
    this.landingRing.position.set(0,.12,shankuiLandingZ);
    this.landingRing.visible=false;
    scene.scene.add(this.landingRing);
    this.ward=new T.Mesh(new T.SphereGeometry(3.1,24,12,0,Math.PI*2,0,Math.PI*.5),
      new T.MeshBasicMaterial({color:0x87e8d2,transparent:true,opacity:.2,side:T.DoubleSide,depthWrite:false}));
    this.ward.visible=false;scene.scene.add(this.ward);
    this.opening=scene.group();
    for(const side of [-1,1]){
      const blade=scene.blade(0xffdf79);this.opening.add(blade);
      blade.rotation.z=side*.62;blade.position.x=side*.47;
    }
    this.opening.visible=false;
    this.matrix=new T.Object3D();
    this.seeds=Array.from({length:136},(_,i)=>[(i*.618034)%1,(i*.414214)%1,(i*.732051)%1]);
  }
  cloud(scene,count,color){
    const cloud=new T.InstancedMesh(scene.forms.orb,new T.MeshBasicMaterial({color}),count);
    cloud.frustumCulled=false;cloud.visible=false;
    for(let i=0;i<count;i++)cloud.setColorAt(i,new T.Color().setScalar(.62+.38*((i*.414)%1)));
    scene.scene.add(cloud);return cloud;
  }
  place(mesh,i,x,y,z,size){
    this.matrix.position.set(x,y,z);this.matrix.scale.setScalar(size);
    this.matrix.updateMatrix();mesh.setMatrixAt(i,this.matrix.matrix);
  }
  draw(game,models){
    const {time:t,index}=game, cue=combatCue(game);
    const event=game.enemyImpact,age=event?t-event.at:Infinity;
    const guarding=game.warning>0 && !game.finisher && game.phase==="fight";
    const w=guarding?clamp(1-game.warning/1.6):0;
    const main=game.foes.find(f=>f.boss||f.captain),model=models.get(main?.id);
    const actor=model?.userData.pose;
    const active=game.phase==="fight" && !game.finisher;
    const impact=active && age>=0 && age<.62;
    this.sand.visible=false;this.dust.visible=false;this.landingRing.visible=false;
    this.ward.visible=active && impact && (event.shielded || (event.kind==="counter" && !game.coldDrake && !riverWave(game) && !ciyunMark(index)));
    if(this.ward.visible){
      this.ward.position.set(index===1?game.escortX:0,.2,index===1?2:5);
      this.ward.scale.setScalar(.8+age*.6);this.ward.material.opacity=.32*(1-age/.62);
    }
    this.opening.visible=!!model && active && !game.coldDrake && cue?.mark!=="wave" && cue?.action==="集火";
    if(this.opening.visible){
      const height=index===2?6.85:5.65;
      this.opening.position.set(model.position.x,height+model.position.y,model.position.z);
    }

    const landing=active?shankuiLanding(game):null;
    if(landing){
      const blocked=landing.result==="block", elapsed=landing.age;
      const progress=clamp(elapsed/.46);
      const spread=1-(1-progress)**2;
      this.landingRing.visible=progress<1;
      this.landingRing.scale.setScalar(1.3+spread*(blocked?1.75:3.25));
      this.landingRing.material.color.set(blocked?0x9bf0d1:0xe0b37b);
      this.landingRing.material.opacity=(1-progress)*(blocked?.65:.62);
      this.dust.visible=!blocked && elapsed<.53;
      if(this.dust.visible)for(let i=0;i<this.dust.count;i++){
        const [a,h,k]=this.seeds[i],radius=.42+spread*(2.9+2*k);
        const size=(1-progress)*.23*(landing.result==="absorb"?.65:1);
        this.place(this.dust,i,Math.cos(a*6.28)*radius,.14+Math.sin(progress*Math.PI)*(.25+h*.85),
          shankuiLandingZ+Math.sin(a*6.28)*radius,size);
      }
    }
    if(index===39 && active && (actor?.arm || impact)){
      if(actor?.arm)actor.arm.rotation.x=-w*1.8+(impact?.65*(1-age/.62):0);
      this.sand.visible=guarding||impact;
      if(this.sand.visible)for(let i=0;i<this.sand.count;i++){
        const [a,h,k]=this.seeds[i],cut=impact && event.kind==="counter";
        const spread=guarding?w:(cut?event.progress:1),flow=clamp(spread*1.8-.25)*k;
        const angle=a*6.28+t*(cut?-5:3.4),radius=.32+flow*2.3+(impact?age*(cut?7:3):0);
        const sourceX=main?.x??event?.x??-6,sourceZ=main?.z??event?.z??-5;
        this.place(this.sand,i,(sourceX+1)*(1-flow)+(-3)*flow+Math.cos(angle)*radius,
          4*(1-flow)+1.8*flow+Math.sin(angle)*radius+h*.55,sourceZ+(4-sourceZ)*flow+Math.sin(angle)*.6,
          (.07+.09*h)*(impact?1-age/.62:1));
      }
    }
    if(this.sand.visible)this.sand.instanceMatrix.needsUpdate=true;
    if(this.dust.visible)this.dust.instanceMatrix.needsUpdate=true;
  }
}
