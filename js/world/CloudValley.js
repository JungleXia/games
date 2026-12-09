import * as T from "../../assets/vendor/three-r160.module.js";

export class CloudValley {
  constructor(container, config) {
    this.renderer = new T.WebGLRenderer({ antialias:true, powerPreference:"low-power" });
    container.append(this.renderer.domElement);
    this.scene = new T.Scene();
    this.scene.background = new T.Color(0xbfd5cd);
    this.scene.fog = new T.FogExp2(0xbfd5cd, 0.005);
    this.camera = new T.PerspectiveCamera(55, 1, 0.2, 1100);
    this.scene.add(new T.HemisphereLight(0xfff4d5, 0x58736a, 2.1));
    const sun = new T.DirectionalLight(0xffefc6, 2.2);
    sun.position.set(-50, 90, 40);
    this.scene.add(sun);
    this.materials = new Map();
    const box = new T.BoxGeometry();
    const cliff = new T.CylinderGeometry(.32, 1, 1, 7, 1);
    const cone = new T.ConeGeometry(1, 1, 7);
    const sphere = new T.SphereGeometry(1, 12, 8);
    const piece = (shape, color, x, y, z, sx, sy, sz, parent=this.scene) => {
      if (!this.materials.has(color)) this.materials.set(color, new T.MeshStandardMaterial({ color, flatShading:true, roughness:1 }));
      const mesh = new T.Mesh(shape, this.materials.get(color));
      mesh.position.set(x,y,z);
      mesh.scale.set(sx,sy,sz);
      parent.add(mesh);
      return mesh;
    };
    piece(box,0x739f91,0,-4,0,510,8,510);
    piece(box,0xadab91,0,0.03,12,14,.1,166);
    for (let i=0;i<68;i++) {
      const angle=i*2.39996;
      const radius=110+(i%7)*27;
      const x=Math.sin(angle)*radius, z=Math.cos(angle)*radius;
      const h=24+(i*29%96);
      piece(cliff,i%2?0x4b776d:0x627e73,x,h*.45-10,z,18+i%17,h,24+i%13);
      piece(cone,0x496e5a,x,h*.95-10,z,7,5,9);
    }
    for (let i=0;i<48;i++) {
      const x=(i%2?1:-1)*(17+(i*13)%76), z=100-(i*23)%196;
      piece(box,0x594f40,x,3,z,1,6,1);
      piece(cone,0x315a4c,x,6,z,4,7,4);
      piece(cone,0x466a53,x,9,z,3,6,3);
    }
    const gateZ=config.bossZ-9;
    for (const x of [-9,9]) piece(box,0x804f42,x,5,gateZ,1.8,10,2);
    piece(box,0x965b44,0,9,gateZ,22,2,3);
    piece(new T.CylinderGeometry(0.55,1,1,4),0x254745,0,11,gateZ,18,3,7).rotation.y=Math.PI/4;
    // The landscape is static. Draw repeated trees and cliffs in a single call per mesh/material.
    const batches = new Map();
    for (const mesh of this.scene.children.filter(object=>object.isMesh)) {
      const key = mesh.geometry.uuid + mesh.material.uuid;
      if (!batches.has(key)) batches.set(key, []);
      batches.get(key).push(mesh);
    }
    for (const meshes of batches.values()) {
      if (meshes.length < 2) continue;
      const batch = new T.InstancedMesh(meshes[0].geometry, meshes[0].material, meshes.length);
      meshes.forEach((mesh,index)=>{
        mesh.updateMatrix();
        batch.setMatrixAt(index,mesh.matrix);
        this.scene.remove(mesh);
      });
      this.scene.add(batch);
    }
    const actor = (robe, scale) => {
      const root = new T.Group();
      this.scene.add(root);
      piece(cone,robe,0,1.4,0,1,2.8,.85,root);
      piece(sphere,0xddb68f,0,3,0,.44,.52,.44,root);
      piece(box,0xc3a268,0,1.65,0,1.22,.2,.8,root);
      root.scale.setScalar(scale);
      return root;
    };
    this.hero=actor(0x317d78,1.35);
    piece(box,0xbad5c9,0,.08,0,.55,.16,4.8,this.hero);
    piece(box,0x32413c,0,3.47,0,.5,.36,.5,this.hero);
    this.enemy=actor(0x473747,2.8);
    this.enemy.position.z=config.bossZ;
    piece(box,0x594939,1.1,2.4,0,.16,4.8,.16,this.enemy);
    piece(sphere,0xbb995b,1.1,4.9,0,.36,.48,.22,this.enemy);
    this.danger=piece(new T.TorusGeometry(1,.06,6,54),0xc84b31,0,0,0,1,1,1);
    this.danger.rotation.x=Math.PI/2;
    this.shield=piece(new T.TorusGeometry(2,.1,6,48),0xeec15e,0,0,0,1,1,1);
    this.shield.rotation.x=Math.PI/2;
    this.bolt=piece(box,0xeedca1,0,0,0,.24,.24,1);
    this.bossZ=config.bossZ;
    this.resize();
    window.addEventListener("resize",()=>this.resize());
  }

  resize() {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,1.6));
    this.renderer.setSize(innerWidth,innerHeight);
    this.camera.aspect=innerWidth/innerHeight;
    this.camera.updateProjectionMatrix();
  }

  draw(game) {
    const {x,z,height,warning}=game;
    this.hero.position.set(x,height+.15,z);
    this.camera.position.set(x,height+13,z+24);
    this.camera.lookAt(x,height+1,z-14);
    this.enemy.visible=game.enemy>0;
    this.danger.visible=!!warning;
    if (warning) {
      this.danger.position.set(warning.x,warning.height+.24,warning.z);
      this.danger.scale.setScalar(warning.radius);
    }
    this.shield.visible=game.guard>0;
    this.shield.position.set(x,height+1,z);
    this.bolt.visible=game.flash>0;
    if (this.bolt.visible) {
      const end=new T.Vector3(0,6,this.bossZ);
      const start=this.hero.position.clone();
      start.y+=2;
      this.bolt.position.copy(start).lerp(end,1-game.flash/.26);
      this.bolt.lookAt(end);
      this.bolt.scale.z=4;
    }
    this.renderer.render(this.scene,this.camera);
  }
}
