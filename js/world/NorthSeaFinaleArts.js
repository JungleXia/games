import * as T from "../../assets/vendor/three-r160.module.js";

export class NorthSeaFinaleArts {
  constructor(scene) {
    this.root = scene.group();
    this.root.visible = false;

    // 1. 双剑/北海劫潮双层光环（紫郢紫 + 青索青，或冰蓝/佛金/终劫紫金）
    this.ringAMat = new T.MeshBasicMaterial({
      color: 0xb884ff,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.ringA = new T.Mesh(new T.TorusGeometry(4.3, 0.1, 8, 56), this.ringAMat);
    this.ringA.rotation.x = -Math.PI / 2;
    this.ringA.position.y = 0.16;

    this.ringBMat = new T.MeshBasicMaterial({
      color: 0x72f2db,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.ringB = new T.Mesh(new T.TorusGeometry(2.9, 0.09, 8, 48), this.ringBMat);
    this.ringB.rotation.x = -Math.PI / 2;
    this.ringB.position.y = 0.28;
    this.root.add(this.ringA, this.ringB);

    // 2. 空中交错双剑/终劫星环
    this.orbitA = new T.Mesh(
      new T.TorusGeometry(2.4, 0.065, 8, 44),
      new T.MeshBasicMaterial({ color: 0xc28cff, transparent: true, opacity: 0.72, depthWrite: false, blending: T.AdditiveBlending })
    );
    this.orbitA.position.y = 2.6;
    this.orbitA.rotation.x = Math.PI * 0.34;

    this.orbitB = new T.Mesh(
      new T.TorusGeometry(2.4, 0.065, 8, 44),
      new T.MeshBasicMaterial({ color: 0x78f5de, transparent: true, opacity: 0.72, depthWrite: false, blending: T.AdditiveBlending })
    );
    this.orbitB.position.y = 2.6;
    this.orbitB.rotation.x = -Math.PI * 0.34;
    this.root.add(this.orbitA, this.orbitB);

    // 3. 40 颗终局雷潮/冰晶/佛光灵气微粒
    const count = 40;
    const positions = new Float32Array(count * 3);
    this.seeds = Array.from({ length: count }, (_, i) => ({
      angle: (i / count) * Math.PI * 2,
      radius: 1.8 + (i % 5) * 0.65,
      height: 0.6 + (i % 6) * 0.7,
      speed: 1.3 + (i % 4) * 0.38
    }));
    const geo = new T.BufferGeometry();
    geo.setAttribute("position", new T.BufferAttribute(positions, 3));
    this.moteMat = new T.PointsMaterial({
      color: 0xe6d6ff,
      size: 0.36,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.motes = new T.Points(geo, this.moteMat);
    this.root.add(this.motes);

    // 4. 终局合击冲天剑柱
    this.pillarMat = new T.MeshBasicMaterial({
      color: 0xffe89c,
      transparent: true,
      opacity: 0.3,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.pillar = new T.Mesh(new T.CylinderGeometry(1.15, 2.5, 9.5, 24, 1, true), this.pillarMat);
    this.pillar.position.y = 4.75;
    this.pillar.visible = false;
    this.root.add(this.pillar);
  }

  draw(scene, game) {
    const active = Boolean(game.northSeaKind && game.phase === "fight");
    this.root.visible = active;
    if (!active) return;

    const boss = game.foes.find(f => f.boss) || game.foes[0];
    this.root.position.set(boss?.x ?? 0, 0, boss?.z ?? -4);

    const t = game.time;
    const kind = game.northSeaKind;
    const warning = game.warning > 0;
    const finishing = Boolean(game.northSeaFinishReady || game.finisher);

    const palette = {
      twinSwords: [0xb884ff, 0x72f2db, 0xe8d9ff],
      iceDragon: [0x78dcff, 0xc7f4ff, 0xd4f7ff],
      goldenShadow: [0xffd873, 0xffa65c, 0xfff0b8],
      finalDragon: [0xc48cff, 0xffe285, 0xf7e4ff]
    }[kind] || [0xc48cff, 0xffe285, 0xf7e4ff];

    this.ringAMat.color.setHex(finishing ? 0xffe89c : palette[0]);
    this.ringBMat.color.setHex(finishing ? 0x8ef5e4 : palette[1]);
    this.orbitA.material.color.setHex(palette[0]);
    this.orbitB.material.color.setHex(palette[1]);
    this.moteMat.color.setHex(palette[2]);

    this.ringA.rotation.z = t * (warning ? 1.8 : 0.8);
    this.ringB.rotation.z = -t * (warning ? 2.4 : 1.1);
    this.orbitA.rotation.z = t * 1.9;
    this.orbitB.rotation.z = -t * 2.1;

    const pos = this.motes.geometry.attributes.position;
    for (let i = 0; i < this.seeds.length; i++) {
      const s = this.seeds[i];
      const a = s.angle + t * s.speed * (warning ? 1.5 : 1);
      const r = s.radius * (finishing ? 0.68 : 1);
      const y = s.height + Math.sin(t * 2.8 + i) * 0.45;
      pos.setXYZ(i, Math.cos(a) * r, y, Math.sin(a) * r);
    }
    pos.needsUpdate = true;

    this.pillar.visible = finishing || warning;
    if (this.pillar.visible) {
      this.pillar.rotation.y = t * 2.6;
      this.pillarMat.color.setHex(finishing ? 0xffe89c : palette[0]);
      this.pillarMat.opacity = finishing ? 0.34 : 0.16 + 0.1 * Math.sin(t * 7);
    }
  }
}
