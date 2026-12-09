import * as T from "../../assets/vendor/three-r160.module.js";
import {trialWard} from "./RiverWardTrial.js";

const board=new URL("../../assets/production/web/river-ward.webp",import.meta.url);

export class RiverWardArts {
  constructor(scene){
    this.root=scene.group();
    this.root.visible=false;
    this.root.position.set(trialWard.x,.12,trialWard.z);
    const shape=new T.RingGeometry(.974,1,64);
    this.edge=new T.Mesh(shape,new T.MeshBasicMaterial({color:0xa4e4eb,transparent:true,depthWrite:false}));
    this.edge.rotation.x=-Math.PI/2;
    this.edge.scale.set(trialWard.radiusX,trialWard.radiusZ,1);
    this.root.add(this.edge);

    const texture=new T.TextureLoader().load(board.href);
    texture.colorSpace=T.SRGBColorSpace;
    this.paint=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({
      map:texture,transparent:true,depthWrite:false
    }));
    this.paint.rotation.x=-Math.PI/2;
    this.paint.position.y=.025;
    this.paint.scale.set(trialWard.radiusX*2.12,trialWard.radiusZ*2.15,1);
    this.root.add(this.paint);
    this.ghost=scene.group();
    this.ghost.visible=false;
    this.demoStarted=0;
    this.lastDemo=null;
  }

  draw(scene,game,now){
    const trial=game.wardTrial;
    const visible=!!trial && ["ready","fight","won"].includes(game.phase);
    this.root.visible=visible;
    this.ghost.visible=false;
    if(!visible)return;
    if(trial.demo && this.lastDemo!==trial){
      this.lastDemo=trial;this.demoStarted=now;
    }
    const elapsed=(now-this.demoStarted)/1000;
    const demo=trial.demo && game.phase==="won" && elapsed<trialWard.seconds;
    const lit=demo || (game.phase==="fight" && trial.activeUntil>game.time);
    const warning=!!game.wardCast;
    this.edge.material.color.set(warning?0xc5fbff:0x86d9dd);
    this.edge.material.opacity=lit?.8:warning?.65:.24;
    this.paint.material.opacity=lit?.91:warning?.65:trial.state==="missed"?.1:.23;

    if(demo){
      this.ghost.visible=true;
      this.ghost.position.set(trialWard.x,.15,trialWard.z-2.35+elapsed*trialWard.speed);
      scene.art.draw(this.ghost,"water-scale",0,2.45);
      if(this.ghost.userData.artSprite){
        this.ghost.userData.artSprite.material.color.set(0x9be9ef);
        this.ghost.userData.artSprite.material.opacity=.44*(1-elapsed/(trialWard.seconds+.7));
      }
      if(this.ghost.userData.artShadow)this.ghost.userData.artShadow.visible=false;
    }
  }
}
