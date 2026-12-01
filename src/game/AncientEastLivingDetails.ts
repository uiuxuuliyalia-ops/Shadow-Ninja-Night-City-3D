import * as THREE from 'three';
import type { AncientEastMaterialSet } from './AncientEastMaterials';
import type { BuildingData } from './CityGenerator';
import { setUvRect } from './AncientEastMeshUtils';

interface PatrollingGuard {
  root: THREE.Group;
  leftLeg: THREE.Mesh;
  rightLeg: THREE.Mesh;
  leftArm: THREE.Mesh;
  rightArm: THREE.Group;
  lanternPivot: THREE.Group;
  p0: THREE.Vector3;
  p1: THREE.Vector3;
  speed: number;
  phase: number;
  isBridgeArch?: boolean;
}

interface IdleVillager {
  root: THREE.Group;
  head: THREE.Mesh;
  arm: THREE.Mesh;
  baseY: number;
  phase: number;
  isMonk?: boolean;
}

interface FloatingToroLantern {
  group: THREE.Group;
  pool: THREE.Mesh;
  baseZ: number;
  phase: number;
  speed: number;
}

export class AncientEastLivingDetails {
  public group = new THREE.Group();

  private guards: PatrollingGuard[] = [];
  private villagers: IdleVillager[] = [];
  private toroLanterns: FloatingToroLantern[] = [];
  private waterwheelRotor: THREE.Group | null = null;
  private bellBatteringBeam: THREE.Mesh | null = null;
  private wheelFoamRing: THREE.Mesh | null = null;
  private waterfallSplash: THREE.Mesh | null = null;
  private grindstoneWheel: THREE.Mesh | null = null;
  private swayingChochins: { group: THREE.Group; phase: number }[] = [];
  private smokeWisps: { mesh: THREE.Mesh; baseX: number; baseY: number; baseZ: number; phase: number; rise: number }[] = [];
  private fireflyPoints: THREE.Points | null = null;
  private fireflyBase: Float32Array | null = null;
  private rainSplashRings: { mesh: THREE.Mesh; phase: number; speed: number; maxScale: number }[] = [];

  private disposableGeoms: THREE.BufferGeometry[] = [];
  private disposableMats: THREE.Material[] = [];

  constructor(
    private mats: AncientEastMaterialSet,
    private buildings: BuildingData[],
    private obstacles: THREE.Box3[],
    private buildRoofFn: (
      w: number,
      d: number,
      y: number,
      opts?: { hasGoldFinials?: boolean; hasCornerBells?: boolean; ridgeTrim?: THREE.Material }
    ) => THREE.Group
  ) {
    this.buildOpenTavernInterior();
    this.buildTempleBellPavilion();
    this.buildWaterwheelMillAndWaterfall();
    this.buildStreetMicroProps();
    this.buildPatrollingGuardsAndVillagers();
    this.buildFloatingToroNagashi();
    this.buildFullMoonAndLightPools();
    this.buildAlleyLanternGarlands();
    this.buildAlleyFencesAndRoofs();
    this.buildCraftAndShrineProps();
    this.buildPinesFernsAndSteppingStones();
    this.buildNocturnalAtmospherePhase4();
  }

  private trackGeom<T extends THREE.BufferGeometry>(g: T): T {
    this.disposableGeoms.push(g);
    return g;
  }

  // ---------------------------------------------------------------------------
  // 1. OPEN WALKABLE / VISIBLE INTERIOR FOR «DRUNKEN CRANE» TEA-TAVERN (-28, 0, -22)
  // ---------------------------------------------------------------------------
  private buildOpenTavernInterior() {
    const interior = new THREE.Group();

    // Raised woven Tatami floor spanning ground hall
    const tatami = new THREE.Mesh(new THREE.BoxGeometry(10.6, 0.14, 8.2), this.mats.tatamiMat);
    tatami.position.set(0, 1.02, -0.3);
    tatami.receiveShadow = true;
    interior.add(tatami);

    // Warm wood rear & side interior paneling + gold-leaf Fusuma screen murals + hanging Kakemono scrolls
    const rearWall = new THREE.Mesh(new THREE.BoxGeometry(10.4, 3.6, 0.16), this.mats.cedar);
    rearWall.position.set(0, 2.8, -4.35);
    const fusumaPineGeo = this.trackGeom(setUvRect(new THREE.PlaneGeometry(2.6, 2.5), 0, 0.5, 0.5, 1));
    const fusumaPine = new THREE.Mesh(fusumaPineGeo, this.mats.fusumaMuralAtlas);
    fusumaPine.position.set(-2.5, 2.45, -4.24);
    const fusumaCraneGeo = this.trackGeom(setUvRect(new THREE.PlaneGeometry(2.6, 2.5), 0.5, 0.5, 1, 1));
    const fusumaCrane = new THREE.Mesh(fusumaCraneGeo, this.mats.fusumaMuralAtlas);
    fusumaCrane.position.set(2.5, 2.45, -4.24);
    const fusumaDragonGeo = this.trackGeom(setUvRect(new THREE.PlaneGeometry(2.8, 2.4), 0, 0, 0.5, 0.5));
    const fusumaDragon = new THREE.Mesh(fusumaDragonGeo, this.mats.fusumaMuralAtlas);
    fusumaDragon.rotation.y = Math.PI / 2;
    fusumaDragon.position.set(-5.05, 2.45, -0.5);
    const kakemono = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 2.2), this.mats.kakemonoScroll);
    kakemono.position.set(0, 3.15, -4.22);
    interior.add(rearWall, fusumaPine, fusumaCrane, fusumaDragon, kakemono);

    // Recessed glowing Irori floor hearth + forged iron pot in hall center
    const hearthFrame = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.18, 1.85), this.mats.cedar);
    hearthFrame.position.set(0, 1.12, -0.4);
    const hearthCoals = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 1.3), this.mats.emberCore);
    hearthCoals.position.set(0, 1.17, -0.4);
    const potHook = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.6, 5), this.mats.forgedIron);
    potHook.position.set(0, 2.55, -0.4);
    const kettle = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), this.mats.forgedIron);
    kettle.position.set(0, 1.48, -0.4);
    interior.add(hearthFrame, hearthCoals, potHook, kettle);

    // 3 Low Lacquered Tea Tables with Sake Decanters, Cups & Zabuton Cushions
    const tableSpots: [number, number][] = [
      [-3.1, -0.9],
      [3.1, -0.9],
      [2.8, 1.8],
    ];
    for (const [tx, tz] of tableSpots) {
      const table = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.32, 1.0), this.mats.lacquerBlack);
      table.position.set(tx, 1.25, tz);
      const flask = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.1, 0.28, 8), this.mats.ceramicClay);
      flask.position.set(tx - 0.18, 1.54, tz);
      const cup1 = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.08, 7), this.mats.shidePaper);
      cup1.position.set(tx + 0.15, 1.45, tz + 0.1);
      const cushion1 = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.08, 0.62), this.mats.clanBanner);
      cushion1.position.set(tx, 1.13, tz - 0.85);
      const cushion2 = cushion1.clone();
      cushion2.position.set(tx, 1.13, tz + 0.85);
      interior.add(table, flask, cup1, cushion1, cushion2);
    }

    // Hanging warm paper ceiling lantern inside hall
    const ceilingLan = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.68, 10), this.mats.amberFlame);
    ceilingLan.position.set(0, 3.85, 0.6);
    interior.add(ceilingLan);

    // Two seated patrons inside Tavern
    for (const [px, pz, rot, mat] of [
      [-3.1, -1.65, 0, this.mats.npcRobeIndigo] as const,
      [3.1, -0.05, Math.PI, this.mats.npcRobeBurgundy] as const,
    ]) {
      const p = this.createSeatedNPC(mat);
      p.position.set(px, 1.14, pz);
      p.rotation.y = rot;
      interior.add(p);
    }

    interior.position.set(-28, 0, -22);
    this.group.add(interior);
  }

  private createSeatedNPC(robeMat: THREE.Material): THREE.Group {
    const g = new THREE.Group();
    const lap = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.22, 0.48), robeMat);
    lap.position.y = 0.11;
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 0.6, 8), robeMat);
    torso.position.y = 0.48;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), this.mats.npcSkin);
    head.position.y = 0.92;
    const hair = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), this.mats.lacquerBlack);
    hair.position.y = 0.96;
    g.add(lap, torso, head, hair);
    return g;
  }

  // ---------------------------------------------------------------------------
  // 2. OPEN TIMBER TEMPLE BELL PAVILION (SHŌRŌ) (-18, 0, -46)
  // ---------------------------------------------------------------------------
  private buildTempleBellPavilion() {
    const shoro = new THREE.Group();
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.85, 5.2), this.mats.ishigaki);
    plinth.position.y = 0.425;
    plinth.receiveShadow = true;
    shoro.add(plinth);

    for (const px of [-1.95, 1.95]) {
      for (const pz of [-1.95, 1.95]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 4.4, 8), this.mats.crimsonLacquer);
        col.position.set(px * 0.94, 3.05, pz * 0.94);
        col.rotation.z = px > 0 ? 0.06 : -0.06;
        col.rotation.x = pz > 0 ? -0.06 : 0.06;
        shoro.add(col);
      }
    }

    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.28, 0.35), this.mats.cedar);
    crossBeam.position.y = 5.15;
    shoro.add(crossBeam);

    // Sculpted Cast-Bronze Bonshō Temple Bell using LatheGeometry
    const bellPts = [
      new THREE.Vector2(0.0, 1.45),
      new THREE.Vector2(0.45, 1.42),
      new THREE.Vector2(0.58, 1.1),
      new THREE.Vector2(0.64, 0.45),
      new THREE.Vector2(0.72, 0.05),
      new THREE.Vector2(0.68, 0.0),
    ];
    const bellGeo = this.trackGeom(new THREE.LatheGeometry(bellPts, 16));
    const bell = new THREE.Mesh(bellGeo, this.mats.goldBronze);
    bell.position.y = 2.65;
    const bellChain = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.1, 6), this.mats.forgedIron);
    bellChain.position.y = 4.55;
    shoro.add(bell, bellChain);

    // Suspended Cedar Battering Ram Log (Shumoku)
    const ram = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.3, 8), this.mats.cedar);
    ram.rotation.x = Math.PI / 2;
    ram.position.set(0, 3.05, 1.75);
    this.bellBatteringBeam = ram;
    shoro.add(ram);

    const roof = this.buildRoofFn(5.8, 5.8, 5.25, {
      hasCornerBells: true,
      hasGoldFinials: true,
      ridgeTrim: this.mats.goldBronze,
    });
    shoro.add(roof);

    shoro.position.set(-18, 0, -46);
    this.group.add(shoro);
    this.buildings.push({
      box: new THREE.Box3(new THREE.Vector3(-20.6, 0, -48.6), new THREE.Vector3(-15.4, 7.2, -43.4)),
      center: new THREE.Vector3(-18, 3.6, -46),
      width: 5.2,
      height: 7.2,
      depth: 5.2,
      roofY: 7.2,
      type: 'brick',
    });
  }

  // ---------------------------------------------------------------------------
  // 3. TURNING WOODEN WATERWHEEL MILL (46, 0, 18.8) & CASCADING GORGE WATERFALL (76, 0, 31)
  // ---------------------------------------------------------------------------
  private buildWaterwheelMillAndWaterfall() {
    // 1. WATERWHEEL MILL HUT ON EAST CANAL BANK
    const mill = new THREE.Group();
    const base = new THREE.Mesh(new THREE.BoxGeometry(7.2, 1.0, 6.2), this.mats.ishigaki);
    base.position.y = 0.5;
    const walls = new THREE.Mesh(new THREE.BoxGeometry(6.4, 4.2, 5.4), this.mats.plaster);
    walls.position.y = 3.1;
    const win = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.8, 5.55), this.mats.shoji);
    win.position.y = 3.1;
    const millRoof = this.buildRoofFn(8.0, 6.8, 5.15, { ridgeTrim: this.mats.cedar });
    mill.add(base, walls, win, millRoof);

    // Wooden Water Chute projecting toward the spinning wheel
    const chute = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.35, 3.4), this.mats.cedar);
    chute.position.set(0, 3.4, 3.2);
    chute.rotation.x = 0.16;
    const chuteWater = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.14, 3.3), this.mats.chiWaterGlow);
    chuteWater.position.set(0, 3.55, 3.2);
    chuteWater.rotation.x = 0.16;
    mill.add(chute, chuteWater);

    // Rotating 16-Paddle Wooden Waterwheel dipped into the canal
    const rotor = new THREE.Group();
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 1.8, 8), this.mats.forgedIron);
    axle.rotation.x = Math.PI / 2;
    rotor.add(axle);
    for (const wz of [-0.48, 0.48]) {
      const rim = new THREE.Mesh(new THREE.TorusGeometry(2.25, 0.11, 6, 20), this.mats.cedar);
      rim.position.z = wz;
      rotor.add(rim);
    }
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 8;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.12, 4.5, 0.12), this.mats.cedar);
      spoke.rotation.z = ang;
      spoke.position.z = 0;
      rotor.add(spoke);
    }
    for (let i = 0; i < 16; i++) {
      const ang = (i * Math.PI * 2) / 16;
      const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.08, 1.05), this.mats.cedar);
      paddle.position.set(Math.cos(ang) * 2.25, Math.sin(ang) * 2.25, 0);
      paddle.rotation.z = ang + 0.35;
      rotor.add(paddle);
    }
    rotor.position.set(0, 1.55, 3.35);
    this.waterwheelRotor = rotor;
    mill.add(rotor);

    // Waterwheel Splash Foam Ring
    const foam = new THREE.Mesh(new THREE.PlaneGeometry(5.5, 4.5), this.mats.waterRipple);
    foam.rotation.x = -Math.PI / 2;
    foam.position.set(0, -0.4, 3.35);
    this.wheelFoamRing = foam;
    mill.add(foam);

    mill.position.set(46, 0, 17.5);
    this.group.add(mill);
    this.buildings.push({
      box: new THREE.Box3(new THREE.Vector3(42.5, 0, 14.5), new THREE.Vector3(49.5, 6.8, 20.5)),
      center: new THREE.Vector3(46, 3.4, 17.5),
      width: 7.0,
      height: 6.8,
      depth: 6.0,
      roofY: 6.8,
      type: 'brick',
    });

    // 2. MOONLIT MOUNTAIN GORGE WATERFALL (76, 0, 31)
    const wfGroup = new THREE.Group();
    const cliffL = new THREE.Mesh(new THREE.DodecahedronGeometry(6.8, 0), this.mats.ishigaki);
    cliffL.scale.set(1.1, 2.3, 1.0);
    cliffL.position.set(2, 7.2, -5.6);
    const cliffR = new THREE.Mesh(new THREE.DodecahedronGeometry(6.5, 0), this.mats.ishigaki);
    cliffR.scale.set(1.1, 2.2, 1.0);
    cliffR.position.set(2, 7.0, 5.6);
    const cliffBack = new THREE.Mesh(new THREE.BoxGeometry(5.0, 18.0, 14.0), this.mats.ishigaki);
    cliffBack.position.set(4.5, 8.2, 0);
    const mossCap = new THREE.Mesh(new THREE.DodecahedronGeometry(5.2, 0), this.mats.moss);
    mossCap.scale.set(0.8, 0.45, 1.4);
    mossCap.position.set(1.5, 14.8, 0);

    const wfSheet = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 16.5), this.mats.waterfallFlow);
    wfSheet.rotation.y = -Math.PI / 2;
    wfSheet.rotation.z = -0.14;
    wfSheet.position.set(0.5, 7.6, 0);

    const plungeFoam = new THREE.Mesh(new THREE.PlaneGeometry(11, 11), this.mats.waterRipple);
    plungeFoam.rotation.x = -Math.PI / 2;
    plungeFoam.position.set(-2.5, -0.38, 0);
    this.waterfallSplash = plungeFoam;

    wfGroup.add(cliffL, cliffR, cliffBack, mossCap, wfSheet, plungeFoam);
    wfGroup.position.set(76, 0, 31);
    this.group.add(wfGroup);
  }

  // ---------------------------------------------------------------------------
  // 4. ARCHERY TARGETS, SAKE BARRELS, WHEELBARROWS, TILE STACKS & PARASOLS
  // ---------------------------------------------------------------------------
  private buildStreetMicroProps() {
    // 1. Archery Training Targets (Mato) with Stuck Feathered Arrows
    for (const [ax, az, rot] of [
      [-12.8, -28.0, 0.18],
      [-10.2, -27.5, -0.12],
    ]) {
      const target = new THREE.Group();
      for (const lx of [-0.42, 0.42]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.75, 5), this.mats.cedar);
        leg.position.set(lx, 0.85, 0);
        leg.rotation.z = lx > 0 ? 0.18 : -0.18;
        target.add(leg);
      }
      const backLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.8, 5), this.mats.cedar);
      backLeg.position.set(0, 0.85, -0.42);
      backLeg.rotation.x = 0.28;
      const strawDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.24, 14), this.mats.hay);
      strawDrum.rotation.x = Math.PI / 2;
      strawDrum.position.set(0, 1.32, 0.08);
      const face = new THREE.Mesh(new THREE.CircleGeometry(0.6, 14), this.mats.archeryTarget);
      face.position.set(0, 1.32, 0.21);
      target.add(backLeg, strawDrum, face);

      // 3 Embedded Arrows stuck into the target bullseye
      for (const [rx, ry, ang] of [
        [0.05, 1.35, 0.14],
        [-0.18, 1.24, -0.22],
        [0.14, 1.48, 0.08],
      ]) {
        const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.72, 4), this.mats.bamboo);
        shaft.rotation.x = Math.PI / 2 + ang;
        shaft.position.set(rx, ry, 0.46);
        const fletch = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.14, 4), this.mats.crimsonLacquer);
        fletch.rotation.x = -Math.PI / 2 + ang;
        fletch.position.set(rx, ry + Math.sin(ang) * 0.25, 0.78);
        target.add(shaft, fletch);
      }

      target.position.set(ax, 0, az);
      target.rotation.y = rot;
      this.group.add(target);
    }

    // 2. Stacked Straw-Wrapped Komodaru Sake Barrels (Tavern & Harbor Pier)
    const sakeStacks: [number, number, number][] = [
      [-20.6, 0.45, -18.8],
      [-21.5, 0.45, -19.2],
      [-21.0, 1.28, -19.0],
      [-21.4, 0.45, 44.2],
      [-22.3, 0.45, 44.6],
      [-21.8, 1.28, 44.4],
    ];
    for (const [sx, sy, sz] of sakeStacks) {
      const k = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.88, 12), this.mats.sakeBarrel);
      k.position.set(sx, sy, sz);
      k.rotation.y = sx * 0.6;
      k.castShadow = true;
      this.group.add(k);
    }

    // 3. Wooden Wheelbarrows, Repair Tile Stacks & Folded Oil-Paper Parasols
    for (const [bx, bz, rot] of [
      [22.0, -23.5, -0.5],
      [-25.5, 6.0, 0.4],
    ]) {
      const barrow = new THREE.Group();
      const tray = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.42, 0.9), this.mats.cedar);
      tray.position.set(0, 0.56, 0);
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.14, 10), this.mats.cedar);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(0.85, 0.34, 0);
      for (const hz of [-0.32, 0.32]) {
        const handle = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.08, 0.08), this.mats.cedar);
        handle.position.set(-0.25, 0.5, hz);
        barrow.add(handle);
      }
      const cargo = new THREE.Mesh(new THREE.DodecahedronGeometry(0.35, 0), this.mats.burlap);
      cargo.position.set(-0.1, 0.85, 0);
      barrow.add(tray, wheel, cargo);
      barrow.position.set(bx, 0, bz);
      barrow.rotation.y = rot;
      this.group.add(barrow);
    }

    // Stacked Slate Roof Repair Tiles + Folded Oil-Paper Parasols near Artisan House & Market
    for (const [tx, tz] of [
      [23.5, -21.2],
      [-26.2, 8.2],
    ]) {
      for (let t = 0; t < 4; t++) {
        const tile = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.14, 0.85), this.mats.roofTile);
        tile.position.set(tx + (t % 2) * 0.04, 0.07 + t * 0.14, tz);
        this.group.add(tile);
      }
    }
    for (const [px, pz, tilt] of [
      [-13.8, 53.6, 0.25],
      [13.6, 55.2, -0.22],
      [-23.6, -17.2, 0.18],
    ]) {
      const parasol = new THREE.Group();
      const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.3, 6), this.mats.bamboo);
      handle.position.y = 0.65;
      const canopy = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.95, 8), this.mats.parasolPaper);
      canopy.position.y = 0.72;
      parasol.add(handle, canopy);
      parasol.position.set(px, 0, pz);
      parasol.rotation.z = tilt;
      this.group.add(parasol);
    }
  }

  // ---------------------------------------------------------------------------
  // 5. PATROLLING SAMURAI GUARDS & LIVING VILLAGERS / MONK / FISHERMAN
  // ---------------------------------------------------------------------------
  private createHumanoidRig(
    robeMat: THREE.Material,
    opts: { hasArmor?: boolean; hasHat?: boolean; hasSpear?: boolean; hasLantern?: boolean }
  ) {
    const root = new THREE.Group();

    const leftLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.07, 0.72, 6), this.mats.lacquerBlack);
    leftLeg.position.set(-0.12, 0.36, 0);
    const rightLeg = leftLeg.clone();
    rightLeg.position.x = 0.12;

    const tunic = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.28, 0.82, 8), robeMat);
    tunic.position.y = 1.02;
    root.add(leftLeg, rightLeg, tunic);

    if (opts.hasArmor) {
      const armor = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.48, 0.32), this.mats.crimsonLacquer);
      armor.position.y = 1.15;
      const shoulderL = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.18, 0.26), this.mats.goldBronze);
      shoulderL.position.set(-0.28, 1.32, 0);
      const shoulderR = shoulderL.clone();
      shoulderR.position.x = 0.28;
      root.add(armor, shoulderL, shoulderR);
    }

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), this.mats.npcSkin);
    head.position.y = 1.58;
    root.add(head);

    if (opts.hasHat) {
      const hat = new THREE.Mesh(new THREE.ConeGeometry(0.38, 0.2, 10), this.mats.npcRobeStraw);
      hat.position.y = 1.72;
      root.add(hat);
    } else {
      const hair = new THREE.Mesh(
        new THREE.SphereGeometry(0.16, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58),
        this.mats.lacquerBlack
      );
      hair.position.y = 1.62;
      root.add(hair);
    }

    const leftArm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.56, 6), robeMat);
    leftArm.position.set(-0.28, 1.15, 0);
    root.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.28, 1.35, 0);
    const rArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.055, 0.56, 6), robeMat);
    rArmMesh.position.y = -0.22;
    rightArm.add(rArmMesh);

    if (opts.hasSpear) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.03, 2.35, 5), this.mats.cedar);
      shaft.position.set(0.05, 0.15, 0.12);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.24, 4), this.mats.forgedIron);
      tip.position.set(0.05, 1.42, 0.12);
      rightArm.add(shaft, tip);
    }

    const lanternPivot = new THREE.Group();
    if (opts.hasLantern) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.5, 4), this.mats.bamboo);
      pole.rotation.x = Math.PI / 2;
      pole.position.set(-0.28, 1.05, 0.35);
      const lan = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.28, 8), this.mats.amberFlame);
      lan.position.set(-0.28, 0.85, 0.55);
      lanternPivot.add(pole, lan);
      root.add(lanternPivot);
    }

    root.add(rightArm);
    return { root, leftLeg, rightLeg, leftArm, rightArm, lanternPivot, head };
  }

  private buildPatrollingGuardsAndVillagers() {
    // 6 Patrolling Samurai / Ashigaru Guards
    const patrolSpecs: { p0: [number, number, number]; p1: [number, number, number]; speed: number; arch?: boolean }[] = [
      { p0: [-2.1, 0.1, -30], p1: [-2.1, 0.1, 14], speed: 0.14 },
      { p0: [2.1, 0.1, 14], p1: [2.1, 0.1, -30], speed: 0.12 },
      { p0: [-2.1, 1.55, 19], p1: [-2.1, 1.55, 43], speed: 0.16, arch: true },
      { p0: [-38, 7.65, -76.6], p1: [-12, 7.65, -76.6], speed: 0.18 },
      { p0: [10, 0.08, -14.5], p1: [25, 0.08, -14.5], speed: 0.16 },
      { p0: [-18, 0.08, 49.5], p1: [18, 0.08, 49.5], speed: 0.13 },
    ];

    patrolSpecs.forEach((spec, idx) => {
      const rig = this.createHumanoidRig(idx % 2 === 0 ? this.mats.npcRobeIndigo : this.mats.lacquerBlack, {
        hasArmor: true,
        hasHat: true,
        hasSpear: true,
        hasLantern: true,
      });
      rig.root.position.set(spec.p0[0], spec.p0[1], spec.p0[2]);
      this.group.add(rig.root);
      this.guards.push({
        root: rig.root,
        leftLeg: rig.leftLeg,
        rightLeg: rig.rightLeg,
        leftArm: rig.leftArm,
        rightArm: rig.rightArm,
        lanternPivot: rig.lanternPivot,
        p0: new THREE.Vector3(...spec.p0),
        p1: new THREE.Vector3(...spec.p1),
        speed: spec.speed,
        phase: idx * 1.15,
        isBridgeArch: spec.arch,
      });
    });

    // Shrine Monk praying at Chi Focus Shrine (-47.2, 0, -54.2)
    const monk = this.createHumanoidRig(this.mats.npcRobeMonk, { hasHat: false });
    monk.root.position.set(-47.2, 0, -54.2);
    monk.root.rotation.y = 2.4;
    this.group.add(monk.root);
    this.villagers.push({ root: monk.root, head: monk.head, arm: monk.leftArm, baseY: 0, phase: 0.4, isMonk: true });

    // Harbor Fisherman on Mossy Pier (-21.2, 0.52, 33.4) with Bamboo Fishing Rod
    const fisher = this.createHumanoidRig(this.mats.npcRobeStraw, { hasHat: true });
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.03, 3.6, 5), this.mats.bamboo);
    rod.rotation.x = -Math.PI / 3;
    rod.position.set(0.28, 1.85, 1.35);
    fisher.root.add(rod);
    fisher.root.position.set(-21.2, 0.52, 33.4);
    fisher.root.rotation.y = Math.PI;
    this.group.add(fisher.root);
    this.villagers.push({ root: fisher.root, head: fisher.head, arm: fisher.leftArm, baseY: 0.52, phase: 1.8 });

    // 2 Market Villagers chatting near stalls
    for (const [vx, vz, rot, mat, ph] of [
      [-9.5, 54.5, 0.6, this.mats.npcRobeBurgundy, 0.9] as const,
      [9.8, 56.5, -0.7, this.mats.npcRobeIndigo, 2.3] as const,
    ]) {
      const v = this.createHumanoidRig(mat, { hasHat: ph > 1.5 });
      v.root.position.set(vx, 0, vz);
      v.root.rotation.y = rot;
      this.group.add(v.root);
      this.villagers.push({ root: v.root, head: v.head, arm: v.leftArm, baseY: 0, phase: ph });
    }
  }

  // ---------------------------------------------------------------------------
  // 6. FLOATING TŌRŌ NAGASHI WATER LANTERNS DRIFTING DOWN CANAL
  // ---------------------------------------------------------------------------
  private buildFloatingToroNagashi() {
    for (let i = 0; i < 14; i++) {
      const g = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), this.mats.cedar);
      const paper = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.38), this.mats.amberFlame);
      paper.position.y = 0.25;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.14, 4), this.mats.cedar);
      cap.rotation.y = Math.PI / 4;
      cap.position.y = 0.52;
      g.add(base, paper, cap);

      const x = -54 + i * 8.2;
      const z = 24.5 + ((i * 3.7) % 12.5);
      g.position.set(x, -0.4, z);
      this.group.add(g);

      const pool = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), this.mats.lightPoolAmber);
      pool.rotation.x = -Math.PI / 2;
      pool.position.set(x, -0.41, z);
      this.group.add(pool);

      this.toroLanterns.push({
        group: g,
        pool,
        baseZ: z,
        phase: i * 0.7,
        speed: 0.75 + (i % 3) * 0.14,
      });
    }
  }

  // ---------------------------------------------------------------------------
  // 7. LUMINOUS FULL MOON WITH HALO & INSTANCED GROUND LIGHT POOLS
  // ---------------------------------------------------------------------------
  private buildFullMoonAndLightPools() {
    // Full Moon + Outer Halo over Mountain Gorge behind Dragon Pagoda
    const moonGroup = new THREE.Group();
    const moon = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), this.mats.moonDisc);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(58, 58), this.mats.moonHalo);
    halo.position.z = -0.5;
    moonGroup.add(halo, moon);
    moonGroup.position.set(52, 72, -138);
    moonGroup.lookAt(0, 8, 0);
    this.group.add(moonGroup);

    // Instanced Amber Ground Light Pools under Street Lanterns, Braziers, Tavern & Bridge
    const poolCoords: [number, number, number, number][] = [
      [-7.8, 0.03, -12, 5.8],
      [7.8, 0.03, -12, 5.8],
      [-7.8, 0.03, -34, 5.8],
      [7.8, 0.03, -34, 5.8],
      [-11.3, 0.03, 12, 5.8],
      [11.3, 0.03, 12, 5.8],
      [-8.8, 0.03, 52, 5.8],
      [8.8, 0.03, 52, 5.8],
      [-20.3, 0.03, 44, 5.8],
      [-28, 0.03, -15.5, 8.5], // Tavern warm porch spill
      [-18, 0.03, -3.5, 7.2], // Forge warmth spill
      [0, 2.48, 31, 6.2], // Arched Bridge crest lantern pool
      [-20.2, 0.03, -12.2, 6.2], // Alley Chochin garland glow W
      [26.5, 0.03, -13.5, 6.2], // Alley Chochin garland glow E
      [-12.0, 0.03, 54.0, 6.8], // South Harbor Market stall W
      [12.0, 0.03, 56.0, 6.8], // South Harbor Market stall E
      [0, 0.03, -73.8, 7.2], // Fortress Gate lantern garland glow
      [-18.0, 0.54, 41.0, 5.4], // Harbor Pier mooring lantern pool
    ];
    const poolInst = new THREE.InstancedMesh(
      this.trackGeom(new THREE.PlaneGeometry(1, 1)),
      this.mats.lightPoolAmber,
      poolCoords.length
    );
    const dummy = new THREE.Object3D();
    poolCoords.forEach(([px, py, pz, sc], i) => {
      dummy.position.set(px, py, pz);
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.scale.set(sc, sc, 1);
      dummy.updateMatrix();
      poolInst.setMatrixAt(i, dummy.matrix);
    });
    poolInst.instanceMatrix.needsUpdate = true;
    poolInst.computeBoundingSphere();
    this.group.add(poolInst);

    // Emerald Chi Ground Pool under Chi Focus Shrine & Secret Well
    for (const [cx, cz, sc] of [
      [-49, -56, 8.0],
      [-54, -48, 6.5],
    ]) {
      const chiPool = new THREE.Mesh(this.trackGeom(new THREE.PlaneGeometry(sc, sc)), this.mats.lightPoolChi);
      chiPool.rotation.x = -Math.PI / 2;
      chiPool.position.set(cx, 0.035, cz);
      this.group.add(chiPool);
    }
  }

  // ---------------------------------------------------------------------------
  // 8. PHASE 4: ALLEYWAY HANGING CHŌCHIN LANTERN GARLANDS
  // ---------------------------------------------------------------------------
  private buildAlleyLanternGarlands() {
    const spans: [number, number, number, number, number, number, number][] = [
      [-22.5, 4.9, -17.2, -17.8, 4.5, -7.2, 6], // Tavern to Forge
      [25.2, 5.1, -18.5, 27.8, 5.1, -8.5, 6], // East Artisan to Manor
      [-10.5, 3.6, 53.5, 10.5, 3.6, 55.2, 8], // South Harbor Market
      [-10.5, 5.6, -73.8, 10.5, 5.6, -73.8, 7], // Fortress Gate approach
    ];

    const lanBodyGeo = this.trackGeom(new THREE.CylinderGeometry(0.22, 0.22, 0.56, 10));
    const lanCapGeo = this.trackGeom(new THREE.CylinderGeometry(0.18, 0.22, 0.08, 10));
    const cordGeo = this.trackGeom(new THREE.CylinderGeometry(0.014, 0.014, 0.35, 4));

    for (const [x0, y0, z0, x1, y1, z1, count] of spans) {
      const pts: THREE.Vector3[] = [];
      for (let s = 0; s <= 12; s++) {
        const u = s / 12;
        const sag = Math.sin(u * Math.PI) * 0.65;
        pts.push(
          new THREE.Vector3(
            THREE.MathUtils.lerp(x0, x1, u),
            THREE.MathUtils.lerp(y0, y1, u) - sag,
            THREE.MathUtils.lerp(z0, z1, u)
          )
        );
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const ropeMesh = new THREE.Mesh(
        this.trackGeom(new THREE.TubeGeometry(curve, 16, 0.022, 5, false)),
        this.mats.shimenawaRope
      );
      this.group.add(ropeMesh);

      for (let i = 1; i < count; i++) {
        const u = i / count;
        const p = curve.getPoint(u);
        const lan = new THREE.Group();
        const cord = new THREE.Mesh(cordGeo, this.mats.forgedIron);
        cord.position.y = -0.17;
        const body = new THREE.Mesh(lanBodyGeo, this.mats.paperLanternWarm);
        body.position.y = -0.58;
        const topCap = new THREE.Mesh(lanCapGeo, this.mats.lacquerBlack);
        topCap.position.y = -0.28;
        const botCap = new THREE.Mesh(lanCapGeo, this.mats.lacquerBlack);
        botCap.position.y = -0.88;
        lan.add(cord, body, topCap, botCap);
        lan.position.copy(p);
        this.group.add(lan);
        this.swayingChochins.push({ group: lan, phase: x0 * 0.3 + i * 0.9 });
      }
    }
  }

  // ---------------------------------------------------------------------------
  // 9. PHASE 4: TAKEGAKI BAMBOO FENCES, ROOFTOP SMOKE VENTS & CLOTH RACKS
  // ---------------------------------------------------------------------------
  private buildAlleyFencesAndRoofs() {
    // Clay / Cedar Rooftop Kemuridashi Smoke Vents atop Tavern & Forge
    for (const [vx, vy, vz, scale] of [
      [-28, 12.25, -22, 1.15],
      [-18, 6.02, -4, 0.82],
    ]) {
      const vent = new THREE.Group();
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.55, 1.5), this.mats.cedar);
      const slats = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.45, 1.25), this.mats.shoji);
      slats.position.y = 0.45;
      const cap = new THREE.Mesh(new THREE.ConeGeometry(1.35, 0.65, 4), this.mats.roofTile);
      cap.rotation.y = Math.PI / 4;
      cap.position.y = 0.96;
      vent.add(base, slats, cap);
      vent.position.set(vx, vy, vz);
      vent.scale.setScalar(scale);
      this.group.add(vent);
    }

    // Woven Takegaki Bamboo Alleyway Privacy Fences
    const fenceSpecs: [number, number, number][] = [
      [-36.5, -14.5, Math.PI / 2],
      [-36.5, -20.5, Math.PI / 2],
      [42.2, -11.5, Math.PI / 2],
      [42.2, -17.5, Math.PI / 2],
      [-25.5, 52.5, 0.15],
    ];
    for (const [fx, fz, rot] of fenceSpecs) {
      const fence = new THREE.Group();
      for (const px of [-2.2, 0, 2.2]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.35, 6), this.mats.cedar);
        post.position.set(px, 1.17, 0);
        fence.add(post);
      }
      const panel = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.75, 0.12), this.mats.bamboo);
      panel.position.y = 1.05;
      const capBamboo = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.7, 6), this.mats.bamboo);
      capBamboo.rotation.z = Math.PI / 2;
      capBamboo.position.y = 2.02;
      fence.add(panel, capBamboo);
      fence.position.set(fx, 0, fz);
      fence.rotation.y = rot;
      this.group.add(fence);
    }

    // Indigo Cloth Drying Racks in Courtyard Side Alleys
    for (const [rx, rz, rot] of [
      [-25.5, -30.5, 0.25],
      [22.5, 62.5, -0.3],
    ]) {
      const rack = new THREE.Group();
      for (const px of [-1.4, 1.4]) {
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 2.3, 6), this.mats.bamboo);
        pole.position.set(px, 1.15, 0);
        rack.add(pole);
      }
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 3.2, 6), this.mats.bamboo);
      bar.rotation.z = Math.PI / 2;
      bar.position.y = 2.15;
      const cloth1 = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.65), this.mats.norenIndigo);
      cloth1.position.set(-0.55, 1.32, 0.06);
      const cloth2 = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.55), this.mats.sailCloth);
      cloth2.position.set(0.55, 1.36, 0.06);
      rack.add(bar, cloth1, cloth2);
      rack.position.set(rx, 0, rz);
      rack.rotation.y = rot;
      this.group.add(rack);
    }
  }

  // ---------------------------------------------------------------------------
  // 10. PHASE 4: FORGE WHETSTONE, EMA PRAYER RACK, JŌKŌRO CAULDRON & PIER TRAPS
  // ---------------------------------------------------------------------------
  private buildCraftAndShrineProps() {
    // 1. Shinobi Forge Wet Grindstone Wheel (Toishi) + Firewood Stack (-14.5, 0, -2.5)
    const toishi = new THREE.Group();
    const trough = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.48, 0.56), this.mats.cedar);
    trough.position.y = 0.24;
    const tWater = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 0.42), this.mats.water);
    tWater.rotation.x = -Math.PI / 2;
    tWater.position.y = 0.49;
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 14), this.mats.axialStone);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(0, 0.68, 0);
    this.grindstoneWheel = wheel;
    for (const sx of [-0.45, 0.45]) {
      const stand = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.72, 0.12), this.mats.cedar);
      stand.position.set(sx, 0.36, 0);
      toishi.add(stand);
    }
    toishi.add(trough, tWater, wheel);
    toishi.position.set(-14.4, 0, -2.6);
    toishi.rotation.y = 0.4;
    this.group.add(toishi);

    // Stacked Split Cedar Firewood Logs beside Forge & Tavern
    const logGeo = this.trackGeom(new THREE.CylinderGeometry(0.08, 0.09, 0.85, 6));
    const logMatrices: THREE.Matrix4[] = [];
    const dummy = new THREE.Object3D();
    for (const [fx, fz] of [
      [-15.8, -6.2],
      [-23.6, -21.2],
    ]) {
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 4 - (row % 2); col++) {
          dummy.position.set(fx + (col - 1.2) * 0.17 + (row % 2) * 0.08, 0.09 + row * 0.14, fz);
          dummy.rotation.set(Math.PI / 2, 0, 0.08);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          logMatrices.push(dummy.matrix.clone());
        }
      }
    }
    const logInst = new THREE.InstancedMesh(logGeo, this.mats.sakuraTrunk, logMatrices.length);
    logMatrices.forEach((m, i) => logInst.setMatrixAt(i, m));
    logInst.instanceMatrix.needsUpdate = true;
    logInst.computeBoundingSphere();
    this.group.add(logInst);

    // 2. Drunken Crane Porch Tea Bench & Hibachi Brazier (-24.6, 0, -16.6)
    const teaBench = new THREE.Group();
    const benchTop = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.12, 0.75), this.mats.cedar);
    benchTop.position.y = 0.46;
    for (const lx of [-0.82, 0.82]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.65), this.mats.cedar);
      leg.position.set(lx, 0.23, 0);
      teaBench.add(leg);
    }
    const hibachi = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.36, 10), this.mats.ceramicClay);
    hibachi.position.set(1.38, 0.18, 0);
    const coals = new THREE.Mesh(new THREE.CircleGeometry(0.22, 10), this.mats.emberCore);
    coals.rotation.x = -Math.PI / 2;
    coals.position.set(1.38, 0.37, 0);
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.04, 0.4), this.mats.lacquerBlack);
    tray.position.set(-0.2, 0.54, 0);
    const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 8), this.mats.ceramicClay);
    teapot.position.set(-0.22, 0.64, 0);
    teaBench.add(benchTop, hibachi, coals, tray, teapot);
    teaBench.position.set(-22.8, 0, -16.1);
    teaBench.rotation.y = -0.18;
    this.group.add(teaBench);

    // 3. Shrine Ema Wooden Prayer Plaque Rack (-42.2, 0, -42.5)
    const emaRack = new THREE.Group();
    for (const ex of [-1.35, 1.35]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 2.35, 0.14), this.mats.cedar);
      post.position.set(ex, 1.18, 0);
      emaRack.add(post);
    }
    const emaRoof = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.16, 0.85), this.mats.roofTile);
    emaRoof.position.y = 2.42;
    for (const ry of [1.25, 1.85]) {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.08, 0.08), this.mats.cedar);
      rail.position.y = ry;
      emaRack.add(rail);
    }
    const emaGeo = this.trackGeom(new THREE.BoxGeometry(0.22, 0.28, 0.03));
    const emaInst = new THREE.InstancedMesh(emaGeo, this.mats.parchment, 18);
    for (let i = 0; i < 18; i++) {
      const row = i < 9 ? 1.06 : 1.66;
      const col = (i % 9) - 4;
      dummy.position.set(col * 0.28, row, 0.05);
      dummy.rotation.set(0.08, 0, ((i % 3) - 1) * 0.07);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      emaInst.setMatrixAt(i, dummy.matrix);
    }
    emaInst.instanceMatrix.needsUpdate = true;
    emaRack.add(emaRoof, emaInst);
    emaRack.position.set(-42.2, 0, -42.5);
    emaRack.rotation.y = 0.55;
    this.group.add(emaRack);

    // 4. Cast-Bronze Jōkōro Incense Cauldron in front of Dragon Pagoda (0, 0, -35.8)
    const jokoro = new THREE.Group();
    const jPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.22, 12), this.mats.ishigaki);
    jPlinth.position.y = 0.11;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      const jLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.58, 6), this.mats.goldBronze);
      jLeg.position.set(Math.cos(a) * 0.38, 0.5, Math.sin(a) * 0.38);
      jokoro.add(jLeg);
    }
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.45, 0.52, 14), this.mats.goldBronze);
    bowl.position.y = 0.92;
    const ashEmber = new THREE.Mesh(new THREE.CircleGeometry(0.54, 12), this.mats.emberCore);
    ashEmber.rotation.x = -Math.PI / 2;
    ashEmber.position.y = 1.19;
    jokoro.add(jPlinth, bowl, ashEmber);
    jokoro.position.set(0, 0, -35.8);
    this.group.add(jokoro);

    // 5. Harbor Pier Mooring Ropes & Woven Bamboo Fish Traps (-18, 0.525, 43)
    for (const [rx, rz] of [
      [-22.6, 37.5],
      [-13.4, 37.5],
      [-22.6, 41.5],
    ]) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.08, 6, 12), this.mats.shimenawaRope);
      coil.rotation.x = Math.PI / 2;
      coil.position.set(rx, 0.58, rz);
      this.group.add(coil);
    }
    for (const [tx, tz, rot] of [
      [-14.6, 39.2, 0.4],
      [-15.4, 39.8, -0.25],
      [-14.9, 40.5, 0.9],
    ]) {
      const trap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.12, 0.92, 9), this.mats.burlap);
      trap.rotation.z = Math.PI / 2;
      trap.position.set(tx, 0.72, tz);
      trap.rotation.y = rot;
      this.group.add(trap);
    }
  }

  // ---------------------------------------------------------------------------
  // 11. PHASE 4: SCULPTED NIWAKI BLACK PINES, TOBI-ISHI STEPPING STONES & FERNS
  // ---------------------------------------------------------------------------
  private buildPinesFernsAndSteppingStones() {
    // 6 Sculpted Crooked Niwaki Black Pines
    const pineSpots: [number, number, number][] = [
      [-10.5, -42, 1.08],
      [10.5, -42, 1.05],
      [-6.8, 16.2, 0.95],
      [6.8, 16.2, 0.95],
      [-42.5, -58, 1.12],
      [25.5, -14.5, 1.02],
    ];
    for (const [px, pz, sc] of pineSpots) {
      const pine = new THREE.Group();
      const trunk1 = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 2.2, 7), this.mats.sakuraTrunk);
      trunk1.position.set(0, 1.05, 0);
      trunk1.rotation.z = 0.18;
      const trunk2 = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 2.1, 7), this.mats.sakuraTrunk);
      trunk2.position.set(-0.35, 2.85, 0.12);
      trunk2.rotation.z = -0.22;
      pine.add(trunk1, trunk2);

      const padSpecs: [number, number, number, number][] = [
        [-1.1, 3.6, 0.3, 1.55],
        [0.9, 3.1, -0.45, 1.35],
        [0.05, 4.45, 0.1, 1.75],
      ];
      for (const [cx, cy, cz, rad] of padSpecs) {
        const limb = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.13, 1.4, 6), this.mats.sakuraTrunk);
        limb.position.set(cx * 0.45, cy - 0.55, cz * 0.45);
        limb.rotation.z = cx > 0 ? -0.55 : 0.55;
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.72, rad, 0.62, 10), this.mats.pineNeedle);
        pad.position.set(cx, cy, cz);
        pine.add(limb, pad);
      }
      pine.position.set(px, 0, pz);
      pine.scale.setScalar(sc);
      this.group.add(pine);
    }

    // Winding Tobi-ishi Flat Stepping Stone Paths (InstancedMesh)
    const stepCoords: [number, number][] = [];
    for (let i = 0; i < 16; i++) {
      const u = i / 15;
      stepCoords.push([12.5 + Math.sin(u * Math.PI) * 2.8, -21 + u * 38]);
    }
    for (let i = 0; i < 8; i++) {
      const u = i / 7;
      stepCoords.push([-40.5 - u * 11.5, -47.5 + Math.sin(u * Math.PI) * 1.4]);
    }
    const stoneGeo = this.trackGeom(new THREE.CylinderGeometry(0.55, 0.62, 0.11, 8));
    const stoneInst = new THREE.InstancedMesh(stoneGeo, this.mats.mossyStone, stepCoords.length);
    const dummy = new THREE.Object3D();
    stepCoords.forEach(([sx, sz], idx) => {
      dummy.position.set(sx, 0.055, sz);
      dummy.rotation.set(0, idx * 0.7, 0);
      const sc = 0.85 + (idx % 3) * 0.16;
      dummy.scale.set(sc * 1.15, 1, sc * 0.9);
      dummy.updateMatrix();
      stoneInst.setMatrixAt(idx, dummy.matrix);
    });
    stoneInst.instanceMatrix.needsUpdate = true;
    stoneInst.receiveShadow = true;
    stoneInst.computeBoundingSphere();
    this.group.add(stoneInst);

    // 48 Instanced Woodland Fern Tufts along Embankments, Shrine & Sakura Roots
    const fernSpots: [number, number][] = [
      [-14.5, -35.2], [15.6, -37.2], [-23.4, 10.6], [25.6, 12.6],
      [-21.2, 47.4], [22.4, 49.6], [-45.4, -23.4], [47.4, -31.4],
      [-43.2, -52.2], [-53.2, -45.2], [-18.5, 18.2], [18.5, 18.2],
      [-28.5, 18.2], [28.5, 18.2], [-16.5, 43.2], [18.5, 43.2],
      [-38.5, 18.2], [38.5, 18.2], [10.4, -28.5], [21.6, -28.5],
      [-12.2, -48.5], [12.2, -48.5], [-40.5, -31.5], [40.5, -39.5],
    ];
    const fernGeo = this.trackGeom(new THREE.PlaneGeometry(0.95, 0.95));
    const fernInst = new THREE.InstancedMesh(fernGeo, this.mats.fernLeaf, fernSpots.length * 2);
    let fi = 0;
    for (const [fx, fz] of fernSpots) {
      for (let c = 0; c < 2; c++) {
        dummy.position.set(fx, 0.42, fz);
        dummy.rotation.set(0.18, c * (Math.PI / 2) + fx * 0.3, 0);
        const sc = 0.85 + (fi % 4) * 0.14;
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        fernInst.setMatrixAt(fi++, dummy.matrix);
      }
    }
    fernInst.instanceMatrix.needsUpdate = true;
    fernInst.computeBoundingSphere();
    this.group.add(fernInst);
  }

  // ---------------------------------------------------------------------------
  // 12. PHASE 4: RISING INCENSE SMOKE, FIREFLY CLUSTERS & CANAL CAUSTICS
  // ---------------------------------------------------------------------------
  private buildNocturnalAtmospherePhase4() {
    // 1. Rising Incense & Hearth Smoke Wisps
    const smokeSources: [number, number, number, number][] = [
      [0, 1.35, -35.8, 2.8], // Pagoda Jōkōro cauldron
      [-19.7, 4.9, -4.0, 4.2], // Forge chimney
      [-28.0, 13.0, -22.0, 4.8], // Tavern Kemuridashi vent
    ];
    const smokeGeo = this.trackGeom(new THREE.PlaneGeometry(1.4, 1.4));
    for (const [sx, sy, sz, rise] of smokeSources) {
      for (let k = 0; k < 4; k++) {
        const wisp = new THREE.Mesh(smokeGeo, this.mats.incenseSmoke);
        wisp.position.set(sx, sy + k * 0.7, sz);
        this.group.add(wisp);
        this.smokeWisps.push({
          mesh: wisp,
          baseX: sx,
          baseY: sy,
          baseZ: sz,
          phase: k * 1.5 + sx * 0.2,
          rise,
        });
      }
    }

    // 2. Gentle Firefly Clusters hovering over Lotus Beds, Bamboo Groves & Zen Garden
    const ffCount = 72;
    const ffPos = new Float32Array(ffCount * 3);
    this.fireflyBase = new Float32Array(ffCount * 3);
    const ffClusters: [number, number, number][] = [
      [-16, 0.9, 24],
      [18, 0.9, 24],
      [22, 0.9, 38],
      [-39, 1.6, -32],
      [16, 1.1, -28],
      [-51, 1.5, -50],
    ];
    for (let i = 0; i < ffCount; i++) {
      const c = ffClusters[i % ffClusters.length];
      const bx = c[0] + Math.sin(i * 2.1) * 4.2;
      const by = c[1] + ((i * 0.37) % 1.8);
      const bz = c[2] + Math.cos(i * 1.7) * 4.2;
      ffPos[i * 3] = bx;
      ffPos[i * 3 + 1] = by;
      ffPos[i * 3 + 2] = bz;
      this.fireflyBase[i * 3] = bx;
      this.fireflyBase[i * 3 + 1] = by;
      this.fireflyBase[i * 3 + 2] = bz;
    }
    const ffGeo = this.trackGeom(new THREE.BufferGeometry());
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    const ffMat = new THREE.PointsMaterial({
      color: 0xd9f99d,
      size: 0.22,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.disposableMats.push(ffMat);
    this.fireflyPoints = new THREE.Points(ffGeo, ffMat);
    this.group.add(this.fireflyPoints);

    // 3. Canal Embankment Caustic Shimmer Strips
    const causticGeo = this.trackGeom(new THREE.PlaneGeometry(110, 3.2));
    for (const cz of [21.6, 40.4]) {
      const strip = new THREE.Mesh(causticGeo, this.mats.causticShimmer);
      strip.rotation.x = -Math.PI / 2;
      strip.position.set(0, -0.41, cz);
      this.group.add(strip);
    }

    // 4. Nocturnal Drizzle Raindrop Splash Rings on Wet Cobblestone Puddles & Canal
    const splashGeo = this.trackGeom(new THREE.PlaneGeometry(1, 1));
    const splashCoords: [number, number, number][] = [
      [-5.8, 0.038, -6.0],
      [6.4, 0.038, 2.0],
      [-11.5, 0.038, -18.0],
      [9.5, 0.038, -24.0],
      [-21.0, 0.038, 9.0],
      [15.0, 0.038, 6.0],
      [-8.0, 0.038, 55.0],
      [9.0, 0.038, 60.0],
      [-22.0, 0.038, 54.0],
      [-1.5, 0.055, -14.0],
      [1.8, 0.055, -2.0],
      [-2.0, 0.055, 8.0],
      [-25.0, -0.4, 26.0],
      [-8.0, -0.4, 34.0],
      [10.0, -0.4, 27.0],
      [24.0, -0.4, 35.0],
      [-16.0, -0.4, 31.0],
      [16.0, -0.4, 31.0],
    ];
    splashCoords.forEach(([rx, ry, rz], idx) => {
      const ring = new THREE.Mesh(splashGeo, this.mats.wetPuddleRipple);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(rx, ry, rz);
      this.group.add(ring);
      this.rainSplashRings.push({
        mesh: ring,
        phase: idx * 0.43,
        speed: 1.4 + (idx % 3) * 0.35,
        maxScale: ry < 0 ? 1.55 : 1.05,
      });
    });
  }

  public update(dt: number, t: number) {
    // 1. Turning Waterwheel, Grindstone & Battering Ram Beam
    if (this.waterwheelRotor) {
      this.waterwheelRotor.rotation.z -= dt * 0.85;
    }
    if (this.grindstoneWheel) {
      this.grindstoneWheel.rotation.z -= dt * 1.9;
    }
    if (this.bellBatteringBeam) {
      this.bellBatteringBeam.position.z = 1.75 + Math.sin(t * 1.1) * 0.14;
    }
    if (this.wheelFoamRing) {
      const s = 0.94 + Math.sin(t * 3.4) * 0.08;
      this.wheelFoamRing.scale.set(s, s, 1);
    }
    if (this.waterfallSplash) {
      const ws = 0.92 + Math.cos(t * 4.1) * 0.1;
      this.waterfallSplash.scale.set(ws, ws, 1);
    }

    // 2. Patrolling Guards (ping-pong patrol with smooth turnaround & stride)
    for (const g of this.guards) {
      const cycle = (t * g.speed + g.phase) % 2;
      const forward = cycle <= 1;
      const u = forward ? cycle : 2 - cycle;
      const smoothU = u * u * (3 - 2 * u);

      g.root.position.lerpVectors(g.p0, g.p1, smoothU);
      if (g.isBridgeArch) {
        const archT = (g.root.position.z - 31) / 13.44;
        g.root.position.y = 1.525 + Math.max(0, 1 - archT * archT) * 1.15;
      }

      const targetX = forward ? g.p1.x : g.p0.x;
      const targetZ = forward ? g.p1.z : g.p0.z;
      g.root.rotation.y = Math.atan2(targetX - g.root.position.x, targetZ - g.root.position.z);

      const stride = Math.sin(t * 6.5 + g.phase) * 0.42;
      g.leftLeg.rotation.x = stride;
      g.rightLeg.rotation.x = -stride;
      g.leftArm.rotation.x = -stride * 0.55;
      g.rightArm.rotation.x = stride * 0.25;
      g.lanternPivot.rotation.z = Math.sin(t * 3.8 + g.phase) * 0.1;
    }

    // 3. Idle Villagers, Monk & Fisherman
    for (const v of this.villagers) {
      if (v.isMonk) {
        v.root.rotation.x = Math.sin(t * 1.2 + v.phase) * 0.08;
      } else {
        v.head.rotation.y = Math.sin(t * 1.1 + v.phase) * 0.26;
        v.arm.rotation.x = Math.sin(t * 2.0 + v.phase) * 0.16;
      }
    }

    // 4. Floating Tōrō Nagashi Water Lanterns drifting east along canal
    for (const tl of this.toroLanterns) {
      tl.group.position.x += tl.speed * dt;
      if (tl.group.position.x > 60) tl.group.position.x = -60;
      tl.group.position.y = -0.4 + Math.sin(t * 1.8 + tl.phase) * 0.04;
      tl.group.position.z = tl.baseZ + Math.sin(t * 0.6 + tl.phase) * 0.35;
      tl.pool.position.x = tl.group.position.x;
      tl.pool.position.z = tl.group.position.z;
    }

    // 5. Swaying Alleyway Chochin Lanterns
    for (const ch of this.swayingChochins) {
      ch.group.rotation.z = Math.sin(t * 2.1 + ch.phase) * 0.09;
      ch.group.rotation.x = Math.cos(t * 1.7 + ch.phase) * 0.05;
    }

    // 6. Rising Incense & Hearth Smoke Wisps
    for (const sw of this.smokeWisps) {
      const prog = ((t * 0.32 + sw.phase) % 1);
      sw.mesh.position.set(
        sw.baseX + Math.sin(t * 1.4 + sw.phase) * 0.32 * prog,
        sw.baseY + prog * sw.rise,
        sw.baseZ + Math.cos(t * 1.1 + sw.phase) * 0.24 * prog
      );
      const sc = 0.65 + prog * 1.35;
      sw.mesh.scale.set(sc, sc, 1);
      sw.mesh.rotation.y = t * 0.3 + sw.phase;
    }

    // 7. Hovering Firefly Clusters
    if (this.fireflyPoints && this.fireflyBase) {
      const attr = this.fireflyPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = attr.array as Float32Array;
      for (let i = 0; i < arr.length; i += 3) {
        const seed = i * 0.37;
        arr[i] = this.fireflyBase[i] + Math.sin(t * 1.3 + seed) * 0.85;
        arr[i + 1] = this.fireflyBase[i + 1] + Math.sin(t * 2.1 + seed * 1.3) * 0.35;
        arr[i + 2] = this.fireflyBase[i + 2] + Math.cos(t * 1.1 + seed * 0.8) * 0.85;
      }
      attr.needsUpdate = true;
    }

    // 8. Raindrop Splash Ripples on Wet Puddles & Canal
    for (let i = 0; i < this.rainSplashRings.length; i++) {
      const sr = this.rainSplashRings[i];
      const prog = (t * sr.speed + sr.phase) % 1;
      const sc = 0.25 + prog * sr.maxScale;
      sr.mesh.scale.set(sc, sc, 1);
      sr.mesh.visible = prog < 0.88;
    }
  }

  public dispose() {
    this.disposableGeoms.forEach((g) => g.dispose());
    this.disposableMats.forEach((m) => m.dispose());
  }
}
