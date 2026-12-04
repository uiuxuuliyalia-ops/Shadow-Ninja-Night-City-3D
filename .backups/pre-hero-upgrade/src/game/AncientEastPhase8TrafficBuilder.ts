import * as THREE from 'three';
import type { AncientEastMaterialSet } from './AncientEastMaterials';
import type { TrafficVehicle } from './CityGenerator';

export type AncientTrafficKind =
  | 'lantern_carriage'
  | 'supply_ox_cart'
  | 'noble_palanquin'
  | 'night_rickshaw'
  | 'samurai_patrol'
  | 'night_courier';

interface AncientTrafficUnit {
  kind: AncientTrafficKind;
  group: THREE.Group;
  axis: 'x' | 'z';
  direction: 1 | -1;
  coord: number; // centerline coord (x when axis==='z', z when axis==='x')
  laneOffset: number;
  posAlong: number;
  minAlong: number;
  maxAlong: number;
  baseSpeed: number;
  curSpeed: number;
  phase: number;
  halfLen: number;
  halfWid: number;
  wheels: THREE.Object3D[];
  limbs: THREE.Object3D[]; // [FL, FR, BL, BR] or [L-arm/leg, R-arm/leg]
  headNode?: THREE.Object3D;
  bodyBounceNode?: THREE.Object3D;
  flagNode?: THREE.Object3D;
  vehicleRef: TrafficVehicle;
}

export type SurfaceYLookupFn = (x: number, z: number) => number;

export class AncientEastPhase8TrafficBuilder {
  public group = new THREE.Group();
  public vehicles: TrafficVehicle[] = [];

  private units: AncientTrafficUnit[] = [];
  private disposableGeoms: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  private oxHideMat: THREE.MeshStandardMaterial;
  private courierHatMat: THREE.MeshStandardMaterial;
  private samuraiArmorMat: THREE.MeshStandardMaterial;

  constructor(
    private mats: AncientEastMaterialSet,
    private getRoadY: SurfaceYLookupFn
  ) {
    this.oxHideMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x3b281c, roughness: 0.78, metalness: 0.05 })
    );
    this.courierHatMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x9a7b4f, roughness: 0.88 })
    );
    this.samuraiArmorMat = this.trackMat(
      new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.65 })
    );

    this.spawnAvenueTraffic();
  }

  private trackGeo<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeoms.push(g);
    return g;
  }

  private trackMat<T extends THREE.Material>(m: T): T {
    this.disposableMats.push(m);
    return m;
  }

  // ---------------------------------------------------------------------------
  // COMPOSITE HISTORICAL VEHICLE ASSEMBLIES (ZERO EXTERNAL ASSETS)
  // ---------------------------------------------------------------------------
  private createSpokedWheel(radius: number): THREE.Group {
    const wg = new THREE.Group();
    const rim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(radius, 0.055, 6, 14)), this.mats.forgedIron);
    rim.rotation.y = Math.PI / 2;
    const woodRim = new THREE.Mesh(this.trackGeo(new THREE.TorusGeometry(radius * 0.9, 0.045, 5, 14)), this.mats.cedar);
    woodRim.rotation.y = Math.PI / 2;
    const hub = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.11, 0.11, 0.22, 8)), this.mats.forgedIron);
    hub.rotation.z = Math.PI / 2;
    wg.add(rim, woodRim, hub);
    for (let s = 0; s < 4; s++) {
      const spoke = new THREE.Mesh(
        this.trackGeo(new THREE.CylinderGeometry(0.025, 0.025, radius * 1.78, 5)),
        this.mats.cedar
      );
      spoke.rotation.x = (s * Math.PI) / 4;
      wg.add(spoke);
    }
    return wg;
  }

  private buildAnimalRig(isOx: boolean, isArmoredHorse: boolean): {
    rig: THREE.Group;
    limbs: THREE.Object3D[];
    headNode: THREE.Object3D;
    flagNode?: THREE.Object3D;
  } {
    const rig = new THREE.Group();
    const hideMat = isOx ? this.oxHideMat : this.mats.horseHide;

    const torso = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(isOx ? 0.44 : 0.36, isOx ? 0.46 : 0.39, 1.55, 9)),
      hideMat
    );
    torso.rotation.x = Math.PI / 2;
    torso.position.set(0, 1.18, 0);
    rig.add(torso);

    if (isArmoredHorse) {
      const barding = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.84, 0.62, 1.24)), this.mats.horseBarding);
      barding.position.set(0, 1.2, 0.05);
      rig.add(barding);
    }

    const neckGroup = new THREE.Group();
    neckGroup.position.set(0, 1.56, 0.7);
    const neck = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.18, 0.28, isOx ? 0.72 : 0.92, 8)),
      hideMat
    );
    neck.rotation.x = isOx ? 0.72 : 0.48;
    neck.position.set(0, isOx ? 0.12 : 0.26, 0.14);
    const head = new THREE.Mesh(
      this.trackGeo(new THREE.BoxGeometry(isOx ? 0.36 : 0.28, isOx ? 0.38 : 0.32, isOx ? 0.56 : 0.68)),
      hideMat
    );
    head.position.set(0, isOx ? 0.22 : 0.62, isOx ? 0.48 : 0.44);
    head.rotation.x = 0.35;
    neckGroup.add(neck, head);

    if (isOx) {
      for (const side of [-1, 1]) {
        const horn = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.055, 0.42, 6)), this.mats.parchment);
        horn.position.set(side * 0.24, 0.42, 0.46);
        horn.rotation.z = -side * 0.65;
        neckGroup.add(horn);
      }
    } else if (isArmoredHorse) {
      const chanfron = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.3, 0.12, 0.46)), this.mats.goldBronze);
      chanfron.position.set(0, 0.74, 0.46);
      chanfron.rotation.x = 0.35;
      neckGroup.add(chanfron);
    }
    rig.add(neckGroup);

    const limbs: THREE.Object3D[] = [];
    for (const [lx, lz] of [
      [-0.22, 0.56],
      [0.22, 0.56],
      [-0.22, -0.56],
      [0.22, -0.56],
    ]) {
      const pivot = new THREE.Group();
      pivot.position.set(lx, 0.98, lz);
      const leg = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.085, 0.068, 0.95, 6)), hideMat);
      leg.position.y = -0.46;
      const hoof = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.08, 0.095, 0.12, 6)), this.mats.forgedIron);
      hoof.position.y = -0.92;
      pivot.add(leg, hoof);
      rig.add(pivot);
      limbs.push(pivot);
    }

    let flagNode: THREE.Object3D | undefined;
    if (isArmoredHorse) {
      const flagPivot = new THREE.Group();
      flagPivot.position.set(0, 2.2, -0.45);
      const pole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.025, 0.03, 1.55, 5)), this.mats.bamboo);
      pole.position.y = 0.55;
      const flag = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(0.42, 0.95)), this.mats.clanBanner);
      flag.position.set(0, 0.82, -0.22);
      flagPivot.add(pole, flag);
      rig.add(flagPivot);
      flagNode = flagPivot;
    }

    return { rig, limbs, headNode: neckGroup, flagNode };
  }

  private buildCarriageMesh(): {
    group: THREE.Group;
    wheels: THREE.Object3D[];
    limbs: THREE.Object3D[];
    headNode: THREE.Object3D;
  } {
    const g = new THREE.Group();
    const wheels: THREE.Object3D[] = [];

    // Horse leading at z = +2.15
    const horse = this.buildAnimalRig(false, false);
    horse.rig.position.set(0, 0, 2.15);
    g.add(horse.rig);

    // Timber hitch shafts
    for (const sx of [-0.45, 0.45]) {
      const shaft = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.08, 0.08, 2.2)), this.mats.cedar);
      shaft.position.set(sx, 0.88, 1.15);
      g.add(shaft);
    }

    // Lacquered carriage cabin at z = -0.75
    const base = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.85, 0.22, 2.55)), this.mats.cedar);
    base.position.set(0, 0.72, -0.75);
    const cabin = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.75, 1.35, 2.25)), this.mats.crimsonLacquer);
    cabin.position.set(0, 1.48, -0.75);
    const winSide = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.79, 0.62, 1.25)), this.mats.shoji);
    winSide.position.set(0, 1.62, -0.75);
    const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(2.25, 0.26, 2.7)), this.mats.roofTile);
    roof.position.set(0, 2.26, -0.75);

    // Warm front & rear carriage lanterns + dynamic wet-slate glow pool underneath!
    const frontLamp = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.16, 0.14, 0.4, 8)), this.mats.paperLanternWarm);
    frontLamp.position.set(0.75, 1.85, 0.48);
    const rearLamp = frontLamp.clone();
    rearLamp.position.set(-0.75, 1.85, -1.96);
    const glowPool = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(3.8, 6.2)), this.mats.roadReflectionStreakAmber);
    glowPool.rotation.x = -Math.PI / 2;
    glowPool.position.set(0, 0.06, 0);

    g.add(base, cabin, winSide, roof, frontLamp, rearLamp, glowPool);

    for (const [wx, wz, rad] of [
      [-1.02, 0.05, 0.52],
      [1.02, 0.05, 0.52],
      [-1.02, -1.55, 0.6],
      [1.02, -1.55, 0.6],
    ]) {
      const w = this.createSpokedWheel(rad);
      w.position.set(wx, rad, wz);
      g.add(w);
      wheels.push(w);
    }

    return { group: g, wheels, limbs: horse.limbs, headNode: horse.headNode };
  }

  private buildOxCartMesh(): {
    group: THREE.Group;
    wheels: THREE.Object3D[];
    limbs: THREE.Object3D[];
    headNode: THREE.Object3D;
  } {
    const g = new THREE.Group();
    const wheels: THREE.Object3D[] = [];

    const ox = this.buildAnimalRig(true, false);
    ox.rig.position.set(0, 0, 2.0);
    g.add(ox.rig);

    const bed = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.95, 0.18, 2.75)), this.mats.cedar);
    bed.position.set(0, 0.78, -0.75);
    const crateA = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.92, 0.78, 0.92)), this.mats.cedar);
    crateA.position.set(-0.4, 1.26, -1.1);
    const sack = new THREE.Mesh(this.trackGeo(new THREE.DodecahedronGeometry(0.56, 1)), this.mats.burlap);
    sack.scale.set(1.2, 0.78, 1.25);
    sack.position.set(0.35, 1.18, -0.35);
    const barrel = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.34, 0.34, 0.85, 8)), this.mats.sakeBarrel);
    barrel.position.set(-0.42, 1.28, -0.05);
    const lantern = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.14, 0.14, 0.38, 8)), this.mats.paperLanternWarm);
    lantern.position.set(0.95, 1.38, 0.55);
    g.add(bed, crateA, sack, barrel, lantern);

    for (const wx of [-1.08, 1.08]) {
      const w = this.createSpokedWheel(0.68);
      w.position.set(wx, 0.68, -0.75);
      g.add(w);
      wheels.push(w);
    }

    return { group: g, wheels, limbs: ox.limbs, headNode: ox.headNode };
  }

  private buildCarriedPalanquinMesh(): {
    group: THREE.Group;
    limbs: THREE.Object3D[];
    bodyBounceNode: THREE.Object3D;
  } {
    const g = new THREE.Group();
    const kago = new THREE.Group();

    for (const px of [-0.65, 0.65]) {
      const pole = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.05, 0.055, 4.8, 6)), this.mats.bamboo);
      pole.rotation.x = Math.PI / 2;
      pole.position.set(px, 1.45, 0);
      kago.add(pole);
    }
    const cab = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.22, 1.22, 1.48)), this.mats.crimsonLacquer);
    cab.position.set(0, 1.05, 0);
    const curtain = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.26, 0.75, 0.92)), this.mats.shoji);
    curtain.position.set(0, 1.12, 0);
    const roof = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.52, 0.22, 1.85)), this.mats.roofTile);
    roof.position.set(0, 1.76, 0);
    const lamp = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.15, 0.14, 0.36, 8)), this.mats.paperLanternWarm);
    lamp.position.set(0, 1.65, 1.05);
    kago.add(cab, curtain, roof, lamp);
    g.add(kago);

    const limbs: THREE.Object3D[] = [];
    for (const bz of [1.75, -1.75]) {
      const bearer = new THREE.Group();
      const torso = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 0.22, 0.68, 7)), this.mats.npcRobeIndigo);
      torso.position.y = 1.05;
      const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.15, 7, 7)), this.mats.npcSkin);
      head.position.y = 1.54;
      const hat = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.32, 0.16, 8)), this.courierHatMat);
      hat.position.y = 1.66;
      bearer.add(torso, head, hat);

      for (const lx of [-0.1, 0.1]) {
        const legPivot = new THREE.Group();
        legPivot.position.set(lx, 0.74, 0);
        const leg = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.055, 0.72, 5)), this.mats.npcRobeIndigo);
        leg.position.y = -0.36;
        legPivot.add(leg);
        bearer.add(legPivot);
        limbs.push(legPivot);
      }
      bearer.position.set(0, 0, bz);
      g.add(bearer);
    }

    const glowPool = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(2.6, 4.4)), this.mats.roadReflectionStreakRed);
    glowPool.rotation.x = -Math.PI / 2;
    glowPool.position.set(0, 0.06, 0);
    g.add(glowPool);

    return { group: g, limbs, bodyBounceNode: kago };
  }

  private buildRickshawMesh(): {
    group: THREE.Group;
    wheels: THREE.Object3D[];
    limbs: THREE.Object3D[];
  } {
    const g = new THREE.Group();
    const wheels: THREE.Object3D[] = [];

    const seat = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.95, 0.65, 1.05)), this.mats.crimsonLacquer);
    seat.position.set(0, 0.82, -0.55);
    const hood = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(1.06, 0.75, 0.72)), this.mats.lacquerBlack);
    hood.position.set(0, 1.48, -0.82);
    const lamp = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.12, 0.12, 0.32, 7)), this.mats.paperLanternWarm);
    lamp.position.set(0.54, 1.15, -0.1);
    for (const sx of [-0.36, 0.36]) {
      const shaft = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.06, 0.06, 1.6)), this.mats.cedar);
      shaft.position.set(sx, 0.82, 0.55);
      g.add(shaft);
    }
    g.add(seat, hood, lamp);

    for (const wx of [-0.62, 0.62]) {
      const w = this.createSpokedWheel(0.55);
      w.position.set(wx, 0.55, -0.55);
      g.add(w);
      wheels.push(w);
    }

    // Runner pulling cart at z = +1.15
    const runner = new THREE.Group();
    const torso = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.18, 0.21, 0.68, 7)), this.mats.npcRobeBurgundy);
    torso.position.y = 1.05;
    torso.rotation.x = 0.22;
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.15, 7, 7)), this.mats.npcSkin);
    head.position.set(0, 1.52, 0.1);
    const hat = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.34, 0.16, 8)), this.courierHatMat);
    hat.position.set(0, 1.66, 0.1);
    runner.add(torso, head, hat);

    const limbs: THREE.Object3D[] = [];
    for (const lx of [-0.1, 0.1]) {
      const lp = new THREE.Group();
      lp.position.set(lx, 0.74, 0);
      const leg = new THREE.Mesh(this.trackGeo(new THREE.CylinderGeometry(0.06, 0.055, 0.72, 5)), this.mats.lacquerBlack);
      leg.position.y = -0.36;
      lp.add(leg);
      runner.add(lp);
      limbs.push(lp);
    }
    runner.position.set(0, 0, 1.2);
    g.add(runner);

    return { group: g, wheels, limbs };
  }

  private buildMountedRiderMesh(isSamurai: boolean): {
    group: THREE.Group;
    limbs: THREE.Object3D[];
    headNode: THREE.Object3D;
    flagNode?: THREE.Object3D;
  } {
    const g = new THREE.Group();
    const horse = this.buildAnimalRig(false, isSamurai);
    g.add(horse.rig);

    // Rider seated in saddle
    const rider = new THREE.Group();
    const torso = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.22, 0.24, 0.72, 7)),
      isSamurai ? this.samuraiArmorMat : this.mats.norenIndigo
    );
    torso.position.set(0, 1.92, -0.04);
    torso.rotation.x = isSamurai ? 0.1 : 0.28;
    const head = new THREE.Mesh(this.trackGeo(new THREE.SphereGeometry(0.16, 7, 7)), this.mats.npcSkin);
    head.position.set(0, 2.42, 0.04);
    rider.add(torso, head);

    if (isSamurai) {
      const helmet = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.24, 0.24, 6)), this.samuraiArmorMat);
      helmet.position.set(0, 2.55, 0.04);
      const crest = new THREE.Mesh(this.trackGeo(new THREE.BoxGeometry(0.32, 0.14, 0.04)), this.mats.goldBronze);
      crest.position.set(0, 2.66, 0.18);
      rider.add(helmet, crest);
    } else {
      const hat = new THREE.Mesh(this.trackGeo(new THREE.ConeGeometry(0.38, 0.18, 9)), this.courierHatMat);
      hat.position.set(0, 2.58, 0.06);
      rider.add(hat);
    }

    // Saddlebow glow lantern
    const saddleLamp = new THREE.Mesh(
      this.trackGeo(new THREE.CylinderGeometry(0.11, 0.1, 0.28, 7)),
      this.mats.paperLanternWarm
    );
    saddleLamp.position.set(0.34, 1.75, 0.56);
    const glowPool = new THREE.Mesh(this.trackGeo(new THREE.PlaneGeometry(2.2, 3.6)), this.mats.roadReflectionStreakAmber);
    glowPool.rotation.x = -Math.PI / 2;
    glowPool.position.set(0, 0.06, 0.3);

    g.add(rider, saddleLamp, glowPool);
    return { group: g, limbs: horse.limbs, headNode: horse.headNode, flagNode: horse.flagNode };
  }

  // ---------------------------------------------------------------------------
  // SPAWN METROPOLIS AVENUE TRAFFIC ROUTES (TWO-WAY LANES + VIADUCTS)
  // ---------------------------------------------------------------------------
  private spawnAvenueTraffic() {
    const addUnit = (
      kind: AncientTrafficKind,
      axis: 'x' | 'z',
      coord: number,
      direction: 1 | -1,
      posAlong: number,
      minAlong: number,
      maxAlong: number,
      laneOffsetMag = 3.1
    ) => {
      const laneOffset = direction * laneOffsetMag;
      let builtGroup: THREE.Group;
      let wheels: THREE.Object3D[] = [];
      let limbs: THREE.Object3D[] = [];
      let headNode: THREE.Object3D | undefined;
      let bodyBounceNode: THREE.Object3D | undefined;
      let flagNode: THREE.Object3D | undefined;

      if (kind === 'lantern_carriage') {
        const res = this.buildCarriageMesh();
        builtGroup = res.group;
        wheels = res.wheels;
        limbs = res.limbs;
        headNode = res.headNode;
      } else if (kind === 'supply_ox_cart') {
        const res = this.buildOxCartMesh();
        builtGroup = res.group;
        wheels = res.wheels;
        limbs = res.limbs;
        headNode = res.headNode;
      } else if (kind === 'noble_palanquin') {
        const res = this.buildCarriedPalanquinMesh();
        builtGroup = res.group;
        limbs = res.limbs;
        bodyBounceNode = res.bodyBounceNode;
      } else if (kind === 'night_rickshaw') {
        const res = this.buildRickshawMesh();
        builtGroup = res.group;
        wheels = res.wheels;
        limbs = res.limbs;
      } else {
        const res = this.buildMountedRiderMesh(kind === 'samurai_patrol');
        builtGroup = res.group;
        limbs = res.limbs;
        headNode = res.headNode;
        flagNode = res.flagNode;
      }

      const speedTable: Record<AncientTrafficKind, number> = {
        lantern_carriage: 7.4,
        supply_ox_cart: 4.5,
        noble_palanquin: 4.2,
        night_rickshaw: 6.2,
        samurai_patrol: 9.2,
        night_courier: 13.8,
      };
      const baseSpeed = speedTable[kind];
      const halfLen = kind === 'lantern_carriage' || kind === 'supply_ox_cart' ? 2.8 : 2.1;
      const halfWid = kind === 'lantern_carriage' || kind === 'supply_ox_cart' ? 1.1 : 0.75;

      const wx = axis === 'z' ? coord + laneOffset : posAlong;
      const wz = axis === 'z' ? posAlong : coord + laneOffset;
      const wy = this.getRoadY(wx, wz);
      builtGroup.position.set(wx, wy, wz);
      builtGroup.rotation.y = axis === 'z' ? (direction === 1 ? 0 : Math.PI) : direction === 1 ? Math.PI / 2 : -Math.PI / 2;
      this.group.add(builtGroup);

      const vRef: TrafficVehicle = {
        group: builtGroup,
        axis,
        direction,
        speed: baseSpeed,
        baseSpeed,
        minLimit: minAlong,
        maxLimit: maxAlong,
        length: halfLen * 2,
        width: halfWid * 2,
        height: 2.4,
        currentStreetCoord: coord,
        laneOffset,
        laneIndex: direction === 1 ? 1 : 0,
        bodyRoll: 0,
      };
      this.vehicles.push(vRef);

      this.units.push({
        kind,
        group: builtGroup,
        axis,
        direction,
        coord,
        laneOffset,
        posAlong,
        minAlong,
        maxAlong,
        baseSpeed,
        curSpeed: baseSpeed,
        phase: Math.random() * Math.PI * 2,
        halfLen,
        halfWid,
        wheels,
        limbs,
        headNode,
        bodyBounceNode,
        flagNode,
        vehicleRef: vRef,
      });
    };

    // 1. N-S West & East Ring Boulevards (cross the wide arched canal bridges!)
    const ringCols = [-86, 88, -132, 134];
    const kindsCycle: AncientTrafficKind[] = [
      'lantern_carriage',
      'night_courier',
      'supply_ox_cart',
      'samurai_patrol',
      'night_rickshaw',
      'noble_palanquin',
    ];
    let kIdx = 0;
    for (const cx of ringCols) {
      for (const dir of [1, -1] as const) {
        const count = Math.abs(cx) < 100 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const p = -138 + i * (276 / count) + (dir === 1 ? 12 : -12);
          addUnit(kindsCycle[kIdx % kindsCycle.length], 'z', cx, dir, p, -152, 152, 3.0);
          kIdx++;
        }
      }
    }

    // 2. Central Axial Boulevard North & South approaches (north wall & south square)
    addUnit('noble_palanquin', 'z', 0, 1, -142, -152, -82, 2.3);
    addUnit('samurai_patrol', 'z', 0, -1, -90, -152, -82, 2.3);
    addUnit('lantern_carriage', 'z', 0, 1, 95, 52, 152, 2.4);
    addUnit('night_rickshaw', 'z', 0, -1, 138, 52, 152, 2.4);

    // 3. E-W Continuous Boulevards (z = -136, -96, 98, 138)
    for (const cz of [-136, -96, 98, 138]) {
      for (const dir of [1, -1] as const) {
        const count = Math.abs(cz) < 110 ? 4 : 3;
        for (let i = 0; i < count; i++) {
          const p = -140 + i * (280 / count) + (dir === 1 ? 14 : -14);
          addUnit(kindsCycle[kIdx % kindsCycle.length], 'x', cz, dir, p, -154, 154, 3.0);
          kIdx++;
        }
      }
    }

    // 4. Elevated Viaduct Upper-Deck Traffic (z = 118 South & z = -116 North, y = 6.4m!)
    addUnit('lantern_carriage', 'x', 118, 1, -48, -78, 80, 2.2);
    addUnit('night_courier', 'x', 118, -1, 46, -78, 80, 2.2);
    addUnit('samurai_patrol', 'x', -116, 1, -44, -78, 80, 2.2);
    addUnit('night_rickshaw', 'x', -116, -1, 44, -78, 80, 2.2);
  }

  // ---------------------------------------------------------------------------
  // ZERO-GC FRAME UPDATE: LANE YIELDING, GAIT ANIMATIONS & TERRAIN FOLLOWING
  // ---------------------------------------------------------------------------
  public update(dt: number, t: number, playerPos: THREE.Vector3) {
    const stepDt = Math.min(dt, 0.05);

    for (let i = 0; i < this.units.length; i++) {
      const u = this.units[i];
      let targetSpeed = u.baseSpeed;

      // 1. Check proximity to player so vehicles gracefully yield instead of hitting player
      const wx = u.axis === 'z' ? u.coord + u.laneOffset : u.posAlong;
      const wz = u.axis === 'z' ? u.posAlong : u.coord + u.laneOffset;
      const curY = u.group.position.y;
      if (Math.abs(playerPos.y - curY) < 2.8) {
        const dx = playerPos.x - wx;
        const dz = playerPos.z - wz;
        const dSq = dx * dx + dz * dz;
        if (dSq < 64) {
          const forwardDot = u.axis === 'z' ? dz * u.direction : dx * u.direction;
          const lateral = u.axis === 'z' ? Math.abs(dx) : Math.abs(dz);
          if (forwardDot > 0.5 && forwardDot < 7.8 && lateral < u.halfWid + 1.4) {
            targetSpeed = 0;
          }
        }
      }

      // 2. Check leading traffic unit in the same lane to maintain crisp spacing
      if (targetSpeed > 0) {
        for (let j = 0; j < this.units.length; j++) {
          if (i === j) continue;
          const other = this.units[j];
          if (other.axis !== u.axis || other.coord !== u.coord || other.direction !== u.direction) continue;
          const gap = (other.posAlong - u.posAlong) * u.direction;
          if (gap > 0 && gap < 10.5) {
            targetSpeed = Math.min(targetSpeed, Math.max(0, other.curSpeed * ((gap - 4.2) / 6.3)));
          }
        }
      }

      u.curSpeed = THREE.MathUtils.damp(u.curSpeed, targetSpeed, 6.5, stepDt);
      u.posAlong += u.direction * u.curSpeed * stepDt;

      // Wrap smoothly at city edges
      if (u.direction === 1 && u.posAlong > u.maxAlong) {
        u.posAlong = u.minAlong;
      } else if (u.direction === -1 && u.posAlong < u.minAlong) {
        u.posAlong = u.maxAlong;
      }

      const nextX = u.axis === 'z' ? u.coord + u.laneOffset : u.posAlong;
      const nextZ = u.axis === 'z' ? u.posAlong : u.coord + u.laneOffset;
      const nextY = this.getRoadY(nextX, nextZ);

      // Compute gentle slope pitch from look-ahead road sample
      const lookStep = 1.6 * u.direction;
      const aheadY = this.getRoadY(
        u.axis === 'z' ? nextX : nextX + lookStep,
        u.axis === 'z' ? nextZ + lookStep : nextZ
      );
      const slopePitch = Math.atan2(aheadY - nextY, 1.6);

      u.group.position.set(nextX, nextY, nextZ);
      u.group.rotation.x = THREE.MathUtils.damp(u.group.rotation.x, -slopePitch, 10, stepDt);
      u.vehicleRef.speed = u.curSpeed;

      // Animate wheels
      const wheelSpin = (u.curSpeed * stepDt) / 0.55;
      for (const w of u.wheels) {
        w.rotation.x += wheelSpin;
      }

      // Animate animal / bearer / runner stride cycles
      const gaitFreq = u.kind === 'night_courier' ? 11.5 : u.kind === 'samurai_patrol' ? 8.5 : 5.4;
      const strideAmp = THREE.MathUtils.clamp(u.curSpeed / Math.max(1, u.baseSpeed), 0, 1) * 0.45;
      const ph = t * gaitFreq + u.phase;

      for (let l = 0; l < u.limbs.length; l++) {
        const sgn = l % 2 === 0 ? 1 : -1;
        const diag = l >= 2 ? Math.PI * 0.85 : 0;
        u.limbs[l].rotation.x = Math.sin(ph + diag) * strideAmp * sgn;
      }
      if (u.headNode) {
        u.headNode.rotation.x = Math.sin(ph * 2) * 0.06 * (u.curSpeed > 0.5 ? 1 : 0.25);
      }
      if (u.bodyBounceNode) {
        u.bodyBounceNode.position.y = Math.sin(ph * 2) * 0.055 * (u.curSpeed > 0.4 ? 1 : 0);
      }
      if (u.flagNode) {
        u.flagNode.rotation.x = -0.18 - Math.sin(t * 9 + u.phase) * 0.14;
      }
    }
  }

  public dispose() {
    this.disposableGeoms.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
  }
}
