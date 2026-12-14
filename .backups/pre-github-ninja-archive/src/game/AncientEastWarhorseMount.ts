import * as THREE from 'three';

/**
 * AncientEastWarhorseMount: Rideable 12-part Armored Samurai Warhorse (#19)
 * Features articulated legs with iron greaves/hooves, gilded chanfron head armor,
 * neck/head bob, billowing crimson war banner, saddlebow paper lantern, wet-slate
 * ground reflection streak, and Zero-GC trot/gallop/hurdle procedural animation.
 */
export class AncientEastWarhorseMount {
  public group = new THREE.Group();
  public parkedPos = new THREE.Vector3(6.5, 0, -10.5);
  public parkedYaw = -0.45;
  public isMounted = false;
  public visible = false;

  private legPivots: THREE.Group[] = []; // [FL, FR, BL, BR]
  private neckGroup = new THREE.Group();
  private tailPivot = new THREE.Group();
  private bannerPivot = new THREE.Group();
  private lanternLight: THREE.PointLight | null = null;

  private gaitPhase = 0;
  private lastBeatQuarter = -1;
  private animTime = 0;
  private geoms: THREE.BufferGeometry[] = [];
  private mats: THREE.Material[] = [];

  constructor(enablePointLight = true) {
    const hideMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e140e, roughness: 0.56, metalness: 0.08 })
    );
    const bardingMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x171e2b, roughness: 0.36, metalness: 0.72 })
    );
    const goldMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0xd4a12a, roughness: 0.28, metalness: 0.85 })
    );
    const lacquerMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.32, metalness: 0.22 })
    );
    const crimsonMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65, side: THREE.DoubleSide })
    );
    const maneMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.82 })
    );
    const lanternMat = this.trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 1.9,
        roughness: 0.4,
      })
    );

    // 1. Sculpted Muscular Torso + Chest + Haunch + Samurai Barding
    const torso = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.43, 0.47, 1.88, 12)), hideMat);
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 1.28, 0);
    torso.castShadow = true;

    const chest = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.46, 10, 8)), hideMat);
    chest.position.set(0, 1.32, 0.72);
    const haunch = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.48, 10, 8)), hideMat);
    haunch.position.set(0, 1.3, -0.72);

    const barding = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.98, 0.72, 1.5)), bardingMat);
    barding.position.set(0, 1.28, 0.04);

    // Trim plates along barding
    for (const sx of [-0.5, 0.5]) {
      const trim = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.04, 0.12, 1.46)), goldMat);
      trim.position.set(sx, 1.02, 0.04);
      this.group.add(trim);
    }

    // 2. Lacquered Samurai Saddle, Pommel, Cantle & Bronze Stirrups
    const saddle = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.68, 0.24, 0.78)), lacquerMat);
    saddle.position.set(0, 1.72, -0.05);
    const pommel = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.64, 0.28, 0.12)), goldMat);
    pommel.position.set(0, 1.86, 0.3);
    const cantle = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.62, 0.24, 0.12)), crimsonMat);
    cantle.position.set(0, 1.84, -0.4);

    for (const sx of [-0.46, 0.46]) {
      const strap = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.05, 0.56, 0.08)), lacquerMat);
      strap.position.set(sx, 1.35, 0.08);
      const stirrup = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.09, 0.025, 5, 10)), goldMat);
      stirrup.rotation.y = Math.PI / 2;
      stirrup.position.set(sx, 1.06, 0.08);
      this.group.add(strap, stirrup);
    }

    // 3. Articulated Neck, Head, Ears & Gilded Chanfron Armor
    this.neckGroup.position.set(0, 1.58, 0.76);
    const neck = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.21, 0.36, 1.08, 10)), hideMat);
    neck.position.set(0, 0.34, 0.22);
    neck.rotation.x = 0.52;
    const mane = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.11, 0.92, 0.22)), maneMat);
    mane.position.set(0, 0.44, 0.04);
    mane.rotation.x = 0.52;

    const head = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.36, 0.78)), hideMat);
    head.position.set(0, 0.76, 0.62);
    head.rotation.x = 0.38;
    const muzzle = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.12, 0.16, 0.34, 8)), hideMat);
    muzzle.rotation.x = Math.PI / 2 + 0.38;
    muzzle.position.set(0, 0.59, 0.94);

    for (const ex of [-0.11, 0.11]) {
      const ear = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.05, 0.18, 4)), hideMat);
      ear.position.set(ex, 0.99, 0.43);
      this.neckGroup.add(ear);
    }
    const chanfron = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.35, 0.14, 0.56)), goldMat);
    chanfron.position.set(0, 0.9, 0.66);
    chanfron.rotation.x = 0.38;
    const hornCrest = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.42, 0.12, 0.05)), goldMat);
    hornCrest.position.set(0, 1.04, 0.54);

    this.neckGroup.add(neck, mane, head, muzzle, chanfron, hornCrest);

    // 4. Saddlebow Lantern (#29 accent) + Warm Wet-Road Glow Streak
    const lampBracket = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.45, 0.06, 0.06)), goldMat);
    lampBracket.position.set(0.34, 1.88, 0.48);
    const lantern = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.095, 0.28, 8)), lanternMat);
    lantern.position.set(0.52, 1.72, 0.52);

    if (enablePointLight) {
      this.lanternLight = new THREE.PointLight(0xffb703, 2.2, 16, 1.6);
      this.lanternLight.position.set(0.55, 1.7, 0.7);
      this.group.add(this.lanternLight);
    }

    const streakCvs = document.createElement('canvas');
    streakCvs.width = 128;
    streakCvs.height = 128;
    const sCtx = streakCvs.getContext('2d')!;
    const sGrad = sCtx.createRadialGradient(64, 64, 4, 64, 64, 60);
    sGrad.addColorStop(0, 'rgba(255, 184, 56, 0.42)');
    sGrad.addColorStop(1, 'rgba(255, 184, 56, 0)');
    sCtx.fillStyle = sGrad;
    sCtx.fillRect(0, 0, 128, 128);
    const streakTex = new THREE.CanvasTexture(streakCvs);
    streakTex.colorSpace = THREE.SRGBColorSpace;
    const streakMat = this.trackMat(
      new THREE.MeshBasicMaterial({
        map: streakTex,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const roadGlow = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(2.8, 4.4)), streakMat);
    roadGlow.rotation.x = -Math.PI / 2;
    roadGlow.position.set(0.15, 0.06, 0.45);

    // 5. Flowing Tail & Sashimono Clan War Banner
    this.tailPivot.position.set(0, 1.38, -0.96);
    const tail = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.14, 0.96, 6)), maneMat);
    tail.position.set(0, -0.38, -0.18);
    tail.rotation.x = 0.42;
    this.tailPivot.add(tail);

    this.bannerPivot.position.set(0, 1.85, -0.6);
    const sPole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.025, 0.03, 1.85, 5)), goldMat);
    sPole.position.y = 0.85;
    const sFlag = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(0.46, 1.15)), crimsonMat);
    sFlag.position.set(0, 1.15, -0.25);
    this.bannerPivot.add(sPole, sFlag);

    // 6. Articulated Four Legs (FL, FR, BL, BR)
    for (const [lx, lz] of [
      [-0.27, 0.68],
      [0.27, 0.68],
      [-0.27, -0.68],
      [0.27, -0.68],
    ]) {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 1.06, lz);
      const upper = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.085, 0.56, 7)), hideMat);
      upper.position.y = -0.28;
      const greave = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.095, 0.082, 0.44, 7)), bardingMat);
      greave.position.y = -0.74;
      const hoof = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.09, 0.11, 0.15, 7)), goldMat);
      hoof.position.y = -0.99;
      pivot.add(upper, greave, hoof);
      this.group.add(pivot);
      this.legPivots.push(pivot);
    }

    this.group.add(
      torso,
      chest,
      haunch,
      barding,
      saddle,
      pommel,
      cantle,
      this.neckGroup,
      lampBracket,
      lantern,
      roadGlow,
      this.tailPivot,
      this.bannerPivot
    );

    this.group.position.copy(this.parkedPos);
    this.group.rotation.y = this.parkedYaw;
    this.group.visible = false;
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.geoms.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.mats.push(m);
    return m;
  }

  public setWorldVisibility(activeInAncientWorld: boolean) {
    this.visible = activeInAncientWorld;
    this.group.visible = activeInAncientWorld;
  }

  public mountAt(pos: THREE.Vector3, yaw: number) {
    this.isMounted = true;
    this.group.position.copy(pos);
    this.group.rotation.set(0, yaw, 0);
    this.lastBeatQuarter = -1;
  }

  public dismountAt(pos: THREE.Vector3, yaw: number) {
    this.isMounted = false;
    this.parkedPos.copy(pos);
    this.parkedYaw = yaw;
    this.group.position.copy(pos);
    this.group.rotation.set(0, yaw, 0);
  }

  public update(
    dt: number,
    playerPos: THREE.Vector3,
    facingYaw: number,
    horizSpeed: number,
    vertVel: number,
    isGrounded: boolean,
    bankAngle: number,
    onHoofBeat?: (isGallop: boolean) => void
  ) {
    if (!this.visible) return;
    this.animTime += dt;

    if (this.isMounted) {
      this.group.position.copy(playerPos);

      // Shortest-path yaw damping for horse body
      let diff = facingYaw - this.group.rotation.y;
      while (diff < -Math.PI) diff += Math.PI * 2;
      while (diff > Math.PI) diff -= Math.PI * 2;
      this.group.rotation.y += diff * Math.min(1, dt * 16);

      // Pitch tilt when leaping / descending ramps & bank roll into turns
      const targetPitch = !isGrounded ? THREE.MathUtils.clamp(-vertVel * 0.025, -0.35, 0.35) : 0;
      this.group.rotation.x = THREE.MathUtils.damp(this.group.rotation.x, targetPitch, 10, dt);
      this.group.rotation.z = THREE.MathUtils.damp(this.group.rotation.z, bankAngle * 0.65, 10, dt);

      if (isGrounded && horizSpeed > 0.6) {
        const isGallop = horizSpeed > 18.5;
        const cadence = isGallop ? 13.5 : 4.5 + horizSpeed * 0.45;
        this.gaitPhase += dt * cadence;

        const amp = THREE.MathUtils.clamp(horizSpeed / 24, 0.25, 0.85);
        // Gallop asymmetric bounding vs trot diagonal pair
        if (isGallop) {
          this.legPivots[0].rotation.x = Math.sin(this.gaitPhase) * amp;
          this.legPivots[1].rotation.x = Math.sin(this.gaitPhase + 0.45) * amp;
          this.legPivots[2].rotation.x = Math.sin(this.gaitPhase + Math.PI) * amp;
          this.legPivots[3].rotation.x = Math.sin(this.gaitPhase + Math.PI + 0.45) * amp;
        } else {
          this.legPivots[0].rotation.x = Math.sin(this.gaitPhase) * amp;
          this.legPivots[1].rotation.x = -Math.sin(this.gaitPhase) * amp;
          this.legPivots[2].rotation.x = -Math.sin(this.gaitPhase) * amp;
          this.legPivots[3].rotation.x = Math.sin(this.gaitPhase) * amp;
        }

        this.neckGroup.rotation.x = Math.sin(this.gaitPhase * 1.0) * (isGallop ? 0.14 : 0.07);
        this.tailPivot.rotation.x = 0.32 + Math.sin(this.gaitPhase) * 0.18;
        this.bannerPivot.rotation.x = -0.25 - THREE.MathUtils.clamp(horizSpeed * 0.015, 0, 0.42);

        const quarter = Math.floor(this.gaitPhase / (Math.PI * 0.62));
        if (quarter !== this.lastBeatQuarter) {
          this.lastBeatQuarter = quarter;
          onHoofBeat?.(isGallop);
        }
      } else if (!isGrounded) {
        // Hurdle jump tucked forelegs & extended hind legs!
        this.legPivots[0].rotation.x = THREE.MathUtils.damp(this.legPivots[0].rotation.x, -0.78, 12, dt);
        this.legPivots[1].rotation.x = THREE.MathUtils.damp(this.legPivots[1].rotation.x, -0.68, 12, dt);
        this.legPivots[2].rotation.x = THREE.MathUtils.damp(this.legPivots[2].rotation.x, 0.65, 12, dt);
        this.legPivots[3].rotation.x = THREE.MathUtils.damp(this.legPivots[3].rotation.x, 0.58, 12, dt);
        this.neckGroup.rotation.x = THREE.MathUtils.damp(this.neckGroup.rotation.x, 0.22, 10, dt);
      } else {
        // Calm breathing idle
        for (const lp of this.legPivots) {
          lp.rotation.x = THREE.MathUtils.damp(lp.rotation.x, 0, 12, dt);
        }
        this.neckGroup.rotation.x = Math.sin(this.animTime * 1.4) * 0.03;
        this.tailPivot.rotation.x = Math.sin(this.animTime * 2.1) * 0.08;
        this.bannerPivot.rotation.x = -0.06 + Math.sin(this.animTime * 3.2) * 0.06;
      }
    } else {
      // Parked idle grazing & tail sway
      this.group.position.copy(this.parkedPos);
      this.group.rotation.set(0, this.parkedYaw, 0);
      for (const lp of this.legPivots) {
        lp.rotation.x = THREE.MathUtils.damp(lp.rotation.x, 0, 10, dt);
      }
      this.neckGroup.rotation.x = Math.sin(this.animTime * 1.2) * 0.05;
      this.tailPivot.rotation.x = Math.sin(this.animTime * 2.4) * 0.1;
      this.bannerPivot.rotation.x = -0.04 + Math.sin(this.animTime * 2.8) * 0.05;
    }

    if (this.lanternLight) {
      this.lanternLight.intensity = 2.1 + Math.sin(this.animTime * 8.4) * 0.25;
    }
  }

  public dispose() {
    this.geoms.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
  }
}
