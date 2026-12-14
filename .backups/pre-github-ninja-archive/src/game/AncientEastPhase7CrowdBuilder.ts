import * as THREE from 'three';
import type { AncientEastMaterialSet } from './AncientEastMaterials';

export type TownsfolkArchetype =
  | 'porter'
  | 'peddler'
  | 'lantern_bearer'
  | 'townsfolk'
  | 'noble_lady'
  | 'scholar'
  | 'monk'
  | 'ronin'
  | 'performer';

type CrowdState = 'route' | 'pause' | 'yield' | 'cower' | 'flee' | 'alert';

interface TownsfolkActor {
  archetype: TownsfolkArchetype;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  head: THREE.Group;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  propPivot?: THREE.Group;
  juggleBalls?: THREE.Mesh[];

  waypoints: THREE.Vector3[];
  wpIdx: number;
  baseSpeed: number;
  isStaticPerformer?: boolean;
  performerSubKind?: 'juggler' | 'biwa';
  homeRotY: number;

  state: CrowdState;
  stateTimer: number;
  pauseCooldown: number;
  threatPos: THREE.Vector3;
  yieldOffset: THREE.Vector3;
  pos: THREE.Vector3;
  yaw: number;
  phase: number;
  strideBlend: number;
  crouchBlend: number;
  alertBlend: number;
}

export class AncientEastPhase7CrowdBuilder {
  public group = new THREE.Group();

  private actors: TownsfolkActor[] = [];
  private disposableGeoms: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  // Shared palette materials (minimal material count for high FPS)
  private kimonoTealMat: THREE.MeshStandardMaterial;
  private kimonoPlumMat: THREE.MeshStandardMaterial;
  private kimonoJadeMat: THREE.MeshStandardMaterial;
  private kimonoGoldMat: THREE.MeshStandardMaterial;
  private scholarNavyMat: THREE.MeshStandardMaterial;
  private festivalRedMat: THREE.MeshStandardMaterial;
  private charcoalCloakMat: THREE.MeshStandardMaterial;
  private hairDarkMat: THREE.MeshStandardMaterial;
  private parasolRedMat: THREE.MeshStandardMaterial;

  // Shared humanoid base geometries
  private headGeo: THREE.SphereGeometry;
  private torsoGeo: THREE.BoxGeometry;
  private robeSkirtGeo: THREE.CylinderGeometry;
  private limbGeo: THREE.BoxGeometry;
  private kasaHatGeo: THREE.ConeGeometry;

  // Zero-GC scratch helpers
  private readonly _toNext = new THREE.Vector3();
  private readonly _away = new THREE.Vector3();
  private readonly _toPlayer = new THREE.Vector3();

  constructor(private mats: AncientEastMaterialSet) {
    this.kimonoTealMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x115e59, roughness: 0.84 }));
    this.kimonoPlumMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x581c4f, roughness: 0.84 }));
    this.kimonoJadeMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x2d6a4f, roughness: 0.85 }));
    this.kimonoGoldMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.72, metalness: 0.14 }));
    this.scholarNavyMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x172554, roughness: 0.82 }));
    this.festivalRedMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.75 }));
    this.charcoalCloakMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 }));
    this.hairDarkMat = this.trackMat(new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.75 }));
    this.parasolRedMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.65, side: THREE.DoubleSide })
    );

    this.headGeo = this.trackGeo(new THREE.SphereGeometry(0.145, 9, 8));
    this.torsoGeo = this.trackGeo(new THREE.BoxGeometry(0.4, 0.56, 0.24));
    this.robeSkirtGeo = this.trackGeo(new THREE.CylinderGeometry(0.2, 0.28, 0.62, 8));
    this.limbGeo = this.trackGeo(new THREE.BoxGeometry(0.125, 0.5, 0.125));
    this.kasaHatGeo = this.trackGeo(new THREE.ConeGeometry(0.37, 0.2, 10));

    this.spawnDiverseTownsfolk();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeoms.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  private buildHumanoidScaffold(robeMat: THREE.Material, sashMat: THREE.Material, longSkirt = true) {
    const root = new THREE.Group();
    const bodyPivot = new THREE.Group();
    root.add(bodyPivot);

    // Legs (pivoted at hip y = 0.55)
    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.1, 0.55, 0);
    const lLegMesh = new THREE.Mesh(this.limbGeo, this.mats.burlap);
    lLegMesh.position.y = -0.25;
    leftLeg.add(lLegMesh);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.1, 0.55, 0);
    const rLegMesh = new THREE.Mesh(this.limbGeo, this.mats.burlap);
    rLegMesh.position.y = -0.25;
    rightLeg.add(rLegMesh);
    bodyPivot.add(leftLeg, rightLeg);

    if (longSkirt) {
      const skirt = new THREE.Mesh(this.robeSkirtGeo, robeMat);
      skirt.position.y = 0.44;
      bodyPivot.add(skirt);
    }

    // Torso & Obi Sash
    const torso = new THREE.Mesh(this.torsoGeo, robeMat);
    torso.position.y = 0.94;
    torso.castShadow = true;
    const obi = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.43, 0.14, 0.26)), sashMat);
    obi.position.y = 0.78;
    bodyPivot.add(torso, obi);

    // Head Group
    const head = new THREE.Group();
    head.position.set(0, 1.38, 0);
    const skull = new THREE.Mesh(this.headGeo, this.mats.npcSkin);
    head.add(skull);
    bodyPivot.add(head);

    // Left & Right Arms (pivoted at shoulder y = 1.15)
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.27, 1.15, 0);
    const lArmMesh = new THREE.Mesh(this.limbGeo, robeMat);
    lArmMesh.position.y = -0.22;
    leftArm.add(lArmMesh);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.27, 1.15, 0);
    const rArmMesh = new THREE.Mesh(this.limbGeo, robeMat);
    rArmMesh.position.y = -0.22;
    rightArm.add(rArmMesh);
    bodyPivot.add(leftArm, rightArm);

    return { root, bodyPivot, head, leftLeg, rightLeg, leftArm, rightArm };
  }

  private createArchetypeRig(archetype: TownsfolkArchetype, variantIdx: number) {
    let robeMat: THREE.Material = this.mats.npcRobeIndigo;
    let sashMat: THREE.Material = this.mats.cedar;
    let longSkirt = true;
    let propPivot: THREE.Group | undefined;
    let juggleBalls: THREE.Mesh[] | undefined;
    let performerSubKind: 'juggler' | 'biwa' = 'juggler';

    if (archetype === 'porter') {
      robeMat = this.mats.npcRobeStraw;
      sashMat = this.mats.burlap;
      longSkirt = false;
    } else if (archetype === 'peddler') {
      robeMat = variantIdx % 2 === 0 ? this.kimonoJadeMat : this.mats.npcRobeIndigo;
      sashMat = this.kimonoGoldMat;
      longSkirt = false;
    } else if (archetype === 'lantern_bearer') {
      robeMat = this.charcoalCloakMat;
      sashMat = this.mats.crimsonLacquer;
    } else if (archetype === 'townsfolk') {
      const robes = [this.kimonoTealMat, this.kimonoPlumMat, this.mats.npcRobeBurgundy, this.kimonoJadeMat];
      robeMat = robes[variantIdx % robes.length];
      sashMat = variantIdx % 2 === 0 ? this.kimonoGoldMat : this.mats.shidePaper;
    } else if (archetype === 'noble_lady') {
      robeMat = variantIdx % 2 === 0 ? this.festivalRedMat : this.kimonoPlumMat;
      sashMat = this.kimonoGoldMat;
    } else if (archetype === 'scholar') {
      robeMat = this.scholarNavyMat;
      sashMat = this.mats.shidePaper;
    } else if (archetype === 'monk') {
      robeMat = this.mats.npcRobeMonk;
      sashMat = this.mats.burlap;
    } else if (archetype === 'ronin') {
      robeMat = variantIdx % 2 === 0 ? this.charcoalCloakMat : this.mats.npcRobeIndigo;
      sashMat = this.mats.crimsonLacquer;
      longSkirt = false;
    } else if (archetype === 'performer') {
      robeMat = this.festivalRedMat;
      sashMat = this.kimonoGoldMat;
      performerSubKind = variantIdx === 1 ? 'biwa' : 'juggler';
    }

    const scaffold = this.buildHumanoidScaffold(robeMat, sashMat, longSkirt);
    const { head, bodyPivot, leftArm, rightArm } = scaffold;

    // Archetype silhouettes & signature props (3–10 distinct silhouette parts per NPC!)
    if (archetype === 'porter') {
      const hat = new THREE.Mesh(this.kasaHatGeo, this.mats.npcRobeStraw);
      hat.position.y = 0.14;
      head.add(hat);

      // Shoulder carrying pole (tenbin-bō) + swinging twin woven baskets
      const yoke = new THREE.Group();
      yoke.position.set(0, 1.24, 0.05);
      const pole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.028, 0.028, 1.45, 6)), this.mats.bamboo);
      pole.rotation.z = Math.PI / 2;
      yoke.add(pole);
      for (const sx of [-0.62, 0.62]) {
        const cord = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.012, 0.012, 0.42, 4)), this.mats.netRope);
        cord.position.set(sx, -0.2, 0);
        const basket = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 0.14, 0.28, 8)), this.mats.burlap);
        basket.position.set(sx, -0.42, 0);
        yoke.add(cord, basket);
      }
      bodyPivot.add(yoke);
      propPivot = yoke;
    } else if (archetype === 'peddler') {
      const band = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.06, 9)), this.mats.shidePaper);
      band.position.y = 0.06;
      head.add(band);

      // Wooden peddler display pack on back + brass hand-bell
      const pack = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.38, 0.56, 0.26)), this.mats.cedar);
      pack.position.set(0, 0.96, -0.25);
      const pennant = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(0.22, 0.42)), this.mats.clanBanner);
      pennant.position.set(0.14, 1.46, -0.28);
      bodyPivot.add(pack, pennant);

      const bell = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.06, 0.1, 7)), this.mats.goldBronze);
      bell.position.set(0, -0.46, 0.06);
      rightArm.add(bell);
    } else if (archetype === 'lantern_bearer') {
      const hat = new THREE.Mesh(this.kasaHatGeo, this.mats.cedar);
      hat.scale.setScalar(0.86);
      hat.position.y = 0.13;
      head.add(hat);

      // Long crooked lantern staff extending forward from right hand
      const staff = new THREE.Group();
      const pole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.022, 0.026, 1.55, 6)), this.mats.bamboo);
      pole.position.set(0, 0.12, 0.28);
      pole.rotation.x = 0.55;
      const hook = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.04, 0.04, 0.32)), this.mats.forgedIron);
      hook.position.set(0, 0.72, 0.72);
      const lan = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.13, 0.13, 0.34, 8)), this.mats.paperLanternWarm);
      lan.position.set(0, 0.48, 0.85);
      staff.add(pole, hook, lan);
      staff.position.set(0, -0.35, 0);
      rightArm.add(staff);
      propPivot = staff;
    } else if (archetype === 'townsfolk') {
      const hair = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.15, 8, 7)), this.hairDarkMat);
      hair.position.set(0, 0.04, -0.02);
      const bun = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.065, 7, 6)), this.hairDarkMat);
      bun.position.set(0, 0.16, -0.06);
      head.add(hair, bun);

      if (variantIdx % 2 === 0) {
        const fan = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.16, 0.02, 0.02, 6, 1, false, -0.6, 1.2)), this.kimonoGoldMat);
        fan.rotation.x = Math.PI / 2;
        fan.position.set(0, -0.44, 0.08);
        rightArm.add(fan);
      }
    } else if (archetype === 'noble_lady') {
      const hair = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.16, 9, 8)), this.hairDarkMat);
      hair.position.set(0, 0.04, -0.02);
      const crownBun = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.08, 7, 7)), this.hairDarkMat);
      crownBun.position.set(0, 0.19, -0.04);
      const pinL = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.01, 0.01, 0.24, 5)), this.mats.goldBronze);
      pinL.rotation.z = 0.8;
      pinL.position.set(-0.08, 0.22, -0.02);
      const pinR = pinL.clone();
      pinR.rotation.z = -0.8;
      pinR.position.x = 0.08;
      head.add(hair, crownBun, pinL, pinR);

      // Ornate Wagasa silk parasol held gracefully over left shoulder
      const parasol = new THREE.Group();
      const shaft = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.016, 0.018, 1.35, 6)), this.mats.crimsonLacquer);
      shaft.position.y = 0.48;
      const canopy = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.62, 0.24, 12, 1, true)), this.parasolRedMat);
      canopy.position.y = 1.12;
      const rim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.6, 0.014, 5, 14)), this.mats.goldBronze);
      rim.rotation.x = Math.PI / 2;
      rim.position.y = 1.02;
      parasol.add(shaft, canopy, rim);
      parasol.position.set(-0.02, -0.25, 0.08);
      parasol.rotation.x = -0.18;
      parasol.rotation.z = 0.12;
      leftArm.add(parasol);
      propPivot = parasol;
    } else if (archetype === 'scholar') {
      // Tall lacquered Eboshi court cap
      const hair = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.148, 8, 7)), this.hairDarkMat);
      hair.position.set(0, 0.03, -0.01);
      const eboshi = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.07, 0.12, 0.34, 8)), this.mats.lacquerBlack);
      eboshi.position.set(0, 0.22, -0.02);
      eboshi.rotation.x = -0.15;
      head.add(hair, eboshi);

      // Tied bamboo scroll tube in left hand + satchel
      const satchel = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.12, 0.24, 0.24)), this.mats.burlap);
      satchel.position.set(0.24, 0.68, 0.02);
      bodyPivot.add(satchel);
      const scroll = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.035, 0.035, 0.42, 7)), this.mats.parchment);
      scroll.rotation.x = Math.PI / 2 - 0.3;
      scroll.position.set(0, -0.45, 0.14);
      leftArm.add(scroll);
    } else if (archetype === 'monk') {
      if (variantIdx % 2 === 0) {
        // Deep Komusō woven basket hat (#58) + Shakuhachi flute
        const komuso = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.2, 0.23, 0.36, 10)), this.mats.npcRobeStraw);
        komuso.position.y = 0.08;
        head.add(komuso);
      } else {
        // Prayer beads (#72) around neck
        const beads = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.15, 0.025, 5, 12)), this.mats.cedar);
        beads.rotation.x = Math.PI / 2 - 0.35;
        beads.position.set(0, 1.18, 0.05);
        bodyPivot.add(beads);
      }
      const staff = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.022, 0.025, 1.65, 6)), this.mats.cedar);
      staff.position.set(0, -0.06, 0.08);
      const ring = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(0.08, 0.015, 5, 10)), this.mats.goldBronze);
      ring.position.set(0, 0.82, 0.08);
      rightArm.add(staff, ring);
    } else if (archetype === 'ronin') {
      // Wide low-slung Rōningasa hat + shoulder cloak mantle + twin Daishō katana scabbards (#41)
      const hat = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.44, 0.18, 10)), this.mats.npcRobeStraw);
      hat.position.y = 0.14;
      head.add(hat);

      const cape = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.48, 0.34, 0.3)), this.charcoalCloakMat);
      cape.position.set(0, 1.08, -0.02);
      bodyPivot.add(cape);

      for (const [len, yOff, rotX] of [
        [0.98, 0.68, 0.28],
        [0.64, 0.72, 0.42],
      ]) {
        const scabbard = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.02, 0.018, len, 6)), this.mats.lacquerBlack);
        scabbard.rotation.x = Math.PI / 2 - rotX;
        scabbard.position.set(-0.24, yOff, -0.08);
        bodyPivot.add(scabbard);
      }
    } else if (archetype === 'performer') {
      const band = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.15, 0.15, 0.07, 9)), this.festivalRedMat);
      band.position.y = 0.06;
      const topknot = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.07, 7, 6)), this.hairDarkMat);
      topknot.position.set(0, 0.17, -0.04);
      head.add(band, topknot);

      if (performerSubKind === 'biwa') {
        const biwa = new THREE.Group();
        const body = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.22, 10, 8)), this.mats.cedar);
        body.scale.set(1.0, 1.3, 0.38);
        const neck = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.06, 0.56, 0.05)), this.mats.lacquerBlack);
        neck.position.y = 0.44;
        biwa.add(body, neck);
        biwa.position.set(-0.04, 0.88, 0.2);
        biwa.rotation.z = -0.62;
        bodyPivot.add(biwa);
      } else {
        juggleBalls = [];
        for (let b = 0; b < 3; b++) {
          const ball = new THREE.Mesh(
            this.trackGeo(new THREE.SphereGeometry(0.075, 8, 7)),
            b === 0 ? this.mats.amberFlame : b === 1 ? this.mats.chiCrystal : this.mats.redLantern
          );
          ball.position.set((b - 1) * 0.22, 1.65, 0.32);
          bodyPivot.add(ball);
          juggleBalls.push(ball);
        }
      }
    }

    return {
      ...scaffold,
      propPivot,
      juggleBalls,
      performerSubKind,
    };
  }

  private addActor(
    archetype: TownsfolkArchetype,
    waypoints: [number, number, number][],
    baseSpeed: number,
    variantIdx: number,
    opts: { isStaticPerformer?: boolean; homeRotY?: number } = {}
  ) {
    const rig = this.createArchetypeRig(archetype, variantIdx);
    const pts = waypoints.map((w) => new THREE.Vector3(w[0], w[1], w[2]));
    const startPos = pts[0].clone();
    rig.root.position.copy(startPos);
    const initYaw =
      opts.homeRotY ??
      (pts.length > 1 ? Math.atan2(pts[1].x - pts[0].x, pts[1].z - pts[0].z) : 0);
    rig.root.rotation.y = initYaw;
    this.group.add(rig.root);

    this.actors.push({
      archetype,
      root: rig.root,
      bodyPivot: rig.bodyPivot,
      head: rig.head,
      leftLeg: rig.leftLeg,
      rightLeg: rig.rightLeg,
      leftArm: rig.leftArm,
      rightArm: rig.rightArm,
      propPivot: rig.propPivot,
      juggleBalls: rig.juggleBalls,
      waypoints: pts,
      wpIdx: pts.length > 1 ? 1 : 0,
      baseSpeed,
      isStaticPerformer: opts.isStaticPerformer,
      performerSubKind: rig.performerSubKind,
      homeRotY: initYaw,
      state: 'route',
      stateTimer: 0,
      pauseCooldown: 2 + ((this.actors.length * 1.7) % 5),
      threatPos: new THREE.Vector3(),
      yieldOffset: new THREE.Vector3(),
      pos: startPos,
      yaw: initYaw,
      phase: this.actors.length * 0.87,
      strideBlend: opts.isStaticPerformer ? 0 : 1,
      crouchBlend: 0,
      alertBlend: 0,
    });
  }

  private spawnDiverseTownsfolk() {
    // 1. 4 Carrying Porters (Harbor Pier <-> Market <-> Bridges <-> Storehouses)
    this.addActor('porter', [[-20, 0, 46], [-4.5, 0, 46], [12, 0, 46], [12, 0, 62], [-18, 0, 62], [-20, 0, 46]], 1.45, 0);
    this.addActor('porter', [[0, 0, -24], [0, 0, 12], [0, 2.67, 31], [0, 0, 50], [0, 0, 12]], 1.4, 1);
    this.addActor('porter', [[-36, 0, 16], [-12, 0, 16], [14, 0, 16], [28, 0, 16], [28, 0, -14], [-12, 0, -14]], 1.5, 2);
    this.addActor('porter', [[25, 0, 52], [39.5, 0, 52], [39.5, 0, 77], [21, 0, 77], [25, 0, 52]], 1.42, 3);

    // 2. 4 Street Peddlers (Market lanes, Ramen stall, cross avenues)
    this.addActor('peddler', [[-14, 0, 50], [12, 0, 50], [16, 0, 66], [-16, 0, 66], [-14, 0, 50]], 1.55, 0);
    this.addActor('peddler', [[-20, 0, -14], [18, 0, -14], [44, 0, -14], [44, 0, -2], [18, 0, -14]], 1.6, 1);
    this.addActor('peddler', [[-48, 0, -14], [-48, 0, 12], [-24, 0, 12], [-24, 0, -14]], 1.52, 2);
    this.addActor('peddler', [[-6, 0, 79], [8, 0, 79], [8, 0, 50], [-6, 0, 50]], 1.58, 3);

    // 3. 4 Night Lantern-Bearers walking tight lantern alleys & waterfronts
    this.addActor('lantern_bearer', [[-63, 0, -24], [-63, 0, 14], [-48, 0, 14], [-63, 0, 14]], 1.65, 0);
    this.addActor('lantern_bearer', [[61.5, 0, -50], [61.5, 0, 4], [46, 0, 4], [61.5, 0, 4]], 1.68, 1);
    this.addActor('lantern_bearer', [[-42, 0, 48], [-42, 0, 78], [-58, 0, 78], [-42, 0, 78]], 1.62, 2);
    this.addActor('lantern_bearer', [[39.5, 0, 50], [39.5, 0, 82], [58, 0, 82], [39.5, 0, 82]], 1.65, 3);

    // 4. 8 Kimono Townsfolk bustling across avenues, squares & courtyards
    this.addActor('townsfolk', [[-2.4, 0, -32], [-2.4, 0, 12], [-2.4, 2.67, 31], [-2.4, 0, 78]], 1.75, 0);
    this.addActor('townsfolk', [[2.4, 0, 78], [2.4, 2.67, 31], [2.4, 0, 12], [2.4, 0, -32]], 1.7, 1);
    this.addActor('townsfolk', [[-50, 0, -2], [-50, 0, -18], [-38, 0, -18], [-38, 0, -2]], 1.65, 2);
    this.addActor('townsfolk', [[46, 0, -14], [46, 0, 2], [22, 0, 2], [22, 0, -14]], 1.72, 3);
    this.addActor('townsfolk', [[-10, 0, 57], [-10, 0, 64], [-4, 0, 64], [-4, 0, 56]], 1.25, 4);
    this.addActor('townsfolk', [[-20, 0, -18], [-22, 0, -12], [-16, 0, -12], [-20, 0, -18]], 1.35, 5);
    this.addActor('townsfolk', [[-56, 0, 62], [-56, 0, 70], [-45, 0, 70], [-45, 0, 62]], 1.55, 6);
    this.addActor('townsfolk', [[44, 0, 64], [58, 0, 64], [58, 0, 52], [44, 0, 52]], 1.6, 7);

    // 5. 3 Noble Ladies with silk parasols
    this.addActor('noble_lady', [[25, 0, -16], [25, 0, 14], [6, 0, 14], [6, 0, -22], [25, 0, -16]], 1.25, 0);
    this.addActor('noble_lady', [[-6, 0, -34], [6, 0, -34], [6, 0, -64], [-6, 0, -64]], 1.2, 1);
    this.addActor('noble_lady', [[-1.6, 0, 48], [-1.6, 2.67, 31], [-1.6, 0, 12], [1.6, 0, 12], [1.6, 0, 48]], 1.22, 2);

    // 6. 3 Scholars / Scribes (Notice board, Pagoda, Bookbinder alley)
    this.addActor('scholar', [[-16, 0, -14], [-8, 0, -14], [-8, 0, -32], [-18, 0, -20]], 1.38, 0);
    this.addActor('scholar', [[47, 0, -52], [47, 0, -34], [38, 0, -34], [38, 0, -52]], 1.35, 1);
    this.addActor('scholar', [[-8, 0, -58], [8, 0, -58], [8, 0, -68], [-8, 0, -68]], 1.32, 2);

    // 7. 3 Wandering Monks (Komusō & Temple Monks)
    this.addActor('monk', [[-38, 0, -56], [-12, 0, -56], [-12, 0, -36], [-38, 0, -36]], 1.3, 0);
    this.addActor('monk', [[46, 0, 8], [46, 0, -28], [24, 0, -28], [24, 0, 8]], 1.34, 1);
    this.addActor('monk', [[-4, 0, -40], [4, 0, -40], [4, 0, 16], [-4, 0, 16]], 1.28, 2);

    // 8. 4 Watchful Wandering Ronin
    this.addActor('ronin', [[-23, 0, -15], [-44, 0, -15], [-44, 0, 15], [-23, 0, 15]], 1.6, 0);
    this.addActor('ronin', [[44, 0, -26], [44, 0, 3], [61.5, 0, 3], [61.5, 0, -26]], 1.65, 1);
    this.addActor('ronin', [[-24, 0, 49], [24, 0, 49], [24, 0, 63], [-24, 0, 63]], 1.62, 2);
    this.addActor('ronin', [[-34, 0, -70], [34, 0, -70], [34, 0, -62], [-34, 0, -62]], 1.58, 3);

    // 9. 3 Street Performers (Market Juggler, Market Biwa Musician, Tavern Square Juggler)
    this.addActor('performer', [[-7.0, 0, 58.2]], 0, 0, { isStaticPerformer: true, homeRotY: 0.45 });
    this.addActor('performer', [[-8.4, 0, 57.6]], 0, 1, { isStaticPerformer: true, homeRotY: 0.85 });
    this.addActor('performer', [[-21.2, 0, -15.8]], 0, 2, { isStaticPerformer: true, homeRotY: 0.65 });
  }

  private sampleWalkwayY(x: number, z: number): number {
    if (Math.abs(x) <= 3.7 && z >= 13.4 && z <= 48.6) {
      if (z < 17.56) return ((z - 13.4) / 4.16) * 1.525;
      if (z <= 44.44) {
        const archT = (z - 31.0) / 13.44;
        return 1.525 + Math.max(0, 1 - archT * archT) * 1.15;
      }
      return ((48.6 - z) / 4.16) * 1.525;
    }
    return 0.04;
  }

  public notifyThreat(pos: THREE.Vector3, radius = 14, duration = 3.6) {
    const rSq = radius * radius;
    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];
      const dx = a.pos.x - pos.x;
      const dz = a.pos.z - pos.z;
      const distSq = dx * dx + dz * dz;
      if (distSq > rSq) continue;

      a.threatPos.copy(pos);
      if (a.archetype === 'ronin') {
        a.state = 'alert';
        a.stateTimer = duration + 0.8;
      } else if (a.archetype === 'monk') {
        a.state = 'pause';
        a.stateTimer = duration * 0.7;
      } else if (distSq < rSq * 0.45 && !a.isStaticPerformer) {
        a.state = 'flee';
        a.stateTimer = duration;
      } else {
        a.state = 'cower';
        a.stateTimer = duration * 0.85;
      }
    }
  }

  public update(dt: number, t: number, playerPos: THREE.Vector3, playerSpeed: number, performerBoost = false) {
    const dampFast = 1 - Math.exp(-8 * dt);
    const dampMed = 1 - Math.exp(-4.5 * dt);

    for (let i = 0; i < this.actors.length; i++) {
      const a = this.actors[i];

      // Proximity yield when player sprints past on street level
      this._toPlayer.set(playerPos.x - a.pos.x, 0, playerPos.z - a.pos.z);
      const pDistSq = this._toPlayer.x * this._toPlayer.x + this._toPlayer.z * this._toPlayer.z;
      const pDy = Math.abs(playerPos.y - a.pos.y);

      if (
        pDy < 2.2 &&
        playerSpeed > 7.5 &&
        pDistSq < 21.0 &&
        a.state !== 'flee' &&
        a.state !== 'cower' &&
        a.state !== 'alert'
      ) {
        if (a.archetype === 'ronin') {
          a.state = 'alert';
          a.stateTimer = 1.6;
          a.threatPos.copy(playerPos);
        } else {
          a.state = 'yield';
          a.stateTimer = 1.25;
          const invLen = 1 / Math.max(0.25, Math.sqrt(pDistSq));
          // Lateral step away from player
          a.yieldOffset.set(-this._toPlayer.z * invLen * 1.15, 0, this._toPlayer.x * invLen * 1.15);
        }
      }

      if (a.stateTimer > 0) {
        a.stateTimer = Math.max(0, a.stateTimer - dt);
        if (a.stateTimer === 0) {
          a.state = 'route';
          a.yieldOffset.set(0, 0, 0);
        }
      } else if (a.state === 'route' && !a.isStaticPerformer && (a.archetype === 'peddler' || a.archetype === 'scholar')) {
        a.pauseCooldown -= dt;
        if (a.pauseCooldown <= 0) {
          a.state = 'pause';
          a.stateTimer = 2.0 + (i % 3) * 0.7;
          a.pauseCooldown = 8.5 + (i % 4) * 2.2;
        }
      }

      let moveSpeed = 0;
      let targetYaw = a.yaw;
      let targetCrouch = 0;
      let targetAlert = 0;

      if (a.state === 'flee') {
        moveSpeed = a.baseSpeed * 2.25;
        this._away.set(a.pos.x - a.threatPos.x, 0, a.pos.z - a.threatPos.z);
        if (this._away.lengthSq() < 0.01) this._away.set(1, 0, 0);
        this._away.normalize();
        const nextX = a.pos.x + this._away.x * moveSpeed * dt;
        const nextZ = a.pos.z + this._away.z * moveSpeed * dt;
        // Keep away from falling into canal off-bridge
        if (Math.abs(nextX) > 3.5 && nextZ > 19.8 && nextZ < 42.2) {
          this._away.z = a.pos.z < 31 ? -0.9 : 0.9;
        }
        a.pos.x = THREE.MathUtils.clamp(a.pos.x + this._away.x * moveSpeed * dt, -76, 76);
        a.pos.z = THREE.MathUtils.clamp(a.pos.z + this._away.z * moveSpeed * dt, -72, 86);
        targetYaw = Math.atan2(this._away.x, this._away.z);
      } else if (a.state === 'cower') {
        targetCrouch = 1;
        targetYaw = Math.atan2(a.threatPos.x - a.pos.x, a.threatPos.z - a.pos.z);
      } else if (a.state === 'alert') {
        targetAlert = 1;
        targetYaw = Math.atan2(a.threatPos.x - a.pos.x, a.threatPos.z - a.pos.z);
      } else if (a.state === 'yield') {
        moveSpeed = a.baseSpeed * 0.45;
        a.pos.x += a.yieldOffset.x * dt * 1.8;
        a.pos.z += a.yieldOffset.z * dt * 1.8;
        targetYaw = Math.atan2(this._toPlayer.x, this._toPlayer.z);
      } else if (a.state === 'pause' || a.isStaticPerformer) {
        targetYaw = a.isStaticPerformer ? a.homeRotY : a.yaw;
      } else {
        // Patrol waypoint navigation
        const wp = a.waypoints[a.wpIdx];
        this._toNext.set(wp.x - a.pos.x, 0, wp.z - a.pos.z);
        const dist = this._toNext.length();
        if (dist < 0.35) {
          a.wpIdx = (a.wpIdx + 1) % a.waypoints.length;
        } else {
          moveSpeed = a.baseSpeed;
          this._toNext.multiplyScalar(1 / dist);
          a.pos.x += this._toNext.x * moveSpeed * dt;
          a.pos.z += this._toNext.z * moveSpeed * dt;
          targetYaw = Math.atan2(this._toNext.x, this._toNext.z);
        }
      }

      a.pos.y = this.sampleWalkwayY(a.pos.x, a.pos.z);
      a.root.position.copy(a.pos);

      // Smooth shortest-angle yaw damping
      let diff = targetYaw - a.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      a.yaw += diff * dampFast;
      a.root.rotation.y = a.yaw;

      // Blend animation states cleanly
      a.strideBlend += ((moveSpeed > 0.08 ? Math.min(1.6, moveSpeed / 1.45) : 0) - a.strideBlend) * dampFast;
      a.crouchBlend += (targetCrouch - a.crouchBlend) * dampFast;
      a.alertBlend += (targetAlert - a.alertBlend) * dampFast;

      // Walk stride & bob
      const swingRate = a.state === 'flee' ? 11.5 : 5.6;
      const swing = Math.sin(t * swingRate + a.phase) * 0.46 * a.strideBlend;
      a.leftLeg.rotation.x = swing;
      a.rightLeg.rotation.x = -swing;

      // Body posture (ducking when cowering, leaning into alert stance)
      a.bodyPivot.position.y = -a.crouchBlend * 0.24 - a.alertBlend * 0.08 + Math.abs(swing) * 0.04;
      a.bodyPivot.rotation.x = a.crouchBlend * 0.36 + a.alertBlend * 0.14;

      // Arms & signature performer / archetype motion
      if (a.archetype === 'performer' && a.crouchBlend < 0.25) {
        const rate = performerBoost ? 6.4 : 3.8;
        if (a.performerSubKind === 'juggler' && a.juggleBalls) {
          a.leftArm.rotation.x = -0.95 + Math.sin(t * rate + a.phase) * 0.26;
          a.rightArm.rotation.x = -0.95 - Math.sin(t * rate + a.phase) * 0.26;
          for (let b = 0; b < a.juggleBalls.length; b++) {
            const p = (t * (rate * 0.38) + b / 3) % 1;
            const arcX = Math.sin(p * Math.PI * 2) * 0.28;
            const arcY = 1.48 + Math.sin(p * Math.PI) * 0.68;
            a.juggleBalls[b].position.set(arcX, arcY, 0.32);
          }
        } else {
          // Biwa lute strumming
          a.leftArm.rotation.x = -0.82;
          a.rightArm.rotation.x = -0.75 + Math.sin(t * rate * 1.4 + a.phase) * 0.22;
        }
      } else if (a.crouchBlend > 0.2) {
        // Cover head when cowering
        a.leftArm.rotation.x = -2.1 * a.crouchBlend;
        a.rightArm.rotation.x = -2.1 * a.crouchBlend;
      } else if (a.alertBlend > 0.2) {
        // Ronin guards hilt
        a.leftArm.rotation.x = -0.45 * a.alertBlend;
        a.rightArm.rotation.x = -0.7 * a.alertBlend;
      } else {
        a.leftArm.rotation.x = -swing * 0.58;
        a.rightArm.rotation.x =
          a.archetype === 'lantern_bearer'
            ? -0.48 + Math.sin(t * 2.5 + a.phase) * 0.06
            : a.archetype === 'noble_lady'
              ? 0.05
              : swing * 0.58;
        if (a.archetype === 'noble_lady') {
          a.leftArm.rotation.x = -0.52;
        }
      }

      // Subtle head glance when player is nearby
      const lookMix = pDy < 2.2 && pDistSq < 36.0 ? 0.35 : 0;
      const headGoal = lookMix > 0 ? Math.sin(t * 1.2 + a.phase) * 0.15 : Math.sin(t * 0.9 + a.phase) * 0.12;
      a.head.rotation.y += (headGoal - a.head.rotation.y) * dampMed;

      if (a.propPivot && a.archetype === 'porter') {
        a.propPivot.rotation.z = Math.sin(t * 5.2 + a.phase) * 0.055 * a.strideBlend;
      }
    }
  }

  public dispose() {
    this.disposableGeoms.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
  }
}
