import React, { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { Pause, Play, ChevronDown, ChevronUp } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import {
  REACH_TIMELINE_DURATION,
  getReachTimelineState,
} from '../../utils/motionTimeline';

interface MetricNode {
  id: string;
  labelAr: string;
  labelEn: string;
  value: number;
  color: number;
  hex: string;
}

export const AbrazReachThreeScene: React.FC = () => {
  const { lang, data } = usePlatform();
  const ar = lang === 'ar';

  const containerRef = useRef<HTMLDivElement | null>(null);
  const [playing, setPlaying] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [dockOpen, setDockOpen] = useState(true);
  const [webglFailed, setWebglFailed] = useState(false);

  const playingRef = useRef(playing);
  const elapsedRef = useRef(elapsed);
  playingRef.current = playing;

  // Strictly real verifiable counts from live platform data
  const nodes = useMemo<MetricNode[]>(() => {
    if (!data) return [];
    return [
      {
        id: 'services',
        labelAr: 'الخدمات النشطة',
        labelEn: 'Active Services',
        value: data.services.filter((s) => s.isVisible).length,
        color: 0x3b82f6,
        hex: '#3B82F6',
      },
      {
        id: 'systems',
        labelAr: 'الأنظمة والحلول',
        labelEn: 'Digital Systems',
        value: data.systems.length,
        color: 0x06b6d4,
        hex: '#06B6D4',
      },
      {
        id: 'portfolio',
        labelAr: 'المشاريع الموثقة',
        labelEn: 'Documented Projects',
        value: data.portfolio.length,
        color: 0x6366f1,
        hex: '#6366F1',
      },
      {
        id: 'courses',
        labelAr: 'الدورات التدريبية',
        labelEn: 'Executive Courses',
        value: data.courses.filter((c) => c.approvalStatus === 'approved').length,
        color: 0x10b981,
        hex: '#10B981',
      },
      {
        id: 'team',
        labelAr: 'أعضاء الفريق',
        labelEn: 'Published Team',
        value: data.team.filter((m) => m.status === 'published').length,
        color: 0xf59e0b,
        hex: '#F59E0B',
      },
    ];
  }, [data]);

  const maxVal = useMemo(
    () => Math.max(1, ...nodes.map((n) => n.value)),
    [nodes]
  );

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setPlaying(false);
    }
  }, []);

  useEffect(() => {
    const host = containerRef.current;
    if (!host || nodes.length === 0) return;

    let renderer: THREE.WebGLRenderer | null = null;
    let scene: THREE.Scene | null = null;
    let pmrem: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    let rafId = 0;
    let disposed = false;

    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererString = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '';
    const isSoftwareGl = /SwiftShader|llvmpipe|Software|Subzero/i.test(rendererString);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSoftwareGl ? 1 : 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.domElement.setAttribute('data-testid', 'reach-canvas');
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x070b14);
    scene.fog = new THREE.FogExp2(0x070b14, 0.042);

    pmrem = new THREE.PMREMGenerator(renderer);
    envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envRT.texture;
    scene.environmentIntensity = 0.72;

    const camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 100);
    camera.position.set(0, 5.4, 12.5);
    camera.lookAt(0, 1.0, 0);

    // Three-point executive studio lighting rig
    const hemi = new THREE.HemisphereLight(0xcbe2ff, 0x0b1220, 0.9);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.2);
    keyLight.position.set(8, 12, 8);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x60a5fa, 1.15);
    rimLight.position.set(-9, 6, -7);
    scene.add(rimLight);

    // Architectural base platform (multi-part composite)
    const platformGroup = new THREE.Group();
    const baseMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      metalness: 0.7,
      roughness: 0.28,
    });
    const baseRingMat = new THREE.MeshStandardMaterial({
      color: 0x3b82f6,
      metalness: 0.5,
      roughness: 0.25,
      emissive: 0x1d4ed8,
      emissiveIntensity: 0.35,
    });
    const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 6.2, 0.28, 64), baseMat);
    baseDisc.position.y = -0.14;
    platformGroup.add(baseDisc);

    const outerTrim = new THREE.Mesh(new THREE.TorusGeometry(5.85, 0.035, 16, 96), baseRingMat);
    outerTrim.rotation.x = Math.PI / 2;
    outerTrim.position.y = 0.01;
    platformGroup.add(outerTrim);

    const innerTrim = new THREE.Mesh(
      new THREE.TorusGeometry(3.75, 0.02, 12, 72),
      new THREE.MeshStandardMaterial({
        color: 0x64748b,
        metalness: 0.85,
        roughness: 0.25,
      })
    );
    innerTrim.rotation.x = Math.PI / 2;
    innerTrim.position.y = 0.02;
    platformGroup.add(innerTrim);

    scene.add(platformGroup);

    // Central ABRAZ Core Spire (composite multi-part assembly)
    const coreGroup = new THREE.Group();
    const corePedestal = new THREE.Mesh(
      new THREE.CylinderGeometry(0.95, 1.25, 0.5, 6),
      new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.22 })
    );
    corePedestal.position.y = 0.25;
    coreGroup.add(corePedestal);

    const coreCrystal = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.95, 0),
      new THREE.MeshPhysicalMaterial({
        color: 0x2563eb,
        metalness: 0.25,
        roughness: 0.14,
        clearcoat: 1.0,
        emissive: 0x1d4ed8,
        emissiveIntensity: 0.28,
      })
    );
    coreCrystal.position.y = 2.05;
    coreGroup.add(coreCrystal);

    const orbitRingA = new THREE.Mesh(
      new THREE.TorusGeometry(1.65, 0.03, 16, 80),
      new THREE.MeshStandardMaterial({ color: 0xf5d061, metalness: 0.9, roughness: 0.18 })
    );
    orbitRingA.position.y = 2.05;
    coreGroup.add(orbitRingA);

    const orbitRingB = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.022, 12, 80),
      new THREE.MeshStandardMaterial({ color: 0x60a5fa, metalness: 0.75, roughness: 0.25 })
    );
    orbitRingB.position.y = 2.05;
    orbitRingB.rotation.x = Math.PI / 3;
    coreGroup.add(orbitRingB);

    scene.add(coreGroup);

    // Composite Data Monolith Pillars representing real counts
    const pillarGroups: THREE.Group[] = [];
    const radius = 4.05;
    nodes.forEach((node, idx) => {
      const angle = (idx / nodes.length) * Math.PI * 2 - Math.PI / 2;
      const ratio = Math.max(0.22, node.value / maxVal);
      const height = 0.9 + ratio * 2.8;

      const group = new THREE.Group();
      const x = Math.cos(angle) * radius;
      const z = Math.sin(angle) * radius;
      group.position.set(x, 0, z);

      // Plinth
      const plinth = new THREE.Mesh(
        new THREE.CylinderGeometry(0.62, 0.74, 0.26, 24),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, metalness: 0.8, roughness: 0.3 })
      );
      plinth.position.y = 0.13;
      group.add(plinth);

      // Column shaft
      const shaft = new THREE.Mesh(
        new THREE.CylinderGeometry(0.36, 0.44, height, 6),
        new THREE.MeshPhysicalMaterial({
          color: node.color,
          metalness: 0.35,
          roughness: 0.2,
          clearcoat: 0.85,
          emissive: node.color,
          emissiveIntensity: 0.2,
        })
      );
      shaft.position.y = 0.26 + height / 2;
      group.add(shaft);

      // Top beacon cap
      const cap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.38, 0.18, 12),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          metalness: 0.9,
          roughness: 0.15,
          emissive: node.color,
          emissiveIntensity: 0.35,
        })
      );
      cap.position.y = 0.26 + height + 0.09;
      group.add(cap);

      // Connecting arc beam back to core base
      const beamLen = Math.hypot(x, z) - 1.1;
      const beam = new THREE.Mesh(
        new THREE.BoxGeometry(beamLen, 0.03, 0.06),
        new THREE.MeshStandardMaterial({
          color: node.color,
          emissive: node.color,
          emissiveIntensity: 0.45,
          metalness: 0.5,
          roughness: 0.3,
        })
      );
      beam.position.set(-Math.cos(angle) * (beamLen / 2 + 0.55), 0.12, -Math.sin(angle) * (beamLen / 2 + 0.55));
      beam.rotation.y = -angle;
      group.add(beam);

      scene!.add(group);
      pillarGroups.push(group);
    });

    const resize = () => {
      if (!host || !renderer) return;
      const w = Math.max(300, host.clientWidth);
      const h = Math.max(240, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    let lastNow = performance.now();
    let uiSyncAccum = 0;

    const drawFrame = (tSec: number) => {
      if (!renderer || !scene) return;
      const state = getReachTimelineState(tSec);

      const camDist = 11.4 + Math.sin(state.overallProgress * Math.PI * 2) * 0.65;
      camera.position.set(
        Math.sin(state.orbitAngle) * camDist,
        4.4 + state.cameraElevation * 3.8,
        Math.cos(state.orbitAngle) * camDist
      );
      camera.lookAt(0, 1.35, 0);

      coreCrystal.rotation.y = state.orbitAngle * 1.8;
      coreCrystal.position.y = 2.05 + Math.sin(tSec * 1.4) * 0.12;
      orbitRingA.rotation.z = state.orbitAngle * 2;
      orbitRingA.rotation.x = Math.sin(tSec * 0.7) * 0.35;
      orbitRingB.rotation.y = -state.orbitAngle * 1.4;

      pillarGroups.forEach((grp, idx) => {
        const isActive = idx === state.chapterIndex % pillarGroups.length;
        const targetScale = isActive ? 1.07 : 1.0;
        grp.scale.setScalar(grp.scale.x + (targetScale - grp.scale.x) * 0.1);
      });

      renderer.render(scene, camera);
    };

    const scheduleNext = () => {
      if (disposed) return;
      rafId = window.requestAnimationFrame(tick);
    };

    const tick = (now: number) => {
      if (disposed) return;
      const dt = Math.min(0.1, (now - lastNow) / 1000);
      lastNow = now;

      if (playingRef.current) {
        elapsedRef.current = (elapsedRef.current + dt) % REACH_TIMELINE_DURATION;
        uiSyncAccum += dt;
        if (uiSyncAccum >= 0.12) {
          uiSyncAccum = 0;
          setElapsed(elapsedRef.current);
        }
      }

      drawFrame(elapsedRef.current);

      if (isSoftwareGl && !playingRef.current) {
        return;
      }
      if (isSoftwareGl) {
        setTimeout(scheduleNext, 80);
      } else {
        scheduleNext();
      }
    };

    drawFrame(elapsedRef.current);
    scheduleNext();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(rafId);
      ro.disconnect();
      if (scene) {
        scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            if (Array.isArray(obj.material)) {
              obj.material.forEach((m) => m.dispose());
            } else {
              obj.material?.dispose();
            }
          }
        });
      }
      envRT?.dispose();
      pmrem?.dispose();
      if (renderer) {
        renderer.dispose();
        renderer.domElement.remove();
      }
    };
  }, [nodes, maxVal]);

  const timeline = getReachTimelineState(elapsed);
  const activeNode = nodes[timeline.chapterIndex % Math.max(1, nodes.length)];

  return (
    <section
      data-testid="reach-impact-section"
      className="py-20 bg-[#070B14] text-white overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="text-xs font-semibold uppercase tracking-wider text-blue-400">
              {ar ? 'نطاق الأبرز وتأثيرها' : 'ABRAZ Reach & Ecosystem'}
            </span>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-white">
              {ar ? 'منظومة بيانات حقيقية وموثقة' : 'Verified Platform Architecture'}
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              {ar
                ? 'تصور تفاعلي ثلاثي الأبعاد يعتمد حصرياً على البيانات الفعلية المنشورة في المنصة دون أي أرقام تقديرية.'
                : 'An interactive 3D showcase reflecting only verified, live records currently published across the platform.'}
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-slate-400">
            {elapsed.toFixed(1)}s / {REACH_TIMELINE_DURATION}s
          </div>
        </div>

        {/* Isolated WebGL Viewport (zero backdrop-filter directly over WebGL) */}
        <div className="relative rounded-3xl overflow-hidden border border-white/10 bg-[#070B14] shadow-2xl">
          {webglFailed ? (
            <div className="aspect-[16/9] flex items-center justify-center p-8 text-center text-slate-300 text-sm">
              {ar
                ? 'متصفحك لا يدعم العرض ثلاثي الأبعاد حالياً؛ إليك الإحصاءات الفعلية أدناه.'
                : 'WebGL is unavailable in this browser; verified platform counts are shown below.'}
            </div>
          ) : (
            <div ref={containerRef} className="w-full h-[360px] sm:h-[430px]" />
          )}

          {/* Solid crisp legend row below canvas (never overlaying translucent glass onto WebGL) */}
          <div className="border-t border-white/10 bg-[#0C1220] px-4 sm:px-6 py-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setPlaying((p) => !p)}
                  aria-label={playing ? (ar ? 'إيقاف مؤقت' : 'Pause') : (ar ? 'تشغيل' : 'Play')}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center shrink-0 transition-colors"
                >
                  {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                </button>
                {activeNode && (
                  <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: activeNode.hex }}
                    />
                    <span className="font-semibold text-white truncate">
                      {ar ? activeNode.labelAr : activeNode.labelEn}
                    </span>
                    <span className="font-mono font-bold tabular-nums text-blue-300">
                      {activeNode.value}
                    </span>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setDockOpen((o) => !o)}
                className="inline-flex items-center gap-1 text-xs text-slate-300 hover:text-white transition-colors whitespace-nowrap"
              >
                <span>{dockOpen ? (ar ? 'إخفاء المؤشرات' : 'Hide Metrics') : (ar ? 'عرض المؤشرات' : 'Show Metrics')}</span>
                {dockOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
              </button>
            </div>

            {dockOpen && (
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 pt-1">
                {nodes.map((node, idx) => {
                  const isActive = idx === timeline.chapterIndex % nodes.length;
                  return (
                    <button
                      key={node.id}
                      type="button"
                      onClick={() => {
                        const targetT = (idx / nodes.length) * REACH_TIMELINE_DURATION + 0.1;
                        elapsedRef.current = targetT;
                        setElapsed(targetT);
                        setPlaying(false);
                      }}
                      className={`p-3 rounded-2xl border text-start transition-colors ${
                        isActive
                          ? 'bg-white/10 border-blue-400/50'
                          : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07]'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-[11px] text-slate-300">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: node.hex }}
                        />
                        <span className="truncate">{ar ? node.labelAr : node.labelEn}</span>
                      </div>
                      <div className="mt-1 font-display text-2xl font-bold tabular-nums text-white">
                        {node.value}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
