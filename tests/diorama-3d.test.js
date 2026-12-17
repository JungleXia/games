import test from "node:test";
import assert from "node:assert/strict";

import { createCameraState, stepCameraRig } from "../js/world/CameraRig.js";
import { computeSwordArc, buildRibbonVertices, spellTintFor } from "../js/world/SwordVfx.js";
import { REALM_PALETTES } from "../js/world/DioramaStage.js";

test("仿3D运镜随预警推进、受击震屏并平滑衰减，且尊重减弱动画偏好", () => {
  const state = createCameraState();
  const calm = stepCameraRig(state, { aspect: 390 / 844, time: 0.5, phase: "fight", warning: 0 });
  const warn = stepCameraRig(state, { aspect: 390 / 844, time: 1.5, phase: "fight", warning: 0.2, focusX: 2.5 });
  assert.ok(warn.z < calm.z, "敌招预警时镜头应向前微推");
  assert.ok(warn.y < calm.y, "敌招预警时镜头应略压低仰角");

  stepCameraRig(state, {
    aspect: 390 / 844,
    time: 1.6,
    phase: "fight",
    enemyImpact: { at: 1.58, kind: "hit" }
  });
  const peakShake = state.shake;
  assert.ok(peakShake > 0.7, "受击时应触发震屏");

  for (let i = 1; i <= 12; i++) {
    stepCameraRig(state, { aspect: 390 / 844, time: 1.6 + i * 0.05, phase: "fight" });
  }
  assert.ok(state.shake < peakShake * 0.25, "震屏应在短时间内平滑衰减");

  const calmState = createCameraState();
  stepCameraRig(calmState, {
    aspect: 390 / 844,
    time: 0.2,
    phase: "fight",
    enemyImpact: { at: 0.18, kind: "hit" },
    reducedMotion: true
  });
  assert.ok(calmState.shake <= 0.25, "减弱动画模式下震屏幅度应收敛");
});

test("3D御剑轨迹按席位展开立体弧线，抵达目标触发命中时刻并归鞘", () => {
  const start = { x: 0, y: 1.5, z: 5 };
  const target = { x: 0, y: 1.6, z: -4 };

  const midSeat0 = computeSwordArc(start, target, 0, 0.275);
  const midSeat1 = computeSwordArc(start, target, 1, 0.275);
  assert.ok(midSeat0.x > 0 && midSeat1.x < 0, "相邻席位飞剑应左右错开形成立体剑阵弧线");
  assert.ok(midSeat0.y > start.y + 1.0, "飞剑中段应有明显的3D高度抬升");

  const hit = computeSwordArc(start, target, 0, 0.54);
  assert.equal(hit.impactMoment, true, "飞剑抵达目标瞬间应标记命中爆发时刻");
  assert.ok(Math.abs(hit.z - target.z) < 0.8, "命中点应贴近目标坐标");

  const end = computeSwordArc(start, target, 0, 1);
  assert.ok(Math.hypot(end.x - start.x, end.y - start.y, end.z - start.z) < 0.01, "飞剑回旋结束应回到剑修身侧");
});

test("八大地域仿3D氛围配色完整且可安全索引", () => {
  assert.equal(REALM_PALETTES.length, 8);
  for (const palette of REALM_PALETTES) {
    assert.ok(palette.name && typeof palette.fog === "number" && typeof palette.rune === "number");
  }
});

test("3D剑光丝带顶点由剑尖向剑尾平滑收窄且无NaN", () => {
  const pts = [
    { x: 0, y: 2, z: 0 },
    { x: 0.4, y: 2.2, z: -2 },
    { x: 0.6, y: 2.0, z: -4 },
    { x: 0.2, y: 1.7, z: -6 }
  ];
  const verts = buildRibbonVertices(pts, 0.3);
  assert.equal(verts.length, pts.length * 6);
  for (const v of verts) assert.ok(Number.isFinite(v), "丝带顶点不应包含 NaN");

  const headWidth = Math.hypot(verts[0] - verts[3], verts[2] - verts[5]);
  const tailBase = (pts.length - 1) * 6;
  const tailWidth = Math.hypot(verts[tailBase] - verts[tailBase + 3], verts[tailBase + 2] - verts[tailBase + 5]);
  assert.ok(headWidth > 0.5, "剑尖处丝带应具可见宽度");
  assert.ok(tailWidth < 0.01, "剑尾处丝带应收窄归零");
});

test("五行施法特效按招式文本返回对应属性色调", () => {
  assert.equal(spellTintFor("施展雷法"), 0xc79bff);
  assert.equal(spellTintFor("施展地阴火术"), 0xff8a54);
  assert.equal(spellTintFor("寒潮席卷"), 0x7ceeff);
  assert.equal(spellTintFor("佛光宝幢"), 0xffe28a);
  assert.equal(spellTintFor("御剑合璧"), 0xffdf85);
});
