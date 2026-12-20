import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { getHowWeWorkScrollState } from '../../utils/motionTimeline';

interface HowWeWork3DSceneProps {
  progressRef: React.MutableRefObject<number>;
  className?: string;
}

// Pre-allocated scratch helpers (zero GC inside render loop)
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _dummy = new THREE.Object3D();

function detectSoftwareGl(): boolean {
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

/**
 * Builds a composite 3D geometric sculpture faithfully inspired by the new official ABRAZ mark:
 * upper faceted diamond loop + lower interlocked arched twin wings.
 */
function buildAbrazEmblemGroup(isMobile: boolean): THREE.Group {
  const group = new THREE.Group();
  const bevelSegs = isMobile ? 2 : 4;
  const curveSegs = isMobile ? 10 : 18;

  // Brushed metallic platinum / titanium finish for primary silhouette
  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6edf7,
    metalness: 0.92,
    roughness: 0.2,
    clearcoat: 0.7,
    clearcoatRoughness: 0.18,
  });

  // Subtle royal-blue anodized accent inset
  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x2563eb,
    metalness: 0.55,
    roughness: 0.35,
    emissive: 0x0f4c81,
    emissiveIntensity: 0.42,
  });

  // Champagne-gold inner rim collar
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xe8c36a,
    metalness: 0.9,
    roughness: 0.24,
  });

  // 1) Upper diamond ring (outer shape + inner hole, tuned to official ABRAZ logo proportions)
  const diamondOuter = new THREE.Shape();
  diamondOuter.moveTo(0, 1.38);
  diamondOuter.bezierCurveTo(0.24, 1.38, 0.56, 0.88, 0.54, 0.58);
  diamondOuter.bezierCurveTo(0.52, 0.28, 0.22, 0.04, 0, 0.04);
  diamondOuter.bezierCurveTo(-0.22, 0.04, -0.52, 0.28, -0.54, 0.58);
  diamondOuter.bezierCurveTo(-0.56, 0.88, -0.24, 1.38, 0, 1.38);

  const diamondHole = new THREE.Path();
  diamondHole.moveTo(0, 1.07);
  diamondHole.bezierCurveTo(0.11, 1.07, 0.3, 0.78, 0.29, 0.59);
  diamondHole.bezierCurveTo(0.28, 0.42, 0.12, 0.29, 0, 0.29);
  diamondHole.bezierCurveTo(-0.12, 0.29, -0.28, 0.42, -0.29, 0.59);
  diamondHole.bezierCurveTo(-0.3, 0.78, -0.11, 1.07, 0, 1.07);
  diamondOuter.holes.push(diamondHole);

  const diamondGeo = new THREE.ExtrudeGeometry(diamondOuter, {
    depth: 0.24,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.035,
    bevelSegments: bevelSegs,
    curveSegments: curveSegs,
  });
  diamondGeo.center();
  const diamondMesh = new THREE.Mesh(diamondGeo, primaryMat);
  diamondMesh.position.set(0, 0.82, 0);
  diamondMesh.castShadow = true;
  group.add(diamondMesh);

  // Inner floating faceted royal-blue core crystal inside upper diamond ring
  const coreGem = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.16, 0),
    accentMat
  );
  coreGem.position.set(0, 0.79, 0);
  coreGem.scale.set(0.75, 1.25, 0.75);
  group.add(coreGem);

  // 2) Lower interlocked twin arched wings (sleek balanced infinity arcs with rounded caps)
  const wingRadius = 0.118;
  const leftWingCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.08, -0.14, 0.045),
    new THREE.Vector3(-0.56, 0.08, 0.045),
    new THREE.Vector3(-1.05, -0.26, 0.03),
    new THREE.Vector3(-1.12, -0.78, 0.02),
    new THREE.Vector3(-0.72, -0.96, 0.01),
    new THREE.Vector3(0.0, -0.44, 0.0),
    new THREE.Vector3(0.68, 0.08, -0.04),
    new THREE.Vector3(1.12, -0.24, -0.045),
    new THREE.Vector3(1.06, -0.78, -0.045),
  ]);
  const rightWingCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.08, -0.14, -0.045),
    new THREE.Vector3(0.56, 0.08, -0.045),
    new THREE.Vector3(1.05, -0.26, -0.03),
    new THREE.Vector3(1.12, -0.78, -0.02),
    new THREE.Vector3(0.72, -0.96, -0.01),
    new THREE.Vector3(0.0, -0.44, 0.0),
    new THREE.Vector3(-0.68, 0.08, 0.04),
    new THREE.Vector3(-1.12, -0.24, 0.045),
    new THREE.Vector3(-1.06, -0.78, 0.045),
  ]);

  const tubeSegs = isMobile ? 42 : 72;
  const radialSegs = isMobile ? 10 : 16;
  const leftWing = new THREE.Mesh(
    new THREE.TubeGeometry(leftWingCurve, tubeSegs, wingRadius, radialSegs, false),
    primaryMat
  );
  leftWing.castShadow = true;
  group.add(leftWing);

  const rightWing = new THREE.Mesh(
    new THREE.TubeGeometry(rightWingCurve, tubeSegs, wingRadius, radialSegs, false),
    primaryMat
  );
  rightWing.castShadow = true;
  group.add(rightWing);

  // Smooth hemispherical caps so curve endpoints never appear clipped/pinched
  const capGeo = new THREE.SphereGeometry(wingRadius, radialSegs, radialSegs);
  [
    leftWingCurve.getPoint(0),
    leftWingCurve.getPoint(1),
    rightWingCurve.getPoint(0),
    rightWingCurve.getPoint(1),
  ].forEach((pt) => {
    const cap = new THREE.Mesh(capGeo, primaryMat);
    cap.position.copy(pt);
    group.add(cap);
  });

  // Pedestal base sitting flush at y = -1.35
  const basePlate = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 1.32, 0.14, isMobile ? 24 : 48),
    new THREE.MeshStandardMaterial({
      color: 0x101828,
      metalness: 0.72,
      roughness: 0.42,
    })
  );
  basePlate.position.set(0, -1.42, 0);
  basePlate.receiveShadow = true;
  group.add(basePlate);

  const baseRim = new THREE.Mesh(
    new THREE.TorusGeometry(1.18, 0.022, 10, isMobile ? 32 : 56),
    goldMat
  );
  baseRim.rotation.x = Math.PI / 2;
  baseRim.position.set(0, -1.345, 0);
  group.add(baseRim);

  return group;
}

export const HowWeWork3DScene: React.FC<HowWeWork3DSceneProps> = ({
  progressRef,
  className = '',
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const isMobile = window.innerWidth < 768;
    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2)
    );
    renderer.shadowMap.enabled = !isSoftwareGl && !isMobile;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setSize(container.clientWidth || 640, container.clientHeight || 420);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b14);
    scene.fog = new THREE.FogExp2(0x070b14, 0.068);

    // Mandatory RoomEnvironment PBR reflections
    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(
      isMobile ? 46 : 38,
      (container.clientWidth || 640) / Math.max(1, container.clientHeight || 420),
      0.1,
      60
    );
    camera.position.set(0, 1.1, isMobile ? 7.4 : 6.1);

    // 3-Point Studio Lighting Rig (warm key, cool hemisphere fill, blue rim)
    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0x0b1220, 0.95);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.35);
    keyLight.position.set(5, 7, 6);
    keyLight.castShadow = !isSoftwareGl && !isMobile;
    keyLight.shadow.mapSize.set(1024, 1024);
    keyLight.shadow.camera.left = -5;
    keyLight.shadow.camera.right = 5;
    keyLight.shadow.camera.top = 5;
    keyLight.shadow.camera.bottom = -5;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x3b82f6, 1.45);
    rimLight.position.set(-5.5, 3, -5);
    scene.add(rimLight);

    // Ground disc & subtle contact ring
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0a101d,
      metalness: 0.35,
      roughness: 0.72,
    });
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(14, isMobile ? 32 : 64),
      floorMat
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -1.52;
    floor.receiveShadow = true;
    scene.add(floor);

    const gridRing = new THREE.Mesh(
      new THREE.RingGeometry(2.6, 2.63, isMobile ? 48 : 80),
      new THREE.MeshBasicMaterial({
        color: 0x2563eb,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
      })
    );
    gridRing.rotation.x = -Math.PI / 2;
    gridRing.position.y = -1.49;
    scene.add(gridRing);

    // Stage 01 Hero: Official ABRAZ 3D Emblem
    const emblem = buildAbrazEmblemGroup(isMobile);
    scene.add(emblem);

    // Stage 02: Analyze — refined dark metallic glass KPI pillars with luminous accent caps
    const analyzeGroup = new THREE.Group();
    const analyzeBars: THREE.Group[] = [];
    const barColors = [0x38bdf8, 0x2563eb, 0x6366f1, 0x10b981, 0x38bdf8, 0xe8c36a];
    const barHeights = [0.65, 1.12, 0.88, 1.38, 1.02, 0.76];
    const pillarBodyMat = new THREE.MeshPhysicalMaterial({
      color: 0x0f172a,
      metalness: 0.82,
      roughness: 0.24,
      clearcoat: 0.7,
    });
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + 0.3;
      const barHolder = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.2, barHeights[i], 0.2),
        pillarBodyMat
      );
      body.position.y = barHeights[i] / 2;
      const cap = new THREE.Mesh(
        new THREE.BoxGeometry(0.21, 0.055, 0.21),
        new THREE.MeshStandardMaterial({
          color: barColors[i],
          metalness: 0.5,
          roughness: 0.22,
          emissive: barColors[i],
          emissiveIntensity: 0.85,
        })
      );
      cap.position.y = barHeights[i] + 0.025;
      barHolder.add(body, cap);
      barHolder.position.set(Math.cos(ang) * 1.98, -1.5, Math.sin(ang) * 1.98);
      barHolder.userData = { targetHeight: barHeights[i] };
      analyzeBars.push(barHolder);
      analyzeGroup.add(barHolder);
    }
    scene.add(analyzeGroup);

    // Stage 03: Plan — connected strategic roadmap nodes & conduits
    const planGroup = new THREE.Group();
    const planNodeCount = 6;
    const planPoints: THREE.Vector3[] = [];
    for (let i = 0; i < planNodeCount; i++) {
      const ang = (i / planNodeCount) * Math.PI * 2;
      const pt = new THREE.Vector3(Math.cos(ang) * 2.55, 0.22 + Math.sin(i * 1.2) * 0.25, Math.sin(ang) * 2.55);
      planPoints.push(pt);
      const node = new THREE.Mesh(
        new THREE.SphereGeometry(0.11, isMobile ? 10 : 18, isMobile ? 10 : 18),
        new THREE.MeshStandardMaterial({
          color: 0x60a5fa,
          metalness: 0.7,
          roughness: 0.22,
          emissive: 0x1d4ed8,
          emissiveIntensity: 0.45,
        })
      );
      node.position.copy(pt);
      planGroup.add(node);
    }
    const planLoopGeo = new THREE.BufferGeometry().setFromPoints([...planPoints, planPoints[0]]);
    const planLoop = new THREE.Line(
      planLoopGeo,
      new THREE.LineBasicMaterial({ color: 0x60a5fa, transparent: true, opacity: 0.7 })
    );
    planGroup.add(planLoop);
    scene.add(planGroup);

    // Stage 04: Build — 5 modular digital solution pillars (ERP/CRM, Systems, Web/Apps, Automation, Digital)
    const buildGroup = new THREE.Group();
    const moduleColors = [0x2563eb, 0x06b6d4, 0x8b5cf6, 0x10b981, 0xf59e0b];
    const moduleMeshes: THREE.Group[] = [];
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2 - Math.PI / 2;
      const mod = new THREE.Group();
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.42, 0.14),
        new THREE.MeshPhysicalMaterial({
          color: 0x141e33,
          metalness: 0.75,
          roughness: 0.25,
          clearcoat: 0.6,
        })
      );
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.54, 0.06, 0.16),
        new THREE.MeshStandardMaterial({
          color: moduleColors[i],
          emissive: moduleColors[i],
          emissiveIntensity: 0.7,
          roughness: 0.3,
        })
      );
      strip.position.y = 0.12;
      mod.add(slab, strip);
      mod.userData = { angle: ang, radius: isMobile ? 2.45 : 2.85 };
      mod.position.set(
        Math.cos(ang) * mod.userData.radius,
        0.55 + Math.sin(i * 1.3) * 0.28,
        Math.sin(ang) * mod.userData.radius
      );
      mod.lookAt(0, mod.position.y, 0);
      moduleMeshes.push(mod);
      buildGroup.add(mod);
    }
    scene.add(buildGroup);

    // Stage 05: Launch — integrated luminous orbital rings
    const launchGroup = new THREE.Group();
    const orbitRingA = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.025, 10, isMobile ? 48 : 80),
      new THREE.MeshStandardMaterial({
        color: 0x38bdf8,
        emissive: 0x2563eb,
        emissiveIntensity: 0.85,
        metalness: 0.85,
        roughness: 0.2,
      })
    );
    orbitRingA.rotation.x = Math.PI / 2.3;

    const orbitRingB = new THREE.Mesh(
      new THREE.TorusGeometry(2.48, 0.02, 10, isMobile ? 48 : 80),
      new THREE.MeshStandardMaterial({
        color: 0xe8c36a,
        emissive: 0xb45309,
        emissiveIntensity: 0.4,
        metalness: 0.9,
        roughness: 0.22,
      })
    );
    orbitRingB.rotation.y = Math.PI / 4;
    orbitRingB.rotation.x = Math.PI / 3;
    launchGroup.add(orbitRingA, orbitRingB);
    scene.add(launchGroup);

    // Stage 06: Grow — instanced connected ecosystem satellites
    const satCount = isMobile ? 22 : 42;
    const satGeo = new THREE.OctahedronGeometry(0.065, 0);
    const satMat = new THREE.MeshStandardMaterial({
      color: 0x93c5fd,
      metalness: 0.65,
      roughness: 0.25,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.45,
    });
    const satellites = new THREE.InstancedMesh(satGeo, satMat, satCount);
    satellites.frustumCulled = false;
    const satSeeds = Array.from({ length: satCount }, (_, i) => ({
      angle: (i / satCount) * Math.PI * 2,
      radius: 3.1 + (i % 5) * 0.42,
      yOff: ((i % 7) - 3) * 0.34,
      speed: 0.2 + (i % 4) * 0.08,
    }));
    scene.add(satellites);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    let smoothProgress = progressRef.current;
    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    const clockStart = lastNow;

    const handleResize = () => {
      if (!container || disposed) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function renderFrame(now: number) {
      if (disposed) return;
      const dt = Math.min(0.1, (now - lastNow) / 1000);
      lastNow = now;
      const elapsed = (now - clockStart) / 1000;

      // Silky exponential damping toward latest scroll progress (forward & backward)
      smoothProgress = THREE.MathUtils.damp(
        smoothProgress,
        progressRef.current,
        6.5,
        dt
      );
      const s = getHowWeWorkScrollState(smoothProgress);

      // Camera orbit + gentle zoom pullback across stages 01 -> 06
      const angle = smoothProgress * Math.PI * 1.45 - 0.3;
      const dist = isMobile
        ? THREE.MathUtils.lerp(6.8, 8.6, s.growWeight)
        : THREE.MathUtils.lerp(5.4, 7.6, s.growWeight) + Math.sin(smoothProgress * Math.PI) * 0.4;
      const camY = 0.85 + s.planWeight * 0.7 + s.growWeight * 0.45 - s.buildWeight * 0.15;
      _vecA.set(Math.sin(angle) * dist, camY, Math.cos(angle) * dist);
      camera.position.lerp(_vecA, isSoftwareGl ? 1 : Math.min(1, dt * 8));
      _vecB.set(0, -0.1, 0);
      camera.lookAt(_vecB);

      // Emblem subtle float & scroll-synchronized yaw
      emblem.rotation.y = smoothProgress * Math.PI * 0.85 + elapsed * 0.14;
      emblem.position.y = Math.sin(elapsed * 0.9) * 0.06;
      const emblemScale = 0.82 + s.discoverWeight * 0.18;
      emblem.scale.setScalar(emblemScale);

      // Stage 02: Analyze bars rise from floor cleanly anchored at y = -1.5
      analyzeBars.forEach((bar, i) => {
        const localW = THREE.MathUtils.clamp(s.analyzeWeight * 1.35 - i * 0.08, 0.001, 1);
        bar.scale.set(1, localW, 1);
        bar.visible = s.analyzeWeight > 0.01;
      });

      // Stage 03: Plan roadmap ring expands & elevates
      planGroup.visible = s.planWeight > 0.01;
      planGroup.scale.setScalar(0.55 + s.planWeight * 0.45);
      planGroup.rotation.y = -elapsed * 0.18;

      // Stage 04: Build 5 modular digital solution slabs assemble radially
      buildGroup.visible = s.buildWeight > 0.01;
      moduleMeshes.forEach((mod, i) => {
        const w = THREE.MathUtils.clamp(s.buildWeight * 1.4 - i * 0.1, 0, 1);
        const ang = (mod.userData.angle as number) + elapsed * 0.12;
        const r = (mod.userData.radius as number) * (0.45 + w * 0.55);
        mod.position.set(
          Math.cos(ang) * r,
          0.35 + Math.sin(elapsed * 0.7 + i) * 0.08 + (1 - w) * -1.4,
          Math.sin(ang) * r
        );
        mod.scale.setScalar(Math.max(0.001, w));
        mod.lookAt(0, mod.position.y, 0);
      });

      // Stage 05: Launch orbital rings ignite
      launchGroup.visible = s.launchWeight > 0.01;
      launchGroup.scale.setScalar(0.5 + s.launchWeight * 0.5);
      orbitRingA.rotation.z = elapsed * 0.32;
      orbitRingB.rotation.z = -elapsed * 0.24;

      // Stage 06: Grow ecosystem satellites expand outward
      satellites.visible = s.growWeight > 0.01;
      if (satellites.visible) {
        const expand = 0.45 + s.growWeight * 0.75;
        for (let i = 0; i < satCount; i++) {
          const seed = satSeeds[i];
          const a = seed.angle + elapsed * seed.speed;
          const r = seed.radius * expand;
          _dummy.position.set(Math.cos(a) * r, seed.yOff + Math.sin(elapsed + i) * 0.12, Math.sin(a) * r);
          _dummy.rotation.set(elapsed * 0.5 + i, elapsed * 0.3, 0);
          _dummy.scale.setScalar(Math.max(0.01, s.growWeight));
          _dummy.updateMatrix();
          satellites.setMatrixAt(i, _dummy.matrix);
        }
        satellites.instanceMatrix.needsUpdate = true;
      }

      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(() => renderFrame(performance.now()));
      } else {
        frameId = window.requestAnimationFrame(renderFrame);
      }
    }

    frameId = window.requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      window.removeEventListener('resize', handleResize);
      window.cancelAnimationFrame(frameId);
      window.clearTimeout(frameId);
      envTex.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line || obj instanceof THREE.InstancedMesh) {
          obj.geometry?.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material?.dispose();
          }
        }
      });
      renderer.dispose();
    };
  }, [progressRef]);

  if (webglFailed) {
    return (
      <div className={`w-full h-full flex items-center justify-center bg-[#070B14] ${className}`}>
        <img
          src="/assets/brand/abraz-mark-dark-v2.png"
          alt="ABRAZ"
          className="w-28 h-28 object-contain opacity-90"
        />
      </div>
    );
  }

  return <div ref={mountRef} className={`w-full h-full ${className}`} />;
};
