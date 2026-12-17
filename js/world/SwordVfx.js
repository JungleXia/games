import * as T from "../../assets/vendor/three-r160.module.js";

// 纯函数：计算 3D 弧线御剑轨迹点与切线（供渲染与单元测试复用）
export function computeSwordArc(start, target, seat, rawProgress) {
  const p = Math.max(0, Math.min(1, rawProgress));
  const outbound = p <= 0.55;
  const u = outbound ? p / 0.55 : (p - 0.55) / 0.45;
  const side = seat % 2 === 0 ? 1 : -1;
  const spread = 1.6 + (seat % 4) * 0.65;
  const arcSign = outbound ? side : -side * 0.75;

  const from = outbound ? start : target;
  const to = outbound ? target : start;

  const ctrlX = (from.x + to.x) * 0.5 + arcSign * spread;
  const ctrlY = Math.max(from.y, to.y) + (outbound ? 2.8 : 2.0) + (seat % 3) * 0.45;
  const ctrlZ = (from.z + to.z) * 0.5;

  const inv = 1 - u;
  const x = inv * inv * from.x + 2 * inv * u * ctrlX + u * u * to.x;
  const y = inv * inv * from.y + 2 * inv * u * ctrlY + u * u * to.y;
  const z = inv * inv * from.z + 2 * inv * u * ctrlZ + u * u * to.z;

  const dx = 2 * inv * (ctrlX - from.x) + 2 * u * (to.x - ctrlX);
  const dy = 2 * inv * (ctrlY - from.y) + 2 * u * (to.y - ctrlY);
  const dz = 2 * inv * (ctrlZ - from.z) + 2 * u * (to.z - ctrlZ);

  return { x, y, z, dx, dy, dz, outbound, impactMoment: outbound && u >= 0.88 };
}

// 纯函数：生成 3D 渐变剑光丝带顶点（解决 Windows WebGL Line 1px 上限问题）
export function buildRibbonVertices(points, maxHalfWidth = 0.28) {
  const count = points.length;
  const out = new Float32Array(count * 2 * 3);
  for (let i = 0; i < count; i++) {
    const pt = points[i];
    const next = points[Math.min(count - 1, i + 1)];
    const prev = points[Math.max(0, i - 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;
    const taper = Math.pow(1 - i / Math.max(1, count - 1), 1.3);
    const hw = maxHalfWidth * taper;

    const base = i * 6;
    out[base] = pt.x + nx * hw;
    out[base + 1] = pt.y + hw * 0.28;
    out[base + 2] = pt.z + nz * hw;

    out[base + 3] = pt.x - nx * hw;
    out[base + 4] = pt.y - hw * 0.28;
    out[base + 5] = pt.z - nz * hw;
  }
  return out;
}

// 纯函数：根据招式文本判定五行施法配色
export function spellTintFor(notice = "") {
  if (/雷|电|天劫/.test(notice)) return 0xc79bff;
  if (/火|焰|炉/.test(notice)) return 0xff8a54;
  if (/冰|寒|潮|霜/.test(notice)) return 0x7ceeff;
  if (/佛|金|幢/.test(notice)) return 0xffe28a;
  return 0xffdf85;
}

function makeCalloutTexture(text, fill, stroke) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 96;
  const ctx = canvas.getContext("2d");
  ctx.font = 'bold 46px "STKaiti", "KaiTi", "Microsoft YaHei", serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineWidth = 8;
  ctx.strokeStyle = stroke;
  ctx.strokeText(text, 128, 48);
  ctx.fillStyle = fill;
  ctx.fillText(text, 128, 48);
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

function makeSpellSigilTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const c = 128;
  ctx.strokeStyle = "rgba(255, 236, 174, 0.9)";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(c, c, 108, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c, c, 84, 0, Math.PI * 2);
  ctx.stroke();

  // 六芒星仙侠施法法印
  for (let rot = 0; rot < 2; rot++) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + (rot * Math.PI) / 3 - Math.PI / 2;
      const x = c + Math.cos(a) * 98;
      const y = c + Math.sin(a) * 98;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
  }
  const tex = new T.CanvasTexture(canvas);
  tex.colorSpace = T.SRGBColorSpace;
  return tex;
}

export class SwordVfx {
  constructor(scene) {
    this.scene = scene;
    this.root = new T.Group();
    scene.add(this.root);

    // 1. 预分配 9 条双层真 3D 剑光攻击轨迹丝带（外晕宽带 + 亮白核光 + 剑尖星芒）
    this.trailSamples = 14;
    const indices = [];
    for (let i = 0; i < this.trailSamples - 1; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    const tipGeo = new T.OctahedronGeometry(0.24, 0);

    this.trails = Array.from({ length: 9 }, (_, i) => {
      const outerGeo = new T.BufferGeometry();
      outerGeo.setAttribute("position", new T.BufferAttribute(new Float32Array(this.trailSamples * 6), 3));
      outerGeo.setIndex(indices);
      const outerMat = new T.MeshBasicMaterial({
        color: i === 0 ? 0xffe49c : 0x8ef0d4,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.8,
        depthWrite: false,
        blending: T.AdditiveBlending
      });
      const outerMesh = new T.Mesh(outerGeo, outerMat);
      outerMesh.visible = false;
      outerMesh.frustumCulled = false;

      const coreGeo = new T.BufferGeometry();
      coreGeo.setAttribute("position", new T.BufferAttribute(new Float32Array(this.trailSamples * 6), 3));
      coreGeo.setIndex(indices);
      const coreMat = new T.MeshBasicMaterial({
        color: 0xfffaf0,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: T.AdditiveBlending
      });
      const coreMesh = new T.Mesh(coreGeo, coreMat);
      coreMesh.visible = false;
      coreMesh.frustumCulled = false;

      const tipMat = new T.MeshBasicMaterial({
        color: 0xfff4cf,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        blending: T.AdditiveBlending
      });
      const tipOrb = new T.Mesh(tipGeo, tipMat);
      tipOrb.visible = false;

      this.root.add(outerMesh, coreMesh, tipOrb);
      return { outerMesh, outerGeo, outerMat, coreMesh, coreGeo, coreMat, tipOrb, tipMat };
    });

    // 1b. 敌方 3D 妖气攻击轨迹（预警/命中时从施法妖魔飞向防线的暗红轨迹 + 妖球）
    const enemyGeo = new T.BufferGeometry();
    enemyGeo.setAttribute("position", new T.BufferAttribute(new Float32Array(this.trailSamples * 6), 3));
    enemyGeo.setIndex(indices);
    this.enemyTrailMat = new T.MeshBasicMaterial({
      color: 0xe64d38,
      side: T.DoubleSide,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.enemyTrail = new T.Mesh(enemyGeo, this.enemyTrailMat);
    this.enemyTrail.visible = false;
    this.enemyTrail.frustumCulled = false;
    this.enemyOrb = new T.Mesh(
      new T.IcosahedronGeometry(0.42, 1),
      new T.MeshBasicMaterial({
        color: 0xff7559,
        transparent: true,
        opacity: 0.88,
        depthWrite: false,
        blending: T.AdditiveBlending
      })
    );
    this.enemyOrb.visible = false;
    this.root.add(this.enemyTrail, this.enemyOrb);

    // 2. 命中剑花、冲击波与交叉剑斩光痕对象池
    const ringGeo = new T.RingGeometry(0.45, 0.82, 24);
    const slashGeo = new T.PlaneGeometry(2.6, 0.24);
    const sparkGeo = new T.OctahedronGeometry(0.18, 0);
    this.bursts = Array.from({ length: 8 }, () => {
      const group = new T.Group();
      group.visible = false;
      const ringMat = new T.MeshBasicMaterial({
        color: 0xffe6a3,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.9,
        depthWrite: false,
        blending: T.AdditiveBlending
      });
      const ring = new T.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      group.add(ring);

      const slashMat = new T.MeshBasicMaterial({
        color: 0xfff3cf,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        blending: T.AdditiveBlending
      });
      const slashA = new T.Mesh(slashGeo, slashMat);
      slashA.rotation.z = Math.PI * 0.25;
      const slashB = new T.Mesh(slashGeo, slashMat);
      slashB.rotation.z = -Math.PI * 0.25;
      group.add(slashA, slashB);

      const sparks = Array.from({ length: 7 }, (_, j) => {
        const angle = (j / 7) * Math.PI * 2;
        const m = new T.Mesh(
          sparkGeo,
          new T.MeshBasicMaterial({
            color: j % 2 ? 0x9cf5dc : 0xffe59e,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
            blending: T.AdditiveBlending
          })
        );
        group.add(m);
        return { mesh: m, vx: Math.cos(angle) * 2.8, vy: 1.7 + (j % 3) * 0.75, vz: Math.sin(angle) * 2.8 };
      });
      this.root.add(group);
      return { group, ring, ringMat, slashA, slashB, slashMat, sparks, active: false, born: -Infinity };
    });
    this.firedShots = new Set();

    // 3. 3D 浮空战字弹窗池（剑斩 / 破招 / 护法 / 集火 / 拾取）
    this.calloutTextures = {
      hit: makeCalloutTexture("剑斩", "#fff1c2", "#17332c"),
      counter: makeCalloutTexture("破招!", "#ffd578", "#571f14"),
      guard: makeCalloutTexture("金光护体", "#ffe99e", "#3d290c"),
      focus: makeCalloutTexture("御剑集火!", "#ffdf85", "#4a2410"),
      loot: makeCalloutTexture("灵宝入袋", "#b8ffe0", "#13362a")
    };
    this.callouts = Array.from({ length: 6 }, () => {
      const mat = new T.SpriteMaterial({
        map: this.calloutTextures.hit,
        transparent: true,
        depthTest: false,
        depthWrite: false
      });
      const sprite = new T.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 4;
      this.root.add(sprite);
      return { sprite, mat, active: false, born: -Infinity, baseY: 2.5 };
    });
    this.lastImpactAt = -Infinity;
    this.lastShield = 0;
    this.lastFocusUntil = 0;
    this.lastLootAt = 0;

    // 4. 金光护体（周身双重倾斜金环 + 金身光柱 + 立体青金护法穹顶罩）
    this.domeGroup = new T.Group();
    this.domeGroup.visible = false;
    const domeGeo = new T.SphereGeometry(4.2, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
    this.domeMat = new T.MeshBasicMaterial({
      color: 0x76d6be,
      transparent: true,
      opacity: 0.14,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.domeShell = new T.Mesh(domeGeo, this.domeMat);
    this.domeGroup.add(this.domeShell);

    const haloGeo = new T.TorusGeometry(4.22, 0.06, 8, 48);
    this.domeWireMat = new T.MeshBasicMaterial({
      color: 0xffdf85,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    this.domeWire = new T.Group();
    const ringA = new T.Mesh(haloGeo, this.domeWireMat);
    ringA.rotation.x = Math.PI / 2;
    ringA.position.y = 0.25;
    const ringB = new T.Mesh(new T.TorusGeometry(3.45, 0.05, 8, 42), this.domeWireMat);
    ringB.rotation.x = Math.PI / 2 + 0.24;
    ringB.position.y = 1.65;
    this.domeWire.add(ringA, ringB);
    this.domeGroup.add(this.domeWire);
    this.root.add(this.domeGroup);

    // 4b. 角色周身金光护体光环 + 金身光柱
    this.goldenBody = new T.Group();
    this.goldenBody.visible = false;
    this.goldAuraMat = new T.MeshBasicMaterial({
      color: 0xffd966,
      transparent: true,
      opacity: 0.24,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    const goldColumn = new T.Mesh(new T.CylinderGeometry(1.15, 1.45, 3.8, 20, 1, true), this.goldAuraMat);
    goldColumn.position.y = 1.9;
    this.goldRing1 = new T.Mesh(
      new T.TorusGeometry(1.55, 0.055, 8, 36),
      new T.MeshBasicMaterial({ color: 0xffea94, transparent: true, opacity: 0.78, depthWrite: false, blending: T.AdditiveBlending })
    );
    this.goldRing1.position.y = 1.65;
    this.goldRing1.rotation.x = Math.PI * 0.36;
    this.goldRing2 = new T.Mesh(
      new T.TorusGeometry(1.35, 0.045, 8, 36),
      new T.MeshBasicMaterial({ color: 0xffe07a, transparent: true, opacity: 0.68, depthWrite: false, blending: T.AdditiveBlending })
    );
    this.goldRing2.position.y = 2.05;
    this.goldRing2.rotation.x = -Math.PI * 0.32;
    this.goldenBody.add(goldColumn, this.goldRing1, this.goldRing2);
    this.root.add(this.goldenBody);

    // 5. 施法特效（立体六芒法印光轮 + 五行剑气冲天光柱）
    this.spellSigilTex = makeSpellSigilTexture();
    this.spellCircle = new T.Group();
    this.spellCircle.visible = false;
    this.spellMat = new T.MeshBasicMaterial({
      map: this.spellSigilTex,
      color: 0xffdf85,
      transparent: true,
      opacity: 0.72,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    const sigilPlane = new T.Mesh(new T.PlaneGeometry(5.6, 5.6), this.spellMat);
    sigilPlane.rotation.x = -Math.PI / 2;
    sigilPlane.position.y = 0.14;
    this.spellCircle.add(sigilPlane);
    this.root.add(this.spellCircle);

    this.focusBeam = new T.Group();
    this.focusBeam.visible = false;
    this.focusBeamMat = new T.MeshBasicMaterial({
      color: 0xffdf85,
      transparent: true,
      opacity: 0.32,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    const beamMesh = new T.Mesh(new T.CylinderGeometry(0.65, 2.05, 13, 20, 1, true), this.focusBeamMat);
    beamMesh.position.y = 6.5;
    const beamRing = new T.Mesh(new T.TorusGeometry(2.2, 0.06, 8, 36), this.focusBeamMat);
    beamRing.rotation.x = Math.PI / 2;
    beamRing.position.y = 0.35;
    this.focusBeam.add(beamMesh, beamRing);
    this.root.add(this.focusBeam);

    // 6. 自动拾取战利品 3D 灵宝光球池
    const lootGeo = new T.OctahedronGeometry(0.24, 1);
    this.lootOrbs = Array.from({ length: 6 }, (_, i) => {
      const m = new T.Mesh(
        lootGeo,
        new T.MeshBasicMaterial({
          color: i % 2 ? 0xffe484 : 0x8ef5cf,
          transparent: true,
          opacity: 0.92,
          depthWrite: false,
          blending: T.AdditiveBlending
        })
      );
      m.visible = false;
      this.root.add(m);
      return { mesh: m, active: false, born: -Infinity, sx: 0, sy: 1, sz: -3, delay: i * 0.06 };
    });

    // 7. 立体 3D 敌招预警光柱
    this.warnPillar = new T.Group();
    this.warnPillar.visible = false;
    const pillarGeo = new T.CylinderGeometry(2.6, 3.1, 7.5, 24, 1, true);
    this.warnMat = new T.MeshBasicMaterial({
      color: 0xd9593d,
      transparent: true,
      opacity: 0.2,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending
    });
    const pillarMesh = new T.Mesh(pillarGeo, this.warnMat);
    pillarMesh.position.y = 3.75;
    this.warnPillar.add(pillarMesh);
    this.root.add(this.warnPillar);
  }

  spawnCallout(kind, x, y, z, time) {
    const tex = this.calloutTextures[kind];
    if (!tex) return;
    const slot = this.callouts.find(c => !c.active) || this.callouts[0];
    slot.active = true;
    slot.born = time;
    slot.baseY = y;
    slot.mat.map = tex;
    slot.mat.opacity = 1;
    slot.sprite.visible = true;
    slot.sprite.position.set(x, y, z);
    slot.sprite.scale.set(kind === "hit" ? 2.6 : 3.9, kind === "hit" ? 1.0 : 1.45, 1);
  }

  triggerBurst(x, y, z, time, color = 0xffe6a3) {
    const slot = this.bursts.find(b => !b.active) || this.bursts[0];
    slot.active = true;
    slot.born = time;
    slot.group.visible = true;
    slot.group.position.set(x, Math.max(0.3, y), z);
    slot.ringMat.color.setHex(color);
    slot.slashMat.color.setHex(color);
  }

  triggerLootPickup(time, leaderPos) {
    for (let i = 0; i < this.lootOrbs.length; i++) {
      const orb = this.lootOrbs[i];
      orb.active = true;
      orb.born = time + orb.delay;
      orb.sx = (i - 2.5) * 1.4;
      orb.sy = 1.1 + (i % 3) * 0.5;
      orb.sz = -2.5 - (i % 2) * 1.6;
      orb.mesh.visible = false;
    }
    this.spawnCallout("loot", leaderPos?.x ?? -6.2, 4.4, leaderPos?.z ?? 5, time);
  }

  updateTrail(seat, start, target, progress, colorHex) {
    const trail = this.trails[seat];
    if (!trail) return;
    if (progress <= 0 || progress >= 1) {
      trail.outerMesh.visible = false;
      trail.coreMesh.visible = false;
      trail.tipOrb.visible = false;
      return;
    }
    trail.outerMesh.visible = true;
    trail.coreMesh.visible = true;
    trail.tipOrb.visible = true;
    if (colorHex) trail.outerMat.color.setHex(colorHex);

    const span = 0.3;
    const pts = [];
    for (let i = 0; i < this.trailSamples; i++) {
      const sampleP = Math.max(0, progress - (i / (this.trailSamples - 1)) * span);
      pts.push(computeSwordArc(start, target, seat, sampleP));
    }
    trail.outerGeo.attributes.position.array.set(buildRibbonVertices(pts, seat === 0 ? 0.38 : 0.3));
    trail.outerGeo.attributes.position.needsUpdate = true;

    trail.coreGeo.attributes.position.array.set(buildRibbonVertices(pts, seat === 0 ? 0.14 : 0.11));
    trail.coreGeo.attributes.position.needsUpdate = true;

    const head = pts[0];
    trail.tipOrb.position.set(head.x, head.y, head.z);
    trail.tipOrb.rotation.y = progress * 18;
    const alpha = Math.sin(Math.min(1, progress) * Math.PI);
    trail.outerMat.opacity = alpha * 0.82;
    trail.coreMat.opacity = alpha * 0.94;
    trail.tipMat.opacity = alpha;
  }

  hideUnusedTrails(activeSeats) {
    for (let i = 0; i < this.trails.length; i++) {
      if (!activeSeats.has(i)) {
        this.trails[i].outerMesh.visible = false;
        this.trails[i].coreMesh.visible = false;
        this.trails[i].tipOrb.visible = false;
      }
    }
  }

  update(time, game, leaderPos = null) {
    if (this.firedShots.size > 40) this.firedShots.clear();

    // 侦测自动拾取掉落事件
    if (game.lastLootAt && game.lastLootAt > this.lastLootAt) {
      this.lastLootAt = game.lastLootAt;
      this.triggerLootPickup(time, leaderPos);
    }

    // 侦测破招与护法触发，生成 3D 浮空战字
    if (game.enemyImpact && game.enemyImpact.at > this.lastImpactAt) {
      this.lastImpactAt = game.enemyImpact.at;
      if (game.enemyImpact.kind === "counter") {
        this.spawnCallout("counter", game.enemyImpact.x ?? 0, 3.6, game.enemyImpact.z ?? -3, time);
        this.triggerBurst(game.enemyImpact.x ?? 0, 1.8, game.enemyImpact.z ?? -3, time, 0xffd578);
      }
    }
    if (game.shield > this.lastShield && game.phase === "fight") {
      this.spawnCallout("guard", leaderPos?.x ?? 0, 4.2, leaderPos?.z ?? 5, time);
    }
    this.lastShield = game.shield || 0;

    // 施法特效（集火 / 功法 / 禁法施展）
    const castActive = game.phase === "fight" && (game.focusUntil > time || game.time < game.castUntil);
    const spellColor = spellTintFor(game.castNotice || "");
    if (game.focusUntil > time && game.focusUntil > this.lastFocusUntil) {
      this.lastFocusUntil = game.focusUntil;
      const target = game.foes[0];
      this.spawnCallout("focus", target?.x ?? 0, 4.3, target?.z ?? -3, time);
      this.triggerBurst(target?.x ?? 0, 1.6, target?.z ?? -3, time, spellColor);
    }

    this.spellCircle.visible = castActive || game.phase === "trial";
    if (this.spellCircle.visible) {
      this.spellCircle.position.set(leaderPos?.x ?? 0, 0.08, leaderPos?.z ?? 5);
      this.spellCircle.rotation.y = time * 1.9;
      this.spellMat.color.setHex(game.phase === "trial" ? 0xffe48c : spellColor);
      this.spellMat.opacity = 0.45 + 0.25 * Math.sin(time * 6);
    }

    this.focusBeam.visible = castActive && game.foes.length > 0;
    if (this.focusBeam.visible) {
      const target = game.foes[0];
      this.focusBeam.position.set(target?.x ?? 0, 0.06, target?.z ?? -3);
      this.focusBeam.rotation.y = time * 2.5;
      this.focusBeamMat.color.setHex(spellColor);
      this.focusBeamMat.opacity = 0.2 + 0.14 * Math.sin(time * 9);
    }

    // 敌方 3D 妖气攻击轨迹
    const caster = game.liveCast?.source || game.attackCaster || game.foes[0];
    const enemyAttacking = game.phase === "fight" && caster && game.warning > 0;
    this.enemyTrail.visible = Boolean(enemyAttacking);
    this.enemyOrb.visible = Boolean(enemyAttacking);
    if (enemyAttacking) {
      const prog = Math.max(0.05, Math.min(1, 1 - game.warning / 1.6));
      const eStart = { x: caster.x ?? 0, y: 2.0, z: caster.z ?? -3 };
      const eEnd = { x: game.index === 1 ? game.escortX : 0, y: 1.5, z: game.index === 1 ? 2 : 5 };
      const pts = [];
      for (let i = 0; i < this.trailSamples; i++) {
        const u = Math.max(0, prog - (i / (this.trailSamples - 1)) * 0.35);
        const inv = 1 - u;
        pts.push({
          x: eStart.x * inv + eEnd.x * u,
          y: eStart.y * inv + eEnd.y * u + Math.sin(u * Math.PI) * 2.2,
          z: eStart.z * inv + eEnd.z * u
        });
      }
      this.enemyTrail.geometry.attributes.position.array.set(buildRibbonVertices(pts, 0.28));
      this.enemyTrail.geometry.attributes.position.needsUpdate = true;
      this.enemyOrb.position.set(pts[0].x, pts[0].y, pts[0].z);
      this.enemyOrb.rotation.y = time * 8;
      this.enemyOrb.scale.setScalar(0.75 + prog * 0.55);
    }

    // 更新命中爆发动画（冲击波 + 十字剑痕 + 剑花）
    for (const b of this.bursts) {
      if (!b.active) continue;
      const age = time - b.born;
      if (age < 0 || age > 0.38) {
        b.active = false;
        b.group.visible = false;
        continue;
      }
      const k = age / 0.38;
      const easeOut = 1 - Math.pow(1 - k, 2);
      b.ring.scale.setScalar(0.8 + easeOut * 3.0);
      b.ringMat.opacity = (1 - k) * 0.85;
      b.slashA.scale.set(0.6 + easeOut * 1.4, 1 - k * 0.6, 1);
      b.slashB.scale.set(0.6 + easeOut * 1.4, 1 - k * 0.6, 1);
      b.slashMat.opacity = (1 - k) * 0.92;
      for (const s of b.sparks) {
        s.mesh.position.set(s.vx * easeOut, s.vy * easeOut - k * k * 1.4, s.vz * easeOut);
        s.mesh.scale.setScalar(Math.max(0.01, 1 - k));
        s.mesh.rotation.y = age * 12;
        s.mesh.material.opacity = (1 - k) * 0.9;
      }
    }

    // 更新 3D 浮空战字动画
    for (const c of this.callouts) {
      if (!c.active) continue;
      const age = time - c.born;
      if (age < 0 || age > 0.9) {
        c.active = false;
        c.sprite.visible = false;
        continue;
      }
      const k = age / 0.9;
      c.sprite.position.y = c.baseY + Math.sin(Math.min(1, k * 1.4) * Math.PI * 0.5) * 1.65;
      c.mat.opacity = k < 0.2 ? k / 0.2 : Math.max(0, 1 - (k - 0.2) / 0.8);
    }

    // 更新自动拾取灵宝飞光动画
    const lx = leaderPos?.x ?? -6.2, ly = (leaderPos?.y ?? 0.7) + 1.4, lz = leaderPos?.z ?? 5;
    for (const orb of this.lootOrbs) {
      if (!orb.active) continue;
      const age = time - orb.born;
      if (age < 0) continue;
      if (age > 0.75) {
        orb.active = false;
        orb.mesh.visible = false;
        continue;
      }
      orb.mesh.visible = true;
      const u = age / 0.75;
      const inv = 1 - u;
      orb.mesh.position.set(
        orb.sx * inv + lx * u,
        orb.sy * inv + ly * u + Math.sin(u * Math.PI) * 2.8,
        orb.sz * inv + lz * u
      );
      orb.mesh.rotation.y = age * 10;
      orb.mesh.scale.setScalar(1 - u * 0.55);
    }

    // 立体护法穹顶罩 + 角色周身金光护体
    const showDome = (game.shield > 0 || game.guarded) && (game.phase === "fight" || game.phase === "trial");
    this.domeGroup.visible = showDome;
    this.goldenBody.visible = showDome;
    if (showDome) {
      const x = game.index === 1 ? game.escortX : 0;
      const z = game.index === 1 ? 2 : 5;
      this.domeGroup.position.set(x, 0.08, z);
      this.domeWire.rotation.y = time * 0.55;
      const pulse = 0.5 + 0.5 * Math.sin(time * 4.5);
      this.domeMat.opacity = 0.1 + pulse * 0.07;
      this.domeWireMat.opacity = 0.4 + pulse * 0.22;

      this.goldenBody.position.set(leaderPos?.x ?? x, (leaderPos?.y ?? 0.4) - 0.2, leaderPos?.z ?? z);
      this.goldRing1.rotation.z = time * 2.1;
      this.goldRing2.rotation.z = -time * 1.7;
      this.goldAuraMat.opacity = 0.18 + pulse * 0.14;
    }

    // 立体预警光柱
    const showWarn = !game.coldDrake && game.warning > 0 && game.phase === "fight";
    this.warnPillar.visible = showWarn;
    if (showWarn) {
      const x = game.index === 1 ? game.escortX : 0;
      const z = game.index === 1 ? 2 : 5;
      this.warnPillar.position.set(x, 0.06, z);
      const urgency = 1 - Math.min(1, game.warning / 1.6);
      const s = 0.78 + urgency * 0.32;
      this.warnPillar.scale.set(s, 0.8 + urgency * 0.35, s);
      this.warnPillar.rotation.y = -time * 1.4;
      this.warnMat.opacity = 0.1 + urgency * 0.18;
    }
  }
}
