import * as THREE from 'three';

export interface StudioLightRig {
  studioEnv: THREE.Texture;
  midnightEnv: THREE.Texture;
  hemi: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimLight: THREE.DirectionalLight;
  frontFill: THREE.DirectionalLight;
  overheadBar: THREE.RectAreaLight | null;
  setMode: (scene: THREE.Scene, isMidnight: boolean) => void;
}

function buildEnvTexture(
  renderer: THREE.WebGLRenderer,
  isMidnight: boolean
): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(isMidnight ? '#090a0e' : '#c8c0bf');

  const lowerFloor = new THREE.Mesh(
    new THREE.CircleGeometry(30, 48),
    new THREE.MeshBasicMaterial({
      color: isMidnight ? '#050608' : '#3b3636',
      side: THREE.DoubleSide,
    })
  );
  lowerFloor.rotation.x = -Math.PI / 2;
  lowerFloor.position.y = -1.6;
  envScene.add(lowerFloor);

  const wallGeo = new THREE.CylinderGeometry(24, 24, 14, 48, 1, true);
  const wallMat = new THREE.MeshBasicMaterial({
    color: isMidnight ? '#0c0d12' : '#d4cccb',
    side: THREE.BackSide,
  });
  const wall = new THREE.Mesh(wallGeo, wallMat);
  wall.position.y = 4.5;
  envScene.add(wall);

  const addSoftbox = (
    w: number,
    h: number,
    pos: [number, number, number],
    lookAt: [number, number, number],
    color: string,
    intensity: number
  ) => {
    const col = new THREE.Color(color).multiplyScalar(intensity);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide })
    );
    mesh.position.set(...pos);
    mesh.lookAt(...lookAt);
    envScene.add(mesh);
  };

  if (isMidnight) {
    // High-contrast dark-garage overhead light strips & warm/cool edge banks
    addSoftbox(1.1, 16.0, [0, 8.6, 0], [0, 0, 0], '#ffffff', 3.4);
    addSoftbox(0.8, 14.0, [4.6, 6.2, 0], [0, 0.5, 0], '#ffefe5', 2.4);
    addSoftbox(0.8, 14.0, [-4.6, 6.2, 0], [0, 0.5, 0], '#dbeafe', 2.4);
    addSoftbox(6.5, 0.9, [0, 3.4, 10.5], [0, 0.5, 0], '#ffffff', 1.9);
    addSoftbox(6.5, 0.9, [0, 3.8, -10.5], [0, 0.6, 0], '#ffccd5', 1.8);
  } else {
    // Warm editorial studio softboxes
    addSoftbox(2.8, 16.0, [0, 9.5, 0], [0, 0, 0], '#ffffff', 5.2);
    addSoftbox(1.5, 14.0, [4.8, 7.2, 0], [0, 0.5, 0], '#fff8f2', 3.6);
    addSoftbox(1.5, 14.0, [-4.8, 7.2, 0], [0, 0.5, 0], '#f2f6ff', 3.4);
    addSoftbox(8.0, 2.2, [0, 4.2, 10.5], [0, 0.6, 0], '#ffffff', 3.2);
    addSoftbox(8.0, 2.2, [0, 4.8, -10.5], [0, 0.7, 0], '#fff2eb', 2.8);
    addSoftbox(14.0, 1.4, [11.5, 2.4, 0], [0, 0.5, 0], '#ffffff', 2.6);
    addSoftbox(14.0, 1.4, [-11.5, 2.4, 0], [0, 0.5, 0], '#eef3ff', 2.4);
    addSoftbox(12.0, 1.8, [7.5, 1.1, 0], [0, 0.5, 0], '#1d1a1a', 1.0);
    addSoftbox(12.0, 1.8, [-7.5, 1.1, 0], [0, 0.5, 0], '#1d1a1a', 1.0);
  }

  const renderTarget = pmrem.fromScene(envScene, 0.025);
  pmrem.dispose();
  return renderTarget.texture;
}

export function createStudioEnvironmentRig(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene
): StudioLightRig {
  const studioEnv = buildEnvTexture(renderer, false);
  const midnightEnv = buildEnvTexture(renderer, true);

  const hemi = new THREE.HemisphereLight('#fffdfb', '#5d5554', 0.95);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight('#fffbf6', 2.1);
  keyLight.position.set(5.5, 8.5, 6.2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(2048, 2048);
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 25;
  keyLight.shadow.camera.left = -4;
  keyLight.shadow.camera.right = 4;
  keyLight.shadow.camera.top = 4;
  keyLight.shadow.camera.bottom = -4;
  keyLight.shadow.bias = -0.0004;
  keyLight.shadow.radius = 4;
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#eef4ff', 1.25);
  rimLight.position.set(-6.0, 4.5, -5.5);
  scene.add(rimLight);

  const frontFill = new THREE.DirectionalLight('#ffffff', 0.65);
  frontFill.position.set(2.0, 1.8, 7.0);
  scene.add(frontFill);

  const rig: StudioLightRig = {
    studioEnv,
    midnightEnv,
    hemi,
    keyLight,
    rimLight,
    frontFill,
    overheadBar: null,
    setMode(targetScene: THREE.Scene, isMidnight: boolean) {
      if (isMidnight) {
        targetScene.background = new THREE.Color('#090a0e');
        targetScene.fog = new THREE.Fog('#090a0e', 11, 28);
        targetScene.environment = midnightEnv;
        hemi.color.set('#b8c7e0');
        hemi.groundColor.set('#09090d');
        hemi.intensity = 0.45;
        keyLight.intensity = 1.65;
        rimLight.color.set('#dce8ff');
        rimLight.intensity = 2.0;
        frontFill.intensity = 0.35;
      } else {
        targetScene.background = new THREE.Color('#cdc5c4');
        targetScene.fog = new THREE.Fog('#cdc5c4', 12, 32);
        targetScene.environment = studioEnv;
        hemi.color.set('#fffdfb');
        hemi.groundColor.set('#5d5554');
        hemi.intensity = 0.95;
        keyLight.intensity = 2.1;
        rimLight.color.set('#eef4ff');
        rimLight.intensity = 1.25;
        frontFill.intensity = 0.65;
      }
    },
  };

  rig.setMode(scene, false);
  return rig;
}
