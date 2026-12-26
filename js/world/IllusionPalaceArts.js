import * as T from "../../assets/vendor/three-r160.module.js";

export class IllusionPalaceArts {
  constructor(scene) {
    this.root = scene.group();
    this.root.visible = false;

    // 1. 幻波池/紫云宫八卦镜阵地环
    this.outerMat = new T.MeshBasicMaterial({
      color: 0xff8f52,
      transparent: true,
      opacity: 0.62,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.outer = new T.Mesh(new T.TorusGeometry(3.8, 0.09, 6, 48), this.outerMat);
    this.outer.rotation.x = -Math.PI / 2;
    this.outer.position.y = 0.15;
    this.root.add(this.outer);

    // 2. 五枚绕阵悬浮 3D 幻镜/灯影/雷符棱晶
    const prismGeo = new T.OctahedronGeometry(0.45, 0);
    this.prisms = Array.from({ length: 5 }, (_, i) => {
      const mat = new T.MeshBasicMaterial({
        color: 0xffd27d,
        transparent: true,
        opacity: 0.85,
        depthWrite: false,
        blending: T.AdditiveBlending
      });
      const mesh = new T.Mesh(prismGeo, mat);
      this.root.add(mesh);
      return { mesh, mat, baseAngle: (i / 5) * Math.PI * 2 };
    });

    // 3. 破阵/收尾立体光柱
    this.pillarMat = new T.MeshBasicMaterial({
      color: 0xffe494,
      transparent: true,
      opacity: 0.28,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.pillar = new T.Mesh(new T.CylinderGeometry(1.0, 2.2, 8.0, 20, 1, true), this.pillarMat);
    this.pillar.position.y = 4.0;
    this.pillar.visible = false;
    this.root.add(this.pillar);
  }

  draw(scene, game) {
    const active = Boolean(game.palaceKind && game.phase === "fight");
    this.root.visible = active;
    if (!active) return;

    const boss = game.foes.find(f => f.boss) || game.foes[0];
    this.root.position.set(boss?.x ?? 0, 0, boss?.z ?? -4);

    const t = game.time;
    const warning = game.warning > 0;
    const finishing = Boolean(game.palaceFinishReady || game.finisher);

    const palette = {
      fireGate: [0xff7e47, 0xffd27d],
      taiyin: [0xa694ff, 0x8ae6ff],
      lotusLamp: [0xffc4e1, 0xffe894],
      thunderSpirit: [0xc48cff, 0xffe57a]
    }[game.palaceKind] || [0xffd27d, 0xffe894];

    this.outerMat.color.setHex(finishing ? 0xffe894 : palette[0]);
    this.outer.rotation.z = t * (warning ? 1.7 : 0.8);
    this.outer.scale.setScalar(warning ? 1.15 : 1.0);

    const radius = finishing ? 1.7 : warning ? 3.2 : 2.5;
    for (let i = 0; i < this.prisms.length; i++) {
      const p = this.prisms[i];
      const a = p.baseAngle + t * (warning ? 1.8 : 0.95);
      p.mesh.position.set(Math.cos(a) * radius, 2.2 + Math.sin(t * 2.5 + i) * 0.45, Math.sin(a) * radius);
      p.mesh.rotation.y = t * 2.2 + i;
      p.mat.color.setHex(i % 2 ? palette[1] : palette[0]);
    }

    this.pillar.visible = finishing || warning;
    if (this.pillar.visible) {
      this.pillar.rotation.y = -t * 2.1;
      this.pillarMat.color.setHex(finishing ? 0xffe894 : palette[0]);
      this.pillarMat.opacity = finishing ? 0.32 : 0.16 + 0.1 * Math.sin(t * 7);
    }
  }
}
