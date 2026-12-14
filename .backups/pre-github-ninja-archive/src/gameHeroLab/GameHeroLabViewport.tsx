import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { LabSecondOrderSpring } from '../characterLab/labIK';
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
    gameHero.setActiveTrophyWeapon(init.activeWeapon);
    gameHero.setLabArmMode({
      flexExtendTest: init.armFlexTestActive,
      flexTargetDeg: 68,
      deepCombatSwing: true,
    });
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
    let prevWeapon = init.activeWeapon;
    let prevKatanaDrawn = init.katanaDrawn;
    let prevMoveMode: HeroLabMoveMode = init.moveMode;
    let practiceCombatRemaining = 0;
    const flexTestSpringR = new LabSecondOrderSpring(3.2, 0.72, 0.25, 68);
    let flexTestElapsed = 0;
    let prevArmFlexActive = init.armFlexTestActive;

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
          gameHero.triggerFinisher(0, 1.08);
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
    let presetAirCooldown = 0;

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
      if (cur.activeWeapon !== prevWeapon) {
        prevWeapon = cur.activeWeapon;
        gameHero.setActiveTrophyWeapon(cur.activeWeapon);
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
          gameHero.triggerFinisher(0, 1.08);
          practiceCombatRemaining = 2.8;
        } else if (req.type === 'finisher_2') {
          gameHero.triggerFinisher(1, 1.08);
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

      if (cur.armFlexTestActive !== prevArmFlexActive) {
        prevArmFlexActive = cur.armFlexTestActive;
        if (cur.armFlexTestActive) {
          flexTestElapsed = 0;
          flexTestSpringR.reset(gameHero.getElbowAnglesDeg().right || 68);
        }
      }
      if (cur.armFlexTestActive) {
        flexTestElapsed += dt;
        const rawWave = 0.5 - 0.5 * Math.cos(flexTestElapsed * 2.6);
        const targetDeg = THREE.MathUtils.lerp(6, 134, rawWave);
        const springDegR = THREE.MathUtils.clamp(flexTestSpringR.update(dt, targetDeg), 6, 134);
        gameHero.setLabArmMode({
          flexExtendTest: true,
          flexTargetDeg: springDegR,
          deepCombatSwing: true,
        });
      } else {
        gameHero.setLabArmMode({
          flexExtendTest: false,
          deepCombatSwing: true,
        });
      }

      const isAttacking = gameHero.isAttacking();
      const effectiveIsParrying = cur.isParryingHold || pointerParryHold;
      const effectiveIsInCombat =
        cur.katanaDrawn ||
        effectiveIsParrying ||
        practiceCombatRemaining > 0 ||
        isAttacking;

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

      // Real 1:1 ShadowPhysics update inside AncientEastWorld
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

      gameHero.update(
        dt,
        physics.state,
        horizSpeed,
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
        const elbows = gameHero.getElbowAnglesDeg();
        onTelemetryRef.current?.({
          mocapReady: gameHero.isMocapReady(),
          activeVersion: gameHero.getHeroVersion(),
          isAttacking: gameHero.isAttacking(),
          comboStep: gameHero.comboStep,
          speedMps: Math.round(horizSpeed * 10) / 10,
          rightElbowDeg: elbows.right,
          leftElbowDeg: elbows.left,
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
