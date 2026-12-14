import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LabTelemetryReadout, NeonDriveCharacterRig } from './NeonDriveCharacterRig';
import { LabRigControlState } from './labTypes';

interface CharacterLabViewportProps {
  rigState: LabRigControlState;
  resetCameraSignal: number;
  onElbowReadout?: (readout: LabTelemetryReadout) => void;
}

export const CharacterLabViewport: React.FC<CharacterLabViewportProps> = ({
  rigState,
  resetCameraSignal,
  onElbowReadout,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const rigStateRef = useRef<LabRigControlState>(rigState);
  rigStateRef.current = rigState;

  const onElbowReadoutRef = useRef(onElbowReadout);
  onElbowReadoutRef.current = onElbowReadout;

  const resetCameraFnRef = useRef<(() => void) | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    if (resetCameraSignal > 0) {
      resetCameraFnRef.current?.();
    }
  }, [resetCameraSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    let isSoftwareGl = false;
    try {
      const probeCanvas = document.createElement('canvas');
      const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
      if (gl) {
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        const rendererStr = dbg ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '') : '';
        isSoftwareGl = /SwiftShader|llvmpipe|Software Rasterizer/i.test(rendererStr);
      }
    } catch {
      isSoftwareGl = false;
    }

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setContextLost(true);
    };
    const onContextRestored = () => {
      setContextLost(false);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', onContextRestored);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x060913);
    scene.fog = new THREE.Fog(0x060913, 6.5, 16);

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmremGenerator.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmremGenerator.dispose();

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
    camera.position.set(1.45, 1.48, 2.55);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.target.set(0, 1.06, 0);
    controls.minDistance = 0.85;
    controls.maxDistance = 5.4;
    controls.maxPolarAngle = Math.PI * 0.495;
    controls.minPolarAngle = 0.12;
    controls.update();

    resetCameraFnRef.current = () => {
      camera.position.set(1.45, 1.48, 2.55);
      controls.target.set(0, 1.06, 0);
      controls.update();
    };

    const hemiFill = new THREE.HemisphereLight(0xa5d8ff, 0x0b1020, 0.85);
    scene.add(hemiFill);

    const keyLight = new THREE.DirectionalLight(0xfff1dc, 2.1);
    keyLight.position.set(2.4, 4.2, 3.1);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(isSoftwareGl ? 512 : 1024, isSoftwareGl ? 512 : 1024);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 12;
    keyLight.shadow.camera.left = -2;
    keyLight.shadow.camera.right = 2;
    keyLight.shadow.camera.top = 2.4;
    keyLight.shadow.camera.bottom = -1.2;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x22d3ee, 1.55);
    rimLight.position.set(-2.6, 2.5, -2.8);
    scene.add(rimLight);

    const floorGeo = new THREE.CircleGeometry(4.5, 48);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b101d,
      roughness: 0.84,
      metalness: 0.18,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.rotation.x = -Math.PI * 0.5;
    floorMesh.receiveShadow = true;
    scene.add(floorMesh);

    const gridHelper = new THREE.GridHelper(6.0, 16, 0x164e63, 0x0f172a);
    gridHelper.position.y = 0.002;
    scene.add(gridHelper);

    const ringGeo = new THREE.RingGeometry(0.95, 0.975, 64);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.35,
      side: THREE.DoubleSide,
    });
    const studioRing = new THREE.Mesh(ringGeo, ringMat);
    studioRing.rotation.x = -Math.PI * 0.5;
    studioRing.position.y = 0.003;
    scene.add(studioRing);

    // Mount standalone Neon-Drive character inside the empty studio
    const characterRig = new NeonDriveCharacterRig(rigStateRef.current);
    scene.add(characterRig.root);

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    let animId = 0;
    let lastTime = performance.now();
    let lastUiReportTime = 0;
    let disposed = false;

    const animate = (now: number) => {
      if (disposed) return;
      animId = requestAnimationFrame(animate);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) * 0.001));
      lastTime = now;

      const cur = rigStateRef.current;
      const readout = characterRig.update(dt, cur);

      controls.update();
      renderer.render(scene, camera);

      if (now - lastUiReportTime > 90) {
        lastUiReportTime = now;
        onElbowReadoutRef.current?.(readout);
      }
    };
    animId = requestAnimationFrame(animate);

    return () => {
      disposed = true;
      resetCameraFnRef.current = null;
      cancelAnimationFrame(animId);
      ro.disconnect();
      window.removeEventListener('resize', handleResize);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', onContextRestored);

      controls.dispose();
      characterRig.dispose();
      floorGeo.dispose();
      floorMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      gridHelper.dispose();
      envTarget.dispose();
      renderer.dispose();

      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div ref={mountRef} className="relative w-full h-full overflow-hidden bg-[#060913]">
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060913]/95 text-slate-200 text-sm font-mono">
          WebGL context lost — restoring studio...
        </div>
      )}
    </div>
  );
};
