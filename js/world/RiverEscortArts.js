import * as T from "../../assets/vendor/three-r160.module.js";
import {escortStops} from "./RiverEscort.js";
import {milliseconds} from "./LiveCast.js";

const path=[
  [-5.2,.7],
  [-3.15,-.25],
  [.15,.35],
  [3.0,-1.3],
  [5.65,-3.85]
];
const exitSegment=path.length-2;
const route=[0,...escortStops.map(stop=>stop.progress),1];
const colors=[0xffe397,0xffa48f,0xee91dc,0xb09bff,0x83dcff,0x93f1d6,0xe4f39a];

const mix=T.MathUtils.lerp;

function makeGroup(parent){
  const group=new T.Group();
  parent.add(group);
  return group;
}

function shade(color,opacity){
  return new T.MeshBasicMaterial({color,opacity,transparent:true,depthWrite:false});
}

function floorShape(parent,geometry,color,opacity){
  const mesh=new T.Mesh(geometry,shade(color,opacity));
  mesh.rotation.x=-Math.PI/2;
  mesh.position.y=.07;
  parent.add(mesh);
  return mesh;
}

function buildExit(scene,parent){
  const result=makeGroup(parent);
  const [x,z]=path[exitSegment];
  const [ex,ez]=path[exitSegment+1];
  result.position.set(mix(x,ex,.61),0,mix(z,ez,.61));
  result.rotation.y=Math.atan2(z-ez,ex-x);
  for(const side of [-1,1]){
    const bank=scene.piece("orb",0x334952,.22,.65,side*1.76,1.32,1.66,1.15,result);
    bank.rotation.x=side*.28;
    const ledge=scene.piece("orb",0x59675f,-.41,.37,side*1.85,1.03,.66,.89,result);
    ledge.rotation.z=side*.26;
    scene.piece("orb",0x647d7c,.54,1.0,side*1.98,.77,1.04,.56,result);
  }
  const seam=floorShape(result,new T.PlaneGeometry(.27,1.78),0xffe3a2,.9);
  seam.position.set(.06,.16,0);
  const glint=floorShape(result,new T.PlaneGeometry(.62,1.88),0xf4c777,.43);
  glint.position.y=.055;
  const plate=scene.caption(result,"安全线",2.22);
  plate.scale.set(6.25,1.03,1);
  return {group:result,seam,glint,plate};
}

function buildCrystalWorm(scene,parent){
  const root=makeGroup(parent);
  const body=makeGroup(root);
  const parts=colors.map((color,index)=>{
    const fraction=1-index*.08;
    const gem=new T.Mesh(scene.forms.orb,new T.MeshStandardMaterial({
      color,emissive:color,emissiveIntensity:.35,roughness:.52,flatShading:true
    }));
    gem.scale.set(.42*fraction,.39*fraction,.6*fraction);
    gem.rotation.y=(index%2?.31:-.27);
    body.add(gem);
    return gem;
  });
  const head=makeGroup(body);
  for(const side of [-1,1]){
    scene.piece("orb",0x212738,.92,.21,side*.20,.13,.13,.13,head);
    const feeler=scene.piece("trunk",0xffeb9e,.97,.39,side*.18,.025,.25,.025,head);
    feeler.rotation.z=-.39;
  }
  const plate=scene.caption(root,"青牛 · 虫身",.98);
  plate.scale.set(7,1.12,1);
  const ground=scene.art.shadow();
  ground.position.y=.09;
  ground.scale.set(2.24,1.01,1);
  root.add(ground);
  return {root,body,parts,head,plate};
}

export class RiverEscortArts {
  constructor(scene){
    this.root=scene.group();
    this.root.visible=false;
    this.shade=makeGroup(this.root);
    this.shade.position.set(-.87,0,-9.0);
    this.mist=makeGroup(this.root);
    this.mist.position.set(-.9,.16,-4.2);
    this.exit=buildExit(scene,this.root);
    this.worm=buildCrystalWorm(scene,this.root);
    const siteShape=new T.RingGeometry(.62,.73,40);
    this.markers=escortStops.map((stop,index)=>{
      const disk=floorShape(this.root,siteShape,0xe9d7ae,.4);
      const [x,z]=path[index+1];
      disk.position.x=x;
      disk.position.z=z;
      return disk;
    });
    this.halo=floorShape(this.root,new T.RingGeometry(.92,1.06,48),0x6bd9bd,.88);
    this.halo.position.y=.14;
    this.ward=floorShape(this.root,new T.CircleGeometry(.96,48),0x94edd0,.22);
    this.ward.position.y=.115;
    scene.art.load("cold-drake");
    scene.art.load("cold-drake-fx");
  }

  draw(scene,game){
    const escort=game.escort;
    this.root.visible=!!escort && ["ready","fight","failed","won"].includes(game.phase);
    if(!this.root.visible)return;

    const time=game.time;
    const cast=game.escortCast;
    const timing=game.phase==="fight"?cast?.view(milliseconds(time)):null;
    const activeStop=timing?cast.move.stop:-1;
    const stop=escort.stop;
    const age=escort.last?time-escort.last.at:Infinity;
    const pulse=age<.72?1-age/.72:0;
    const guarded=escort.last?.guarded;
    const climbing=(activeStop===-1 && game.phase==="fight" && !escort.crossed);
    this.drawWorm(escort.progress,time,climbing,pulse && !guarded?pulse:0);

    const showSlit=stop>=2 || escort.crossed;
    this.exit.group.visible=showSlit;
    this.exit.plate.visible=showSlit && !escort.crossed;
    this.exit.seam.material.color.set(escort.crossed?0xa9f7d9:0xffe3a2);
    this.exit.glint.material.opacity=activeStop===2?.52+.16*Math.sin(time*6):.25;
    const drakeStage=stop<=1 && game.phase==="fight";
    this.shade.visible=drakeStage && (activeStop===1 || stop===1);
    if(this.shade.visible){
      scene.art.draw(this.shade,"cold-drake",activeStop===1?1:0,6.05);
      const sprite=this.shade.userData.artSprite;
      if(sprite){
        sprite.material.color.set(0x6096b2);
        sprite.material.opacity=.67+.08*Math.sin(time*2);
      }
      if(this.shade.userData.artShadow)this.shade.userData.artShadow.visible=false;
    }
    this.mist.visible=activeStop===1 || pulse>0 && escort.last?.index===1;
    if(this.mist.visible){
      scene.art.draw(this.mist,"cold-drake-fx",0,7.45);
      const sprite=this.mist.userData.artSprite;
      if(sprite){
        sprite.scale.y*=.47;
        sprite.material.color.set(0x9ac2e9);
        sprite.material.opacity=activeStop===1?.48+.29*timing.progress:.58*pulse;
      }
    }

    for(const [index,marker] of this.markers.entries()){
      marker.visible=index===stop || index===activeStop || index===escort.last?.index && pulse>0;
      marker.material.color.set(index===activeStop?0xffd596:index<stop?0xa5ddd2:0xc9d2b0);
      marker.material.opacity=index===activeStop?.84:.44;
    }
    const reaction=pulse>0;
    this.halo.visible=reaction;
    this.ward.visible=reaction;
    if(reaction){
      const {x,z}=this.worm.root.position;
      this.halo.position.set(x,.14,z);
      this.ward.position.set(x,.115,z);
      this.halo.scale.setScalar(.96+(1-pulse)*.7);
      this.halo.material.color.set(guarded?0xa2fbd3:0xee9e80);
      this.halo.material.opacity=.92*pulse;
      this.ward.material.color.set(guarded?0xa2fbd3:0xc4d8f7);
      this.ward.material.opacity=(guarded?.29:.38)*pulse;
    }
  }

  drawWorm(progress,time,walking,flinch){
    const {root,body,parts,head}=this.worm;
    const to=route.findIndex(value=>value>progress);
    const index=to<0?route.length-2:Math.max(0,to-1);
    const [ax,az]=path[index];
    const [bx,bz]=path[index+1];
    const local=(progress-route[index])/(route[index+1]-route[index]);
    root.position.set(mix(ax,bx,local),.05,mix(az,bz,local));
    body.rotation.y=Math.atan2(az-bz,bx-ax);
    const motion=walking?.11:.034;
    for(const [segment,part] of parts.entries()){
      const wave=Math.sin(time*8.4-segment*.61);
      part.position.set(.74-segment*.25,.28+wave*motion,
        .075*Math.sin(time*7.8-segment*.47)+flinch*.17*(segment%2?1:-1));
    }
    head.position.y=parts[0].position.y-.22;
    head.position.z=parts[0].position.z;
  }
}
