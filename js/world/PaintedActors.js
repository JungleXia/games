import * as T from "../../assets/vendor/three-r160.module.js";
import {mangcangAtlases} from "./MangcangAtlases.js";
import {inventoryArtwork} from "./InventoryArt.js";

const effects=new Set(["props","cues","lightning","ciyunStrikes","regional-strikes","cultivation-elements","forest-strikes","cold-drake-fx"]);

export class PaintedActors {
  constructor() {
    this.frames = new Map();
    this.requested = new Set();
  }

  load(key) {
    if(this.requested.has(key))return;
    const entry=mangcangAtlases[key];
    if(entry){
      this.requested.add(key);
      const atlas=new Image();
      atlas.onload=()=>this.saveFrames(key,atlas,entry.poses);
      atlas.src=new URL(entry.file,import.meta.url).href;
    }else if(key.startsWith("weapon:")){
      this.requested.add(key);
      const entry=inventoryArtwork(key.slice(7));
      entry?.image.then(image=>{
        if(image)this.saveFrames(key,image,[entry.cell]);
      });
    }
  }

  saveFrames(key,atlas,poses){
    const textures=poses.map(([x,y,width,height])=>{
      const cell=document.createElement("canvas");
      const longestSide=key.startsWith("weapon:")?224:432;
      const scale=Math.min(1,longestSide/Math.max(width,height));
      cell.width=Math.round(width*scale);cell.height=Math.round(height*scale);
      const brush=cell.getContext("2d");
      brush.imageSmoothingQuality="high";
      brush.drawImage(atlas,x,y,width,height,0,0,cell.width,cell.height);
      const texture=new T.CanvasTexture(cell);
      texture.colorSpace=T.SRGBColorSpace;
      return texture;
    });
    this.frames.set(key,textures);
  }

  shadow() {
    if(!this.shadowMaterial){
      const canvas=document.createElement("canvas");
      canvas.width=canvas.height=64;
      const brush=canvas.getContext("2d");
      const gradient=brush.createRadialGradient(32,32,2,32,32,31);
      gradient.addColorStop(0,"rgba(6,13,19,.65)");
      gradient.addColorStop(1,"rgba(6,13,19,0)");
      brush.fillStyle=gradient;
      brush.fillRect(0,0,64,64);
      this.shadowMaterial=new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false});
      this.shadowPlane=new T.PlaneGeometry(1,1);
    }
    const shadow=new T.Mesh(this.shadowPlane,this.shadowMaterial);
    shadow.rotation.x=-Math.PI/2;
    return shadow;
  }

  draw(group, key, pose, width) {
    this.load(key);
    const texture = this.frames.get(key)?.[pose];
    let sprite = group.userData.artSprite;

    if (!texture) {
      if (sprite?.visible) {
        sprite.visible = false;
        if(group.userData.artShadow)group.userData.artShadow.visible=false;
        for (const part of group.userData.modelParts) part.visible = true;
      }
      return;
    }

    if (!sprite) {
      group.userData.modelParts = group.children.filter(child => !child.isSprite && !child.isLight && !child.userData?.keepVisible && child.visible);
      sprite = new T.Sprite(new T.SpriteMaterial({transparent:true, depthWrite:false, alphaTest:.025}));
      sprite.center.set(.5,key.startsWith("weapon:")?.5:.055);
      sprite.position.y = .04;
      sprite.userData.sharedArt = true;
      group.add(sprite);
      group.userData.artSprite = sprite;
      if(!effects.has(key) && !key.startsWith("weapon:")){
        const shadow=this.shadow();
        group.add(shadow);
        group.userData.artShadow=shadow;
      }
    }

    if (!sprite.visible || !sprite.material.map) {
      for (const part of group.userData.modelParts) part.visible = false;
      sprite.visible = true;
    }

    if (sprite.material.map !== texture) {
      sprite.material.map = texture;
      sprite.material.needsUpdate = true;
    }
    sprite.scale.set(width, width * texture.image.height / texture.image.width, 1);
    const shadow=group.userData.artShadow;
    if(shadow){
      shadow.visible=true;
      const elevation=Math.max(0,group.position.y);
      const shrink=Math.max(.52,1-elevation*.11);
      shadow.position.y=(.05-group.position.y)/group.scale.y;
      shadow.scale.set(width*.92*shrink,width*.56*shrink,1);
    }
  }
}
