/* ============================================================================
   Lindal Modul — 3D-tomteviser (js/terrain3d.js)
   WebGL-scene (Three.js) med ekte DTM1-terreng, Teig, Frisone, 3D-nabobygg,
   valgt Modul-oppsett og sanntids sol- og skyggekast.
   Faller automatisk tilbake til 2D-kartet hvis WebGL ikke er tilgjengelig.
   ============================================================================ */
const Terrain3D = (() => {
  let container = null;
  let renderer = null;
  let scene = null;
  let camera = null;
  let controls = null;
  let sunLight = null;
  let hemiLight = null;
  let worldGroup = null;
  let houseGroup = null;
  let animId = null;
  let supported = null;
  let active = false;
  let baseLayer = 'topo';
  let lastTerrainSig = '';
  let lastState = null;

  const CLADDING_COLORS = {
    furu: { wall: 0xC8A97E, roof: 0x2D3130, trim: 0x33261D },
    mork: { wall: 0x383633, roof: 0x1A1918, trim: 0x151515 },
    rod:  { wall: 0x75151E, roof: 0x2E2D2B, trim: 0xFFFFFF },
    eik:  { wall: 0xD7BC93, roof: 0x343A40, trim: 0x2B2B2B }
  };

  function isAvailable() {
    if (supported !== null) return supported;
    if (typeof THREE === 'undefined' || typeof document === 'undefined') {
      supported = false;
      return false;
    }
    try {
      const c = document.createElement('canvas');
      const gl = c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl');
      supported = Boolean(gl);
    } catch {
      supported = false;
    }
    return supported;
  }

  function init(containerId) {
    container = document.getElementById(containerId);
    if (!container || !isAvailable()) return false;
    if (renderer) return true;

    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.outputEncoding = THREE.sRGBEncoding || 3001;
      container.innerHTML = '';
      container.appendChild(renderer.domElement);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.domElement.style.display = 'block';

      scene = new THREE.Scene();
      scene.background = new THREE.Color(0xE8EEF2);
      scene.fog = new THREE.FogExp2(0xE8EEF2, 0.0028);

      camera = new THREE.PerspectiveCamera(45, 1.5, 0.5, 1200);
      camera.position.set(28, 26, 36);

      if (typeof THREE.OrbitControls === 'function') {
        controls = new THREE.OrbitControls(camera, renderer.domElement);
        controls.enableDamping = true;
        controls.dampingFactor = 0.08;
        controls.maxPolarAngle = Math.PI * 0.47;
        controls.minDistance = 8;
        controls.maxDistance = 240;
      }

      hemiLight = new THREE.HemisphereLight(0xf6f9fc, 0x8ea085, 0.68);
      scene.add(hemiLight);

      sunLight = new THREE.DirectionalLight(0xfff5e0, 1.05);
      sunLight.castShadow = true;
      sunLight.shadow.mapSize.width = 2048;
      sunLight.shadow.mapSize.height = 2048;
      sunLight.shadow.camera.near = 5;
      sunLight.shadow.camera.far = 260;
      const d = 65;
      sunLight.shadow.camera.left = -d;
      sunLight.shadow.camera.right = d;
      sunLight.shadow.camera.top = d;
      sunLight.shadow.camera.bottom = -d;
      sunLight.shadow.bias = -0.0005;
      scene.add(sunLight);

      worldGroup = new THREE.Group();
      houseGroup = new THREE.Group();
      scene.add(worldGroup);
      scene.add(houseGroup);

      window.addEventListener('resize', resize);
      renderer.domElement.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        triggerFallback('WebGL context lost');
      });
      resize();
      return true;
    } catch (err) {
      console.warn('Terrain3D init fallback to 2D:', err);
      renderer = null;
      supported = false;
      return false;
    }
  }

  function triggerFallback(reason) {
    console.warn('Terrain3D fallback to 2D:', reason);
    setActive(false);
    supported = false;
    if (typeof document !== 'undefined' && typeof CustomEvent === 'function') {
      document.dispatchEvent(new CustomEvent('terrain3d-fallback', { detail: { reason: String(reason || '') } }));
    }
  }

  function resize() {
    if (!renderer || !container || !camera) return;
    const rect = container.getBoundingClientRect();
    const w = Math.max(300, Math.round(rect.width || 640));
    const h = Math.max(240, Math.round(rect.height || 480));
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }

  function safeRender() {
    if (!renderer || !scene || !camera) return;
    try {
      renderer.render(scene, camera);
    } catch (err) {
      triggerFallback(err?.message || err);
    }
  }

  function startLoop() {
    if (animId || !renderer) return;
    const tick = () => {
      if (!active) { animId = null; return; }
      animId = requestAnimationFrame(tick);
      if (controls) controls.update();
      safeRender();
    };
    tick();
  }

  function setActive(on) {
    active = Boolean(on);
    if (active) {
      resize();
      startLoop();
    } else if (animId) {
      cancelAnimationFrame(animId);
      animId = null;
    }
  }

  function disposeGroup(grp) {
    if (!grp) return;
    while (grp.children.length) {
      const ch = grp.children.pop();
      if (ch.geometry) ch.geometry.dispose();
      if (ch.material) {
        if (Array.isArray(ch.material)) ch.material.forEach(m => m.dispose());
        else ch.material.dispose();
      }
      if (ch.children && ch.children.length) disposeGroup(ch);
    }
  }

  function zLookup(terrain, x, y) {
    if (!terrain || !Array.isArray(terrain.z)) return 0;
    let fi = (x - terrain.x0) / terrain.dx;
    let fj = (y - terrain.y0) / terrain.dy;
    fi = Math.max(0, Math.min(terrain.n - 1.0001, fi));
    fj = Math.max(0, Math.min(terrain.n - 1.0001, fj));
    const i = Math.floor(fi), j = Math.floor(fj), u = fi - i, v = fj - j;
    const g = (a, b) => terrain.z[b * terrain.n + a] || 0;
    return g(i, j) * (1 - u) * (1 - v) + g(i + 1, j) * u * (1 - v) + g(i, j + 1) * (1 - u) * v + g(i + 1, j + 1) * u * v;
  }

  function buildWorld(plot, terrain, env, reqSetback, clearPlot) {
    if (!worldGroup || !plot || !Array.isArray(plot.xy)) return 0;
    disposeGroup(worldGroup);

    const baseZ = terrain && Number.isFinite(terrain.zmin) ? terrain.zmin : 0;
    const bb = plot.bbox;
    const span = Math.max(bb.x1 - bb.x0, bb.y1 - bb.y0, 30) + 44;
    const cx = (bb.x0 + bb.x1) / 2;
    const cy = (bb.y0 + bb.y1) / 2;
    const segs = 28;

    // 1. DTM1 Terrengmesh
    const geom = new THREE.PlaneGeometry(span, span, segs, segs);
    geom.rotateX(-Math.PI / 2);
    const pos = geom.attributes.position;
    const uvAttr = geom.attributes.uv;
    const colors = [];
    const maxDrop = Math.max(1, (terrain && Number.isFinite(terrain.zmax) ? terrain.zmax - baseZ : 4));

    const minWx = cx - span / 2, maxWx = cx + span / 2;
    const minWy = cy - span / 2, maxWy = cy + span / 2;

    let tileBounds = null;
    if (typeof Geo !== 'undefined' && typeof Geo.toLL === 'function') {
      const sw = Geo.toLL(minWx, minWy);
      const ne = Geo.toLL(maxWx, maxWy);
      const z = span < 140 ? 18 : 17;
      const nT = Math.pow(2, z);
      const toTX = lo => ((lo + 180) / 360) * nT;
      const toTY = la => {
        const r = la * Math.PI / 180;
        return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * nT;
      };
      let tx0 = Math.floor(toTX(sw[1])), tx1 = Math.floor(toTX(ne[1]));
      let ty0 = Math.floor(toTY(ne[0])), ty1 = Math.floor(toTY(sw[0]));
      if (tx1 - tx0 > 3) tx1 = tx0 + 3;
      if (ty1 - ty0 > 3) ty1 = ty0 + 3;
      tileBounds = { z, tx0, tx1, ty0, ty1, cols: tx1 - tx0 + 1, rows: ty1 - ty0 + 1, toTX, toTY };
    }

    for (let i = 0; i < pos.count; i++) {
      const wx = cx + pos.getX(i);
      const wy = cy - pos.getZ(i); // Three.js Z = -north
      const elev = terrain ? zLookup(terrain, wx, wy) - baseZ : 0;
      pos.setX(i, wx);
      pos.setY(i, elev);
      pos.setZ(i, -wy);

      if (tileBounds && uvAttr) {
        const [vLat, vLon] = Geo.toLL(wx, wy);
        const u = (tileBounds.toTX(vLon) - tileBounds.tx0) / tileBounds.cols;
        const v = 1 - (tileBounds.toTY(vLat) - tileBounds.ty0) / tileBounds.rows;
        uvAttr.setXY(i, u, v);
      }

      const t = Math.min(1, Math.max(0, elev / maxDrop));
      const r = 0.80 - t * 0.10;
      const g = 0.86 - t * 0.06;
      const b = 0.76 - t * 0.08;
      colors.push(r, g, b);
    }
    geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    if (uvAttr) uvAttr.needsUpdate = true;
    geom.computeVertexNormals();

    const groundMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0.02
    });
    const groundMesh = new THREE.Mesh(geom, groundMat);
    groundMesh.receiveShadow = true;
    worldGroup.add(groundMesh);

    if (tileBounds && typeof document !== 'undefined') {
      const { z, tx0, tx1, ty0, ty1, cols, rows } = tileBounds;
      const atlas = document.createElement('canvas');
      atlas.width = cols * 256;
      atlas.height = rows * 256;
      const actx = atlas.getContext('2d');
      if (actx) {
        actx.fillStyle = '#dde5d7';
        actx.fillRect(0, 0, atlas.width, atlas.height);
        const atlasTex = new THREE.CanvasTexture(atlas);
        atlasTex.colorSpace = THREE.SRGBColorSpace || THREE.NoColorSpace;
        let loadedCount = 0;
        for (let ty = ty0; ty <= ty1; ty++) {
          for (let tx = tx0; tx <= tx1; tx++) {
            const img = new Image();
            img.crossOrigin = 'anonymous';
            img.onload = () => {
              if (!groundMesh.parent) return;
              actx.drawImage(img, (tx - tx0) * 256, (ty - ty0) * 256, 256, 256);
              atlasTex.needsUpdate = true;
              if (loadedCount === 0) {
                groundMat.vertexColors = false;
                groundMat.color.setHex(baseLayer === 'sat' ? 0xf5f5f5 : 0xffffff);
                groundMat.map = atlasTex;
                groundMat.needsUpdate = true;
              }
              loadedCount++;
              if (active && renderer) safeRender();
            };
            img.src = baseLayer === 'sat'
              ? `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`
              : `https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/${z}/${ty}/${tx}.png`;
          }
        }
      }
    }

    // Subtilt terrengrutenett
    const grid = new THREE.GridHelper(span, 20, 0x9fb09c, 0xc9d4c6);
    grid.position.set(cx, 0.03, -cy);
    grid.material.transparent = true;
    grid.material.opacity = 0.25;
    worldGroup.add(grid);

    // 2. Teig (blå) og Frisone (grønn)
    const addBoundaryLine = (poly, hex, yLift) => {
      if (!Array.isArray(poly) || poly.length < 3) return;
      const pts = poly.map(([x, y]) => {
        const elev = terrain ? zLookup(terrain, x, y) - baseZ : 0;
        return new THREE.Vector3(x, elev + yLift, -y);
      });
      const lg = new THREE.BufferGeometry().setFromPoints(pts);
      const lm = new THREE.LineBasicMaterial({ color: hex, linewidth: 2 });
      worldGroup.add(new THREE.LineLoop(lg, lm));
    };

    addBoundaryLine(plot.xy, 0x2563EB, 0.18);
    if (typeof Geo !== 'undefined') {
      const inner = Geo.offsetInward(plot.xy, reqSetback || 4);
      if (Geo.area(inner) > 4) addBoundaryLine(inner, 0x2E7D57, 0.16);
    }

    // 3. Nabobygg i 3D
    const blds = (env && env.buildings) || [];
    const bldMat = new THREE.MeshStandardMaterial({ color: 0xd5d2ca, roughness: 0.85 });
    const demMat = new THREE.MeshStandardMaterial({ color: 0xe6c3c6, transparent: true, opacity: 0.45, roughness: 0.9 });

    for (const b of blds) {
      if (!Array.isArray(b.xy) || b.xy.length < 3) continue;
      const shape = new THREE.Shape();
      // I Shape (2D), sett i XZ etter rotateX(-PI/2): (x, -(-y)) = (x, y) -> rotX(-PI/2) sender (sx, sy, sz) til (sx, sz, -sy)
      shape.moveTo(b.xy[0][0], b.xy[0][1]);
      for (let i = 1; i < b.xy.length; i++) shape.lineTo(b.xy[i][0], b.xy[i][1]);
      shape.closePath();

      const h = Math.max(2.6, Math.min(18, Number(b.h) || 6));
      const eg = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false });
      eg.rotateX(-Math.PI / 2);
      const cen = b.cen || b.xy[0];
      const gz = terrain ? zLookup(terrain, cen[0], cen[1]) - baseZ : 0;
      const mesh = new THREE.Mesh(eg, (b.onPlot && clearPlot) ? demMat : bldMat);
      mesh.position.y = gz - 0.15;
      mesh.castShadow = !(b.onPlot && clearPlot);
      mesh.receiveShadow = true;
      worldGroup.add(mesh);
    }

    if (controls) {
      controls.target.set(cx, 2, -cy);
      controls.update();
    }
    return baseZ;
  }

  function buildHouse(spec, placement, terrain, baseZ, claddingKey) {
    if (!houseGroup || !spec || !placement) return;
    disposeGroup(houseGroup);

    const pal = CLADDING_COLORS[claddingKey] || CLADDING_COLORS.furu;
    const wallMat = new THREE.MeshStandardMaterial({ color: pal.wall, roughness: 0.78 });
    const roofMat = new THREE.MeshStandardMaterial({ color: pal.roof, roughness: 0.85 });
    const plinthMat = new THREE.MeshStandardMaterial({ color: 0x9fa3a7, roughness: 0.9 });
    const glassMat = new THREE.MeshStandardMaterial({ color: 0x89bfd4, roughness: 0.18, metalness: 0.25 });
    const terraceMat = new THREE.MeshStandardMaterial({ color: 0xC8A97E, roughness: 0.82 });

    const W = spec.W;
    const D = spec.D;
    const floorH = 2.9;
    const totalH = spec.floors * floorH;
    const plinthH = 0.35;

    // Sokkel
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(W + 0.2, plinthH, D + 0.2), plinthMat);
    plinth.position.y = plinthH / 2;
    plinth.castShadow = true;
    plinth.receiveShadow = true;
    houseGroup.add(plinth);

    // Hovedvolum
    const body = new THREE.Mesh(new THREE.BoxGeometry(W, totalH, D), wallMat);
    body.position.y = plinthH + totalH / 2;
    body.castShadow = true;
    body.receiveShadow = true;
    houseGroup.add(body);

    // Modulskjøter + vinduer på hovedfasade (+Z i lokal koordinat)
    const modCount = Math.max(1, spec.n || 3);
    const modSpan = W / modCount;
    const jointMat = new THREE.MeshStandardMaterial({ color: pal.trim });
    for (let fl = 0; fl < spec.floors; fl++) {
      const wy = plinthH + fl * floorH + floorH * 0.52;
      for (let m = 0; m < modCount; m++) {
        const mx = -W / 2 + (m + 0.5) * modSpan;
        const win = new THREE.Mesh(new THREE.BoxGeometry(modSpan * 0.58, floorH * 0.54, 0.08), glassMat);
        win.position.set(mx, wy, D / 2 + 0.02);
        houseGroup.add(win);

        if (m > 0 && fl === 0) {
          const joint = new THREE.Mesh(new THREE.BoxGeometry(0.05, totalH + 0.02, D + 0.04), jointMat);
          joint.position.set(-W / 2 + m * modSpan, plinthH + totalH / 2, 0);
          houseGroup.add(joint);
        }
      }
    }

    // Takform
    const roofY = plinthH + totalH;
    const rx = W + 0.6;
    const rz = D + 0.6;
    if (spec.roof === 'saltak') {
      const rh = (rz / 2) * Math.tan(27 * Math.PI / 180);
      const shape = new THREE.Shape();
      shape.moveTo(-rz / 2, 0);
      shape.lineTo(rz / 2, 0);
      shape.lineTo(0, rh);
      shape.closePath();
      const rg = new THREE.ExtrudeGeometry(shape, { depth: rx, bevelEnabled: false });
      rg.rotateY(Math.PI / 2);
      rg.translate(-rx / 2, roofY, 0);
      const roofMesh = new THREE.Mesh(rg, roofMat);
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      houseGroup.add(roofMesh);
    } else if (spec.roof === 'pult') {
      const rh = rz * Math.tan(9 * Math.PI / 180);
      const shape = new THREE.Shape();
      shape.moveTo(-rz / 2, 0);
      shape.lineTo(rz / 2, 0);
      shape.lineTo(rz / 2, rh);
      shape.lineTo(-rz / 2, 0.25);
      shape.closePath();
      const rg = new THREE.ExtrudeGeometry(shape, { depth: rx, bevelEnabled: false });
      rg.rotateY(Math.PI / 2);
      rg.translate(-rx / 2, roofY, 0);
      const roofMesh = new THREE.Mesh(rg, roofMat);
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      houseGroup.add(roofMesh);
    } else {
      const flat = new THREE.Mesh(new THREE.BoxGeometry(W + 0.3, 0.42, D + 0.3), roofMat);
      flat.position.y = roofY + 0.21;
      flat.castShadow = true;
      houseGroup.add(flat);
    }

    // Terrasse på hovedfasadesiden (+Z)
    const terr = new THREE.Mesh(new THREE.BoxGeometry(W * 0.82, 0.16, 3.0), terraceMat);
    terr.position.set(0, 0.12, D / 2 + 1.55);
    terr.receiveShadow = true;
    terr.castShadow = true;
    houseGroup.add(terr);

    const gz = terrain ? zLookup(terrain, placement.cx, placement.cy) - baseZ : 0;
    houseGroup.position.set(placement.cx, gz, -placement.cy);
    houseGroup.rotation.y = ((180 - placement.facing) * Math.PI) / 180;
  }

  function updateSun(sunPos, center) {
    if (!sunLight || !sunPos) return;
    const altDeg = Math.max(4, sunPos.altitude || 15);
    const alt = (altDeg * Math.PI) / 180;
    const brg = ((sunPos.bearing || 180) * Math.PI) / 180;
    const dist = 110;
    const cx = center?.x || 0;
    const cy = center?.y || 0;
    sunLight.position.set(
      cx + Math.sin(brg) * Math.cos(alt) * dist,
      Math.sin(alt) * dist,
      -cy - Math.cos(brg) * Math.cos(alt) * dist
    );
    sunLight.target.position.set(cx, 0, -cy);
    sunLight.target.updateMatrixWorld();

    const dayGlow = sunPos.altitude > 2 ? 1.05 : 0.25;
    sunLight.intensity = dayGlow;
    if (scene) {
      scene.background.setHex(sunPos.altitude > 4 ? 0xE8EEF2 : 0x26313E);
    }
  }

  function sync(state) {
    if (!renderer || !state || !state.plot) return;
    lastState = state;
    if (state.baseLayer === 'sat' || state.baseLayer === 'topo') baseLayer = state.baseLayer;
    try {
      const gnr = state.plot.props?.matrikkelnummertekst || '';
      const bb = state.plot.bbox;
      const sig = `${baseLayer}|${gnr}|${bb ? bb.x0.toFixed(1) + ',' + bb.y0.toFixed(1) : ''}|${state.plot.area}|${state.terrain ? state.terrain.zmin + ':' + state.terrain.zmax : 'none'}|${(state.env?.buildings || []).length}|${state.clearPlot}|${state.reqSetback}`;
      let baseZ = state.terrain && Number.isFinite(state.terrain.zmin) ? state.terrain.zmin : 0;
      if (sig !== lastTerrainSig) {
        baseZ = buildWorld(state.plot, state.terrain, state.env, state.reqSetback, state.clearPlot);
        lastTerrainSig = sig;
      }
      buildHouse(state.houseSpec, state.house, state.terrain, baseZ, state.claddingKey || 'furu');
      updateSun(state.sun, { x: state.house.cx, y: state.house.cy });
      if (active) safeRender();
    } catch (err) {
      triggerFallback(err?.message || err);
    }
  }

  function setBaseLayer(mode) {
    baseLayer = mode === 'sat' ? 'sat' : 'topo';
    lastTerrainSig = '';
    if (lastState) {
      lastState = { ...lastState, baseLayer };
      sync(lastState);
    }
  }

  function resetCamera(cx = 0, cy = 0) {
    if (!camera || !controls) return;
    camera.position.set(cx + 26, 24, -cy + 34);
    controls.target.set(cx, 2, -cy);
    controls.update();
    if (active && renderer) safeRender();
  }

  return { isAvailable, init, resize, setActive, setBaseLayer, sync, resetCamera };
})();
