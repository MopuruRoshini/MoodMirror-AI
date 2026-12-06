import React, { useMemo, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { Float, MeshDistortMaterial, Sparkles } from "@react-three/drei";
import * as THREE from "three";

const SCULPTURE_META: Record<
  string,
  { sparkleColor: string; lightColor: string; caption: string }
> = {
  Happy: {
    sparkleColor: "#F07848",
    lightColor: "#FF9F68",
    caption: "Floating warm tangerine sphere",
  },
  Sad: {
    sparkleColor: "#6B93B8",
    lightColor: "#9EC0DF",
    caption: "Flowing translucent blue tide",
  },
  Angry: {
    sparkleColor: "#FF725E",
    lightColor: "#FF5E42",
    caption: "Dynamic coral-ember distortion",
  },
  Neutral: {
    sparkleColor: "#244D3B",
    lightColor: "#FFF3E0",
    caption: "Smooth cream-pearl equilibrium",
  },
  Surprised: {
    sparkleColor: "#D8E65B",
    lightColor: "#F07848",
    caption: "Expanding radial bloom",
  },
  Fearful: {
    sparkleColor: "#D98AB5",
    lightColor: "#E5A4C7",
    caption: "Fragmented translucent cluster",
  },
  Disgusted: {
    sparkleColor: "#244D3B",
    lightColor: "#D8E65B",
    caption: "Organic forest moss form",
  },
};

const RADIAL_COLORS = ["#F07848", "#D8E65B", "#D98AB5", "#FF725E", "#244D3B", "#6B93B8"];

const HappySculpture: React.FC = () => {
  const orbitRef = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (orbitRef.current) {
      orbitRef.current.rotation.y = t * 0.55;
      orbitRef.current.rotation.z = Math.sin(t * 0.6) * 0.2;
    }
  });
  return (
    <Float speed={2.1} rotationIntensity={0.4} floatIntensity={0.75}>
      <mesh scale={1.28}>
        <sphereGeometry args={[1, 64, 64]} />
        <MeshDistortMaterial
          color="#F07848"
          emissive="#FF725E"
          emissiveIntensity={0.22}
          roughness={0.22}
          metalness={0.12}
          distort={0.32}
          speed={2.2}
        />
      </mesh>
      <group ref={orbitRef}>
        {[0, 1, 2, 3].map((i) => {
          const angle = (i * Math.PI) / 2;
          return (
            <mesh
              key={i}
              position={[Math.cos(angle) * 1.75, Math.sin(angle * 2) * 0.35, Math.sin(angle) * 1.75]}
            >
              <sphereGeometry args={[0.16, 24, 24]} />
              <meshStandardMaterial color="#D8E65B" roughness={0.25} metalness={0.1} />
            </mesh>
          );
        })}
      </group>
    </Float>
  );
};

const SadSculpture: React.FC = () => {
  const knotRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (knotRef.current) {
      knotRef.current.rotation.x = t * 0.14;
      knotRef.current.rotation.y = t * 0.2;
      knotRef.current.position.y = Math.sin(t * 0.9) * 0.12 - 0.06;
    }
  });
  return (
    <Float speed={1.1} rotationIntensity={0.25} floatIntensity={0.4}>
      <mesh ref={knotRef} scale={0.85}>
        <torusKnotGeometry args={[1, 0.34, 140, 28, 2, 3]} />
        <meshPhysicalMaterial
          color="#6B93B8"
          emissive="#477196"
          emissiveIntensity={0.12}
          roughness={0.08}
          metalness={0.05}
          transmission={0.42}
          transparent
          opacity={0.84}
          clearcoat={1}
          clearcoatRoughness={0.1}
        />
      </mesh>
    </Float>
  );
};

const AngrySculpture: React.FC = () => {
  const coreRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (coreRef.current) {
      coreRef.current.rotation.y = t * 0.65;
      coreRef.current.rotation.z = Math.sin(t * 3.1) * 0.18;
      const pulse = 1.24 + Math.sin(t * 4.5) * 0.05;
      coreRef.current.scale.setScalar(pulse);
    }
  });
  return (
    <mesh ref={coreRef}>
      <icosahedronGeometry args={[1, 4]} />
      <MeshDistortMaterial
        color="#FF725E"
        emissive="#D93D26"
        emissiveIntensity={0.35}
        roughness={0.3}
        metalness={0.28}
        distort={0.55}
        speed={4.5}
      />
    </mesh>
  );
};

const NeutralSculpture: React.FC = () => {
  const ringRef = useRef<THREE.Mesh>(null);
  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (ringRef.current) {
      ringRef.current.rotation.z = t * 0.25;
      ringRef.current.rotation.x = Math.PI / 2.4 + Math.sin(t * 0.5) * 0.06;
    }
  });
  return (
    <Float speed={1.4} rotationIntensity={0.2} floatIntensity={0.38}>
      <mesh scale={1.25}>
        <sphereGeometry args={[1, 64, 64]} />
        <meshPhysicalMaterial
          color="#FFF9F0"
          emissive="#F4EBDD"
          emissiveIntensity={0.18}
          roughness={0.28}
          metalness={0.04}
          clearcoat={0.55}
          clearcoatRoughness={0.25}
        />
      </mesh>
      <mesh ref={ringRef} scale={1.72}>
        <torusGeometry args={[1, 0.032, 24, 96]} />
        <meshStandardMaterial color="#244D3B" roughness={0.35} metalness={0.15} />
      </mesh>
    </Float>
  );
};

const SurprisedSculpture: React.FC = () => {
  const groupRef = useRef<THREE.Group>(null);
  const dirs = useMemo(() => {
    const arr: [number, number, number][] = [];
    const phi = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < 12; i++) {
      const y = 1 - (i / 11) * 2;
      const r = Math.sqrt(1 - y * y);
      const theta = phi * i;
      arr.push([Math.cos(theta) * r, y, Math.sin(theta) * r]);
    }
    return arr;
  }, []);

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (groupRef.current) {
      groupRef.current.rotation.y = t * 0.45;
      groupRef.current.rotation.x = Math.sin(t * 0.5) * 0.25;
      const expand = 1.0 + Math.abs(Math.sin(t * 1.9)) * 0.22;
      groupRef.current.scale.setScalar(expand);
    }
  });

  return (
    <Float speed={2} rotationIntensity={0.35} floatIntensity={0.55}>
      <group ref={groupRef}>
        <mesh scale={0.78}>
          <sphereGeometry args={[1, 48, 48]} />
          <meshStandardMaterial color="#D8E65B" emissive="#F07848" emissiveIntensity={0.2} roughness={0.2} />
        </mesh>
        {dirs.map((d, idx) => (
          <mesh key={idx} position={[d[0] * 1.35, d[1] * 1.35, d[2] * 1.35]}>
            <sphereGeometry args={[0.24, 24, 24]} />
            <meshStandardMaterial
              color={RADIAL_COLORS[idx % RADIAL_COLORS.length]}
              roughness={0.22}
              metalness={0.12}
            />
          </mesh>
        ))}
      </group>
    </Float>
  );
};

const FearfulSculpture: React.FC = () => {
  const shardsRef = useRef<THREE.Group>(null);
  const shards = useMemo(
    () => [
      [0.95, 0.55, 0.25],
      [-0.9, 0.6, -0.3],
      [0.4, -0.9, 0.65],
      [-0.6, -0.75, -0.55],
      [0.85, -0.25, -0.8],
      [-0.85, 0.1, 0.8],
      [0.15, 0.95, -0.45],
      [-0.2, -0.95, 0.3],
    ],
    []
  );

  useFrame(({ clock }) => {
    const t = clock.getElapsedTime();
    if (shardsRef.current) {
      shardsRef.current.rotation.y = t * 0.38;
      shardsRef.current.children.forEach((child, i) => {
        child.rotation.x = t * (0.9 + i * 0.08);
        child.rotation.y = t * (0.7 + i * 0.05);
        const jitter = Math.sin(t * 6 + i * 1.7) * 0.04;
        child.position.set(
          shards[i][0] + jitter,
          shards[i][1] - jitter,
          shards[i][2] + jitter
        );
      });
    }
  });

  return (
    <group ref={shardsRef}>
      <mesh scale={0.55}>
        <octahedronGeometry args={[1, 0]} />
        <meshPhysicalMaterial
          color="#44382F"
          roughness={0.3}
          transparent
          opacity={0.7}
        />
      </mesh>
      {shards.map((pos, idx) => (
        <mesh key={idx} position={pos as [number, number, number]} scale={0.34}>
          <octahedronGeometry args={[1, 0]} />
          <meshPhysicalMaterial
            color={idx % 2 === 0 ? "#D98AB5" : "#9BA8B8"}
            roughness={0.14}
            transmission={0.45}
            transparent
            opacity={0.78}
            clearcoat={1}
          />
        </mesh>
      ))}
    </group>
  );
};

const DisgustedSculpture: React.FC = () => {
  return (
    <Float speed={1.5} rotationIntensity={0.4} floatIntensity={0.5}>
      <mesh scale={[1.32, 1.08, 1.18]}>
        <dodecahedronGeometry args={[1, 4]} />
        <MeshDistortMaterial
          color="#244D3B"
          emissive="#4F7033"
          emissiveIntensity={0.22}
          roughness={0.35}
          metalness={0.12}
          distort={0.42}
          speed={1.7}
        />
      </mesh>
      <mesh position={[0.75, 0.65, 0.5]} scale={0.32}>
        <sphereGeometry args={[1, 32, 32]} />
        <MeshDistortMaterial color="#D8E65B" roughness={0.3} distort={0.28} speed={2} />
      </mesh>
    </Float>
  );
};

const InteractiveMoodStage: React.FC<{ mood: string }> = ({ mood }) => {
  const stageRef = useRef<THREE.Group>(null);
  const targetScale = useRef(0.92);

  useFrame(({ pointer }) => {
    if (!stageRef.current) return;
    // Responsive interactive mouse tracking
    const targetRotY = pointer.x * 0.45;
    const targetRotX = -pointer.y * 0.32;
    stageRef.current.rotation.y = THREE.MathUtils.lerp(stageRef.current.rotation.y, targetRotY, 0.08);
    stageRef.current.rotation.x = THREE.MathUtils.lerp(stageRef.current.rotation.x, targetRotX, 0.08);
    targetScale.current = THREE.MathUtils.lerp(targetScale.current, 1, 0.1);
    stageRef.current.scale.setScalar(targetScale.current);
  });

  // Reset morph scale gently on mood swap
  React.useEffect(() => {
    targetScale.current = 0.84;
  }, [mood]);

  return (
    <group ref={stageRef}>
      {mood === "Happy" && <HappySculpture />}
      {mood === "Sad" && <SadSculpture />}
      {mood === "Angry" && <AngrySculpture />}
      {mood === "Surprised" && <SurprisedSculpture />}
      {mood === "Fearful" && <FearfulSculpture />}
      {mood === "Disgusted" && <DisgustedSculpture />}
      {(mood === "Neutral" || !SCULPTURE_META[mood]) && <NeutralSculpture />}
    </group>
  );
};

interface EmotionOrbCanvasProps {
  mood?: string;
  className?: string;
  showSparkles?: boolean;
  showCaption?: boolean;
}

export const EmotionOrbCanvas: React.FC<EmotionOrbCanvasProps> = ({
  mood = "Neutral",
  className = "w-full h-64",
  showSparkles = true,
  showCaption = false,
}) => {
  const meta = SCULPTURE_META[mood] || SCULPTURE_META.Neutral;

  return (
    <div className={`relative ${className}`}>
      <Canvas camera={{ position: [0, 0, 4.5], fov: 44 }} dpr={[1, 1.75]}>
        <hemisphereLight args={["#FFF9F0", "#CBBBA7", 0.85]} />
        <directionalLight position={[4, 5, 4]} intensity={1.35} color="#FFF4E6" />
        <pointLight position={[-3.5, -2.5, 3]} intensity={1.15} color={meta.lightColor} />
        <pointLight position={[2.5, -3, -2]} intensity={0.7} color="#D8E65B" />

        <InteractiveMoodStage mood={mood} />

        {showSparkles && (
          <Sparkles
            count={36}
            scale={4.4}
            size={2.2}
            speed={0.35}
            opacity={0.55}
            color={meta.sparkleColor}
          />
        )}
      </Canvas>
      {showCaption && (
        <div className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-[#FFF9F0]/85 border border-[#44382F]/10 text-[11px] text-[#44382F]/80 whitespace-nowrap shadow-sm">
          {meta.caption}
        </div>
      )}
    </div>
  );
};
