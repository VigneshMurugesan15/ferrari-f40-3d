import * as THREE from 'three';

export interface CameraKeyframe {
  t: number; // normalized scroll progress 0..1
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  steer: number;
  paintHex: string;
  paintMetal: number;
  paintRough: number;
  tricoloreX: number;
  tricoloreOpacity: number;
}

export const CAMERA_KEYFRAMES: CameraKeyframe[] = [
  // 0. Hero (F40 framed cleanly on right half, leaving left side open for headline)
  {
    t: 0.0,
    pos: new THREE.Vector3(-1.32, 0.76, 4.65),
    target: new THREE.Vector3(-0.82, 0.48, 0.42),
    fov: 35,
    steer: -0.34,
    paintHex: '#b80c14',
    paintMetal: 0.06,
    paintRough: 0.16,
    tricoloreX: -2.15,
    tricoloreOpacity: 0.96,
  },
  // 1. Hero sweep across wedge nose & Scuderia shield
  {
    t: 0.09,
    pos: new THREE.Vector3(2.05, 0.80, 3.35),
    target: new THREE.Vector3(0.08, 0.48, 0.75),
    fov: 34,
    steer: -0.18,
    paintHex: '#b80c14',
    paintMetal: 0.06,
    paintRough: 0.16,
    tricoloreX: -1.45,
    tricoloreOpacity: 0.92,
  },
  // 2. Behind white editorial sections (preparing full side profile)
  {
    t: 0.27,
    pos: new THREE.Vector3(5.85, 0.82, 0.04),
    target: new THREE.Vector3(0.0, 0.34, 0.02),
    fov: 33,
    steer: 0.0,
    paintHex: '#b80c14',
    paintMetal: 0.06,
    paintRough: 0.16,
    tricoloreX: -0.55,
    tricoloreOpacity: 0.86,
  },
  // 3. Showcase Phase A: Full crisp side profile from nose splitter to F40 wing + 3-col spec bar
  {
    t: 0.35,
    pos: new THREE.Vector3(5.85, 0.78, 0.02),
    target: new THREE.Vector3(0.0, 0.32, 0.02),
    fov: 33,
    steer: 0.0,
    paintHex: '#ebe9e2',
    paintMetal: 0.08,
    paintRough: 0.15,
    tricoloreX: -0.25,
    tricoloreOpacity: 0.88,
  },
  // 4. Showcase Phase B: Tight front three-quarter Speedline wheel + Tricolore strip
  {
    t: 0.44,
    pos: new THREE.Vector3(3.12, 0.64, 2.46),
    target: new THREE.Vector3(0.0, 0.46, 1.05),
    fov: 33,
    steer: 0.12,
    paintHex: '#ebe9e2',
    paintMetal: 0.08,
    paintRough: 0.15,
    tricoloreX: 0.0,
    tricoloreOpacity: 0.92,
  },
  // 5. Showcase Phase C: Grigio Titanio nose detail on right + Left 2.3 kg/hp callout
  {
    t: 0.54,
    pos: new THREE.Vector3(2.95, 0.66, 1.82),
    target: new THREE.Vector3(-0.56, 0.48, 1.15),
    fov: 31,
    steer: 0.06,
    paintHex: '#7d8289',
    paintMetal: 0.46,
    paintRough: 0.21,
    tricoloreX: 0.25,
    tricoloreOpacity: 0.9,
  },
  // 6. Showcase Phase D: Nero Daytona lateral sweep toward rear V8 louvers & F40 wing
  {
    t: 0.65,
    pos: new THREE.Vector3(2.85, 1.04, -2.85),
    target: new THREE.Vector3(0.0, 0.62, -0.65),
    fov: 34,
    steer: -0.1,
    paintHex: '#15171b',
    paintMetal: 0.38,
    paintRough: 0.13,
    tricoloreX: 0.65,
    tricoloreOpacity: 0.85,
  },
  // 7. Transition after Testimonials into Rosso Corsa Finale
  {
    t: 0.84,
    pos: new THREE.Vector3(-1.55, 0.84, 4.65),
    target: new THREE.Vector3(-0.58, 0.50, 0.42),
    fov: 35,
    steer: -0.3,
    paintHex: '#b80c14',
    paintMetal: 0.06,
    paintRough: 0.16,
    tricoloreX: -1.85,
    tricoloreOpacity: 0.96,
  },
  // 8. Finale: ETERNAL LEGEND
  {
    t: 1.0,
    pos: new THREE.Vector3(-1.32, 0.76, 4.65),
    target: new THREE.Vector3(-0.82, 0.48, 0.42),
    fov: 35,
    steer: -0.34,
    paintHex: '#b80c14',
    paintMetal: 0.06,
    paintRough: 0.16,
    tricoloreX: -2.15,
    tricoloreOpacity: 0.96,
  },
];

const _colorA = new THREE.Color();
const _colorB = new THREE.Color();
const _colorOut = new THREE.Color();

export interface SampledSceneState {
  pos: THREE.Vector3;
  target: THREE.Vector3;
  fov: number;
  steer: number;
  paintHex: string;
  paintMetal: number;
  paintRough: number;
  tricoloreX: number;
  tricoloreOpacity: number;
}

export function sampleChoreography(
  progress: number,
  aspect = 16 / 9
): SampledSceneState {
  const p = THREE.MathUtils.clamp(progress, 0, 1);

  let i = 0;
  while (i < CAMERA_KEYFRAMES.length - 2 && p > CAMERA_KEYFRAMES[i + 1].t) {
    i++;
  }

  const a = CAMERA_KEYFRAMES[i];
  const b = CAMERA_KEYFRAMES[i + 1];
  const span = Math.max(0.0001, b.t - a.t);
  const rawAlpha = THREE.MathUtils.clamp((p - a.t) / span, 0, 1);
  const alpha = rawAlpha * rawAlpha * (3 - 2 * rawAlpha);

  const pos = new THREE.Vector3().lerpVectors(a.pos, b.pos, alpha);
  const target = new THREE.Vector3().lerpVectors(a.target, b.target, alpha);
  let fov = THREE.MathUtils.lerp(a.fov, b.fov, alpha);

  // Dynamically adapt camera framing, distance, and FOV for tablets & portrait mobile screens
  if (aspect < 1.38) {
    const narrow = THREE.MathUtils.clamp((1.38 - aspect) / 0.92, 0, 1);
    const viewDir = new THREE.Vector3().subVectors(pos, target);

    // Center horizontally on narrow portrait screens so the car isn't pushed off the right edge
    target.x *= 1 - narrow * 0.96;
    if (Math.abs(viewDir.z) > Math.abs(viewDir.x)) {
      // Front/rear views (Hero, Finale): pull lateral camera offset toward center
      viewDir.x *= 1 - narrow * 0.75;
    }

    // True horizontal-frustum compensation (Three.js PerspectiveCamera fov is vertical)
    fov += narrow * 10.5;
    const fovScale =
      Math.tan(THREE.MathUtils.degToRad(33 * 0.5)) /
      Math.tan(THREE.MathUtils.degToRad(fov * 0.5));
    const horizComp = Math.max(1.0, (1.38 / Math.max(0.44, aspect)) * fovScale * 1.12);

    viewDir.multiplyScalar(horizComp);
    pos.copy(target).add(viewDir);

    // Raise target slightly on mobile so car sits comfortably above bottom spec bar & studio controls
    target.y -= narrow * 0.06;
  }

  _colorA.set(a.paintHex);
  _colorB.set(b.paintHex);
  _colorOut.lerpColors(_colorA, _colorB, alpha);

  return {
    pos,
    target,
    fov,
    steer: THREE.MathUtils.lerp(a.steer, b.steer, alpha),
    paintHex: '#' + _colorOut.getHexString(),
    paintMetal: THREE.MathUtils.lerp(a.paintMetal, b.paintMetal, alpha),
    paintRough: THREE.MathUtils.lerp(a.paintRough, b.paintRough, alpha),
    tricoloreX: THREE.MathUtils.lerp(a.tricoloreX, b.tricoloreX, alpha),
    tricoloreOpacity: THREE.MathUtils.lerp(a.tricoloreOpacity, b.tricoloreOpacity, alpha),
  };
}
