import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type {
  ActiveCard,
  DuelPhase,
  GameConfig,
  MirrorMode,
  Model3DConfig,
  PlayerId,
  VfxEvent,
  VfxKind,
  VfxPresetId,
} from '../types';
import {
  ENERGY_LANCE_FRAG,
  HOLO_CARD_FRAG,
  HOLO_CARD_VERT,
  PLASMA_WAVE_FRAG,
  PORTAL_VORTEX_FRAG,
  defaultVfxPresetForKind,
} from './vfxShaders';

interface HologramStageProps {
  game: GameConfig;
  player: PlayerId;
  phase: DuelPhase;
  activeCard: ActiveCard | null;
  vfxEvent: VfxEvent | null;
  mirrorMode: MirrorMode;
  headOffset?: { x: number; y: number } | null;
}

/** High-DPI industrial tabletop reticle card texture (zero fantasy/AI cliché diamonds) */
function makeReticleTexture(name: string, subtitle: string, tintHex: string): THREE.CanvasTexture {
  const w = 512;
  const h = 656;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);

  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, `${tintHex}2E`);
  grad.addColorStop(0.5, `${tintHex}14`);
  grad.addColorStop(1, `${tintHex}33`);
  ctx.fillStyle = grad;
  ctx.fillRect(28, 28, w - 56, h - 56);

  ctx.strokeStyle = `${tintHex}44`;
  ctx.lineWidth = 2;
  ctx.strokeRect(42, 42, w - 84, h - 84);
  ctx.beginPath();
  ctx.moveTo(42, 130);
  ctx.lineTo(w - 42, 130);
  ctx.moveTo(42, h - 130);
  ctx.lineTo(w - 42, h - 130);
  ctx.stroke();

  const b = 38;
  ctx.strokeStyle = tintHex;
  ctx.lineWidth = 6;
  for (const [cx, cy, dx, dy] of [
    [28, 28, 1, 1],
    [w - 28, 28, -1, 1],
    [28, h - 28, 1, -1],
    [w - 28, h - 28, -1, -1],
  ]) {
    ctx.beginPath();
    ctx.moveTo(cx + dx * b, cy);
    ctx.lineTo(cx, cy);
    ctx.lineTo(cx, cy + dy * b);
    ctx.stroke();
  }

  ctx.strokeStyle = `${tintHex}AA`;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(w / 2, h / 2, 72, 0, Math.PI * 2);
  ctx.moveTo(w / 2 - 96, h / 2);
  ctx.lineTo(w / 2 - 48, h / 2);
  ctx.moveTo(w / 2 + 48, h / 2);
  ctx.lineTo(w / 2 + 96, h / 2);
  ctx.moveTo(w / 2, h / 2 - 96);
  ctx.lineTo(w / 2, h / 2 - 48);
  ctx.moveTo(w / 2, h / 2 + 48);
  ctx.lineTo(w / 2, h / 2 + 96);
  ctx.stroke();

  ctx.fillStyle = tintHex;
  ctx.font = '600 22px "IBM Plex Mono", ui-monospace, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('OPTICAL SLOT // 01', 60, 92);
  ctx.textAlign = 'right';
  ctx.fillText('45°', w - 60, 92);

  ctx.fillStyle = '#F5F2EA';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 44px "Space Grotesk", sans-serif';
  const lines: string[] = [];
  let cur = '';
  for (const word of name.toUpperCase().split(/\s+/)) {
    const next = cur ? `${cur} ${word}` : word;
    if (next.length > 14 && cur) {
      lines.push(cur);
      cur = word;
    } else {
      cur = next;
    }
  }
  if (cur) lines.push(cur);
  const shown = lines.slice(0, 3);
  const lineH = 52;
  const startY = h / 2 - ((shown.length - 1) * lineH) / 2;
  shown.forEach((ln, idx) => ctx.fillText(ln, w / 2, startY + idx * lineH));

  ctx.fillStyle = '#D6D1C6';
  ctx.font = '500 24px "IBM Plex Mono", ui-monospace, monospace';
  ctx.fillText(subtitle.toUpperCase().slice(0, 26), w / 2, h - 80);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Precision degree-tick astrolabe ring texture for the emitter pedestal */
function makeEmitterRingTexture(tintHex: string): THREE.CanvasTexture {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = s;
  c.height = s;
  const ctx = c.getContext('2d')!;
  const mid = s / 2;
  ctx.clearRect(0, 0, s, s);

  ctx.strokeStyle = tintHex;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(mid, mid, 232, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `${tintHex}88`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(mid, mid, 198, 0, Math.PI * 2);
  ctx.stroke();

  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const major = i % 6 === 0;
    const r0 = major ? 202 : 216;
    const r1 = 230;
    ctx.strokeStyle = major ? tintHex : `${tintHex}77`;
    ctx.lineWidth = major ? 4 : 2;
    ctx.beginPath();
    ctx.moveTo(mid + Math.cos(a) * r0, mid + Math.sin(a) * r0);
    ctx.lineTo(mid + Math.cos(a) * r1, mid + Math.sin(a) * r1);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function disposeObject3D(obj: THREE.Object3D): void {
  obj.traverse((child) => {
    if (child instanceof THREE.Mesh) {
      child.geometry.dispose();
      const mats = Array.isArray(child.material) ? child.material : [child.material];
      for (const m of mats) m.dispose();
    }
  });
}

function randomizeBoltGeometry(geo: THREE.BufferGeometry): void {
  const segs = 12;
  const pts = new Float32Array((segs + 1) * 3);
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = 2.4 - t * 3.7;
    const jitter = i === 0 || i === segs ? 0 : (Math.random() - 0.5) * 0.85;
    const jitterZ = i === 0 || i === segs ? 0 : (Math.random() - 0.5) * 0.4;
    pts[i * 3] = jitter;
    pts[i * 3 + 1] = y;
    pts[i * 3 + 2] = jitterZ;
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
}

export function HologramStage({
  game,
  player,
  phase,
  activeCard,
  vfxEvent,
  mirrorMode,
  headOffset = null,
}: HologramStageProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const stateRef = useRef({ game, player, phase, activeCard, headOffset });
  stateRef.current = { game, player, phase, activeCard, headOffset };

  const triggerVfxRef = useRef<((ev: VfxEvent) => void) | null>(null);
  const updateCardVisualRef = useRef<((card: ActiveCard | null, game: GameConfig) => void) | null>(
    null,
  );

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 1);
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      42,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      100,
    );

    // 3-point lighting for loaded 3D .glb/.gltf models (invisible on pure black backdrop)
    scene.add(new THREE.AmbientLight(0xffffff, 0.72));
    const keyLight = new THREE.DirectionalLight(0xfff4e0, 1.5);
    keyLight.position.set(3.5, 5.0, 4.5);
    scene.add(keyLight);
    const rimLight = new THREE.DirectionalLight(0xff7744, 0.9);
    rimLight.position.set(-4.0, 2.5, -4.0);
    scene.add(rimLight);

    const applyCameraSide = (p: PlayerId, offset: { x: number; y: number } | null) => {
      const dirSign = p === 'p1' ? 1 : -1;
      const baseZ = 5.4;
      if (!offset) {
        camera.position.set(0, 0.45, dirSign * baseZ);
        camera.lookAt(0, 0.1, 0);
        camera.updateProjectionMatrix();
        return;
      }
      const eyeX = offset.x * 1.35 * dirSign;
      const eyeY = 0.45 + offset.y * 0.85;
      const eyeZ = dirSign * baseZ;
      const dist = baseZ;
      const near = 0.1;
      const far = 100;
      const halfH = Math.tan(THREE.MathUtils.degToRad(42) / 2) * dist;
      const halfW = halfH * camera.aspect;
      const relX = -eyeX * dirSign;
      const relY = 0.1 - eyeY;
      const left = ((relX - halfW) * near) / dist;
      const right = ((relX + halfW) * near) / dist;
      const bottom = ((relY - halfH) * near) / dist;
      const top = ((relY + halfH) * near) / dist;

      camera.position.set(eyeX, eyeY, eyeZ);
      camera.lookAt(eyeX, eyeY - 0.35, 0);
      camera.projectionMatrix.makePerspective(left, right, top, bottom, near, far);
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    };
    applyCameraSide(stateRef.current.player, stateRef.current.headOffset);

    const defaultTint = '#FF5422';

    // Precision degree-tick pedestal emitter ring
    const emitterGeo = new THREE.PlaneGeometry(3.4, 3.4);
    let emitterTex = makeEmitterRingTexture(defaultTint);
    const emitterMat = new THREE.MeshBasicMaterial({
      map: emitterTex,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const emitterRing = new THREE.Mesh(emitterGeo, emitterMat);
    emitterRing.rotation.x = -Math.PI / 2;
    emitterRing.position.y = -1.28;
    scene.add(emitterRing);

    // Secondary rising arcane ring
    const innerGeo = new THREE.RingGeometry(0.95, 1.03, 6);
    const innerMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#F5F2EA'),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const innerRing = new THREE.Mesh(innerGeo, innerMat);
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = -1.25;
    scene.add(innerRing);

    // Translucent additive projection cone
    const coneGeo = new THREE.CylinderGeometry(1.18, 0.36, 2.35, 32, 1, true);
    const coneMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(defaultTint),
      transparent: true,
      opacity: 0.08,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coneMesh = new THREE.Mesh(coneGeo, coneMat);
    coneMesh.position.y = -0.1;
    scene.add(coneMesh);

    // GLSL Portal Vortex floor disc
    const vortexGeo = new THREE.PlaneGeometry(3.1, 3.1);
    const vortexMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(defaultTint) },
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uOpacity: { value: 0 },
      },
      vertexShader: HOLO_CARD_VERT,
      fragmentShader: PORTAL_VORTEX_FRAG,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const vortexMesh = new THREE.Mesh(vortexGeo, vortexMat);
    vortexMesh.rotation.x = -Math.PI / 2;
    vortexMesh.position.y = -1.19;
    scene.add(vortexMesh);

    // GLSL Plasma Shockwave disc (Flame Nova / Arcane Pulse)
    const waveGeo = new THREE.PlaneGeometry(4.4, 4.4);
    const waveMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color(defaultTint) },
        uTime: { value: 0 },
        uProgress: { value: 0 },
        uOpacity: { value: 0 },
      },
      vertexShader: HOLO_CARD_VERT,
      fragmentShader: PLASMA_WAVE_FRAG,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const waveMesh = new THREE.Mesh(waveGeo, waveMat);
    waveMesh.rotation.x = -Math.PI / 2;
    waveMesh.position.y = -1.16;
    scene.add(waveMesh);

    // Shared group holding either the GLSL Hologram Card OR a loaded .glb/.gltf 3D Model
    const cardGroup = new THREE.Group();
    const cardGeo = new THREE.PlaneGeometry(1.9, 2.44);
    let currentCardTex: THREE.Texture = makeReticleTexture('TCGFIELD', 'STANDBY', defaultTint);
    const cardShaderMat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: currentCardTex },
        uTint: { value: new THREE.Color(defaultTint) },
        uTime: { value: 0 },
        uPulse: { value: 0 },
        uOpacity: { value: 0.96 },
      },
      vertexShader: HOLO_CARD_VERT,
      fragmentShader: HOLO_CARD_FRAG,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const cardMesh = new THREE.Mesh(cardGeo, cardShaderMat);
    cardGroup.add(cardMesh);

    const modelGroup = new THREE.Group();
    cardGroup.add(modelGroup);
    cardGroup.position.y = 0.25;
    scene.add(cardGroup);

    // Ambient + burst particles
    const particleCount = 120;
    const pPositions = new Float32Array(particleCount * 3);
    const pSpeeds = new Float32Array(particleCount);
    const pAngles = new Float32Array(particleCount);
    const pBaseRadii = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 0.85 + Math.random() * 1.15;
      pAngles[i] = ang;
      pBaseRadii[i] = rad;
      pPositions[i * 3] = Math.cos(ang) * rad;
      pPositions[i * 3 + 1] = -1.25 + Math.random() * 2.8;
      pPositions[i * 3 + 2] = Math.sin(ang) * rad;
      pSpeeds[i] = 0.004 + Math.random() * 0.009;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: new THREE.Color('#F5F2EA'),
      size: 0.05,
      transparent: true,
      opacity: 0.65,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // GLSL Energy Beam Lance (Attack)
    const lanceGeo = new THREE.CylinderGeometry(0.08, 0.24, 2.1, 18, 1, true);
    lanceGeo.rotateX(Math.PI / 2);
    const lanceMat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Color('#FF5422') },
        uTime: { value: 0 },
        uOpacity: { value: 0 },
      },
      vertexShader: HOLO_CARD_VERT,
      fragmentShader: ENERGY_LANCE_FRAG,
      transparent: true,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const lanceMesh = new THREE.Mesh(lanceGeo, lanceMat);
    scene.add(lanceMesh);

    // 3D Blade Slash crescent arc
    const slashGeo = new THREE.TorusGeometry(1.55, 0.09, 10, 40, Math.PI * 0.88);
    const slashMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#FF5422'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const slashMesh = new THREE.Mesh(slashGeo, slashMat);
    scene.add(slashMesh);

    // Jagged Lightning Strike vertical bolt
    const boltGeo = new THREE.BufferGeometry();
    randomizeBoltGeometry(boltGeo);
    const boltMat = new THREE.LineBasicMaterial({
      color: new THREE.Color('#F5F2EA'),
      transparent: true,
      opacity: 0,
    });
    const boltLine = new THREE.Line(boltGeo, boltMat);
    scene.add(boltLine);

    // Hexagonal Barrier Shield dome
    const hexDomeGeo = new THREE.IcosahedronGeometry(1.55, 1);
    const hexDomeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#F0B43C'),
      wireframe: true,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const hexDomeMesh = new THREE.Mesh(hexDomeGeo, hexDomeMat);
    scene.add(hexDomeMesh);

    // Classic ring pulse (Ring Burst / Scan / Arcane Pulse)
    const ringPulseGeo = new THREE.TorusGeometry(1.48, 0.045, 12, 6);
    const ringPulseMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color('#34D399'),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const ringPulseMesh = new THREE.Mesh(ringPulseGeo, ringPulseMat);
    scene.add(ringPulseMesh);

    // 3D Model (.glb / .gltf) + AnimationMixer state
    const gltfLoader = new GLTFLoader();
    gltfLoader.setCrossOrigin('anonymous');
    let loadedModelUrl = '';
    let mixer: THREE.AnimationMixer | null = null;
    let clips: THREE.AnimationClip[] = [];
    let currentAction: THREE.AnimationAction | null = null;
    let activeModelCfg: Model3DConfig | undefined;
    let modelLoadToken = 0;

    const findClip = (key: 'idle' | VfxKind): THREE.AnimationClip | null => {
      if (clips.length === 0) return null;
      const mapped = activeModelCfg?.animations?.[key];
      if (mapped) {
        const exact = clips.find((c) => c.name.toLowerCase() === mapped.toLowerCase());
        if (exact) return exact;
      }
      const fuzzy = clips.find((c) => c.name.toLowerCase().includes(key));
      if (fuzzy) return fuzzy;
      return key === 'idle' ? clips[0] : null;
    };

    const playModelClip = (key: 'idle' | VfxKind, loopOnce: boolean) => {
      if (!mixer) return;
      const clip = findClip(key);
      if (!clip) return;
      const next = mixer.clipAction(clip);
      next.reset();
      if (loopOnce) {
        next.setLoop(THREE.LoopOnce, 1);
        next.clampWhenFinished = false;
      } else {
        next.setLoop(THREE.LoopRepeat, Infinity);
      }
      if (currentAction && currentAction !== next) {
        currentAction.crossFadeTo(next, 0.18, false);
      }
      next.play();
      currentAction = next;
    };

    const clearLoadedModel = () => {
      modelLoadToken++;
      if (mixer) {
        mixer.stopAllAction();
        mixer = null;
      }
      clips = [];
      currentAction = null;
      loadedModelUrl = '';
      while (modelGroup.children.length > 0) {
        const ch = modelGroup.children[0];
        modelGroup.remove(ch);
        disposeObject3D(ch);
      }
      cardMesh.visible = true;
    };

    const loadModel3D = (cfg: Model3DConfig | undefined, tintHex: string) => {
      const url = cfg?.url?.trim() ?? '';
      if (!url) {
        if (loadedModelUrl) clearLoadedModel();
        return;
      }
      if (url === loadedModelUrl) {
        activeModelCfg = cfg;
        return;
      }
      clearLoadedModel();
      activeModelCfg = cfg;
      loadedModelUrl = url;
      const token = modelLoadToken;

      gltfLoader.load(
        url,
        (gltf) => {
          if (token !== modelLoadToken) {
            disposeObject3D(gltf.scene);
            return;
          }
          const root = gltf.scene;
          const box = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          box.getSize(size);
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const normScale = (2.15 / maxDim) * (cfg?.scale ?? 1.0);
          root.scale.setScalar(normScale);

          const scaledBox = new THREE.Box3().setFromObject(root);
          const center = new THREE.Vector3();
          scaledBox.getCenter(center);
          root.position.set(
            -center.x,
            -scaledBox.min.y - 1.35 + (cfg?.yOffset ?? 0),
            -center.z,
          );
          if (cfg?.rotationYDeg) {
            root.rotation.y = THREE.MathUtils.degToRad(cfg.rotationYDeg);
          }

          if (cfg?.hologramTint) {
            const tintCol = new THREE.Color(tintHex);
            root.traverse((obj) => {
              if (obj instanceof THREE.Mesh) {
                obj.material = new THREE.MeshBasicMaterial({
                  color: tintCol,
                  wireframe: false,
                  transparent: true,
                  opacity: 0.78,
                  blending: THREE.AdditiveBlending,
                  depthWrite: false,
                });
              }
            });
          }

          modelGroup.add(root);
          cardMesh.visible = false;

          if (gltf.animations.length > 0) {
            mixer = new THREE.AnimationMixer(root);
            clips = gltf.animations;
            mixer.addEventListener('finished', () => {
              playModelClip('idle', false);
            });
            playModelClip('idle', false);
          }
        },
        undefined,
        () => {
          if (token === modelLoadToken) {
            clearLoadedModel();
          }
        },
      );
    };

    // Active VFX state
    let activeVfx: {
      kind: VfxKind;
      preset: VfxPresetId;
      from: PlayerId;
      elapsed: number;
      duration: number;
    } | null = null;

    triggerVfxRef.current = (ev: VfxEvent) => {
      const preset = ev.preset ?? defaultVfxPresetForKind(ev.kind);
      activeVfx = {
        kind: ev.kind,
        preset,
        from: ev.from,
        elapsed: 0,
        duration:
          preset === 'lightning-strike'
            ? 0.72
            : preset === 'slash-arc'
              ? 0.62
              : ev.kind === 'scan'
                ? 0.9
                : 1.05,
      };
      const c = new THREE.Color(ev.color || defaultTint);
      vortexMat.uniforms.uColor.value.copy(c);
      waveMat.uniforms.uColor.value.copy(c);
      lanceMat.uniforms.uColor.value.copy(c);
      slashMat.color.copy(c);
      boltMat.color.copy(c);
      hexDomeMat.color.copy(c);
      ringPulseMat.color.copy(c);
      coneMat.color.copy(c);
      if (preset === 'lightning-strike') randomizeBoltGeometry(boltGeo);

      if (ev.kind !== 'scan') playModelClip(ev.kind, true);
    };

    const textureLoader = new THREE.TextureLoader();
    textureLoader.setCrossOrigin('anonymous');

    updateCardVisualRef.current = (card: ActiveCard | null, g: GameConfig) => {
      const tintHex = card?.accentColor ?? '#FF5422';
      cardShaderMat.uniforms.uTint.value.set(tintHex);
      coneMat.color.set(tintHex);
      rimLight.color.set(tintHex);

      emitterTex.dispose();
      emitterTex = makeEmitterRingTexture(tintHex);
      emitterMat.map = emitterTex;
      emitterMat.needsUpdate = true;

      loadModel3D(card?.model3d, tintHex);

      const subtitle = card ? card.type ?? g.name : `${g.name} · READY`;
      const fallbackTex = makeReticleTexture(card ? card.name : 'TCGFIELD', subtitle, tintHex);
      currentCardTex.dispose();
      currentCardTex = fallbackTex;
      cardShaderMat.uniforms.uMap.value = fallbackTex;

      if (card?.imageUrl) {
        textureLoader.load(
          card.imageUrl,
          (loaded) => {
            loaded.colorSpace = THREE.SRGBColorSpace;
            currentCardTex.dispose();
            currentCardTex = loaded;
            cardShaderMat.uniforms.uMap.value = loaded;
          },
          undefined,
          () => {
            // Keep crisp reticle texture on CORS/offline errors
          },
        );
      }
    };
    updateCardVisualRef.current(stateRef.current.activeCard, stateRef.current.game);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    const resetTransientVfx = () => {
      vortexMat.uniforms.uOpacity.value = 0;
      waveMat.uniforms.uOpacity.value = 0;
      lanceMat.uniforms.uOpacity.value = 0;
      slashMat.opacity = 0;
      boltMat.opacity = 0;
      hexDomeMat.opacity = 0;
      ringPulseMat.opacity = 0;
    };

    let rafId = 0;
    let prev = performance.now();
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) return;
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const t = now * 0.001;

      applyCameraSide(stateRef.current.player, stateRef.current.headOffset);
      if (mixer) mixer.update(dt);

      cardShaderMat.uniforms.uTime.value = t;
      vortexMat.uniforms.uTime.value = t;
      waveMat.uniforms.uTime.value = t;
      lanceMat.uniforms.uTime.value = t;

      emitterRing.rotation.z = t * 0.28;
      innerRing.rotation.z = -t * 0.55;
      const baseRotY = stateRef.current.player === 'p2' ? Math.PI : 0;

      let cardScale = 1.0;
      let lungeZ = 0.0;
      let pulse = 0.0;
      let burstSpread = 0.0;

      resetTransientVfx();

      if (activeVfx) {
        activeVfx.elapsed += dt;
        const k = Math.min(1, activeVfx.elapsed / activeVfx.duration);
        const dir = activeVfx.from === 'p1' ? -1 : 1;

        switch (activeVfx.preset) {
          case 'portal-vortex': {
            const easeOut = 1 - Math.pow(1 - k, 3);
            cardScale = 0.58 + 0.42 * easeOut + Math.sin(k * Math.PI) * 0.09;
            vortexMat.uniforms.uProgress.value = k;
            vortexMat.uniforms.uOpacity.value = Math.sin(k * Math.PI) * 1.1;
            coneMat.opacity = 0.1 + Math.sin(k * Math.PI) * 0.28;
            pulse = (1 - k) * 0.95;
            break;
          }
          case 'ring-burst': {
            const easeOut = 1 - Math.pow(1 - k, 3);
            cardScale = activeVfx.kind === 'summon' ? 0.65 + 0.35 * easeOut : 1.0;
            ringPulseMesh.position.set(0, -1.2 + easeOut * 2.6, 0);
            ringPulseMesh.rotation.set(Math.PI / 2, 0, t * 0.9);
            ringPulseMesh.scale.setScalar(0.75 + easeOut * 0.85);
            ringPulseMat.opacity = (1 - k) * 0.95;
            coneMat.opacity = 0.1 + (1 - k) * 0.22;
            pulse = (1 - k) * 0.65;
            break;
          }
          case 'beam-lance': {
            lungeZ = Math.sin(k * Math.PI) * dir * 0.72;
            lanceMesh.position.set(0, 0.25, -dir * 2.0 + dir * 5.2 * k);
            lanceMesh.scale.set(1, 1, 0.8 + Math.sin(k * Math.PI) * 1.35);
            lanceMat.uniforms.uOpacity.value = Math.sin(k * Math.PI) * 1.05;
            coneMat.opacity = 0.1 + Math.sin(k * Math.PI) * 0.18;
            pulse = Math.sin(k * Math.PI) * 0.85;
            break;
          }
          case 'slash-arc': {
            lungeZ = Math.sin(k * Math.PI) * dir * 0.52;
            slashMesh.position.set(0, 0.25, 0);
            slashMesh.rotation.set(0.35, baseRotY, -1.8 + k * 3.6);
            slashMesh.scale.setScalar(0.85 + Math.sin(k * Math.PI) * 0.45);
            slashMat.opacity = Math.sin(k * Math.PI) * 0.98;
            pulse = Math.sin(k * Math.PI) * 0.9;
            break;
          }
          case 'lightning-strike': {
            const flicker = Math.sin(k * Math.PI * 6) > -0.2 ? 1 : 0.2;
            if (Math.random() < 0.28) randomizeBoltGeometry(boltGeo);
            boltLine.position.set(0, 0, 0);
            boltMat.opacity = (1 - k) * flicker;
            waveMat.uniforms.uProgress.value = k;
            waveMat.uniforms.uOpacity.value = (1 - k) * 0.85;
            burstSpread = k * 0.9;
            pulse = (1 - k) * 1.1;
            break;
          }
          case 'shield-hex': {
            hexDomeMesh.position.set(0, 0.15, 0);
            hexDomeMesh.rotation.set(t * 0.4, baseRotY + t * 0.6, 0);
            hexDomeMesh.scale.setScalar(0.75 + Math.sin(k * Math.PI) * 0.45);
            hexDomeMat.opacity = Math.sin(k * Math.PI) * 0.72;
            pulse = Math.sin(k * Math.PI) * 0.55;
            break;
          }
          case 'arcane-pulse': {
            ringPulseMesh.position.set(0, 0.25, 0);
            ringPulseMesh.rotation.set(Math.PI / 2, 0, t * 2.2);
            ringPulseMesh.scale.setScalar(0.7 + k * 1.35);
            ringPulseMat.opacity = (1 - k) * 0.95;
            waveMat.uniforms.uProgress.value = k;
            waveMat.uniforms.uOpacity.value = (1 - k) * 0.95;
            innerRing.position.y = -1.25 + k * 2.6;
            innerRing.scale.setScalar(1.0 + Math.sin(k * Math.PI) * 0.55);
            pulse = Math.sin(k * Math.PI) * 0.95;
            break;
          }
          case 'flame-nova': {
            waveMat.uniforms.uProgress.value = k;
            waveMat.uniforms.uOpacity.value = (1 - k) * 1.15;
            burstSpread = k * 1.5;
            coneMat.opacity = 0.1 + (1 - k) * 0.3;
            pulse = (1 - k) * 1.05;
            break;
          }
        }

        if (k >= 1) {
          activeVfx = null;
          innerRing.position.y = -1.25;
          innerRing.scale.setScalar(1.0);
          coneMat.opacity = 0.08;
        }
      } else {
        coneMat.opacity = 0.07 + Math.sin(t * 1.6) * 0.02;
      }

      // Ambient motes + outward shock burst when triggered
      const attr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let y = attr.getY(i) + pSpeeds[i] * (stateRef.current.phase === 'SCANNING' ? 3.5 : 1);
        if (y > 1.75) y = -1.25;
        const rad = pBaseRadii[i] + burstSpread;
        const ang = pAngles[i] + t * 0.25;
        attr.setXYZ(i, Math.cos(ang) * rad, y, Math.sin(ang) * rad);
      }
      attr.needsUpdate = true;

      cardShaderMat.uniforms.uPulse.value = pulse;
      cardGroup.scale.setScalar(cardScale);
      cardGroup.position.set(0, 0.28 + Math.sin(t * 2.0) * 0.09, lungeZ);
      cardGroup.rotation.y = baseRotY + Math.sin(t * 0.85) * 0.08;

      renderer.render(scene, camera);
    };

    const onVisibility = () => {
      if (!document.hidden) prev = performance.now();
    };
    document.addEventListener('visibilitychange', onVisibility);
    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('resize', onResize);
      clearLoadedModel();
      currentCardTex.dispose();
      emitterTex.dispose();
      emitterGeo.dispose();
      innerGeo.dispose();
      coneGeo.dispose();
      vortexGeo.dispose();
      vortexMat.dispose();
      waveGeo.dispose();
      waveMat.dispose();
      cardGeo.dispose();
      cardShaderMat.dispose();
      pGeo.dispose();
      lanceGeo.dispose();
      lanceMat.dispose();
      slashGeo.dispose();
      slashMat.dispose();
      boltGeo.dispose();
      boltMat.dispose();
      hexDomeGeo.dispose();
      hexDomeMat.dispose();
      ringPulseGeo.dispose();
      ringPulseMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Intentionally mounted once per arena session; reactive updates go via refs below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    updateCardVisualRef.current?.(activeCard, game);
  }, [activeCard, game]);

  useEffect(() => {
    if (vfxEvent) triggerVfxRef.current?.(vfxEvent);
  }, [vfxEvent]);

  const mirrorClass =
    mirrorMode === 'flip-y' ? 'stage-mirror-y' : mirrorMode === 'flip-x' ? 'stage-mirror-x' : '';

  return <div ref={containerRef} className={`hologram-stage ${mirrorClass}`} />;
}
