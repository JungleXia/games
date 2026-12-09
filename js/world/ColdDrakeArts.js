import * as T from "../../assets/vendor/three-r160.module.js";
import {breathFeedbackSeconds,coldLightGatherSeconds} from "./ColdDrake.js";

const furnace={x:-3.6,z:3};
const clamp=t=>T.MathUtils.clamp(t,0,1);

export function coldDrakePose(game){
  const impact=game.enemyImpact,age=game.time-(impact?.at??-Infinity);
  if(game.finisher || (age<.45 && impact?.kind==="counter"))return 3;
  if((age<.48 && impact?.kind==="hit") || (game.warning>0 && game.warning<=.62))return 2;
  return game.warning>0?1:0;
}

export class ColdDrakeArts {
  constructor(scene){
    this.root=scene.group();
    this.furnace=new T.Group();
    this.frost=new T.Group();
    this.cut=new T.Group();
    this.root.add(this.furnace,this.frost,this.cut);
    this.furnace.position.set(furnace.x,.16,furnace.z);

    this.ring=scene.group();
    const shape=new T.RingGeometry(.93,1,64);
    this.edge=new T.Mesh(shape,new T.MeshBasicMaterial({
      color:0xcff9ff,transparent:true,depthWrite:false
    }));
    this.edge.rotation.x=-Math.PI/2;
    this.ring.add(this.edge);
    const texture=new T.TextureLoader().load(new URL("../../assets/production/web/river-ward.webp",import.meta.url).href);
    texture.colorSpace=T.SRGBColorSpace;
    const paint=new T.Mesh(new T.PlaneGeometry(2.2,2.2),new T.MeshBasicMaterial({
      map:texture,transparent:true,depthWrite:false
    }));
    paint.rotation.x=-Math.PI/2;
    paint.position.y=.025;
    this.ring.add(paint);
    this.ringPaint=paint;
    this.tip=new T.Vector3();
    this.up=new T.Vector3(0,1,0);
    this.direction=new T.Vector3();
    this.closingBlades=[-1,0,1].map(()=>scene.blade(0xffdf9d));
  }

  draw(scene,game){
    const active=!!game.coldDrake && ["ready","fight","won"].includes(game.phase);
    this.root.visible=active;
    this.ring.visible=false;
    for(const blade of this.closingBlades)blade.visible=false;
    if(!active)return;

    const caster=game.attackCaster, impact=game.enemyImpact;
    const age=game.time-(impact?.at??-Infinity), fading=age<breathFeedbackSeconds;
    const hit=fading && impact.kind==="hit", cut=fading && impact.kind==="counter";
    const warning=game.warning>0;
    scene.art.draw(this.furnace,"river-furnace",Number(!hit),2.1);
    this.frost.visible=!!caster && (warning || hit) && !game.finisher;
    this.cut.visible=!!caster && cut && !game.finisher;
    if(!caster)return;

    const breath=hit?clamp(.68+age*2):clamp(1-game.warning/1.6);
    if(this.frost.visible){
      const forward=hit?breath:.13+breath*.53;
      this.drawBreath(scene,this.frost,caster,0,forward,2.0+breath*4.1,
        hit?1-.82*age/breathFeedbackSeconds:.48+breath*.47);
    }
    if(this.cut.visible){
      this.drawBreath(scene,this.cut,caster,1,.49,5.6+age*.7,1-age/breathFeedbackSeconds);
    }

    const readyAt=game.coldDrake.readyAt;
    this.ring.visible=game.phase==="fight" && readyAt!==null;
    if(this.ring.visible){
      const incoming=clamp(1-(readyAt-game.time)/coldLightGatherSeconds);
      const final=game.finisher?clamp((game.finisher-game.time)/1.6):1;
      const size=(3.45-1.2*incoming)*(.28+.72*final);
      this.ring.position.set(caster.x,.19,caster.z);
      this.ring.scale.set(size,1,size*.85);
      this.edge.material.opacity=(game.coldFinishReady?.72:.42)*final;
      this.ringPaint.material.opacity=(.55+.4*incoming)*final;
    }
    if(game.phase==="fight" && game.finisher)this.drawClosingBlades(game,caster);
  }

  drawClosingBlades(game,caster){
    const elapsed=1.6+game.time-game.finisher;
    this.tip.set(caster.x,1.2,caster.z);
    for(const [index,blade] of this.closingBlades.entries()){
      const side=index-1;
      const flight=clamp((elapsed-.05-index*.08)/.65);
      blade.visible=flight>0 && flight<1;
      if(!blade.visible)continue;
      blade.position.set(caster.x+side*4.8,1.7+Math.abs(side)*.6,caster.z+(side===0?8:4.6));
      blade.position.lerp(this.tip,flight);
      blade.position.y+=1.1*Math.sin(flight*Math.PI);
      this.direction.subVectors(this.tip,blade.position).normalize();
      blade.quaternion.setFromUnitVectors(this.up,this.direction);
    }
  }

  drawBreath(scene,node,caster,pose,forward,width,opacity){
    node.position.set(T.MathUtils.lerp(caster.x-.95,furnace.x,forward),
      T.MathUtils.lerp(1.18,.35,forward),T.MathUtils.lerp(caster.z+.2,furnace.z,forward));
    scene.art.draw(node,"cold-drake-fx",pose,width);
    const sprite=node.userData.artSprite;
    if(sprite){
      sprite.renderOrder=pose===1?5:1;
      sprite.material.opacity=opacity;
      if(pose===0)sprite.scale.y*=.64;
    }
  }
}