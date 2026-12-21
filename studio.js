    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
    import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
    import { Sky } from 'three/addons/objects/Sky.js';

    const studioRoot = document.getElementById('studioRoot');
    const studioHidden = () => studioRoot.classList.contains('hidden');
    const STORAGE_KEY = 'acacia_pro_en_scene_v1';
    const uid = () => Math.random().toString(36).slice(2, 10);
    const snap = (v) => Math.round(v * 4) / 4;

    // Procedural PBR-ish textures. Pattern layout is the same 64-unit tile as before, drawn at 8x detail.
    const TEX = 512, TS = TEX / 64;
    const hexToRgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const lum = (h) => { const [r, g, b] = hexToRgb(h); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const shade = (h, f) => { const [r, g, b] = hexToRgb(h).map(v => Math.max(0, Math.min(255, Math.round(v * f)))); return `rgb(${r},${g},${b})`; };
    function addGrain(ctx, amp, coarse) {
      const img = ctx.getImageData(0, 0, TEX, TEX), d = img.data;
      for (let y = 0; y < TEX; y++) {
        for (let x = 0; x < TEX; x++) {
          const i = (y * TEX + x) * 4;
          const n = (Math.random() - 0.5) * amp + (coarse ? (Math.sin(x * 0.05 + Math.sin(y * 0.031) * 3) * Math.cos(y * 0.043 + x * 0.007) * amp * 0.35) : 0);
          d[i] = Math.max(0, Math.min(255, d[i] + n));
          d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n));
          d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
        }
      }
      ctx.putImageData(img, 0, 0);
    }
    function makeTexture(kind, hex, mortar) {
      const c = document.createElement('canvas');
      c.width = TEX; c.height = TEX;
      const ctx = c.getContext('2d');
      ctx.fillStyle = mortar;
      ctx.fillRect(0, 0, TEX, TEX);
      if (kind === 'brick') {
        for (let r = 0; r < 4; r++) {
          const offset = (r % 2) * 16 * TS;
          for (let col = -1; col < 3; col++) {
            ctx.fillStyle = shade(hex, 0.86 + Math.random() * 0.28);
            ctx.fillRect(col * 32 * TS + offset + TS, r * 16 * TS + TS, 30 * TS, 14 * TS);
          }
        }
        addGrain(ctx, 34, false);
      } else if (kind === 'cladding') {
        for (let r = 0; r < 8; r++) {
          ctx.fillStyle = shade(hex, 0.92 + Math.random() * 0.16);
          ctx.fillRect(0, r * 8 * TS + TS, TEX, 6 * TS);
        }
        addGrain(ctx, 16, false);
      } else if (kind === 'grass') {
        ctx.fillStyle = hex; ctx.fillRect(0, 0, TEX, TEX);
        for (let i = 0; i < 9000; i++) {
          ctx.fillStyle = shade(hex, 0.7 + Math.random() * 0.55);
          ctx.fillRect(Math.random() * TEX, Math.random() * TEX, 2, 5 + Math.random() * 5);
        }
        addGrain(ctx, 26, true);
      } else if (kind === 'asphalt') {
        ctx.fillStyle = hex; ctx.fillRect(0, 0, TEX, TEX);
        addGrain(ctx, 60, true);
      } else if (kind === 'soil') {
        ctx.fillStyle = hex; ctx.fillRect(0, 0, TEX, TEX);
        for (let i = 0; i < 2500; i++) {
          ctx.fillStyle = shade(hex, 0.55 + Math.random() * 0.7);
          ctx.beginPath(); ctx.arc(Math.random() * TEX, Math.random() * TEX, 1 + Math.random() * 4, 0, 6.3); ctx.fill();
        }
        addGrain(ctx, 40, true);
      } else {
        ctx.fillStyle = hex;
        ctx.fillRect(TS, TS, TEX - 2 * TS, TEX - 2 * TS);
        addGrain(ctx, 30, true);
      }
      const small = document.createElement('canvas');
      small.width = 64; small.height = 64;
      small.getContext('2d').drawImage(c, 0, 0, 64, 64);
      const url = small.toDataURL();

      const tex = new THREE.CanvasTexture(c);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.colorSpace = THREE.SRGBColorSpace;

      const b = document.createElement('canvas');
      b.width = TEX; b.height = TEX;
      const bctx = b.getContext('2d');
      bctx.filter = (lum(mortar) > lum(hex) && (kind === 'brick' || kind === 'cladding' || kind === 'stone')) ? 'grayscale(1) invert(1)' : 'grayscale(1)';
      bctx.drawImage(c, 0, 0);
      const bump = new THREE.CanvasTexture(b);
      bump.wrapS = THREE.RepeatWrapping;
      bump.wrapT = THREE.RepeatWrapping;
      return { url, tex, bump };
    }

    const MAT_DEFS = [
      { id: 'Color_000', name: 'Color_000', cat: 'brick', kind: 'stone', hex: '#e2e8f0', mortar: '#cbd5e1', desc: 'Light architectural concrete' },
      { id: 'asphalt', name: 'Asphalt Road', cat: 'stone', kind: 'stone', hex: '#64748b', mortar: '#475569', desc: 'Multi-lane road asphalt' },
      { id: 'soil', name: 'Excavation Soil', cat: 'stone', kind: 'stone', hex: '#b45309', mortar: '#92400e', desc: 'Excavated earth pit' },
      { id: 'ramp_sand', name: 'Compacted Ramp', cat: 'stone', kind: 'stone', hex: '#f59e0b', mortar: '#d97706', desc: 'Earthwork ramp' },
      { id: 'steel_red', name: 'Structural Red', cat: 'brick', kind: 'stone', hex: '#991b1b', mortar: '#7f1d1d', desc: 'Steel beam / barrier' },
      { id: 'deck_blue', name: 'Concrete Deck', cat: 'stone', kind: 'stone', hex: '#60a5fa', mortar: '#3b82f6', desc: 'Suspended slab deck' },
      { id: 'excavator_yellow', name: 'Machinery Yellow', cat: 'brick', kind: 'stone', hex: '#facc15', mortar: '#ca8a04', desc: 'Heavy excavator paint' },
      { id: 'grass', name: 'Site Verge', cat: 'stone', kind: 'stone', hex: '#84cc16', mortar: '#65a30d', desc: 'Roadside grass strip' },
      { id: 'dark_facade', name: 'Dark Cladding', cat: 'brick', kind: 'cladding', hex: '#334155', mortar: '#1e293b', desc: 'Modern dark building' },
      { id: 'brick_red', name: 'Classic Brick', cat: 'brick', kind: 'brick', hex: '#9e473a', mortar: '#d6d3d1', desc: 'Red running bond brick' },
      { id: 'stone_gray', name: 'Gray Ashlar', cat: 'brick', kind: 'brick', hex: '#7c8591', mortar: '#cbd5e1', desc: 'Dressed gray stone block' },
      { id: 'roof_slate', name: 'Mansard Slate', cat: 'stone', kind: 'cladding', hex: '#475569', mortar: '#1e293b', desc: 'Slate mansard roof' },
    ].map(m => {
      const texKind = ({ grass: 'grass', asphalt: 'asphalt', soil: 'soil' })[m.id] || m.kind;
      const built = makeTexture(texKind, m.hex, m.mortar);
      return { ...m, dataUrl: built.url, texture: built.tex, bump: built.bump };
    });

    const SCENES_CAM = [
      { pos: [26, 20, 28], target: [0, 1, 0] },
      { pos: [-24, 18, 26], target: [0, 1, 0] },
      { pos: [0, 38, 12], target: [0, 0, 0] },
      { pos: [22, 24, 24], target: [0, 0.5, 0] },
      { pos: [30, 14, -20], target: [0, 2, 0] },
      { pos: [18, 18, 28], target: [0, 1, 0] },
    ];

    function buildConstructionSite() {
      const objs = [];
      const addBox = (name, x, y, z, w, h, d, matId, layerId) => {
        objs.push({ id: uid(), name, kind: 'box', x, y, z, w, h, d, matId, layerId });
      };
      // Surrounding roads & grass verges
      addBox('Main Road North', 0, -0.05, -13, 46, 0.1, 7, 'asphalt', 'Layer0');
      addBox('Main Road South', 0, -0.05, 13, 46, 0.1, 7, 'asphalt', 'Layer0');
      addBox('Road East', 19, -0.05, 0, 6, 0.1, 32, 'asphalt', 'Layer0');
      addBox('Road Verge', 0, 0.01, 9.2, 34, 0.08, 1.2, 'grass', 'Layer0');
      addBox('Road Verge East', 15.6, 0.01, 0, 1.2, 0.08, 18, 'grass', 'Layer0');

      // Deep excavation pit floor & perimeter retaining walls
      addBox('Excavation Floor', 1, -0.4, 0, 22, 0.2, 16, 'soil', 'SECTION A');
      addBox('Retaining Wall North', 1, 0.4, -8.2, 22.4, 1.6, 0.4, 'steel_red', 'SECTION A');
      addBox('Retaining Wall South', 1, 0.4, 8.2, 22.4, 1.6, 0.4, 'steel_red', 'SECTION A');
      addBox('Retaining Wall West', -10.2, 0.4, 0, 0.4, 1.6, 16.4, 'stone_gray', 'SECTION A');
      addBox('Excavation Ramp', -6, 0.05, 3, 7, 0.2, 3.2, 'ramp_sand', 'SECTION A');

      // Adjacent large white building (West)
      addBox('Adjacent Building', -15.5, 3.2, -1, 9.5, 6.4, 15, 'Color_000', 'FACADE 3');
      addBox('Adjacent Annex', -11.5, 2.2, 3.5, 4, 4.4, 6, 'Color_000', 'FACADE 3');

      // Dark multi-story building (East)
      addBox('East Office Building', 12.2, 3.2, -4.5, 5.2, 6.4, 7.5, 'dark_facade', 'FACADE 4');
      addBox('Site Cabins', 9.2, 1.1, 6.2, 7.5, 2.2, 2.2, 'Color_000', 'FACADE 4');

      // Elevated blue concrete deck & columns (North-East)
      addBox('Blue Concrete Deck', 4.5, 3.6, -5.2, 10, 0.35, 4.2, 'deck_blue', 'SECTION B');
      addBox('Red Edge Beam', 4.5, 3.4, -3.2, 10, 0.35, 0.35, 'steel_red', 'SECTION B');
      for (const cx of [0.5, 4.5, 8.5]) {
        addBox('Concrete Column', cx, 1.7, -3.5, 0.45, 3.4, 0.45, 'Color_000', 'SECTION B');
        addBox('Concrete Column', cx, 1.7, -6.8, 0.45, 3.4, 0.45, 'Color_000', 'SECTION B');
      }

      // Excavators (yellow) & Dump Trucks
      const addExcavator = (x, z) => {
        addBox('Excavator Base', x, 0.05, z, 1.3, 0.45, 1.0, 'dark_facade', 'Layer0');
        addBox('Excavator Cab', x, 0.55, z, 1.0, 0.65, 0.9, 'excavator_yellow', 'Layer0');
        addBox('Excavator Boom', x + 1.0, 0.85, z, 1.4, 0.22, 0.22, 'excavator_yellow', 'Layer0');
      };
      addExcavator(-1.5, -1.2);
      addExcavator(2.5, 0.8);
      addExcavator(5.5, 2.4);

      const addTruck = (x, z, rot = false) => {
        addBox('Dump Truck Cab', x + (rot ? 0 : 0.8), 0.35, z + (rot ? 0.8 : 0), 0.9, 0.9, 0.9, 'Color_000', 'Layer0');
        addBox('Dump Truck Bed', x, 0.35, z, rot ? 0.9 : 1.5, 0.7, rot ? 1.5 : 0.9, 'stone_gray', 'Layer0');
      };
      addTruck(-4.5, -2.5);
      addTruck(1.5, 4.2);
      addTruck(-8.5, 13.0);
      addTruck(4.5, -12.5);
      addTruck(11.0, -13.2);

      // Traffic cars on roads
      for (const [cx, cz, mat] of [[-12, 12.2, 'steel_red'], [-2, 13.8, 'deck_blue'], [7, 12.5, 'Color_000'], [-6, -13.5, 'Color_000'], [18.5, 4, 'Color_000'], [19.5, -5, 'Color_000']]) {
        addBox('Traffic Car', cx, 0.3, cz, 1.6, 0.55, 0.8, mat, 'Layer0');
      }
      return objs;
    }

    const INITIAL_LAYERS = [
      { id: 'Layer0', name: 'Layer0', visible: true, color: '#94a3b8' },
      { id: 'FACADE 3', name: 'FACADE 3', visible: true, color: '#60a5fa' },
      { id: 'FACADE 4', name: 'FACADE 4', visible: true, color: '#f472b6' },
      { id: 'SECTION A', name: 'SECTION A', visible: true, color: '#f59e0b' },
      { id: 'SECTION B', name: 'SECTION B', visible: true, color: '#38bdf8' },
    ];

    const state = {
      objects: buildConstructionSite(),
      layers: JSON.parse(JSON.stringify(INITIAL_LAYERS)),
      activeLayerId: 'Layer0',
      activeMatId: 'Color_000',
      hiddenLine: false,
      realistic: false,
      showEdges: true,
      showAxes: false,
      showGrid: true,
      shadows: true,
      visualStyle: 'cad',      // cad = Shaded with Edges (default) | shaded | realistic | hidden
      showCallouts: true,
      showCube: true,
    };
    const isFlat = () => state.visualStyle === 'cad' || state.visualStyle === 'shaded';

    const history = [JSON.stringify(state.objects)];
    let historyIdx = 0;

    function pushHistory() {
      history.splice(historyIdx + 1);
      history.push(JSON.stringify(state.objects));
      historyIdx = history.length - 1;
    }

    function undo() {
      if (historyIdx <= 0) return;
      historyIdx--;
      state.objects = JSON.parse(history[historyIdx]);
      selectedId = null;
      rebuildScene();
    }

    function redo() {
      if (historyIdx >= history.length - 1) return;
      historyIdx++;
      state.objects = JSON.parse(history[historyIdx]);
      selectedId = null;
      rebuildScene();
    }

    const wrap = document.getElementById('viewport-wrap');
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xffffff);

    const perspCam = new THREE.PerspectiveCamera(45, wrap.clientWidth / Math.max(1, wrap.clientHeight), 0.1, 1200);
    perspCam.position.set(...SCENES_CAM[3].pos);
    const orthoCam = new THREE.OrthographicCamera(-22, 22, 22, -22, 0.1, 1000);
    let camera = perspCam;          // the active camera (3D perspective or 2D plan)
    let viewMode = '3d';            // '3d' | '2d'
    let saved3d = null;
    const PLAN_HALF = 22;           // world units visible top-to-bottom at zoom 1

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(wrap.clientWidth, wrap.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    wrap.appendChild(renderer.domElement);
    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    MAT_DEFS.forEach(m => { m.texture.anisotropy = maxAniso; m.bump.anisotropy = maxAniso; });

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.target.set(...SCENES_CAM[3].target);

    function fitOrtho() {
      const w = wrap.clientWidth, h = Math.max(1, wrap.clientHeight);
      const a = w / h;
      orthoCam.left = -PLAN_HALF * a; orthoCam.right = PLAN_HALF * a;
      orthoCam.top = PLAN_HALF; orthoCam.bottom = -PLAN_HALF;
      orthoCam.updateProjectionMatrix();
    }
    function syncViewButtons() {
      const on = 'bg-blue-600 text-white border-blue-700';
      const off = 'bg-white/80 hover:bg-white text-slate-800 border-slate-400';
      [['btn-view-3d', '3d', 'rounded-l-sm'], ['btn-view-2d', '2d', 'rounded-r-sm -ml-px']].forEach(([id, m, extra]) => {
        const b = document.getElementById(id);
        if (b) b.className = `px-2.5 py-0.5 text-[11px] font-semibold border ${extra} ${viewMode === m ? on : off}`;
      });
    }
    function setViewMode(mode) {
      if (mode === viewMode) return;
      if (mode === '2d') {
        saved3d = { pos: perspCam.position.clone(), target: controls.target.clone() };
        const tx = controls.target.x, tz = controls.target.z;
        camera = orthoCam;
        controls.object = orthoCam;
        controls.target.set(tx, 0, tz);
        orthoCam.position.set(tx, 150, tz + 0.001);
        orthoCam.zoom = 1;
        fitOrtho();
        controls.enableRotate = false;
      } else {
        camera = perspCam;
        controls.object = perspCam;
        controls.enableRotate = true;
        if (saved3d) { perspCam.position.copy(saved3d.pos); controls.target.copy(saved3d.target); }
      }
      viewMode = mode;
      controls.update();
      syncViewButtons();
      rebuildScene();
      setTool(currentTool);
      const sp = document.getElementById('status-prompt');
      if (sp) sp.textContent = mode === '2d'
        ? '2D plan view: top-down. Drag to pan, scroll to zoom. Drawing tools work as usual.'
        : '3D view: orbit, pan and zoom freely.';
    }
    function goto3d() { if (viewMode === '2d') setViewMode('3d'); }

    const ambient = new THREE.AmbientLight(0xffffff, 0.72);
    scene.add(ambient);
    const hemi = new THREE.HemisphereLight(0xbcd8ff, 0x6b7a4a, 0);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xffffff, 1.05);
    sun.position.set(16, 24, 14);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -38; sun.shadow.camera.right = 38;
    sun.shadow.camera.top = 38; sun.shadow.camera.bottom = -38;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 160;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
    scene.add(sun);

    // ---- Realistic environment: physical sky, image-based lighting, textured ground, horizon haze ----
    const sky = new Sky();
    sky.scale.setScalar(900);
    sky.material.uniforms.turbidity.value = 5;
    sky.material.uniforms.rayleigh.value = 1.4;
    sky.material.uniforms.mieCoefficient.value = 0.004;
    sky.material.uniforms.mieDirectionalG.value = 0.82;
    scene.add(sky);
    const pmrem = new THREE.PMREMGenerator(renderer);
    let envRT = null, envTimer = null;
    function updateSky() {
      const dir = sun.position.clone().normalize();
      sky.material.uniforms.sunPosition.value.copy(dir);
      const elev = Math.max(0, dir.y);
      sun.color.setRGB(1, 0.78 + 0.22 * Math.min(1, elev * 2.2), 0.6 + 0.4 * Math.min(1, elev * 2.4));
      clearTimeout(envTimer);
      envTimer = setTimeout(() => {
        const sceneEnv = new THREE.Scene();
        sceneEnv.add(sky);
        const rt = pmrem.fromScene(sceneEnv, 0, 0.1, 2000);
        scene.add(sky);
        if (envRT) envRT.dispose();
        envRT = rt;
        applyRealism();
      }, 120);
    }
    const groundTex = (() => {
      const t = makeTexture('grass', '#6f9c3c', '#5a8230');
      t.tex.repeat.set(70, 70); t.tex.anisotropy = maxAniso;
      return t.tex;
    })();
    const groundMesh = new THREE.Mesh(
      new THREE.CircleGeometry(260, 72),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1, metalness: 0, color: 0xd8e8c4 })
    );
    groundMesh.rotation.x = -Math.PI / 2;
    groundMesh.position.y = -0.03;
    groundMesh.receiveShadow = true;
    scene.add(groundMesh);
    const HAZE = new THREE.Color(0xc9dbea);

    const isReal = () => state.realistic !== false && !state.hiddenLine && viewMode === '3d';
    function applyRealism() {
      const real = isReal();
      sky.visible = real;
      groundMesh.visible = real;
      scene.background = real ? null : new THREE.Color(0x1a212d);
      scene.fog = real ? new THREE.Fog(HAZE, 90, 260) : null;
      scene.environment = real && envRT ? envRT.texture : null;
      scene.environmentIntensity = 0.55;
      renderer.toneMapping = real ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
      renderer.toneMappingExposure = 0.85;
      ambient.intensity = real ? 0 : 0.62;
      hemi.color.set(real ? 0xbcd8ff : 0xdbe8ff); hemi.groundColor.set(real ? 0x6b7a4a : 0x2c3850);
      hemi.intensity = real ? 0.55 : 0.55;
      sun.intensity = real ? 2.6 : 1.0;
      const b = document.getElementById('btn-real');
      if (b) b.className = `px-2.5 py-0.5 text-[11px] font-semibold border rounded-sm mr-2 ${state.visualStyle === 'realistic' ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-white/80 hover:bg-white text-slate-800 border-slate-400'}`;
    }

    const axesHelper = new THREE.AxesHelper(10);
    scene.add(axesHelper);

    const gridHelper = new THREE.GridHelper(200, 100, 0x3b5578, 0x273650);
    gridHelper.position.y = -0.04;
    gridHelper.visible = true;
    scene.add(gridHelper);

    const modelGroup = new THREE.Group();
    scene.add(modelGroup);

    const groundPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();

    let currentTool = 'select';
    let selectedId = null;
    let dragMode = null;
    let dragStart = null;
    let dragBase = null;
    let lineStart = null;

    // ================= Architectural tools: Wall (W), Window (I), Gable Roof (G) =================
    const ARCH_TOOLS = ['wall', 'window', 'door', 'roof'];
    const DOOR_W = 0.95;
    const DOOR_H = 2.1;
    let roofStyle = 'gable';   // gable | hip | shed (press G again to cycle)
    const WALL_H = 3.0;
    const WALL_T = 0.2;
    const WIN_W = 1.2;
    const WIN_H = 1.4;
    const ROOF_OVERHANG = 0.3;
    const ROOF_PITCH = 30;
    let placeStart = null;   // first point of a wall chain / ground roof: { x, z, y }
    let lastDir = null;      // last wall direction (unit), used for typed lengths

    const ghostGroup = new THREE.Group();
    scene.add(ghostGroup);

    const isBoxLike = (o) => !!o && (o.kind === 'box' || o.kind === 'wall');

    // ---------- Dimension editing (tray fields + Measurements box) ----------
    function parseDim(tok) {
      const m = String(tok).trim().toLowerCase().match(/^(-?\d*\.?\d+)\s*(mm|cm|m|")?$/);
      if (!m) return NaN;
      const v = parseFloat(m[1]);
      if (m[2] === 'mm') return v / 1000;
      if (m[2] === 'cm') return v / 100;
      if (m[2] === 'm') return v;
      if (m[2] === '"') return v * 0.0254;
      return v > 50 ? v / 1000 : v;   // bare number: metres, or mm if large
    }
    const parseDims = (raw) => raw.split(/[,;x×]+/).map(t => t.trim()).filter(Boolean).map(parseDim);

    function dimValue(o, k) {
      if (k === 'len') return o.w - o.d;
      if (k === 'pitch') return o.pitch || ROOF_PITCH;
      if (k === 'u') { const w = hostOf(o); return w ? hostedU(o, w) : 0; }
      if (k === 'sill') { const w = hostOf(o); return w ? o.y - o.h / 2 - (w.y - w.h / 2) : 0; }
      return o[k];
    }

    function setDim(o, k, v) {
      if (k === 'u') {
        const w = hostOf(o);
        if (!w || !Number.isFinite(v)) return false;
        const du = v - hostedU(o, w);
        o.x += du * Math.cos(w.rot || 0);
        o.z -= du * Math.sin(w.rot || 0);
        return true;
      }
      if (k === 'sill') {
        const w = hostOf(o);
        if (!w || !Number.isFinite(v) || v < 0) return false;
        o.y = w.y - w.h / 2 + v + o.h / 2;
        return true;
      }
      if (!(v > 0)) return false;
      const min = (o.kind === 'window' || o.kind === 'door') ? 0.2 : 0.05;
      if (k === 'pitch') { if (v < 5 || v > 60) return false; o.pitch = v; return true; }
      if (v < min) return false;
      if (k === 'h' && isBoxLike(o)) { o.y += (v - o.h) / 2; o.h = v; return true; }   // keep the base fixed
      if (k === 'h' && o.kind === 'door') { o.y += (v - o.h) / 2; o.h = v; return true; }
      if (k === 'len') { o.w = v + o.d; return true; }                                  // wall centre-line length
      if (k === 'd' && o.kind === 'wall') { const len = o.w - o.d; o.d = v; o.w = len + v; return true; }
      o[k] = v;
      return true;
    }

    const EDIT_FIELDS = {
      box:    [['Width', 'w'], ['Height', 'h'], ['Depth', 'd']],
      wall:   [['Length', 'len'], ['Height', 'h'], ['Thickness', 'd']],
      window: [['Width', 'w'], ['Height', 'h']],
      door:   [['Width', 'w'], ['Height', 'h']],
      roof:   [['Width', 'w'], ['Depth', 'd'], ['Pitch °', 'pitch']],
    };
    let editKey = null;
    function fieldsFor(o) {
      const f = (EDIT_FIELDS[o.kind] || []).slice();
      if (o.hostId && findObj(o.hostId)) {
        f.push(['Offset', 'u']);
        if (o.kind === 'window') f.push(['Sill', 'sill']);
      }
      return f;
    }

    function renderEntityEditor(obj) {
      const box = document.getElementById('ent-edit');
      if (!box) return;
      const fields = obj && EDIT_FIELDS[obj.kind] ? fieldsFor(obj) : null;
      if (!fields) { box.classList.add('hidden'); box.innerHTML = ''; editKey = null; return; }
      box.classList.remove('hidden');
      const key = obj.id + ':' + obj.kind + ':' + (obj.hostId ? 'h' : '');
      if (editKey === key) {   // same object: refresh values in place so Tab / focus is not lost
        box.querySelectorAll('input[data-k]').forEach(inp => {
          if (inp !== document.activeElement) inp.value = Number(dimValue(obj, inp.dataset.k)).toFixed(2);
        });
        const sel = box.querySelector('select[data-style]');
        if (sel) sel.value = obj.style || 'gable';
        return;
      }
      editKey = key;
      const inputCls = 'mono w-20 text-right px-1 py-0.5 bg-white border border-slate-400 rounded-sm focus:outline-none focus:border-blue-600';
      const styleRow = obj.kind === 'roof' ? `
        <label class="flex items-center justify-between gap-2">
          <span class="text-slate-500">Style</span>
          <select data-style class="text-[11px] bg-white border border-slate-400 rounded-sm px-1 py-0.5">
            <option value="gable">Gable</option><option value="hip">Hip</option><option value="shed">Shed</option>
          </select>
        </label>` : '';
      box.innerHTML = '<div class="text-[10px] text-slate-500">Edit size (m) — Enter or Tab to apply</div>' + fields.map(([label, k]) => `
        <label class="flex items-center justify-between gap-2">
          <span class="text-slate-500">${label}</span>
          <input data-k="${k}" type="number" step="0.05" value="${Number(dimValue(obj, k)).toFixed(2)}" class="${inputCls}" />
        </label>`).join('') + styleRow;
      box.querySelectorAll('input[data-k]').forEach(inp => {
        inp.addEventListener('change', () => {
          const o = findObj(selectedId);
          if (!o) return;
          if (setDim(o, inp.dataset.k, parseFloat(inp.value))) pushHistory();
          rebuildScene();
          inp.value = Number(dimValue(o, inp.dataset.k)).toFixed(2);
        });
        inp.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') inp.blur(); });
      });
      const sel = box.querySelector('select[data-style]');
      if (sel) {
        sel.value = obj.style || 'gable';
        sel.addEventListener('change', () => {
          const o = findObj(selectedId);
          if (!o) return;
          o.style = sel.value;
          o.name = sel.value[0].toUpperCase() + sel.value.slice(1) + ' Roof';
          pushHistory();
          rebuildScene();
        });
      }
    }

    // Measurements box: apply typed values to the selected object.
    function applyTyped(o, raw) {
      const txt = raw.trim().toLowerCase();
      if (!txt) return false;
      if (o.kind === 'roof' && !/[a-z"]/.test(txt.replace(/°|deg/g, '')) && !/[,;x×]/.test(txt)) {
        return setDim(o, 'pitch', parseFloat(txt));            // single number on a roof = pitch (degrees)
      }
      const n = parseDims(txt);
      if (!n.length || n.some(v => !(v > 0))) return false;
      let ok = false;
      if (o.kind === 'window' || o.kind === 'door') {
        ok = setDim(o, 'w', n[0]);
        if (n[1] != null) ok = setDim(o, 'h', n[1]) || ok;
      } else if (o.kind === 'roof') {
        if (n.length < 2) return false;
        ok = setDim(o, 'w', n[0]);
        ok = setDim(o, 'd', n[1]) || ok;
      } else if (o.kind === 'wall') {
        if (n.length === 1) ok = setDim(o, 'h', n[0]);                      // one value = height
        else { ok = setDim(o, 'len', n[0]); ok = setDim(o, 'd', n[1]) || ok; if (n[2] != null) setDim(o, 'h', n[2]); }
      } else if (o.kind === 'box') {
        if (n.length === 1) ok = setDim(o, 'h', n[0]);
        else { ok = setDim(o, 'w', n[0]); ok = setDim(o, 'd', n[1]) || ok; if (n[2] != null) setDim(o, 'h', n[2]); }
      }
      return ok;
    }
    const findObj = (id) => state.objects.find(o => o.id === id);
    const say = (msg) => { document.getElementById('status-prompt').textContent = msg; };

    function ownerId(o) {
      while (o) {
        if (o.userData && o.userData.id) return o.userData.id;
        o = o.parent;
      }
      return null;
    }

    function clearGhost() {
      while (ghostGroup.children.length) {
        const c = ghostGroup.children[0];
        ghostGroup.remove(c);
        c.traverse(n => { if (n.geometry) n.geometry.dispose(); });
      }
    }
    const ghostMat = () => new THREE.MeshBasicMaterial({ color: 0x2563eb, transparent: true, opacity: 0.45, depthWrite: false });

    // Gable roof: ridge runs along local X; footprint L (ridge) x S (span), eaves at y=0.
    function makeGableGeometry(L, S, rise, style = 'gable') {
      const hl = L / 2, hs = S / 2;
      const A = [-hl, 0, -hs], B = [hl, 0, -hs], C = [hl, 0, hs], D = [-hl, 0, hs];
      let tris;
      if (style === 'shed') {
        const A2 = [-hl, rise, -hs], B2 = [hl, rise, -hs];   // high edge on the -Z side
        tris = [[D, C, B2], [D, B2, A2], [A, D, A2], [C, B, B2], [B, A, A2], [B, A2, B2], [A, B, C], [A, C, D]];
      } else {
        const hr = style === 'hip' ? Math.max(0, (L - S) / 2) : hl;   // hip: ridge pulled in from the ends
        const R1 = [-hr, rise, 0], R2 = [hr, rise, 0];
        tris = [[D, C, R2], [D, R2, R1], [B, A, R1], [B, R1, R2], [C, B, R2], [A, D, R1], [A, B, C], [A, C, D]];
      }
      const pos = [], uv = [];
      for (const t of tris) for (const v of t) {
        pos.push(v[0], v[1], v[2]);
        uv.push((v[0] + v[2]) * 0.4, v[1] * 0.8 - Math.abs(v[2]) * 0.5);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.computeVertexNormals();
      return g;
    }

    function makeRoofGeometry(o) {
      const dm = roofDims(o);
      const style = o.style || 'gable';
      return makeGableGeometry(dm.L, dm.S, style === 'shed' ? dm.rise * 2 : dm.rise, style);
    }

    function cycleRoofStyle() {
      const order = ['gable', 'hip', 'shed'];
      roofStyle = order[(order.indexOf(roofStyle) + 1) % order.length];
      clearGhost();
      say(`Roof style: ${roofStyle.toUpperCase()}. Press G again to cycle (gable / hip / shed).`);
    }

    function roofDims(o) {
      const L = Math.max(o.w, o.d);
      const S = Math.min(o.w, o.d);
      const rise = (S / 2) * Math.tan((o.pitch || ROOF_PITCH) * Math.PI / 180);
      return { L, S, rise, rotY: o.w >= o.d ? 0 : Math.PI / 2 };
    }

    // Window: frame + sill + mullions + translucent glazing. Local +Z is the outward face.
    function buildWindowGroup(w, h, opts = {}) {
      const { ghost = false, selected = false, hidden = false, edges = false } = opts;
      const g = new THREE.Group();
      const frameMat = ghost ? ghostMat() : new THREE.MeshStandardMaterial({
        color: hidden ? 0xffffff : 0xf1f5f9, roughness: 0.5,
        emissive: selected ? 0x1d4ed8 : 0x000000, emissiveIntensity: selected ? 0.35 : 0,
      });
      const glassMat = ghost ? ghostMat() : new THREE.MeshStandardMaterial({
        color: hidden ? 0xe0f2fe : (edges ? 0x5aa0c0 : 0x7fb7d9), transparent: true, opacity: edges ? 0.62 : 0.45,
        roughness: 0.08, metalness: 0.5, depthWrite: false,
      });
      const f = 0.07, depth = 0.14;
      const add = (mat, bw, bh, bd, x, y, z, shadow = true) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
        m.position.set(x, y, z);
        m.castShadow = shadow && !ghost;
        m.receiveShadow = !ghost;
        if (edges && shadow && !ghost) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({ color: 0x0a0f18 })));
        g.add(m);
      };
      add(frameMat, w, f, depth, 0, h / 2 - f / 2, 0);
      add(frameMat, w, f, depth, 0, -h / 2 + f / 2, 0);
      add(frameMat, f, h - 2 * f, depth, -w / 2 + f / 2, 0, 0);
      add(frameMat, f, h - 2 * f, depth, w / 2 - f / 2, 0, 0);
      if (w > 0.9) add(frameMat, 0.04, h - 2 * f, 0.05, 0, 0, 0.02);
      if (h > 1.0) add(frameMat, w - 2 * f, 0.04, 0.05, 0, 0, 0.02);
      add(frameMat, w + 0.12, 0.05, depth + 0.08, 0, -h / 2 - 0.025, 0.04);   // sill
      add(glassMat, w - 2 * f, h - 2 * f, 0.02, 0, 0, 0.0, false);            // glazing
      return g;
    }

    // Nearest solid surface under the cursor (skips lines, windows and optionally other kinds).
    function pickSurface(e, ignoreKinds = []) {
      updatePointer(e);
      const hits = raycaster.intersectObjects(modelGroup.children, true);
      for (const h of hits) {
        if (!h.face) continue;
        const o = findObj(ownerId(h.object));
        if (!o || o.kind === 'line' || o.kind === 'window' || o.kind === 'door' || ignoreKinds.includes(o.kind)) continue;
        const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
        return { obj: o, n, point: h.point.clone() };
      }
      return null;
    }

    // Start point = top of whatever is under the cursor (or the ground); later points stay on that plane.
    function resolvePlacePoint(e) {
      const ignore = currentTool === 'roof' ? ['roof'] : [];
      const pt = new THREE.Vector3();
      if (placeStart) {
        updatePointer(e);
        const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -placeStart.y);
        if (!raycaster.ray.intersectPlane(plane, pt)) return null;
        return { x: snap(pt.x), z: snap(pt.z), y: placeStart.y };
      }
      const s = pickSurface(e, ignore);
      if (s && s.n.y > 0.7) {
        return { x: snap(s.point.x), z: snap(s.point.z), y: Math.round(s.point.y * 20) / 20 };
      }
      if (s) return { x: snap(s.point.x), z: snap(s.point.z), y: 0 };
      updatePointer(e);
      if (!raycaster.ray.intersectPlane(groundPlane, pt)) return null;
      return { x: snap(pt.x), z: snap(pt.z), y: 0 };
    }

    function lockWallEnd(start, pt) {
      let ex = pt.x, ez = pt.z;
      if (Math.abs(ex - start.x) < 0.3) ex = start.x;   // soft axis lock
      if (Math.abs(ez - start.z) < 0.3) ez = start.z;
      return { x: ex, z: ez, y: start.y };
    }

    // Wall is centre-line based; it overshoots each end by half its thickness so corners close cleanly.
    function makeWallObj(start, end, lengthOverride) {
      let dx = end.x - start.x, dz = end.z - start.z;
      let len = Math.hypot(dx, dz);
      if (lengthOverride && len > 0) {
        dx = dx / len * lengthOverride; dz = dz / len * lengthOverride; len = lengthOverride;
      }
      if (len < 0.25) return null;
      const ex = start.x + dx, ez = start.z + dz;
      return {
        id: uid(), name: 'Wall', kind: 'wall',
        x: (start.x + ex) / 2, y: start.y + WALL_H / 2, z: (start.z + ez) / 2,
        w: len + WALL_T, h: WALL_H, d: WALL_T, rot: -Math.atan2(dz, dx),
        matId: state.activeMatId, layerId: state.activeLayerId,
        _end: { x: ex, z: ez },
      };
    }

    function makeRoofObj(cx, cz, w, d, baseY) {
      return {
        id: uid(), name: roofStyle[0].toUpperCase() + roofStyle.slice(1) + ' Roof', kind: 'roof', style: roofStyle,
        x: cx, y: baseY, z: cz, w, d, pitch: ROOF_PITCH,
        matId: state.activeMatId === 'Color_000' ? 'roof_slate' : state.activeMatId,
        layerId: state.activeLayerId,
      };
    }
    const isBuilding = (o) => !!o && o.kind === 'box' && o.h >= 1;
    const roofFitToBuilding = (o) =>
      makeRoofObj(o.x, o.z, o.w + 2 * ROOF_OVERHANG, o.d + 2 * ROOF_OVERHANG, o.y + o.h / 2);

    // Door: jambs + head, timber slab and handle. Local +Z is the outward face; local Y=0 is mid-height.
    function buildDoorGroup(w, h, opts = {}) {
      const { ghost = false, selected = false, hidden = false } = opts;
      const g = new THREE.Group();
      const glow = { emissive: selected ? 0x1d4ed8 : 0x000000, emissiveIntensity: selected ? 0.35 : 0 };
      const frameMat = ghost ? ghostMat() : new THREE.MeshStandardMaterial({ color: hidden ? 0xffffff : 0xf1f5f9, roughness: 0.5, ...glow });
      const slabMat = ghost ? ghostMat() : new THREE.MeshStandardMaterial({ color: hidden ? 0xf8fafc : 0x8b5a2b, roughness: 0.6, ...glow });
      const metalMat = ghost ? ghostMat() : new THREE.MeshStandardMaterial({ color: 0xd4d4d8, metalness: 0.8, roughness: 0.3 });
      const f = 0.07, depth = 0.14;
      const add = (mat, bw, bh, bd, x, y, z) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
        m.position.set(x, y, z);
        m.castShadow = !ghost;
        m.receiveShadow = !ghost;
        g.add(m);
      };
      add(frameMat, f, h, depth, -w / 2 + f / 2, 0, 0);
      add(frameMat, f, h, depth, w / 2 - f / 2, 0, 0);
      add(frameMat, w, f, depth, 0, h / 2 - f / 2, 0);
      add(slabMat, w - 2 * f, h - f, 0.05, 0, -f / 2, 0);
      add(metalMat, 0.03, 0.14, 0.05, w / 2 - f - 0.1, -0.05, 0.05);
      return g;
    }

    // Rectangular openings (windows / doors) hosted on a wall, in the wall's local frame.
    function wallOpenings(wall) {
      const c = Math.cos(wall.rot || 0), sn = Math.sin(wall.rot || 0);
      const m = 0.05;
      const found = [];
      for (const o of state.objects) {
        if (o.hostId !== wall.id || (o.kind !== 'window' && o.kind !== 'door')) continue;
        const u = (o.x - wall.x) * c - (o.z - wall.z) * sn;
        const off = (o.x - wall.x) * sn + (o.z - wall.z) * c;
        if (Math.abs(off) > wall.d) continue;
        const hw = o.w / 2, hh = o.h / 2;
        const cy = o.kind === 'door' ? -wall.h / 2 + hh : o.y - wall.y;
        if (u - hw < -wall.w / 2 + m || u + hw > wall.w / 2 - m) continue;
        if (cy + hh > wall.h / 2 - m) continue;
        if (o.kind === 'window' && cy - hh < -wall.h / 2 + m) continue;
        found.push({ kind: o.kind, u, cy, hw, hh });
      }
      found.sort((a, b) => a.u - b.u);
      const keep = [];
      for (const a of found) {
        if (keep.some(b => Math.abs(a.u - b.u) < a.hw + b.hw + 0.02 && Math.abs(a.cy - b.cy) < a.hh + b.hh + 0.02)) continue;
        keep.push(a);
      }
      return keep;
    }

    // Wall solid with real cut-outs: windows are holes, doors are notches in the bottom edge.
    function makeWallGeometry(wall) {
      const ops = wallOpenings(wall);
      if (!ops.length) return new THREE.BoxGeometry(wall.w, wall.h, wall.d);
      const hw = wall.w / 2, hh = wall.h / 2;
      const shape = new THREE.Shape();
      shape.moveTo(-hw, -hh);
      for (const d of ops.filter(o => o.kind === 'door')) {
        shape.lineTo(d.u - d.hw, -hh);
        shape.lineTo(d.u - d.hw, -hh + 2 * d.hh);
        shape.lineTo(d.u + d.hw, -hh + 2 * d.hh);
        shape.lineTo(d.u + d.hw, -hh);
      }
      shape.lineTo(hw, -hh);
      shape.lineTo(hw, hh);
      shape.lineTo(-hw, hh);
      for (const o of ops.filter(o => o.kind === 'window')) {
        const path = new THREE.Path();
        path.moveTo(o.u - o.hw, o.cy - o.hh);
        path.lineTo(o.u + o.hw, o.cy - o.hh);
        path.lineTo(o.u + o.hw, o.cy + o.hh);
        path.lineTo(o.u - o.hw, o.cy + o.hh);
        shape.holes.push(path);
      }
      const g = new THREE.ExtrudeGeometry(shape, { depth: wall.d, bevelEnabled: false });
      g.translate(0, 0, -wall.d / 2);
      const pos = g.attributes.position, uv = g.attributes.uv;
      for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + hw) / wall.w, (pos.getY(i) + hh) / wall.h);
      return g;
    }

    const hostOf = (o) => (o && o.hostId ? findObj(o.hostId) : null);
    const hostedU = (o, w) => (o.x - w.x) * Math.cos(w.rot || 0) - (o.z - w.z) * Math.sin(w.rot || 0);

    // Position for a window/door on the face under the cursor. Returns null if that face is not usable.
    function windowPlacement(s, kind = 'window') {
      const host = s.obj;
      let n, hostId = null;
      if (host.kind === 'wall') {
        const nl = new THREE.Vector3(Math.sin(host.rot || 0), 0, Math.cos(host.rot || 0));
        const dn = s.n.dot(nl);
        if (Math.abs(dn) < 0.9) return null;           // ignore the reveal faces of existing openings
        n = nl.multiplyScalar(Math.sign(dn));
        hostId = host.id;
      } else {
        n = s.n.clone(); n.y = 0;
        if (n.lengthSq() < 1e-6) return null;
        n.normalize();
      }
      const isDoor = kind === 'door';
      const w = isDoor ? DOOR_W : WIN_W;
      const h = isDoor ? (isBoxLike(host) ? Math.min(DOOR_H, host.h - 0.2) : DOOR_H) : WIN_H;
      if (h < 0.5) return null;
      const p = s.point.clone();
      const t = new THREE.Vector3(-n.z, 0, n.x);
      const sc = p.dot(t);
      p.addScaledVector(t, snap(sc) - sc);             // snap along the face only
      if (isDoor) {
        p.y = isBoxLike(host) ? host.y - host.h / 2 + h / 2 : p.y;
      } else {
        p.y = Math.round(p.y * 4) / 4;
        if (isBoxLike(host)) {
          const lo = host.y - host.h / 2 + h / 2 + 0.15;
          const hi = host.y + host.h / 2 - h / 2 - 0.15;
          p.y = lo <= hi ? Math.min(hi, Math.max(lo, p.y)) : host.y;
        }
      }
      if (hostId) {                                    // sit in the middle of the wall thickness
        const dist = (p.x - host.x) * n.x + (p.z - host.z) * n.z;
        p.addScaledVector(n, -dist);
      } else {
        p.addScaledVector(n, 0.01);
      }
      return { x: p.x, y: p.y, z: p.z, rot: Math.atan2(n.x, n.z), hostId, w, h };
    }

    function previewPlacement(e) {
      clearGhost();
      if (currentTool === 'window' || currentTool === 'door') {
        const s = pickSurface(e);
        if (!s || Math.abs(s.n.y) > 0.35) return;
        const p = windowPlacement(s, currentTool);
        if (!p) return;
        const g = currentTool === 'door' ? buildDoorGroup(p.w, p.h, { ghost: true }) : buildWindowGroup(p.w, p.h, { ghost: true });
        g.position.set(p.x, p.y, p.z);
        g.rotation.y = p.rot;
        ghostGroup.add(g);
        return;
      }
      if (currentTool === 'wall') {
        const pt = resolvePlacePoint(e);
        if (!pt) return;
        if (!placeStart) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(WALL_T, 0.2, WALL_T), ghostMat());
          m.position.set(pt.x, pt.y + 0.1, pt.z);
          ghostGroup.add(m);
          return;
        }
        const w = makeWallObj(placeStart, lockWallEnd(placeStart, pt));
        if (!w) return;
        lastDir = { x: Math.cos(-w.rot), z: Math.sin(-w.rot) };
        const m = new THREE.Mesh(new THREE.BoxGeometry(w.w, w.h, w.d), ghostMat());
        m.position.set(w.x, w.y, w.z);
        m.rotation.y = w.rot;
        ghostGroup.add(m);
        document.getElementById('vcb-input').value = `${Math.round((w.w - WALL_T) * 1000)}mm`;
        return;
      }
      if (currentTool === 'roof') {
        let r = null;
        if (!placeStart) {
          const s = pickSurface(e, ['roof']);
          if (s && isBuilding(s.obj)) r = roofFitToBuilding(s.obj);
        } else {
          const pt = resolvePlacePoint(e);
          if (pt) {
            const w = Math.max(0.5, Math.abs(pt.x - placeStart.x));
            const d = Math.max(0.5, Math.abs(pt.z - placeStart.z));
            r = makeRoofObj((pt.x + placeStart.x) / 2, (pt.z + placeStart.z) / 2, w, d, placeStart.y);
            document.getElementById('vcb-input').value = `${w.toFixed(1)},${d.toFixed(1)}`;
          }
        }
        if (!r) return;
        const dm = roofDims(r);
        const m = new THREE.Mesh(makeRoofGeometry(r), ghostMat());
        m.position.set(r.x, r.y, r.z);
        m.rotation.y = dm.rotY;
        ghostGroup.add(m);
      }
    }

    function commitWall(start, end, lengthOverride) {
      const wall = makeWallObj(start, end, lengthOverride);
      if (!wall) return false;
      const next = wall._end;
      delete wall._end;
      state.objects.push(wall);
      selectedId = wall.id;
      placeStart = { x: next.x, z: next.z, y: start.y };   // keep chaining
      lastDir = null;
      pushHistory();
      rebuildScene();
      say('Wall placed. Click the next corner to continue, type a length, or press Esc to finish.');
      return true;
    }

    function handlePlaceClick(e) {
      if (currentTool === 'window' || currentTool === 'door') {
        const kind = currentTool;
        const s = pickSurface(e);
        const p = s && Math.abs(s.n.y) <= 0.35 ? windowPlacement(s, kind) : null;
        if (!p) {
          say(`${kind === 'door' ? 'Door' : 'Window'}: click a vertical face of a building or wall.`);
          return;
        }
        const win = { id: uid(), name: kind === 'door' ? 'Door' : 'Window', kind, x: p.x, y: p.y, z: p.z, w: p.w, h: p.h, rot: p.rot, hostId: p.hostId, layerId: state.activeLayerId };
        state.objects.push(win);
        selectedId = win.id;
        pushHistory();
        rebuildScene();
        say(`${win.name} placed${win.hostId ? ' (opening cut in the wall)' : ''}. Click another face, or edit its size, offset and sill in the Entity Info panel.`);
        return;
      }
      if (currentTool === 'wall') {
        const pt = resolvePlacePoint(e);
        if (!pt) return;
        if (!placeStart) {
          placeStart = { x: pt.x, z: pt.z, y: pt.y };
          lastDir = null;
          say('Wall: click the end point (type a length + Enter for an exact one). Esc to cancel.');
          return;
        }
        if (!commitWall(placeStart, lockWallEnd(placeStart, pt))) {
          placeStart = null;
          clearGhost();
          say('Wall chain finished. Click to start a new wall.');
        }
        return;
      }
      if (currentTool === 'roof') {
        if (!placeStart) {
          const s = pickSurface(e, ['roof']);
          if (s && isBuilding(s.obj)) {
            const r = roofFitToBuilding(s.obj);
            state.objects.push(r);
            selectedId = r.id;
            pushHistory();
            rebuildScene();
            say('Gable roof fitted to the building. Click another building, or the ground for a custom footprint.');
            return;
          }
          const pt = resolvePlacePoint(e);
          if (!pt) return;
          placeStart = { x: pt.x, z: pt.z, y: pt.y };
          say('Gable roof: click the opposite corner of the footprint. Esc to cancel.');
          return;
        }
        const pt = resolvePlacePoint(e);
        if (!pt) return;
        const w = Math.abs(pt.x - placeStart.x), d = Math.abs(pt.z - placeStart.z);
        if (w < 0.5 || d < 0.5) {
          placeStart = null;
          clearGhost();
          say('Footprint too small. Roof cancelled.');
          return;
        }
        const r = makeRoofObj((pt.x + placeStart.x) / 2, (pt.z + placeStart.z) / 2, w, d, placeStart.y);
        state.objects.push(r);
        selectedId = r.id;
        placeStart = null;
        clearGhost();
        pushHistory();
        rebuildScene();
        say('Gable roof placed. Ridge runs along the longer side; use Paint to change its material.');
      }
    }

    function getMatDef(id) {
      return MAT_DEFS.find(m => m.id === id) || MAT_DEFS[0];
    }

    function updateEntityInfo() {
      const obj = state.objects.find(x => x.id === selectedId);
      if (!obj) {
        document.getElementById('ent-name').textContent = 'None';
        document.getElementById('ent-layer').textContent = state.activeLayerId;
        document.getElementById('ent-dims').textContent = '—';
        renderEntityEditor(null);
        return;
      }
      document.getElementById('ent-name').textContent = obj.name || obj.kind;
      document.getElementById('ent-layer').textContent = obj.layerId;
      document.getElementById('ent-dims').textContent =
        isBoxLike(obj) ? `${obj.w.toFixed(2)} × ${obj.h.toFixed(2)} × ${obj.d.toFixed(2)} m`
        : (obj.kind === 'window' || obj.kind === 'door') ? `${obj.w.toFixed(2)} × ${obj.h.toFixed(2)} m opening`
        : obj.kind === 'item' ? `${obj.w.toFixed(2)} × ${obj.d.toFixed(2)} × ${obj.h.toFixed(2)} m item`
        : obj.kind === 'roof' ? `${obj.w.toFixed(2)} × ${obj.d.toFixed(2)} m · ${obj.pitch || ROOF_PITCH}° ${obj.style || 'gable'}`
        : obj.kind === 'text' ? `"${obj.text}" · ${(obj.size || 1.2).toFixed(2)} m high`
        : 'Edge';
      renderEntityEditor(obj);
    }

    // Per-material physical response (roughness / metalness)
    const PBR = {
      steel_red: { roughness: 0.42, metalness: 0.6 },
      excavator_yellow: { roughness: 0.45, metalness: 0.25 },
      deck_blue: { roughness: 0.62, metalness: 0.05 },
      roof_slate: { roughness: 0.6, metalness: 0.05 },
      brick_red: { roughness: 0.9, metalness: 0 },
      stone_gray: { roughness: 0.8, metalness: 0 },
      asphalt: { roughness: 0.95, metalness: 0 },
      grass: { roughness: 1, metalness: 0 },
      soil: { roughness: 1, metalness: 0 },
      dark_facade: { roughness: 0.5, metalness: 0.3 },
    };
    const pbrFor = (id, base) => PBR[id] || { roughness: base, metalness: 0 };

    // ---- Fonts: the studio follows the app-wide font (--app-font) ----
    const appFont = () => getComputedStyle(document.documentElement).getPropertyValue('--app-font').trim() || "'Inter', sans-serif";
    const loadedFonts = new Set();
    function ensureFont(fam) {
      if (loadedFonts.has(fam)) return;
      loadedFonts.add(fam);
      if (document.fonts && document.fonts.load) {
        document.fonts.load(`600 24px ${fam}`).then(() => rebuildScene()).catch(() => {});
      }
    }
    // Solid 3D lettering in the selected font: the text is drawn to a canvas and stacked as thin
    // alpha-cut layers, which gives real depth, lighting and shadows for ANY font (system or web).
    function buildText3D(obj, selected) {
      const fam = appFont();
      ensureFont(fam);
      const px = 160;
      const c = document.createElement('canvas');
      const ctx = c.getContext('2d');
      ctx.font = `700 ${px}px ${fam}`;
      const tw = Math.ceil(ctx.measureText(obj.text).width);
      c.width = Math.max(64, tw + 40);
      c.height = px + 60;
      ctx.font = `700 ${px}px ${fam}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(obj.text, c.width / 2, c.height / 2 + 6);
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = maxAniso;

      const h = obj.size || 1.2;
      const w = h * c.width / c.height;
      const depth = obj.depth || 0.25;
      const LAYERS = 12;
      const mat = new THREE.MeshStandardMaterial({
        map: tex, alphaTest: 0.5, side: THREE.DoubleSide,
        color: selected ? 0x38bdf8 : (isReal() ? 0x1e293b : 0xe8eef6), roughness: 0.45, metalness: 0.15,
      });
      const geom = new THREE.PlaneGeometry(w, h);
      const inner = new THREE.Group();
      for (let i = 0; i < LAYERS; i++) {
        const m = new THREE.Mesh(geom, mat);
        m.position.z = (i / (LAYERS - 1) - 0.5) * depth;
        m.castShadow = true;
        m.receiveShadow = true;
        inner.add(m);
      }
      if (!obj.upright) inner.rotation.x = -Math.PI / 2;   // lying flat: readable from above, thickness upward
      const outer = new THREE.Group();
      outer.add(inner);
      outer.rotation.y = obj.rot || 0;
      outer.position.set(obj.x, obj.y, obj.z);
      outer.traverse(o => { o.userData.id = obj.id; });
      return outer;
    }

    function rebuildScene() {
      while (modelGroup.children.length) {
        modelGroup.remove(modelGroup.children[0]);
      }
      applyRealism();
      axesHelper.visible = state.showAxes;
      gridHelper.visible = state.showGrid;
      sun.castShadow = state.shadows;

      const layerVis = Object.fromEntries(state.layers.map(l => [l.id, l.visible]));
      const flat = isFlat();
      const edgeCol = (id) => id === selectedId ? 0x38bdf8 : (isReal() ? 0x0f172a : 0x0a0f18);
      const faceColor = (def) => state.hiddenLine ? 0xf8fafc : (flat ? new THREE.Color(def.hex).lerp(new THREE.Color(0xffffff), 0.22) : 0xffffff);
      const useTex = !state.hiddenLine && !flat;

      for (const obj of state.objects) {
        if (layerVis[obj.layerId] === false) continue;

        if (obj.kind === 'line') {
          const geom = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(...obj.a),
            new THREE.Vector3(...obj.b),
          ]);
          const mat = new THREE.LineBasicMaterial({ color: obj.id === selectedId ? 0x38bdf8 : (isReal() ? 0x0f172a : 0xe5edf7) });
          const line = new THREE.Line(geom, mat);
          line.userData.id = obj.id;
          modelGroup.add(line);
          continue;
        }

        if (obj.kind === 'window' || obj.kind === 'door') {
          const wg = (obj.kind === 'door' ? buildDoorGroup : buildWindowGroup)(obj.w, obj.h, { selected: obj.id === selectedId, hidden: state.hiddenLine, edges: state.showEdges });
          wg.position.set(obj.x, obj.y, obj.z);
          wg.rotation.y = obj.rot || 0;
          wg.userData.id = obj.id;
          modelGroup.add(wg);
          continue;
        }

        if (obj.kind === 'item') {
          const ig = buildItemGroup(obj.itemType, { selected: obj.id === selectedId, hidden: state.hiddenLine, edges: state.showEdges });
          ig.position.set(obj.x, obj.y, obj.z);
          ig.rotation.y = obj.rot || 0;
          ig.scale.setScalar(obj.s || 1);
          ig.traverse(n => { n.userData.id = obj.id; });
          modelGroup.add(ig);
          continue;
        }

        if (obj.kind === 'text') {
          modelGroup.add(buildText3D(obj, obj.id === selectedId));
          continue;
        }

        if (obj.kind === 'roof' && viewMode === '2d') continue;   // plan view looks "through" the roof

        if (obj.kind === 'roof') {
          const dm = roofDims(obj);
          const rgeom = makeRoofGeometry(obj);
          const rdef = getMatDef(obj.matId);
          const rmat = new THREE.MeshStandardMaterial({
            color: faceColor(rdef),
            map: useTex ? rdef.texture : null,
            bumpMap: useTex ? rdef.bump : null, bumpScale: 2,
            ...pbrFor(rdef.id, 0.85),
            emissive: obj.id === selectedId ? 0x1d4ed8 : 0x000000,
            emissiveIntensity: obj.id === selectedId ? 0.18 : 0,
          });
          const rmesh = new THREE.Mesh(rgeom, rmat);
          rmesh.position.set(obj.x, obj.y, obj.z);
          rmesh.rotation.y = dm.rotY;
          rmesh.castShadow = true;
          rmesh.receiveShadow = true;
          rmesh.userData.id = obj.id;
          if (state.showEdges) {
            rmesh.add(new THREE.LineSegments(
              new THREE.EdgesGeometry(rgeom),
              new THREE.LineBasicMaterial({ color: edgeCol(obj.id) })
            ));
          }
          modelGroup.add(rmesh);
          continue;
        }

        const geom = obj.kind === 'wall' ? makeWallGeometry(obj) : new THREE.BoxGeometry(obj.w, obj.h, obj.d);
        const mdef = getMatDef(obj.matId);
        const mat = new THREE.MeshStandardMaterial({
          color: faceColor(mdef),
          map: useTex ? mdef.texture : null,
          bumpMap: useTex ? mdef.bump : null, bumpScale: 2,
          ...pbrFor(mdef.id, 0.8),
          emissive: obj.id === selectedId ? 0x1d4ed8 : 0x000000,
          emissiveIntensity: obj.id === selectedId ? 0.18 : 0,
        });
        const mesh = new THREE.Mesh(geom, mat);
        mesh.position.set(obj.x, obj.y, obj.z);
        if (obj.rot) mesh.rotation.y = obj.rot;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.userData.id = obj.id;

        if (state.showEdges) {
          const edges = new THREE.EdgesGeometry(geom);
          const edgeMat = new THREE.LineBasicMaterial({ color: edgeCol(obj.id) });
          mesh.add(new THREE.LineSegments(edges, edgeMat));
        }
        modelGroup.add(mesh);
      }
      updateEntityInfo();
      if (typeof cadSceneChanged === 'function') cadSceneChanged();
      if (typeof itemsSelChanged === 'function') itemsSelChanged();
    }

    function renderMaterials() {
      const cat = document.getElementById('mat-category').value;
      const grid = document.getElementById('mat-grid');
      grid.innerHTML = '';
      MAT_DEFS.filter(m => m.cat === cat).forEach(m => {
        const btn = document.createElement('button');
        btn.title = m.name;
        btn.className = `w-full aspect-square border rounded-sm overflow-hidden ${state.activeMatId === m.id ? 'border-blue-600 ring-1 ring-blue-500' : 'border-slate-400'}`;
        btn.innerHTML = `<img src="${m.dataUrl}" alt="${m.name}" class="w-full h-full object-cover" />`;
        btn.onclick = () => {
          state.activeMatId = m.id;
          document.getElementById('active-swatch').style.backgroundImage = `url(${m.dataUrl})`;
          document.getElementById('active-swatch').style.backgroundSize = 'cover';
          document.getElementById('mat-name-input').value = m.name;
          document.getElementById('mat-desc').textContent = m.desc;
          renderMaterials();
        };
        grid.appendChild(btn);
      });
    }

    function renderLayers() {
      const list = document.getElementById('layers-list');
      const sel = document.getElementById('ribbon-layer-select');
      if (!list || !sel) return;
      list.innerHTML = '';
      sel.innerHTML = '';
      for (const l of state.layers) {
        const opt = document.createElement('option');
        opt.value = l.id;
        opt.textContent = l.name;
        if (l.id === state.activeLayerId) opt.selected = true;
        sel.appendChild(opt);

        const row = document.createElement('div');
        row.className = `flex items-center gap-1.5 px-1 py-0.5 rounded-sm cursor-pointer ${l.id === state.activeLayerId ? 'bg-blue-100' : 'hover:bg-slate-200'}`;
        row.innerHTML = `
          <input type="radio" name="activeLayer" ${l.id === state.activeLayerId ? 'checked' : ''} />
          <span class="flex-1 truncate">${l.name}</span>
          <input type="checkbox" ${l.visible ? 'checked' : ''} />
          <span class="w-3 h-3 border border-slate-500 inline-block" style="background:${l.color}"></span>
        `;
        row.querySelector('input[type="radio"]').onclick = () => {
          state.activeLayerId = l.id;
          renderLayers();
          updateEntityInfo();
        };
        row.querySelector('input[type="checkbox"]').onclick = (e) => {
          e.stopPropagation();
          l.visible = e.target.checked;
          rebuildScene();
        };
        list.appendChild(row);
      }
    }

    function setTool(t) {
      currentTool = t;
      placeStart = null;
      lastDir = null;
      clearGhost();
      document.querySelectorAll('.r-tool, .tool-big').forEach(b => {
        b.classList.toggle('active', b.dataset.tool === t);
      });
      const isCam = ['orbit', 'pan', 'zoom', 'walk'].includes(t);
      controls.enabled = true;
      controls.mouseButtons.LEFT = isCam
        ? ((t === 'pan' || viewMode === '2d') ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE)
        : null;

      const prompts = {
        push: 'Select a face to push or pull. Ctrl - Toggle create new starting face.',
        select: 'Click to select an entity. Right-drag to orbit the camera.',
        rect: 'Click and drag to draw a rectangle. Type Width,Depth in Distance.',
        line: 'Click start and end points to draw a line edge.',
        circle: 'Click and drag to create a cylindrical volume.',
        paint: 'Click a face or volume to apply the active material.',
        move: 'Drag the selected entity along the ground plane.',
        erase: 'Click an entity to erase it.',
        wall: 'Wall (W): click a start point on the ground or the top of a building, then click the end. Clicking continues the chain; Esc finishes.',
        window: 'Window (I): hover a vertical face of a building or wall and click to place glazing. Type width,height to resize.',
        door: 'Door (D): hover a vertical face of a building or wall and click. On a wall it cuts a real doorway down to the floor.',
        text: '3D Text: click the ground or a roof to lay lettering flat, or click a wall to mount it upright. It uses the font chosen in the Font menu.',
        roof: 'Roof (G): press G again to cycle gable / hip / shed.  click a building to fit a roof to it, or click two opposite corners on the ground / a wall top.',
      };
      document.getElementById('status-prompt').textContent =
        prompts[t] || `Active tool: ${t.toUpperCase()} — Type a value in Distance and press Enter.`;
      if (typeof cadToolChanged === 'function') cadToolChanged(t);
    }

    function updatePointer(e) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
    }

    renderer.domElement.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      updatePointer(e);
      if (ARCH_TOOLS.includes(currentTool)) {
        handlePlaceClick(e);
        return;
      }
      const hits = raycaster.intersectObjects(modelGroup.children, true);
      const hitId = hits.length ? ownerId(hits[0].object) : null;

      if (currentTool === 'text') {
        const pt = new THREE.Vector3();
        let upright = false, rot = 0, y = 0.2, nrm = null;
        if (hits.length) {
          pt.copy(hits[0].point);
          if (hits[0].face) {
            nrm = hits[0].face.normal.clone().transformDirection(hits[0].object.matrixWorld);
          }
        } else if (!raycaster.ray.intersectPlane(groundPlane, pt)) return;
        const txt = window.prompt('3D text:', '');
        if (!txt || !txt.trim()) return;
        const hStr = window.prompt('Text height (metres):', '1.2');
        const size = Math.max(0.1, parseFloat(hStr) || 1.2);
        const depth = 0.25;
        let px = snap(pt.x), pz = snap(pt.z);
        if (nrm && Math.abs(nrm.y) < 0.5 && viewMode === '3d') {
          // vertical face: mount the lettering upright on it
          upright = true;
          rot = Math.atan2(nrm.x, nrm.z);
          y = pt.y;
          px = pt.x + nrm.x * (depth / 2 + 0.02);
          pz = pt.z + nrm.z * (depth / 2 + 0.02);
        } else {
          y = (hits.length ? pt.y : 0) + depth / 2 + 0.02;
        }
        const id = uid();
        state.objects.push({
          id, name: 'Text', kind: 'text', text: txt.trim(), size, depth, upright, rot,
          x: px, y, z: pz, layerId: state.activeLayerId,
        });
        selectedId = id;
        pushHistory();
        rebuildScene();
        return;
      }

      if (currentTool === 'select') {
        selectedId = hitId;
        rebuildScene();
        return;
      }
      if (currentTool === 'erase' && hitId) {
        state.objects = state.objects.filter(x => x.id !== hitId && x.hostId !== hitId);
        if (selectedId === hitId) selectedId = null;
        pushHistory();
        rebuildScene();
        return;
      }
      if (currentTool === 'paint' && hitId) {
        const obj = state.objects.find(x => x.id === hitId);
        if (obj) {
          obj.matId = state.activeMatId;
          pushHistory();
          rebuildScene();
        }
        return;
      }
      if (currentTool === 'push' && hitId) {
        const obj = state.objects.find(x => x.id === hitId);
        if (isBoxLike(obj)) {
          selectedId = hitId;
          dragMode = 'push';
          dragStart = e.clientY;
          dragBase = { h: obj.h, y: obj.y };
          rebuildScene();
        }
        return;
      }
      if (currentTool === 'move' && hitId) {
        const obj = state.objects.find(x => x.id === hitId);
        const pt = new THREE.Vector3();
        if (obj && (isBoxLike(obj) || obj.kind === 'roof' || obj.kind === 'item') && raycaster.ray.intersectPlane(groundPlane, pt)) {
          selectedId = hitId;
          dragMode = 'move';
          dragStart = { x: pt.x, z: pt.z };
          dragBase = { x: obj.x, z: obj.z };
          rebuildScene();
        }
        return;
      }
      if (currentTool === 'rect' || currentTool === 'circle') {
        const pt = new THREE.Vector3();
        if (!raycaster.ray.intersectPlane(groundPlane, pt)) return;
        dragMode = currentTool;
        dragStart = { x: snap(pt.x), z: snap(pt.z) };
        const id = uid();
        selectedId = id;
        state.objects.push({
          id,
          name: currentTool === 'rect' ? 'Rectangle' : 'Cylinder',
          kind: 'box',
          x: dragStart.x,
          y: 0.25,
          z: dragStart.z,
          w: 0.5,
          h: 0.5,
          d: 0.5,
          matId: state.activeMatId,
          layerId: state.activeLayerId,
        });
        rebuildScene();
        return;
      }
      if (currentTool === 'line') {
        const pt = new THREE.Vector3();
        if (!raycaster.ray.intersectPlane(groundPlane, pt)) return;
        const p = [snap(pt.x), 0.05, snap(pt.z)];
        if (!lineStart) {
          lineStart = p;
        } else {
          state.objects.push({ id: uid(), name: 'Line', kind: 'line', a: lineStart, b: p, layerId: state.activeLayerId });
          lineStart = null;
          pushHistory();
          rebuildScene();
        }
      }
    });

    renderer.domElement.addEventListener('pointermove', (e) => {
      if (!dragMode || !selectedId) return;
      const obj = state.objects.find(x => x.id === selectedId);
      if (!obj) return;

      if (dragMode === 'push') {
        const delta = (dragStart - e.clientY) * 0.04;
        const nextH = Math.max(0.25, snap(dragBase.h + delta));
        obj.y = dragBase.y + (nextH - dragBase.h) / 2;
        obj.h = nextH;
        document.getElementById('vcb-input').value = `${Math.round(nextH * 1000)}mm`;
        rebuildScene();
      } else if (dragMode === 'move') {
        updatePointer(e);
        const pt = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(groundPlane, pt)) {
          const ox = obj.x, oz = obj.z;
          obj.x = snap(dragBase.x + (pt.x - dragStart.x));
          obj.z = snap(dragBase.z + (pt.z - dragStart.z));
          for (const c of state.objects) {                 // windows / doors travel with their wall
            if (c.hostId === obj.id) { c.x += obj.x - ox; c.z += obj.z - oz; }
          }
          rebuildScene();
        }
      } else if (dragMode === 'rect' || dragMode === 'circle') {
        updatePointer(e);
        const pt = new THREE.Vector3();
        if (raycaster.ray.intersectPlane(groundPlane, pt)) {
          const x2 = snap(pt.x);
          const z2 = snap(pt.z);
          obj.w = Math.max(0.5, Math.abs(x2 - dragStart.x));
          obj.d = Math.max(0.5, Math.abs(z2 - dragStart.z));
          obj.x = (dragStart.x + x2) / 2;
          obj.z = (dragStart.z + z2) / 2;
          document.getElementById('vcb-input').value = `${obj.w.toFixed(1)},${obj.d.toFixed(1)}`;
          rebuildScene();
        }
      }
    });

    renderer.domElement.addEventListener('pointermove', (e) => {
      if (ARCH_TOOLS.includes(currentTool) && !dragMode) previewPlacement(e);
    });
    renderer.domElement.addEventListener('pointerleave', () => clearGhost());

    window.addEventListener('pointerup', () => {
      if (dragMode) {
        dragMode = null;
        pushHistory();
      }
    });

    document.getElementById('vcb-form').onsubmit = (e) => {
      e.preventDefault();
      const raw = document.getElementById('vcb-input').value;
      // While rubber-banding a wall, a typed value is its length.
      if (currentTool === 'wall' && placeStart && lastDir) {
        const v = parseDim(raw.split(/[,;x×]/)[0]);
        if (v > 0) commitWall(placeStart, { x: placeStart.x + lastDir.x, z: placeStart.z + lastDir.z, y: placeStart.y }, v);
        return;
      }
      const obj = findObj(selectedId);
      if (!obj || !EDIT_FIELDS[obj.kind]) { say('Select a wall, window, roof or box first, then type its size.'); return; }
      if (applyTyped(obj, raw)) {
        pushHistory();
        rebuildScene();
        say('Size updated.');
      } else {
        say('Could not read that size. Examples: 3.5,0.2 · 1.5m,1.2m · 2400mm · roof: 8,6 or 35');
      }
    };

    const dropdown = document.getElementById('dropdown');
    const MENUS = {
      file: [
        ['New', () => { state.objects = []; pushHistory(); rebuildScene(); }],
        ['Load Sample Mansard Palace', () => { state.objects = buildSamplePalace(); pushHistory(); rebuildScene(); }],
        ['Save (localStorage)', () => localStorage.setItem(STORAGE_KEY, JSON.stringify(state))],
        ['Export OBJ', () => document.getElementById('rb-export-obj').click()],
      ],
      edit: [
        ['Undo', undo],
        ['Redo', redo],
        ['Delete Selection', () => { if (selectedId) { state.objects = state.objects.filter(x => x.id !== selectedId && x.hostId !== selectedId); selectedId = null; pushHistory(); rebuildScene(); } }],
      ],
      view: [
        ['3D View (3)', () => setViewMode('3d')],
        ['2D Plan View (2)', () => setViewMode('2d')],
        ['Shaded with Edges (default)', () => applyVisualStyle('cad')],
        ['Shaded', () => applyVisualStyle('shaded')],
        ['Realistic Rendering', () => applyVisualStyle('realistic')],
        ['Hidden Line', () => applyVisualStyle('hidden')],
        ['SW Isometric', () => setViewPreset('SW Isometric')],
        ['Toggle Callouts', () => cadToggle('callouts')],
        ['Toggle Axes', () => { state.showAxes = !state.showAxes; document.getElementById('chk-axes').checked = state.showAxes; rebuildScene(); }],
      ],
      camera: [
        ['Zoom Extents', () => zoomExtents()],
        ['Orbit', () => setTool('orbit')],
        ['Pan', () => setTool('pan')],
      ],
      draw: [
        ['Line', () => setTool('line')],
        ['Rectangle', () => setTool('rect')],
        ['Circle', () => setTool('circle')],
        ['Wall (W)', () => setTool('wall')],
        ['Window (I)', () => setTool('window')],
        ['Door (D)', () => setTool('door')],
        ['Gable Roof (G)', () => { roofStyle = 'gable'; setTool('roof'); }],
        ['Hip Roof', () => { roofStyle = 'hip'; setTool('roof'); say('Hip roof: click a building, or two corners on the ground / a wall top.'); }],
        ['Shed Roof', () => { roofStyle = 'shed'; setTool('roof'); say('Shed roof: click a building, or two corners on the ground / a wall top.'); }],
      ],
      tools: [
        ['Push/Pull', () => setTool('push')],
        ['Move', () => setTool('move')],
        ['Paint Bucket', () => setTool('paint')],
      ],
      window: [
        ['Toggle Default Tray', () => document.getElementById('tray').classList.toggle('hidden')],
      ],
      extensions: [
        ['Load Construction Site', () => { state.objects = buildConstructionSite(); pushHistory(); rebuildScene(); }],
        ['Load Mansard Palace', () => { state.objects = buildSamplePalace(); pushHistory(); rebuildScene(); }],
        ['Add Excavator', () => document.getElementById('ext-add-excavator').click()],
      ],
      help: [
        ['Shortcuts: R Rectangle, W Wall, I Window, D Door, G Roof (press again to cycle style), P Push/Pull, B Paint, Ctrl+Z Undo', () => {}],
      ],
      render: [
        ['Open Render Studio...', () => openRenderModal()],
        ['Render Current View (Photorealistic)', () => { openRenderModal(); runRender(); }],
        ['Download Viewport PNG', () => {
          renderer.render(scene, camera);
          const a = document.createElement('a');
          a.href = renderer.domElement.toDataURL('image/png');
          a.download = 'acacia_viewport.png';
          a.click();
        }],
      ],
    };

    const renderModal = document.getElementById('render-modal');
    const renderOutput = document.getElementById('render-output');
    const renderPlaceholder = document.getElementById('render-placeholder');
    const renderStatus = document.getElementById('render-status');
    const renderDownload = document.getElementById('render-download');
    const openRenderModal = () => {
      renderModal.classList.remove('hidden');
      renderModal.classList.add('flex');
    };
    document.getElementById('render-close').onclick = () => {
      renderModal.classList.add('hidden');
      renderModal.classList.remove('flex');
    };
    async function runRender() {
      const promptText = document.getElementById('render-prompt').value.trim();
      const renderBtn = document.getElementById('render-go');
      renderBtn.disabled = true;
      renderStatus.textContent = 'Capturing 3D viewport and generating photorealistic image...';
      renderStatus.classList.remove('hidden');
      renderPlaceholder.classList.add('hidden');
      renderOutput.classList.add('hidden');
      renderDownload.classList.add('hidden');
      try {
        renderer.render(scene, camera);
        const base64Data = renderer.domElement.toDataURL('image/png').split(',')[1];
        const apiKey = "";
        const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.1-flash-image:generateContent?key=${apiKey}`;
        const payload = {
          contents: [{
            role: 'user',
            parts: [
              { text: `Real architectural photograph: ${promptText}. Match the camera framing and main massing of this 3D viewport screenshot.` },
              { inlineData: { mimeType: 'image/png', data: base64Data } }
            ]
          }],
          generationConfig: { responseModalities: ['IMAGE'] }
        };

        let result = null;
        let delay = 1000;
        for (let attempt = 0; attempt < 3; attempt++) {
          const res = await fetch(apiUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });
          if (res.ok) {
            result = await res.json();
            break;
          }
          if (res.status !== 429 && res.status < 500) {
            throw new Error(`HTTP ${res.status}`);
          }
          await new Promise(r => setTimeout(r, delay));
          delay *= 2;
        }

        const part = result?.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
        if (part) {
          const src = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          renderOutput.src = src;
          renderOutput.classList.remove('hidden');
          renderDownload.href = src;
          renderDownload.classList.remove('hidden');
          renderStatus.classList.add('hidden');
        } else {
          renderStatus.textContent = 'No image was returned. Try a shorter prompt or click Render View again.';
        }
      } catch (err) {
        renderStatus.textContent = 'Render request failed. Please try again.';
      } finally {
        renderBtn.disabled = false;
      }
    }
    document.getElementById('render-go').onclick = runRender;
    document.getElementById('ext-add-cabin').onclick = () => {
      state.objects.push({ id: uid(), name: 'Site Cabin', kind: 'box', x: 8, y: 1.1, z: 6, w: 3.0, h: 2.2, d: 2.0, matId: 'Color_000', layerId: state.activeLayerId });
      pushHistory();
      rebuildScene();
    };

    document.querySelectorAll('.style-card').forEach(card => {
      card.onclick = () => {
        document.querySelectorAll('.style-card').forEach(c => c.className = 'style-card border border-slate-400 bg-white p-1 text-[10px] hover:border-blue-500 rounded-sm');
        card.className = 'style-card border-2 border-blue-600 bg-white p-1 text-[10px] rounded-sm';
        const mode = card.dataset.style;
        if (typeof applyVisualStyle === 'function') { applyVisualStyle(mode === 'default' ? 'cad' : mode === 'noedges' ? 'shaded' : 'hidden'); return; }
        if (mode === 'default') {
          state.hiddenLine = false;
          state.showEdges = true;
          document.getElementById('style-active-name').textContent = 'Default';
          document.getElementById('style-active-desc').textContent = 'Shaded with textures and crisp black edges.';
        } else if (mode === 'noedges') {
          state.hiddenLine = false;
          state.showEdges = false;
          document.getElementById('style-active-name').textContent = 'Remove Edges';
          document.getElementById('style-active-desc').textContent = 'Default colors, shaded with textures. White background.';
        } else {
          state.hiddenLine = true;
          state.showEdges = true;
          document.getElementById('style-active-name').textContent = 'Hidden Line';
          document.getElementById('style-active-desc').textContent = 'Clean white hidden-line architectural view.';
        }
        document.getElementById('chk-edges').checked = state.showEdges;
        rebuildScene();
      };
    });

    document.getElementById('tray-tab-default').onclick = () => { document.getElementById('tray-title').textContent = 'Default Tray'; };
    document.getElementById('tray-tab-jay').onclick = () => { document.getElementById('tray-title').textContent = 'JAY'; };

    // Build sample mansard palace referenced by File & Extensions menus
    function buildSamplePalace() {
      const objs = [];
      const addBox = (name, x, y, z, w, h, d, matId, layerId = 'Layer0') => {
        objs.push({ id: uid(), name, kind: 'box', x, y, z, w, h, d, matId, layerId });
      };
      addBox('Plaza Base', 0, -0.2, 0, 26, 0.4, 22, 'stone_gray', 'Layer0');
      addBox('Palace Main Body', 0, 2.6, 0, 14, 5.2, 9, 'Color_000', 'FACADE 3');
      addBox('Mansard Roof', 0, 6.4, 0, 14.6, 2.6, 9.6, 'roof_slate', 'FACADE 4');
      addBox('Central Pavilion', 0, 4.2, 4.8, 4.8, 8.2, 2.2, 'brick_red', 'FACADE 3');
      addBox('Spire Base', 0, 8.4, 4.8, 1.4, 1.6, 1.4, 'roof_slate', 'FACADE 4');
      addBox('Spire Needle', 0, 10.6, 4.8, 0.35, 3.2, 0.35, 'dark_facade', 'FACADE 4');
      for (const x of [-5.2, -2.6, 2.6, 5.2]) {
        addBox('Pilaster', x, 2.6, 4.65, 0.55, 5.2, 0.4, 'stone_gray', 'FACADE 3');
      }
      return objs;
    }

    // Top menu dropdown handling
    document.querySelectorAll('#menu-bar .menu-item').forEach(item => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        const key = item.dataset.menu;
        const entries = MENUS[key];
        if (!entries) return;
        dropdown.innerHTML = '';
        entries.forEach(([label, fn]) => {
          const row = document.createElement('div');
          row.className = 'dropdown-item';
          row.textContent = label;
          row.onclick = () => {
            dropdown.classList.add('hidden');
            fn();
          };
          dropdown.appendChild(row);
        });
        const rect = item.getBoundingClientRect();
        dropdown.style.left = `${rect.left}px`;
        dropdown.style.top = `${rect.bottom}px`;
        dropdown.classList.remove('hidden');
      });
    });
    window.addEventListener('click', () => dropdown.classList.add('hidden'));

    // Window controls
    document.getElementById('win-min').onclick = () => document.getElementById('tray').classList.toggle('hidden');
    document.getElementById('win-max').onclick = () => {
      if (!document.fullscreenElement) studioRoot.requestFullscreen?.().catch(() => {});
      else document.exitFullscreen?.().catch(() => {});
    };
    document.getElementById('win-reset').onclick = () => {
      if (viewMode === '2d') { orthoCam.zoom = 1; orthoCam.updateProjectionMatrix(); controls.target.set(0, 0, 0); orthoCam.position.set(0, 150, 0.001); controls.update(); return; }
      camera.position.set(...SCENES_CAM[3].pos);
      controls.target.set(...SCENES_CAM[3].target);
      controls.update();
    };

    // Ribbon actions
    document.getElementById('rb-new').onclick = () => { state.objects = []; selectedId = null; pushHistory(); rebuildScene(); };
    document.getElementById('rb-sample').onclick = () => { state.objects = buildSamplePalace(); selectedId = null; pushHistory(); rebuildScene(); };
    document.getElementById('rb-save').onclick = () => {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      document.getElementById('status-prompt').textContent = 'Model saved to browser storage.';
    };
    document.getElementById('rb-undo').onclick = undo;
    document.getElementById('rb-redo').onclick = redo;
    document.getElementById('rb-erase').onclick = () => setTool('erase');
    document.getElementById('rb-style-shaded').onclick = () => {
      state.hiddenLine = false;
      document.getElementById('rb-style-shaded').classList.add('active');
      document.getElementById('rb-style-hidden').classList.remove('active');
      rebuildScene();
    };
    document.getElementById('rb-style-hidden').onclick = () => {
      state.hiddenLine = true;
      document.getElementById('rb-style-hidden').classList.add('active');
      document.getElementById('rb-style-shaded').classList.remove('active');
      rebuildScene();
    };
    document.getElementById('rb-shadows').onclick = () => {
      state.shadows = !state.shadows;
      document.getElementById('rb-shadows').classList.toggle('active', state.shadows);
      rebuildScene();
    };
    document.getElementById('ribbon-layer-select').onchange = (e) => {
      state.activeLayerId = e.target.value;
      renderLayers();
      updateEntityInfo();
    };
    document.getElementById('rb-extents').onclick = () => document.getElementById('win-reset').click();
    document.getElementById('left-extents').onclick = () => document.getElementById('win-reset').click();

    // Tool palette bindings (ribbon + left palette)
    document.querySelectorAll('.r-tool, .tool-big').forEach(btn => {
      btn.onclick = () => setTool(btn.dataset.tool);
    });

    // Scene tabs
    function bindSceneTabs() {
      document.querySelectorAll('#scene-tabs .scene-tab[data-scene]').forEach(tab => {
        tab.onclick = () => {
          document.querySelectorAll('#scene-tabs .scene-tab[data-scene]').forEach(t => t.classList.remove('active'));
          tab.classList.add('active');
          const idx = Number(tab.dataset.scene) || 0;
          const cam = SCENES_CAM[idx % SCENES_CAM.length];
          goto3d();
          placeCam(cam);
          controls.update();
          document.getElementById('status-prompt').textContent = `Switched to scene: ${tab.textContent}`;
        };
      });
    }
    bindSceneTabs();
    document.getElementById('btn-add-scene').onclick = () => {
      const tabsWrap = document.getElementById('scene-tabs');
      const addBtn = document.getElementById('btn-add-scene');
      const idx = tabsWrap.querySelectorAll('.scene-tab[data-scene]').length;
      goto3d();
      SCENES_CAM.push(camToBase());
      const tab = document.createElement('div');
      tab.className = 'scene-tab';
      tab.dataset.scene = String(idx);
      tab.textContent = `Scene ${idx + 1}`;
      tabsWrap.insertBefore(tab, addBtn);
      bindSceneTabs();
      tab.click();
    };

    // Tray accordions & controls
    document.querySelectorAll('.tray-header').forEach(hdr => {
      hdr.onclick = () => {
        const body = document.getElementById(`acc-${hdr.dataset.acc}`);
        if (!body) return;
        const collapsed = body.classList.toggle('collapsed');
        const span = hdr.querySelector('span');
        if (span) span.textContent = span.textContent.replace(collapsed ? '▾' : '▸', collapsed ? '▸' : '▾');
      };
    });
    document.getElementById('tray-close').onclick = () => document.getElementById('tray').classList.add('hidden');
    document.getElementById('mat-category').onchange = renderMaterials;
    document.getElementById('chk-edges').onchange = (e) => { state.showEdges = e.target.checked; rebuildScene(); };
    document.getElementById('chk-axes').onchange = (e) => { state.showAxes = e.target.checked; rebuildScene(); };
    document.getElementById('chk-grid').onchange = (e) => { state.showGrid = e.target.checked; rebuildScene(); };

    // Components & Extensions buttons
    document.getElementById('btn-insert-column').onclick = () => {
      state.objects.push({ id: uid(), name: 'Classical Pilaster', kind: 'box', x: 0, y: 2.0, z: 4, w: 0.7, h: 4.0, d: 0.7, matId: 'stone_gray', layerId: state.activeLayerId });
      pushHistory(); rebuildScene();
    };
    document.getElementById('btn-insert-dormer').onclick = () => {
      state.objects.push({ id: uid(), name: 'Mansard Dormer', kind: 'box', x: 2.5, y: 6.8, z: 4, w: 1.6, h: 1.6, d: 1.4, matId: 'Color_000', layerId: state.activeLayerId });
      pushHistory(); rebuildScene();
    };
    document.getElementById('ext-add-excavator').onclick = () => {
      state.objects.push({ id: uid(), name: 'Excavator Cab', kind: 'box', x: 0, y: 0.6, z: 0, w: 1.3, h: 0.9, d: 1.1, matId: 'excavator_yellow', layerId: state.activeLayerId });
      pushHistory(); rebuildScene();
    };
    document.getElementById('ext-add-truck').onclick = () => {
      state.objects.push({ id: uid(), name: 'Dump Truck', kind: 'box', x: -3, y: 0.5, z: 5, w: 1.8, h: 1.0, d: 1.1, matId: 'stone_gray', layerId: state.activeLayerId });
      pushHistory(); rebuildScene();
    };
    document.getElementById('ext-add-car').onclick = () => {
      state.objects.push({ id: uid(), name: 'Traffic Car', kind: 'box', x: 4, y: 0.35, z: 12.5, w: 1.6, h: 0.6, d: 0.85, matId: 'steel_red', layerId: state.activeLayerId });
      pushHistory(); rebuildScene();
    };
    document.getElementById('ext-load-palace').onclick = () => {
      state.objects = buildSamplePalace(); selectedId = null; pushHistory(); rebuildScene();
    };
    document.getElementById('ext-load-site').onclick = () => {
      state.objects = buildConstructionSite(); selectedId = null; pushHistory(); rebuildScene();
    };

    document.getElementById('rb-export-obj').onclick = () => {
      const exporter = new OBJExporter();
      const result = exporter.parse(modelGroup);
      const blob = new Blob([result], { type: 'text/plain' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'acacia_model.obj';
      a.click();
      URL.revokeObjectURL(url);
    };

    const updateSun = (val) => {
      const h = parseFloat(val);
      const hh = Math.floor(h);
      const mm = Math.round((h - hh) * 60).toString().padStart(2, '0');
      const solarTimeEl = document.getElementById('solar-time');
      if (solarTimeEl) solarTimeEl.textContent = `${hh}:${mm}`;
      const shadowHourLbl = document.getElementById('shadow-hour-lbl');
      if (shadowHourLbl) shadowHourLbl.textContent = `${hh}:${mm}`;
      const angle = ((h - 6) / 14) * Math.PI;
      sun.position.set(Math.cos(angle) * 24, Math.max(4, Math.sin(angle) * 28), 14);
      updateSky();
    };
    const solarSlider = document.getElementById('solar-slider');
    if (solarSlider) solarSlider.oninput = (e) => updateSun(e.target.value);
    const shadowHour = document.getElementById('shadow-hour');
    if (shadowHour) shadowHour.oninput = (e) => updateSun(e.target.value);

    window.addEventListener('keydown', (e) => {
      if (studioHidden()) return;
      if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); return; }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if (e.key === '2' && !e.ctrlKey && !e.metaKey) { setViewMode('2d'); return; }
      if (e.key === '3' && !e.ctrlKey && !e.metaKey) { setViewMode('3d'); return; }
      if (e.key === 'Escape') { placeStart = null; lastDir = null; clearGhost(); say('Cancelled.'); return; }
      if (e.key.toLowerCase() === 'g' && currentTool === 'roof') { cycleRoofStyle(); return; }
      const map = { ' ': 'select', w: 'wall', i: 'window', d: 'door', g: 'roof', r: 'rect', p: 'push', l: 'line', c: 'circle', b: 'paint', m: 'move', e: 'erase', o: 'orbit', h: 'pan', z: 'zoom' };
      const t = map[e.key.toLowerCase()];
      if (t) setTool(t);
    });

    document.getElementById('btn-view-3d').onclick = () => setViewMode('3d');
    document.getElementById('btn-view-2d').onclick = () => setViewMode('2d');
    syncViewButtons();

    const btnReal = document.getElementById('btn-real');
    if (btnReal) btnReal.onclick = () => applyVisualStyle(state.visualStyle === 'realistic' ? 'cad' : 'realistic');
    updateSky();

    // Font picker inside the studio (mirrors the app-wide font list)
    const studioFont = document.getElementById('studio-font');
    function syncStudioFont() {
      const hostSel = document.getElementById('fontSelector');
      if (!studioFont || !hostSel) return;
      if (!studioFont.options.length) studioFont.innerHTML = hostSel.innerHTML;
      studioFont.value = hostSel.value;
    }
    if (studioFont) studioFont.onchange = () => {
      if (typeof window.applyFont === 'function') window.applyFont(studioFont.value, false);
      rebuildScene();
    };
    window.addEventListener('app:font', () => { syncStudioFont(); rebuildScene(); });
    window.addEventListener('studio:show', syncStudioFont);
    syncStudioFont();

    function resizeStudio() {
      const w = wrap.clientWidth;
      const h = Math.max(1, wrap.clientHeight);
      if (!w) return;
      perspCam.aspect = w / h;
      perspCam.updateProjectionMatrix();
      fitOrtho();
      renderer.setSize(w, h);
    }
    window.addEventListener('resize', resizeStudio);
    document.addEventListener('fullscreenchange', resizeStudio);
    // Fired by the host app whenever the 3D Studio view is shown
    window.addEventListener('studio:show', resizeStudio);

    // ================= Toolbar icon set (SketchUp-style, inline SVG) =================
    const TOOL_ICONS = {
      select: `<path d="M6 3l11 10-5 .8 3 5.7-2.4 1.2-3-5.7L6 17z" fill="#fff" stroke="#0f172a" stroke-width="1.5"/>`,
      erase: `<path d="M3.5 14.5l8-9a1.5 1.5 0 0 1 2.1-.1l5.4 4.8a1.5 1.5 0 0 1 .1 2.1L13 19.5H8.5z" fill="#f9a8d4" stroke="#9d174d" stroke-width="1.4"/><path d="M9 11l7 6.2" stroke="#9d174d" stroke-width="1.4"/><path d="M8.5 19.5H20" stroke="#0f172a" stroke-width="1.4"/>`,
      line: `<path d="M4 20l1.2-4.2L16.5 4.5l3 3L8.2 18.8z" fill="#fde047" stroke="#92400e" stroke-width="1.4"/><path d="M4 20l1.2-4.2 3 3z" fill="#0f172a"/><path d="M14.5 6.5l3 3" stroke="#92400e" stroke-width="1.2"/>`,
      freehand: `<path d="M3 16c2.5-9 5-8 6.5-2.5S14 18 16 11s3.5-4 5-2" stroke="#dc2626" stroke-width="2"/>`,
      rect: `<rect x="4" y="6.5" width="16" height="11" fill="#fecaca" stroke="#dc2626" stroke-width="1.8"/>`,
      circle: `<circle cx="12" cy="12" r="8" fill="#fecaca" stroke="#dc2626" stroke-width="1.8"/><circle cx="12" cy="12" r="1.3" fill="#dc2626"/>`,
      arc: `<path d="M3.5 18.5C5 8 15 4.5 20.5 8.5" stroke="#dc2626" stroke-width="2"/><circle cx="3.5" cy="18.5" r="1.6" fill="#0f172a"/><circle cx="20.5" cy="8.5" r="1.6" fill="#0f172a"/>`,
      polygon: `<path d="M12 3.5l7.5 4.3v8.4L12 20.5l-7.5-4.3V7.8z" fill="#fecaca" stroke="#dc2626" stroke-width="1.8"/>`,
      wall: `<rect x="3" y="5" width="18" height="14" fill="#fdba74" stroke="#9a3412" stroke-width="1.4"/><path d="M3 9.7h18M3 14.3h18M9 5v4.7M15 9.7v4.6M9 14.3V19" stroke="#9a3412" stroke-width="1.2"/>`,
      window: `<rect x="4" y="3.5" width="16" height="16" fill="#bae6fd" stroke="#0f172a" stroke-width="1.6"/><path d="M12 3.5v16M4 11.5h16" stroke="#0f172a" stroke-width="1.4"/><path d="M6.5 6.5l3 0M6.5 8.5l1.5 0" stroke="#fff" stroke-width="1.2"/><path d="M2.5 21h19" stroke="#0f172a" stroke-width="1.8"/>`,
      door: `<rect x="6" y="3" width="12" height="18" fill="#c08457" stroke="#5b3a1a" stroke-width="1.6"/><rect x="8.2" y="5.5" width="7.6" height="5" fill="none" stroke="#5b3a1a" stroke-width="1.1"/><circle cx="15" cy="14" r="1.1" fill="#fde047" stroke="#5b3a1a" stroke-width=".6"/><path d="M3 21h18" stroke="#0f172a" stroke-width="1.8"/>`,
      roof: `<path d="M5 12v8h14v-8" fill="#e2e8f0" stroke="#0f172a" stroke-width="1.5"/><path d="M2.5 12.5L12 4l9.5 8.5z" fill="#64748b" stroke="#0f172a" stroke-width="1.5"/><path d="M12 4v8.5" stroke="#0f172a" stroke-width="1"/>`,
      push: `<path d="M12 9l7 3.5L12 16l-7-3.5z" fill="#93c5fd" stroke="#1e3a8a" stroke-width="1.2"/><path d="M5 12.5v5L12 21v-5z" fill="#3b82f6" stroke="#1e3a8a" stroke-width="1.2"/><path d="M19 12.5v5L12 21v-5z" fill="#1d4ed8" stroke="#1e3a8a" stroke-width="1.2"/><path d="M12 8V1.8M8.8 5L12 1.8 15.2 5" stroke="#dc2626" stroke-width="2"/>`,
      move: `<path d="M12 2.5v19M2.5 12h19" stroke="#dc2626" stroke-width="1.8"/><path d="M9 5.5l3-3 3 3M9 18.5l3 3 3-3M5.5 9l-3 3 3 3M18.5 9l3 3-3 3" stroke="#dc2626" stroke-width="1.8"/>`,
      rotate: `<path d="M19 12a7 7 0 1 1-2.2-5.1" stroke="#dc2626" stroke-width="2"/><path d="M19.5 3.5v4.8h-4.8" stroke="#dc2626" stroke-width="2"/><circle cx="12" cy="12" r="1.6" fill="#0f172a"/>`,
      scale: `<rect x="3.5" y="9.5" width="10" height="11" fill="#fecaca" stroke="#dc2626" stroke-width="1.6"/><path d="M11 13l9-9M14.5 4H20v5.5" stroke="#0f172a" stroke-width="1.8"/>`,
      followme: `<path d="M4 17V10a4 4 0 0 1 4-4h8" stroke="#dc2626" stroke-width="2"/><path d="M13 2.5l4 3.5-4 3.5" stroke="#dc2626" stroke-width="2"/><rect x="2" y="17" width="5" height="4.5" fill="#fecaca" stroke="#0f172a" stroke-width="1.2"/>`,
      offset: `<rect x="3.5" y="3.5" width="17" height="17" stroke="#dc2626" stroke-width="1.8"/><rect x="8" y="8" width="8" height="8" stroke="#0f172a" stroke-width="1.6" fill="#fecaca"/>`,
      tape: `<path d="M3 17L16 4l4 4L7 21z" fill="#fde047" stroke="#92400e" stroke-width="1.5"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2" stroke="#92400e" stroke-width="1.4"/>`,
      dimension: `<path d="M3 7v10M21 7v10M3 12h18" stroke="#0f172a" stroke-width="1.6"/><path d="M6 9.5L3 12l3 2.5M18 9.5l3 2.5-3 2.5" stroke="#0f172a" stroke-width="1.6"/>`,
      text: `<rect x="3" y="6" width="18" height="12" rx="1" fill="#fff" stroke="#0f172a" stroke-width="1.4"/><text x="12" y="15.6" font-size="8.5" font-weight="700" text-anchor="middle" fill="#0f172a" stroke="none" font-family="Inter,sans-serif">A1</text>`,
      axes: `<path d="M12 12h9" stroke="#dc2626" stroke-width="2"/><path d="M12 12L4.5 17" stroke="#16a34a" stroke-width="2"/><path d="M12 12V3" stroke="#2563eb" stroke-width="2"/><circle cx="12" cy="12" r="1.6" fill="#0f172a"/>`,
      paint: `<path d="M5 10l7-7 8 8-7 8z" fill="#bfdbfe" stroke="#1e3a8a" stroke-width="1.5"/><path d="M5 10h15" stroke="#1e3a8a" stroke-width="1.2"/><path d="M19 15c1.5 2 2 3 2 4a2 2 0 0 1-4 0c0-1 .5-2 2-4z" fill="#2563eb" stroke="#1e3a8a" stroke-width=".8"/>`,
      orbit: `<circle cx="12" cy="12" r="3.2" fill="#bbf7d0" stroke="#166534" stroke-width="1.2"/><path d="M19.5 9A8 8 0 0 0 5 8" stroke="#16a34a" stroke-width="2"/><path d="M4.5 15A8 8 0 0 0 19 16" stroke="#dc2626" stroke-width="2"/><path d="M3 5.5L5 8.5l3-1.5M21 18.5L19 15.5l-3 1.5" stroke="#0f172a" stroke-width="1.4"/>`,
      pan: `<path d="M7 14V7.5A1.5 1.5 0 0 1 10 7.5V5A1.5 1.5 0 0 1 13 5V5.5A1.5 1.5 0 0 1 16 5.5V8.5A1.5 1.5 0 0 1 19 8.5V15C19 19 16.5 21.5 13 21.5H12C9.5 21.5 8 20 6.5 17.5L4 13.5C3.4 12.5 4.6 11.5 5.6 12.3L7 14Z" fill="#fde68a" stroke="#92400e" stroke-width="1.3"/>`,
      zoom: `<circle cx="10" cy="10" r="6" fill="#e0f2fe" stroke="#0f172a" stroke-width="1.8"/><path d="M14.5 14.5L21 21" stroke="#0f172a" stroke-width="2.6"/>`,
      walk: `<circle cx="12" cy="4.5" r="2" fill="#0f172a"/><path d="M12 7v7M12 9l-4 3M12 9l4 3M12 14l-3 7M12 14l3 7" stroke="#0f172a" stroke-width="1.8"/>`,
      section: `<path d="M3 15l9-5 9 5-9 5z" fill="#fde68a" fill-opacity=".8" stroke="#92400e" stroke-width="1.3"/><path d="M12 3v14" stroke="#dc2626" stroke-width="1.8"/>`,
    };
    function applyToolIcons() {
      document.querySelectorAll('[data-tool]').forEach(btn => {
        const ic = TOOL_ICONS[btn.dataset.tool];
        if (!ic) return;
        btn.innerHTML = `<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke-linecap="round" stroke-linejoin="round">${ic}</svg>`;
      });
    }
    applyToolIcons();

    // =====================================================================
    //  AutoCAD-style workspace: ViewCube, callouts, command line, visual styles
    // =====================================================================
    var cadReady = false;
    var cadLastTool = null;
    const CAD_FOV = 30;     // narrow lens = the near-isometric look of CAD views
    const STYLE_LABEL = { cad: 'Shaded with Edges', shaded: 'Shaded', realistic: 'Realistic', hidden: 'Hidden' };
    const STYLE_DESC = {
      cad: 'AutoCAD look: flat shaded solids with crisp dark edges on a navy grid.',
      shaded: 'Flat shaded solids, no edge lines.',
      realistic: 'Sky, reflections, textures and soft shadows.',
      hidden: 'Hidden-line view: white faces with black edges.',
    };
    const VIEW_PRESETS = {
      'SW Isometric': [-1, 1, 1], 'SE Isometric': [1, 1, 1], 'NE Isometric': [1, 1, -1], 'NW Isometric': [-1, 1, -1],
      'Top': [0, 1, 0.0001], 'Bottom': [0, -1, 0.0001], 'Front': [0, 0, 1], 'Back': [0, 0, -1], 'Left': [-1, 0, 0], 'Right': [1, 0, 0],
    };
    let curViewName = 'SW Isometric';
    let cadItems = [];
    const cadHidden = new Set();
    let cadFrameN = 0;
    let cadTweenState = null;
    let cadLastVM = '3d';
    const cadEls = {};
    const cmdLines = [];
    const _ray = new THREE.Raycaster();

    // ---- camera helpers (scene tabs were authored for a 45° lens) ----
    const fovK = () => Math.tan(45 * Math.PI / 360) / Math.tan(perspCam.fov * Math.PI / 360);
    function placeCam(cam) {
      const t = new THREE.Vector3(...cam.target);
      const p = new THREE.Vector3(...cam.pos).sub(t).multiplyScalar(fovK()).add(t);
      perspCam.position.copy(p);
      controls.target.copy(t);
      curViewName = 'Custom View';
      cadUpdateLabels();
    }
    function camToBase() {
      const t = controls.target.clone();
      const p = perspCam.position.clone().sub(t).divideScalar(fovK()).add(t);
      return { pos: [p.x, p.y, p.z], target: [t.x, t.y, t.z] };
    }
    function sceneBounds() {
      const box = new THREE.Box3();
      modelGroup.children.forEach(c => box.expandByObject(c));
      if (box.isEmpty()) box.set(new THREE.Vector3(-8, 0, -8), new THREE.Vector3(8, 6, 8));
      return box;
    }
    function startTween(pos, tgt, instant) {
      if (instant) { perspCam.position.copy(pos); controls.target.copy(tgt); controls.update(); cadTweenState = null; return; }
      const c0 = controls.target.clone();
      const o0 = perspCam.position.clone().sub(c0), o1 = pos.clone().sub(tgt);
      cadTweenState = { t0: performance.now(), dur: 480, c0, c1: tgt.clone(), l0: o0.length(), l1: o1.length(),
        n0: o0.clone().normalize(), n1: o1.clone().normalize() };
    }
    function cadTween() {
      const s = cadTweenState;
      if (!s) return;
      let k = Math.min(1, (performance.now() - s.t0) / s.dur);
      const e = 1 - Math.pow(1 - k, 3);
      const q = new THREE.Quaternion().setFromUnitVectors(s.n0, s.n1);
      const qk = new THREE.Quaternion().slerp(q, e);
      const dir = s.n0.clone().applyQuaternion(qk);
      const len = s.l0 + (s.l1 - s.l0) * e;
      const c = new THREE.Vector3().lerpVectors(s.c0, s.c1, e);
      perspCam.position.copy(c).addScaledVector(dir, len);
      controls.target.copy(c);
      if (k >= 1) cadTweenState = null;
    }
    function fitDistance() {
      const box = sceneBounds();
      const c = box.getCenter(new THREE.Vector3());
      const r = Math.max(box.getSize(new THREE.Vector3()).length() / 2, 5);
      return { c, dist: r / Math.sin(perspCam.fov * Math.PI / 360) };
    }
    function setViewPreset(name, instant) {
      const v = VIEW_PRESETS[name];
      if (!v) return false;
      if (viewMode === '2d') setViewMode('3d');
      curViewName = name;
      const { c, dist } = fitDistance();
      startTween(c.clone().addScaledVector(new THREE.Vector3(...v).normalize(), dist), c, instant);
      document.querySelectorAll('#scene-tabs .scene-tab[data-scene]').forEach(t => t.classList.remove('active'));
      cadUpdateLabels();
      return true;
    }
    function zoomExtents() {
      if (viewMode === '2d') {
        const c = sceneBounds().getCenter(new THREE.Vector3());
        controls.target.set(c.x, 0, c.z);
        orthoCam.position.set(c.x, 150, c.z + 0.001);
        orthoCam.zoom = 1; orthoCam.updateProjectionMatrix(); controls.update();
        return;
      }
      const { c, dist } = fitDistance();
      const dir = perspCam.position.clone().sub(controls.target).normalize();
      startTween(c.clone().addScaledVector(dir, dist), c, false);
    }

    // ---- visual styles ----
    function applyVisualStyle(name, silent) {
      if (!STYLE_LABEL[name]) return;
      state.visualStyle = name;
      state.hiddenLine = name === 'hidden';
      state.realistic = name === 'realistic';
      state.showEdges = name === 'cad' || name === 'hidden';
      state.showGrid = name !== 'realistic';
      rebuildScene();
      cadSyncUI();
      if (!silent) cmdLog(`Command: VISUALSTYLES  ${STYLE_LABEL[name].toUpperCase()}`);
    }
    function cadToggle(k) {
      if (k === 'callouts') state.showCallouts = !state.showCallouts;
      else if (k === 'cube') state.showCube = !state.showCube;
      else if (k === 'grid') state.showGrid = !state.showGrid;
      else if (k === 'edges') state.showEdges = !state.showEdges;
      else if (k === 'shadows') state.shadows = !state.shadows;
      else if (k === 'axes') state.showAxes = !state.showAxes;
      rebuildScene();
      cadSyncUI();
    }

    // ---- command line ----
    function cmdLog(t) {
      cmdLines.push(t);
      while (cmdLines.length > 40) cmdLines.shift();
      const h = document.getElementById('cmd-hist');
      if (!h) return;
      const last = cmdLines.slice(-2);
      h.children[0].textContent = last.length > 1 ? last[0] : '';
      h.children[1].textContent = last[last.length - 1] || '';
    }
    const CMD_TOOLS = { ORBIT: 'orbit', '3DORBIT': 'orbit', PAN: 'pan', LINE: 'line', L: 'line', RECT: 'rect', RECTANG: 'rect', REC: 'rect',
      CIRCLE: 'circle', C: 'circle', ARC: 'arc', POLYGON: 'polygon', WALL: 'wall', WINDOW: 'window', DOOR: 'door', ROOF: 'roof',
      PRESSPULL: 'push', PUSHPULL: 'push', EXTRUDE: 'push', MOVE: 'move', M: 'move', ROTATE: 'rotate', SCALE: 'scale', OFFSET: 'offset',
      ERASE: 'erase', E: 'erase', SELECT: 'select', MEASURE: 'tape', DIST: 'tape', DIMENSION: 'dimension', DIM: 'dimension', TEXT: 'text',
      PAINT: 'paint', WALK: 'walk', SECTION: 'section' };
    function runCommand(raw) {
      const txt = raw.trim();
      if (!txt) return;
      cmdLog('Command: ' + txt);
      const parts = txt.toUpperCase().split(/\s+/);
      const c = parts[0], a = parts.slice(1).join(' ');
      if (CMD_TOOLS[c]) { setTool(CMD_TOOLS[c]); return; }
      switch (c) {
        case 'ZOOM': case 'Z':
          if (!a || ['E', 'EXTENTS', 'A', 'ALL'].includes(a)) zoomExtents(); else cmdLog('ZOOM: use  ZOOM E  to zoom to extents.');
          break;
        case 'REGEN': case 'RE': rebuildScene(); cmdLog('Regenerating model.'); break;
        case 'UNDO': case 'U': undo(); break;
        case 'REDO': redo(); break;
        case 'RENDER': openRenderModal(); break;
        case 'ITEMS': case 'LIBRARY': case 'INSERT': itemsToggle(true); break;
        case 'PLANS': case 'PLOT': peOpen('sheet'); break;
        case 'ESTIMATE': case 'COST': case 'QTO': peOpen('est'); break;
        case 'PLAN': setViewMode('2d'); break;
        case '3D': setViewMode('3d'); break;
        case 'GRID': cadToggle('grid'); break;
        case 'LEADER': case 'CALLOUTS': cadToggle('callouts'); break;
        case 'VISUALSTYLES': case 'VSCURRENT': {
          const m = { '': null, 'SHADED WITH EDGES': 'cad', EDGES: 'cad', CAD: 'cad', SHADED: 'shaded', REALISTIC: 'realistic', HIDDEN: 'hidden' }[a];
          if (m) applyVisualStyle(m, true); else cmdLog('VISUALSTYLES options: SHADED WITH EDGES, SHADED, REALISTIC, HIDDEN');
          break;
        }
        case 'VIEW': case 'VIEWPRESET': {
          const key = Object.keys(VIEW_PRESETS).find(k => k.toUpperCase() === a || k.toUpperCase().startsWith(a + ' ') || (a.length === 2 && k.toUpperCase().startsWith(a + ' ')));
          if (a && key) setViewPreset(key); else cmdLog('VIEW options: SW, SE, NE, NW, TOP, BOTTOM, FRONT, BACK, LEFT, RIGHT');
          break;
        }
        case 'HELP': case '?':
          cmdLog('Commands: 3DORBIT PAN ZOOM E · WALL WINDOW DOOR ROOF · LINE RECT CIRCLE · PRESSPULL MOVE ERASE · VISUALSTYLES · VIEW SW · ITEMS · PLANS · ESTIMATE · RENDER · UNDO');
          break;
        default: cmdLog(`Unknown command "${c}". Type HELP for a list.`);
      }
    }
    function cadToolChanged(t) {
      if (!cadReady) return;
      if (t !== cadLastTool) {
        cadLastTool = t;
        const nm = { orbit: '3DORBIT', push: 'PRESSPULL', rect: 'RECTANG', tape: 'MEASUREGEOM' }[t] || t.toUpperCase();
        cmdLog('Command: _' + nm);
      }
      document.querySelectorAll('#cad-nav button[data-nav]').forEach(b => b.classList.toggle('active', b.dataset.nav === t));
    }

    // ---- callouts (leader labels like the AutoCAD reference) ----
    function cadSceneChanged() {
      if (!cadReady) return;
      const layerVis = Object.fromEntries(state.layers.map(l => [l.id, l.visible]));
      const by = new Map();
      for (const o of state.objects) {
        if (o.kind === 'line' || o.kind === 'text' || o.x == null) continue;
        if (layerVis[o.layerId] === false) continue;
        const key = String(o.name || o.kind).replace(/\s*\d+$/, '').trim().toUpperCase();
        const vol = (o.w || 0.3) * (o.h || 0.3) * (o.d || 0.3);
        const pri = ['window', 'door', 'roof', 'wall'].includes(o.kind) ? 1e6 + vol : vol;
        const ay = (o.kind === 'window' || o.kind === 'door') ? o.y : (o.kind === 'roof' ? o.y + 0.8 : o.y + (o.h || 0) / 2);
        const cur = by.get(key);
        if (!cur || pri > cur.pri) by.set(key, { label: key, anchor: new THREE.Vector3(o.x, ay, o.z), pri });
      }
      cadItems = [...by.values()].sort((a, b) => b.pri - a.pri).slice(0, 9);
      cadFrameN = 0;
    }
    function wrapLabel(t) {
      if (t.length <= 13 || !t.includes(' ')) return [t];
      const w = t.split(' ');
      let best = 1, diff = 1e9;
      for (let i = 1; i < w.length; i++) {
        const d = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length);
        if (d < diff) { diff = d; best = i; }
      }
      return [w.slice(0, best).join(' '), w.slice(best).join(' ')];
    }
    function recomputeOcclusion() {
      cadHidden.clear();
      if (viewMode !== '3d') return;
      const cp = camera.position;
      for (const it of cadItems) {
        const d = it.anchor.clone().sub(cp);
        const dist = d.length();
        _ray.set(cp, d.normalize());
        _ray.far = dist;
        const hits = _ray.intersectObjects(modelGroup.children, true).filter(h => h.object.isMesh);
        if (hits.length && hits[0].distance < dist - 0.45) cadHidden.add(it.label);
      }
    }
    const TXT_ATTR = 'font-family="Inter,Arial,sans-serif" font-size="13" font-weight="700" fill="#ffffff" stroke="#141a24" stroke-width="3" stroke-linejoin="round" paint-order="stroke" letter-spacing="0.4"';
    function calloutsSVG(W, H) {
      if (cadFrameN % 20 === 0) recomputeOcclusion();
      const pts = [];
      for (const it of cadItems) {
        if (cadHidden.has(it.label)) continue;
        const v = it.anchor.clone().project(camera);
        if (v.z > 1 || v.z < -1) continue;
        const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H;
        if (x < 8 || x > W - 8 || y < 8 || y > H - 8) continue;
        pts.push({ it, x, y, lines: wrapLabel(it.label) });
      }
      const left = pts.filter(p => p.x < W / 2).sort((a, b) => a.y - b.y);
      const right = pts.filter(p => p.x >= W / 2).sort((a, b) => a.y - b.y);
      const place = (arr, minY) => {
        let y0 = minY;
        for (const p of arr) { p.ly = Math.max(p.y, y0); y0 = p.ly + p.lines.length * 15 + 20; }
        let lim = H - 40;
        for (let i = arr.length - 1; i >= 0; i--) { arr[i].ly = Math.min(arr[i].ly, lim); lim = arr[i].ly - arr[i].lines.length * 15 - 20; }
      };
      place(left, 44); place(right, 150);
      let out = '<defs><marker id="cadarr" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="9" markerHeight="9" orient="auto"><path d="M0,1 L10,5 L0,9 z" fill="#ffffff"/></marker></defs>';
      const draw = (p, isLeft) => {
        const tw = Math.max(...p.lines.map(l => l.length)) * 8.6;
        const tx = isLeft ? 20 : W - 74;
        const anchor = isLeft ? 'start' : 'end';
        const sx = isLeft ? tx + tw + 8 : tx - tw - 8;
        out += `<line x1="${sx}" y1="${p.ly}" x2="${p.x}" y2="${p.y}" stroke="#141a24" stroke-opacity=".55" stroke-width="3.2"/>`;
        out += `<line x1="${sx}" y1="${p.ly}" x2="${p.x}" y2="${p.y}" stroke="#ffffff" stroke-width="1.3" marker-end="url(#cadarr)"/>`;
        p.lines.forEach((l, i) => {
          const ty = p.ly + 4.5 + (i - (p.lines.length - 1) / 2) * 15;
          out += `<text x="${tx}" y="${ty}" text-anchor="${anchor}" ${TXT_ATTR}>${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;
        });
      };
      left.forEach(p => draw(p, true));
      right.forEach(p => draw(p, false));
      return out;
    }
    function updateCallouts() {
      const svg = cadEls.callouts;
      if (!svg) return;
      if (!state.showCallouts || viewMode !== '3d' || !cadItems.length) {
        if (svg.dataset.empty !== '1') { svg.innerHTML = ''; svg.dataset.empty = '1'; }
        return;
      }
      svg.dataset.empty = '0';
      svg.innerHTML = calloutsSVG(wrap.clientWidth, wrap.clientHeight);
    }

    // ---- ViewCube + UCS icon ----
    function updateCube() {
      if (!cadEls.vcube || !state.showCube || viewMode !== '3d') return;
      const m = camera.matrixWorldInverse.elements;
      cadEls.vcube.style.transform = `matrix3d(${m[0]},${-m[1]},${m[2]},0,${-m[4]},${m[5]},${-m[6]},0,${m[8]},${-m[9]},${m[10]},0,0,0,0,1)`;
    }
    function updateUcs() {
      const svg = cadEls.ucs;
      if (!svg) return;
      const e = camera.matrixWorldInverse.elements;
      const proj = (x, y, z) => [e[0] * x + e[4] * y + e[8] * z, -(e[1] * x + e[5] * y + e[9] * z)];
      const ax = [['X', [1, 0, 0], '#ef4444'], ['Y', [0, 0, -1], '#22c55e'], ['Z', [0, 1, 0], '#3b82f6']];
      const cx = 30, cy = 58, L = 34;
      let out = '';
      for (const [n, v, col] of ax) {
        const [px, py] = proj(...v);
        const x2 = cx + px * L, y2 = cy + py * L;
        out += `<line x1="${cx}" y1="${cy}" x2="${x2}" y2="${y2}" stroke="${col}" stroke-width="2.2" stroke-linecap="round"/>`;
        out += `<text x="${x2 + px * 8 - 4}" y="${y2 + py * 8 + 4}" fill="${col}" font-size="11" font-weight="700" font-family="Inter,Arial,sans-serif">${n}</text>`;
      }
      svg.innerHTML = out;
    }

    // ---- labels, toggles, UI sync ----
    function cadUpdateLabels() {
      const l = document.getElementById('cad-vlabel');
      if (!l) return;
      const view = viewMode === '2d' ? 'Top' : curViewName;
      const sty = viewMode === '2d' ? '2D Plan' : STYLE_LABEL[state.visualStyle];
      l.querySelector('[data-m=view]').textContent = `[${view}]`;
      l.querySelector('[data-m=style]').textContent = `[${sty}]`;
      const vs = document.getElementById('cad-view-select');
      if (vs) vs.value = VIEW_PRESETS[curViewName] ? curViewName : 'Custom View';
    }
    function cadSyncUI() {
      cadUpdateLabels();
      const ss = document.getElementById('cad-style-select'); if (ss) ss.value = state.visualStyle;
      document.querySelectorAll('#cad-row [data-cad]').forEach(b => {
        b.classList.toggle('on', b.dataset.cad === 'callouts' ? state.showCallouts : state.showCube);
      });
      const tg = { grid: state.showGrid, edges: state.showEdges, shadows: state.shadows, axes: state.showAxes, callouts: state.showCallouts, model: true };
      document.querySelectorAll('#cad-toggles [data-tg]').forEach(b => b.classList.toggle('on', !!tg[b.dataset.tg]));
      document.querySelectorAll('#cad-layout-tabs [data-lay]').forEach(b => {
        b.classList.toggle('active', (b.dataset.lay === 'model') === (viewMode === '3d') && b.dataset.lay !== 'layout2');
      });
      if (cadEls.cubeWrap) cadEls.cubeWrap.style.display = (state.showCube && viewMode === '3d') ? '' : 'none';
      const cmap = { default: 'cad', noedges: 'shaded', hidden: 'hidden' };
      document.querySelectorAll('.style-card').forEach(c => {
        const on = cmap[c.dataset.style] === state.visualStyle;
        c.className = on ? 'style-card border-2 border-blue-600 bg-white p-1 text-[10px] rounded-sm'
                         : 'style-card border border-slate-400 bg-white p-1 text-[10px] hover:border-blue-500 rounded-sm';
      });
      const an = document.getElementById('style-active-name'), ad = document.getElementById('style-active-desc');
      if (an) an.textContent = STYLE_LABEL[state.visualStyle];
      if (ad) ad.textContent = STYLE_DESC[state.visualStyle];
      const ce = document.getElementById('chk-edges'), cg = document.getElementById('chk-grid'), ca = document.getElementById('chk-axes');
      if (ce) ce.checked = state.showEdges; if (cg) cg.checked = state.showGrid; if (ca) ca.checked = state.showAxes;
      syncViewButtons();
    }
    function cadFrame() {
      if (!cadReady) return;
      cadFrameN++;
      if (viewMode !== cadLastVM) { cadLastVM = viewMode; cadSyncUI(); }
      updateCube();
      updateUcs();
      updateCallouts();
    }
    function cadPopup(items, anchorEl) {
      dropdown.innerHTML = '';
      items.forEach(([label, fn]) => {
        const row = document.createElement('div');
        row.className = 'dropdown-item';
        row.textContent = label;
        row.onclick = () => { fn(); dropdown.classList.add('hidden'); };
        dropdown.appendChild(row);
      });
      const r = anchorEl.getBoundingClientRect();
      dropdown.style.left = `${r.left}px`;
      dropdown.style.top = `${r.bottom + 2}px`;
      dropdown.classList.remove('hidden');
    }
    const TAB_ROWS = {
      Home: ['rrow-1', 'rrow-2', 'rrow-cad'], Solid: ['rrow-2'], Surface: ['rrow-2'], Mesh: ['rrow-2'],
      Visualize: ['rrow-1', 'rrow-cad'], Annotate: ['rrow-2', 'rrow-cad'], View: ['rrow-1', 'rrow-cad'], Manage: ['rrow-1'],
    };
    function setRibbonTab(name) {
      document.querySelectorAll('#cad-tabs .rtab').forEach(t => t.classList.toggle('active', t.dataset.rtab === name));
      ['rrow-1', 'rrow-2', 'rrow-cad'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.style.display = TAB_ROWS[name].includes(id) ? '' : 'none';
      });
    }
    function saveViewportPNG() {
      renderer.render(scene, camera);
      const src = renderer.domElement;
      const out = document.createElement('canvas');
      out.width = src.width; out.height = src.height;
      const ctx = out.getContext('2d');
      ctx.drawImage(src, 0, 0);
      const finish = () => { const a = document.createElement('a'); a.href = out.toDataURL('image/png'); a.download = 'archstudio_view.png'; a.click(); };
      if (!state.showCallouts || viewMode !== '3d') { finish(); return; }
      const W = wrap.clientWidth, H = wrap.clientHeight;
      const svgStr = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${calloutsSVG(W, H)}</svg>`;
      const img = new Image();
      img.onload = () => { ctx.drawImage(img, 0, 0, out.width, out.height); finish(); };
      img.onerror = finish;
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgStr);
    }

    function cadInit() {
      perspCam.fov = CAD_FOV;
      perspCam.updateProjectionMatrix();

      // overlay on the viewport
      const ov = document.createElement('div');
      ov.id = 'cad-overlay';
      const navIcons = {
        orbit: '<circle cx="12" cy="12" r="2.6"/><path d="M20.5 11A8.5 8.5 0 0 0 5 7.2M3.5 13A8.5 8.5 0 0 0 19 16.8"/><path d="M4 3.5v4h4M20 20.5v-4h-4"/>',
        pan: '<path d="M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"/>',
        zoom: '<circle cx="10" cy="10" r="6"/><path d="M15 15l6 6"/>',
        extents: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/><rect x="9" y="9" width="6" height="6"/>',
      };
      const navBtn = (k, title) => `<button data-nav="${k}" title="${title}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${navIcons[k]}</svg></button>`;
      ov.innerHTML = `
        <div id="cad-vlabel"><span class="cv-b" data-m="min">[−]</span><span class="cv-b" data-m="view">[SW Isometric]</span><span class="cv-b" data-m="style">[Shaded with Edges]</span></div>
        <svg id="cad-callouts" xmlns="http://www.w3.org/2000/svg"></svg>
        <svg id="cad-ucs" xmlns="http://www.w3.org/2000/svg" style="left:12px;top:auto;bottom:12px;width:90px;height:76px"></svg>
        <div id="vcube-wrap" title="ViewCube — click a face to look from that side">
          <div id="vcube-scene"><div id="vcube">
            <div class="vf" data-v="front">FRONT</div><div class="vf" data-v="back">BACK</div>
            <div class="vf" data-v="right">RIGHT</div><div class="vf" data-v="left">LEFT</div>
            <div class="vf" data-v="top">TOP</div><div class="vf" data-v="bottom">BOTTOM</div>
          </div></div>
          <div id="vcube-wcs" title="Return to SW Isometric">WCS ▾</div>
        </div>
        <div id="cad-nav">${navBtn('orbit', 'Orbit (O)')}${navBtn('pan', 'Pan (H)')}${navBtn('zoom', 'Zoom (Z)')}${navBtn('extents', 'Zoom Extents')}</div>`;
      wrap.appendChild(ov);
      cadEls.callouts = ov.querySelector('#cad-callouts');
      cadEls.ucs = ov.querySelector('#cad-ucs');
      cadEls.vcube = ov.querySelector('#vcube');
      cadEls.cubeWrap = ov.querySelector('#vcube-wrap');

      ov.querySelectorAll('.vf').forEach(f => f.addEventListener('click', () => {
        setViewPreset({ front: 'Front', back: 'Back', left: 'Left', right: 'Right', top: 'Top', bottom: 'Bottom' }[f.dataset.v]);
      }));
      ov.querySelector('#vcube-wcs').onclick = () => setViewPreset('SW Isometric');
      ov.querySelectorAll('#cad-nav button').forEach(b => b.addEventListener('click', () => {
        if (b.dataset.nav === 'extents') zoomExtents(); else setTool(b.dataset.nav);
      }));
      const vl = ov.querySelector('#cad-vlabel');
      vl.querySelector('[data-m=min]').onclick = (e) => {
        e.stopPropagation();
        cadPopup([['Maximize viewport', () => document.getElementById('win-max').click()], ['Zoom Extents', zoomExtents], ['Toggle ViewCube', () => cadToggle('cube')]], e.target);
      };
      vl.querySelector('[data-m=view]').onclick = (e) => {
        e.stopPropagation();
        cadPopup([...Object.keys(VIEW_PRESETS).map(k => [k, () => setViewPreset(k)]), ['Plan (2D)', () => setViewMode('2d')]], e.target);
      };
      vl.querySelector('[data-m=style]').onclick = (e) => {
        e.stopPropagation();
        cadPopup(Object.keys(STYLE_LABEL).map(k => [STYLE_LABEL[k], () => applyVisualStyle(k)]), e.target);
      };
      controls.addEventListener('start', () => { if (!cadTweenState && curViewName !== 'Custom View') { curViewName = 'Custom View'; cadUpdateLabels(); } });

      // ribbon tabs + custom row
      document.querySelectorAll('#cad-tabs .rtab').forEach(t => t.addEventListener('click', () => setRibbonTab(t.dataset.rtab)));
      setRibbonTab('Home');
      const vs = document.getElementById('cad-view-select');
      vs.innerHTML = Object.keys(VIEW_PRESETS).map(k => `<option>${k}</option>`).join('') + '<option>Custom View</option>';
      vs.onchange = () => { if (VIEW_PRESETS[vs.value]) setViewPreset(vs.value); };
      document.getElementById('cad-style-select').onchange = (e) => applyVisualStyle(e.target.value);
      document.querySelectorAll('#cad-row [data-cad]').forEach(b => b.onclick = () => cadToggle(b.dataset.cad));
      document.getElementById('cad-extents').onclick = zoomExtents;
      document.getElementById('cad-save-png').onclick = saveViewportPNG;

      // status bar
      document.querySelectorAll('#cad-toggles [data-tg]').forEach(b => b.onclick = () => { if (b.dataset.tg !== 'model') cadToggle(b.dataset.tg); });
      document.querySelectorAll('#cad-layout-tabs [data-lay]').forEach(b => b.onclick = () => {
        if (b.dataset.lay === 'model') setViewMode('3d');
        else if (b.dataset.lay === 'layout1') setViewMode('2d');
        else openRenderModal();
      });

      // command line
      const ci = document.getElementById('cmd-input');
      ci.addEventListener('keydown', (e) => {
        e.stopPropagation();
        if (e.key === 'Enter') { runCommand(ci.value); ci.value = ''; }
        else if (e.key === 'Escape') { ci.value = ''; ci.blur(); }
      });
      cmdLog('Autodesk ArchStudio 2026 — type HELP for the command list.');
      cmdLog('Command: VISUALSTYLES  SHADED WITH EDGES');

      cadReady = true;
      cadSceneChanged();
      cadSyncUI();
    }

    // =====================================================================
    //  Plans & Estimate: plan sheet from the 3D model, bill of quantities, exports
    // =====================================================================
    var peReady = false;
    let peR = null;                      // offscreen renderer for the drawings
    let peSheet = null;                  // { canvas, png, jpeg, bounds }
    let peCur = 'USD';
    const peRateOv = {};                 // user rate overrides, stored in USD
    const pePct = { cont: 10, oh: 12, vat: 16 };
    const peEls = {};
    const peFx = () => (peCur === 'KES' ? ((window.__archApp && window.__archApp.KES_RATE) || 130) : 1);
    const peMoney = (v) => (peCur === 'KES' ? 'KES ' : '$') + Math.round(v).toLocaleString();

    function peQuantities() {
      const lv = Object.fromEntries(state.layers.map(l => [l.id, l.visible]));
      const objs = state.objects.filter(o => lv[o.layerId] !== false && o.kind !== 'line' && o.kind !== 'text');
      const Q = {}, cnt = {};
      const add = (id, item, unit, rate, qty) => {
        if (!(qty > 0)) return;
        if (!Q[id]) Q[id] = { id, item, unit, rate, qty: 0, note: '' };
        Q[id].qty += qty; cnt[id] = (cnt[id] || 0) + 1;
      };
      const wallIds = new Set(objs.filter(o => o.kind === 'wall').map(o => o.id));
      let openings = 0;
      for (const o of objs) {
        if (o.kind === 'wall') add('wall', 'Walls (masonry, plastered both faces)', 'm²', 38, Math.max(0, o.w - (o.d || 0)) * o.h);
        else if (o.kind === 'window') { add('win', 'Windows (glazed, with frame)', 'm²', 120, o.w * o.h); if (o.hostId && wallIds.has(o.hostId)) openings += o.w * o.h; }
        else if (o.kind === 'door') { add('door', 'Doors (timber, with frame)', 'no.', 260, 1); if (o.hostId && wallIds.has(o.hostId)) openings += o.w * o.h; }
        else if (o.kind === 'roof') add('roof', 'Roof covering and structure', 'm²', 42, o.w * o.d / Math.cos((o.pitch || 30) * Math.PI / 180));
        else if (o.kind === 'item' && ITEM_MAP[o.itemType]) { const d = ITEM_MAP[o.itemType]; add('item:' + d.id, d.name + ' (' + d.cat + ')', 'no.', d.price, 1); Q['item:' + d.id].isItem = true; }
        else if (o.kind === 'box') {
          const n = String(o.name || '').toLowerCase();
          const vol = o.w * o.h * o.d, area = o.w * o.d;
          if (/excavator|truck|car\b|cabin|machin|boom/.test(n)) add('equip', 'Site equipment and cabins (not costed, set a rate)', 'no.', 0, 1);
          else if (/road|verge|asphalt|pavement/.test(n)) add('road', 'Roads and paving', 'm²', 28, area);
          else if (/excavation|ramp|soil|pit/.test(n)) add('earth', 'Excavation and earthworks', 'm³', 9, vol);
          else if (/retaining/.test(n)) add('retain', 'Retaining walls (reinforced concrete)', 'm³', 260, vol);
          else if (/column|pilaster|beam|spire|needle/.test(n)) add('col', 'Columns and beams (reinforced concrete)', 'm³', 520, vol);
          else if (/slab|plaza|base|deck|floor|foundation/.test(n)) add('slab', 'Concrete slabs and bases', 'm³', 190, vol);
          else if (/roof/.test(n)) add('roof', 'Roof covering and structure', 'm²', 42, area * 1.15);
          else if (o.h < 1) add('slab', 'Concrete slabs and bases', 'm³', 190, vol);
          else add('mass', 'Building structure and finishes (general)', 'm³', 85, vol);
        }
      }
      if (Q.wall) Q.wall.qty = Math.max(0, Q.wall.qty - openings);
      for (const id in Q) { if (Q[id].isItem) { Q[id].note = cnt[id] > 1 ? `${cnt[id]} placed` : (Q[id].rate ? '' : 'not costed, set a rate'); continue; } Q[id].note = ({ win: `${cnt.win} no.`, door: '', wall: 'net of openings', equip: `${cnt.equip} items` })[id] || `${cnt[id]} element${cnt[id] > 1 ? 's' : ''}`; }
      return Object.values(Q);
    }
    function peCompute() {
      const fx = peFx();
      const rows = peQuantities().map(r => {
        const usd = peRateOv[r.id] != null ? peRateOv[r.id] : r.rate;
        return { ...r, rate: usd * fx, amount: r.qty * usd * fx };
      });
      const sub = rows.reduce((a, r) => a + r.amount, 0);
      const cont = sub * pePct.cont / 100;
      const oh = (sub + cont) * pePct.oh / 100;
      const vat = (sub + cont + oh) * pePct.vat / 100;
      return { rows, sub, cont, oh, vat, total: sub + cont + oh + vat };
    }

    // ---------------- drawings ----------------
    const PE_SCALES = [20, 25, 50, 75, 100, 125, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000, 2500, 5000, 10000];
    function peDim(ctx, x1, y1, x2, y2, text) {
      ctx.save();
      ctx.strokeStyle = '#111'; ctx.fillStyle = '#111'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      const ang = Math.atan2(y2 - y1, x2 - x1);
      [[x1, y1], [x2, y2]].forEach(([x, y]) => {
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        ctx.beginPath(); ctx.moveTo(-5, 5); ctx.lineTo(5, -5); ctx.moveTo(0, -8); ctx.lineTo(0, 8); ctx.stroke();
        ctx.restore();
      });
      ctx.translate((x1 + x2) / 2, (y1 + y2) / 2);
      if (Math.abs(y2 - y1) > Math.abs(x2 - x1)) ctx.rotate(-Math.PI / 2);
      ctx.font = '600 15px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      const tw = ctx.measureText(text).width + 10;
      ctx.fillStyle = '#fff'; ctx.fillRect(-tw / 2, -18, tw, 16);
      ctx.fillStyle = '#111'; ctx.fillText(text, 0, -10);
      ctx.restore();
    }
    function peView(ctx, key, cell, bounds, label, S) {
      const [x, y, w, h] = cell;
      const dirs = { plan: [0, 1, 0], front: [0, 0, 1], back: [0, 0, -1], left: [-1, 0, 0], right: [1, 0, 0], iso: [-1, 1, 1] };
      const c = bounds.getCenter(new THREE.Vector3());
      const size = bounds.getSize(new THREE.Vector3());
      const diag = size.length() || 10;
      const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, diag * 6);
      cam.position.copy(c).addScaledVector(new THREE.Vector3(...dirs[key]).normalize(), diag * 2);
      if (key === 'plan') cam.up.set(0, 0, -1);
      cam.lookAt(c); cam.updateMatrixWorld();
      cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
      const corners = [];
      for (const X of [bounds.min.x, bounds.max.x]) for (const Y of [bounds.min.y, bounds.max.y]) for (const Z of [bounds.min.z, bounds.max.z]) corners.push(new THREE.Vector3(X, Y, Z));
      const iw = Math.round(w - 16), ih = Math.round(h - 40), ix = x + 8, iy = y + 32;
      const cs = corners.map(v => v.clone().applyMatrix4(cam.matrixWorldInverse));
      const minU = Math.min(...cs.map(v => v.x)), maxU = Math.max(...cs.map(v => v.x));
      const minV = Math.min(...cs.map(v => v.y)), maxV = Math.max(...cs.map(v => v.y));
      let fw = (maxU - minU) * 1.34, fh = (maxV - minV) * 1.34;
      if (fw / fh < iw / ih) fw = fh * iw / ih; else fh = fw * ih / iw;
      const cu = (minU + maxU) / 2, cv = (minV + maxV) / 2;
      cam.left = cu - fw / 2; cam.right = cu + fw / 2; cam.top = cv + fh / 2; cam.bottom = cv - fh / 2;
      cam.updateProjectionMatrix();
      peR.setSize(iw, ih, false);
      renderer_pe_render(cam);
      ctx.drawImage(peR.domElement, ix, iy, iw, ih);
      // frame, label, scale
      ctx.save();
      ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.strokeRect(x, y, w, h);
      ctx.fillStyle = '#111'; ctx.font = '700 19px Arial'; ctx.textBaseline = 'middle';
      ctx.fillText(label, x + 12, y + 17);
      if (key !== 'iso') {
        const pxPerM = iw / fw;
        const mmPerM = pxPerM / (S.W / 420);
        const raw = 1000 / mmPerM;
        const sc = PE_SCALES.find(v => v >= raw) || 10000;
        ctx.font = '600 14px Arial'; ctx.textAlign = 'right';
        ctx.fillText(`Scale 1:${sc} @ A3`, x + w - 12, y + 17);
      }
      ctx.restore();
      if (key !== 'iso') {
        const pr = corners.map(v => { const p = v.clone().project(cam); return [ix + (p.x + 1) / 2 * iw, iy + (1 - p.y) / 2 * ih]; });
        const minX = Math.min(...pr.map(p => p[0])), maxX = Math.max(...pr.map(p => p[0]));
        const minY = Math.min(...pr.map(p => p[1])), maxY = Math.max(...pr.map(p => p[1]));
        const wTxt = (key === 'plan' || key === 'front' || key === 'back') ? size.x : size.z;
        const vTxt = key === 'plan' ? size.z : size.y;
        const by = Math.min(maxY + 24, iy + ih - 6), lx = Math.max(minX - 24, ix + 6);
        peDim(ctx, minX, by, maxX, by, wTxt.toFixed(2) + ' m');
        peDim(ctx, lx, minY, lx, maxY, vTxt.toFixed(2) + ' m');
      }
      if (key === 'plan') {   // north arrow
        const nx = x + w - 50, ny = y + 90;
        ctx.save(); ctx.fillStyle = '#111'; ctx.strokeStyle = '#111'; ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(nx, ny, 24, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(nx, ny - 20); ctx.lineTo(nx - 9, ny + 14); ctx.lineTo(nx, ny + 7); ctx.lineTo(nx + 9, ny + 14); ctx.closePath(); ctx.fill();
        ctx.font = '700 16px Arial'; ctx.textAlign = 'center'; ctx.fillText('N', nx, ny - 32);
        ctx.restore();
      }
    }
    function renderer_pe_render(cam) { peR.render(scene, cam); }

    function peBuildSheet(title) {
      if (!peR) {
        peR = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
        peR.setPixelRatio(1);
        peR.setClearColor(0xffffff, 1);
        peR.outputColorSpace = THREE.SRGBColorSpace;
      }
      const W = 2100, H = 1485, S = { W, H };
      const sheet = document.createElement('canvas');
      sheet.width = W; sheet.height = H;
      const ctx = sheet.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.strokeRect(20, 20, W - 40, H - 40);

      const saved = { style: state.visualStyle, grid: state.showGrid, edges: state.showEdges, axes: state.showAxes, vm: viewMode, sel: selectedId };
      let bounds;
      try {
        selectedId = null; viewMode = '3d';
        applyVisualStyle('hidden', true);
        const prep = () => { if (IT.ghost) IT.ghost.visible = false; scene.background = new THREE.Color(0xffffff); gridHelper.visible = false; axesHelper.visible = false; };
        prep();
        bounds = sceneBounds();
        const aw = W - 80, topH = 700, botH = H - 80 - 130 - topH - 14, gap = 14;
        const planW = 1100;
        const cellW = Math.floor((aw - 3 * gap) / 4);
        peView(ctx, 'iso', [40 + planW + gap, 40, aw - planW - gap, topH], bounds, 'PERSPECTIVE (ISOMETRIC)', S);
        [['front', 'FRONT ELEVATION'], ['back', 'BACK ELEVATION'], ['left', 'LEFT ELEVATION'], ['right', 'RIGHT ELEVATION']].forEach(([k, lab], i) => {
          peView(ctx, k, [40 + i * (cellW + gap), 40 + topH + gap, cellW, botH], bounds, lab, S);
        });
        viewMode = '2d'; rebuildScene(); prep();
        peView(ctx, 'plan', [40, 40, planW, topH], bounds, 'FLOOR PLAN', S);
      } finally {
        selectedId = saved.sel; viewMode = saved.vm;
        applyVisualStyle(saved.style, true);
        state.showGrid = saved.grid; state.showEdges = saved.edges; state.showAxes = saved.axes;
        rebuildScene(); cadSyncUI();
      }
      // title block
      const ty = H - 40 - 130, tw = W - 80;
      ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.strokeRect(40, ty, tw, 130);
      const cols = [0.34, 0.2, 0.14, 0.14, 0.18];
      const heads = ['PROJECT', 'SHEET', 'DATE', 'SIZE', 'OVERALL SIZE (W × D × H)'];
      const size = bounds.getSize(new THREE.Vector3());
      const vals = [title || 'ArchStudio Project', 'PLANS & ELEVATIONS', new Date().toLocaleDateString(), 'A3 landscape', `${size.x.toFixed(1)} × ${size.z.toFixed(1)} × ${size.y.toFixed(1)} m`];
      let cx = 40;
      cols.forEach((f, i) => {
        const cw = tw * f;
        ctx.strokeRect(cx, ty, cw, 130);
        ctx.fillStyle = '#555'; ctx.font = '600 15px Arial'; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillText(heads[i], cx + 12, ty + 12);
        ctx.fillStyle = '#111'; ctx.font = i === 0 ? '700 34px Arial' : '700 24px Arial';
        ctx.fillText(vals[i], cx + 12, ty + 52, cw - 24);
        cx += cw;
      });
      ctx.fillStyle = '#777'; ctx.font = '13px Arial'; ctx.textAlign = 'right';
      ctx.fillText('Generated with ArchStudio 3D Studio · dimensions in metres · scales are approximate', W - 50, H - 36);
      return {
        canvas: sheet, bounds,
        png: sheet.toDataURL('image/png'),
        jpeg: sheet.toDataURL('image/jpeg', 0.92),
      };
    }

    // ---------------- exports ----------------
    function peDownload(blob, name) {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = name; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }
    const peDataToBytes = (u) => { const b = atob(u.split(',')[1]); const a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
    function peMakePDF(pages) {
      const enc = new TextEncoder(), chunks = [], offs = [];
      let len = 0;
      const push = (b) => { const u = typeof b === 'string' ? enc.encode(b) : b; chunks.push(u); len += u.length; };
      const obj = (id, fn) => { offs[id] = len; push(`${id} 0 obj\n`); fn(); push('\nendobj\n'); };
      const n = pages.length;
      push('%PDF-1.4\n');
      obj(1, () => push('<< /Type /Catalog /Pages 2 0 R >>'));
      obj(2, () => push(`<< /Type /Pages /Kids [${pages.map((_, i) => `${3 + 3 * i} 0 R`).join(' ')}] /Count ${n} >>`));
      pages.forEach((p, i) => {
        const pid = 3 + 3 * i, cid = pid + 1, iid = pid + 2;
        obj(pid, () => push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${p.w} ${p.h}] /Resources << /XObject << /Im0 ${iid} 0 R >> >> /Contents ${cid} 0 R >>`));
        const content = `q ${p.w} 0 0 ${p.h} 0 0 cm /Im0 Do Q`;
        obj(cid, () => push(`<< /Length ${content.length} >>\nstream\n${content}\nendstream`));
        const jpg = peDataToBytes(p.jpeg);
        obj(iid, () => {
          push(`<< /Type /XObject /Subtype /Image /Width ${p.pw} /Height ${p.ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`);
          push(jpg); push('\nendstream');
        });
      });
      const xref = len;
      push(`xref\n0 ${3 * n + 3}\n0000000000 65535 f \n`);
      for (let id = 1; id < 3 * n + 3; id++) push(String(offs[id]).padStart(10, '0') + ' 00000 n \n');
      push(`trailer\n<< /Size ${3 * n + 3} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
      return new Blob(chunks, { type: 'application/pdf' });
    }
    function peEstimateCanvas() {
      const est = peCompute();
      const c = document.createElement('canvas'); c.width = 1240; c.height = 1754;
      const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      g.fillStyle = '#111'; g.textBaseline = 'top';
      g.font = '700 38px Arial'; g.fillText('BILL OF QUANTITIES & COST ESTIMATE', 70, 70);
      g.font = '22px Arial'; g.fillStyle = '#444';
      g.fillText(`${peEls.title.value || 'ArchStudio Project'}  ·  ${new Date().toLocaleDateString()}  ·  Currency: ${peCur}`, 70, 124);
      const X = [70, 560, 660, 800, 1010];
      let y = 190;
      g.fillStyle = '#111'; g.fillRect(70, y, 1100, 40);
      g.fillStyle = '#fff'; g.font = '700 20px Arial';
      ['Item', 'Qty', 'Unit', 'Rate', 'Amount'].forEach((h, i) => g.fillText(h, X[i] + 8, y + 10));
      y += 40; g.font = '19px Arial';
      est.rows.forEach((r, i) => {
        g.fillStyle = i % 2 ? '#f3f4f6' : '#fff'; g.fillRect(70, y, 1100, 40);
        g.fillStyle = '#111';
        g.fillText(r.item.length > 40 ? r.item.slice(0, 39) + '…' : r.item, X[0] + 8, y + 10);
        g.fillText(r.qty.toFixed(r.unit === 'no.' ? 0 : 1), X[1] + 8, y + 10);
        g.fillText(r.unit, X[2] + 8, y + 10);
        g.fillText(peMoney(r.rate), X[3] + 8, y + 10);
        g.fillText(peMoney(r.amount), X[4] + 8, y + 10);
        y += 40;
      });
      y += 14;
      const line = (lab, val, bold) => {
        g.font = (bold ? '700 ' : '') + '22px Arial'; g.fillStyle = '#111';
        g.fillText(lab, X[3] - 150, y); g.fillText(peMoney(val), X[4] + 8, y); y += 38;
      };
      line('Sub-total', est.sub);
      line(`Contingency ${pePct.cont}%`, est.cont);
      line(`Overheads & profit ${pePct.oh}%`, est.oh);
      line(`VAT ${pePct.vat}%`, est.vat);
      g.fillRect(X[3] - 150, y - 6, 520, 2);
      y += 6; line('TOTAL', est.total, true);
      g.fillStyle = '#666'; g.font = '16px Arial';
      g.fillText('Preliminary estimate from 3D model quantities. Rates are editable assumptions; confirm with local supplier prices.', 70, c.height - 90);
      return c;
    }
    function peExportPDF() {
      const sh = peSheet.canvas, es = peEstimateCanvas();
      const pdf = peMakePDF([
        { w: 1191, h: 842, pw: sh.width, ph: sh.height, jpeg: peSheet.jpeg },
        { w: 595, h: 842, pw: es.width, ph: es.height, jpeg: es.toDataURL('image/jpeg', 0.92) },
      ]);
      peDownload(pdf, 'archstudio_plans_and_estimate.pdf');
    }
    function peExportCSV() {
      const e = peCompute();
      const q = (s) => `"${String(s).replace(/"/g, '""')}"`;
      const lines = [['Item', 'Qty', 'Unit', `Rate (${peCur})`, `Amount (${peCur})`, 'Note'].map(q).join(',')];
      e.rows.forEach(r => lines.push([q(r.item), r.qty.toFixed(2), r.unit, Math.round(r.rate), Math.round(r.amount), q(r.note)].join(',')));
      lines.push('', `Sub-total,,,,${Math.round(e.sub)}`, `Contingency ${pePct.cont}%,,,,${Math.round(e.cont)}`,
        `Overheads & profit ${pePct.oh}%,,,,${Math.round(e.oh)}`, `VAT ${pePct.vat}%,,,,${Math.round(e.vat)}`, `TOTAL,,,,${Math.round(e.total)}`);
      peDownload(new Blob([lines.join('\n')], { type: 'text/csv' }), 'archstudio_estimate.csv');
    }
    function peAddToPlans() {
      const app = window.__archApp;
      if (!app) { alert('The plans list is not available.'); return; }
      const e = peCompute();
      const b = peSheet.bounds.getSize(new THREE.Vector3());
      const small = document.createElement('canvas');
      small.width = 1400; small.height = Math.round(1400 * peSheet.canvas.height / peSheet.canvas.width);
      small.getContext('2d').drawImage(peSheet.canvas, 0, 0, small.width, small.height);
      const title = peEls.title.value.trim() || 'ArchStudio Project';
      app.state.plans.unshift({
        id: 'plan-' + Date.now(), title, code: `ARC-${Math.floor(100 + Math.random() * 900)}`,
        category: peEls.cat.value, status: 'Concept',
        dimensions: `${b.x.toFixed(1)} m × ${b.z.toFixed(1)} m`, area: Math.round(b.x * b.z),
        floors: '1', costUSD: Math.round(e.total / peFx()), plotSize: '—',
        notes: 'Generated from the 3D Studio: floor plan, four elevations and a perspective view.',
        createdAt: new Date().toLocaleDateString(),
        fileData: small.toDataURL('image/jpeg', 0.85), fileType: 'image', videoData: null, videoUrl: null, rooms: [],
      });
      app.saveState(); app.render();
      app.showToast(`Added "${title}" to Plans`);
      peClose();
    }

    // ---------------- modal UI ----------------
    function peClose() { peEls.modal.style.display = 'none'; }
    function peGenerate() {
      peEls.status.textContent = 'Drawing plans from the 3D model...';
      setTimeout(() => {
        try {
          peSheet = peBuildSheet(peEls.title.value.trim());
          peEls.img.src = peSheet.png;
          peEls.status.textContent = 'Floor plan, four elevations and a perspective view, with overall dimensions.';
        } catch (err) { peEls.status.textContent = 'Could not draw the sheet: ' + err.message; console.error(err); }
      }, 30);
    }
    function peRenderEstimate() {
      const e = peCompute();
      const body = e.rows.map(r => `<tr><td>${r.item}<div class="pe-note">${r.note}</div></td><td class="r">${r.qty.toFixed(r.unit === 'no.' ? 0 : 1)}</td><td>${r.unit}</td>
        <td class="r"><input type="number" min="0" step="any" data-rate="${r.id}" value="${Math.round(r.rate * 100) / 100}"></td><td class="r" data-amt="${r.id}">${peMoney(r.amount)}</td></tr>`).join('');
      peEls.est.innerHTML = `<table class="pe-table"><thead><tr><th>Item</th><th class="r">Qty</th><th>Unit</th><th class="r">Rate (${peCur})</th><th class="r">Amount</th></tr></thead><tbody>${body || '<tr><td colspan="5">No measurable objects in the model yet.</td></tr>'}</tbody></table>
        <div class="pe-tot">
          <div><span>Sub-total</span><b id="pe-sub"></b></div>
          <div><span>Contingency <input type="number" data-pct="cont" value="${pePct.cont}">%</span><b id="pe-cont"></b></div>
          <div><span>Overheads &amp; profit <input type="number" data-pct="oh" value="${pePct.oh}">%</span><b id="pe-oh"></b></div>
          <div><span>VAT <input type="number" data-pct="vat" value="${pePct.vat}">%</span><b id="pe-vat"></b></div>
          <div class="grand"><span>TOTAL</span><b id="pe-total"></b></div>
        </div>`;
      peUpdateTotals();
      peEls.est.querySelectorAll('[data-rate]').forEach(inp => inp.oninput = () => { peRateOv[inp.dataset.rate] = (parseFloat(inp.value) || 0) / peFx(); peUpdateTotals(); });
      peEls.est.querySelectorAll('[data-pct]').forEach(inp => inp.oninput = () => { pePct[inp.dataset.pct] = parseFloat(inp.value) || 0; peUpdateTotals(); });
    }
    function peUpdateTotals() {
      const e = peCompute();
      e.rows.forEach(r => { const td = peEls.est.querySelector(`[data-amt="${r.id}"]`); if (td) td.textContent = peMoney(r.amount); });
      const set = (id, v) => { const el = peEls.est.querySelector('#' + id); if (el) el.textContent = peMoney(v); };
      set('pe-sub', e.sub); set('pe-cont', e.cont); set('pe-oh', e.oh); set('pe-vat', e.vat); set('pe-total', e.total);
    }
    function peTab(name) {
      peEls.modal.querySelectorAll('.pe-tab').forEach(t => t.classList.toggle('on', t.dataset.tab === name));
      peEls.sheetPane.style.display = name === 'sheet' ? '' : 'none';
      peEls.estPane.style.display = name === 'est' ? '' : 'none';
      if (name === 'est') peRenderEstimate();
    }
    function peOpen(tab) {
      if (!peReady) return;
      const app = window.__archApp;
      if (app && app.state && app.state.currency) { peCur = app.state.currency; peEls.cur.value = peCur; }
      peEls.modal.style.display = 'flex';
      peTab(tab || 'sheet');
      if (!peSheet || peEls.dirty) { peGenerate(); peEls.dirty = false; }
    }
    function peInit() {
      const st = document.createElement('style');
      st.textContent = `
#pe-modal { position:fixed; inset:0; z-index:1100; background:rgba(8,12,18,.72); display:none; align-items:center; justify-content:center; padding:16px; font-family:Inter,system-ui,sans-serif; }
#pe-box { background:#232c38; color:#e5ecf4; border:1px solid #46546a; border-radius:8px; width:min(1280px,100%); height:min(860px,100%); display:flex; flex-direction:column; overflow:hidden; box-shadow:0 20px 60px rgba(0,0,0,.6); }
#pe-box .pe-head, #pe-box .bar { flex-shrink:0; }
#pe-box .pe-head { display:flex; align-items:center; gap:10px; padding:10px 14px; background:#161d27; border-bottom:1px solid #394558; }
#pe-box .pe-head h3 { font-size:14px; font-weight:700; margin-right:8px; }
.pe-tab { padding:5px 14px; border-radius:4px; cursor:pointer; font-size:12px; color:#aeb9c8; }
.pe-tab.on { background:#2b5da8; color:#fff; }
#pe-box .pe-x { margin-left:auto; cursor:pointer; font-size:20px; line-height:1; padding:0 8px; color:#aeb9c8; }
#pe-box .bar { display:flex; flex-wrap:wrap; align-items:center; gap:8px; padding:8px 14px; border-bottom:1px solid #394558; font-size:12px; }
#pe-box .bar input, #pe-box .bar select { background:#1d2530; color:#e5ecf4; border:1px solid #46546a; border-radius:3px; height:26px; padding:0 8px; font-size:12px; }
#pe-box .btn { height:26px; padding:0 12px; border-radius:3px; border:1px solid #46546a; background:#2f3a49; color:#e5ecf4; cursor:pointer; font-size:12px; }
#pe-box .btn:hover { background:#3c4b60; }
#pe-box .btn.pri { background:#2b5da8; border-color:#4a90e2; }
#pe-box .pane { flex:1; overflow:auto; padding:12px 14px; }
#pe-box .pe-img { width:100%; background:#fff; border-radius:3px; display:block; }
#pe-status { font-size:11px; color:#8fa0b5; }
.pe-table { width:100%; border-collapse:collapse; font-size:12px; }
.pe-table th { text-align:left; padding:6px 8px; background:#161d27; color:#aeb9c8; font-weight:600; }
.pe-table td { padding:6px 8px; border-bottom:1px solid #394558; vertical-align:top; }
.pe-table .r, .pe-table th.r { text-align:right; }
.pe-table input { width:90px; text-align:right; background:#1d2530; color:#e5ecf4; border:1px solid #46546a; border-radius:3px; height:24px; padding:0 6px; }
.pe-note { font-size:10px; color:#8fa0b5; margin-top:2px; }
.pe-tot { margin:14px 0 0 auto; width:min(420px,100%); font-size:13px; }
.pe-tot div { display:flex; justify-content:space-between; align-items:center; padding:5px 8px; border-bottom:1px solid #394558; }
.pe-tot input { width:52px; margin:0 4px; background:#1d2530; color:#e5ecf4; border:1px solid #46546a; border-radius:3px; height:22px; text-align:right; }
.pe-tot .grand { font-size:16px; font-weight:700; background:#2b3544; }`;
      document.head.appendChild(st);
      const m = document.createElement('div');
      m.id = 'pe-modal';
      m.innerHTML = `<div id="pe-box">
        <div class="pe-head"><h3>Plans &amp; Estimate</h3><div class="pe-tab on" data-tab="sheet">Plan sheet</div><div class="pe-tab" data-tab="est">Cost estimate</div><div class="pe-x" id="pe-close">×</div></div>
        <div class="bar">
          <label>Project <input id="pe-title" value="ArchStudio Project" style="width:200px"></label>
          <label>Currency <select id="pe-cur"><option>USD</option><option>KES</option></select></label>
          <button class="btn" id="pe-regen">Redraw from model</button>
          <button class="btn" id="pe-png">Download PNG</button>
          <button class="btn" id="pe-pdf">Download PDF (plans + estimate)</button>
          <button class="btn" id="pe-csv">Download estimate CSV</button>
          <span style="margin-left:auto"></span>
          <label>Category <select id="pe-cat"><option>Bedsitter</option><option>1 Bedroom</option><option selected>2 Bedroom</option><option>3 Bedroom</option><option>4 Bedroom</option><option>Flats / Apartments</option></select></label>
          <button class="btn pri" id="pe-add">Add to Plans</button>
        </div>
        <div class="pane" id="pe-sheet-pane"><div id="pe-status"></div><img class="pe-img" id="pe-img" alt="Plan sheet"></div>
        <div class="pane" id="pe-est-pane" style="display:none"><div id="pe-est"></div></div>
      </div>`;
      studioRoot.appendChild(m);
      Object.assign(peEls, { modal: m, title: m.querySelector('#pe-title'), cur: m.querySelector('#pe-cur'), cat: m.querySelector('#pe-cat'),
        status: m.querySelector('#pe-status'), img: m.querySelector('#pe-img'), sheetPane: m.querySelector('#pe-sheet-pane'),
        estPane: m.querySelector('#pe-est-pane'), est: m.querySelector('#pe-est'), dirty: false });
      m.querySelectorAll('.pe-tab').forEach(t => t.onclick = () => peTab(t.dataset.tab));
      m.querySelector('#pe-close').onclick = peClose;
      m.addEventListener('mousedown', (e) => { if (e.target === m) peClose(); });
      m.addEventListener('keydown', (e) => e.stopPropagation());
      m.querySelector('#pe-regen').onclick = peGenerate;
      m.querySelector('#pe-png').onclick = () => { if (peSheet) peDownload(new Blob([peDataToBytes(peSheet.png)], { type: 'image/png' }), 'archstudio_plan_sheet.png'); };
      m.querySelector('#pe-pdf').onclick = () => { if (peSheet) peExportPDF(); };
      m.querySelector('#pe-csv').onclick = peExportCSV;
      m.querySelector('#pe-add').onclick = () => { if (peSheet) peAddToPlans(); };
      peEls.cur.onchange = () => { peCur = peEls.cur.value; peRenderEstimate(); };
      peEls.title.onchange = () => { if (peSheet) peGenerate(); };
      // entry points
      const b = document.getElementById('cad-plans');
      if (b) b.onclick = () => peOpen('sheet');
      MENUS.render.unshift(['Plans & Estimate...', () => peOpen('sheet')], ['Cost Estimate...', () => peOpen('est')]);
      peReady = true;
    }

    // =====================================================================
    //  Items library: furniture, vehicles, plants and outdoor items you can place
    // =====================================================================
    var itemsReady = false;
    const IT = { panel: null, cat: 'Living', q: '', placing: null, placeRot: 0, ghost: null, thumbs: {}, thumbR: null };
    const IT_CATS = ['Living', 'Bedroom', 'Kitchen & Bath', 'Vehicles', 'Plants', 'Outdoor'];
    const C = { wood: 0xb98a5a, dwood: 0x6b4a2b, grey: 0x8b95a5, blue: 0x5b7fa6, white: 0xf1f5f9, steel: 0xaab4c0, black: 0x20242b,
      green: 0x3f8f4a, dgreen: 0x2f6b3a, lgreen: 0x7bbf5a, trunk: 0x7a5230, glass: 0x9fd3e6, red: 0xc0392b, sky: 0x2f6fb5, cream: 0xe9e1cf, skin: 0xd9a77c };

    const ITEM_DEFS = [
      // ---- Living ----
      { id: 'chair', cat: 'Living', name: 'Dining chair', w: 0.45, d: 0.45, h: 0.95, price: 30, build: (B) => {
        B.box(0.45, 0.05, 0.45, 0, 0.45, 0, C.wood); B.box(0.45, 0.45, 0.04, 0, 0.5, -0.205, C.wood);
        for (const [x, z] of [[-0.19, -0.19], [0.19, -0.19], [-0.19, 0.19], [0.19, 0.19]]) B.box(0.04, 0.45, 0.04, x, 0, z, C.dwood); } },
      { id: 'armchair', cat: 'Living', name: 'Armchair', w: 0.85, d: 0.85, h: 0.85, price: 180, build: (B) => {
        B.box(0.85, 0.3, 0.85, 0, 0.1, 0, C.blue); B.box(0.6, 0.14, 0.6, 0, 0.4, 0.08, C.blue); B.box(0.85, 0.5, 0.2, 0, 0.35, -0.325, C.blue);
        B.box(0.15, 0.3, 0.7, -0.35, 0.4, 0.05, C.blue); B.box(0.15, 0.3, 0.7, 0.35, 0.4, 0.05, C.blue);
        for (const [x, z] of [[-0.36, -0.36], [0.36, -0.36], [-0.36, 0.36], [0.36, 0.36]]) B.box(0.06, 0.1, 0.06, x, 0, z, C.dwood); } },
      { id: 'sofa', cat: 'Living', name: 'Sofa (3-seater)', w: 2.0, d: 0.9, h: 0.85, price: 650, build: (B) => {
        B.box(2.0, 0.3, 0.9, 0, 0.1, 0, C.grey); B.box(2.0, 0.5, 0.22, 0, 0.35, -0.34, C.grey);
        for (const x of [-0.62, 0, 0.62]) B.box(0.6, 0.15, 0.66, x, 0.4, 0.08, 0x9aa5b5);
        B.box(0.2, 0.32, 0.9, -0.9, 0.4, 0, C.grey); B.box(0.2, 0.32, 0.9, 0.9, 0.4, 0, C.grey);
        for (const [x, z] of [[-0.9, -0.38], [0.9, -0.38], [-0.9, 0.38], [0.9, 0.38]]) B.box(0.06, 0.1, 0.06, x, 0, z, C.dwood); } },
      { id: 'coffee', cat: 'Living', name: 'Coffee table', w: 1.1, d: 0.6, h: 0.4, price: 90, build: (B) => {
        B.box(1.1, 0.05, 0.6, 0, 0.35, 0, C.wood);
        for (const [x, z] of [[-0.5, -0.25], [0.5, -0.25], [-0.5, 0.25], [0.5, 0.25]]) B.box(0.05, 0.35, 0.05, x, 0, z, C.dwood); } },
      { id: 'dining', cat: 'Living', name: 'Dining table', w: 1.6, d: 0.9, h: 0.75, price: 280, build: (B) => {
        B.box(1.6, 0.05, 0.9, 0, 0.7, 0, C.wood);
        for (const [x, z] of [[-0.72, -0.38], [0.72, -0.38], [-0.72, 0.38], [0.72, 0.38]]) B.box(0.07, 0.7, 0.07, x, 0, z, C.dwood); } },
      { id: 'roundtable', cat: 'Living', name: 'Round table', w: 1.2, d: 1.2, h: 0.75, price: 200, build: (B) => {
        B.cyl(0.6, 0.6, 0.05, 0, 0.7, 0, C.wood); B.cyl(0.06, 0.06, 0.7, 0, 0, 0, C.dwood); B.cyl(0.3, 0.3, 0.03, 0, 0, 0, C.dwood); } },
      { id: 'tvstand', cat: 'Living', name: 'TV stand with TV', w: 1.5, d: 0.4, h: 1.05, price: 140, build: (B) => {
        B.box(1.5, 0.45, 0.4, 0, 0, 0, C.wood); B.box(0.3, 0.06, 0.18, 0, 0.45, 0, C.black); B.box(1.2, 0.65, 0.05, 0, 0.5, 0, C.black);
        B.box(1.14, 0.58, 0.01, 0, 0.53, 0.03, 0x24324a); } },
      { id: 'bookshelf', cat: 'Living', name: 'Bookshelf', w: 0.9, d: 0.32, h: 1.9, price: 150, build: (B) => {
        B.box(0.03, 1.9, 0.32, -0.435, 0, 0, C.wood); B.box(0.03, 1.9, 0.32, 0.435, 0, 0, C.wood); B.box(0.84, 1.9, 0.02, 0, 0, -0.15, C.dwood);
        for (const y of [0, 0.45, 0.9, 1.35, 1.87]) B.box(0.84, 0.03, 0.32, 0, y, 0, C.wood);
        const cols = [C.red, C.blue, C.green, 0xd4a017, C.grey];
        for (const [i, y] of [0.03, 0.48, 0.93, 1.38].entries()) for (let k = 0; k < 6; k++) B.box(0.05, 0.3 + (k % 3) * 0.03, 0.2, -0.33 + k * 0.07 + (i % 2) * 0.2, y, 0, cols[(k + i) % 5]); } },
      { id: 'desk', cat: 'Living', name: 'Office desk', w: 1.4, d: 0.7, h: 0.76, price: 220, build: (B) => {
        B.box(1.4, 0.04, 0.7, 0, 0.72, 0, C.wood); B.box(0.04, 0.72, 0.66, -0.68, 0, 0, C.dwood); B.box(0.4, 0.55, 0.62, 0.46, 0.17, 0, C.dwood);
        B.box(0.04, 0.72, 0.66, 0.68, 0, 0, C.dwood); B.box(1.3, 0.3, 0.02, 0, 0.42, -0.32, C.dwood); } },
      // ---- Bedroom ----
      { id: 'bed1', cat: 'Bedroom', name: 'Single bed', w: 0.95, d: 2.0, h: 0.95, price: 220, build: (B) => {
        B.box(0.95, 0.22, 2.0, 0, 0.08, 0, C.wood); B.box(0.9, 0.2, 1.92, 0, 0.3, 0.02, C.white); B.box(0.5, 0.1, 0.3, 0, 0.5, -0.74, C.white);
        B.box(0.9, 0.05, 1.2, 0, 0.5, 0.3, C.blue); B.box(0.95, 0.85, 0.06, 0, 0.1, -0.97, C.dwood); } },
      { id: 'bed2', cat: 'Bedroom', name: 'Double bed', w: 1.6, d: 2.0, h: 1.0, price: 450, build: (B) => {
        B.box(1.6, 0.22, 2.0, 0, 0.08, 0, C.wood); B.box(1.54, 0.22, 1.92, 0, 0.3, 0.02, C.white);
        B.box(0.6, 0.1, 0.32, -0.38, 0.52, -0.74, C.white); B.box(0.6, 0.1, 0.32, 0.38, 0.52, -0.74, C.white);
        B.box(1.54, 0.05, 1.2, 0, 0.52, 0.3, 0xa7bfd9); B.box(1.6, 0.9, 0.07, 0, 0.1, -0.965, C.dwood); } },
      { id: 'wardrobe', cat: 'Bedroom', name: 'Wardrobe', w: 1.2, d: 0.6, h: 2.0, price: 380, build: (B) => {
        B.box(1.2, 2.0, 0.6, 0, 0, 0, C.wood); B.box(0.01, 1.9, 0.02, 0, 0.05, 0.3, C.dwood);
        B.box(0.03, 0.3, 0.03, -0.06, 0.85, 0.32, C.steel); B.box(0.03, 0.3, 0.03, 0.06, 0.85, 0.32, C.steel); } },
      { id: 'bedside', cat: 'Bedroom', name: 'Bedside table', w: 0.45, d: 0.4, h: 0.75, price: 60, build: (B) => {
        B.box(0.45, 0.5, 0.4, 0, 0, 0, C.wood); B.box(0.38, 0.02, 0.01, 0, 0.3, 0.2, C.dwood); B.cyl(0.04, 0.05, 0.12, 0, 0.5, 0, C.steel);
        B.cyl(0.02, 0.12, 0.13, 0, 0.62, 0, C.cream); } },
      { id: 'dresser', cat: 'Bedroom', name: 'Dresser', w: 1.2, d: 0.5, h: 0.8, price: 260, build: (B) => {
        B.box(1.2, 0.8, 0.5, 0, 0, 0, C.wood);
        for (const y of [0.1, 0.35, 0.6]) { B.box(1.1, 0.01, 0.01, 0, y + 0.1, 0.255, C.dwood); B.box(0.12, 0.02, 0.03, 0, y + 0.03, 0.27, C.steel); } } },
      // ---- Kitchen & Bath ----
      { id: 'kcounter', cat: 'Kitchen & Bath', name: 'Kitchen counter with sink', w: 2.4, d: 0.65, h: 1.1, price: 900, build: (B) => {
        B.box(2.4, 0.85, 0.6, 0, 0, -0.02, C.white); B.box(2.4, 0.05, 0.65, 0, 0.85, 0, 0x3d4652); B.box(0.6, 0.02, 0.4, -0.5, 0.9, 0, C.steel);
        B.cyl(0.02, 0.02, 0.2, -0.5, 0.9, -0.22, C.steel); for (const x of [-0.6, 0, 0.6]) B.box(0.5, 0.7, 0.01, x + 0.5, 0.06, 0.29, C.steel); } },
      { id: 'fridge', cat: 'Kitchen & Bath', name: 'Fridge', w: 0.7, d: 0.7, h: 1.8, price: 650, build: (B) => {
        B.box(0.7, 1.8, 0.7, 0, 0, 0, C.steel); B.box(0.68, 0.01, 0.02, 0, 1.15, 0.35, 0x6b7785);
        B.box(0.03, 0.4, 0.03, 0.28, 1.25, 0.37, C.black); B.box(0.03, 0.5, 0.03, 0.28, 0.55, 0.37, C.black); } },
      { id: 'cooker', cat: 'Kitchen & Bath', name: 'Cooker', w: 0.6, d: 0.6, h: 0.92, price: 420, build: (B) => {
        B.box(0.6, 0.9, 0.6, 0, 0, 0, C.white); B.box(0.5, 0.35, 0.02, 0, 0.2, 0.3, C.black);
        for (const [x, z] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) B.cyl(0.07, 0.07, 0.02, x, 0.9, z, C.black); } },
      { id: 'toilet', cat: 'Kitchen & Bath', name: 'Toilet', w: 0.4, d: 0.7, h: 0.8, price: 120, build: (B) => {
        B.box(0.38, 0.4, 0.18, 0, 0.4, -0.25, C.white); B.cyl(0.19, 0.14, 0.4, 0, 0, 0.07, C.white).scale.z = 1.45; B.cyl(0.2, 0.2, 0.04, 0, 0.4, 0.07, C.cream).scale.z = 1.4; } },
      { id: 'basin', cat: 'Kitchen & Bath', name: 'Wash basin', w: 0.55, d: 0.45, h: 0.95, price: 90, build: (B) => {
        B.cyl(0.07, 0.1, 0.7, 0, 0, -0.05, C.white); B.box(0.55, 0.15, 0.45, 0, 0.7, 0, C.white); B.cyl(0.02, 0.02, 0.15, 0, 0.85, -0.18, C.steel); } },
      { id: 'bathtub', cat: 'Kitchen & Bath', name: 'Bathtub', w: 1.7, d: 0.75, h: 0.58, price: 350, build: (B) => {
        B.box(1.7, 0.55, 0.75, 0, 0, 0, C.white); B.box(1.5, 0.03, 0.55, 0, 0.54, 0, 0xcfe8f3); B.cyl(0.02, 0.02, 0.18, 0.75, 0.55, 0, C.steel); } },
      { id: 'shower', cat: 'Kitchen & Bath', name: 'Shower cubicle', w: 0.9, d: 0.9, h: 2.0, price: 280, build: (B) => {
        B.box(0.9, 0.08, 0.9, 0, 0, 0, C.white); B.box(0.9, 1.9, 0.02, 0, 0.08, 0.44, C.glass, 0.35); B.box(0.02, 1.9, 0.9, 0.44, 0.08, 0, C.glass, 0.35);
        B.cyl(0.015, 0.015, 1.0, -0.4, 1.0, -0.4, C.steel); B.cyl(0.08, 0.08, 0.02, -0.34, 1.95, -0.34, C.steel); } },
      // ---- Vehicles ----
      { id: 'sedan', cat: 'Vehicles', name: 'Car (sedan)', w: 1.8, d: 4.4, h: 1.4, price: 0, build: (B) => {
        B.box(1.8, 0.5, 4.4, 0, 0.2, 0, C.sky); B.box(1.5, 0.45, 2.2, 0, 0.7, -0.2, C.sky); B.box(1.54, 0.34, 2.0, 0, 0.76, -0.2, C.glass, 0.7);
        for (const [x, z] of [[-0.9, 1.35], [0.9, 1.35], [-0.9, -1.35], [0.9, -1.35]]) B.wheel(x, z);
        B.box(0.35, 0.12, 0.05, -0.6, 0.45, 2.2, 0xfff3b0); B.box(0.35, 0.12, 0.05, 0.6, 0.45, 2.2, 0xfff3b0);
        B.box(0.35, 0.12, 0.05, -0.6, 0.45, -2.2, C.red); B.box(0.35, 0.12, 0.05, 0.6, 0.45, -2.2, C.red); } },
      { id: 'suv', cat: 'Vehicles', name: 'SUV', w: 1.9, d: 4.7, h: 1.75, price: 0, build: (B) => {
        B.box(1.9, 0.7, 4.7, 0, 0.25, 0, C.red); B.box(1.8, 0.62, 3.0, 0, 0.95, -0.35, C.red); B.box(1.84, 0.46, 2.8, 0, 1.0, -0.35, C.glass, 0.7);
        for (const [x, z] of [[-0.95, 1.5], [0.95, 1.5], [-0.95, -1.5], [0.95, -1.5]]) B.wheel(x, z, 0.38, 0.26);
        B.box(0.4, 0.14, 0.05, -0.62, 0.7, 2.35, 0xfff3b0); B.box(0.4, 0.14, 0.05, 0.62, 0.7, 2.35, 0xfff3b0); } },
      { id: 'pickup', cat: 'Vehicles', name: 'Pickup truck', w: 2.0, d: 5.3, h: 1.8, price: 0, build: (B) => {
        B.box(2.0, 0.6, 5.3, 0, 0.3, 0, C.white); B.box(1.85, 0.75, 1.9, 0, 0.9, 0.7, C.white); B.box(1.88, 0.45, 1.7, 0, 1.0, 0.7, C.glass, 0.7);
        B.box(0.08, 0.35, 2.3, -0.96, 0.9, -1.45, C.white); B.box(0.08, 0.35, 2.3, 0.96, 0.9, -1.45, C.white); B.box(2.0, 0.35, 0.08, 0, 0.9, -2.6, C.white);
        for (const [x, z] of [[-1.0, 1.6], [1.0, 1.6], [-1.0, -1.5], [1.0, -1.5]]) B.wheel(x, z, 0.4, 0.28); } },
      { id: 'matatu', cat: 'Vehicles', name: 'Minibus (matatu)', w: 2.0, d: 5.5, h: 2.3, price: 0, build: (B) => {
        B.box(2.0, 1.7, 5.5, 0, 0.4, 0, C.white); B.box(2.04, 0.55, 4.6, 0, 1.15, -0.25, C.glass, 0.7); B.box(2.02, 0.16, 5.52, 0, 0.8, 0, 0x2c8c3c);
        B.box(1.8, 0.5, 0.02, 0, 1.2, 2.75, C.glass, 0.7);
        for (const [x, z] of [[-1.0, 1.7], [1.0, 1.7], [-1.0, -1.7], [1.0, -1.7]]) B.wheel(x, z, 0.4, 0.28); } },
      { id: 'moto', cat: 'Vehicles', name: 'Motorbike', w: 0.7, d: 1.9, h: 1.1, price: 0, build: (B) => {
        B.wheel(0, 0.7, 0.3, 0.12); B.wheel(0, -0.7, 0.3, 0.12); B.box(0.2, 0.35, 0.9, 0, 0.35, -0.05, C.red); B.box(0.24, 0.1, 0.55, 0, 0.72, -0.25, C.black);
        B.box(0.05, 0.6, 0.05, 0, 0.3, 0.6, C.steel); B.box(0.6, 0.05, 0.05, 0, 0.98, 0.55, C.black); B.sph(0.09, 0, 0.8, 0.62, 0xfff3b0); } },
      // ---- Plants ----
      { id: 'tree', cat: 'Plants', name: 'Tree', w: 2.6, d: 2.6, h: 4.2, price: 30, build: (B) => {
        B.cyl(0.15, 0.2, 1.8, 0, 0, 0, C.trunk); B.sph(1.3, 0, 2.9, 0, C.green, 1.05); B.sph(0.9, 0.7, 3.2, 0.3, C.lgreen); B.sph(0.8, -0.6, 2.6, -0.4, C.dgreen); } },
      { id: 'palm', cat: 'Plants', name: 'Palm tree', w: 3.6, d: 3.6, h: 5.0, price: 70, build: (B) => {
        B.cyl(0.12, 0.2, 4.3, 0, 0, 0, 0x9a7b55);
        for (let i = 0; i < 9; i++) { const f = new THREE.Group(); f.rotation.y = i * Math.PI * 2 / 9; B.addTo(f, new THREE.BoxGeometry(0.3, 0.03, 1.8), C.green, 0, 4.25, 0.9, 0.5); B.g.add(f); }
        B.sph(0.18, 0.1, 4.2, 0.1, C.trunk); } },
      { id: 'acacia', cat: 'Plants', name: 'Acacia tree', w: 5.0, d: 5.0, h: 4.4, price: 40, build: (B) => {
        B.cyl(0.18, 0.28, 2.6, 0, 0, 0, C.trunk); B.cyl(0.08, 0.12, 1.0, 0.6, 1.8, 0, C.trunk).rotation.z = -0.8;
        B.sph(2.5, 0, 3.6, 0, 0x5a8f3c, 0.22); B.sph(1.5, 1.4, 3.4, 0.5, 0x6aa04a, 0.25); } },
      { id: 'bush', cat: 'Plants', name: 'Bush', w: 1.3, d: 1.3, h: 1.1, price: 8, build: (B) => {
        B.sph(0.65, 0, 0.55, 0, C.green, 0.85); B.sph(0.45, 0.5, 0.45, 0.2, C.lgreen); B.sph(0.4, -0.4, 0.4, -0.2, C.dgreen); } },
      { id: 'hedge', cat: 'Plants', name: 'Hedge', w: 3.0, d: 0.6, h: 1.0, price: 20, build: (B) => {
        B.box(3.0, 0.9, 0.6, 0, 0, 0, C.dgreen); for (let i = 0; i < 6; i++) B.sph(0.34, -1.25 + i * 0.5, 0.9, 0, C.green, 0.6); } },
      { id: 'pot', cat: 'Plants', name: 'Potted plant', w: 0.5, d: 0.5, h: 0.9, price: 12, build: (B) => {
        B.cyl(0.2, 0.14, 0.3, 0, 0, 0, 0xb5651d); B.cyl(0.18, 0.18, 0.02, 0, 0.3, 0, 0x3b2a1a);
        for (let i = 0; i < 5; i++) { const a = i * 1.26; B.sph(0.14, Math.sin(a) * 0.12, 0.55 + (i % 2) * 0.1, Math.cos(a) * 0.12, C.green, 1.6); } } },
      { id: 'flowerbed', cat: 'Plants', name: 'Flower bed', w: 2.0, d: 0.8, h: 0.55, price: 25, build: (B) => {
        B.box(2.0, 0.25, 0.8, 0, 0, 0, 0x5a3d26); const cols = [0xe74c3c, 0xf4d03f, 0xec7fb0, 0x9b59b6, 0xffffff];
        for (let i = 0; i < 16; i++) { const x = -0.85 + (i % 8) * 0.24, z = i < 8 ? -0.18 : 0.18; B.sph(0.08, x, 0.34, z, C.green, 1); B.sph(0.07, x, 0.46, z, cols[(i * 3) % 5]); } } },
      { id: 'grass', cat: 'Plants', name: 'Grass patch', w: 2.0, d: 2.0, h: 0.04, price: 15, build: (B) => { B.box(2.0, 0.04, 2.0, 0, 0, 0, 0x5a9e4b); } },
      // ---- Outdoor ----
      { id: 'bench', cat: 'Outdoor', name: 'Garden bench', w: 1.6, d: 0.5, h: 0.85, price: 120, build: (B) => {
        for (const z of [-0.12, 0, 0.12]) B.box(1.6, 0.04, 0.1, 0, 0.45, z, C.wood);
        B.box(1.6, 0.1, 0.03, 0, 0.62, -0.22, C.wood); B.box(1.6, 0.1, 0.03, 0, 0.77, -0.22, C.wood);
        B.box(0.06, 0.45, 0.4, -0.75, 0, 0, C.black); B.box(0.06, 0.45, 0.4, 0.75, 0, 0, C.black); B.box(0.06, 0.85, 0.05, -0.75, 0, -0.22, C.black); B.box(0.06, 0.85, 0.05, 0.75, 0, -0.22, C.black); } },
      { id: 'lamp', cat: 'Outdoor', name: 'Street lamp', w: 0.8, d: 0.3, h: 4.7, price: 220, build: (B) => {
        B.cyl(0.05, 0.07, 4.6, 0, 0, 0, C.steel); B.box(0.7, 0.05, 0.05, 0.3, 4.55, 0, C.steel); B.box(0.35, 0.1, 0.2, 0.6, 4.5, 0, C.black); B.box(0.3, 0.02, 0.15, 0.6, 4.48, 0, 0xfff3b0); } },
      { id: 'fence', cat: 'Outdoor', name: 'Fence panel', w: 2.0, d: 0.1, h: 1.8, price: 45, build: (B) => {
        B.box(0.1, 1.8, 0.1, -0.95, 0, 0, C.dwood); B.box(0.1, 1.8, 0.1, 0.95, 0, 0, C.dwood); B.box(2.0, 0.06, 0.05, 0, 0.4, -0.05, C.dwood); B.box(2.0, 0.06, 0.05, 0, 1.3, -0.05, C.dwood);
        for (let i = 0; i < 9; i++) B.box(0.14, 1.6, 0.03, -0.8 + i * 0.2, 0.1, 0.02, C.wood); } },
      { id: 'pool', cat: 'Outdoor', name: 'Swimming pool', w: 6.0, d: 3.0, h: 0.18, price: 6000, build: (B) => {
        B.box(6.0, 0.15, 3.0, 0, 0, 0, C.cream); B.box(5.4, 0.04, 2.4, 0, 0.14, 0, 0x3ab5e0, 0.85); } },
      { id: 'tank', cat: 'Outdoor', name: 'Water tank', w: 1.5, d: 1.5, h: 2.0, price: 280, build: (B) => {
        B.cyl(0.75, 0.75, 1.9, 0, 0.1, 0, 0x2a5d9f); B.cyl(0.77, 0.77, 0.04, 0, 0.7, 0, 0x234c82); B.cyl(0.77, 0.77, 0.04, 0, 1.3, 0, 0x234c82);
        B.cyl(0.3, 0.3, 0.1, 0, 2.0, 0, 0x1d4070); B.cyl(0.7, 0.7, 0.1, 0, 0, 0, C.grey); } },
      { id: 'person', cat: 'Outdoor', name: 'Person (scale figure)', w: 0.55, d: 0.3, h: 1.75, price: 0, build: (B) => {
        B.cyl(0.07, 0.07, 0.8, -0.09, 0, 0, 0x2b3445); B.cyl(0.07, 0.07, 0.8, 0.09, 0, 0, 0x2b3445); B.box(0.4, 0.6, 0.22, 0, 0.8, 0, C.blue);
        B.box(0.08, 0.55, 0.08, -0.24, 0.85, 0, C.blue); B.box(0.08, 0.55, 0.08, 0.24, 0.85, 0, C.blue); B.sph(0.12, 0, 1.62, 0, C.skin); } },
    ];
    const ITEM_MAP = Object.fromEntries(ITEM_DEFS.map(d => [d.id, d]));

    function buildItemGroup(type, o = {}) {
      const def = ITEM_MAP[type];
      const g = new THREE.Group();
      if (!def) return g;
      const mats = new Map();
      const mat = (c, op = 1) => {
        const k = c + '|' + op;
        if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({
          color: o.hidden ? (op < 1 ? 0xe0f2fe : 0xf8fafc) : c, roughness: 0.7, metalness: 0.05,
          transparent: op < 1 || !!o.ghost, opacity: o.ghost ? Math.min(op, 0.55) : op, depthWrite: !o.ghost,
          emissive: o.selected ? 0x1d4ed8 : 0x000000, emissiveIntensity: o.selected ? 0.25 : 0 }));
        return mats.get(k);
      };
      const edgeMat = new THREE.LineBasicMaterial({ color: o.selected ? 0x38bdf8 : 0x0a0f18 });
      const addTo = (parent, geom, c, x, y, z, rx, op = 1) => {
        const m = new THREE.Mesh(geom, mat(c, op));
        m.position.set(x, y, z); if (rx) m.rotation.x = rx;
        m.castShadow = !o.ghost; m.receiveShadow = true;
        if (o.edges && !o.ghost && geom.type !== 'SphereGeometry' && op >= 1) m.add(new THREE.LineSegments(new THREE.EdgesGeometry(geom, 25), edgeMat));
        parent.add(m); return m;
      };
      const B = {
        g, addTo,
        box: (w, h, d, x, y, z, c, op) => addTo(g, new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z, 0, op),
        cyl: (rt, rb, h, x, y, z, c, op) => addTo(g, new THREE.CylinderGeometry(rt, rb, h, 18), c, x, y + h / 2, z, 0, op),
        sph: (r, x, y, z, c, sy = 1, op) => { const m = addTo(g, new THREE.SphereGeometry(r, 14, 10), c, x, y, z, 0, op); m.scale.y = sy; return m; },
        wheel: (x, z, r = 0.33, wd = 0.22) => { const m = addTo(g, new THREE.CylinderGeometry(r, r, wd, 18), 0x1a1a1a, x, r, z); m.rotation.z = Math.PI / 2; return m; },
      };
      def.build(B);
      return g;
    }

    // ---- thumbnails ----
    function itemThumb(type) {
      if (IT.thumbs[type]) return IT.thumbs[type];
      if (!IT.thumbR) {
        IT.thumbR = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
        IT.thumbR.setPixelRatio(1); IT.thumbR.setSize(176, 120, false); IT.thumbR.setClearColor(0xe3e9f1, 1);
        IT.thumbS = new THREE.Scene();
        IT.thumbS.add(new THREE.HemisphereLight(0xffffff, 0x8892a6, 1.0));
        const dl = new THREE.DirectionalLight(0xffffff, 1.4); dl.position.set(-3, 6, 5); IT.thumbS.add(dl);
        IT.thumbC = new THREE.PerspectiveCamera(30, 176 / 120, 0.1, 200);
      }
      const g = buildItemGroup(type, { edges: true });
      IT.thumbS.add(g);
      const box = new THREE.Box3().setFromObject(g);
      const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
      const dist = r / Math.sin(15 * Math.PI / 180) * 0.95;
      IT.thumbC.position.copy(c).add(new THREE.Vector3(-0.8, 0.7, 1).normalize().multiplyScalar(dist));
      IT.thumbC.lookAt(c);
      IT.thumbR.render(IT.thumbS, IT.thumbC);
      const url = IT.thumbR.domElement.toDataURL('image/png');
      IT.thumbS.remove(g);
      g.traverse(n => { if (n.geometry) n.geometry.dispose(); });
      return (IT.thumbs[type] = url);
    }

    // ---- placing ----
    function itemsStopPlacing() {
      IT.placing = null;
      if (IT.ghost) { scene.remove(IT.ghost); IT.ghost.traverse(n => { if (n.geometry) n.geometry.dispose(); }); IT.ghost = null; }
      renderer.domElement.style.cursor = '';
      itemsRender();
    }
    function itemsStartPlacing(type) {
      if (viewMode === '2d') setViewMode('3d');
      IT.placing = type;
      if (IT.ghost) { scene.remove(IT.ghost); IT.ghost = null; }
      IT.ghost = buildItemGroup(type, { ghost: true });
      IT.ghost.rotation.y = IT.placeRot;
      IT.ghost.visible = false;
      scene.add(IT.ghost);
      renderer.domElement.style.cursor = 'crosshair';
      say(`Placing ${ITEM_MAP[type].name}: click in the model to place. [ and ] rotate, Esc to stop.`);
      itemsRender();
    }
    function itemsPoint(e) {
      updatePointer(e);
      const hits = raycaster.intersectObjects(modelGroup.children, true).filter(h => h.object.isMesh && h.face);
      for (const h of hits) {
        const n = h.face.normal.clone().transformDirection(h.object.matrixWorld);
        if (n.y > 0.85) return h.point.clone();
        break;
      }
      const pt = new THREE.Vector3();
      return raycaster.ray.intersectPlane(groundPlane, pt) ? pt : null;
    }
    function itemsRotateSel(deg) {
      if (IT.placing) { IT.placeRot += deg * Math.PI / 180; if (IT.ghost) IT.ghost.rotation.y = IT.placeRot; return; }
      const o = findObj(selectedId);
      if (o && o.kind === 'item') { o.rot = (o.rot || 0) + deg * Math.PI / 180; pushHistory(); rebuildScene(); }
    }
    function itemsScaleSel(f) {
      const o = findObj(selectedId);
      if (!o || o.kind !== 'item') return;
      const d = ITEM_MAP[o.itemType];
      o.s = Math.min(3, Math.max(0.3, (o.s || 1) * f));
      o.w = d.w * o.s; o.h = d.h * o.s; o.d = d.d * o.s;
      pushHistory(); rebuildScene();
    }
    function itemsDupSel() {
      const o = findObj(selectedId);
      if (!o || o.kind !== 'item') return;
      const c = { ...o, id: uid(), x: o.x + o.w + 0.2 };
      state.objects.push(c); selectedId = c.id; pushHistory(); rebuildScene();
    }
    function itemsDelSel() {
      const o = findObj(selectedId);
      if (!o || o.kind !== 'item') return;
      state.objects = state.objects.filter(x => x.id !== o.id); selectedId = null; pushHistory(); rebuildScene();
    }
    function itemsSelChanged() {
      if (!itemsReady || !IT.panel || getComputedStyle(IT.panel).display === 'none') return;
      const o = findObj(selectedId);
      const bar = IT.panel.querySelector('#it-sel');
      const on = !!o && o.kind === 'item';
      bar.style.display = on ? '' : 'none';
      if (on) IT.panel.querySelector('#it-sel-name').textContent = `${o.name} · ${(o.s || 1).toFixed(2)}×`;
    }

    // ---- panel ----
    function itemsRender() {
      const grid = IT.panel.querySelector('#it-grid');
      IT.panel.querySelectorAll('.it-cat').forEach(b => b.classList.toggle('on', b.dataset.cat === IT.cat && !IT.q));
      const q = IT.q.trim().toLowerCase();
      const list = ITEM_DEFS.filter(d => q ? d.name.toLowerCase().includes(q) : d.cat === IT.cat);
      grid.innerHTML = list.map(d => `<div class="it-card${IT.placing === d.id ? ' on' : ''}" data-id="${d.id}" title="Click, then click in the model to place">
        <img src="${itemThumb(d.id)}" alt="${d.name}"><div class="n">${d.name}</div><div class="s">${d.w.toFixed(1)} × ${d.d.toFixed(1)} × ${d.h.toFixed(1)} m</div></div>`).join('') || '<div style="padding:10px;color:#8fa0b5">No items match.</div>';
      grid.querySelectorAll('.it-card').forEach(c => c.onclick = () => (IT.placing === c.dataset.id ? itemsStopPlacing() : itemsStartPlacing(c.dataset.id)));
      itemsSelChanged();
    }
    function itemsToggle(show) {
      if (!itemsReady) return;
      const on = show == null ? getComputedStyle(IT.panel).display === 'none' : show;
      IT.panel.style.display = on ? 'flex' : 'none';
      if (on) itemsRender(); else if (IT.placing) itemsStopPlacing();
      const b = document.getElementById('cad-items'); if (b) b.classList.toggle('on', on);
    }
    function itemsInit() {
      const st = document.createElement('style');
      st.textContent = `
#it-panel { position:absolute; left:10px; top:34px; bottom:12px; width:318px; z-index:20; display:none; flex-direction:column; background:rgba(35,44,56,.97); border:1px solid #46546a; border-radius:6px; color:#e5ecf4; font:12px Inter,system-ui,sans-serif; box-shadow:0 8px 24px rgba(0,0,0,.45); }
#it-panel .hd { display:flex; align-items:center; padding:8px 10px; border-bottom:1px solid #394558; font-weight:700; }
#it-panel .hd span.x { margin-left:auto; cursor:pointer; font-size:18px; line-height:1; color:#aeb9c8; }
#it-panel .search { padding:8px 10px 4px; } #it-panel .search input { width:100%; height:26px; padding:0 8px; background:#1d2530 !important; color:#e5ecf4; border:1px solid #46546a; border-radius:3px; }
#it-panel .cats { display:flex; flex-wrap:wrap; gap:4px; padding:4px 10px 8px; }
#it-panel .it-cat { padding:3px 9px; border-radius:11px; background:#2f3a49; color:#c3cdd9; cursor:pointer; font-size:11px; }
#it-panel .it-cat.on { background:#2b5da8; color:#fff; }
#it-grid { flex:1; overflow:auto; display:grid; grid-template-columns:1fr 1fr; gap:8px; padding:4px 10px 10px; align-content:start; }
.it-card { background:#2b3544; border:1px solid #3c4859; border-radius:5px; padding:5px; cursor:pointer; }
.it-card:hover { border-color:#4a90e2; } .it-card.on { border-color:#38bdf8; box-shadow:0 0 0 1px #38bdf8; background:#26466f; }
.it-card img { width:100%; border-radius:3px; display:block; } .it-card .n { font-weight:600; margin-top:4px; } .it-card .s { font-size:10px; color:#8fa0b5; }
#it-sel { border-top:1px solid #394558; padding:8px 10px; display:none; }
#it-sel .row { display:flex; flex-wrap:wrap; gap:5px; margin-top:6px; }
#it-sel button, #it-panel .foot button { height:24px; padding:0 9px; border-radius:3px; border:1px solid #46546a; background:#2f3a49; color:#e5ecf4; cursor:pointer; font-size:11px; }
#it-sel button:hover, #it-panel .foot button:hover { background:#3c4b60; }
#it-panel .foot { border-top:1px solid #394558; padding:6px 10px; color:#8fa0b5; font-size:10px; line-height:1.4; }`;
      document.head.appendChild(st);
      const p = document.createElement('div');
      p.id = 'it-panel';
      p.innerHTML = `<div class="hd">Items library <span class="x" id="it-x">×</span></div>
        <div class="search"><input id="it-q" placeholder="Search items (sofa, car, tree...)"></div>
        <div class="cats">${IT_CATS.map(c => `<div class="it-cat" data-cat="${c}">${c}</div>`).join('')}</div>
        <div id="it-grid"></div>
        <div id="it-sel"><b id="it-sel-name"></b><div class="row">
          <button data-a="rl">⟲ Rotate</button><button data-a="rr">⟳ Rotate</button><button data-a="s-">Smaller</button><button data-a="s+">Larger</button>
          <button data-a="mv">Move</button><button data-a="dup">Duplicate</button><button data-a="del">Delete</button></div></div>
        <div class="foot">Pick an item, then click in the model to place it (it lands on the ground or on top of a surface). Keys: [ and ] rotate, Esc stops. Items show in plans and in the cost estimate.</div>`;
      wrap.appendChild(p);
      IT.panel = p;
      p.querySelectorAll('.it-cat').forEach(b => b.onclick = () => { IT.cat = b.dataset.cat; IT.q = ''; p.querySelector('#it-q').value = ''; itemsRender(); });
      p.querySelector('#it-q').oninput = (e) => { IT.q = e.target.value; itemsRender(); };
      p.querySelector('#it-x').onclick = () => itemsToggle(false);
      p.addEventListener('pointerdown', e => e.stopPropagation());
      p.addEventListener('wheel', e => e.stopPropagation());
      p.querySelector('#it-sel').addEventListener('click', (e) => {
        const a = e.target.dataset && e.target.dataset.a; if (!a) return;
        ({ rl: () => itemsRotateSel(-15), rr: () => itemsRotateSel(15), 's-': () => itemsScaleSel(0.9), 's+': () => itemsScaleSel(1.1),
           mv: () => setTool('move'), dup: itemsDupSel, del: itemsDelSel })[a]();
      });
      // ghost follows the pointer
      renderer.domElement.addEventListener('pointermove', (e) => {
        if (!IT.placing || !IT.ghost) return;
        const pt = itemsPoint(e);
        if (!pt) { IT.ghost.visible = false; return; }
        IT.ghost.position.set(Math.round(pt.x * 20) / 20, pt.y, Math.round(pt.z * 20) / 20);
        IT.ghost.visible = true;
      });
      // place on click (capture so the normal select / tool handlers don't also run)
      window.addEventListener('pointerdown', (e) => {
        if (!IT.placing || e.target !== renderer.domElement || e.button !== 0) return;
        e.stopImmediatePropagation(); e.preventDefault();
        const pt = itemsPoint(e);
        if (!pt) return;
        const d = ITEM_MAP[IT.placing];
        const id = uid();
        state.objects.push({ id, name: d.name, kind: 'item', itemType: d.id, x: Math.round(pt.x * 20) / 20, y: pt.y, z: Math.round(pt.z * 20) / 20,
          rot: IT.placeRot, s: 1, w: d.w, h: d.h, d: d.d, matId: state.activeMatId, layerId: state.activeLayerId });
        selectedId = id;
        pushHistory(); rebuildScene();
      }, true);
      window.addEventListener('keydown', (e) => {
        if (!itemsReady || /INPUT|TEXTAREA|SELECT/.test((e.target.tagName || ''))) return;
        if (e.key === 'Escape' && IT.placing) { itemsStopPlacing(); return; }
        if (e.key === '[' || e.key === ']') itemsRotateSel(e.key === '[' ? -15 : 15);
      });
      const b = document.getElementById('cad-items');
      if (b) b.onclick = () => itemsToggle();
      MENUS.draw && MENUS.draw.unshift(['Items Library...', () => itemsToggle(true)]);
      itemsReady = true;
    }

    renderMaterials();
    renderLayers();
    cadInit();
    peInit();
    itemsInit();
    rebuildScene();
    setViewPreset('SW Isometric', true);

    function animate() {
      requestAnimationFrame(animate);
      if (studioHidden()) return;
      if (typeof cadTween === 'function') cadTween();
      controls.update();
      renderer.render(scene, camera);
      if (typeof cadFrame === 'function') cadFrame();
    }
    animate();