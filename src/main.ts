import './styles.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import Lenis from 'lenis';
import { createStudioEnvironmentRig } from './scene/studioEnv';
import { loadFerrariF40Rig } from './scene/ferrariF40';
import { sampleChoreography } from './scene/scrollChoreography';
import { EngineSoundscape } from './audio/engineAudio';

interface HotspotDef {
  id: string;
  tag: string;
  title: string;
  metric: string;
  desc: string;
  worldPos: THREE.Vector3;
  camPos: THREE.Vector3;
  target: THREE.Vector3;
  openLouver?: boolean;
}

const HOTSPOTS: HotspotDef[] = [
  {
    id: '01',
    tag: '01 · POWERTRAIN',
    title: '2.9L Twin-Turbo V8',
    metric: '478 hp @ 7,000 rpm · 577 Nm · Twin IHI',
    desc: 'Tipo F120A 90° V8 fed by twin water-cooled IHI turbochargers running 1.1 bar boost beneath a louvered Lexan rear canopy.',
    worldPos: new THREE.Vector3(0, 0.88, -1.16),
    camPos: new THREE.Vector3(1.75, 1.48, -2.25),
    target: new THREE.Vector3(0, 0.68, -1.12),
    openLouver: true,
  },
  {
    id: '02',
    tag: '02 · AERODYNAMICS',
    title: 'Pininfarina NACA Ducts',
    metric: 'Cd 0.34 · Integrated Full-Width Wing',
    desc: 'Wind-tunnel sculpted NACA side and shoulder channels feed twin intercoolers and rear brakes without disrupting airflow.',
    worldPos: new THREE.Vector3(0.92, 0.56, -0.58),
    camPos: new THREE.Vector3(2.75, 0.88, -0.15),
    target: new THREE.Vector3(0.45, 0.52, -0.62),
  },
  {
    id: '03',
    tag: '03 · CHASSIS & WHEELS',
    title: 'Speedline Center-Lock',
    metric: '17-inch Forged Magnesium · 335/35 ZR17',
    desc: '5-spoke split-rim magnesium wheels secured by single anodized center-lock nuts over cross-drilled 330 mm Brembo rotors.',
    worldPos: new THREE.Vector3(0.95, 0.34, 1.24),
    camPos: new THREE.Vector3(2.42, 0.56, 2.02),
    target: new THREE.Vector3(0.68, 0.34, 1.24),
  },
  {
    id: '04',
    tag: '04 · STRUCTURE',
    title: 'Carbon-Kevlar Composite',
    metric: '1,100 kg Dry Weight · 2.3 kg/hp',
    desc: 'Tubular steel spaceframe bonded to woven Kevlar, carbon fiber, and Nomex honeycomb panels with sliding Lexan windows.',
    worldPos: new THREE.Vector3(0.0, 0.96, 0.15),
    camPos: new THREE.Vector3(2.15, 1.38, 1.42),
    target: new THREE.Vector3(-0.08, 0.64, 0.15),
  },
];

const PAINT_PRESETS: Record<string, { hex: string; metal: number; rough: number }> = {
  rosso: { hex: '#b80c14', metal: 0.06, rough: 0.13 },
  bianco: { hex: '#ebe9e2', metal: 0.08, rough: 0.13 },
  grigio: { hex: '#7d8289', metal: 0.46, rough: 0.19 },
  nero: { hex: '#15171b', metal: 0.38, rough: 0.12 },
};

async function initApp(): Promise<void> {
  const canvas = document.getElementById('webgl-canvas') as HTMLCanvasElement;
  const preloader = document.getElementById('f40-loading-wrap') as HTMLElement;
  const preloaderProgress = document.getElementById('preloader-progress') as HTMLElement;
  const preloaderStatus = document.getElementById('preloader-status') as HTMLElement;

  // 1. WebGL Renderer & HDR EffectComposer (Bloom + MSAA + OutputPass)
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    35,
    window.innerWidth / window.innerHeight,
    0.1,
    80
  );

  const renderTarget = new THREE.WebGLRenderTarget(
    window.innerWidth * Math.min(window.devicePixelRatio, 2),
    window.innerHeight * Math.min(window.devicePixelRatio, 2),
    {
      type: THREE.HalfFloatType,
      samples: 4,
    }
  );
  const composer = new EffectComposer(renderer, renderTarget);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(window.innerWidth, window.innerHeight),
    0.16, // subtle crisp automotive bloom strength
    0.52, // smooth radius
    1.15  // high threshold so only true emissive lights bloom
  );
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  preloaderProgress.textContent = '12%';
  preloaderStatus.textContent = 'COMPILING STUDIO HDRI';

  const studioRig = createStudioEnvironmentRig(renderer, scene);

  preloaderStatus.textContent = 'LOADING FERRARI F40 3D MODEL';
  const f40 = await loadFerrariF40Rig(scene, (pct) => {
    preloaderProgress.textContent = `${Math.max(15, pct)}%`;
  });

  // OrbitControls for 360 Inspect + Hotspot inspection
  const orbit = new OrbitControls(camera, canvas);
  orbit.enableDamping = true;
  orbit.dampingFactor = 0.06;
  orbit.enablePan = false;
  orbit.minDistance = 2.0;
  orbit.maxDistance = 8.5;
  orbit.maxPolarAngle = Math.PI * 0.485;
  orbit.minPolarAngle = 0.15;
  orbit.enabled = false;

  // 2. Lenis Smooth Scroll
  const lenis = new Lenis({
    duration: 1.25,
    easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
    smoothWheel: true,
  });

  // 3. DOM Elements & Interactive State
  const hudHero = document.getElementById('hud-hero')!;
  const hudSpecs = document.getElementById('hud-specs')!;
  const hudRatio = document.getElementById('hud-ratio')!;
  const hudFinale = document.getElementById('hud-finale')!;
  const studioControls = document.getElementById('studio-controls')!;

  const secHero = document.getElementById('sec-hero-sweep')!;
  const secIntro = document.getElementById('sec-intro')!;
  const secShowcaseA = document.getElementById('sec-showcase-a')!;
  const secShowcaseC = document.getElementById('sec-showcase-c')!;
  const secRacing = document.getElementById('sec-racing')!;
  const secTestimonials = document.getElementById('sec-testimonials')!;
  const secFinale = document.getElementById('sec-finale')!;
  const secFooter = document.getElementById('sec-footer')!;
  const racingMedia = document.getElementById('racing-media-frame')!;

  const btnOrbit = document.getElementById('btn-orbit-toggle')!;
  const orbitLabel = document.getElementById('orbit-label')!;
  const btnGarage = document.getElementById('btn-garage-toggle')!;
  const btnHotspots = document.getElementById('btn-hotspots-toggle')!;
  const btnLights = document.getElementById('btn-lights-toggle')!;
  const btnEngine = document.getElementById('btn-engine-toggle')!;
  const btnRev = document.getElementById('btn-rev-engine')!;
  const revFill = document.getElementById('rev-fill')!;
  const revLabel = document.getElementById('rev-label')!;
  const swatches = Array.from(document.querySelectorAll<HTMLButtonElement>('.swatch'));

  const hotspotsLayer = document.getElementById('hotspots-layer')!;
  const hotspotCard = document.getElementById('hotspot-card')!;
  const hotspotTag = document.getElementById('hotspot-tag')!;
  const hotspotTitle = document.getElementById('hotspot-title')!;
  const hotspotMetric = document.getElementById('hotspot-metric')!;
  const hotspotDesc = document.getElementById('hotspot-desc')!;
  const hotspotClose = document.getElementById('hotspot-close')!;

  const audioToggle = document.getElementById('audio-toggle')!;
  const trackPill = document.getElementById('hud-track-pill')!;
  const trackTitle = document.getElementById('hud-track-title')!;
  const iconAudioOff = document.getElementById('audio-icon-off')!;
  const iconAudioOn = document.getElementById('audio-icon-on')!;
  const soundscape = new EngineSoundscape((title) => {
    trackTitle.textContent = title;
  });

  let freeOrbitMode = false;
  let midnightGarage = false;
  let hotspotsVisible = false;
  let activeHotspot: HotspotDef | null = null;
  let hotspotCamLerp = 0;
  const hotspotTargetCamPos = new THREE.Vector3();
  const hotspotTargetLookAt = new THREE.Vector3();

  let lightsOpen = false;
  let lightsAnim = 0;
  let engineOpen = false;
  let engineAnim = 0;
  let manualPaintKey: string | null = null;
  let lastScrollY = window.scrollY;
  let smoothedScrollVel = 0;

  // Create DOM pins for each 3D hotspot
  const pinElements = HOTSPOTS.map((hs) => {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'hotspot-pin';
    btn.textContent = hs.id;
    btn.title = hs.title;
    btn.addEventListener('click', () => selectHotspot(hs));
    hotspotsLayer.appendChild(btn);
    return { hs, el: btn };
  });

  function enableOrbit(enable: boolean): void {
    freeOrbitMode = enable;
    orbit.enabled = enable;
    canvas.classList.toggle('is-interactive', enable);
    canvas.style.touchAction = enable ? 'none' : 'pan-y';
    btnOrbit.classList.toggle('is-active', enable);
    orbitLabel.textContent = enable ? 'Exit 360°' : '360° Inspect';

    if (enable) {
      orbit.maxDistance = window.innerWidth < 768 ? 11.5 : 8.5;
      orbit.target.set(0, 0.48, 0);
      orbit.update();
    } else {
      manualPaintKey = null;
      swatches.forEach((s) => s.classList.remove('active'));
      swatches[0]?.classList.add('active');
      closeHotspotCard();
    }
  }

  function closeHotspotCard(): void {
    activeHotspot = null;
    hotspotCamLerp = 0;
    hotspotCard.classList.remove('is-open');
    hotspotCard.setAttribute('aria-hidden', 'true');
    pinElements.forEach((p) => p.el.classList.remove('is-active'));
  }

  function selectHotspot(hs: HotspotDef): void {
    if (!freeOrbitMode) {
      enableOrbit(true);
    }
    activeHotspot = hs;
    hotspotCamLerp = 1.0;
    hotspotTargetCamPos.copy(hs.camPos);
    hotspotTargetLookAt.copy(hs.target);

    if (hs.openLouver && !engineOpen) {
      engineOpen = true;
      btnEngine.classList.add('is-active');
    }

    hotspotTag.textContent = hs.tag;
    hotspotTitle.textContent = hs.title;
    hotspotMetric.textContent = hs.metric;
    hotspotDesc.textContent = hs.desc;
    hotspotCard.classList.add('is-open');
    hotspotCard.setAttribute('aria-hidden', 'false');

    pinElements.forEach((p) => p.el.classList.toggle('is-active', p.hs.id === hs.id));
  }

  hotspotClose.addEventListener('click', closeHotspotCard);

  // Navigation CTAs
  document.getElementById('hero-learn-more')?.addEventListener('click', () => {
    lenis.scrollTo(secIntro, { duration: 1.8 });
  });
  document.getElementById('racing-learn-more')?.addEventListener('click', () => {
    lenis.scrollTo(secTestimonials, { duration: 1.5 });
  });
  document.getElementById('finale-top-btn')?.addEventListener('click', () => {
    lenis.scrollTo(0, { duration: 2.2 });
  });
  document.getElementById('brand-badge')?.addEventListener('click', () => {
    lenis.scrollTo(0, { duration: 1.8 });
  });
  document.querySelectorAll<HTMLButtonElement>('[data-scroll-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const sel = btn.dataset.scrollTarget;
      const target = sel ? document.querySelector(sel) : null;
      if (target) lenis.scrollTo(target as HTMLElement, { duration: 1.7 });
    });
  });

  // Audio Toggle
  audioToggle.addEventListener('click', () => {
    const active = soundscape.toggle();
    iconAudioOff.style.display = active ? 'none' : 'block';
    iconAudioOn.style.display = active ? 'block' : 'none';
    trackPill.classList.toggle('is-playing', active);
    trackPill.setAttribute('aria-hidden', active ? 'false' : 'true');
  });

  // Studio Controls
  btnOrbit.addEventListener('click', () => {
    enableOrbit(!freeOrbitMode);
  });

  btnGarage.addEventListener('click', () => {
    midnightGarage = !midnightGarage;
    btnGarage.classList.toggle('is-active', midnightGarage);
    document.body.classList.toggle('is-midnight-garage', midnightGarage);
    studioRig.setMode(scene, midnightGarage);
    f40.setGarageMode(midnightGarage);
    bloomPass.strength = midnightGarage ? 0.28 : 0.16;
    bloomPass.threshold = midnightGarage ? 1.02 : 1.15;
  });

  btnHotspots.addEventListener('click', () => {
    hotspotsVisible = !hotspotsVisible;
    btnHotspots.classList.toggle('is-active', hotspotsVisible);
    if (!hotspotsVisible) {
      closeHotspotCard();
    }
  });

  btnLights.addEventListener('click', () => {
    lightsOpen = !lightsOpen;
    btnLights.classList.toggle('is-active', lightsOpen);
  });

  btnEngine.addEventListener('click', () => {
    engineOpen = !engineOpen;
    btnEngine.classList.toggle('is-active', engineOpen);
  });

  // Hold-to-Rev Button + Keyboard 'R' shortcut
  const startRev = () => {
    soundscape.setRevHeld(true);
    btnRev.classList.add('is-active');
  };
  const stopRev = () => {
    soundscape.setRevHeld(false);
    btnRev.classList.remove('is-active');
  };
  btnRev.addEventListener('pointerdown', startRev);
  window.addEventListener('pointerup', stopRev);
  btnRev.addEventListener('pointerleave', stopRev);
  window.addEventListener('keydown', (e) => {
    if ((e.key === 'r' || e.key === 'R') && !e.repeat) startRev();
  });
  window.addEventListener('keyup', (e) => {
    if (e.key === 'r' || e.key === 'R') stopRev();
  });

  swatches.forEach((swatch) => {
    swatch.addEventListener('click', () => {
      const key = swatch.dataset.paint ?? 'rosso';
      manualPaintKey = key;
      swatches.forEach((s) => s.classList.remove('active'));
      swatch.classList.add('active');
    });
  });

  // Resize & orientationchange handler
  const handleResize = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio, 2);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h);
    composer.setSize(w, h);
    renderTarget.setSize(w * dpr, h * dpr);
    bloomPass.resolution.set(w, h);
    orbit.maxDistance = w < 768 ? 11.5 : 8.5;
  };
  window.addEventListener('resize', handleResize);
  window.addEventListener('orientationchange', handleResize);

  function isSectionInViewport(el: HTMLElement, margin = 0): boolean {
    const r = el.getBoundingClientRect();
    return r.top < window.innerHeight - margin && r.bottom > margin;
  }

  function updateHUD(): boolean {
    const vh = window.innerHeight;

    const heroRect = secHero.getBoundingClientRect();
    const heroVisible = heroRect.top > -vh * 0.45 && heroRect.bottom > vh * 0.55;
    hudHero.classList.toggle('is-active', heroVisible && !freeOrbitMode);

    const introRect = secIntro.getBoundingClientRect();
    const showARect = secShowcaseA.getBoundingClientRect();
    const specsVisible =
      introRect.bottom < vh * 0.25 &&
      showARect.bottom > vh * 0.35 &&
      showARect.top < vh * 0.3;
    hudSpecs.classList.toggle('is-active', specsVisible && !freeOrbitMode);

    const showCRect = secShowcaseC.getBoundingClientRect();
    const ratioVisible = showCRect.top < vh * 0.35 && showCRect.bottom > vh * 0.42;
    hudRatio.classList.toggle('is-active', ratioVisible && !freeOrbitMode);

    const finRect = secFinale.getBoundingClientRect();
    const testRect = secTestimonials.getBoundingClientRect();
    const footRect = secFooter.getBoundingClientRect();
    const finaleVisible =
      testRect.bottom < vh * 0.25 &&
      finRect.bottom > vh * 0.45 &&
      footRect.top > vh * 0.72;
    hudFinale.classList.toggle('is-active', finaleVisible && !freeOrbitMode);

    const coveredByEditorial =
      isSectionInViewport(secIntro, vh * 0.25) ||
      isSectionInViewport(secRacing, vh * 0.25) ||
      isSectionInViewport(secTestimonials, vh * 0.25) ||
      isSectionInViewport(secFooter, vh * 0.25);
    const controlsVisible = !coveredByEditorial || freeOrbitMode;
    studioControls.classList.toggle('is-visible', controlsVisible);
    studioControls.setAttribute('aria-hidden', controlsVisible ? 'false' : 'true');

    const mediaRect = racingMedia.getBoundingClientRect();
    const centerDist = Math.abs(mediaRect.top + mediaRect.height * 0.5 - vh * 0.5);
    const norm = Math.max(0, 1 - centerDist / (vh * 0.9));
    const scale = 0.74 + norm * 0.22;
    racingMedia.style.transform = `scale(${scale.toFixed(3)})`;

    return controlsVisible;
  }

  const _projVec = new THREE.Vector3();
  function updateHotspotPins(canShow3D: boolean): void {
    const showPins = hotspotsVisible && canShow3D;
    hotspotsLayer.classList.toggle('is-visible', showPins);
    hotspotsLayer.setAttribute('aria-hidden', showPins ? 'false' : 'true');
    if (!showPins) return;

    camera.updateMatrixWorld();
    const w = window.innerWidth;
    const h = window.innerHeight;

    for (const { hs, el } of pinElements) {
      _projVec.copy(hs.worldPos).project(camera);
      const behind = _projVec.z > 1 || _projVec.z < -1;
      const sx = (_projVec.x * 0.5 + 0.5) * w;
      const sy = (-_projVec.y * 0.5 + 0.5) * h;

      if (behind || sx < 20 || sx > w - 20 || sy < 20 || sy > h - 20) {
        el.classList.add('is-hidden');
      } else {
        el.classList.remove('is-hidden');
        el.style.left = `${sx.toFixed(1)}px`;
        el.style.top = `${sy.toFixed(1)}px`;
      }
    }
  }

  // Smooth render loop
  const clock = new THREE.Clock();
  const smoothPos = new THREE.Vector3();
  const smoothTarget = new THREE.Vector3();
  let initializedPos = false;

  function animate(time: number): void {
    requestAnimationFrame(animate);
    const dt = Math.min(0.05, clock.getDelta());

    lenis.raf(time);

    const scrollY = window.scrollY;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const progress = THREE.MathUtils.clamp(scrollY / maxScroll, 0, 1);

    const deltaY = scrollY - lastScrollY;
    lastScrollY = scrollY;
    smoothedScrollVel = THREE.MathUtils.lerp(smoothedScrollVel, Math.min(1, Math.abs(deltaY) / 45), 0.1);
    soundscape.setScrollIntensity(smoothedScrollVel);

    // Update 8,000 RPM V8 rev physics, chassis torque roll, exhaust glow & tach UI
    const rpmNorm = soundscape.updateRev(dt);
    const rpmDisplay = Math.round(1000 + rpmNorm * 7000);
    revFill.style.width = `${(rpmNorm * 100).toFixed(1)}%`;
    revLabel.textContent = rpmNorm > 0.02 ? `${rpmDisplay} RPM` : 'Hold to Rev';

    // Subtle longitudinal flat-plane V8 engine torque vibration
    const vibY = rpmNorm > 0.02 ? Math.sin(time * 0.095) * 0.0022 * rpmNorm : 0;
    const torqueRoll = rpmNorm * 0.012 + (rpmNorm > 0.9 ? Math.sin(time * 0.06) * 0.004 : 0);
    f40.modelGroup.position.y = vibY;
    f40.modelGroup.rotation.z = torqueRoll;
    f40.setExhaustGlow(rpmNorm > 0.25 ? (rpmNorm - 0.25) / 0.75 : 0);

    lightsAnim = THREE.MathUtils.lerp(lightsAnim, lightsOpen ? 1 : 0, 1 - Math.exp(-8 * dt));
    f40.setPopupLights(lightsAnim);

    engineAnim = THREE.MathUtils.lerp(engineAnim, engineOpen ? 1 : 0, 1 - Math.exp(-7 * dt));
    f40.setEngineCoverOpen(engineAnim);

    const state = sampleChoreography(progress, window.innerWidth / Math.max(1, window.innerHeight));

    if (!freeOrbitMode) {
      if (!initializedPos) {
        smoothPos.copy(state.pos);
        smoothTarget.copy(state.target);
        initializedPos = true;
      } else {
        const damp = 1 - Math.exp(-10 * dt);
        smoothPos.lerp(state.pos, damp);
        smoothTarget.lerp(state.target, damp);
      }

      const breathX = Math.sin(time * 0.00055) * 0.014;
      const breathY = Math.cos(time * 0.00045) * 0.008;

      camera.position.set(smoothPos.x + breathX, smoothPos.y + breathY, smoothPos.z);
      camera.lookAt(smoothTarget);
      if (Math.abs(camera.fov - state.fov) > 0.02) {
        camera.fov = THREE.MathUtils.lerp(camera.fov, state.fov, 0.12);
        camera.updateProjectionMatrix();
      }
    } else {
      if (activeHotspot && hotspotCamLerp > 0.01) {
        const k = 1 - Math.exp(-7 * dt);
        camera.position.lerp(hotspotTargetCamPos, k);
        orbit.target.lerp(hotspotTargetLookAt, k);
        if (camera.position.distanceTo(hotspotTargetCamPos) < 0.05) {
          hotspotCamLerp = 0;
        }
      }
      orbit.update();
    }

    f40.setSteerAngle(state.steer);
    f40.setTricoloreProgress(state.tricoloreX, state.tricoloreOpacity);

    if (manualPaintKey && PAINT_PRESETS[manualPaintKey]) {
      const p = PAINT_PRESETS[manualPaintKey];
      f40.setPaintColor(p.hex, p.rough, p.metal);
    } else {
      f40.setPaintColor(state.paintHex, state.paintRough, state.paintMetal);
    }

    const canShow3D = updateHUD();
    updateHotspotPins(canShow3D);
    composer.render();
  }

  renderer.compile(scene, camera);
  requestAnimationFrame(animate);

  preloaderProgress.textContent = '100%';
  preloaderStatus.textContent = 'READY';
  setTimeout(() => {
    preloader.classList.add('is-hidden');
  }, 400);
}

void initApp();
