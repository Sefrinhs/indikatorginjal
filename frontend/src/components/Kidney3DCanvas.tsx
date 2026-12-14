"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { OrbitControls, Sparkles, Float } from "@react-three/drei";
import * as THREE from "three";
import {
  Activity,
  Eye,
  Layers,
  RotateCcw,
  Sparkles as SparklesIcon,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";

export interface AnatomyZone {
  id: string;
  name: string;
  subtitle: string;
  position: [number, number, number];
  color: string;
  biomarkers: string[];
  clinicalNote: string;
}

const ANATOMY_ZONES: AnatomyZone[] = [
  {
    id: "cortex",
    name: "Korteks Ginjal & Glomerulus",
    subtitle: "Saringan Utama Ginjal",
    position: [0.85, 0.88, 0.42],
    color: "#0284c7",
    biomarkers: ["Albumin Serum", "Ureum Darah (BUN)", "Tekanan Sistolik"],
    clinicalNote:
      "Berisi sekitar 1 juta unit penyaring halus (nefron). Tekanan darah tinggi dan diabetes dapat merusak saringan ini, sehingga albumin darah turun dan ureum meningkat.",
  },
  {
    id: "medulla",
    name: "Medula Ginjal & Piramida",
    subtitle: "Pengatur Garam & Asam-Basa",
    position: [0.18, 0.05, 0.48],
    color: "#0d9488",
    biomarkers: ["Bikarbonat (CO₂)", "Fosfor", "Kalsium", "Asam Urat"],
    clinicalNote:
      "Bagian dalam ginjal yang mengatur keseimbangan cairan, mineral fosfor, kalsium, serta kadar keasaman darah (bikarbonat).",
  },
  {
    id: "vascular",
    name: "Pembuluh Darah Ginjal",
    subtitle: "Aliran Darah ke Ginjal",
    position: [-0.88, 0.22, 0.25],
    color: "#0369a1",
    biomarkers: ["Tekanan Sistolik", "Tekanan Diastolik", "Diabetes", "Merokok"],
    clinicalNote:
      "Menerima sekitar 20% aliran darah jantung setiap menit. Kebiasaan merokok, gula darah tinggi, dan hipertensi membuat pembuluh darah ginjal menyempit.",
  },
  {
    id: "pelvis",
    name: "Pelvis Ginjal & Saluran Kemih",
    subtitle: "Penampung & Pembuangan Urine",
    position: [-0.52, -0.58, 0.12],
    color: "#2563eb",
    biomarkers: ["Asam Urat", "Ureum Darah (BUN)", "Usia"],
    clinicalNote:
      "Menampung hasil saringan urine sebelum dialirkan ke kandung kemih. Penumpukan asam urat dan ureum menandakan pembuangan limbah tubuh kurang optimal.",
  },
];

function createBeanGeometry(): THREE.BufferGeometry {
  const geom = new THREE.SphereGeometry(1.15, 72, 72);
  const pos = geom.attributes.position;
  const v = new THREE.Vector3();

  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    // Elongate vertically into kidney aspect ratio
    v.y *= 1.52;
    v.z *= 0.68;

    // Curve top and bottom poles slightly inward toward medial hilum (-x)
    const yNorm = v.y / 1.75;
    const poleCurve = -0.28 * (yNorm * yNorm);
    v.x += poleCurve;

    // Carve concave hilum indentation on medial side (x < 0, near y = 0)
    if (v.x < 0.15) {
      const hilumMask = Math.exp(-(v.y * v.y) * 2.1) * Math.max(0, -v.x + 0.15);
      v.x += hilumMask * 0.56;
    }

    // Gentle organic lobe undulation
    const lobe = 1 + 0.03 * Math.sin(v.y * 3.1) * Math.cos(v.z * 2.4);
    v.multiplyScalar(lobe);

    pos.setXYZ(i, v.x, v.y, v.z);
  }

  geom.computeVertexNormals();
  return geom;
}

function FlowParticles({
  curve,
  color,
  count = 14,
  speed = 0.28,
}: {
  curve: THREE.CatmullRomCurve3;
  color: string;
  count?: number;
  speed?: number;
}) {
  const meshRefs = useRef<(THREE.Mesh | null)[]>([]);

  useFrame(({ clock }) => {
    const tBase = clock.getElapsedTime() * speed;
    for (let i = 0; i < count; i++) {
      const mesh = meshRefs.current[i];
      if (!mesh) continue;
      const u = (tBase + i / count) % 1;
      const pt = curve.getPointAt(u);
      mesh.position.copy(pt);
    }
  });

  return (
    <group>
      {Array.from({ length: count }).map((_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            meshRefs.current[i] = el;
          }}
        >
          <sphereGeometry args={[0.032, 10, 10]} />
          <meshBasicMaterial color={color} />
        </mesh>
      ))}
    </group>
  );
}

function KidneyMesh({
  selectedZone,
  xrayMode,
  wireframeOverlay,
  autoRotate,
  onProjectPin,
}: {
  selectedZone: AnatomyZone;
  xrayMode: boolean;
  wireframeOverlay: boolean;
  autoRotate: boolean;
  onProjectPin: (
    idx: number,
    visible: boolean,
    x: number,
    y: number,
    scale: number
  ) => void;
}) {
  const rootRef = useRef<THREE.Group | null>(null);
  const pinAnchorRefs = useRef<(THREE.Group | null)[]>([]);
  const projVec = useMemo(() => new THREE.Vector3(), []);
  const camDirVec = useMemo(() => new THREE.Vector3(), []);
  const deltaVec = useMemo(() => new THREE.Vector3(), []);
  const kidneyGeom = useMemo(() => createBeanGeometry(), []);

  const { arteryCurve, veinCurve, ureterCurve, arteryGeom, veinGeom, ureterGeom } =
    useMemo(() => {
      const aCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.95, 0.32, 0.14),
        new THREE.Vector3(-1.18, 0.25, 0.12),
        new THREE.Vector3(-0.48, 0.16, 0.06),
        new THREE.Vector3(-0.08, 0.34, 0.0),
      ]);
      const vCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-1.95, -0.06, -0.14),
        new THREE.Vector3(-1.15, -0.04, -0.12),
        new THREE.Vector3(-0.45, -0.02, -0.06),
        new THREE.Vector3(-0.05, -0.22, -0.02),
      ]);
      const uCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.22, -0.08, 0.02),
        new THREE.Vector3(-0.52, -0.52, 0.04),
        new THREE.Vector3(-0.76, -1.35, 0.08),
        new THREE.Vector3(-0.84, -2.18, 0.05),
      ]);

      return {
        arteryCurve: aCurve,
        veinCurve: vCurve,
        ureterCurve: uCurve,
        arteryGeom: new THREE.TubeGeometry(aCurve, 36, 0.095, 16, false),
        veinGeom: new THREE.TubeGeometry(vCurve, 36, 0.11, 16, false),
        ureterGeom: new THREE.TubeGeometry(uCurve, 40, 0.085, 16, false),
      };
    }, []);

  const pyramidPositions = useMemo(
    () => [
      { pos: [0.36, 0.96, 0.02] as [number, number, number], rot: [0, 0, -2.3] as [number, number, number] },
      { pos: [0.56, 0.62, 0.05] as [number, number, number], rot: [0, 0, -1.9] as [number, number, number] },
      { pos: [0.64, 0.22, -0.02] as [number, number, number], rot: [0, 0, -1.6] as [number, number, number] },
      { pos: [0.62, -0.22, 0.04] as [number, number, number], rot: [0, 0, -1.3] as [number, number, number] },
      { pos: [0.52, -0.64, -0.04] as [number, number, number], rot: [0, 0, -0.9] as [number, number, number] },
      { pos: [0.32, -0.98, 0.02] as [number, number, number], rot: [0, 0, -0.5] as [number, number, number] },
    ],
    []
  );

  useFrame(({ camera, size }, delta) => {
    if (rootRef.current) {
      if (autoRotate) {
        rootRef.current.rotation.y += delta * 0.22;
      }
      rootRef.current.updateWorldMatrix(true, true);
      camera.updateMatrixWorld();
      camera.getWorldDirection(camDirVec);

      const isPerspective = camera instanceof THREE.PerspectiveCamera;
      const tanHalfFov = isPerspective
        ? Math.tan((camera.fov * Math.PI) / 360)
        : 1;

      for (let i = 0; i < ANATOMY_ZONES.length; i++) {
        const anchor = pinAnchorRefs.current[i];
        if (!anchor) continue;

        projVec.setFromMatrixPosition(anchor.matrixWorld);
        deltaVec.copy(projVec).sub(camera.position);
        const behind = deltaVec.angleTo(camDirVec) > Math.PI / 2;

        if (behind) {
          onProjectPin(i, false, 0, 0, 1);
          continue;
        }

        const dist = projVec.distanceTo(camera.position);
        const scale = isPerspective
          ? Math.min(1.45, Math.max(0.7, 6.5 / (2 * tanHalfFov * dist)))
          : 1;

        projVec.project(camera);
        const x = (projVec.x * 0.5 + 0.5) * size.width;
        const y = (-projVec.y * 0.5 + 0.5) * size.height;

        onProjectPin(i, true, x, y, scale);
      }
    }
  });

  return (
    <Float speed={1.5} rotationIntensity={0.08} floatIntensity={0.22}>
      <group ref={rootRef} position={[0, 0.1, 0]}>
        {/* Outer Renal Cortex */}
        <mesh geometry={kidneyGeom}>
          <meshPhysicalMaterial
            color={xrayMode ? "#0284c7" : "#0369a1"}
            emissive="#0ea5e9"
            emissiveIntensity={xrayMode ? 0.18 : 0.12}
            roughness={0.22}
            metalness={0.08}
            transmission={xrayMode ? 0.72 : 0.32}
            thickness={1.1}
            transparent
            opacity={xrayMode ? 0.38 : 0.88}
          />
        </mesh>

        {/* Frosted Wireframe Shell */}
        {wireframeOverlay && (
          <mesh geometry={kidneyGeom} scale={1.018}>
            <meshBasicMaterial
              color="#0284c7"
              wireframe
              transparent
              opacity={0.22}
            />
          </mesh>
        )}

        {/* Inner Renal Pyramids (Medulla) */}
        {pyramidPositions.map((p, idx) => (
          <mesh key={idx} position={p.pos} rotation={p.rot}>
            <coneGeometry args={[0.21, 0.44, 18]} />
            <meshStandardMaterial
              color={selectedZone.id === "medulla" ? "#2dd4bf" : "#0f766e"}
              emissive={selectedZone.id === "medulla" ? "#14b8a6" : "#0d9488"}
              emissiveIntensity={selectedZone.id === "medulla" ? 1.15 : 0.55}
              roughness={0.35}
              transparent
              opacity={0.92}
            />
          </mesh>
        ))}

        {/* Renal Pelvis Core */}
        <mesh position={[-0.22, 0.0, 0]} scale={[0.9, 1.35, 0.65]}>
          <sphereGeometry args={[0.34, 28, 28]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#0284c7"
            emissiveIntensity={selectedZone.id === "pelvis" ? 1.2 : 0.6}
            roughness={0.3}
          />
        </mesh>

        {/* Renal Artery + Flow */}
        <mesh geometry={arteryGeom}>
          <meshStandardMaterial
            color="#f43f5e"
            emissive="#e11d48"
            emissiveIntensity={selectedZone.id === "vascular" ? 1.15 : 0.55}
            roughness={0.28}
          />
        </mesh>
        <FlowParticles curve={arteryCurve} color="#fda4af" count={12} speed={0.34} />

        {/* Renal Vein + Flow */}
        <mesh geometry={veinGeom}>
          <meshStandardMaterial
            color="#3b82f6"
            emissive="#2563eb"
            emissiveIntensity={selectedZone.id === "vascular" ? 1.1 : 0.5}
            roughness={0.28}
          />
        </mesh>
        <FlowParticles curve={veinCurve} color="#7dd3fc" count={10} speed={0.26} />

        {/* Ureter + Filtrate Flow */}
        <mesh geometry={ureterGeom}>
          <meshStandardMaterial
            color="#2dd4bf"
            emissive="#0ea5e9"
            emissiveIntensity={selectedZone.id === "pelvis" ? 1.05 : 0.45}
            roughness={0.3}
            transparent
            opacity={0.9}
          />
        </mesh>
        <FlowParticles curve={ureterCurve} color="#99f6e4" count={10} speed={0.22} />

        {/* Adrenal Gland Cap */}
        <mesh position={[0.18, 1.66, 0.0]} rotation={[0.1, 0.2, -0.25]} scale={[1.15, 0.52, 0.72]}>
          <dodecahedronGeometry args={[0.36, 1]} />
          <meshStandardMaterial
            color="#0e7490"
            emissive="#06b6d4"
            emissiveIntensity={0.25}
            roughness={0.5}
            transparent
            opacity={0.85}
          />
        </mesh>

        {/* 3D Anchor Points for Interactive Anatomical Pins (projected to React overlay) */}
        {ANATOMY_ZONES.map((zone, idx) => (
          <group
            key={zone.id}
            position={zone.position}
            ref={(el) => {
              pinAnchorRefs.current[idx] = el;
            }}
          />
        ))}
      </group>
    </Float>
  );
}

export default function Kidney3DCanvas() {
  const [selectedZone, setSelectedZone] = useState<AnatomyZone>(ANATOMY_ZONES[0]);
  const [xrayMode, setXrayMode] = useState(true);
  const [wireframeOverlay, setWireframeOverlay] = useState(true);
  const [autoRotate, setAutoRotate] = useState(true);
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const pinDomRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const handleProjectPin = useCallback(
    (idx: number, visible: boolean, x: number, y: number, scale: number) => {
      const btn = pinDomRefs.current[idx];
      if (!btn) return;
      if (!visible) {
        btn.style.setProperty("opacity", "0");
        btn.style.setProperty("pointer-events", "none");
        return;
      }
      btn.style.setProperty("opacity", "1");
      btn.style.setProperty("pointer-events", "auto");
      btn.style.setProperty(
        "transform",
        `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)})`
      );
    },
    []
  );

  const handleZoom = (factor: number) => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    const cam = ctrl.object;
    const dir = new THREE.Vector3().subVectors(cam.position, ctrl.target);
    dir.multiplyScalar(factor);
    const dist = dir.length();
    if (dist >= 3.2 && dist <= 9.5) {
      cam.position.copy(ctrl.target).add(dir);
      ctrl.update();
    }
  };

  const handleReset = () => {
    const ctrl = controlsRef.current;
    if (!ctrl) return;
    ctrl.object.position.set(0.3, 0.35, 5.4);
    ctrl.target.set(0, 0, 0);
    ctrl.update();
  };

  return (
    <div className="relative flex flex-col gap-4">
      <div className="glass-panel relative h-[420px] w-full overflow-hidden rounded-3xl sm:h-[490px]">
        {/* Top HUD Bar */}
        <div className="pointer-events-none absolute left-4 right-4 top-4 z-10 flex flex-wrap items-center justify-between gap-2">
          <div className="pointer-events-auto flex items-center gap-2 rounded-full border border-sky-200/90 bg-white/75 backdrop-blur-xl px-3.5 py-1.5 shadow-2xs">
            <Activity className="h-4 w-4 text-[#0284c7]" />
            <span className="text-xs font-semibold text-slate-800">
              Atlas Ginjal 3D Interaktif
            </span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setXrayMode((v) => !v)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                xrayMode
                  ? "border-[#0284c7] bg-[#0284c7] text-white shadow-xs"
                  : "border-sky-200/90 bg-white/75 backdrop-blur-xl text-slate-700 hover:border-[#0284c7]/50 hover:text-slate-950"
              }`}
              title="Aktifkan/Matikan Tampilan Transparan"
            >
              <Eye className="h-4 w-4" />
              <span>Tembus</span>
            </button>
            <button
              type="button"
              onClick={() => setWireframeOverlay((v) => !v)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                wireframeOverlay
                  ? "border-teal-600 bg-teal-600 text-white shadow-xs"
                  : "border-sky-200/90 bg-white/75 backdrop-blur-xl text-slate-700 hover:border-teal-600/50 hover:text-slate-950"
              }`}
              title="Aktifkan/Matikan Garis Rangka 3D"
            >
              <Layers className="h-4 w-4" />
              <span className="hidden sm:inline">Rangka</span>
            </button>
            <button
              type="button"
              onClick={() => setAutoRotate((v) => !v)}
              className={`flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors ${
                autoRotate
                  ? "border-[#0284c7] bg-[#0284c7] text-white shadow-xs"
                  : "border-sky-200/90 bg-white/75 backdrop-blur-xl text-slate-700 hover:border-[#0284c7]/50 hover:text-slate-950"
              }`}
              title="Aktifkan/Matikan Putaran Otomatis"
            >
              <SparklesIcon className="h-4 w-4" />
              <span className="hidden sm:inline">Putar</span>
            </button>
          </div>
        </div>

        {/* Zoom / Reset Controls */}
        <div className="absolute bottom-4 right-4 z-10 flex items-center gap-2">
          <button
            type="button"
            onClick={() => handleZoom(0.84)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/90 bg-white/75 backdrop-blur-xl text-slate-800 shadow-2xs hover:border-[#0284c7]/50 hover:bg-white"
            aria-label="Perbesar tampilan 3D"
          >
            <ZoomIn className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => handleZoom(1.18)}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/90 bg-white/75 backdrop-blur-xl text-slate-800 shadow-2xs hover:border-[#0284c7]/50 hover:bg-white"
            aria-label="Perkecil tampilan 3D"
          >
            <ZoomOut className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-sky-200/90 bg-white/75 backdrop-blur-xl text-slate-800 shadow-2xs hover:border-[#0284c7]/50 hover:bg-white"
            aria-label="Kembalikan posisi kamera"
          >
            <RotateCcw className="h-5 w-5" />
          </button>
        </div>

        <Canvas camera={{ position: [0.3, 0.35, 5.4], fov: 40 }} dpr={[1, 2]}>
          <color attach="background" args={["#E2F0FE"]} />
          <ambientLight intensity={1.35} />
          <directionalLight position={[5, 6, 5]} intensity={1.8} color="#ffffff" />
          <pointLight position={[5, 4, 5]} intensity={1.6} color="#38bdf8" />
          <pointLight position={[-5, -3, 3]} intensity={1.2} color="#14b8a6" />
          <pointLight position={[0, 4, -4]} intensity={1.0} color="#60a5fa" />

          <Sparkles
            count={40}
            scale={6.5}
            size={1.6}
            speed={0.35}
            opacity={0.35}
            color="#0284c7"
          />

          <KidneyMesh
            selectedZone={selectedZone}
            xrayMode={xrayMode}
            wireframeOverlay={wireframeOverlay}
            autoRotate={autoRotate}
            onProjectPin={handleProjectPin}
          />

          <OrbitControls
            ref={controlsRef}
            enablePan={false}
            minDistance={3.2}
            maxDistance={9.2}
            dampingFactor={0.07}
            enableDamping
          />
        </Canvas>

        {/* React-managed 3D-Projected Anatomical Pin Overlay (avoids @react-three/drei Html createRoot Activity unmount bug) */}
        <div className="pointer-events-none absolute inset-0 z-[5] overflow-hidden">
          {ANATOMY_ZONES.map((zone, idx) => {
            const isSelected = selectedZone.id === zone.id;
            return (
              <button
                key={zone.id}
                ref={(el) => {
                  pinDomRefs.current[idx] = el;
                }}
                type="button"
                onClick={() => setSelectedZone(zone)}
                style={{ opacity: 0, left: 0, top: 0 }}
                className={`group absolute flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold whitespace-nowrap backdrop-blur-xl shadow-md transition-colors duration-150 ${
                  isSelected
                    ? "border-[#0284c7] bg-[#0284c7] text-white"
                    : "border-sky-200 bg-white/85 text-slate-900 hover:border-[#0284c7]/50 hover:bg-white"
                }`}
              >
                <span
                  className="h-2.5 w-2.5 rounded-full border border-white/80"
                  style={{ backgroundColor: isSelected ? "#ffffff" : zone.color }}
                />
                <span>{zone.name.split(" & ")[0]}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Selected Anatomy Zone Detail Card */}
      <div className="glass-panel rounded-2xl p-5 transition-colors">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="h-3 w-3 rounded-full"
              style={{ backgroundColor: selectedZone.color }}
            />
            <h3 className="text-base font-bold text-slate-900">
              {selectedZone.name}
            </h3>
            <span className="rounded-full border border-sky-200 bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-[#0284c7]">
              {selectedZone.subtitle}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {ANATOMY_ZONES.map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => setSelectedZone(z)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  selectedZone.id === z.id
                    ? "border border-[#0284c7] bg-[#0284c7] text-white"
                    : "border border-sky-200/80 bg-white/75 text-slate-700 hover:border-[#0284c7]/50 hover:text-slate-950"
                }`}
              >
                {z.name.split(" & ")[0].replace(" Ginjal", "")}
              </button>
            ))}
          </div>
        </div>

        <p className="mt-2.5 text-sm leading-relaxed text-slate-700">
          {selectedZone.clinicalNote}
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="text-xs font-medium text-slate-500">
            Data terkait (edukasi fisiologi umum):
          </span>
          {selectedZone.biomarkers.map((bm) => (
            <span
              key={bm}
              className="rounded-full border border-sky-200 bg-white/80 px-2.5 py-0.5 text-xs font-semibold text-sky-900"
            >
              {bm}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
