import * as T from "../../assets/vendor/three-r160.module.js";

export class BaimanSwarmArts {
  constructor(scene) {
    this.root = scene.group();
    this.root.visible = false;

    // 1. 地面百蛮毒煞/玄阴毒坛法阵环
    this.ringMat = new T.MeshBasicMaterial({
      color: 0x9be36b,
      transparent: true,
      opacity: 0.52,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.ring = new T.Mesh(new T.TorusGeometry(3.4, 0.09, 6, 48), this.ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.14;
    this.root.add(this.ring);

    // 2. 36 颗盘旋 3D 金蚕蛊云粒子群
    const count = 36;
    const positions = new Float32Array(count * 3);
    this.seeds = Array.from({ length: count }, (_, i) => ({
      angle: (i / count) * Math.PI * 2,
      radius: 1.6 + (i % 4) * 0.65,
      height: 0.9 + (i % 5) * 0.55,
      speed: 1.4 + (i % 3) * 0.45
    }));
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(positions, 3));
    this.swarmMat = new T.PointsMaterial({
      color: 0xd9f578,
      size: 0.36,
      transparent: true,
      opacity: 0.86,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.swarm = new T.Points(geo, this.swarmMat);
    this.root.add(this.swarm);

    // 3. 第250关绿袍老祖悬浮母蛊光核 + 幽绿毒雾光柱
    this.motherCoreMat = new T.MeshBasicMaterial({
      color: 0xbef57a,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.motherCore = new T.Mesh(new T.OctahedronGeometry(0.62, 1), this.motherCoreMat);
    this.motherCore.position.y = 3.8;
    this.root.add(this.motherCore);

    this.pillarMat = new T.MeshBasicMaterial({
      color: 0x76c96e,
      transparent: true,
      opacity: 0.18,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.pillar = new T.Mesh(new T.CylinderGeometry(1.1, 2.3, 6.2, 20, 1, true), this.pillarMat);
    this.pillar.position.y = 3.1;
    this.root.add(this.pillar);

    // 4. 分光收尾金青锁环（随心现化破蛊/收幡）
    this.lockRingMat = new T.MeshBasicMaterial({
      color: 0xffe48c,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.lockRing = new T.Mesh(new T.TorusGeometry(2.5, 0.08, 8, 44), this.lockRingMat);
    this.lockRing.rotation.x = Math.PI / 2;
    this.lockRing.position.y = 1.8;
    this.lockRing.visible = false;
    this.root.add(this.lockRing);
  }

  draw(scene, game) {
    const active = Boolean(game.baimanEncounter && game.phase === "fight");
    this.root.visible = active;
    if (!active) return;

    const boss = game.foes.find(f => f.boss) || game.foes[0];
    const bx = boss?.x ?? 0;
    const bz = boss?.z ?? -4;
    this.root.position.set(bx, 0, bz);

    const t = game.time;
    const warning = game.warning > 0;
    const finishing = Boolean(game.baimanFinishReady || game.finisher);
    const impactAge = t - (game.enemyImpact?.at ?? -Infinity);
    const countered = game.enemyImpact?.kind === "counter" && impactAge >= 0 && impactAge < 0.7;

    // 更新 36 颗金蚕蛊云粒子盘旋轨迹
    const pos = this.swarm.geometry.attributes.position;
    const shrink = finishing ? 0.55 : warning ? 1.25 : 1.0;
    for (let i = 0; i < this.seeds.length; i++) {
      const s = this.seeds[i];
      const a = s.angle + t * s.speed * (warning ? 1.6 : 1);
      const r = s.radius * shrink;
      const y = s.height + Math.sin(t * 2.4 + i) * 0.35;
      pos.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
    }
    pos.needsUpdate = true;
    this.swarmMat.color.setHex(countered ? 0xffe48c : game.greenPatriarch ? 0xa3f279 : 0xe4f57a);

    // 地面法阵环
    this.ring.rotation.z = t * (warning ? 1.6 : 0.7);
    this.ringMat.color.setHex(finishing ? 0xffe48c : countered ? 0x9ef5d8 : warning ? 0xd96bff : 0x8be068);
    this.ringMat.opacity = warning ? 0.72 : 0.45;

    // 绿袍母蛊光核与毒雾光柱
    this.motherCore.visible = Boolean(game.greenPatriarch);
    if (this.motherCore.visible) {
      this.motherCore.rotation.y = t * 2.2;
      this.motherCore.position.y = 3.8 + Math.sin(t * 3) * 0.22;
      this.motherCore.scale.setScalar(warning ? 1.35 : countered ? 0.65 : 1.0);
      this.motherCoreMat.color.setHex(countered ? 0xffe48c : warning ? 0xe58cff : 0xbef57a);
    }

    this.pillar.visible = warning || finishing;
    if (this.pillar.visible) {
      this.pillar.rotation.y = -t * 1.6;
      this.pillarMat.color.setHex(finishing ? 0xffe48c : 0x76c96e);
      this.pillarMat.opacity = finishing ? 0.28 : 0.16 + 0.12 * Math.sin(t * 6);
    }

    // 分光锁蛊/锁幡金环
    this.lockRing.visible = finishing;
    if (finishing) {
      this.lockRing.rotation.z = t * 2.8;
      this.lockRing.scale.setScalar(0.95 + 0.12 * Math.sin(t * 7));
    }
  }
}
