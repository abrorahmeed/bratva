import * as THREE from "three";

export class WorldSystem {
  constructor(scene, options = {}) {
    this.scene = scene;
    this.chunkSize = options.chunkSize || 24;
    this.chunkRadius = options.chunkRadius || 10;
    this.terrainSegments = options.terrainSegments || 12;
    this.propsPerChunk = options.propsPerChunk || 7;
    this.seed = options.seed || 777123;

    this.terrainEdits = {};
    this.dugPlots = {};
    this.cutTreesState = {};
    this.brokenRocksState = {};
    this.worldStructures = {};

    this.activeChunks = new Map();
    this.activeRocks = [];
    this.activeCrates = [];
    this.activeTreeRecords = [];
    this.activeBushCoords = [];
    this.structureMeshes = {};
    this.cropMeshes = {};

    this.dummy = new THREE.Object3D();
    this.currentCenterChunk = { cx: null, cz: null };
    this.isNightTime = false;

    this._initSharedAssets();
    this._initCrittersAndBirds();
  }

  setSeed(newSeed) {
    this.seed = newSeed;
  }

  _initSharedAssets() {
    this.terrainMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02,
      flatShading: true
    });

    this.trunkGeo = new THREE.CylinderGeometry(0.18, 0.36, 2.7, 5);
    this.trunkGeo.translate(0, 1.35, 0);
    this.trunkMat = new THREE.MeshStandardMaterial({ color: 0x54331b, roughness: 0.95, flatShading: true });

    this.folNearGeo = new THREE.ConeGeometry(1.85, 3.8, 6);
    this.folNearGeo.translate(0, 3.4, 0);
    this.folFarGeo = new THREE.ConeGeometry(1.65, 3.4, 4);
    this.folFarGeo.translate(0, 3.2, 0);
    this.folMat = new THREE.MeshStandardMaterial({ color: 0x1f6335, roughness: 0.88, flatShading: true });
    this.folDetailMat = new THREE.MeshStandardMaterial({ color: 0x2b7a42, roughness: 0.84, flatShading: true });

    this.bushGeo = new THREE.DodecahedronGeometry(0.8, 0);
    this.bushGeo.scale(1.2, 0.7, 1.1);
    this.bushGeo.translate(0, 0.4, 0);
    this.bushMat = new THREE.MeshStandardMaterial({ color: 0x2d7a3e, roughness: 0.9, flatShading: true });

    // 1-chunk high-detail ground dressing (grass blades & pebbles)
    this.bladeGeo = new THREE.ConeGeometry(0.06, 0.42, 3);
    this.bladeGeo.translate(0, 0.21, 0);
    this.bladeMat = new THREE.MeshStandardMaterial({ color: 0x4d8c37, roughness: 0.85, flatShading: true });

    this.pebbleGeo = new THREE.DodecahedronGeometry(0.16, 0);
    this.pebbleGeo.scale(1.3, 0.55, 1.0);
    this.pebbleGeo.translate(0, 0.07, 0);
    this.pebbleMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.92, flatShading: true });

    this.rockGeo = new THREE.DodecahedronGeometry(1.2, 0);
    this.rockMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.92, flatShading: true });

    this.crateGeo = new THREE.BoxGeometry(1.05, 1.05, 1.05);
    this.crateGeo.translate(0, 0.52, 0);
    this.crateMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.82, flatShading: true });
  }

  _initCrittersAndBirds() {
    this.critterCount = 20;
    const pos = new Float32Array(this.critterCount * 3);
    this.critterSeeds = new Float32Array(this.critterCount);
    for (let i = 0; i < this.critterCount; i++) this.critterSeeds[i] = i * 1.85;

    this.critterGeo = new THREE.BufferGeometry();
    this.critterGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.critterMat = new THREE.PointsMaterial({
      size: 0.28,
      color: 0xd9f99d,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      fog: false
    });
    this.critterPoints = new THREE.Points(this.critterGeo, this.critterMat);
    this.scene.add(this.critterPoints);

    this.birdFlocks = [];
    this.birdLineMat = new THREE.LineBasicMaterial({ color: 0x1e293b, transparent: true, opacity: 0.7 });
    this.nextBirdTimer = 6.0;
  }

  hash2(x, y) {
    let h = Math.imul(x ^ this.seed, 374761393) + Math.imul(y ^ (this.seed >> 1), 668265263);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  getBaseTerrainHeight(x, z) {
    const s = this.seed * 0.0017;
    const rolling = Math.sin(x * 0.02 + s) * Math.cos(z * 0.02 - s) * 8.5;
    const ridge = (1.0 - Math.abs(Math.sin(x * 0.035 + z * 0.026 + s * 1.4))) * 3.5;
    const detail = Math.sin(x * 0.09 + s * 2.2) * Math.cos(z * 0.09 - s) * 1.1;
    const flatten = Math.min(1, Math.hypot(x, z) / 15);
    return (rolling + ridge + detail) * flatten;
  }

  getTerrainHeight(x, z) {
    let h = this.getBaseTerrainHeight(x, z);
    for (const key in this.terrainEdits) {
      const ed = this.terrainEdits[key];
      const d = Math.hypot(x - ed.x, z - ed.z);
      if (d < ed.radius) {
        const w = 1.0 - d / ed.radius;
        const smooth = w * w * (3 - 2 * w);
        if (typeof ed.targetY === "number") {
          h = THREE.MathUtils.lerp(h, ed.targetY, smooth);
        } else if (typeof ed.deltaY === "number") {
          h += ed.deltaY * smooth;
        }
      }
    }
    return h;
  }

  getChunkCoords(x, z) {
    return { cx: Math.floor(x / this.chunkSize), cz: Math.floor(z / this.chunkSize) };
  }

  isWithinTwoChunks(x, z, anchorPos) {
    if (!anchorPos) return false;
    return Math.hypot(x - anchorPos.x, z - anchorPos.z) <= this.chunkSize * 2;
  }

  isWithinOneChunk(x, z, anchorPos) {
    if (!anchorPos) return false;
    return Math.hypot(x - anchorPos.x, z - anchorPos.z) <= this.chunkSize * 1.15;
  }

  refreshRockInstance(rObj) {
    if (!rObj || !rObj.mesh || typeof rObj.index !== "number") return;
    const broken = !!this.brokenRocksState[rObj.id];
    const ratio = broken ? 0 : Math.max(0.25, rObj.stonesLeft / rObj.maxStones);
    const sc = broken ? 0 : rObj.scale * (0.65 + 0.35 * ratio);
    this.dummy.position.set(rObj.x, rObj.y + sc * 0.42, rObj.z);
    this.dummy.rotation.set(0.18, rObj.rotY, 0.14);
    this.dummy.scale.set(sc, sc * 0.8, sc);
    this.dummy.updateMatrix();
    rObj.mesh.setMatrixAt(rObj.index, this.dummy.matrix);
    rObj.mesh.instanceMatrix.needsUpdate = true;
  }

  createChunk(cx, cz) {
    const key = `${cx},${cz}`;
    if (this.activeChunks.has(key)) return;

    const group = new THREE.Group();
    const ox = cx * this.chunkSize;
    const oz = cz * this.chunkSize;

    const tGeo = new THREE.PlaneGeometry(this.chunkSize, this.chunkSize, this.terrainSegments, this.terrainSegments);
    tGeo.rotateX(-Math.PI / 2);
    const pos = tGeo.attributes.position;
    const cols = new Float32Array(pos.count * 3);

    const cValley = new THREE.Color(0x28592b);
    const cMeadow = new THREE.Color(0x4d7c32);
    const cRidge = new THREE.Color(0x78716c);
    const cDirt = new THREE.Color(0x6b533b);
    const tmp = new THREE.Color();

    for (let i = 0; i < pos.count; i++) {
      const wx = ox + this.chunkSize * 0.5 + pos.getX(i);
      const wz = oz + this.chunkSize * 0.5 + pos.getZ(i);
      const wy = this.getTerrainHeight(wx, wz);
      pos.setX(i, wx);
      pos.setY(i, wy);
      pos.setZ(i, wz);

      const pathNoise = Math.abs(Math.sin(wx * 0.03 + Math.cos(wz * 0.03) * 1.5));
      if (wy < -1.5) tmp.copy(cValley).lerp(cMeadow, (wy + 10) / 8.5);
      else if (wy < 6.0) tmp.copy(cMeadow).lerp(cRidge, (wy + 1.5) / 7.5);
      else tmp.copy(cRidge);
      if (pathNoise < 0.08 && wy < 4.5) tmp.lerp(cDirt, 0.55);

      cols[i * 3] = tmp.r;
      cols[i * 3 + 1] = tmp.g;
      cols[i * 3 + 2] = tmp.b;
    }

    tGeo.setAttribute("color", new THREE.BufferAttribute(cols, 3));
    tGeo.computeVertexNormals();
    const terrainMesh = new THREE.Mesh(tGeo, this.terrainMat);
    terrainMesh.receiveShadow = true;
    group.add(terrainMesh);

    // 1-chunk detailed ground dressing (grass blades on meadow, pebbles on ridge/dirt)
    const blades = [];
    const pebbles = [];
    for (let d = 0; d < 28; d++) {
      const gx = ox + 1 + this.hash2(cx * 53 + d, cz * 31 + d) * (this.chunkSize - 2);
      const gz = oz + 1 + this.hash2(cx * 29 + d, cz * 61 + d) * (this.chunkSize - 2);
      const gy = this.getTerrainHeight(gx, gz);
      const sc = 0.7 + this.hash2(cx + d * 2, cz - d) * 0.8;
      const rotY = this.hash2(cx - d, cz + d * 3) * Math.PI * 2;
      if (gy > 4.2) {
        pebbles.push({ x: gx, y: gy, z: gz, sc, rotY });
      } else {
        blades.push({ x: gx, y: gy, z: gz, sc, rotY });
      }
    }

    let bladesMesh = null;
    if (blades.length > 0) {
      bladesMesh = new THREE.InstancedMesh(this.bladeGeo, this.bladeMat, blades.length);
      bladesMesh.visible = false;
      for (let i = 0; i < blades.length; i++) {
        const b = blades[i];
        this.dummy.position.set(b.x, b.y, b.z);
        this.dummy.rotation.set(0.08, b.rotY, 0.06);
        this.dummy.scale.set(b.sc, b.sc, b.sc);
        this.dummy.updateMatrix();
        bladesMesh.setMatrixAt(i, this.dummy.matrix);
      }
      bladesMesh.instanceMatrix.needsUpdate = true;
      group.add(bladesMesh);
    }

    let pebblesMesh = null;
    if (pebbles.length > 0) {
      pebblesMesh = new THREE.InstancedMesh(this.pebbleGeo, this.pebbleMat, pebbles.length);
      pebblesMesh.visible = false;
      for (let i = 0; i < pebbles.length; i++) {
        const pb = pebbles[i];
        this.dummy.position.set(pb.x, pb.y, pb.z);
        this.dummy.rotation.set(0.15, pb.rotY, 0.1);
        this.dummy.scale.set(pb.sc, pb.sc, pb.sc);
        this.dummy.updateMatrix();
        pebblesMesh.setMatrixAt(i, this.dummy.matrix);
      }
      pebblesMesh.instanceMatrix.needsUpdate = true;
      group.add(pebblesMesh);
    }

    const chunkTrees = [];
    const chunkRocks = [];
    const chunkCrates = [];
    const chunkBushes = [];

    for (let p = 0; p < this.propsPerChunk; p++) {
      const rx = this.hash2(cx * 37 + p, cz * 19 + p);
      const rz = this.hash2(cx * 23 + p, cz * 41 + p);
      const wx = ox + 2 + rx * (this.chunkSize - 4);
      const wz = oz + 2 + rz * (this.chunkSize - 4);
      if (Math.hypot(wx, wz) < 8) continue;

      const wy = this.getTerrainHeight(wx, wz);
      const scale = 0.85 + this.hash2(cx + p, cz - p) * 0.6;
      const rotY = this.hash2(cx - p, cz + p) * Math.PI * 2;
      const kind = p % 4;

      if (kind === 0 || kind === 1) {
        const treeId = `t_${cx}_${cz}_${p}`;
        const saved = this.cutTreesState[treeId];
        const rec = {
          id: treeId, chunkKey: key, x: wx, y: wy, z: wz, scale, rotY,
          phase: this.hash2(cx * 7 + p, cz * 13 + p) * Math.PI * 2,
          hp: saved ? saved.hp : 100,
          state: saved ? saved.state : "standing"
        };
        chunkTrees.push(rec);
        this.activeTreeRecords.push(rec);
      } else if (kind === 2) {
        const rockId = `rk_${cx}_${cz}_${p}`;
        const rScale = 0.75 + this.hash2(cx + p * 3, cz + p * 5) * 1.1;
        const maxStones = this.hash2(cx * 17 + p, cz * 29 + p) >= 0.5 ? 8 : 7;
        const savedRock = this.brokenRocksState[rockId];
        const stonesLeft = savedRock ? Math.max(0, savedRock.stonesLeft ?? 0) : maxStones;
        const rObj = {
          id: rockId, chunkKey: key, x: wx, y: wy, z: wz,
          scale: rScale, rotY, radius: rScale * 1.05,
          maxStones, stonesLeft,
          broken: stonesLeft <= 0 || !!(savedRock && savedRock.broken),
          mesh: null, index: -1
        };
        chunkRocks.push(rObj);
        this.activeRocks.push(rObj);
      } else {
        const bObj = { x: wx, y: wy, z: wz, scale: 0.75 + this.hash2(cx * 11 + p, cz) * 0.45, rotY, phase: p * 1.3 };
        chunkBushes.push(bObj);
        this.activeBushCoords.push(bObj);

        if (p === 3) {
          const cObj = { id: `c_${cx}_${cz}_${p}`, x: wx + 2.1, y: this.getTerrainHeight(wx + 2.1, wz), z: wz, rotY, phase: p * 1.1, opened: false };
          chunkCrates.push(cObj);
          this.activeCrates.push(cObj);
        }
      }
    }

    const trunksMesh = new THREE.InstancedMesh(this.trunkGeo, this.trunkMat, Math.max(1, chunkTrees.length));
    const folNearMesh = new THREE.InstancedMesh(this.folNearGeo, this.folMat, Math.max(1, chunkTrees.length));
    const folUpperMesh = new THREE.InstancedMesh(this.folNearGeo, this.folDetailMat, Math.max(1, chunkTrees.length));
    const folFarMesh = new THREE.InstancedMesh(this.folFarGeo, this.folMat, Math.max(1, chunkTrees.length));
    trunksMesh.castShadow = true;
    folNearMesh.castShadow = true;
    folUpperMesh.visible = false;
    if (chunkTrees.length > 0) group.add(trunksMesh, folNearMesh, folUpperMesh, folFarMesh);

    let bushesMesh = null;
    if (chunkBushes.length > 0) {
      bushesMesh = new THREE.InstancedMesh(this.bushGeo, this.bushMat, chunkBushes.length);
      bushesMesh.receiveShadow = true;
      group.add(bushesMesh);
    }

    if (chunkRocks.length > 0) {
      const rocksMesh = new THREE.InstancedMesh(this.rockGeo, this.rockMat, chunkRocks.length);
      rocksMesh.castShadow = true;
      rocksMesh.receiveShadow = true;
      for (let i = 0; i < chunkRocks.length; i++) {
        const rk = chunkRocks[i];
        rk.mesh = rocksMesh;
        rk.index = i;
        const sc = rk.broken ? 0 : rk.scale * (0.65 + 0.35 * (rk.stonesLeft / rk.maxStones));
        this.dummy.position.set(rk.x, rk.y + sc * 0.42, rk.z);
        this.dummy.rotation.set(0.18, rk.rotY, 0.14);
        this.dummy.scale.set(sc, sc * 0.8, sc);
        this.dummy.updateMatrix();
        rocksMesh.setMatrixAt(i, this.dummy.matrix);
      }
      rocksMesh.instanceMatrix.needsUpdate = true;
      group.add(rocksMesh);
    }

    let cratesMesh = null;
    if (chunkCrates.length > 0) {
      cratesMesh = new THREE.InstancedMesh(this.crateGeo, this.crateMat, chunkCrates.length);
      cratesMesh.castShadow = true;
      cratesMesh.receiveShadow = true;
      group.add(cratesMesh);
    }

    this.scene.add(group);
    const chObj = {
      key, cx, cz, group, tGeo,
      chunkTrees, chunkRocks, chunkCrates, chunkBushes,
      trunksMesh, folNearMesh, folUpperMesh, folFarMesh,
      bushesMesh, cratesMesh, bladesMesh, pebblesMesh
    };
    this.activeChunks.set(key, chObj);
    this.updateChunkPropsAnimation(chObj, 0, null);
  }

  updateChunkPropsAnimation(ch, elapsed, anchorPos) {
    const chunkCenterX = (ch.cx + 0.5) * this.chunkSize;
    const chunkCenterZ = (ch.cz + 0.5) * this.chunkSize;
    const nearTwo = this.isWithinTwoChunks(chunkCenterX, chunkCenterZ, anchorPos);
    const nearOne = this.isWithinOneChunk(chunkCenterX, chunkCenterZ, anchorPos);

    if (ch.bladesMesh) ch.bladesMesh.visible = nearOne;
    if (ch.pebblesMesh) ch.pebblesMesh.visible = nearOne;

    if (ch.chunkTrees && ch.chunkTrees.length) {
      for (let i = 0; i < ch.chunkTrees.length; i++) {
        const tr = ch.chunkTrees[i];
        if (tr.state === "cut") {
          this.dummy.position.set(tr.x, tr.y, tr.z);
          this.dummy.rotation.set(0, tr.rotY, 0);
          this.dummy.scale.set(tr.scale, tr.scale * 0.22, tr.scale);
          this.dummy.updateMatrix();
          ch.trunksMesh.setMatrixAt(i, this.dummy.matrix);

          this.dummy.scale.set(0, 0, 0);
          this.dummy.updateMatrix();
          ch.folNearMesh.setMatrixAt(i, this.dummy.matrix);
          ch.folUpperMesh.setMatrixAt(i, this.dummy.matrix);
          ch.folFarMesh.setMatrixAt(i, this.dummy.matrix);
        } else {
          const swayZ = nearTwo ? Math.sin(elapsed * 1.1 + tr.phase) * 0.022 : 0;
          const swayX = nearTwo ? Math.cos(elapsed * 0.9 + tr.phase) * 0.016 : 0;
          this.dummy.position.set(tr.x, tr.y, tr.z);
          this.dummy.rotation.set(0, tr.rotY, 0);
          this.dummy.scale.set(tr.scale, tr.scale, tr.scale);
          this.dummy.updateMatrix();
          ch.trunksMesh.setMatrixAt(i, this.dummy.matrix);

          this.dummy.rotation.set(swayX, tr.rotY, swayZ);
          this.dummy.updateMatrix();
          ch.folNearMesh.setMatrixAt(i, this.dummy.matrix);
          ch.folFarMesh.setMatrixAt(i, this.dummy.matrix);

          if (nearOne) {
            this.dummy.position.set(tr.x, tr.y + 1.15 * tr.scale, tr.z);
            this.dummy.scale.set(tr.scale * 0.72, tr.scale * 0.75, tr.scale * 0.72);
            this.dummy.updateMatrix();
            ch.folUpperMesh.setMatrixAt(i, this.dummy.matrix);
          } else {
            this.dummy.scale.set(0, 0, 0);
            this.dummy.updateMatrix();
            ch.folUpperMesh.setMatrixAt(i, this.dummy.matrix);
          }
        }
      }
      ch.folUpperMesh.visible = nearOne;
      ch.trunksMesh.instanceMatrix.needsUpdate = true;
      ch.folNearMesh.instanceMatrix.needsUpdate = true;
      ch.folUpperMesh.instanceMatrix.needsUpdate = true;
      ch.folFarMesh.instanceMatrix.needsUpdate = true;
    }

    if (ch.bushesMesh && ch.chunkBushes.length) {
      for (let i = 0; i < ch.chunkBushes.length; i++) {
        const b = ch.chunkBushes[i];
        const w = nearTwo ? Math.sin(elapsed * 1.4 + b.phase) * 0.025 : 0;
        const bScale = nearOne ? b.scale * 1.12 : b.scale;
        this.dummy.position.set(b.x, b.y, b.z);
        this.dummy.rotation.set(w, b.rotY, -w);
        this.dummy.scale.set(bScale, bScale, bScale);
        this.dummy.updateMatrix();
        ch.bushesMesh.setMatrixAt(i, this.dummy.matrix);
      }
      ch.bushesMesh.instanceMatrix.needsUpdate = true;
    }

    if (ch.cratesMesh && ch.chunkCrates.length) {
      for (let i = 0; i < ch.chunkCrates.length; i++) {
        const c = ch.chunkCrates[i];
        const bob = c.opened ? -0.35 : (nearTwo ? Math.sin(elapsed * 2.0 + c.phase) * 0.05 : 0);
        const sc = c.opened ? 0.5 : 1.0;
        this.dummy.position.set(c.x, c.y + bob, c.z);
        this.dummy.rotation.set(0, c.rotY, 0);
        this.dummy.scale.set(sc, sc, sc);
        this.dummy.updateMatrix();
        ch.cratesMesh.setMatrixAt(i, this.dummy.matrix);
      }
      ch.cratesMesh.instanceMatrix.needsUpdate = true;
    }
  }

  removeChunk(key) {
    const ch = this.activeChunks.get(key);
    if (!ch) return;
    this.scene.remove(ch.group);
    ch.tGeo.dispose();

    for (let i = this.activeRocks.length - 1; i >= 0; i--) {
      if (ch.chunkRocks.includes(this.activeRocks[i])) this.activeRocks.splice(i, 1);
    }
    for (let i = this.activeCrates.length - 1; i >= 0; i--) {
      if (ch.chunkCrates.includes(this.activeCrates[i])) this.activeCrates.splice(i, 1);
    }
    for (let i = this.activeBushCoords.length - 1; i >= 0; i--) {
      if (ch.chunkBushes.includes(this.activeBushCoords[i])) this.activeBushCoords.splice(i, 1);
    }
    for (let i = this.activeTreeRecords.length - 1; i >= 0; i--) {
      if (this.activeTreeRecords[i].chunkKey === key) this.activeTreeRecords.splice(i, 1);
    }
    this.activeChunks.delete(key);
  }

  updateChunksAroundPlayer(wx, wz) {
    const { cx, cz } = this.getChunkCoords(wx, wz);
    if (cx === this.currentCenterChunk.cx && cz === this.currentCenterChunk.cz) return;
    this.currentCenterChunk = { cx, cz };

    const needed = new Set();
    for (let dx = -this.chunkRadius; dx <= this.chunkRadius; dx++) {
      for (let dz = -this.chunkRadius; dz <= this.chunkRadius; dz++) {
        if (dx * dx + dz * dz <= this.chunkRadius * this.chunkRadius) {
          const ncx = cx + dx;
          const ncz = cz + dz;
          const key = `${ncx},${ncz}`;
          needed.add(key);
          if (!this.activeChunks.has(key)) this.createChunk(ncx, ncz);
        }
      }
    }
    for (const key of Array.from(this.activeChunks.keys())) {
      if (!needed.has(key)) this.removeChunk(key);
    }
  }

  rebuildChunksNear(wx, wz, radiusChunks = 2) {
    const { cx, cz } = this.getChunkCoords(wx, wz);
    for (let dx = -radiusChunks; dx <= radiusChunks; dx++) {
      for (let dz = -radiusChunks; dz <= radiusChunks; dz++) {
        const k = `${cx + dx},${cz + dz}`;
        if (this.activeChunks.has(k)) {
          this.removeChunk(k);
          this.createChunk(cx + dx, cz + dz);
        }
      }
    }
  }

  updateLOD(camPos) {
    this.activeChunks.forEach((ch) => {
      if (!ch.chunkTrees.length) return;
      const dist = Math.hypot(camPos.x - (ch.cx + 0.5) * this.chunkSize, camPos.z - (ch.cz + 0.5) * this.chunkSize);
      if (dist > 140) {
        ch.folNearMesh.visible = false;
        ch.folFarMesh.visible = false;
      } else if (dist > 55) {
        ch.folNearMesh.visible = false;
        ch.folFarMesh.visible = true;
      } else {
        ch.folNearMesh.visible = true;
        ch.folFarMesh.visible = false;
      }
    });
  }

  updateCritters(elapsed, anchorPos) {
    if (!anchorPos) {
      this.critterPoints.visible = false;
      return;
    }

    const twoChunkLimit = this.chunkSize * 2;
    const anchors = [];
    for (let i = 0; i < this.activeTreeRecords.length && anchors.length < 4; i++) {
      const tr = this.activeTreeRecords[i];
      if (tr.state === "standing" && Math.hypot(tr.x - anchorPos.x, tr.z - anchorPos.z) <= twoChunkLimit) {
        anchors.push({ x: tr.x, y: tr.y, z: tr.z });
      }
    }
    for (let i = 0; i < this.activeBushCoords.length && anchors.length < 5; i++) {
      const b = this.activeBushCoords[i];
      if (Math.hypot(b.x - anchorPos.x, b.z - anchorPos.z) <= twoChunkLimit) {
        anchors.push({ x: b.x, y: b.y, z: b.z });
      }
    }

    if (!anchors.length) {
      this.critterPoints.visible = false;
      return;
    }

    this.critterPoints.visible = true;
    this.critterMat.color.setHex(this.isNightTime ? 0xd9f99d : 0xfef08a);
    this.critterMat.size = this.isNightTime ? 0.25 : 0.32;

    const attr = this.critterGeo.attributes.position;
    for (let i = 0; i < this.critterCount; i++) {
      const anc = anchors[i % anchors.length];
      const s = this.critterSeeds[i];
      const rad = this.isNightTime ? 1.3 : 1.9;
      const spd = this.isNightTime ? 0.5 : 1.45;
      attr.setXYZ(
        i,
        anc.x + Math.cos(elapsed * spd + s) * rad,
        anc.y + (this.isNightTime ? 0.85 + Math.sin(elapsed * 1.1 + s) * 0.3 : 1.3 + Math.abs(Math.sin(elapsed * 2.8 + s)) * 0.6),
        anc.z + Math.sin(elapsed * spd * 0.85 + s) * rad
      );
    }
    attr.needsUpdate = true;
  }

  _spawnBirdFlock(anchorPos) {
    if (!anchorPos || this.birdFlocks.length >= 2) return;
    const g = new THREE.Group();
    const ang = Math.random() * Math.PI * 2;
    const dx = -Math.cos(ang);
    const dz = -Math.sin(ang);
    const birds = [];
    for (let b = 0; b < 4; b++) {
      const geo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-1.2, 0.15, 0.7),
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(1.2, 0.15, 0.7)
      ]);
      const line = new THREE.Line(geo, this.birdLineMat);
      line.position.set((b - 1.5) * 3.4, (b % 2) * 0.6, Math.abs(b - 1.5) * 2.2);
      line.rotation.y = Math.atan2(-dx, -dz);
      g.add(line);
      birds.push({ geo, phase: b * 0.8 });
    }
    g.position.set(anchorPos.x + Math.cos(ang) * 130, Math.max(32, anchorPos.y + 42), anchorPos.z + Math.sin(ang) * 130);
    this.scene.add(g);
    this.birdFlocks.push({ group: g, birds, vx: dx * 13, vz: dz * 13, age: 0, maxAge: 19 });
  }

  updateBirds(dt, elapsed, anchorPos) {
    this.birdLineMat.color.setHex(this.isNightTime ? 0x475569 : 0x1e293b);
    this.nextBirdTimer -= dt;
    if (this.nextBirdTimer <= 0 && anchorPos) {
      this._spawnBirdFlock(anchorPos);
      this.nextBirdTimer = 17 + Math.random() * 12;
    }
    for (let i = this.birdFlocks.length - 1; i >= 0; i--) {
      const fl = this.birdFlocks[i];
      fl.age += dt;
      fl.group.position.x += fl.vx * dt;
      fl.group.position.z += fl.vz * dt;
      for (let b = 0; b < fl.birds.length; b++) {
        const flap = Math.sin(elapsed * 6.5 + fl.birds[b].phase) * 0.55;
        const p = fl.birds[b].geo.attributes.position;
        p.setY(0, flap);
        p.setY(2, flap);
        p.needsUpdate = true;
      }
      if (fl.age >= fl.maxAge) {
        this.scene.remove(fl.group);
        fl.birds.forEach((brd) => brd.geo.dispose());
        this.birdFlocks.splice(i, 1);
      }
    }
  }

  removeStructureMesh(id) {
    if (this.structureMeshes[id]) {
      this.scene.remove(this.structureMeshes[id].group);
      delete this.structureMeshes[id];
    }
  }

  buildStructureMesh(st) {
    this.removeStructureMesh(st.id);

    const g = new THREE.Group();
    g.position.set(st.x, st.y, st.z);
    g.rotation.y = st.rotY || 0;

    const dmgRatio = st.maxHp ? Math.max(0.25, (st.hp ?? st.maxHp) / st.maxHp) : 1;
    const isOpen = !!st.isOpen;

    if (st.kind === "plank") {
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 2.4, 0.24),
        new THREE.MeshStandardMaterial({ color: dmgRatio < 0.5 ? 0x78350f : 0xb45309, roughness: 0.85, flatShading: true })
      );
      panel.position.y = 1.2;
      panel.castShadow = true;
      panel.receiveShadow = true;
      g.add(panel);
    } else if (st.kind === "brick") {
      const wall = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 2.4, 0.45),
        new THREE.MeshStandardMaterial({ color: dmgRatio < 0.5 ? 0x7f1d1d : 0xb91c1c, roughness: 0.9, flatShading: true })
      );
      wall.position.y = 1.2;
      wall.castShadow = true;
      wall.receiveShadow = true;
      g.add(wall);
    } else if (st.kind === "block") {
      const blk = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 2.2, 2.2),
        new THREE.MeshStandardMaterial({ color: dmgRatio < 0.5 ? 0x475569 : 0x94a3b8, roughness: 0.88, flatShading: true })
      );
      blk.position.y = 1.1;
      blk.castShadow = true;
      blk.receiveShadow = true;
      g.add(blk);
    } else if (st.kind === "window_sm") {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 1.3, 0.26),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })
      );
      frame.position.y = 1.45;
      const pane = new THREE.Mesh(
        new THREE.BoxGeometry(0.95, 0.95, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.48, roughness: 0.15 })
      );
      pane.position.set(isOpen ? 0.35 : 0, 1.45, isOpen ? 0.35 : 0);
      pane.rotation.y = isOpen ? 1.1 : 0;
      g.add(frame, pane);
    } else if (st.kind === "window_wide") {
      const frame = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 1.3, 0.26),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })
      );
      frame.position.y = 1.45;
      const pane = new THREE.Mesh(
        new THREE.BoxGeometry(2.05, 0.95, 0.08),
        new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.48, roughness: 0.15 })
      );
      pane.position.set(isOpen ? 0.5 : 0, 1.45, isOpen ? 0.45 : 0);
      pane.rotation.y = isOpen ? 1.05 : 0;
      g.add(frame, pane);
    } else if (st.kind === "door_1") {
      const hinge = new THREE.Group();
      hinge.position.set(-0.55, 0, 0);
      hinge.rotation.y = isOpen ? -1.45 : 0;
      const leaf = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 2.2, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
      );
      leaf.position.set(0.55, 1.1, 0);
      leaf.castShadow = true;
      hinge.add(leaf);
      g.add(hinge);
    } else if (st.kind === "door_2") {
      const leftHinge = new THREE.Group();
      leftHinge.position.set(-1.1, 0, 0);
      leftHinge.rotation.y = isOpen ? -1.4 : 0;
      const leftLeaf = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 2.2, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.8 })
      );
      leftLeaf.position.set(0.55, 1.1, 0);
      leftLeaf.castShadow = true;
      leftHinge.add(leftLeaf);

      const rightHinge = new THREE.Group();
      rightHinge.position.set(1.1, 0, 0);
      rightHinge.rotation.y = isOpen ? 1.4 : 0;
      const rightLeaf = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 2.2, 0.16),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 })
      );
      rightLeaf.position.set(-0.55, 1.1, 0);
      rightLeaf.castShadow = true;
      rightHinge.add(rightLeaf);

      g.add(leftHinge, rightHinge);
    } else if (st.kind === "fireplace") {
      const hearth = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 1.25, 1.5),
        new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.92, flatShading: true })
      );
      hearth.position.y = 0.62;
      hearth.castShadow = true;
      const flame = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, 0.8, 5),
        new THREE.MeshBasicMaterial({ color: 0xff6b1a })
      );
      flame.position.set(0, 0.72, 0.32);
      flame.visible = st.lit !== false;
      g.add(hearth, flame);
    } else if (st.kind === "desk") {
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.14, 1.05),
        new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.75 })
      );
      top.position.y = 0.9;
      g.add(top);
    } else if (st.kind === "bookshelf") {
      const shelf = new THREE.Mesh(
        new THREE.BoxGeometry(1.7, 2.1, 0.5),
        new THREE.MeshStandardMaterial({ color: 0x5c2d0c, roughness: 0.8 })
      );
      shelf.position.y = 1.05;
      g.add(shelf);
    } else if (st.kind === "lamp") {
      const post = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.12, 2.3, 5),
        new THREE.MeshStandardMaterial({ color: 0x1e293b })
      );
      post.position.y = 1.15;
      const bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.26, 6, 6),
        new THREE.MeshBasicMaterial({ color: st.lit !== false ? 0xfef08a : 0x334155 })
      );
      bulb.position.y = 2.35;
      g.add(post, bulb);
    } else if (st.kind === "whiteboard") {
      const board = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 1.35, 0.12),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
      );
      board.position.y = 1.45;
      g.add(board);
    }

    this.scene.add(g);
    this.structureMeshes[st.id] = { group: g };
  }

  rebuildCropMesh(plot) {
    if (this.cropMeshes[plot.id]) {
      this.scene.remove(this.cropMeshes[plot.id].mesh);
      delete this.cropMeshes[plot.id];
    }
    const g = new THREE.Group();
    g.position.set(plot.x, plot.y, plot.z);

    const soil = new THREE.Mesh(
      new THREE.BoxGeometry(1.35, 0.12, 1.35),
      new THREE.MeshStandardMaterial({ color: 0x3f2305, roughness: 0.95 })
    );
    soil.position.y = 0.04;
    g.add(soil);

    if (plot.planted) {
      const h = plot.stage === "ripe" ? 1.05 : 0.45;
      const col = plot.stage === "ripe" ? 0xfacc15 : 0x4ade80;
      const stalk = new THREE.Mesh(
        new THREE.ConeGeometry(0.42, h, 5),
        new THREE.MeshStandardMaterial({ color: col, flatShading: true })
      );
      stalk.position.y = 0.1 + h * 0.5;
      g.add(stalk);
    }

    this.scene.add(g);
    this.cropMeshes[plot.id] = { mesh: g };
  }
}