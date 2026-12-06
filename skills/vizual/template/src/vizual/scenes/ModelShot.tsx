// A 3D model (.glb) inside the video: camera orbit + reveal, lit by the palette.
// .fbx: convert to .glb first (see references/pipeline.md).
import React, { Suspense, useLayoutEffect } from "react";
import { useThree } from "@react-three/fiber";
import { AbsoluteFill, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useGLTF, Center } from "@react-three/drei";
import { EASE } from "../tokens";
import { seg } from "../time";
import { SceneProps } from "./types";

const Model: React.FC<{ src: string }> = ({ src }) => {
  const { scene } = useGLTF(src);
  return <primitive object={scene} />;
};

// The camera is set from time on every frame (the camera prop only applies once).
const CameraRig: React.FC<{ pos: [number, number, number] }> = ({ pos }) => {
  const { camera } = useThree();
  useLayoutEffect(() => {
    camera.position.set(...pos);
    camera.lookAt(0, 0, 0);
  }, [camera, pos]);
  return null;
};

export const ModelShot: React.FC<SceneProps<{ src?: string; orbit?: number; distance?: number }>> = ({ t, dur, accent, src, orbit = 0.6, distance = 5.5 }) => {
  const { width, height } = useVideoConfig();
  const a = -orbit / 2 + orbit * EASE.io(seg(t, 0, dur));
  const reveal = EASE.out(seg(t, 0, 1.2));
  const d = distance * (1.35 - 0.35 * reveal);
  return (
    <AbsoluteFill>
      <ThreeCanvas width={width} height={height} camera={{ fov: 35 }}>
        <CameraRig pos={[Math.sin(a * Math.PI) * d, 0.6, Math.cos(a * Math.PI) * d]} />
        <ambientLight intensity={0.35} />
        <directionalLight position={[3, 4, 5]} intensity={2.2} />
        <pointLight position={[-4, 1, -2]} intensity={40} color={accent} />
        <pointLight position={[4, -1, 2]} intensity={25} color={"#00d2ff"} />
        <Suspense fallback={null}>
          <Center>{src ? <Model src={src} /> : <mesh rotation={[t * 0.4, t * 0.6, 0]}><torusKnotGeometry args={[0.8, 0.28, 220, 32]} /><meshPhysicalMaterial color="#cfd6ff" metalness={0.2} roughness={0.15} transmission={0.6} thickness={1} /></mesh>}</Center>
        </Suspense>
      </ThreeCanvas>
    </AbsoluteFill>
  );
};
