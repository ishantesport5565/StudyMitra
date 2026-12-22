"use client";

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, OrbitControls, RoundedBox, Sparkles, Torus } from "@react-three/drei";
import type * as THREE from "three";

interface SceneProps {
  isDark: boolean;
  autoRotate: boolean;
}

function KnowledgeCore({ isDark }: { isDark: boolean }) {
  const crystalRef = useRef<THREE.Mesh>(null);
  const ring1Ref = useRef<THREE.Mesh>(null);
  const ring2Ref = useRef<THREE.Mesh>(null);
  const orbitGroupRef = useRef<THREE.Group>(null);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    if (crystalRef.current) {
      crystalRef.current.rotation.y += dt * 0.55;
    }
    if (ring1Ref.current) {
      ring1Ref.current.rotation.z += dt * 0.25;
    }
    if (ring2Ref.current) {
      ring2Ref.current.rotation.z -= dt * 0.2;
    }
    if (orbitGroupRef.current) {
      orbitGroupRef.current.rotation.y += dt * 0.35;
    }
  });

  const primaryGlow = isDark ? "#38bdf8" : "#0ea5e9";
  const emeraldAccent = isDark ? "#34d399" : "#10b981";
  const cobaltAccent = isDark ? "#60a5fa" : "#2563eb";
  const amberAccent = isDark ? "#fbbf24" : "#f59e0b";
  const pageColor = isDark ? "#e2e8f0" : "#ffffff";
  const coverColor = isDark ? "#0f172a" : "#1e3a8a";

  return (
    <group position={[0, -0.15, 0]}>
      {/* Floating Open 3D Textbook */}
      <Float speed={1.8} rotationIntensity={0.22} floatIntensity={0.35}>
        <group position={[0, -0.55, 0]} rotation={[0.28, -0.18, 0]}>
          {/* Spine */}
          <RoundedBox args={[0.24, 0.16, 1.85]} radius={0.05} position={[0, -0.05, 0]}>
            <meshStandardMaterial color={primaryGlow} metalness={0.45} roughness={0.25} />
          </RoundedBox>

          {/* Left Cover + Pages */}
          <group position={[-0.78, 0.05, 0]} rotation={[0, 0, -0.18]}>
            <RoundedBox args={[1.42, 0.08, 1.82]} radius={0.03} position={[0, -0.04, 0]}>
              <meshStandardMaterial color={coverColor} metalness={0.35} roughness={0.35} />
            </RoundedBox>
            <RoundedBox args={[1.34, 0.09, 1.72]} radius={0.02} position={[0.02, 0.04, 0]}>
              <meshStandardMaterial color={pageColor} roughness={0.55} />
            </RoundedBox>
            {/* Accent text lines on left page */}
            <RoundedBox args={[0.85, 0.02, 0.09]} radius={0.01} position={[0, 0.1, -0.42]}>
              <meshStandardMaterial color={cobaltAccent} emissive={cobaltAccent} emissiveIntensity={0.25} />
            </RoundedBox>
            <RoundedBox args={[0.96, 0.02, 0.07]} radius={0.01} position={[0.04, 0.1, -0.14]}>
              <meshStandardMaterial color={primaryGlow} />
            </RoundedBox>
            <RoundedBox args={[0.72, 0.02, 0.07]} radius={0.01} position={[-0.08, 0.1, 0.12]}>
              <meshStandardMaterial color={emeraldAccent} />
            </RoundedBox>
          </group>

          {/* Right Cover + Pages */}
          <group position={[0.78, 0.05, 0]} rotation={[0, 0, 0.18]}>
            <RoundedBox args={[1.42, 0.08, 1.82]} radius={0.03} position={[0, -0.04, 0]}>
              <meshStandardMaterial color={coverColor} metalness={0.35} roughness={0.35} />
            </RoundedBox>
            <RoundedBox args={[1.34, 0.09, 1.72]} radius={0.02} position={[-0.02, 0.04, 0]}>
              <meshStandardMaterial color={pageColor} roughness={0.55} />
            </RoundedBox>
            {/* Mini glowing chart bars on right page */}
            <RoundedBox args={[0.16, 0.03, 0.45]} radius={0.01} position={[-0.28, 0.1, 0.15]}>
              <meshStandardMaterial color={primaryGlow} emissive={primaryGlow} emissiveIntensity={0.3} />
            </RoundedBox>
            <RoundedBox args={[0.16, 0.03, 0.72]} radius={0.01} position={[0, 0.1, 0.02]}>
              <meshStandardMaterial color={emeraldAccent} emissive={emeraldAccent} emissiveIntensity={0.3} />
            </RoundedBox>
            <RoundedBox args={[0.16, 0.03, 0.92]} radius={0.01} position={[0.28, 0.1, -0.08]}>
              <meshStandardMaterial color={cobaltAccent} emissive={cobaltAccent} emissiveIntensity={0.3} />
            </RoundedBox>
          </group>
        </group>

        {/* Central Glowing Knowledge Prism / Crystal */}
        <mesh ref={crystalRef} position={[0, 0.62, 0]} scale={[0.85, 1.08, 0.85]}>
          <octahedronGeometry args={[0.78, 0]} />
          <meshPhysicalMaterial
            color={primaryGlow}
            emissive={cobaltAccent}
            emissiveIntensity={isDark ? 0.45 : 0.25}
            roughness={0.12}
            metalness={0.18}
            transmission={0.55}
            thickness={0.9}
            ior={1.45}
            clearcoat={1}
          />
        </mesh>
      </Float>

      {/* Orbital Rings */}
      <Torus
        ref={ring1Ref}
        args={[1.82, 0.016, 12, 72]}
        position={[0, 0.42, 0]}
        rotation={[1.22, 0.32, 0]}
      >
        <meshStandardMaterial
          color={primaryGlow}
          emissive={primaryGlow}
          emissiveIntensity={isDark ? 0.75 : 0.35}
        />
      </Torus>

      <Torus
        ref={ring2Ref}
        args={[2.22, 0.012, 12, 72]}
        position={[0, 0.42, 0]}
        rotation={[1.38, -0.45, 0.2]}
      >
        <meshStandardMaterial
          color={emeraldAccent}
          emissive={emeraldAccent}
          emissiveIntensity={isDark ? 0.65 : 0.3}
        />
      </Torus>

      {/* Orbiting Quiz Spheres, Crystals & Trophy Orbs */}
      <group ref={orbitGroupRef} position={[0, 0.42, 0]}>
        <Float speed={2.2} floatIntensity={0.3}>
          <mesh position={[1.85, 0.35, 0.25]}>
            <sphereGeometry args={[0.24, 24, 24]} />
            <meshPhysicalMaterial
              color={cobaltAccent}
              emissive={primaryGlow}
              emissiveIntensity={0.35}
              roughness={0.18}
              metalness={0.35}
              clearcoat={0.9}
            />
          </mesh>
        </Float>

        <Float speed={2.4} floatIntensity={0.35}>
          <mesh position={[-1.78, 0.25, -0.35]} rotation={[0.4, 0.5, 0.2]}>
            <icosahedronGeometry args={[0.26, 0]} />
            <meshPhysicalMaterial
              color={emeraldAccent}
              emissive={emeraldAccent}
              emissiveIntensity={0.4}
              roughness={0.15}
              metalness={0.3}
              clearcoat={0.9}
            />
          </mesh>
        </Float>

        <Float speed={2.0} floatIntensity={0.28}>
          <mesh position={[0.45, 0.95, -1.75]} rotation={[0.2, 0.4, 0]}>
            <dodecahedronGeometry args={[0.23, 0]} />
            <meshStandardMaterial
              color={amberAccent}
              emissive={amberAccent}
              emissiveIntensity={0.4}
              metalness={0.65}
              roughness={0.22}
            />
          </mesh>
        </Float>

        <Float speed={2.6} floatIntensity={0.25}>
          <mesh position={[-0.65, -0.25, 1.85]}>
            <sphereGeometry args={[0.17, 20, 20]} />
            <meshStandardMaterial
              color={primaryGlow}
              emissive={primaryGlow}
              emissiveIntensity={0.5}
              metalness={0.4}
              roughness={0.2}
            />
          </mesh>
        </Float>
      </group>

      <Sparkles
        count={28}
        scale={[5.2, 3.4, 4.4]}
        size={isDark ? 2.4 : 1.7}
        speed={0.35}
        color={isDark ? "#38bdf8" : "#0ea5e9"}
      />
    </group>
  );
}

export default function StudyStudioScene3D({ isDark, autoRotate }: SceneProps) {
  const cameraConfig = useMemo(
    () => ({ position: [0, 0.85, 5.1] as [number, number, number], fov: 42 }),
    []
  );

  return (
    <Canvas
      dpr={[1, 1.5]}
      camera={cameraConfig}
      gl={{ antialias: true, alpha: true, powerPreference: "high-performance" }}
      className="h-full w-full touch-pan-y"
    >
      <ambientLight intensity={isDark ? 0.65 : 1.05} />
      <directionalLight position={[4, 6, 5]} intensity={isDark ? 1.8 : 2.1} color="#ffffff" />
      <pointLight position={[-4, 2, 3]} intensity={isDark ? 2.4 : 1.5} color="#38bdf8" />
      <pointLight position={[3, -2, -3]} intensity={isDark ? 2.0 : 1.2} color="#34d399" />

      <KnowledgeCore isDark={isDark} />

      <OrbitControls
        enableZoom={false}
        enablePan={false}
        autoRotate={autoRotate}
        autoRotateSpeed={1.35}
        minPolarAngle={Math.PI / 3.2}
        maxPolarAngle={Math.PI / 1.85}
      />
    </Canvas>
  );
}
