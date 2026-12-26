import * as T from "../../assets/vendor/three-r160.module.js";
import { seamSite } from "./RiverSeamBreak.js";
import { milliseconds } from "./LiveCast.js";

export class RiverSeamArts {
  constructor(scene) {
    this.root = scene.group();
    this.root.visible = false;
    this.root.position.set(seamSite.x, 0, seamSite.z);

    this.body = new T.Group();
    this.root.add(this.body);
    // 3D 丹炉主体占位模型（图集加载后由 PaintedActors 替换）
    scene.piece("orb", 0x6f5d47, 0, 1.15, 0, 1.65, 1.05, 1.48, this.body);
    for (const x of [-0.55, 0.55]) scene.piece("trunk", 0x45493b, x, 0.4, 0, 0.24, 0.8, 0.28, this.body);
    scene.piece("trunk", 0xa98050, 0, 1.72, 0, 1.85, 0.18, 1.68, this.body);

    // 炉缝寒霜光环
    this.ringMat = new T.MeshBasicMaterial({
      color: 0x8be9ff,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.ring = new T.Mesh(new T.TorusGeometry(1.75, 0.08, 6, 44), this.ringMat);
    this.ring.rotation.x = -Math.PI / 2;
    this.ring.position.y = 0.14;
    this.root.add(this.ring);

    // 炉缝起霜/地阴火截炼立体光柱
    this.pillarMat = new T.MeshBasicMaterial({
      color: 0x7ce6ff,
      transparent: true,
      opacity: 0.24,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.pillar = new T.Mesh(new T.CylinderGeometry(0.95, 1.55, 5.2, 20, 1, true), this.pillarMat);
    this.pillar.position.y = 2.6;
    this.root.add(this.pillar);

    this.plate = scene.caption(this.root, "水眼丹炉", 2.85);
    this.plate.scale.set(3.8, 1.0, 1);
  }

  draw(scene, game) {
    const seam = game.seamBreak;
    const visible = Boolean(seam && game.phase !== "trial" && game.phase !== "promoting");
    this.root.visible = visible;
    if (!visible) return;

    const cast = game.seamCast;
    const active = cast?.view(milliseconds(game.time));
    const warning = Boolean(active);
    const broken = seam.state === "broken";
    const missed = seam.state === "missed";
    const age = seam.last ? game.time - seam.last.at : Infinity;
    const flare = age >= 0 && age < 0.7 ? 1 - age / 0.7 : 0;

    scene.art.draw(this.body, "river-furnace", Number(warning), 3.35);
    const painted = this.body.userData.artSprite;
    if (painted) {
      painted.material.color.setHex(warning ? 0xc2f2ff : broken ? 0xffdfc2 : missed ? 0x8a9aa6 : 0xffffff);
    }

    this.plate.visible = warning || broken;
    this.ring.visible = warning || broken || missed;
    this.ringMat.color.setHex(warning ? 0x7ceeff : broken ? 0xff9458 : 0x75909e);
    this.ringMat.opacity = warning ? 0.65 + 0.25 * active.progress : broken ? 0.45 + 0.4 * flare : 0.35;
    this.ring.scale.setScalar(warning ? 1.28 - 0.22 * active.progress : 1 + 0.32 * flare);

    this.pillar.visible = warning || (broken && flare > 0);
    if (this.pillar.visible) {
      this.pillar.rotation.y = game.time * (warning ? 1.8 : 3.2);
      this.pillarMat.color.setHex(broken ? 0xff8a54 : 0x7ceeff);
      this.pillarMat.opacity = warning ? 0.16 + 0.18 * active.progress : 0.38 * flare;
    }
  }
}
