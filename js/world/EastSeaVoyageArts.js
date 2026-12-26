import * as T from "../../assets/vendor/three-r160.module.js";

export class EastSeaVoyageArts {
  constructor(scene) {
    this.root = scene.group();
    this.root.visible = false;

    // 1. 东海双层潮环（外环碧波、内环赤潮/烟罗）
    this.outerWaveMat = new T.MeshBasicMaterial({
      color: 0x5fd6f2,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.outerWave = new T.Mesh(new T.TorusGeometry(4.1, 0.1, 6, 52), this.outerWaveMat);
    this.outerWave.rotation.x = -Math.PI / 2;
    this.outerWave.position.y = 0.14;

    this.innerWaveMat = new T.MeshBasicMaterial({
      color: 0x9ef5ff,
      transparent: true,
      opacity: 0.58,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.innerWave = new T.Mesh(new T.TorusGeometry(2.65, 0.08, 6, 44), this.innerWaveMat);
    this.innerWave.rotation.x = -Math.PI / 2;
    this.innerWave.position.y = 0.22;
    this.root.add(this.outerWave, this.innerWave);

    // 2. 32 颗东海飞溅浪花灵光微粒
    const count = 32;
    const positions = new Float32Array(count * 3);
    this.spraySeeds = Array.from({ length: count }, (_, i) => ({
      angle: (i / count) * Math.PI * 2,
      radius: 2.0 + (i % 4) * 0.7,
      phase: i * 0.43,
      speed: 1.5 + (i % 3) * 0.4
    }));
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(positions, 3));
    this.sprayMat = new T.PointsMaterial({
      color: 0xd4f7ff,
      size: 0.32,
      transparent: true,
      opacity: 0.82,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.spray = new T.Points(geo, this.sprayMat);
    this.root.add(this.spray);

    // 3. 悬浮 3D 船件/镇海圣物光徽（随 400/425/450/475 关切换形态与色调）
    this.relicGroup = new T.Group();
    this.relicGroup.position.y = 4.1;
    this.relicMat = new T.MeshBasicMaterial({
      color: 0xffe494,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    const helmRing = new T.Mesh(new T.TorusGeometry(0.78, 0.06, 8, 24), this.relicMat);
    const spokeA = new T.Mesh(new T.BoxGeometry(1.75, 0.09, 0.09), this.relicMat);
    const spokeB = new T.Mesh(new T.BoxGeometry(0.09, 1.75, 0.09), this.relicMat);
    this.relicGroup.add(helmRing, spokeA, spokeB);
    this.root.add(this.relicGroup);

    // 4. 镇海锁潮金青光柱（收尾阶段亮起）
    this.lockPillarMat = new T.MeshBasicMaterial({
      color: 0xffe594,
      transparent: true,
      opacity: 0.28,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.lockPillar = new T.Mesh(new T.CylinderGeometry(1.0, 2.2, 7.2, 20, 1, true), this.lockPillarMat);
    this.lockPillar.position.y = 3.6;
    this.lockPillar.visible = false;
    this.root.add(this.lockPillar);
  }

  draw(scene, game) {
    const active = Boolean(game.eastSeaKind && game.phase === "fight");
    this.root.visible = active;
    if (!active) return;

    const boss = game.foes.find(f => f.boss) || game.foes[0];
    this.root.position.set(boss?.x ?? 0, 0, boss?.z ?? -4);

    const t = game.time;
    const warning = game.warning > 0;
    const finishing = Boolean(game.eastSeaFinishReady || game.finisher);
    const isCrimson = game.eastSeaKind === "oar" || game.eastSeaKind === "rudder";

    this.outerWave.rotation.z = t * (warning ? 1.7 : 0.75);
    this.innerWave.rotation.z = -t * (warning ? 2.2 : 1.05);
    this.outerWaveMat.color.setHex(finishing ? 0xffe594 : isCrimson && warning ? 0xff7b63 : 0x5fd6f2);
    this.innerWaveMat.color.setHex(finishing ? 0xa3f5ff : warning ? 0xffc478 : 0x9ef5ff);

    const waveScale = warning ? 1.15 + 0.08 * Math.sin(t * 8) : 1.0;
    this.outerWave.scale.setScalar(waveScale);

    const pos = this.spray.geometry.attributes.position;
    for (let i = 0; i < this.spraySeeds.length; i++) {
      const s = this.spraySeeds[i];
      const a = s.angle + t * s.speed;
      const y = 0.4 + Math.abs(Math.sin(t * 2.6 + s.phase)) * (warning ? 2.4 : 1.4);
      pos.setXYZ(i, Math.cos(a) * s.radius, y, Math.sin(a) * s.radius);
    }
    pos.needsUpdate = true;

    this.relicGroup.rotation.y = t * 1.4;
    this.relicGroup.rotation.z = t * (finishing ? 2.6 : 0.8);
    this.relicGroup.position.y = 4.0 + Math.sin(t * 2.8) * 0.22;
    this.relicMat.color.setHex(finishing ? 0xfff0b3 : isCrimson ? 0xffc680 : 0x8ef5ff);

    this.lockPillar.visible = finishing;
    if (finishing) {
      this.lockPillar.rotation.y = t * 2.4;
      this.lockPillarMat.opacity = 0.22 + 0.12 * Math.sin(t * 7);
    }
  }
}
