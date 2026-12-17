// 仿 3D 立体运镜与战斗震屏控制器（纯数学状态，可在 Node 测试中直接验证）

export function createCameraState() {
  return {
    x: 3.6,
    y: 15.8,
    z: 27,
    lookX: 0,
    lookY: 1.15,
    lookZ: -3.6,
    zoom: 1,
    shake: 0,
    shakePhase: 0,
    lastImpactAt: -Infinity,
    lastTrialAt: -Infinity,
    lastTime: 0,
    initialized: false
  };
}

export function stepCameraRig(state, input) {
  const {
    aspect = 0.5625,
    time = 0,
    phase = "fight",
    warning = 0,
    finisher = false,
    isShankui = false,
    coldDrake = false,
    guarded = false,
    enemyImpact = null,
    trialImpactAt = -Infinity,
    focusX = 0,
    focusZ = -3.8,
    tiltX = 0,
    tiltY = 0,
    reducedMotion = false
  } = input;

  const dt = Math.max(0.001, Math.min(0.1, time - state.lastTime || 0.016));
  state.lastTime = time;

  // 触发震屏：敌招命中/破招或天雷落点
  if (enemyImpact && enemyImpact.at > state.lastImpactAt) {
    state.lastImpactAt = enemyImpact.at;
    const impulse = enemyImpact.kind === "hit" ? 1.0 : enemyImpact.kind === "counter" ? 0.65 : 0.4;
    state.shake = Math.max(state.shake, reducedMotion ? impulse * 0.2 : impulse);
  }
  if (Number.isFinite(trialImpactAt) && trialImpactAt > state.lastTrialAt) {
    state.lastTrialAt = trialImpactAt;
    state.shake = Math.max(state.shake, reducedMotion ? 0.2 : 0.95);
  }

  // 阻尼衰减震屏
  state.shake = Math.max(0, state.shake - dt * 2.8);
  state.shakePhase += dt * 44;

  // 基础 9:16 竖屏仿 3D 低仰角俯视机位（兼顾纵深透视与左右角色完整入画）
  const baseZ = Math.max(26.5, 24.8 / Math.max(0.42, aspect));
  const swayAmp = reducedMotion ? 0 : 1.0;
  const swayX = Math.sin(time * 0.42) * 1.25 * swayAmp;
  const swayY = Math.cos(time * 0.31) * 0.38 * swayAmp;

  const warnPull = warning > 0 && phase === "fight" ? Math.min(1, 1 - warning / 1.6) : 0;
  const finishPull = finisher ? 1 : 0;
  const guardPull = guarded ? 1 : 0;

  const clampedTiltX = Math.max(-1, Math.min(1, tiltX || 0)) * (reducedMotion ? 0.25 : 1);
  const clampedTiltY = Math.max(-1, Math.min(1, tiltY || 0)) * (reducedMotion ? 0.25 : 1);

  let targetX = 3.2 + swayX + clampedTiltX * 2.4 + focusX * (0.14 + 0.16 * finishPull);
  let targetY = 14.6 + swayY - clampedTiltY * 1.15 - warnPull * 1.15 - finishPull * 1.8 + guardPull * 0.5;
  let targetZ = baseZ - warnPull * 2.1 - finishPull * 3.2 + guardPull * 0.8;

  let targetLookX = focusX * (0.22 + 0.35 * finishPull);
  let targetLookY = 1.25 + finishPull * 0.45;
  let targetLookZ = -3.4 + (focusZ + 3.4) * (0.25 + 0.35 * finishPull);

  const targetZoom = isShankui ? 1.2 : coldDrake ? 1.12 : 1 + warnPull * 0.045 + finishPull * 0.1;

  // 首帧直接落位，避免开场镜头从默认原点剧烈拉远；后续平滑阻尼跟随
  const lerp = state.initialized ? 1 - Math.exp(-dt * 5.2) : 1;
  state.initialized = true;
  state.x += (targetX - state.x) * lerp;
  state.y += (targetY - state.y) * lerp;
  state.z += (targetZ - state.z) * lerp;
  state.lookX += (targetLookX - state.lookX) * lerp;
  state.lookY += (targetLookY - state.lookY) * lerp;
  state.lookZ += (targetLookZ - state.lookZ) * lerp;
  state.zoom += (targetZoom - state.zoom) * lerp;

  const shakePower = state.shake * state.shake;
  const shakeX = Math.sin(state.shakePhase) * 0.55 * shakePower;
  const shakeY = Math.cos(state.shakePhase * 1.37) * 0.42 * shakePower;

  return {
    x: state.x + shakeX,
    y: state.y + shakeY,
    z: state.z,
    lookX: state.lookX + shakeX * 0.4,
    lookY: state.lookY + shakeY * 0.4,
    lookZ: state.lookZ,
    zoom: state.zoom
  };
}
