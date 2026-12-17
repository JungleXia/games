import * as T from "../../assets/vendor/three-r160.module.js";

// 八大地域水墨仿 3D 氛围配色表（灯光、雾效、远山剪影、灵气粒子、法阵色调）
export const REALM_PALETTES = [
  { name: "莽苍山", sky: 0xbcd3c6, fog: 0xb7cfc2, key: 0xffe4b2, hemiTop: 0xfff1d6, hemiBot: 0x456657, mountainNear: 0x496d62, mountainFar: 0x76998d, rune: 0x8be2c7, mote: 0xe6f7d4 },
  { name: "慈云寺", sky: 0xbec7be, fog: 0xb2bdb3, key: 0xffd59c, hemiTop: 0xfff0d4, hemiBot: 0x5c4f45, mountainNear: 0x5a5850, mountainFar: 0x838a84, rune: 0xe8c47a, mote: 0xffe7b3 },
  { name: "岷江水眼", sky: 0x99b8bf, fog: 0x8faeb8, key: 0xdff5ff, hemiTop: 0xe2f7ff, hemiBot: 0x2d5563, mountainNear: 0x355c6b, mountainFar: 0x628c99, rune: 0x7ee7f2, mote: 0xc4f7ff },
  { name: "百蛮毒窟", sky: 0x7d8f7e, fog: 0x708474, key: 0xd9e8a8, hemiTop: 0xd8f0ba, hemiBot: 0x354738, mountainNear: 0x364d3e, mountainFar: 0x5a7562, rune: 0xa2e37d, mote: 0xd2f59e },
  { name: "东海", sky: 0x9abfd1, fog: 0x90b8cc, key: 0xfff0cf, hemiTop: 0xeaf8ff, hemiBot: 0x2b5d78, mountainNear: 0x2f5f7a, mountainFar: 0x6290a8, rune: 0x76e0ff, mote: 0xd9f6ff },
  { name: "幻波池", sky: 0x9ba6c4, fog: 0x8f9bbd, key: 0xeed9ff, hemiTop: 0xf1e6ff, hemiBot: 0x3c436b, mountainNear: 0x434a73, mountainFar: 0x7178a3, rune: 0xc29eff, mote: 0xe8d9ff },
  { name: "紫云宫", sky: 0xa89bc4, fog: 0x9e91ba, key: 0xffdfca, hemiTop: 0xfae8ff, hemiBot: 0x4d3c69, mountainNear: 0x543e70, mountainFar: 0x816da1, rune: 0xe3a8ff, mote: 0xf5d6ff },
  { name: "北海", sky: 0x8fa8ba, fog: 0x859fb2, key: 0xd9eeff, hemiTop: 0xe0f2ff, hemiBot: 0x284359, mountainNear: 0x2d485e, mountainFar: 0x5a778f, rune: 0x8cd9ff, mote: 0xd4f0ff }
];

function makeMountainTexture(seed, topHex, bottomHex) {
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 384;
  const ctx = canvas.getContext("2d");

  const grad = ctx.createLinearGradient(0, 56, 0, 384);
  grad.addColorStop(0, topHex);
  grad.addColorStop(0.72, bottomHex);
  grad.addColorStop(1, "rgba(255,255,255,0)");

  ctx.beginPath();
  ctx.moveTo(0, 384);
  const steps = 36;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const x = u * 1024;
    const ridge =
      Math.sin(u * Math.PI * 3.2 + seed) * 58 +
      Math.sin(u * Math.PI * 7.5 + seed * 1.9) * 28 +
      Math.cos(u * Math.PI * 13.0 + seed * 0.7) * 12;
    const arch = Math.sin(u * Math.PI) * 52;
    const y = 210 - arch - ridge * 0.75;
    ctx.lineTo(x, Math.max(36, Math.min(310, y)));
  }
  ctx.lineTo(1024, 384);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // 水墨山脊淡墨晕染描边
  ctx.strokeStyle = "rgba(255, 250, 236, 0.18)";
  ctx.lineWidth = 3;
  ctx.stroke();

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeGodRayTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "rgba(255, 246, 212, 0.24)");
  grad.addColorStop(0.5, "rgba(246, 240, 210, 0.10)");
  grad.addColorStop(1, "rgba(246, 240, 210, 0)");
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(82, 0);
  ctx.lineTo(174, 0);
  ctx.lineTo(248, 512);
  ctx.lineTo(8, 512);
  ctx.closePath();
  ctx.fill();
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeMistTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext("2d");
  for (let i = 0; i < 6; i++) {
    const cx = 72 + i * 74;
    const cy = 84 + Math.sin(i * 1.4) * 18;
    const r = 64 + (i % 3) * 18;
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, r);
    g.addColorStop(0, "rgba(242, 249, 244, 0.34)");
    g.addColorStop(0.55, "rgba(228, 240, 235, 0.14)");
    g.addColorStop(1, "rgba(228, 240, 235, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeArrayDiscTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const c = 256;

  // 柔和法阵底光
  const glow = ctx.createRadialGradient(c, c, 24, c, c, 244);
  glow.addColorStop(0, "rgba(180, 245, 224, 0.16)");
  glow.addColorStop(0.65, "rgba(152, 226, 206, 0.10)");
  glow.addColorStop(1, "rgba(152, 226, 206, 0)");
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(c, c, 244, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(224, 248, 236, 0.78)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(c, c, 226, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(c, c, 198, 0, Math.PI * 2);
  ctx.stroke();

  // 八卦方位刻度与剑纹
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    ctx.save();
    ctx.translate(c, c);
    ctx.rotate(a);
    ctx.strokeStyle = "rgba(235, 248, 230, 0.62)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -198);
    ctx.lineTo(0, -226);
    ctx.stroke();

    // 卦象短横
    for (let bar = 0; bar < 3; bar++) {
      const y = -168 - bar * 9;
      if ((i + bar) % 2 === 0) {
        ctx.beginPath();
        ctx.moveTo(-18, y);
        ctx.lineTo(18, y);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(-18, y);
        ctx.lineTo(-4, y);
        ctx.moveTo(4, y);
        ctx.lineTo(18, y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 内环星阵连线
  ctx.strokeStyle = "rgba(246, 232, 186, 0.42)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const x = c + Math.cos(a) * 142;
    const y = c + Math.sin(a) * 142;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeStoneFloorOverlayTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  const c = 256;

  // 透视战台石阶圆台（供 26 关后手绘背景模式下依然保持立体地面锚点）
  const g = ctx.createRadialGradient(c, c, 28, c, c, 246);
  g.addColorStop(0, "rgba(20, 38, 36, 0.42)");
  g.addColorStop(0.6, "rgba(24, 44, 41, 0.24)");
  g.addColorStop(0.86, "rgba(18, 34, 32, 0.08)");
  g.addColorStop(1, "rgba(18, 34, 32, 0)");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c, c, 246, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "rgba(220, 234, 218, 0.22)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, 178, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c, c, 118, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export class DioramaStage {
  constructor(scene, hemiLight, dirLight) {
    this.scene = scene;
    this.hemiLight = hemiLight;
    this.dirLight = dirLight;
    this.region = -1;

    this.root = new T.Group();
    scene.add(this.root);

    // 1. 多层水墨远山剪影（形成强 3D 视差）
    this.parallaxGroup = new T.Group();
    this.root.add(this.parallaxGroup);

    this.farMountainMat = new T.MeshBasicMaterial({
      map: makeMountainTexture(1.3, "rgba(96, 134, 124, 0.92)", "rgba(148, 178, 168, 0.55)"),
      transparent: true,
      depthWrite: false,
      fog: true
    });
    const farMountain = new T.Mesh(new T.PlaneGeometry(132, 46), this.farMountainMat);
    farMountain.position.set(0, 17, -64);
    this.parallaxGroup.add(farMountain);

    this.nearMountainMat = new T.MeshBasicMaterial({
      map: makeMountainTexture(3.7, "rgba(56, 92, 82, 0.94)", "rgba(92, 126, 114, 0.62)"),
      transparent: true,
      depthWrite: false,
      fog: true
    });
    const nearMountain = new T.Mesh(new T.PlaneGeometry(98, 34), this.nearMountainMat);
    nearMountain.position.set(-4, 11.5, -42);
    this.parallaxGroup.add(nearMountain);

    // 2. 飘动水墨山岚云雾带（3 层不同深度）
    const mistTex = makeMistTexture();
    this.mistLayers = [
      { z: -30, y: 5.5, w: 66, h: 15, speed: 0.45, baseX: -6, opacity: 0.52 },
      { z: -15, y: 2.6, w: 50, h: 11, speed: -0.62, baseX: 5, opacity: 0.36 },
      { z: 12, y: 1.8, w: 38, h: 8, speed: 0.38, baseX: 0, opacity: 0.24 }
    ].map(cfg => {
      const mat = new T.MeshBasicMaterial({
        map: mistTex,
        transparent: true,
        opacity: cfg.opacity,
        depthWrite: false
      });
      const mesh = new T.Mesh(new T.PlaneGeometry(cfg.w, cfg.h), mat);
      mesh.position.set(cfg.baseX, cfg.y, cfg.z);
      this.root.add(mesh);
      return { ...cfg, mesh };
    });

    // 3. 立体地面剑阵底座（即使切到手绘远景，也保留强透视地面锚点）
    this.paintedAnchor = new T.Mesh(
      new T.PlaneGeometry(30, 28),
      new T.MeshBasicMaterial({
        map: makeStoneFloorOverlayTexture(),
        transparent: true,
        depthWrite: false,
        opacity: 0.92
      })
    );
    this.paintedAnchor.rotation.x = -Math.PI / 2;
    this.paintedAnchor.position.set(0, 0.02, 1.5);
    this.root.add(this.paintedAnchor);

    // 4. 玩家方旋转八卦剑阵法盘（3D 透视贴地）
    this.playerArrayMat = new T.MeshBasicMaterial({
      map: makeArrayDiscTexture(),
      color: 0x8be2c7,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.playerArray = new T.Mesh(new T.PlaneGeometry(14.5, 14.5), this.playerArrayMat);
    this.playerArray.rotation.x = -Math.PI / 2;
    this.playerArray.position.set(0, 0.05, 5.4);
    this.root.add(this.playerArray);

    // 4b. 两侧立体仙侠青石灯柱（增强中景 3D 纵深与暖金冷青对比）
    this.lanterns = [];
    const stoneMat = new T.MeshStandardMaterial({ color: 0x4b5c58, flatShading: true, roughness: 0.92 });
    const capMat = new T.MeshStandardMaterial({ color: 0x344644, flatShading: true, roughness: 0.88 });
    this.lanternGlowMat = new T.MeshBasicMaterial({
      color: 0xffdf99,
      transparent: true,
      opacity: 0.88
    });
    const lanternPositions = [
      [-6.8, 0, -2.5],
      [6.8, 0, -2.5],
      [-7.6, 0, 5.2],
      [7.6, 0, 5.2]
    ];
    for (const [lx, ly, lz] of lanternPositions) {
      const g = new T.Group();
      g.position.set(lx, ly, lz);
      const base = new T.Mesh(new T.CylinderGeometry(0.42, 0.58, 0.45, 6), stoneMat);
      base.position.y = 0.22;
      const post = new T.Mesh(new T.CylinderGeometry(0.18, 0.24, 1.55, 6), stoneMat);
      post.position.y = 1.2;
      const core = new T.Mesh(new T.OctahedronGeometry(0.26, 0), this.lanternGlowMat);
      core.position.y = 2.18;
      const cap = new T.Mesh(new T.ConeGeometry(0.56, 0.42, 6), capMat);
      cap.position.y = 2.6;
      g.add(base, post, core, cap);
      this.root.add(g);
      this.lanterns.push({ group: g, core });
    }

    // 5. 柔和斜射丁达尔天光光束（Volumetric God-Rays，增强 3D 空间空气透视）
    const rayTex = makeGodRayTexture();
    this.godRays = [
      { x: -7, y: 15, z: -18, w: 15, h: 36, rotZ: -0.26, baseOpacity: 0.42 },
      { x: 2, y: 16, z: -24, w: 19, h: 40, rotZ: -0.22, baseOpacity: 0.34 }
    ].map(cfg => {
      const mat = new T.MeshBasicMaterial({
        map: rayTex,
        color: 0xffecc2,
        transparent: true,
        opacity: cfg.baseOpacity,
        depthWrite: false,
        blending: T.AdditiveBlending
      });
      const mesh = new T.Mesh(new T.PlaneGeometry(cfg.w, cfg.h), mat);
      mesh.position.set(cfg.x, cfg.y, cfg.z);
      mesh.rotation.z = cfg.rotZ;
      this.root.add(mesh);
      return { ...cfg, mesh, mat };
    });

    // 6. 悬浮灵气微粒（64 颗 3D 空间浮尘/剑意光点）
    const moteCount = 64;
    const positions = new Float32Array(moteCount * 3);
    this.moteSeeds = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) {
      const x = (Math.random() - 0.5) * 30;
      const y = 0.6 + Math.random() * 11;
      const z = -18 + Math.random() * 28;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      this.moteSeeds[i * 3] = x;
      this.moteSeeds[i * 3 + 1] = y;
      this.moteSeeds[i * 3 + 2] = 0.4 + Math.random() * 1.1;
    }
    const moteGeo = new T.BufferGeometry();
    moteGeo.setAttribute("position", new T.BufferAttribute(positions, 3));
    this.moteMat = new T.PointsMaterial({
      color: 0xe6f7d4,
      size: 0.28,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.motes = new T.Points(moteGeo, this.moteMat);
    this.root.add(this.motes);
  }

  applyRegion(regionIndex, painted) {
    const idx = Math.max(0, Math.min(REALM_PALETTES.length - 1, regionIndex || 0));
    const palette = REALM_PALETTES[idx];
    if (this.region !== idx) {
      this.region = idx;
      this.hemiLight.color.setHex(palette.hemiTop);
      this.hemiLight.groundColor.setHex(palette.hemiBot);
      this.dirLight.color.setHex(palette.key);
      if (this.scene.fog) this.scene.fog.color.setHex(palette.fog);
      this.farMountainMat.color.setHex(palette.mountainFar);
      this.nearMountainMat.color.setHex(palette.mountainNear);
      this.playerArrayMat.color.setHex(palette.rune);
      this.moteMat.color.setHex(palette.mote);
      for (const ray of this.godRays) ray.mat.color.setHex(palette.key);
    }
    // 当使用手绘远景图时隐藏远山剪影板，但保留立体地面锚点、流云与灵气微粒！
    this.parallaxGroup.visible = !painted;
    this.paintedAnchor.visible = painted;
    for (const l of this.lanterns) l.group.visible = !painted;
  }

  update(time, game, painted) {
    this.applyRegion(game.sceneRegion, painted);

    // 飘动云岚
    for (const layer of this.mistLayers) {
      layer.mesh.position.x = layer.baseX + Math.sin(time * 0.16 * layer.speed) * 5.2;
      layer.mesh.material.opacity = painted ? layer.opacity * 0.58 : layer.opacity;
    }

    // 剑阵缓慢旋转 + 护法/集火高亮呼吸
    this.playerArray.rotation.z = time * 0.28;
    const boosted = game.shield > 0 || game.phase === "trial";
    const pulse = 0.5 + 0.5 * Math.sin(time * (boosted ? 5.2 : 2.2));
    this.playerArrayMat.opacity = boosted ? 0.62 + pulse * 0.25 : 0.34 + pulse * 0.14;
    const scale = boosted ? 1.06 + pulse * 0.04 : 1.0;
    this.playerArray.scale.set(scale, scale, 1);

    // 石灯灯火微弱呼吸与旋转
    for (let i = 0; i < this.lanterns.length; i++) {
      const core = this.lanterns[i].core;
      core.rotation.y = time * 0.9 + i;
      const s = 0.92 + 0.14 * Math.sin(time * 3.1 + i * 1.4);
      core.scale.setScalar(s);
    }

    // 天光丁达尔光束缓慢明暗呼吸
    for (let i = 0; i < this.godRays.length; i++) {
      const ray = this.godRays[i];
      const breathe = 0.72 + 0.28 * Math.sin(time * 0.65 + i * 1.8);
      ray.mat.opacity = ray.baseOpacity * breathe * (painted ? 0.55 : 1);
    }

    // 灵气粒子漂浮上升
    const pos = this.motes.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const baseX = this.moteSeeds[i * 3];
      const baseY = this.moteSeeds[i * 3 + 1];
      const spd = this.moteSeeds[i * 3 + 2];
      const y = ((baseY + time * 0.55 * spd) % 11.5) + 0.4;
      const x = baseX + Math.sin(time * 0.7 * spd + i) * 0.75;
      pos.setXY(i, x, y);
    }
    pos.needsUpdate = true;
  }
}
