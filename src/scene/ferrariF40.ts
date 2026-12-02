import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { createStudioShadowTexture } from './textures';

export interface FerrariF40Rig {
  root: THREE.Group;
  modelGroup: THREE.Group;
  paintMaterials: THREE.MeshPhysicalMaterial[];
  tricoloreGroup: THREE.Group;
  setSteerAngle: (rad: number) => void;
  setPaintColor: (hex: string, roughness?: number, metalness?: number) => void;
  setPopupLights: (openAmount: number) => void;
  setEngineCoverOpen: (openAmount: number) => void;
  setTricoloreProgress: (spread: number, opacity: number) => void;
  setGarageMode: (isMidnight: boolean) => void;
  setExhaustGlow: (intensity: number) => void;
}

function createTricoloreFloorRibbons(): THREE.Group {
  const grp = new THREE.Group();
  const colors = ['#009246', '#f4f5f0', '#ce2b37'];
  const ribbonLength = 15.5;
  const ribbonWidth = 0.56;

  colors.forEach((hex, idx) => {
    const geo = new THREE.PlaneGeometry(ribbonWidth, ribbonLength);
    geo.rotateX(-Math.PI / 2);

    const mat = new THREE.MeshBasicMaterial({
      color: hex,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
    });

    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((idx - 1) * ribbonWidth, 0.004 + idx * 0.0004, -3.2);
    mesh.rotation.y = -0.38;
    grp.add(mesh);
  });

  return grp;
}

export async function loadFerrariF40Rig(
  scene: THREE.Scene,
  onProgress?: (pct: number) => void
): Promise<FerrariF40Rig> {
  const root = new THREE.Group();
  scene.add(root);

  const modelGroup = new THREE.Group();
  root.add(modelGroup);

  // Studio shadow-catching floor + subtle dark garage ground reflection ring + baked contact shadow
  const floorMat = new THREE.ShadowMaterial({ opacity: 0.18 });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const garagePadMat = new THREE.MeshStandardMaterial({
    color: '#0e1015',
    roughness: 0.24,
    metalness: 0.55,
    transparent: true,
    opacity: 0.0,
  });
  const garagePad = new THREE.Mesh(new THREE.CircleGeometry(14, 64), garagePadMat);
  garagePad.rotation.x = -Math.PI / 2;
  garagePad.position.y = 0.001;
  garagePad.receiveShadow = true;
  scene.add(garagePad);

  const bakedShadowMat = new THREE.MeshBasicMaterial({
    map: createStudioShadowTexture(),
    transparent: true,
    opacity: 0.88,
    depthWrite: false,
  });
  const bakedShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 5.15), bakedShadowMat);
  bakedShadow.rotation.x = -Math.PI / 2;
  bakedShadow.position.set(0, 0.002, 0.0);
  root.add(bakedShadow);

  const tricoloreGroup = createTricoloreFloorRibbons();
  scene.add(tricoloreGroup);

  // Load user-provided Ferrari F40 GLTF
  const loader = new GLTFLoader();
  const gltf = await new Promise<import('three/examples/jsm/loaders/GLTFLoader.js').GLTF>(
    (resolve, reject) => {
      loader.load(
        '/models/ferrari_f40/scene.gltf',
        (res) => resolve(res),
        (xhr) => {
          if (onProgress && xhr.total > 0) {
            onProgress(Math.min(98, Math.round((xhr.loaded / xhr.total) * 100)));
          }
        },
        (err) => reject(err)
      );
    }
  );

  const model = gltf.scene;

  // Normalize scale to exact 4.36m F40 length, center on XZ, rest tires flush on y=0
  model.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(model);
  const rawSize = new THREE.Vector3();
  rawBox.getSize(rawSize);
  const targetLength = 4.36;
  const scaleFactor = rawSize.z > 0.1 ? targetLength / rawSize.z : 1;
  model.scale.multiplyScalar(scaleFactor);

  model.updateMatrixWorld(true);
  const scaledBox = new THREE.Box3().setFromObject(model);
  const center = new THREE.Vector3();
  scaledBox.getCenter(center);

  model.position.x -= center.x;
  model.position.z -= center.z;
  model.position.y -= scaledBox.min.y;

  modelGroup.add(model);

  const paintMaterials: THREE.MeshPhysicalMaterial[] = [];
  const headlightMaterials: THREE.MeshStandardMaterial[] = [];
  let brakeLightMat: THREE.MeshPhysicalMaterial | null = null;
  let signalLightMat: THREE.MeshPhysicalMaterial | null = null;

  const carPaintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color('#b80c14'),
    metalness: 0.06,
    roughness: 0.13,
    clearcoat: 1.0,
    clearcoatRoughness: 0.032,
    reflectivity: 0.95,
    envMapIntensity: 1.28,
    side: THREE.DoubleSide,
  });
  paintMaterials.push(carPaintMat);

  const clearGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#191d22',
    metalness: 0.05,
    roughness: 0.04,
    transparent: true,
    opacity: 0.56,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.5,
    side: THREE.DoubleSide,
  });

  const lexanHeadlightCoverMat = new THREE.MeshPhysicalMaterial({
    color: '#181c22',
    metalness: 0.04,
    roughness: 0.03,
    transparent: true,
    opacity: 0.34,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.55,
    side: THREE.DoubleSide,
  });

  const darkGlassMat = new THREE.MeshPhysicalMaterial({
    color: '#0f1216',
    metalness: 0.08,
    roughness: 0.04,
    transparent: true,
    opacity: 0.72,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.5,
    side: THREE.DoubleSide,
  });

  const engineBayLexanMat = new THREE.MeshPhysicalMaterial({
    color: '#1d2127',
    metalness: 0.04,
    roughness: 0.05,
    transparent: true,
    opacity: 0.36,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.4,
    side: THREE.DoubleSide,
  });

  let engineCoverNode: THREE.Object3D | null = null;

  model.traverse((obj) => {
    if (!(obj as THREE.Mesh).isMesh) return;
    const mesh = obj as THREE.Mesh;
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    if (mesh.geometry && !mesh.geometry.attributes.normal) {
      mesh.geometry.computeVertexNormals();
    }

    const oldMat = mesh.material as THREE.MeshStandardMaterial;
    const matName = oldMat?.name || '';

    if (matName === 'F40_Glass.001') {
      engineCoverNode = mesh;
      mesh.material = engineBayLexanMat;
      return;
    }

    if (matName === 'material') {
      mesh.material = carPaintMat;
      return;
    }

    if (matName === 'F40_Glass' || matName === 'F40_Window' || matName === 'F40_Window.001') {
      mesh.material = matName === 'F40_Window' ? darkGlassMat : clearGlassMat;
      return;
    }

    if (matName === 'Scene_-_Root.002') {
      mesh.material = new THREE.MeshStandardMaterial({
        color: '#16171a',
        roughness: 0.84,
        metalness: 0.04,
      });
      return;
    }

    if (matName === 'F40_Rrims') {
      mesh.material = new THREE.MeshStandardMaterial({
        color: '#d6d8dc',
        metalness: 0.84,
        roughness: 0.2,
        envMapIntensity: 1.35,
      });
      return;
    }

    if (matName === 'F40_Headlights') {
      mesh.material = lexanHeadlightCoverMat;
      return;
    }

    if (matName === 'F40_Chrome' || matName === 'F40_Chrome.001') {
      mesh.material = new THREE.MeshStandardMaterial({
        color: '#202227',
        metalness: 0.38,
        roughness: 0.34,
        envMapIntensity: 1.25,
      });
      return;
    }

    if (matName === 'F40_Logos') {
      mesh.material = new THREE.MeshStandardMaterial({
        color: '#c4c8cf',
        metalness: 0.86,
        roughness: 0.24,
        envMapIntensity: 1.35,
      });
      return;
    }

    if (matName === 'F40_Brake') {
      mesh.material = new THREE.MeshStandardMaterial({
        color: '#a3a7ad',
        metalness: 0.85,
        roughness: 0.3,
      });
      return;
    }

    if (matName === 'F40_Carbon') {
      mesh.material = new THREE.MeshStandardMaterial({
        color: '#20211c',
        roughness: 0.45,
        metalness: 0.2,
      });
      return;
    }

    if (matName === 'F40_Mechanics.001') {
      mesh.material = new THREE.MeshStandardMaterial({
        color: '#bf171d',
        roughness: 0.42,
        metalness: 0.22,
      });
      return;
    }

    if (matName === 'super_brakelight') {
      brakeLightMat = new THREE.MeshPhysicalMaterial({
        color: '#b80c14',
        emissive: '#ff1a24',
        emissiveIntensity: 0.22,
        roughness: 0.12,
        clearcoat: 1.0,
      });
      mesh.material = brakeLightMat;
      return;
    }

    if (matName === 'super_signal_L') {
      signalLightMat = new THREE.MeshPhysicalMaterial({
        color: '#cf6804',
        emissive: '#ff7700',
        emissiveIntensity: 0.18,
        roughness: 0.14,
        clearcoat: 1.0,
      });
      mesh.material = signalLightMat;
      return;
    }

    if (matName === 'super_headlight' || matName === 'F40_Vehiclelight') {
      const hMat = new THREE.MeshStandardMaterial({
        color: '#d8dadf',
        emissive: '#fff4d4',
        emissiveIntensity: 0.08,
        roughness: 0.08,
        metalness: 0.45,
      });
      headlightMaterials.push(hMat);
      mesh.material = hMat;
      return;
    }

    if (oldMat && oldMat.isMeshStandardMaterial) {
      oldMat.envMapIntensity = 1.1;
      oldMat.needsUpdate = true;
    }
  });

  // Hinge pivot for rear Lexan engine bay cover (`Object_21`)
  let enginePivot: THREE.Group | null = null;
  if (engineCoverNode) {
    const cover = engineCoverNode as THREE.Mesh;
    cover.updateMatrixWorld(true);
    const cBox = new THREE.Box3().setFromObject(cover);
    const hingePos = new THREE.Vector3(0, cBox.max.y, cBox.max.z);
    enginePivot = new THREE.Group();
    enginePivot.position.copy(hingePos);
    modelGroup.add(enginePivot);
    enginePivot.attach(cover);
  }

  // Dedicated engine bay warm showcase light (active when rear louver opens)
  const engineBayLight = new THREE.PointLight('#ffecd4', 0, 2.2, 2);
  engineBayLight.position.set(0, 0.92, -1.15);
  modelGroup.add(engineBayLight);

  // Front headlamp spotlights
  const headlightSpots: THREE.SpotLight[] = [];
  for (const side of [-1, 1]) {
    const spot = new THREE.SpotLight('#fff5de', 0, 14, Math.PI / 5, 0.45, 1.4);
    spot.position.set(side * 0.65, 0.52, 2.02);
    spot.target.position.set(side * 0.65, 0.18, 6.2);
    modelGroup.add(spot);
    modelGroup.add(spot.target);
    headlightSpots.push(spot);
  }

  // Triple central exhaust flame/heat glow (driven by Rev 8,000 RPM)
  const exhaustGlowLight = new THREE.PointLight('#ff5a1f', 0, 2.5, 2);
  exhaustGlowLight.position.set(0, 0.25, -2.22);
  modelGroup.add(exhaustGlowLight);

  const exhaustEmberMat = new THREE.MeshBasicMaterial({
    color: '#ff6e24',
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const exhaustEmbers: THREE.Mesh[] = [];
  for (const x of [-0.075, 0, 0.075]) {
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.032, 12, 12), exhaustEmberMat);
    orb.position.set(x, 0.23, -2.14);
    modelGroup.add(orb);
    exhaustEmbers.push(orb);
  }

  let isMidnightGarage = false;

  return {
    root,
    modelGroup,
    paintMaterials,
    tricoloreGroup,
    setSteerAngle() {},
    setPaintColor(hex: string, roughness = 0.13, metalness = 0.06) {
      for (const m of paintMaterials) {
        m.color.set(hex);
        m.roughness = roughness;
        m.metalness = metalness;
      }
    },
    setPopupLights(openAmount: number) {
      const clamped = THREE.MathUtils.clamp(openAmount, 0, 1);
      const baseGlow = isMidnightGarage ? 0.85 : 0.08;
      for (const hm of headlightMaterials) {
        hm.emissiveIntensity = baseGlow + clamped * 4.8;
      }
      for (const sp of headlightSpots) {
        sp.intensity = (isMidnightGarage ? 4.0 : 0) + clamped * 16.0;
      }
    },
    setEngineCoverOpen(openAmount: number) {
      if (!enginePivot) return;
      const clamped = THREE.MathUtils.clamp(openAmount, 0, 1);
      enginePivot.rotation.x = clamped * 0.56;
      engineBayLight.intensity = clamped * 0.95;
    },
    setTricoloreProgress(spread: number, opacity: number) {
      tricoloreGroup.position.x = spread;
      tricoloreGroup.children.forEach((child) => {
        const mat = (child as THREE.Mesh).material as THREE.MeshBasicMaterial;
        mat.opacity = isMidnightGarage ? opacity * 0.72 : opacity;
      });
    },
    setGarageMode(isMidnight: boolean) {
      isMidnightGarage = isMidnight;
      garagePadMat.opacity = isMidnight ? 0.92 : 0.0;
      bakedShadowMat.opacity = isMidnight ? 0.96 : 0.88;
      floorMat.opacity = isMidnight ? 0.35 : 0.18;
      if (brakeLightMat) {
        brakeLightMat.emissiveIntensity = isMidnight ? 1.85 : 0.22;
      }
      if (signalLightMat) {
        signalLightMat.emissiveIntensity = isMidnight ? 0.75 : 0.18;
      }
    },
    setExhaustGlow(intensity: number) {
      const c = THREE.MathUtils.clamp(intensity, 0, 1);
      exhaustGlowLight.intensity = c * 5.2;
      exhaustEmberMat.opacity = c * 0.85;
      for (const orb of exhaustEmbers) {
        const flicker = 0.85 + Math.random() * 0.45;
        orb.scale.set(flicker, flicker, 1 + c * 1.4);
      }
    },
  };
}
