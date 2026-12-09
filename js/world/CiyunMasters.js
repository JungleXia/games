import * as T from "../../assets/vendor/three-r160.module.js";

const clamp=x=>Math.max(0,Math.min(1,x));
const up=new T.Vector3(0,1,0);
const warningTime=1.6;
const effectTime=.64;
const marks={49:"sword",74:"gate"};

export const ciyunMark=index=>marks[index]||"";

export function ciyunFrame(game){
  const kind=ciyunMark(game.index);
  if(!kind || game.phase!=="fight" || game.finisher)return null;
  const caster=game.attackCaster;
  const event=game.enemyImpact;
  const age=game.time-(event?.at??-Infinity);
  const winding=game.warning>0 && !!caster;
  if(!winding && (age<0 || age>=effectTime))return null;
  const progress=winding?clamp(1-game.warning/warningTime):event.kind==="counter"?event.progress:1;
  const pose=winding?(progress>.85?2:1):event.kind==="counter"?3:2;
  return {kind,sourceId:winding?caster.id:event.sourceId,
    x:winding?caster.x:event.x,z:winding?caster.z:event.z,progress,pose,
    state:winding?"windup":event.kind,fade:winding?0:clamp(age/effectTime)};
}

export function ciyunFeedback(game){
  const kind=ciyunMark(game.index),event=game.enemyImpact;
  if(!kind || !event || game.warning>0 || game.time-event.at>=1.15)return "";
  if(event.kind==="counter")return kind==="sword"?"出入青冥截剑 · 回锋中断":"驭剑千里分光 · 三光散去";
  return (kind==="sword"?"回锋扫阵":"三光合门")+" · 飞剑受封"+(event.hpLost?" · 防线受伤 "+event.hpLost:"");
}


export function templeMaster(scene,index){
  const swordMaster=index===49, robe=swordMaster?0x965e2c:0x493c65, trim=swordMaster?0xe7bd65:0xccb7df;
  const root=scene.group(),torso=new T.Group();root.add(torso);
  const piece=(type,color,x,y,z,a,b,c)=>scene.piece(type,color,x,y,z,a,b,c,torso);
  piece("peak",robe,0,1.2,0,swordMaster?.97:1.35,2.4,.82);
  piece("orb",robe,0,2,0,.69,.78,.46);
  piece("box",trim,0,1.85,.42,.21,1.32,.09).rotation.z=-.47;
  piece("orb",0xc29374,0,3,.06,.48,.62,.47);
  piece("trunk",trim,0,2.36,.04,.45,.14,.42);
  if(swordMaster){
    piece("box",0x443d33,-.54,1.49,-.36,.20,2.5,.21).rotation.z=-.37;
    for(let i=0;i<7;i++)piece("orb",0x644530,(i-3)*.14,2.18+Math.abs(i-3)*.08,.44,.105,.12,.10);
  }else{
    for(let i=0;i<3;i++)piece("peak",trim,(i-1)*.29,3.65-Math.abs(i-1)*.12,.05,.28,.81,.31);
    piece("trunk",0x704f64,0,3.39,.06,.54,.28,.48);
  }
  const arms=[-1,1].map(side=>{
    const shoulder=new T.Group();shoulder.position.set(side*.55,2.26,0);torso.add(shoulder);
    scene.piece("trunk",robe,0,-.43,0,.31,.92,.31,shoulder);
    scene.piece("trunk",trim,0,-.86,.02,.34,.12,.34,shoulder);
    scene.piece("orb",0xc29374,0,-1.03,.04,.19,.21,.18,shoulder);
    return shoulder;
  });
  root.userData.master={torso,arms};root.scale.setScalar(1.65);
  scene.caption(root,swordMaster?"法元":"智通",4.8);return root;
}

export class CiyunArts{
  constructor(scene){
    this.sword=scene.blade(0xf8d9b6);
    this.trail=scene.group();this.gate=scene.group();this.sparks=scene.group();
    const beam=(parent,color,alpha)=>{
      const mesh=new T.Mesh(scene.forms.box,new T.MeshBasicMaterial({color,transparent:true,opacity:alpha,depthWrite:false}));
      parent.add(mesh);return mesh;
    };
    this.streaks=Array.from({length:12},(_,i)=>beam(this.trail,i<4?0xffad59:0xe5422e,.9-i*.04));
    this.bars=[0x58e0dc,0xffcb66,0xb992ff].map(color=>[
      beam(this.gate,color,.73),beam(this.gate,0xfff6e4,.94)
    ]);
    this.shards=Array.from({length:9},(_,i)=>beam(this.sparks,[0x82ffcb,0xffe9a8,0xc5f5ff][i%3],.9));
    this.pulse=new T.Mesh(new T.RingGeometry(.88,1,40),new T.MeshBasicMaterial({
      color:0xffab79,transparent:true,depthWrite:false,side:T.DoubleSide
    }));
    this.pulse.rotation.x=-Math.PI/2;
    scene.scene.add(this.pulse);
    this.a=new T.Vector3();this.b=new T.Vector3();this.delta=new T.Vector3();
    this.sword.visible=this.trail.visible=this.gate.visible=this.sparks.visible=this.pulse.visible=false;
  }

  line(mesh,a,b,width){
    this.delta.subVectors(b,a);
    const length=this.delta.length();
    mesh.visible=length>.001;
    if(!mesh.visible)return;
    mesh.position.copy(a).addScaledVector(this.delta,.5);
    mesh.scale.set(width,length,width);
    mesh.quaternion.setFromUnitVectors(up,this.delta.multiplyScalar(1/length));
  }

  swordPoint(out,u,x,z){
    const arc=Math.sin(Math.PI*u);
    out.set((x+.65)*(1-u)+5.8*arc,3.3-1.8*u+1.85*arc,z+.8+(4.2-z)*u);
  }

  drawSword(frame){
    const {progress:p,x,z,fade}=frame,cut=frame.state==="counter";
    const u=clamp((p-.1)/.9);
    this.sword.visible=this.trail.visible=true;
    this.swordPoint(this.a,u,x,z);
    this.swordPoint(this.b,u===1?u-.015:u+.015,x,z);
    this.sword.position.copy(this.a);
    this.sword.position.y-=cut?fade*2.4:0;
    this.delta.subVectors(this.b,this.a).multiplyScalar(u===1?-1:1).normalize();
    this.sword.quaternion.setFromUnitVectors(up,this.delta);
    this.sword.rotateZ(cut?fade*2.7:0);
    this.sword.scale.setScalar(1.45*(1-fade));

    const span=Math.min(.29,u);
    for(let i=0;i<this.streaks.length;i++){
      const mesh=this.streaks[i];
      this.swordPoint(this.a,u-i*span/12,x,z);
      this.swordPoint(this.b,u-(i+1)*span/12,x,z);
      if(cut){this.a.y-=fade*2.4;this.b.y-=fade*2.4;}
      this.line(mesh,this.a,this.b,(.32-i*.021)*(1-fade));
    }
    if(cut)this.breakAt(this.sword.position.x,this.sword.position.y,this.sword.position.z,fade);
  }

  drawGate(frame){
    const {progress:p,x,z,fade}=frame,cut=frame.state==="counter";
    this.gate.visible=true;
    const centerX=x*(1-p),depth=z+1+(4-z)*p,open=1-p;
    for(let i=0;i<3;i++){
      const side=i-1,center=centerX+side*(1.55+2.6*open+(cut?4*fade:0));
      const lift=cut?fade*(1.15+.35*i):0;
      this.a.set(center-side*open,.4+lift,depth);
      this.b.set(center+side*(.45+open),5.1+lift+(1-Math.abs(side))*.82,depth);
      const width=(.54+.39*p)*(1-fade);
      this.line(this.bars[i][0],this.a,this.b,width);
      this.line(this.bars[i][1],this.a,this.b,width*.28);
    }
    if(cut)this.breakAt(centerX,2.8,depth,fade);
  }

  breakAt(x,y,z,fade){
    this.sparks.visible=true;
    const spread=.22+fade*1.85;
    for(let i=0;i<this.shards.length;i++){
      const angle=2*Math.PI*i/this.shards.length,dx=Math.cos(angle),dy=Math.sin(angle);
      this.a.set(x+dx*spread,y+dy*spread,z);
      this.b.set(this.a.x+dx*.45,this.a.y+dy*.45,z+.18);
      this.line(this.shards[i],this.a,this.b,.14*(1-fade));
    }
  }

  draw(frame,model){
    this.sword.visible=this.trail.visible=this.gate.visible=this.sparks.visible=this.pulse.visible=false;
    const pose=model?.userData.master;
    if(pose){
      const held=frame?frame.progress*(1-frame.fade):0;
      pose.torso.rotation.y=frame?.kind==="sword"?-.64*held:0;
      pose.torso.rotation.x=frame?.state==="counter"?-.35*Math.sin(frame.fade*Math.PI):-.08*held;
      for(let i=0;i<2;i++){
        const side=i?1:-1,arm=pose.arms[i];
        const reach=frame?.kind==="sword" && !i?0:held;
        arm.rotation.z=side*(.22+1.3*reach);
        arm.rotation.x=-.15-.7*reach;
      }
    }
    if(!frame)return;
    if(frame.kind==="sword")this.drawSword(frame);
    else this.drawGate(frame);
    if(frame.state==="hit"){
      this.pulse.visible=true;
      this.pulse.position.set(0,.2,5);
      this.pulse.scale.setScalar(1.6+2.2*frame.fade);
      this.pulse.material.color.set(frame.kind==="sword"?0xff9966:0xddbfef);
      this.pulse.material.opacity=.86*(1-frame.fade);
    }
  }
}
