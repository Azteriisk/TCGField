import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { ActiveCard, DuelPhase, GameConfig, MirrorMode, PlayerId, VfxEvent } from '../types';

interface HologramStageProps {
  game: GameConfig;
  player: PlayerId;
  phase: DuelPhase;
  activeCard: ActiveCard | null;
  vfxEvent: VfxEvent | null;
  mirrorMode: MirrorMode;
  headOffset?: { x: number; y: number } | null;
}

function makeSigilTexture(name: string, primaryHex: string, secondaryHex: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, 512, 512);

  // Dark translucent inner glass glow
  const grad = ctx.createRadialGradient(256, 256, 20, 256, 256, 230);
  grad.addColorStop(0, `${primaryHex}66`);
  grad.addColorStop(0.55, `${secondaryHex}28`);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Outer geometric rune diamond
  ctx.strokeStyle = primaryHex;
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(256, 48);
  ctx.lineTo(448, 256);
  ctx.lineTo(256, 464);
  ctx.lineTo(64, 256);
  ctx.closePath();
  ctx.stroke();

  // Inner circle
  ctx.strokeStyle = secondaryHex;
  ctx.lineWidth = 5;
  ctx.setLineDash([16, 10]);
  ctx.beginPath();
  ctx.arc(256, 256, 148, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Card initials/label
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 42px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const shortName = name.length > 18 ? `${name.slice(0, 17)}…` : name;
  ctx.fillText(shortName, 256, 256);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
  const updateCardTexRef = useRef<((card: ActiveCard | null, game: GameConfig) => void) | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 1); // Pure OLED black = invisible on Pepper's Ghost glass
    renderer.setSize(container.clientWidth, container.clientHeight);
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, container.clientWidth / container.clientHeight, 0.1, 100);
    // Player 1 views front-on (+Z); Player 2 views 180° opposite (-Z) so attacks travel between them.
    // When Parallax Window (Beta) is enabled, shift camera + build Kooima off-axis frustum.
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

      // Project virtual glass window edges at z=0 relative to shifted eye position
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

    // Base glowing summon rune ring
    const ringGeo = new THREE.RingGeometry(1.42, 1.56, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(game.vfxTheme.primary),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
    });
    const baseRing = new THREE.Mesh(ringGeo, ringMat);
    baseRing.rotation.x = -Math.PI / 2;
    baseRing.position.y = -1.25;
    scene.add(baseRing);

    // Inner counter-rotating dashed polygon ring
    const hexGeo = new THREE.RingGeometry(0.95, 1.03, 6);
    const hexMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(game.vfxTheme.secondary),
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
    });
    const hexRing = new THREE.Mesh(hexGeo, hexMat);
    hexRing.rotation.x = -Math.PI / 2;
    hexRing.position.y = -1.22;
    scene.add(hexRing);

    // Floating holographic card/monster plane (double-sided for P1/P2 opposite cameras)
    const cardGroup = new THREE.Group();
    const cardGeo = new THREE.PlaneGeometry(1.85, 2.35);
    let currentCardTex: THREE.Texture = makeSigilTexture('TCGFIELD', game.vfxTheme.primary, game.vfxTheme.secondary);
    const cardMat = new THREE.MeshBasicMaterial({
      map: currentCardTex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const cardMesh = new THREE.Mesh(cardGeo, cardMat);
    cardGroup.add(cardMesh);

    const frameEdges = new THREE.EdgesGeometry(new THREE.PlaneGeometry(1.92, 2.42));
    const frameMat = new THREE.LineBasicMaterial({
      color: new THREE.Color(game.vfxTheme.primary),
      transparent: true,
      opacity: 0.9,
    });
    const frameLine = new THREE.LineSegments(frameEdges, frameMat);
    cardGroup.add(frameLine);
    cardGroup.position.y = 0.25;
    scene.add(cardGroup);

    // Orbiting ambient summon particles
    const particleCount = 120;
    const pPositions = new Float32Array(particleCount * 3);
    const pSpeeds = new Float32Array(particleCount);
    for (let i = 0; i < particleCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 1.0 + Math.random() * 1.1;
      pPositions[i * 3] = Math.cos(ang) * rad;
      pPositions[i * 3 + 1] = -1.2 + Math.random() * 2.8;
      pPositions[i * 3 + 2] = Math.sin(ang) * rad;
      pSpeeds[i] = 0.004 + Math.random() * 0.01;
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPositions, 3));
    const pMat = new THREE.PointsMaterial({
      color: new THREE.Color(game.vfxTheme.accent),
      size: 0.06,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const particles = new THREE.Points(pGeo, pMat);
    scene.add(particles);

    // Attack / Counter projectile beam
    const beamGeo = new THREE.SphereGeometry(0.32, 20, 20);
    const beamMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(game.vfxTheme.accent),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    const beamMesh = new THREE.Mesh(beamGeo, beamMat);
    scene.add(beamMesh);

    // Shield pulse ring
    const shieldGeo = new THREE.TorusGeometry(1.45, 0.06, 16, 48);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(game.vfxTheme.secondary),
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
    });
    const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    scene.add(shieldMesh);

    // Active VFX animation state
    let activeVfx: { kind: VfxEvent['kind']; from: PlayerId; elapsed: number; duration: number } | null = null;
    triggerVfxRef.current = (ev: VfxEvent) => {
      activeVfx = { kind: ev.kind, from: ev.from, elapsed: 0, duration: ev.kind === 'scan' ? 1.2 : 1.35 };
      const c = new THREE.Color(ev.color);
      beamMat.color.copy(c);
      shieldMat.color.copy(c);
      ringMat.color.copy(c);
    };

    const textureLoader = new THREE.TextureLoader();
    textureLoader.setCrossOrigin('anonymous');
    updateCardTexRef.current = (card: ActiveCard | null, g: GameConfig) => {
      const pColor = card?.accentColor ?? g.vfxTheme.primary;
      const sColor = g.vfxTheme.secondary;
      ringMat.color.set(pColor);
      hexMat.color.set(sColor);
      frameMat.color.set(pColor);
      pMat.color.set(g.vfxTheme.accent);

      const fallbackTex = makeSigilTexture(card ? card.name : g.name.toUpperCase(), pColor, sColor);
      currentCardTex.dispose();
      currentCardTex = fallbackTex;
      cardMat.map = fallbackTex;
      cardMat.needsUpdate = true;

      if (card?.imageUrl) {
        textureLoader.load(
          card.imageUrl,
          (loaded) => {
            loaded.colorSpace = THREE.SRGBColorSpace;
            currentCardTex.dispose();
            currentCardTex = loaded;
            cardMat.map = loaded;
            cardMat.needsUpdate = true;
          },
          undefined,
          () => {
            // Keep procedural sigil texture on CORS/offline errors
          },
        );
      }
    };
    updateCardTexRef.current(stateRef.current.activeCard, stateRef.current.game);

    const onResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    let rafId = 0;
    let prev = performance.now();
    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      if (document.hidden) return;
      const dt = Math.min(0.05, (now - prev) / 1000);
      prev = now;
      const t = now * 0.001;

      applyCameraSide(stateRef.current.player, stateRef.current.headOffset);

      // Gentle levitation & rune spin
      baseRing.rotation.z = t * 0.45;
      hexRing.rotation.z = -t * 0.72;
      cardGroup.position.y = 0.28 + Math.sin(t * 2.1) * 0.1;
      cardGroup.rotation.y = (stateRef.current.player === 'p2' ? Math.PI : 0) + Math.sin(t * 0.9) * 0.12;

      // Rising summon particles
      const attr = pGeo.getAttribute('position') as THREE.BufferAttribute;
      for (let i = 0; i < particleCount; i++) {
        let y = attr.getY(i) + pSpeeds[i] * (stateRef.current.phase === 'SCANNING' ? 3.2 : 1);
        if (y > 1.8) y = -1.2;
        attr.setY(i, y);
      }
      attr.needsUpdate = true;

      // Update active VFX bursts
      if (activeVfx) {
        activeVfx.elapsed += dt;
        const k = Math.min(1, activeVfx.elapsed / activeVfx.duration);
        if (activeVfx.kind === 'attack') {
          const dir = activeVfx.from === 'p1' ? -1 : 1; // moves from attacker Z toward defender Z
          beamMesh.position.set(0, 0.25, -dir * 2.2 + dir * 4.8 * k);
          beamMesh.scale.setScalar(0.8 + Math.sin(k * Math.PI) * 1.4);
          beamMat.opacity = Math.sin(k * Math.PI) * 0.95;
          shieldMat.opacity = 0;
        } else if (activeVfx.kind === 'counter' || activeVfx.kind === 'scan') {
          shieldMesh.position.set(0, 0.25, 0);
          shieldMesh.rotation.y = stateRef.current.player === 'p2' ? Math.PI : 0;
          shieldMesh.scale.setScalar(0.55 + k * 1.25);
          shieldMat.opacity = (1 - k) * 0.95;
          beamMat.opacity = 0;
        } else {
          // summon pulse
          shieldMesh.position.set(0, -1.2 + k * 2.8, 0);
          shieldMesh.rotation.x = Math.PI / 2;
          shieldMesh.scale.setScalar(0.85 + Math.sin(k * Math.PI) * 0.65);
          shieldMat.opacity = (1 - k) * 0.9;
          beamMat.opacity = 0;
        }
        if (k >= 1) {
          activeVfx = null;
          beamMat.opacity = 0;
          shieldMat.opacity = 0;
          ringMat.color.set(stateRef.current.activeCard?.accentColor ?? stateRef.current.game.vfxTheme.primary);
        }
      }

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
      currentCardTex.dispose();
      ringGeo.dispose();
      hexGeo.dispose();
      cardGeo.dispose();
      frameEdges.dispose();
      pGeo.dispose();
      beamGeo.dispose();
      shieldGeo.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
    // Intentionally mounted once per arena session; reactive updates go via refs below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    updateCardTexRef.current?.(activeCard, game);
  }, [activeCard, game]);

  useEffect(() => {
    if (vfxEvent) triggerVfxRef.current?.(vfxEvent);
  }, [vfxEvent]);

  const mirrorClass =
    mirrorMode === 'flip-y' ? 'stage-mirror-y' : mirrorMode === 'flip-x' ? 'stage-mirror-x' : '';

  return <div ref={containerRef} className={`hologram-stage ${mirrorClass}`} />;
}
