import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { AncientEastWorld } from '../game/AncientEastWorld';
import { createGlobalSkyAndStars, createNightReflectionEnvMap } from '../game/NightSkyEnvironment';
import { NinjaBiomechanicsContext, NinjaCharacter } from '../game/NinjaModel';
import { ShadowPhysics } from '../game/ShadowPhysics';
import { HeroLabControlState, HeroLabMoveMode, HeroLabTelemetry } from './heroLabTypes';

interface GameHeroLabViewportProps {
  labState: HeroLabControlState;
  resetCameraSignal: number;
  resetHeroSignal: number;
  onUserManualMove?: () => void;
  onTelemetry?: (telemetry: HeroLabTelemetry) => void;
}

export const GameHeroLabViewport: React.FC<GameHeroLabViewportProps> = ({
  labState,
  resetCameraSignal,
  resetHeroSignal,
  onUserManualMove,
  onTelemetry,
}) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const labStateRef = useRef<HeroLabControlState>(labState);
  labStateRef.current = labState;

  const onUserManualMoveRef = useRef(onUserManualMove);
  onUserManualMoveRef.current = onUserManualMove;

  const onTelemetryRef = useRef(onTelemetry);
  onTelemetryRef.current = onTelemetry;


  const resetCameraFnRef = useRef<(() => void) | null>(null);
  const resetHeroFnRef = useRef<(() => void) | null>(null);
  const [contextLost, setContextLost] = useState(false);

  useEffect(() => {
    if (resetCameraSignal > 0) {
      resetCameraFnRef.current?.();
    }
  }, [resetCameraSignal]);

  useEffect(() => {
    if (resetHeroSignal > 0) {
      resetHeroFnRef.current?.();
    }
  }, [resetHeroSignal]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = Math.max(1, container.clientWidth);
    const height = Math.max(1, container.clientHeight);

    const isSoftwareGl = (() => {
      try {
        const probeCanvas = document.createElement('canvas');
        const gl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
        if (!gl) return true;
        const dbg = gl.getExtension('WEBGL_debug_renderer_info');
        const param = dbg ? dbg.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param) || '');
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software Rasterizer|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.localClippingEnabled = true;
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

    // 1:1 Ancient East Scene, Sky, Fog & Lighting (copied directly from ShadowNinjaGame.tsx free_ancient)
    const scene = new THREE.Scene();
    const skyCol = new THREE.Color(0x060d1f);
    const fogCol = new THREE.Color(0x0f1b33);
    scene.background = skyCol;
    scene.fog = new THREE.FogExp2(0x0f1b33, 0.0022);

    const camera = new THREE.PerspectiveCamera(62, width / height, 0.1, isSoftwareGl ? 420 : 650);

    const ambientLight = new THREE.AmbientLight(0x94a3b8, 0.9);
    scene.add(ambientLight);

    const sunLight = new THREE.DirectionalLight(0xcbd5e1, 1.48);
    sunLight.position.set(-70, 140, 65);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(isSoftwareGl ? 512 : 2048, isSoftwareGl ? 512 : 2048);
    sunLight.shadow.camera.near = 10;
    sunLight.shadow.camera.far = 500;
    const d = 130;
    sunLight.shadow.camera.left = -d;
    sunLight.shadow.camera.right = d;
    sunLight.shadow.camera.top = d;
    sunLight.shadow.camera.bottom = -d;
    sunLight.shadow.bias = -0.0004;
    scene.add(sunLight);

    const rimLight = new THREE.DirectionalLight(0xf59e0b, 1.1);
    rimLight.position.set(-100, 80, -100);
    scene.add(rimLight);

    const hemiLight = new THREE.HemisphereLight(0x93c5fd, 0xf59e0b, 0.55);
    scene.add(hemiLight);

    const rooftopLantern = new THREE.PointLight(0xf59e0b, 1.85, 55, 1.2);
    rooftopLantern.castShadow = false;
    scene.add(rooftopLantern);

    const globalSky = createGlobalSkyAndStars();
    scene.add(globalSky.group);

    let pmremGen: THREE.PMREMGenerator | null = null;
    let envRT: THREE.WebGLRenderTarget | null = null;
    if (!isSoftwareGl) {
      try {
        pmremGen = new THREE.PMREMGenerator(renderer);
        envRT = createNightReflectionEnvMap(pmremGen);
        scene.environment = envRT.texture;
      } catch {
        // Fallback cleanly without reflection probe
      }
    }

    // Subtle Ancient East drizzle matching free_ancient opacity (0.24)
    const rainCount = isSoftwareGl ? 0 : 420;
    const rainGeom = new THREE.BufferGeometry();
    const rainPositions = new Float32Array(Math.max(1, rainCount) * 6);
    for (let i = 0; i < rainCount; i++) {
      const rx = (Math.random() - 0.5) * 65;
      const ry = Math.random() * 50;
      const rz = (Math.random() - 0.5) * 65;
      const idx = i * 6;
      rainPositions[idx] = rx;
      rainPositions[idx + 1] = ry;
      rainPositions[idx + 2] = rz;
      rainPositions[idx + 3] = rx;
      rainPositions[idx + 4] = ry - 1.5;
      rainPositions[idx + 5] = rz;
    }
    rainGeom.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0x93c5fd,
      transparent: true,
      opacity: 0.24,
    });
    const rainLines = new THREE.LineSegments(rainGeom, rainMat);
    rainLines.visible = rainCount > 0;
    scene.add(rainLines);

    // Real 1:1 Ancient East 755 AD World + ShadowPhysics + NinjaCharacter
    const maxAniso = isSoftwareGl ? 1 : Math.min(4, renderer.capabilities.getMaxAnisotropy());
    const ancientWorld = new AncientEastWorld(maxAniso);
    scene.add(ancientWorld.cityGroup);

    const spawnPoint = ancientWorld.getSpawnPoint();
    const init = labStateRef.current;

    const physics = new ShadowPhysics(spawnPoint.clone());
    physics.maxSkyAltitude = 110;
    physics.minFloorY = -0.6;
    physics.mapBoundsHalf = 162;
    physics.facingAngle = Math.PI;
    physics.speedMultiplier = init.speedMultiplier;

    const gameHero = new NinjaCharacter(init.heroVersion);
    gameHero.setSuit(init.suitType);
    gameHero.setOutfit(init.outfitMode);
    gameHero.setActiveTrophyWeapon(null);
    gameHero.mesh.position.copy(spawnPoint);
    gameHero.mesh.rotation.y = Math.PI;
    scene.add(gameHero.mesh);

    physics.onLanding = (impactSpeed) => {
      gameHero.notifyLandingImpact(impactSpeed);
    };

    // Camera state matching ShadowNinjaGame.tsx
    const camAngle = { yaw: 0, pitch: 0.22, distance: 6.2 };
    const targetCamAngle = { yaw: 0, pitch: 0.22 };
    const camLookAhead = new THREE.Vector3();
    let zoomOffset = 0;

    // Immediate initial placement so frame 1 is framed cleanly
    camera.position.set(
      spawnPoint.x + Math.sin(camAngle.yaw) * Math.cos(camAngle.pitch) * camAngle.distance,
      spawnPoint.y + Math.sin(camAngle.pitch) * camAngle.distance + 1.8,
      spawnPoint.z + Math.cos(camAngle.yaw) * Math.cos(camAngle.pitch) * camAngle.distance
    );
    camera.lookAt(spawnPoint.x, spawnPoint.y + 1.2, spawnPoint.z);

    let lastHandledActionSeq = init.actionRequest?.seq ?? 0;
    let currentComboStep = init.lastComboStep;
    let lastComboAt = 0;
    let prevSuit = init.suitType;
    let prevOutfit = init.outfitMode;
    let prevVersion = init.heroVersion;
    let prevKatanaDrawn = init.katanaDrawn;
    let prevMoveMode: HeroLabMoveMode = init.moveMode;
    let practiceCombatRemaining = 0;

    // Live keyboard + mouse controls (1:1 Ancient East feel)
    const keyInput = {
      forward: 0,
      strafe: 0,
      jump: false,
      sprint: false,
      walk: false,
      crouch: false,
      shadowSwing: false,
    };
    let pointerParryHold = false;
    let isDraggingCanvas = false;
    let dragDistance = 0;
    let lastPointerX = 0;
    let lastPointerY = 0;

    const triggerLmbCanvasStrike = () => {
      const aimAngle = Math.atan2(-Math.sin(camAngle.yaw), -Math.cos(camAngle.yaw));
      physics.facingAngle = aimAngle;
      gameHero.mesh.rotation.y = aimAngle;

      const nowMs = Date.now();
      if (nowMs - lastComboAt > 2200) {
        currentComboStep = 0;
      } else {
        currentComboStep = (currentComboStep + 1) % 5;
      }
      lastComboAt = nowMs;

      const dur = currentComboStep === 4 ? 1.12 : 0.96;
      gameHero.triggerComboSeriesStrike(0, currentComboStep, dur);
      practiceCombatRemaining = 2.8;

      if (physics.state === 'GROUND') {
        const fwd = new THREE.Vector3(Math.sin(aimAngle), 0, Math.cos(aimAngle));
        const moving = Math.abs(keyInput.forward) > 0.1 || Math.abs(keyInput.strafe) > 0.1;
        physics.velocity.addScaledVector(fwd, moving ? 0.6 : 0.9);
      }
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          keyInput.forward = 1;
          onUserManualMoveRef.current?.();
          break;
        case 'KeyS':
        case 'ArrowDown':
          keyInput.forward = -1;
          onUserManualMoveRef.current?.();
          break;
        case 'KeyA':
        case 'ArrowLeft':
          keyInput.strafe = -1;
          onUserManualMoveRef.current?.();
          break;
        case 'KeyD':
        case 'ArrowRight':
          keyInput.strafe = 1;
          onUserManualMoveRef.current?.();
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          keyInput.sprint = true;
          break;
        case 'AltLeft':
        case 'AltRight':
          e.preventDefault();
          keyInput.walk = true;
          break;
        case 'Space':
          e.preventDefault();
          if (practiceCombatRemaining > 0 && physics.state === 'GROUND' && !physics.isDodging) {
            const dodgeDir = new THREE.Vector3();
            if (keyInput.forward !== 0 || keyInput.strafe !== 0) {
              const fwd = new THREE.Vector3(-Math.sin(camAngle.yaw), 0, -Math.cos(camAngle.yaw));
              const right = new THREE.Vector3(Math.cos(camAngle.yaw), 0, -Math.sin(camAngle.yaw));
              dodgeDir.addScaledVector(fwd, keyInput.forward).addScaledVector(right, keyInput.strafe).normalize();
            } else {
              dodgeDir.set(Math.sin(physics.facingAngle), 0, Math.cos(physics.facingAngle)).negate();
            }
            physics.triggerDodge(dodgeDir, false);
            gameHero.triggerDodge(keyInput.strafe > 0 ? 'right' : keyInput.strafe < 0 ? 'left' : 'back');
          } else {
            keyInput.jump = true;
          }
          break;
        case 'KeyC': {
          const horiz = Math.hypot(physics.velocity.x, physics.velocity.z);
          if ((keyInput.sprint || horiz > 4.5) && physics.state === 'GROUND') {
            if (physics.triggerSlide()) break;
          }
          keyInput.crouch = true;
          break;
        }
        case 'ControlLeft':
        case 'ControlRight':
          keyInput.crouch = true;
          break;
        case 'KeyQ':
          gameHero.triggerShurikenPose(1);
          break;
        case 'KeyF':
          gameHero.triggerFinisher(0);
          practiceCombatRemaining = 2.8;
          break;
        case 'KeyE':
          keyInput.shadowSwing = true;
          if (physics.state !== 'SWINGING') {
            const lookDir = new THREE.Vector3(
              -Math.sin(camAngle.yaw),
              Math.tan(-camAngle.pitch + 0.1),
              -Math.cos(camAngle.yaw)
            ).normalize();
            if (physics.attachShadowTraversal(physics.position, lookDir, ancientWorld)) {
              gameHero.triggerShadowTraversalPellet();
            }
          }
          break;
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW':
        case 'ArrowUp':
          if (keyInput.forward === 1) keyInput.forward = 0;
          break;
        case 'KeyS':
        case 'ArrowDown':
          if (keyInput.forward === -1) keyInput.forward = 0;
          break;
        case 'KeyA':
        case 'ArrowLeft':
          if (keyInput.strafe === -1) keyInput.strafe = 0;
          break;
        case 'KeyD':
        case 'ArrowRight':
          if (keyInput.strafe === 1) keyInput.strafe = 0;
          break;
        case 'ShiftLeft':
        case 'ShiftRight':
          keyInput.sprint = false;
          break;
        case 'AltLeft':
        case 'AltRight':
          keyInput.walk = false;
          break;
        case 'Space':
          keyInput.jump = false;
          break;
        case 'KeyC':
        case 'ControlLeft':
        case 'ControlRight':
          keyInput.crouch = false;
          break;
        case 'KeyE':
          keyInput.shadowSwing = false;
          physics.releaseShadowTraversal(false);
          break;
      }
    };

    const dom = renderer.domElement;

    const onPointerDown = (e: PointerEvent) => {
      if (e.button === 2) {
        pointerParryHold = true;
        return;
      }
      if (e.button === 0) {
        isDraggingCanvas = true;
        dragDistance = 0;
        lastPointerX = e.clientX;
        lastPointerY = e.clientY;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (!isDraggingCanvas) return;
      const dx = e.clientX - lastPointerX;
      const dy = e.clientY - lastPointerY;
      lastPointerX = e.clientX;
      lastPointerY = e.clientY;
      dragDistance += Math.hypot(dx, dy);

      const sens = 0.0042;
      targetCamAngle.yaw -= dx * sens;
      targetCamAngle.pitch = THREE.MathUtils.clamp(targetCamAngle.pitch + dy * sens, -0.58, 0.92);
    };

    const onPointerUp = (e: PointerEvent) => {
      if (e.button === 2) {
        pointerParryHold = false;
        return;
      }
      if (e.button === 0 && isDraggingCanvas) {
        isDraggingCanvas = false;
        if (dragDistance < 6) {
          triggerLmbCanvasStrike();
        }
      }
    };

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomOffset = THREE.MathUtils.clamp(zoomOffset + e.deltaY * 0.0032, -3.6, 3.2);
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    dom.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('wheel', onWheel, { passive: false });
    dom.addEventListener('contextmenu', onContextMenu);

    resetCameraFnRef.current = () => {
      targetCamAngle.yaw = 0;
      targetCamAngle.pitch = 0.22;
      zoomOffset = 0;
    };

    resetHeroFnRef.current = () => {
      physics.releaseShadowTraversal(false);
      physics.position.copy(spawnPoint);
      physics.prevPosition.copy(spawnPoint);
      physics.velocity.set(0, 0, 0);
      physics.state = 'GROUND';
      physics.facingAngle = Math.PI;
      physics.isDodging = false;
      physics.isSliding = false;
      gameHero.mesh.position.copy(spawnPoint);
      gameHero.mesh.rotation.y = Math.PI;
      practiceCombatRemaining = 0;
      katanaDrawProgress = 0;
      calmKatanaHoldBlend = 0;
      targetCamAngle.yaw = 0;
      targetCamAngle.pitch = 0.22;
      camAngle.yaw = 0;
      camAngle.pitch = 0.22;
      zoomOffset = 0;
    };

    const _bioLookDir = new THREE.Vector3();
    const _bioLookTarget = new THREE.Vector3();
    const _charHead = new THREE.Vector3();
    const _camDirNorm = new THREE.Vector3();
    const _testPos = new THREE.Vector3();
    const _camOffset = new THREE.Vector3();
    const _targetCamPos = new THREE.Vector3();
    const _camTarget = new THREE.Vector3();

    const bioContext: NinjaBiomechanicsContext = {
      worldPos: physics.position,
      facingAngle: Math.PI,
      lookTargetWorld: _bioLookTarget,
      grappleAnchorWorld: null,
      leftFootGroundOffset: 0,
      rightFootGroundOffset: 0,
      verticalVelocity: 0,
      yawVelocity: 0,
      isWalking: false,
      aimPitch: 0,
      isDead: false,
    };

    let prevFacing = physics.facingAngle;
    let prevState = physics.state;
    let prevVelY = physics.velocity.y;
    let sprintJumpActive = false;
    let presetAirCooldown = 0;
    let armFlexElapsed = 0;
    let armFlexBlend = 0;
    let katanaSlashFlexBlend = 0;
    let armFlexWasEnabled = false;
    let katanaDrawProgress = init.katanaDrawn ? 1 : 0;
    let calmKatanaHoldBlend = init.katanaDrawn ? 1 : 0;
    let smoothedHoldBendDeg = 6 + 128 * 0.15;
    const KATANA_HOLD_BEND_DEG = 6 + 128 * 0.15; // 15% of [6..134] = 25.2°
    const DRAW_DURATION_SEC = 2.4;
    const SLASH_FLEX_CYCLE_SEC = 1.75;
    const hiddenForearmArmor = new WeakSet<THREE.Object3D>();
    const hiddenHeadDecorationSockets = new WeakSet<THREE.Object3D>();
    const correctedBackScabbards = new WeakSet<THREE.Object3D>();
    const mirroredRightScabbards = new WeakSet<THREE.Object3D>();
    const centeredKatanaPivots = new WeakSet<THREE.Object3D>();
    const clippedBladePivots = new WeakSet<THREE.Object3D>();
    const scabbardMouthClipPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e4);
    const armMouthWorldPos = new THREE.Vector3();
    const savedFingerGrips: { bone: THREE.Object3D; baseQuat: THREE.Quaternion }[] = [];
    let savedFingerGripCount = 0;
    const tightFingerCurlCache = new WeakMap<THREE.Object3D, THREE.Quaternion>();
    const fingerAxisX = new THREE.Vector3(1, 0, 0);
    const fingerAxisY = new THREE.Vector3(0, 1, 0);
    const fingerAxisZ = new THREE.Vector3(0, 0, 1);
    const fingerRotX = new THREE.Quaternion();
    const fingerRotY = new THREE.Quaternion();
    const fingerRotZ = new THREE.Quaternion();
    const fingerInvMocap = new THREE.Quaternion();
    const getTightCurledQuat = (bone: THREE.Object3D, baseCurled: THREE.Quaternion): THREE.Quaternion => {
      let cached = tightFingerCurlCache.get(bone);
      if (!cached) {
        cached = baseCurled.clone();
        const name = bone.name;
        if (name.startsWith('thumb_01')) {
          // Invert MocapNinjaModel's thumb_01 curl (x=0.55, z=0.34) back to bind pose,
          // then apply verified wrap across the FRONT of the curled index/middle knuckles.
          fingerRotX.setFromAxisAngle(fingerAxisX, 0.55);
          fingerRotZ.setFromAxisAngle(fingerAxisZ, 0.34);
          fingerInvMocap.copy(fingerRotX).multiply(fingerRotZ).invert();
          cached.multiply(fingerInvMocap);
          fingerRotX.setFromAxisAngle(fingerAxisX, 0.20);
          fingerRotY.setFromAxisAngle(fingerAxisY, -0.20);
          fingerRotZ.setFromAxisAngle(fingerAxisZ, -0.20);
          cached.multiply(fingerRotX).multiply(fingerRotY).multiply(fingerRotZ);
        } else if (name.startsWith('thumb_02')) {
          fingerRotX.setFromAxisAngle(fingerAxisX, -0.65 + 0.80);
          cached.multiply(fingerRotX);
        } else if (name.startsWith('thumb_03')) {
          fingerRotX.setFromAxisAngle(fingerAxisX, -0.52 + 0.68);
          cached.multiply(fingerRotX);
        } else if (name.includes('_01_')) {
          fingerRotX.setFromAxisAngle(fingerAxisX, 0.43);
          cached.multiply(fingerRotX);
        } else if (name.includes('_02_')) {
          fingerRotX.setFromAxisAngle(fingerAxisX, 0.44);
          cached.multiply(fingerRotX);
        } else if (name.includes('_03_')) {
          fingerRotX.setFromAxisAngle(fingerAxisX, 0.38);
          cached.multiply(fingerRotX);
        }
        cached.normalize();
        tightFingerCurlCache.set(bone, cached);
      }
      return cached;
    };
    const applyTightRightFist = (weight: number) => {
      if (weight <= 0.01) return;
      const grips = gameHero.getRightFingerGrips();
      for (let i = 0; i < grips.length; i++) {
        const g = grips[i];
        let slot = savedFingerGrips[savedFingerGripCount];
        if (!slot) {
          slot = { bone: g.bone, baseQuat: g.bone.quaternion.clone() };
          savedFingerGrips.push(slot);
        } else {
          slot.bone = g.bone;
          slot.baseQuat.copy(g.bone.quaternion);
        }
        savedFingerGripCount++;
        const tightQ = getTightCurledQuat(g.bone, g.curledQuat);
        if (weight >= 0.99) {
          g.bone.quaternion.copy(tightQ);
        } else {
          g.bone.quaternion.slerp(tightQ, weight).normalize();
        }
      }
    };
    const armPoleOrtho = new THREE.Vector3();
    const armDesiredGripPos = new THREE.Vector3();
    const armWristTargetPos = new THREE.Vector3();
    const armFistErr = new THREE.Vector3();
    const armSlashDir = new THREE.Vector3();
    const armSlashPole = new THREE.Vector3();
    const armSlashBladeDir = new THREE.Vector3();
    const carryUpperQuat = new THREE.Quaternion();
    const carryLowerQuat = new THREE.Quaternion();
    const muscleScaleBases = new WeakMap<THREE.Object3D, THREE.Vector3>();
    const reinforceCrossSection = (bone: THREE.Object3D | null | undefined, xFactor: number, zFactor: number) => {
      if (!bone) return;
      let base = muscleScaleBases.get(bone);
      if (!base) {
        base = bone.scale.clone();
        muscleScaleBases.set(bone, base);
      }
      bone.scale.set(base.x * xFactor, base.y, base.z * zFactor);
    };
    const armLeftAxis = new THREE.Vector3();
    const bladeAxisX = new THREE.Vector3();
    const bladeAxisY = new THREE.Vector3();
    const bladeAxisZ = new THREE.Vector3();
    const bladeBasisMat = new THREE.Matrix4();
    const handCurrWorldQuat = new THREE.Quaternion();
    const handKatanaOffsetQuat = new THREE.Quaternion();
    const handTargetWorldQuat = new THREE.Quaternion();
    const handBlendedWorldQuat = new THREE.Quaternion();
    const KATANA_GRIP_PIVOT_SHIFT = 0.055; // Grips upper-middle tsuka cleanly just behind the tsuba guard
    const computeBladeBasisQuat = (
      out: THREE.Quaternion,
      bladeDir: THREE.Vector3,
      rightNormal: THREE.Vector3
    ) => {
      bladeAxisY.copy(bladeDir).normalize();
      bladeAxisX.copy(rightNormal).addScaledVector(bladeAxisY, -rightNormal.dot(bladeAxisY));
      if (bladeAxisX.lengthSq() < 1e-6) {
        bladeAxisX.set(1, 0, 0).addScaledVector(bladeAxisY, -bladeAxisY.x);
      }
      bladeAxisX.normalize();
      // Right-handed basis: z = x cross y -> local -Z (sharp cutting edge) points strictly forward-down
      bladeAxisZ.crossVectors(bladeAxisX, bladeAxisY).normalize();
      bladeBasisMat.makeBasis(bladeAxisX, bladeAxisY, bladeAxisZ);
      return out.setFromRotationMatrix(bladeBasisMat);
    };
    type KesaKeyframe = {
      u: readonly [number, number, number];
      bend: number;
      blade: readonly [number, number, number];
      leanDeg: number;
    };
    const KESA_KEYFRAMES: Record<'ready' | 'windup' | 'earlyCut' | 'contact' | 'follow', KesaKeyframe> = {
      ready: {
        u: [0.56, 0.08, -0.82],
        bend: 64,
        blade: [0.78, 0.04, 0.62],
        leanDeg: 1,
      },
      windup: {
        u: [0.54, 0.08, 0.84],
        bend: 86,
        blade: [-0.28, 0.04, 0.96],
        leanDeg: -3,
      },
      earlyCut: {
        u: [0.88, 0.08, 0.46],
        bend: 56,
        blade: [0.62, 0.04, 0.78],
        leanDeg: 2,
      },
      contact: {
        u: [0.99, 0.06, 0.04],
        bend: 18,
        blade: [0.98, 0.04, 0.18],
        leanDeg: 6,
      },
      follow: {
        u: [0.78, 0.06, -0.62],
        bend: 22,
        blade: [0.84, 0.04, -0.54],
        leanDeg: 5,
      },
    };
    const sampleKesaBasis = (
      out: THREE.Vector3,
      a: readonly [number, number, number],
      b: readonly [number, number, number],
      t: number,
      fwd: THREE.Vector3,
      right: THREE.Vector3,
      up: THREE.Vector3
    ) => {
      const f = a[0] + (b[0] - a[0]) * t;
      const r = a[1] + (b[1] - a[1]) * t;
      const u = a[2] + (b[2] - a[2]) * t;
      return out
        .set(0, 0, 0)
        .addScaledVector(fwd, f)
        .addScaledVector(right, r)
        .addScaledVector(up, u)
        .normalize();
    };
    let gestureSpine02: THREE.Object3D | null = null;
    let gestureSpine03: THREE.Object3D | null = null;
    let gestureClavicle: THREE.Object3D | null = null;
    let gestureUpperArm: THREE.Object3D | null = null;
    let gestureLowerArm: THREE.Object3D | null = null;
    let gestureHand: THREE.Object3D | null = null;
    const gestureBaseSpine02 = new THREE.Quaternion();
    const gestureBaseSpine03 = new THREE.Quaternion();
    const gestureBaseClavicle = new THREE.Quaternion();
    const gestureBaseUpper = new THREE.Quaternion();
    const gestureBaseLower = new THREE.Quaternion();
    const gestureBaseHand = new THREE.Quaternion();
    let savedKatanaHand: THREE.Group | null = null;
    let savedKatanaPivot: THREE.Group | null = null;
    const savedKatanaHandPos = new THREE.Vector3();
    const savedKatanaHandQuat = new THREE.Quaternion();
    const savedKatanaHandScale = new THREE.Vector3(1, 1, 1);
    const savedKatanaPivotScale = new THREE.Vector3(1, 1, 1);
    const runUpperPoseBoneNames = [
      'spine_02', 'spine_03', 'neck_01', 'Head',
      'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l',
      'index_01_l', 'index_02_l', 'middle_01_l', 'middle_02_l', 'ring_01_l', 'ring_02_l', 'pinky_01_l', 'pinky_02_l', 'thumb_01_l', 'thumb_02_l',
      'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
      'index_01_r', 'index_02_r', 'middle_01_r', 'middle_02_r', 'ring_01_r', 'ring_02_r', 'pinky_01_r', 'pinky_02_r', 'thumb_01_r', 'thumb_02_r',
    ];
    let runUpperPoseBones: THREE.Object3D[] = [];
    const runUpperPoseFrames: Array<{ time: number; rotations: Float32Array }> = [];
    let runUpperPoseClock = 0;
    let sprintUpperPoseElapsed = 0;
    let wasSprintingForUpperPose = false;
    const runUpperPoseQ0 = new THREE.Quaternion();
    const runUpperPoseQ1 = new THREE.Quaternion();
    const armShoulderPos = new THREE.Vector3();
    const armLeftShoulderPos = new THREE.Vector3();
    const armElbowPos = new THREE.Vector3();
    const armHandPos = new THREE.Vector3();
    const armUpperDir = new THREE.Vector3();
    const armLowerDir = new THREE.Vector3();
    const armHingeAxis = new THREE.Vector3();
    const armLiftAxis = new THREE.Vector3();
    const armWorldUp = new THREE.Vector3(0, 1, 0);
    const armForward = new THREE.Vector3();
    const armRightDir = new THREE.Vector3();
    const armWorldDelta = new THREE.Quaternion();
    const armWorldDelta2 = new THREE.Quaternion();
    const armParentWorld = new THREE.Quaternion();
    const armParentWorldInv = new THREE.Quaternion();
    const armLocalDelta = new THREE.Quaternion();
    const armRestHandPos = new THREE.Vector3();
    const armTargetPos = new THREE.Vector3();
    const armHiltWorldPos = new THREE.Vector3();
    const armExitAxis = new THREE.Vector3();
    const armExitHighPos = new THREE.Vector3();
    const armHoldHandPos = new THREE.Vector3();
    const armBezierP1 = new THREE.Vector3();
    const armBezierP2 = new THREE.Vector3();
    const armHeadWorldPos = new THREE.Vector3();
    const armHeadDelta = new THREE.Vector3();
    const armHeadPushDir = new THREE.Vector3();
    const armElevatedShoulder = new THREE.Vector3();
    const armSolvedHandPos = new THREE.Vector3();
    const armPoleDir = new THREE.Vector3();
    const armPoleReach = new THREE.Vector3();
    const armPoleExtract = new THREE.Vector3();
    const armPoleCarry = new THREE.Vector3();
    const armToTarget = new THREE.Vector3();
    const armIdealElbow = new THREE.Vector3();
    const armDesiredDir = new THREE.Vector3();
    const armIdentityQuat = new THREE.Quaternion();
    const wristBladeDir = new THREE.Vector3();
    const wristDesiredBladeDir = new THREE.Vector3();
    const wristDeltaQuat = new THREE.Quaternion();
    const wristBlendedQuat = new THREE.Quaternion();
    const bladeScabbardWorldPos = new THREE.Vector3();
    const bladeScabbardWorldQuat = new THREE.Quaternion();
    const bladeScabbardWorldScale = new THREE.Vector3();
    const bladeFlipZQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI);
    const bladeNativeWorldPos = new THREE.Vector3();
    const bladeNativeWorldQuat = new THREE.Quaternion();
    const bladeNativeWorldScale = new THREE.Vector3(1, 1, 1);
    const bladeLocalOffset = new THREE.Vector3();
    const bladeBlendPos = new THREE.Vector3();
    const bladeBlendQuat = new THREE.Quaternion();
    const bladeDesiredWorldMat = new THREE.Matrix4();
    const bladeParentWorldMatInv = new THREE.Matrix4();
    const bladeLocalMat = new THREE.Matrix4();
    const bladeTmpVec = new THREE.Vector3();
    const katanaCarryDir = new THREE.Vector3();
    const katanaCurrBladeDir = new THREE.Vector3();
    const katanaCarryDeltaQuat = new THREE.Quaternion();
    const katanaCarryWorldQuat = new THREE.Quaternion();
    const KATANA_CARRY_ELEV_RAD = THREE.MathUtils.degToRad(40);
    const KATANA_LENGTH_SCALE = 0.70; // 30% shorter blade & matching scabbard in Character Lab 2
    const armFistWorldPos = new THREE.Vector3();
    const armFistTmp = new THREE.Vector3();
    const armFistDir = new THREE.Vector3();

    const evalCubicBezier = (
      p0: THREE.Vector3,
      p1: THREE.Vector3,
      p2: THREE.Vector3,
      p3: THREE.Vector3,
      t: number,
      out: THREE.Vector3
    ) => {
      const u = 1 - t;
      const tt = t * t;
      const uu = u * u;
      const uuu = uu * u;
      const ttt = tt * t;
      out
        .set(0, 0, 0)
        .addScaledVector(p0, uuu)
        .addScaledVector(p1, 3 * uu * t)
        .addScaledVector(p2, 3 * u * tt)
        .addScaledVector(p3, ttt);
    };

    const rotateBoneWorld = (bone: THREE.Object3D, axisWorld: THREE.Vector3, angleRad: number) => {
      if (!bone.parent || Math.abs(angleRad) < 1e-5) return;
      bone.parent.getWorldQuaternion(armParentWorld);
      armParentWorldInv.copy(armParentWorld).invert();
      armWorldDelta.setFromAxisAngle(axisWorld, angleRad);
      armLocalDelta.copy(armParentWorldInv).multiply(armWorldDelta).multiply(armParentWorld);
      bone.quaternion.premultiply(armLocalDelta).normalize();
    };

    const aimArmTwoBoneWorld = (
      upperArm: THREE.Object3D,
      lowerArm: THREE.Object3D,
      hand: THREE.Object3D,
      targetWorld: THREE.Vector3,
      poleWorld: THREE.Vector3,
      weight: number
    ) => {
      if (!upperArm.parent || !lowerArm.parent || weight <= 0.001) return;
      gameHero.mesh.updateMatrixWorld(true);
      upperArm.getWorldPosition(armShoulderPos);
      lowerArm.getWorldPosition(armElbowPos);
      hand.getWorldPosition(armHandPos);

      const len1 = Math.max(0.05, armShoulderPos.distanceTo(armElbowPos));
      const len2 = Math.max(0.05, armElbowPos.distanceTo(armHandPos));
      armToTarget.subVectors(targetWorld, armShoulderPos);
      const rawDist = armToTarget.length();
      if (rawDist < 1e-4) return;
      armToTarget.divideScalar(rawDist);

      const minD = Math.abs(len1 - len2) + 0.02;
      // Cap at 99% of combined segment length so the elbow keeps a natural soft bend (~16°)
      // and never hyper-extends / locks rigidly straight.
      const maxD = (len1 + len2) * 0.99;
      const clampedDist = THREE.MathUtils.clamp(rawDist, minD, maxD);

      const cosAngle = THREE.MathUtils.clamp(
        (len1 * len1 + clampedDist * clampedDist - len2 * len2) / (2 * len1 * clampedDist),
        -1,
        1
      );
      const sinAngle = Math.sqrt(Math.max(0, 1 - cosAngle * cosAngle));

      armPoleOrtho.copy(poleWorld).addScaledVector(armToTarget, -poleWorld.dot(armToTarget));
      if (armPoleOrtho.lengthSq() < 1e-5) {
        armPoleOrtho.crossVectors(armToTarget, armWorldUp);
      }
      if (armPoleOrtho.lengthSq() < 1e-5) {
        armPoleOrtho.set(1, 0, 0);
      }
      armPoleOrtho.normalize();

      armIdealElbow
        .copy(armShoulderPos)
        .addScaledVector(armToTarget, cosAngle * len1)
        .addScaledVector(armPoleOrtho, sinAngle * len1);

      // Upper arm aim
      armUpperDir.subVectors(armElbowPos, armShoulderPos).normalize();
      armDesiredDir.subVectors(armIdealElbow, armShoulderPos).normalize();
      armWorldDelta2.setFromUnitVectors(armUpperDir, armDesiredDir);
      armWorldDelta.copy(armIdentityQuat).slerp(armWorldDelta2, weight);
      upperArm.parent.getWorldQuaternion(armParentWorld);
      armParentWorldInv.copy(armParentWorld).invert();
      armLocalDelta.copy(armParentWorldInv).multiply(armWorldDelta).multiply(armParentWorld);
      upperArm.quaternion.premultiply(armLocalDelta).normalize();

      // Lower arm aim
      gameHero.mesh.updateMatrixWorld(true);
      lowerArm.getWorldPosition(armElbowPos);
      hand.getWorldPosition(armHandPos);
      armLowerDir.subVectors(armHandPos, armElbowPos).normalize();
      armDesiredDir.subVectors(targetWorld, armElbowPos).normalize();
      armWorldDelta2.setFromUnitVectors(armLowerDir, armDesiredDir);
      armWorldDelta.copy(armIdentityQuat).slerp(armWorldDelta2, weight);
      lowerArm.parent.getWorldQuaternion(armParentWorld);
      armParentWorldInv.copy(armParentWorld).invert();
      armLocalDelta.copy(armParentWorldInv).multiply(armWorldDelta).multiply(armParentWorld);
      lowerArm.quaternion.premultiply(armLocalDelta).normalize();
    };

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
    let timeoutId = 0;
    let lastTime = performance.now();
    let lastUiReportTime = 0;
    let disposed = false;

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (gl && typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            timeoutId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            timeoutId = window.setTimeout(cb, 80);
          }
        };
        timeoutId = window.setTimeout(poll, 5);
      } else {
        timeoutId = window.setTimeout(cb, 80);
      }
    };

    const tick = () => {
      if (disposed) return;

      const now = performance.now();
      const rawDt = Math.min(0.08, Math.max(0.001, (now - lastTime) * 0.001));
      const dt = Math.min(0.05, rawDt);
      lastTime = now;

      const cur = labStateRef.current;

      // Sync exact suit / outfit / hero version / trophy weapon / speed skill multiplier
      if (cur.heroVersion !== prevVersion) {
        prevVersion = cur.heroVersion;
        gameHero.setHeroVersion(cur.heroVersion);
      }
      if (cur.suitType !== prevSuit) {
        prevSuit = cur.suitType;
        gameHero.setSuit(cur.suitType);
      }
      if (cur.outfitMode !== prevOutfit) {
        prevOutfit = cur.outfitMode;
        gameHero.setOutfit(cur.outfitMode);
      }
      physics.speedMultiplier = cur.speedMultiplier;

      if (cur.katanaDrawn !== prevKatanaDrawn) {
        if (!cur.katanaDrawn) {
          practiceCombatRemaining = 0;
        }
        prevKatanaDrawn = cur.katanaDrawn;
      }

      if (cur.moveMode !== prevMoveMode) {
        if (cur.moveMode === 'slide' && physics.state === 'GROUND') {
          const fwdX = Math.sin(physics.facingAngle);
          const fwdZ = Math.cos(physics.facingAngle);
          physics.velocity.x = fwdX * 11.5;
          physics.velocity.z = fwdZ * 11.5;
          physics.triggerSlide();
        } else if (cur.moveMode === 'air' && physics.state === 'GROUND') {
          presetAirCooldown = 0.08;
        }
        prevMoveMode = cur.moveMode;
      }

      // Dock button combat actions
      if (cur.actionRequest && cur.actionRequest.seq !== lastHandledActionSeq) {
        lastHandledActionSeq = cur.actionRequest.seq;
        const req = cur.actionRequest;
        if (req.type === 'combo_next') {
          currentComboStep = (currentComboStep + 1) % 5;
          lastComboAt = Date.now();
          const dur = currentComboStep === 4 ? 1.12 : 0.96;
          gameHero.triggerComboSeriesStrike(0, currentComboStep, dur);
          practiceCombatRemaining = 2.8;
        } else if (req.type === 'combo_step') {
          currentComboStep = (req.step ?? 0) % 5;
          lastComboAt = Date.now();
          const dur = currentComboStep === 4 ? 1.12 : 0.96;
          gameHero.triggerComboSeriesStrike(0, currentComboStep, dur);
          practiceCombatRemaining = 2.8;
        } else if (req.type === 'stance_chudan') {
          gameHero.triggerKatanaStance(0);
          practiceCombatRemaining = 2.8;
        } else if (req.type === 'stance_jodan') {
          gameHero.triggerKatanaStance(1);
          practiceCombatRemaining = 2.8;
        } else if (req.type === 'stance_gedan') {
          gameHero.triggerKatanaStance(2);
          practiceCombatRemaining = 2.8;
        } else if (req.type === 'parry') {
          gameHero.triggerKatanaParry(true);
          practiceCombatRemaining = 2.8;
        } else if (req.type === 'finisher_1') {
          gameHero.triggerFinisher(0);
          practiceCombatRemaining = 2.8;
        } else if (req.type === 'finisher_2') {
          gameHero.triggerFinisher(1);
          practiceCombatRemaining = 2.8;
        } else if (req.type === 'dodge_back') {
          const backDir = new THREE.Vector3(Math.sin(physics.facingAngle), 0, Math.cos(physics.facingAngle)).negate();
          physics.triggerDodge(backDir, false);
          gameHero.triggerDodge('back');
        } else if (req.type === 'dodge_left') {
          gameHero.triggerDodge('left');
        } else if (req.type === 'dodge_right') {
          gameHero.triggerDodge('right');
        } else if (req.type === 'shuriken') {
          gameHero.triggerShurikenPose(1);
        } else if (req.type === 'hit') {
          gameHero.triggerHitReaction(false);
        }
      }

      if (practiceCombatRemaining > 0) {
        practiceCombatRemaining = Math.max(0, practiceCombatRemaining - dt);
      }
      if (presetAirCooldown > 0) {
        presetAirCooldown = Math.max(0, presetAirCooldown - dt);
      }

      const isAttacking = gameHero.isAttacking();
      const effectiveIsParrying = cur.isParryingHold || pointerParryHold;
      // Only activate the rigid combat stance during actual strikes/parries/combat actions;
      // calm katana carry (Idle & Walk) is driven smoothly by Character Lab 2 below.
      const isActiveCombat =
        effectiveIsParrying ||
        practiceCombatRemaining > 0 ||
        isAttacking;
      const effectiveIsInCombat = isActiveCombat;

      // Merge real keyboard WASD input with dock locomotion presets seamlessly
      const hasKeyboardMove =
        keyInput.forward !== 0 ||
        keyInput.strafe !== 0 ||
        keyInput.jump ||
        keyInput.crouch;

      let stepForward = keyInput.forward;
      let stepStrafe = keyInput.strafe;
      let stepJump = keyInput.jump;
      let stepSprint = keyInput.sprint;
      let stepWalk = keyInput.walk;
      let stepCrouch = keyInput.crouch;

      if (!hasKeyboardMove && cur.moveMode !== 'idle') {
        if (cur.moveMode === 'walk') {
          stepForward = 1;
          stepWalk = true;
        } else if (cur.moveMode === 'run') {
          stepForward = 1;
        } else if (cur.moveMode === 'sprint') {
          stepForward = 1;
          stepSprint = true;
        } else if (cur.moveMode === 'crouch_idle') {
          stepCrouch = true;
        } else if (cur.moveMode === 'crouch_walk') {
          stepForward = 1;
          stepCrouch = true;
        } else if (cur.moveMode === 'air') {
          stepForward = 1;
          if (physics.state === 'GROUND' && presetAirCooldown <= 0) {
            stepJump = true;
            presetAirCooldown = 0.25;
          }
        }
      }

      // Real 1:1 ShadowPhysics update inside AncientEastWorld (strict camera-relative W/S/A/D)
      physics.update(
        dt,
        {
          forward: stepForward,
          strafe: stepStrafe,
          jump: stepJump,
          sprint: stepSprint,
          walk: stepWalk,
          shadowSwing: keyInput.shadowSwing,
          crouch: stepCrouch,
          isInCombat: effectiveIsInCombat,
          isAttacking,
        },
        camAngle.yaw,
        ancientWorld
      );

      if (physics.state === 'GROUND') {
        sprintJumpActive = false;
      } else if (prevState === 'GROUND' && stepJump && physics.state === 'AIR') {
        sprintJumpActive = true;
      }
      // Keep the sprint cycle over small ground bumps; real jumps and parkour
      // leaps still use their dedicated airborne animation.
      const animationState =
        physics.state === 'AIR' &&
        physics.isSprinting &&
        !sprintJumpActive &&
        !physics.isAcrobaticLeap &&
        Math.abs(physics.velocity.y) < 2.2
          ? 'GROUND'
          : physics.state;

      // Keep rain & warm lantern synchronized with hero position (exact game match)
      rooftopLantern.position.set(physics.position.x, physics.position.y + 5.5, physics.position.z);
      if (rainCount > 0) {
        const posAttr = rainGeom.getAttribute('position') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const pY = physics.position.y;
        for (let i = 0; i < rainCount; i++) {
          const idx = i * 6;
          arr[idx + 1] -= dt * 46;
          arr[idx + 4] -= dt * 46;
          if (arr[idx + 1] < pY - 15) {
            const rx = physics.position.x + (Math.random() - 0.5) * 65;
            const rz = physics.position.z + (Math.random() - 0.5) * 65;
            const newY = pY + 28 + Math.random() * 14;
            arr[idx] = rx;
            arr[idx + 1] = newY;
            arr[idx + 2] = rz;
            arr[idx + 3] = rx;
            arr[idx + 4] = newY - 1.5;
            arr[idx + 5] = rz;
          }
        }
        posAttr.needsUpdate = true;
      }

      const horizSpeed = Math.hypot(physics.velocity.x, physics.velocity.z);
      const totalSpeed = physics.velocity.length();

      ancientWorld.update(dt, physics.position, horizSpeed, 0.92);

      // Sync NinjaCharacter mesh transform with exact ShadowNinjaGame damping
      gameHero.mesh.position.copy(physics.position);

      let yawDiff = physics.facingAngle - gameHero.mesh.rotation.y;
      while (yawDiff < -Math.PI) yawDiff += Math.PI * 2;
      while (yawDiff > Math.PI) yawDiff -= Math.PI * 2;
      gameHero.mesh.rotation.y += yawDiff * Math.min(1, dt * (isAttacking ? 28 : 13));

      const isMocapActive = gameHero.currentHeroVersion === 'mocap_v2' && gameHero.isMocapReady();
      let targetPitch = 0;
      if (!isMocapActive && physics.state === 'AIR') {
        targetPitch = physics.isAcrobaticLeap
          ? -0.18
          : Math.max(-0.35, Math.min(0.35, -physics.velocity.y * 0.012));
      }
      gameHero.mesh.rotation.x = THREE.MathUtils.damp(gameHero.mesh.rotation.x, targetPitch, 18, dt);

      const targetRoll = physics.state === 'SWINGING' ? physics.bankAngle : 0;
      gameHero.mesh.rotation.z = THREE.MathUtils.damp(
        gameHero.mesh.rotation.z,
        targetRoll,
        physics.state === 'GROUND' ? 24 : 14,
        dt
      );

      // Biomechanical IK context & foot grounding probes (1:1 ShadowNinjaGame lines 4543–4624)
      let yawDelta = physics.facingAngle - prevFacing;
      while (yawDelta < -Math.PI) yawDelta += Math.PI * 2;
      while (yawDelta > Math.PI) yawDelta -= Math.PI * 2;
      const yawVel = dt > 0.0005 ? yawDelta / dt : 0;
      prevFacing = physics.facingAngle;

      if (prevState !== 'GROUND' && physics.state === 'GROUND' && prevVelY < -2.2) {
        gameHero.notifyLandingImpact(Math.abs(prevVelY));
      }
      prevState = physics.state;
      prevVelY = physics.velocity.y;

      if (physics.state === 'GROUND') {
        const cosF = Math.cos(gameHero.mesh.rotation.y);
        const sinF = Math.sin(gameHero.mesh.rotation.y);
        const lSurfY = ancientWorld.sampleSurfaceHeight(
          physics.position.x + cosF * 0.14,
          physics.position.z - sinF * 0.14,
          physics.position.y
        );
        const rSurfY = ancientWorld.sampleSurfaceHeight(
          physics.position.x - cosF * 0.14,
          physics.position.z + sinF * 0.14,
          physics.position.y
        );
        bioContext.leftFootGroundOffset = THREE.MathUtils.clamp(lSurfY - physics.position.y, -0.34, 0.34);
        bioContext.rightFootGroundOffset = THREE.MathUtils.clamp(rSurfY - physics.position.y, -0.34, 0.34);
      } else {
        bioContext.leftFootGroundOffset = 0;
        bioContext.rightFootGroundOffset = 0;
      }

      // Forward look target along hero's facing direction (zero head-twitch during camera orbit)
      _bioLookDir.set(Math.sin(gameHero.mesh.rotation.y), 0, Math.cos(gameHero.mesh.rotation.y));
      _bioLookTarget.copy(physics.position).addScaledVector(_bioLookDir, 12);
      _bioLookTarget.y += 1.5;

      bioContext.facingAngle = gameHero.mesh.rotation.y;
      bioContext.grappleAnchorWorld =
        physics.state === 'SWINGING' && physics.activeAnchor ? physics.activeAnchor.point : null;
      bioContext.verticalVelocity = physics.velocity.y;
      bioContext.yawVelocity = yawVel;
      bioContext.isWalking = physics.isWalking;
      bioContext.aimPitch = camAngle.pitch;

      // Remove the previous frame's additive gesture & blade override before the game's
      // animation evaluates this frame, so poses and blade offsets never accumulate or drift.
      if (gestureSpine02) gestureSpine02.quaternion.copy(gestureBaseSpine02);
      if (gestureSpine03) gestureSpine03.quaternion.copy(gestureBaseSpine03);
      if (gestureClavicle) gestureClavicle.quaternion.copy(gestureBaseClavicle);
      if (gestureUpperArm) gestureUpperArm.quaternion.copy(gestureBaseUpper);
      if (gestureLowerArm) gestureLowerArm.quaternion.copy(gestureBaseLower);
      if (gestureHand) gestureHand.quaternion.copy(gestureBaseHand);
      gestureSpine02 = null;
      gestureSpine03 = null;
      gestureClavicle = null;
      gestureUpperArm = null;
      gestureLowerArm = null;
      gestureHand = null;
      if (savedKatanaHand) {
        savedKatanaHand.position.copy(savedKatanaHandPos);
        savedKatanaHand.quaternion.copy(savedKatanaHandQuat);
        savedKatanaHand.scale.copy(savedKatanaHandScale);
        savedKatanaHand = null;
      }
      if (savedKatanaPivot) {
        savedKatanaPivot.scale.copy(savedKatanaPivotScale);
        savedKatanaPivot = null;
      }
      if (savedFingerGripCount > 0) {
        for (let i = 0; i < savedFingerGripCount; i++) {
          const entry = savedFingerGrips[i];
          entry.bone.quaternion.copy(entry.baseQuat);
        }
        savedFingerGripCount = 0;
      }
      // Park clipping plane far away by default (avoids shader recompilation stutter)
      scabbardMouthClipPlane.set(armWorldUp, 1e4);

      gameHero.update(
        dt,
        animationState,
        // Keep the Sprint_Loop legs only slightly faster than the normal run;
        // physics still uses its real speed for movement and camera.
        physics.isSprinting ? 10.6 : horizSpeed,
        physics.isSprinting,
        physics.state === 'SWINGING',
        physics.state === 'WALL_RUN',
        physics.activeAnchorSide,
        physics.bankAngle,
        physics.superheroLandingTimer,
        physics.isDiving,
        physics.isAirTricking,
        physics.isCrouching,
        effectiveIsInCombat,
        physics.isAcrobaticLeap,
        physics.isSliding,
        physics.isWallBouncing,
        physics.isLandingRolling,
        effectiveIsParrying,
        physics.isSkidTurning,
        physics.skidTurnSign,
        physics.accelForwardLean,
        bioContext,
        physics.isMounted
      );

      // Sprint_Loop rotates both clavicles with a strong backward shoulder
      // roll. Keep the upper-arm swing from the clip, but blend the clavicles
      // toward their last relaxed pose so the shoulder blades do not pull back.
      const sprintBody = gameHero.mesh.children.find((child) => child.visible);
      const nextRunUpperPoseBones = isMocapActive && sprintBody
        ? runUpperPoseBoneNames
            .map((name) => sprintBody.getObjectByName(name))
            .filter((bone): bone is THREE.Object3D => Boolean(bone))
        : [];
      const upperPoseSkeletonChanged =
        nextRunUpperPoseBones.length !== runUpperPoseBones.length ||
        nextRunUpperPoseBones.some((bone, index) => bone !== runUpperPoseBones[index]);
      if (upperPoseSkeletonChanged) {
        runUpperPoseBones = nextRunUpperPoseBones;
        runUpperPoseFrames.length = 0;
        runUpperPoseClock = 0;
        sprintUpperPoseElapsed = 0;
      }

      const applySprintUpperPose = physics.isSprinting && !isAttacking && !effectiveIsParrying;
      if (runUpperPoseBones.length > 0) {
        if (!physics.isSprinting && animationState === 'GROUND' && !isAttacking && !effectiveIsParrying) {
          if (horizSpeed > 1.0) {
            runUpperPoseClock += dt;
            const rotations = new Float32Array(runUpperPoseBones.length * 4);
            runUpperPoseBones.forEach((bone, index) => bone.quaternion.toArray(rotations, index * 4));
            runUpperPoseFrames.push({ time: runUpperPoseClock, rotations });
            while (runUpperPoseFrames.length > 150) runUpperPoseFrames.shift();
          }
        } else if (applySprintUpperPose && runUpperPoseFrames.length > 0) {
          if (!wasSprintingForUpperPose) sprintUpperPoseElapsed = 0;
          const first = runUpperPoseFrames[0];
          const last = runUpperPoseFrames[runUpperPoseFrames.length - 1];
          const previous = runUpperPoseFrames[Math.max(0, runUpperPoseFrames.length - 2)];
          const sampleStep = Math.max(1 / 120, last.time - previous.time);
          const period = Math.max(sampleStep, last.time - first.time + sampleStep);
          const offset = (last.time - first.time + sprintUpperPoseElapsed) % period;
          const sampleTime = first.time + offset;
          const seamDuration = Math.min(0.4, period * 0.2);
          const seamStartTime = last.time - seamDuration;
          const seamStartIndex = Math.max(
            0,
            runUpperPoseFrames.findIndex((frame) => frame.time >= seamStartTime)
          );
          let frameA = last;
          let frameB = first;
          let frameATime = last.time;
          let frameBTime = first.time + period;
          for (let index = 0; index < runUpperPoseFrames.length - 1; index++) {
            const candidateA = runUpperPoseFrames[index];
            const candidateB = runUpperPoseFrames[index + 1];
            if (sampleTime >= candidateA.time && sampleTime <= candidateB.time) {
              frameA = candidateA;
              frameB = candidateB;
              frameATime = candidateA.time;
              frameBTime = candidateB.time;
              break;
            }
          }
          let blend = THREE.MathUtils.clamp((sampleTime - frameATime) / Math.max(1e-5, frameBTime - frameATime), 0, 1);
          if (sampleTime >= seamStartTime) {
            frameA = runUpperPoseFrames[seamStartIndex];
            frameB = first;
            frameATime = frameA.time;
            frameBTime = first.time + period;
            const seamBlend = THREE.MathUtils.clamp(
              (sampleTime - frameATime) / Math.max(1e-5, frameBTime - frameATime),
              0,
              1
            );
            blend = THREE.MathUtils.smoothstep(seamBlend, 0, 1);
          }
          runUpperPoseBones.forEach((bone, index) => {
            runUpperPoseQ0.fromArray(frameA.rotations, index * 4);
            runUpperPoseQ1.fromArray(frameB.rotations, index * 4);
            bone.quaternion.copy(runUpperPoseQ0).slerp(runUpperPoseQ1, blend).normalize();
          });
          sprintUpperPoseElapsed += dt;
        }
      }
      wasSprintingForUpperPose = applySprintUpperPose;
      // The decorative kote bracers detach from the skinned forearms in this lab.
      // Hide those accessory sockets here; the underlying arm bones and skin remain.
      const activeGearBody = gameHero.mesh.children.find((child) => child.visible);
      for (const socketName of ['ninja_socket_lowerarm_r', 'ninja_socket_lowerarm_l']) {
        const socket = activeGearBody?.getObjectByName(socketName);
        if (!socket || hiddenForearmArmor.has(socket)) continue;
        socket.visible = false;
        hiddenForearmArmor.add(socket);
      }

      const headSocket = activeGearBody?.getObjectByName('ninja_socket_Head');
      if (headSocket && !hiddenHeadDecorationSockets.has(headSocket)) {
        headSocket.visible = false;
        hiddenHeadDecorationSockets.add(headSocket);
      }

      const thoraxSocket = activeGearBody?.getObjectByName('ninja_socket_spine_03');
      const scabbard = thoraxSocket?.children.find((child) => child instanceof THREE.Group);
      if (thoraxSocket && scabbard && !correctedBackScabbards.has(scabbard)) {
        // The skinned body is rotated 180 degrees, so positive socket Z places
        // the sheath behind the character instead of across the chest.
        scabbard.position.y -= 0.08;
        scabbard.position.z = 0.20;
        correctedBackScabbards.add(scabbard);
      }

      // Mirror the back scabbard hilt to the RIGHT shoulder (Character Lab 2 only) so the
      // right arm never has to cross violently behind the head or twist to reach the left side.
      // Also center the wrapped tsuka handle strictly inside the clenched right palm.
      const setupKatanaRefs = gameHero.getKatanaRigRefs();
      const setupClassicBody = gameHero.mesh.children[0];
      if (setupKatanaRefs.scabbardGroup && !mirroredRightScabbards.has(setupKatanaRefs.scabbardGroup)) {
        gameHero.mesh.updateMatrixWorld(true);
        const rShSetup =
          activeGearBody === setupClassicBody
            ? gameHero.rig.rightUpperArm
            : activeGearBody?.getObjectByName('upperarm_r');
        const lShSetup =
          activeGearBody === setupClassicBody
            ? gameHero.rig.leftUpperArm
            : activeGearBody?.getObjectByName('upperarm_l');
        if (rShSetup && lShSetup) {
          rShSetup.getWorldPosition(armShoulderPos);
          lShSetup.getWorldPosition(armLeftShoulderPos);
          armRightDir.subVectors(armShoulderPos, armLeftShoulderPos).normalize();
          bladeTmpVec.copy(armShoulderPos).add(armLeftShoulderPos).multiplyScalar(0.5);
          bladeLocalOffset.set(0, 0.39, 0).applyMatrix4(setupKatanaRefs.scabbardGroup.matrixWorld);
          if (bladeLocalOffset.sub(bladeTmpVec).dot(armRightDir) < 0) {
            setupKatanaRefs.scabbardGroup.position.x = -setupKatanaRefs.scabbardGroup.position.x;
            setupKatanaRefs.scabbardGroup.rotation.z = -setupKatanaRefs.scabbardGroup.rotation.z;
            setupKatanaRefs.scabbardGroup.rotation.y = -setupKatanaRefs.scabbardGroup.rotation.y;
          }
          setupKatanaRefs.scabbardGroup.scale.y *= KATANA_LENGTH_SCALE;
          setupKatanaRefs.scabbardGroup.updateMatrixWorld(true);
          mirroredRightScabbards.add(setupKatanaRefs.scabbardGroup);
        }
      }
      if (setupKatanaRefs.katanaPivotGroup && !centeredKatanaPivots.has(setupKatanaRefs.katanaPivotGroup)) {
        // Shorten katana by 30% and seat grip closer to the gold tsuba guard (upper-middle tsuka)
        // for realistic samurai balance and a firm index/thumb lock right behind the guard.
        setupKatanaRefs.katanaPivotGroup.scale.y *= KATANA_LENGTH_SCALE;
        setupKatanaRefs.katanaPivotGroup.position.y += KATANA_GRIP_PIVOT_SHIFT * KATANA_LENGTH_SCALE;
        centeredKatanaPivots.add(setupKatanaRefs.katanaPivotGroup);
      }
      if (setupKatanaRefs.katanaPivotGroup && !clippedBladePivots.has(setupKatanaRefs.katanaPivotGroup)) {
        // Clone only the metallic blade/edge/tip materials and attach the local scabbard-mouth
        // clipping plane (leaves tsuka, pommel, tsuba and main game materials untouched).
        setupKatanaRefs.katanaPivotGroup.traverse((obj) => {
          if (!(obj as THREE.Mesh).isMesh) return;
          const mesh = obj as THREE.Mesh;
          if (mesh.position.y > 0.2 && mesh.material && !(Array.isArray(mesh.material))) {
            const mat = mesh.material.clone();
            mat.clippingPlanes = [scabbardMouthClipPlane];
            mat.clipShadows = false;
            mat.needsUpdate = true;
            mesh.material = mat;
          }
        });
        clippedBladePivots.add(setupKatanaRefs.katanaPivotGroup);
      }

      const classicBody = gameHero.mesh.children[0];
      if (activeGearBody === classicBody) {
        reinforceCrossSection(gameHero.rig.spineThorax, 1.12, 1.08);
        reinforceCrossSection(gameHero.rig.leftClavicle, 1.06, 1.06);
        reinforceCrossSection(gameHero.rig.rightClavicle, 1.06, 1.06);
        reinforceCrossSection(gameHero.rig.leftUpperArm, 1.18, 1.18);
        reinforceCrossSection(gameHero.rig.rightUpperArm, 1.18, 1.18);
        reinforceCrossSection(gameHero.rig.leftForearm, 1.12, 1.12);
        reinforceCrossSection(gameHero.rig.rightForearm, 1.12, 1.12);
      } else if (activeGearBody) {
        reinforceCrossSection(activeGearBody.getObjectByName('spine_02'), 1.06, 1.04);
        reinforceCrossSection(activeGearBody.getObjectByName('spine_03'), 1.12, 1.08);
        reinforceCrossSection(activeGearBody.getObjectByName('clavicle_l'), 1.06, 1.06);
        reinforceCrossSection(activeGearBody.getObjectByName('clavicle_r'), 1.06, 1.06);
        reinforceCrossSection(activeGearBody.getObjectByName('upperarm_l'), 1.18, 1.18);
        reinforceCrossSection(activeGearBody.getObjectByName('upperarm_r'), 1.18, 1.18);
        reinforceCrossSection(activeGearBody.getObjectByName('lowerarm_l'), 1.12, 1.12);
        reinforceCrossSection(activeGearBody.getObjectByName('lowerarm_r'), 1.12, 1.12);
      }

      // Smooth katana draw/extraction, reverse sheathing & calm 15% (~25.2°) bent-elbow hold
      // plus armFlexMode ("Сгиб–разгиб") support both with and without the katana in hand.
      const isCalmLocomotion =
        animationState === 'GROUND' &&
        !physics.isSprinting &&
        !physics.isCrouching &&
        !physics.isSliding;

      const drawTarget = cur.katanaDrawn ? 1 : 0;
      if (isActiveCombat && cur.katanaDrawn) {
        katanaDrawProgress = 1;
      } else if (katanaDrawProgress !== drawTarget) {
        const step = dt / DRAW_DURATION_SEC;
        if (katanaDrawProgress < drawTarget) {
          katanaDrawProgress = Math.min(drawTarget, katanaDrawProgress + step);
        } else {
          katanaDrawProgress = Math.max(drawTarget, katanaDrawProgress - step);
        }
      }

      const activeBody = gameHero.mesh.children.find((child) => child.visible);
      const isClassicVisible = activeBody === classicBody;
      const spine02 = isClassicVisible
        ? gameHero.rig.spineLumbar
        : activeBody?.getObjectByName('spine_02');
      const spine03 = isClassicVisible
        ? gameHero.rig.spineThorax
        : activeBody?.getObjectByName('spine_03');
      const clavicleR = isClassicVisible
        ? gameHero.rig.rightClavicle
        : activeBody?.getObjectByName('clavicle_r');
      const upperArm = isClassicVisible
        ? gameHero.rig.rightUpperArm
        : activeBody?.getObjectByName('upperarm_r');
      const lowerArm = isClassicVisible
        ? gameHero.rig.rightForearm
        : activeBody?.getObjectByName('lowerarm_r');
      const hand = isClassicVisible
        ? gameHero.rig.rightHand
        : activeBody?.getObjectByName('hand_r');
      const leftShoulder = isClassicVisible
        ? gameHero.rig.leftUpperArm
        : activeBody?.getObjectByName('upperarm_l');
      const katanaRefs = gameHero.getKatanaRigRefs();

      const applyCalmElbowCarryPose = (
        targetBendDeg: number,
        blend: number
      ) => {
        if (!upperArm || !lowerArm || !hand || !upperArm.parent || !lowerArm.parent || blend <= 0.001) {
          return;
        }
        gameHero.mesh.updateMatrixWorld(true);
        upperArm.getWorldPosition(armShoulderPos);
        lowerArm.getWorldPosition(armElbowPos);
        hand.getWorldPosition(armHandPos);
        armUpperDir.subVectors(armElbowPos, armShoulderPos).normalize();
        armLowerDir.subVectors(armHandPos, armElbowPos).normalize();

        armForward.set(0, 0, 1).applyQuaternion(gameHero.mesh.quaternion).normalize();
        // Half-right outward lift away from the hip/torso (~24°) so the katana arm sits cleanly
        // to the right and never clips the leg or swings into the chest.
        const holdingKatana = cur.katanaDrawn || katanaDrawProgress > 0.5;
        const outAngleRad = THREE.MathUtils.degToRad(holdingKatana ? 24 : 0) * blend;
        if (Math.abs(outAngleRad) > 1e-4) {
          const sign =
            leftShoulder
              ? (() => {
                  leftShoulder.getWorldPosition(armLeftShoulderPos);
                  armRightDir.subVectors(armShoulderPos, armLeftShoulderPos);
                  armLiftAxis.crossVectors(armUpperDir, armRightDir);
                  return armLiftAxis.dot(armForward) >= 0 ? 1 : -1;
                })()
              : 1;
          rotateBoneWorld(upperArm, armForward, outAngleRad * sign);
          gameHero.mesh.updateMatrixWorld(true);
          upperArm.getWorldPosition(armShoulderPos);
          lowerArm.getWorldPosition(armElbowPos);
          armUpperDir.subVectors(armElbowPos, armShoulderPos).normalize();
        }

        // Lift upper arm slightly forward in front of the right shoulder (steady — never swings in flex mode).
        armLiftAxis.crossVectors(armUpperDir, armForward);
        if (armLiftAxis.lengthSq() > 1e-5) {
          armLiftAxis.normalize();
          const liftRad = THREE.MathUtils.degToRad(holdingKatana ? 12 : 12) * blend;
          rotateBoneWorld(upperArm, armLiftAxis, liftRad);
        }

        gameHero.mesh.updateMatrixWorld(true);
        upperArm.getWorldPosition(armShoulderPos);
        lowerArm.getWorldPosition(armElbowPos);
        hand.getWorldPosition(armHandPos);
        armUpperDir.subVectors(armElbowPos, armShoulderPos).normalize();
        armLowerDir.subVectors(armHandPos, armElbowPos).normalize();

        // Compute true anatomical right vector (forward x up = right in +Z-forward right-handed space)
        if (leftShoulder) {
          leftShoulder.getWorldPosition(armLeftShoulderPos);
          armRightDir.subVectors(armShoulderPos, armLeftShoulderPos).normalize();
        } else {
          armRightDir.crossVectors(armForward, armWorldUp).normalize();
        }

        // Strict 1-DOF anatomical elbow flexion clamped to [12°, 112°]:
        // NEVER bends backward, NEVER hyper-extends downward, NEVER breaks sideways!
        const safeBendRad = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(targetBendDeg, 12, 112));
        if (holdingKatana) {
          // Turn the 1-DOF elbow swing plane ~38° right of forward (away from the chest)
          const swingPlaneRad = THREE.MathUtils.degToRad(38);
          armSlashDir
            .copy(armForward)
            .multiplyScalar(Math.cos(swingPlaneRad))
            .addScaledVector(armRightDir, Math.sin(swingPlaneRad))
            .normalize();
          armHingeAxis.crossVectors(armUpperDir, armSlashDir);
          if (armHingeAxis.lengthSq() < 1e-5) {
            armHingeAxis.crossVectors(armUpperDir, armForward);
          }
          armHingeAxis.normalize();
          // Orthogonal flexion direction in the true 1-DOF hinge plane: cross(hinge, upperDir)
          armSlashPole.crossVectors(armHingeAxis, armUpperDir).normalize();
          // Desired forearm vector strictly on the anatomically valid flexion arc [12°, 112°]
          armDesiredDir
            .copy(armUpperDir)
            .multiplyScalar(Math.cos(safeBendRad))
            .addScaledVector(armSlashPole, Math.sin(safeBendRad))
            .normalize();
          armWorldDelta2.setFromUnitVectors(armLowerDir, armDesiredDir);
          armWorldDelta.copy(armIdentityQuat).slerp(armWorldDelta2, blend);
          lowerArm.parent.getWorldQuaternion(armParentWorld);
          armParentWorldInv.copy(armParentWorld).invert();
          armLocalDelta.copy(armParentWorldInv).multiply(armWorldDelta).multiply(armParentWorld);
          lowerArm.quaternion.premultiply(armLocalDelta).normalize();
        } else {
          const currentBendRad = Math.acos(
            THREE.MathUtils.clamp(armUpperDir.dot(armLowerDir), -1, 1)
          );
          armHingeAxis.crossVectors(armUpperDir, armLowerDir);
          if (armHingeAxis.lengthSq() < 1e-5) {
            armHingeAxis.crossVectors(armUpperDir, armForward);
          }
          if (armHingeAxis.lengthSq() < 1e-5) {
            armHingeAxis.crossVectors(armUpperDir, armWorldUp);
          }
          armHingeAxis.normalize();
          // Ensure hinge axis always bends forward/up (never flips backward)
          armSlashPole.crossVectors(armUpperDir, armForward);
          if (armSlashPole.lengthSq() > 1e-5 && armHingeAxis.dot(armSlashPole) < 0) {
            armHingeAxis.negate();
            rotateBoneWorld(lowerArm, armHingeAxis, (safeBendRad + currentBendRad) * blend);
          } else {
            rotateBoneWorld(lowerArm, armHingeAxis, (safeBendRad - currentBendRad) * blend);
          }
        }
      };

      const isAnimatingDrawSheath =
        !isActiveCombat &&
        isCalmLocomotion &&
        katanaDrawProgress > 0.001 &&
        katanaDrawProgress < 0.999;

      const allowCalmKatanaHold =
        !isActiveCombat &&
        isCalmLocomotion &&
        katanaDrawProgress >= 0.999;

      const allowBareArmFlex =
        cur.armFlexMode &&
        !isActiveCombat &&
        isCalmLocomotion &&
        katanaDrawProgress <= 0.001;

      const allowKatanaArmFlex =
        cur.armFlexMode && allowCalmKatanaHold;

      if ((allowBareArmFlex || allowKatanaArmFlex) && !armFlexWasEnabled) {
        armFlexElapsed = 0;
      }
      armFlexWasEnabled = allowBareArmFlex || allowKatanaArmFlex;
      if (allowBareArmFlex || allowKatanaArmFlex) {
        armFlexElapsed += dt;
      }

      const flexWaveDeg = 6 + 128 * (0.5 - 0.5 * Math.cos(armFlexElapsed * 2.6));
      smoothedHoldBendDeg = THREE.MathUtils.damp(
        smoothedHoldBendDeg,
        KATANA_HOLD_BEND_DEG,
        8,
        dt
      );

      calmKatanaHoldBlend = THREE.MathUtils.damp(
        calmKatanaHoldBlend,
        allowCalmKatanaHold ? 1 : 0,
        isActiveCombat || !isCalmLocomotion ? 18 : 7,
        dt
      );

      armFlexBlend = THREE.MathUtils.damp(
        armFlexBlend,
        allowBareArmFlex ? 1 : 0,
        isActiveCombat || !isCalmLocomotion ? 18 : 4,
        dt
      );

      katanaSlashFlexBlend = THREE.MathUtils.damp(
        katanaSlashFlexBlend,
        allowKatanaArmFlex ? 1 : 0,
        isActiveCombat || !isCalmLocomotion ? 18 : 7,
        dt
      );

      // Save base bone quaternions once before applying any procedural right-arm pose
      const willPoseRightArm =
        upperArm &&
        lowerArm &&
        hand &&
        (isAnimatingDrawSheath ||
          (calmKatanaHoldBlend > 0.001 && !isActiveCombat && isCalmLocomotion) ||
          (armFlexBlend > 0.001 && !isActiveCombat && isCalmLocomotion));

      if (willPoseRightArm && upperArm && lowerArm && hand) {
        if (spine02) {
          gestureBaseSpine02.copy(spine02.quaternion);
          gestureSpine02 = spine02;
        }
        if (spine03) {
          gestureBaseSpine03.copy(spine03.quaternion);
          gestureSpine03 = spine03;
        }
        if (clavicleR) {
          gestureBaseClavicle.copy(clavicleR.quaternion);
          gestureClavicle = clavicleR;
        }
        gestureBaseUpper.copy(upperArm.quaternion);
        gestureUpperArm = upperArm;
        gestureBaseLower.copy(lowerArm.quaternion);
        gestureLowerArm = lowerArm;
        gestureBaseHand.copy(hand.quaternion);
        gestureHand = hand;
      }

      if (isAnimatingDrawSheath && upperArm && lowerArm && hand && upperArm.parent && lowerArm.parent) {
        const p = katanaDrawProgress;
        gameHero.mesh.updateMatrixWorld(true);

        // Live character-frame basis from skeleton (zero sign-flip risk across rigs)
        armForward.set(0, 0, 1).applyQuaternion(gameHero.mesh.quaternion).normalize();
        upperArm.getWorldPosition(armShoulderPos);
        lowerArm.getWorldPosition(armElbowPos);
        hand.getWorldPosition(armRestHandPos);
        const segLen1 = Math.max(0.05, armShoulderPos.distanceTo(armElbowPos));
        const segLen2 = Math.max(0.05, armElbowPos.distanceTo(armHandPos.copy(armRestHandPos)));
        const maxSoftReach = (segLen1 + segLen2) * 0.99;

        if (leftShoulder) {
          leftShoulder.getWorldPosition(armLeftShoulderPos);
          armRightDir.subVectors(armShoulderPos, armLeftShoulderPos).normalize();
        } else {
          armRightDir.crossVectors(armWorldUp, armForward).normalize();
        }

        const headBone = isClassicVisible
          ? gameHero.rig.head
          : activeBody?.getObjectByName('Head');

        // Compute calm hold hand position (at exact 15% / 25.2° elbow bend) before solving draw arc
        applyCalmElbowCarryPose(KATANA_HOLD_BEND_DEG, 1);
        gameHero.mesh.updateMatrixWorld(true);
        hand.getWorldPosition(armHoldHandPos);
        // Revert to clean animation base for draw trajectory interpolation
        upperArm.quaternion.copy(gestureBaseUpper);
        lowerArm.quaternion.copy(gestureBaseLower);
        hand.quaternion.copy(gestureBaseHand);
        if (clavicleR) clavicleR.quaternion.copy(gestureBaseClavicle);
        gameHero.mesh.updateMatrixWorld(true);

        // Estimate elevated shoulder pivot (scapulohumeral elevation ~0.045m upward) for exact reach clamping
        armElevatedShoulder.copy(armShoulderPos).addScaledVector(armWorldUp, 0.045);

        const { scabbardGroup, scabbardHilt, katanaHandGroup, katanaPivotGroup } = katanaRefs;
        let maxSlideDist = 0.44;
        if (scabbardGroup) {
          scabbardGroup.updateWorldMatrix(true, false);
          scabbardGroup.matrixWorld.decompose(
            bladeScabbardWorldPos,
            bladeScabbardWorldQuat,
            bladeScabbardWorldScale
          );
          // Exact centered scabbard tsuka grip (y=0.39) & exit axis (+Y of back scabbard in world space)
          bladeLocalOffset.set(0, 0.39, 0);
          armHiltWorldPos.copy(bladeLocalOffset).applyMatrix4(scabbardGroup.matrixWorld);
          armExitAxis.set(0, 1, 0).applyQuaternion(bladeScabbardWorldQuat).normalize();

          // Solve max travel along scabbard axis strictly inside arm's soft reach sphere
          // |H + s*axis - S|^2 = R^2  => quadratic for s
          bladeTmpVec.subVectors(armHiltWorldPos, armElevatedShoulder);
          const bProj = bladeTmpVec.dot(armExitAxis);
          const cTerm = bladeTmpVec.lengthSq() - maxSoftReach * maxSoftReach;
          const disc = bProj * bProj - cTerm;
          if (disc > 0) {
            const reachAlongAxis = -bProj + Math.sqrt(disc);
            // Reserve ~9cm wrist-to-fist reach so the closed fist ALWAYS stays squarely on the hilt
            maxSlideDist = THREE.MathUtils.clamp(reachAlongAxis - 0.08, 0.28, 0.56);
          } else {
            maxSlideDist = 0.32;
          }
          armExitHighPos.copy(armHiltWorldPos).addScaledVector(armExitAxis, maxSlideDist);
        } else {
          armHiltWorldPos
            .copy(armShoulderPos)
            .addScaledVector(armWorldUp, 0.24)
            .addScaledVector(armForward, -0.18)
            .addScaledVector(armRightDir, 0.14);
          armExitAxis.copy(armWorldUp).addScaledVector(armRightDir, 0.42).normalize();
          maxSlideDist = 0.36;
          armExitHighPos.copy(armHiltWorldPos).addScaledVector(armExitAxis, maxSlideDist);
        }

        // Stable right-side lateral elbow poles (never swings behind back or twists inward)
        armPoleReach
          .copy(armRightDir)
          .multiplyScalar(0.96)
          .addScaledVector(armForward, 0.16)
          .addScaledVector(armWorldUp, 0.18)
          .normalize();
        armPoleExtract
          .copy(armRightDir)
          .multiplyScalar(0.95)
          .addScaledVector(armForward, 0.12)
          .addScaledVector(armWorldUp, 0.30)
          .normalize();
        armPoleCarry
          .copy(armRightDir)
          .multiplyScalar(0.92)
          .addScaledVector(armForward, -0.14)
          .addScaledVector(armWorldUp, 0.04)
          .normalize();

        let armWeight = 1;
        let headClearWeight = 0;
        let wristAlignWeight = 0;
        let carrySettleWeight = 0;
        let fistWeight = 0;

        if (p < 0.16) {
          // Phase 1 (~0.38s): lift an OPEN, relaxed right hand up to the right-shoulder hilt
          const u = THREE.MathUtils.smoothstep(p, 0, 0.16);
          armWeight = THREE.MathUtils.smoothstep(p, 0, 0.12);
          armBezierP1
            .copy(armShoulderPos)
            .addScaledVector(armRightDir, 0.30)
            .addScaledVector(armForward, 0.12)
            .addScaledVector(armWorldUp, -0.10);
          armBezierP2
            .copy(armShoulderPos)
            .addScaledVector(armRightDir, 0.34)
            .addScaledVector(armForward, -0.02)
            .addScaledVector(armWorldUp, 0.28);
          evalCubicBezier(armRestHandPos, armBezierP1, armBezierP2, armHiltWorldPos, u, armTargetPos);
          armPoleDir.copy(armPoleReach);
          headClearWeight = Math.sin(u * Math.PI) * 0.9;
          wristAlignWeight = THREE.MathUtils.smoothstep(p, 0.08, 0.16);
          fistWeight = 0;
        } else if (p < 0.25) {
          // Phase 1b (~0.22s): visible grab-and-clench window right on the hilt (0% steel exposed).
          // Keep headClearWeight = 0 so the hand never drifts off the handle.
          armTargetPos.copy(armHiltWorldPos);
          armPoleDir.copy(armPoleReach).lerp(armPoleExtract, THREE.MathUtils.smoothstep(p, 0.16, 0.25)).normalize();
          headClearWeight = 0;
          wristAlignWeight = 1;
          fistWeight = THREE.MathUtils.smoothstep(p, 0.16, 0.24);
        } else if (p < 0.75) {
          // Phase 2 (~1.20s): slow, continuous blade emergence / immersion strictly along scabbard axis
          // headClearWeight = 0 keeps the closed fist pinned dead-center on the yellow tsuka!
          const linU = THREE.MathUtils.clamp((p - 0.25) / 0.50, 0, 1);
          const easeU = THREE.MathUtils.smoothstep(linU, 0, 1);
          const pullU = linU * 0.5 + easeU * 0.5;
          armTargetPos.lerpVectors(armHiltWorldPos, armExitHighPos, pullU);
          armPoleDir.copy(armPoleExtract);
          headClearWeight = 0;
          wristAlignWeight = 1;
          fistWeight = 1;
        } else {
          // Phase 3 (~0.60s): continuous right-side follow-through forward & down into calm 15% hold
          // (on sheath 1->0: lifts the 100% CLOSED FIST holding the katana — never an open palm!)
          const u = THREE.MathUtils.smoothstep(p, 0.75, 1.0);
          armBezierP1
            .copy(armExitHighPos)
            .addScaledVector(armExitAxis, 0.08)
            .addScaledVector(armRightDir, 0.14)
            .addScaledVector(armForward, 0.22);
          armBezierP2
            .copy(armShoulderPos)
            .addScaledVector(armRightDir, 0.30)
            .addScaledVector(armForward, 0.28)
            .addScaledVector(armWorldUp, -0.04);
          evalCubicBezier(armExitHighPos, armBezierP1, armBezierP2, armHoldHandPos, u, armTargetPos);
          armPoleDir.copy(armPoleExtract).lerp(armPoleCarry, u).normalize();
          headClearWeight = Math.sin((1 - u) * Math.PI * 0.5) * 0.7;
          wristAlignWeight = 1 - THREE.MathUtils.smoothstep(p, 0.75, 0.96);
          carrySettleWeight = u * u;
          fistWeight = 1;
        }

        // Keep hand strictly outside head radius along the RIGHT lateral side
        if (headBone && headClearWeight > 0.01) {
          headBone.getWorldPosition(armHeadWorldPos);
          armHeadDelta.subVectors(armTargetPos, armHeadWorldPos);
          const distToHead = armHeadDelta.length();
          const safeHeadRadius = 0.27;
          if (distToHead < safeHeadRadius) {
            armHeadPushDir
              .copy(armRightDir)
              .multiplyScalar(0.92)
              .addScaledVector(armWorldUp, 0.28)
              .addScaledVector(armForward, 0.14)
              .normalize();
            armTargetPos.addScaledVector(armHeadPushDir, (safeHeadRadius - distToHead) * headClearWeight);
          }
        }

        // Anatomical swap inside the closed-fist grip window (p = 0.22), identical in reverse!
        const swordInHand = p >= 0.22;
        if (scabbardHilt) scabbardHilt.visible = !swordInHand;
        if (katanaHandGroup) katanaHandGroup.visible = swordInHand;

        // Gentle scapulohumeral rhythm proportional to arm elevation (zero forced shoulder twist)
        if (clavicleR) {
          const elevNorm = THREE.MathUtils.clamp(
            (armTargetPos.y - armShoulderPos.y + 0.12) / 0.55,
            0,
            1
          );
          const scapWeight = p < 0.16
            ? elevNorm * THREE.MathUtils.smoothstep(p, 0, 0.14)
            : p > 0.75
              ? elevNorm * (1 - THREE.MathUtils.smoothstep(p, 0.80, 1.0))
              : elevNorm;
          if (scapWeight > 0.005) {
            rotateBoneWorld(clavicleR, armForward, THREE.MathUtils.degToRad(-15) * scapWeight);
            const retractWeight = p < 0.75 ? scapWeight * 0.35 : scapWeight * 0.2 * (1 - carrySettleWeight);
            rotateBoneWorld(clavicleR, armWorldUp, THREE.MathUtils.degToRad(-4) * retractWeight);
          }
        }

        // Helper: live center of the clenched right fist from finger bones (falls back to forearm-to-palm offset on classic rig)
        const computeRightFistCenterWorld = (out: THREE.Vector3): boolean => {
          if (!hand) return false;
          if (!isClassicVisible && activeBody) {
            const idx2 = activeBody.getObjectByName('index_02_r');
            const mid1 = activeBody.getObjectByName('middle_01_r');
            const mid2 = activeBody.getObjectByName('middle_02_r');
            const ring1 = activeBody.getObjectByName('ring_01_r');
            const ring2 = activeBody.getObjectByName('ring_02_r');
            let count = 0;
            out.set(0, 0, 0);
            for (const bone of [idx2, mid1, mid2, ring1, ring2]) {
              if (!bone) continue;
              bone.getWorldPosition(armFistTmp);
              out.add(armFistTmp);
              count++;
            }
            if (count >= 2) {
              out.divideScalar(count);
              return true;
            }
          }
          hand.getWorldPosition(out);
          if (lowerArm) {
            lowerArm.getWorldPosition(armFistTmp);
            armFistDir.subVectors(out, armFistTmp);
            if (armFistDir.lengthSq() > 1e-6) {
              armFistDir.normalize();
              out.addScaledVector(armFistDir, 0.08);
            }
          }
          return true;
        };

        // Helper: apply bounded physiological wrist alignment (±42° max — zero 180° flip)
        const applyBoundedWristAlign = () => {
          if (wristAlignWeight <= 0.005 || !katanaHandGroup) return;
          gameHero.mesh.updateMatrixWorld(true);
          katanaHandGroup.getWorldQuaternion(bladeNativeWorldQuat);
          wristBladeDir.set(0, 1, 0).applyQuaternion(bladeNativeWorldQuat).normalize();
          wristDesiredBladeDir.copy(armExitAxis).negate();
          wristDeltaQuat.setFromUnitVectors(wristBladeDir, wristDesiredBladeDir);
          const wAbs = THREE.MathUtils.clamp(Math.abs(wristDeltaQuat.w), 0, 1);
          const rawWristAngle = 2 * Math.acos(wAbs);
          const maxWristRad = THREE.MathUtils.degToRad(42);
          const angleCap = rawWristAngle > 1e-4 ? Math.min(1, maxWristRad / rawWristAngle) : 0;
          wristBlendedQuat.copy(armIdentityQuat).slerp(wristDeltaQuat, wristAlignWeight * angleCap);
          if (hand.parent) {
            hand.parent.getWorldQuaternion(armParentWorld);
            armParentWorldInv.copy(armParentWorld).invert();
            armLocalDelta.copy(armParentWorldInv).multiply(wristBlendedQuat).multiply(armParentWorld);
            hand.quaternion.premultiply(armLocalDelta).normalize();
          }
        };

        // Clench right hand tightly into a fist BEFORE solving final grip alignment
        // (open during 0.00..0.16 reach, closes tightly on hilt 0.16..0.24, stays 100% locked from 0.24..1.00).
        applyTightRightFist(fistWeight);

        // Solve world-space two-bone reach/draw arc with 3-pass exact fist-on-hilt convergence
        // so the closed FIST center sits within ~1mm of the yellow tsuka even with wrist alignment active.
        if (p < 0.75) {
          armDesiredGripPos.copy(armTargetPos);
          armWristTargetPos.copy(armDesiredGripPos);
          const iterations = armWeight > 0.1 ? 3 : 1;
          for (let it = 0; it < iterations; it++) {
            upperArm.quaternion.copy(gestureBaseUpper);
            lowerArm.quaternion.copy(gestureBaseLower);
            hand.quaternion.copy(gestureBaseHand);
            aimArmTwoBoneWorld(upperArm, lowerArm, hand, armWristTargetPos, armPoleDir, armWeight);
            applyBoundedWristAlign();
            if (it < iterations - 1) {
              gameHero.mesh.updateMatrixWorld(true);
              if (computeRightFistCenterWorld(armFistWorldPos)) {
                armFistErr.subVectors(armDesiredGripPos, armFistWorldPos);
                if (armFistErr.lengthSq() < 1e-6) break;
                armWristTargetPos.addScaledVector(armFistErr, armWeight);
              }
            }
          }
        } else {
          aimArmTwoBoneWorld(upperArm, lowerArm, hand, armTargetPos, armPoleDir, 1 - carrySettleWeight);
          applyCalmElbowCarryPose(KATANA_HOLD_BEND_DEG, carrySettleWeight);
          applyBoundedWristAlign();
        }

        // Synchronize blade tightly with the clenched fist center & clip blade cleanly at the exact scabbard mouth
        if (swordInHand && katanaHandGroup && katanaHandGroup.parent && scabbardGroup) {
          savedKatanaHand = katanaHandGroup;
          savedKatanaHandPos.copy(katanaHandGroup.position);
          savedKatanaHandQuat.copy(katanaHandGroup.quaternion);
          savedKatanaHandScale.copy(katanaHandGroup.scale);

          gameHero.mesh.updateMatrixWorld(true);
          hand.getWorldPosition(armSolvedHandPos);
          const hasFist = computeRightFistCenterWorld(armFistWorldPos);
          const solvedGripPos = hasFist ? armFistWorldPos : armSolvedHandPos;
          katanaHandGroup.matrixWorld.decompose(
            bladeNativeWorldPos,
            bladeNativeWorldQuat,
            bladeNativeWorldScale
          );

          const handBlendU = THREE.MathUtils.smoothstep(p, 0.75, 0.99);

          // Exact slide along the scabbard axis driven strictly by the live clenched fist (0mm drift!)
          bladeTmpVec.subVectors(solvedGripPos, armHiltWorldPos);
          const handProjectedSlide = THREE.MathUtils.clamp(bladeTmpVec.dot(armExitAxis), 0, maxSlideDist);

          // Account for upper-tsuka pivot shift so the scabbard seam stays locked during 0.00..0.75
          bladeLocalOffset.set(
            0,
            0.39 - (0.09 - KATANA_GRIP_PIVOT_SHIFT) + handProjectedSlide / KATANA_LENGTH_SCALE,
            0
          );
          bladeScabbardWorldPos.copy(bladeLocalOffset).applyMatrix4(scabbardGroup.matrixWorld);
          bladeScabbardWorldQuat.multiply(bladeFlipZQuat);

          if (p < 0.75) {
            // Activate GPU mouth clipping plane right at the top opening of the saya (y = 0.27 local)
            armMouthWorldPos.set(0, 0.27, 0).applyMatrix4(scabbardGroup.matrixWorld);
            scabbardMouthClipPlane.setFromNormalAndCoplanarPoint(armExitAxis, armMouthWorldPos);

            bladeBlendPos.copy(bladeScabbardWorldPos);
            bladeBlendQuat.copy(bladeScabbardWorldQuat);
          } else {
            // Blade tip has cleared the scabbard: park clipping plane and lock the katana STRICTLY
            // inside the clenched fist from the very first frame of lowering (zero lag or gap!).
            scabbardMouthClipPlane.set(armWorldUp, 1e4);

            katanaCarryDir
              .copy(armForward)
              .multiplyScalar(Math.cos(KATANA_CARRY_ELEV_RAD))
              .addScaledVector(armWorldUp, Math.sin(KATANA_CARRY_ELEV_RAD))
              .addScaledVector(armRightDir, 0.14)
              .normalize();
            computeBladeBasisQuat(katanaCarryWorldQuat, katanaCarryDir, armRightDir);

            bladeBlendPos.copy(solvedGripPos);
            bladeBlendQuat.copy(bladeScabbardWorldQuat).slerp(katanaCarryWorldQuat, handBlendU);
          }

          bladeDesiredWorldMat.compose(bladeBlendPos, bladeBlendQuat, bladeNativeWorldScale);
          bladeParentWorldMatInv.copy(katanaHandGroup.parent.matrixWorld).invert();
          bladeLocalMat.multiplyMatrices(bladeParentWorldMatInv, bladeDesiredWorldMat);
          bladeLocalMat.decompose(
            katanaHandGroup.position,
            katanaHandGroup.quaternion,
            katanaHandGroup.scale
          );
        }
      } else if (calmKatanaHoldBlend > 0.001 && !isActiveCombat && isCalmLocomotion) {
        // Calm idle/walk carry OR full coordinated 4-phase diagonal katana strike (kesa-giri)
        // against an opponent straight ahead (+Z): torso coil -> subtle clavicle -> shoulder swing ->
        // strict 1-DOF anatomical elbow hinge [12°, 112°] -> clenched fist & tangent blade arc.
        if (katanaRefs.katanaHandGroup) katanaRefs.katanaHandGroup.visible = true;
        if (katanaRefs.scabbardHilt) katanaRefs.scabbardHilt.visible = false;

        let combatBladeActive = false;
        const combatWeight = katanaSlashFlexBlend * calmKatanaHoldBlend;

        if (katanaSlashFlexBlend <= 0.999) {
          applyCalmElbowCarryPose(smoothedHoldBendDeg, calmKatanaHoldBlend);
          if (upperArm && lowerArm && katanaSlashFlexBlend > 0.001) {
            carryUpperQuat.copy(upperArm.quaternion);
            carryLowerQuat.copy(lowerArm.quaternion);
          }
        }

        if (combatWeight > 0.001 && upperArm && lowerArm && upperArm.parent && lowerArm.parent) {
          combatBladeActive = true;
          const cyclePhase = (armFlexElapsed % SLASH_FLEX_CYCLE_SEC) / SLASH_FLEX_CYCLE_SEC;

          let kfA: KesaKeyframe = KESA_KEYFRAMES.ready;
          let kfB: KesaKeyframe = KESA_KEYFRAMES.windup;
          let segU = 0;
          if (cyclePhase < 0.28) {
            kfA = KESA_KEYFRAMES.ready;
            kfB = KESA_KEYFRAMES.windup;
            segU = THREE.MathUtils.smoothstep(cyclePhase, 0, 0.28);
          } else if (cyclePhase < 0.36) {
            kfA = KESA_KEYFRAMES.windup;
            kfB = KESA_KEYFRAMES.earlyCut;
            const raw = (cyclePhase - 0.28) / 0.08;
            segU = raw * raw;
          } else if (cyclePhase < 0.44) {
            kfA = KESA_KEYFRAMES.earlyCut;
            kfB = KESA_KEYFRAMES.contact;
            const raw = (cyclePhase - 0.36) / 0.08;
            segU = 1 - (1 - raw) * (1 - raw);
          } else if (cyclePhase < 0.54) {
            kfA = KESA_KEYFRAMES.contact;
            kfB = KESA_KEYFRAMES.follow;
            segU = THREE.MathUtils.smoothstep(cyclePhase, 0.44, 0.54);
          } else if (cyclePhase < 0.68) {
            kfA = KESA_KEYFRAMES.follow;
            kfB = KESA_KEYFRAMES.follow;
            segU = 0;
          } else {
            kfA = KESA_KEYFRAMES.follow;
            kfB = KESA_KEYFRAMES.ready;
            segU = THREE.MathUtils.smoothstep(cyclePhase, 0.68, 1);
          }

          // Reset right arm back to base before solving the coordinated strike chain cleanly
          upperArm.quaternion.copy(gestureBaseUpper);
          lowerArm.quaternion.copy(gestureBaseLower);

          // Hero orthonormal basis locked strictly to facing direction (zero idle-clip yaw drift)
          gameHero.mesh.updateMatrixWorld(true);
          armForward.set(0, 0, 1).applyQuaternion(gameHero.mesh.quaternion).normalize();
          armRightDir.crossVectors(armForward, armWorldUp).normalize();
          armLeftAxis.crossVectors(armWorldUp, armForward).normalize();

          // 1. Subtle straight forward-back torso lean ONLY (ZERO yaw twist left or right!)
          const leanRad =
            THREE.MathUtils.degToRad(THREE.MathUtils.lerp(kfA.leanDeg, kfB.leanDeg, segU)) *
            combatWeight;
          if (spine02 && spine02.parent) {
            rotateBoneWorld(spine02, armLeftAxis, leanRad * 0.45);
          }
          if (spine03 && spine03.parent) {
            rotateBoneWorld(spine03, armLeftAxis, leanRad * 0.55);
          }

          // 2. Upper arm straight vertical combat swing directly toward opponent ahead (+Z)
          gameHero.mesh.updateMatrixWorld(true);
          upperArm.getWorldPosition(armShoulderPos);
          lowerArm.getWorldPosition(armElbowPos);
          armUpperDir.subVectors(armElbowPos, armShoulderPos).normalize();
          sampleKesaBasis(armSlashDir, kfA.u, kfB.u, segU, armForward, armRightDir, armWorldUp);

          armWorldDelta2.setFromUnitVectors(armUpperDir, armSlashDir);
          upperArm.parent.getWorldQuaternion(armParentWorld);
          armParentWorldInv.copy(armParentWorld).invert();
          armLocalDelta.copy(armParentWorldInv).multiply(armWorldDelta2).multiply(armParentWorld);
          upperArm.quaternion.premultiply(armLocalDelta).normalize();

          // 3. Strict 1-DOF anatomical elbow hinge locked to constant horizontal right axis
          //    (unit-length everywhere, mathematically zero lateral drift left or right, [12°, 112°])
          gameHero.mesh.updateMatrixWorld(true);
          upperArm.getWorldPosition(armShoulderPos);
          lowerArm.getWorldPosition(armElbowPos);
          if (hand) hand.getWorldPosition(armHandPos);
          armUpperDir.subVectors(armElbowPos, armShoulderPos).normalize();
          armLowerDir.subVectors(armHandPos, armElbowPos).normalize();

          armHingeAxis.copy(armRightDir);
          armSlashPole.crossVectors(armHingeAxis, armUpperDir).normalize();
          const combatBendDeg = THREE.MathUtils.clamp(
            THREE.MathUtils.lerp(kfA.bend, kfB.bend, segU),
            12,
            112
          );
          const combatBendRad = THREE.MathUtils.degToRad(combatBendDeg);
          armDesiredDir
            .copy(armUpperDir)
            .multiplyScalar(Math.cos(combatBendRad))
            .addScaledVector(armSlashPole, Math.sin(combatBendRad))
            .normalize();
          armWorldDelta2.setFromUnitVectors(armLowerDir, armDesiredDir);
          lowerArm.parent.getWorldQuaternion(armParentWorld);
          armParentWorldInv.copy(armParentWorld).invert();
          armLocalDelta.copy(armParentWorldInv).multiply(armWorldDelta2).multiply(armParentWorld);
          lowerArm.quaternion.premultiply(armLocalDelta).normalize();

          // Smoothly blend from calm carry pose during toggle transitions (zero dip or pop!)
          if (katanaSlashFlexBlend < 0.999) {
            upperArm.quaternion.slerp(carryUpperQuat, 1 - katanaSlashFlexBlend).normalize();
            lowerArm.quaternion.slerp(carryLowerQuat, 1 - katanaSlashFlexBlend).normalize();
          }

          // Sample matching tangent blade vector along the kesa-giri strike arc
          sampleKesaBasis(armSlashBladeDir, kfA.blade, kfB.blade, segU, armForward, armRightDir, armWorldUp);
        }

        gameHero.mesh.updateMatrixWorld(true);
        armForward.set(0, 0, 1).applyQuaternion(gameHero.mesh.quaternion).normalize();
        if (upperArm && leftShoulder) {
          upperArm.getWorldPosition(armShoulderPos);
          leftShoulder.getWorldPosition(armLeftShoulderPos);
          armRightDir.subVectors(armShoulderPos, armLeftShoulderPos).normalize();
        } else {
          armRightDir.crossVectors(armForward, armWorldUp).normalize();
        }

        // Lock katana RIGIDLY to the right wrist (hand_r) and inner palm pocket:
        // rotating the WRIST drives the exact 3-axis orthonormal blade orientation
        // (+Y blade tip, -Z sharp edge forward, +X flat right) with 0° slip inside the fist!
        const holdKatana = katanaRefs.katanaHandGroup;
        if (holdKatana && holdKatana.parent) {
          savedKatanaHand = holdKatana;
          savedKatanaHandPos.copy(holdKatana.position);
          savedKatanaHandQuat.copy(holdKatana.quaternion);
          savedKatanaHandScale.copy(holdKatana.scale);

          katanaCarryDir
            .copy(armForward)
            .multiplyScalar(Math.cos(KATANA_CARRY_ELEV_RAD))
            .addScaledVector(armWorldUp, Math.sin(KATANA_CARRY_ELEV_RAD))
            .addScaledVector(armRightDir, 0.14)
            .normalize();

          if (combatBladeActive) {
            katanaCarryDir.lerp(armSlashBladeDir, katanaSlashFlexBlend).normalize();
          }

          // Orthonormal target blade orientation (edge -Z strictly leads forward along the cut!)
          computeBladeBasisQuat(katanaCarryWorldQuat, katanaCarryDir, armRightDir);

          // Rotate the right wrist joint so the rigidly mounted katana matches target orientation
          if (hand && hand.parent) {
            gameHero.mesh.updateMatrixWorld(true);
            hand.getWorldQuaternion(handCurrWorldQuat);
            holdKatana.getWorldQuaternion(bladeNativeWorldQuat);
            // Fixed native grip offset: katana orientation relative to hand_r
            handKatanaOffsetQuat.copy(handCurrWorldQuat).invert().multiply(bladeNativeWorldQuat).normalize();
            // Required hand_r world quaternion so katana lands EXACTLY on katanaCarryWorldQuat
            handTargetWorldQuat.copy(katanaCarryWorldQuat).multiply(
              handKatanaOffsetQuat.invert()
            ).normalize();
            handBlendedWorldQuat.copy(handCurrWorldQuat).slerp(handTargetWorldQuat, calmKatanaHoldBlend).normalize();
            hand.parent.getWorldQuaternion(armParentWorld);
            armParentWorldInv.copy(armParentWorld).invert();
            hand.quaternion.copy(armParentWorldInv).multiply(handBlendedWorldQuat).normalize();
          }

          // Clench fingers & thumb tightly AFTER wrist rotation so the grip wraps cleanly around tsuka
          applyTightRightFist(calmKatanaHoldBlend);

          // Seat tsuka deep inside the inner palm-pocket tunnel (between MCP knuckles and curled PIPs)
          // while leaving holdKatana.quaternion strictly untouched at its calibrated native grip angle!
          gameHero.mesh.updateMatrixWorld(true);
          if (hand) {
            let fistValid = false;
            if (!isClassicVisible && activeBody) {
              const idx1 = activeBody.getObjectByName('index_01_r');
              const mid1 = activeBody.getObjectByName('middle_01_r');
              const mid2 = activeBody.getObjectByName('middle_02_r');
              const ring1 = activeBody.getObjectByName('ring_01_r');
              const ring2 = activeBody.getObjectByName('ring_02_r');
              const pnk1 = activeBody.getObjectByName('pinky_01_r');
              let count = 0;
              armFistWorldPos.set(0, 0, 0);
              for (const bone of [idx1, mid1, mid2, ring1, ring2, pnk1]) {
                if (!bone) continue;
                bone.getWorldPosition(armFistTmp);
                armFistWorldPos.add(armFistTmp);
                count++;
              }
              if (count >= 2) {
                armFistWorldPos.divideScalar(count);
                // Nudge slightly deeper toward the palm root (hand_r) so tsuka seats flush inside the fist
                hand.getWorldPosition(armFistTmp);
                armFistWorldPos.lerp(armFistTmp, 0.22);
                fistValid = true;
              }
            }
            if (!fistValid) {
              hand.getWorldPosition(armFistWorldPos);
              if (lowerArm) {
                lowerArm.getWorldPosition(armFistTmp);
                armFistDir.subVectors(armFistWorldPos, armFistTmp);
                if (armFistDir.lengthSq() > 1e-6) {
                  armFistDir.normalize();
                  armFistWorldPos.addScaledVector(armFistDir, 0.065);
                }
              }
            }
            holdKatana.parent.worldToLocal(armFistWorldPos);
            holdKatana.position.lerp(armFistWorldPos, calmKatanaHoldBlend);
          }
        } else {
          applyTightRightFist(calmKatanaHoldBlend);
        }
      } else if (armFlexBlend > 0.001 && !isActiveCombat && isCalmLocomotion) {
        // Bare-hand Сгиб–разгиб test cycle when katana is sheathed
        applyCalmElbowCarryPose(flexWaveDeg, armFlexBlend);
      } else if (!isActiveCombat && katanaDrawProgress >= 0.5) {
        // Keep katana visibly gripped in a tightly closed fist during sprint/crouch/slide/air transitions
        if (katanaRefs.katanaHandGroup) katanaRefs.katanaHandGroup.visible = true;
        if (katanaRefs.scabbardHilt) katanaRefs.scabbardHilt.visible = false;
        applyTightRightFist(1);
      } else if (!isActiveCombat && katanaDrawProgress < 0.5) {
        if (katanaRefs.katanaHandGroup) katanaRefs.katanaHandGroup.visible = false;
        if (katanaRefs.scabbardHilt) katanaRefs.scabbardHilt.visible = true;
      }

      // 1:1 ShadowNinjaGame Camera Damping, Wall Avoidance & Dynamic FOV
      camAngle.yaw = THREE.MathUtils.damp(camAngle.yaw, targetCamAngle.yaw, 32, dt);
      camAngle.pitch = THREE.MathUtils.damp(camAngle.pitch, targetCamAngle.pitch, 32, dt);

      const baseDist =
        cur.cameraPreset === 'close'
          ? 2.85 + zoomOffset * 0.45
          : 6.2 + Math.min(totalSpeed * 0.08, 3.2) + zoomOffset;
      let targetDist = THREE.MathUtils.clamp(baseDist, 1.35, 11.5);

      _charHead.set(physics.position.x, physics.position.y + 1.4, physics.position.z);
      _camDirNorm
        .set(
          Math.sin(camAngle.yaw) * Math.cos(camAngle.pitch),
          Math.sin(camAngle.pitch),
          Math.cos(camAngle.yaw) * Math.cos(camAngle.pitch)
        )
        .normalize();

      for (const b of ancientWorld.buildings) {
        if (Math.abs(b.center.x - _charHead.x) > 34 || Math.abs(b.center.z - _charHead.z) > 34) continue;
        for (let stepD = 1.6; stepD <= targetDist; stepD += 0.8) {
          _testPos.copy(_charHead).addScaledVector(_camDirNorm, stepD);
          const insideHoriz =
            b.shape === 'cylinder' && b.radius
              ? Math.hypot(_testPos.x - b.center.x, _testPos.z - b.center.z) <= b.radius + 0.4
              : _testPos.x >= b.box.min.x - 0.4 &&
                _testPos.x <= b.box.max.x + 0.4 &&
                _testPos.z >= b.box.min.z - 0.4 &&
                _testPos.z <= b.box.max.z + 0.4;
          if (insideHoriz && _testPos.y <= b.roofY && _testPos.y >= b.box.min.y) {
            targetDist = Math.max(1.35, stepD - 0.6);
            break;
          }
        }
      }

      camAngle.distance = THREE.MathUtils.damp(camAngle.distance, targetDist, 14, dt);

      const heightOffset = cur.cameraPreset === 'close' ? 1.18 : 1.8;
      _camOffset.set(
        Math.sin(camAngle.yaw) * Math.cos(camAngle.pitch) * camAngle.distance,
        Math.sin(camAngle.pitch) * camAngle.distance + heightOffset,
        Math.cos(camAngle.yaw) * Math.cos(camAngle.pitch) * camAngle.distance
      );

      const suppressLookAhead = effectiveIsInCombat || cur.cameraPreset === 'close';
      const desiredLookAheadX = suppressLookAhead
        ? 0
        : THREE.MathUtils.clamp(physics.velocity.x * 0.065, -2.4, 2.4);
      const desiredLookAheadY = suppressLookAhead
        ? 0
        : THREE.MathUtils.clamp(physics.velocity.y * 0.03, -1.0, 1.0);
      const desiredLookAheadZ = suppressLookAhead
        ? 0
        : THREE.MathUtils.clamp(physics.velocity.z * 0.065, -2.4, 2.4);

      camLookAhead.x = THREE.MathUtils.damp(camLookAhead.x, desiredLookAheadX, 7, rawDt);
      camLookAhead.y = THREE.MathUtils.damp(camLookAhead.y, desiredLookAheadY, 7, rawDt);
      camLookAhead.z = THREE.MathUtils.damp(camLookAhead.z, desiredLookAheadZ, 7, rawDt);

      _targetCamPos.copy(physics.position).add(_camOffset);
      camera.position.x = THREE.MathUtils.damp(camera.position.x, _targetCamPos.x, 16, rawDt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, _targetCamPos.y, 16, rawDt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, _targetCamPos.z, 16, rawDt);

      const lookY = cur.cameraPreset === 'close' ? 1.08 : 1.2;
      _camTarget.set(
        physics.position.x + camLookAhead.x,
        physics.position.y + lookY + camLookAhead.y,
        physics.position.z + camLookAhead.z
      );
      camera.lookAt(_camTarget);

      const targetFov =
        cur.cameraPreset === 'close' ? 48 : 62 + Math.min(totalSpeed * 0.55, 24);
      camera.fov = THREE.MathUtils.damp(camera.fov, targetFov, 9, rawDt);
      camera.updateProjectionMatrix();

      globalSky.update(camera.position, skyCol, fogCol, 0.92);
      renderer.render(scene, camera);

      if (now - lastUiReportTime > 90) {
        lastUiReportTime = now;
        const activeTelemetryBody = gameHero.mesh.children.find((child) => child.visible);
        const classicTelemetryBody = gameHero.mesh.children[0];
        const isClassicTelemetry = activeTelemetryBody === classicTelemetryBody;
        const measureLiveElbow = (
          upper: THREE.Object3D | null | undefined,
          lower: THREE.Object3D | null | undefined,
          hand: THREE.Object3D | null | undefined
        ): number => {
          if (!upper || !lower || !hand) return 0;
          upper.getWorldPosition(armShoulderPos);
          lower.getWorldPosition(armElbowPos);
          hand.getWorldPosition(armHandPos);
          armUpperDir.subVectors(armElbowPos, armShoulderPos);
          armLowerDir.subVectors(armHandPos, armElbowPos);
          if (armUpperDir.lengthSq() < 1e-6 || armLowerDir.lengthSq() < 1e-6) return 0;
          armUpperDir.normalize();
          armLowerDir.normalize();
          return Math.round(
            THREE.MathUtils.radToDeg(Math.acos(THREE.MathUtils.clamp(armUpperDir.dot(armLowerDir), -1, 1)))
          );
        };
        gameHero.mesh.updateMatrixWorld(true);
        const rightElbowDeg = measureLiveElbow(
          isClassicTelemetry ? gameHero.rig.rightUpperArm : activeTelemetryBody?.getObjectByName('upperarm_r'),
          isClassicTelemetry ? gameHero.rig.rightForearm : activeTelemetryBody?.getObjectByName('lowerarm_r'),
          isClassicTelemetry ? gameHero.rig.rightHand : activeTelemetryBody?.getObjectByName('hand_r')
        );
        const leftElbowDeg = measureLiveElbow(
          isClassicTelemetry ? gameHero.rig.leftUpperArm : activeTelemetryBody?.getObjectByName('upperarm_l'),
          isClassicTelemetry ? gameHero.rig.leftForearm : activeTelemetryBody?.getObjectByName('lowerarm_l'),
          isClassicTelemetry ? gameHero.rig.leftHand : activeTelemetryBody?.getObjectByName('hand_l')
        );
        onTelemetryRef.current?.({
          mocapReady: gameHero.isMocapReady(),
          activeVersion: gameHero.getHeroVersion(),
          isAttacking,
          comboStep: currentComboStep,
          speedMps: Math.round(horizSpeed * 10) / 10,
          rightElbowDeg,
          leftElbowDeg,
        });
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        animId = requestAnimationFrame(tick);
      }
    };

    if (isSoftwareGl) {
      timeoutId = window.setTimeout(tick, 16);
    } else {
      animId = requestAnimationFrame(tick);
    }

    return () => {
      disposed = true;
      resetCameraFnRef.current = null;
      resetHeroFnRef.current = null;
      cancelAnimationFrame(animId);
      clearTimeout(timeoutId);
      ro.disconnect();
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      dom.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('wheel', onWheel);
      dom.removeEventListener('contextmenu', onContextMenu);
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('webglcontextrestored', onContextRestored);

      gameHero.dispose();
      ancientWorld.dispose();
      globalSky.dispose();
      rainGeom.dispose();
      rainMat.dispose();
      envRT?.dispose();
      pmremGen?.dispose();
      renderer.dispose();

      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  return (
    <div ref={mountRef} className="relative w-full h-full overflow-hidden bg-[#060d1f] cursor-grab active:cursor-grabbing">
      {contextLost && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#060d1f]/95 text-slate-200 text-sm font-mono">
          WebGL context lost — restoring Ancient East...
        </div>
      )}
    </div>
  );
};

