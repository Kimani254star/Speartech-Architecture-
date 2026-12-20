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
      realistic: true,
      showEdges: false,
      showAxes: true,
      showGrid: false,
      shadows: true,
    };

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
      scene.background = real ? null : new THREE.Color(0xffffff);
      scene.fog = real ? new THREE.Fog(HAZE, 90, 260) : null;
      scene.environment = real && envRT ? envRT.texture : null;
      scene.environmentIntensity = 0.55;
      renderer.toneMapping = real ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
      renderer.toneMappingExposure = 0.85;
      ambient.intensity = real ? 0 : 0.72;
      hemi.intensity = real ? 0.55 : 0;
      sun.intensity = real ? 2.6 : 1.05;
      const b = document.getElementById('btn-real');
      if (b) b.className = `px-2.5 py-0.5 text-[11px] font-semibold border rounded-sm mr-2 ${state.realistic !== false ? 'bg-emerald-600 text-white border-emerald-700' : 'bg-white/80 hover:bg-white text-slate-800 border-slate-400'}`;
    }

    const axesHelper = new THREE.AxesHelper(10);
    scene.add(axesHelper);

    const gridHelper = new THREE.GridHelper(40, 40, 0x64748b, 0xcbd5e1);
    gridHelper.visible = false;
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
      const { ghost = false, selected = false, hidden = false } = opts;
      const g = new THREE.Group();
      const frameMat = ghost ? ghostMat() : new THREE.MeshStandardMaterial({
        color: hidden ? 0xffffff : 0xf1f5f9, roughness: 0.5,
        emissive: selected ? 0x1d4ed8 : 0x000000, emissiveIntensity: selected ? 0.35 : 0,
      });
      const glassMat = ghost ? ghostMat() : new THREE.MeshStandardMaterial({
        color: hidden ? 0xe0f2fe : 0x7fb7d9, transparent: true, opacity: 0.45,
        roughness: 0.08, metalness: 0.5, depthWrite: false,
      });
      const f = 0.07, depth = 0.14;
      const add = (mat, bw, bh, bd, x, y, z, shadow = true) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
        m.position.set(x, y, z);
        m.castShadow = shadow && !ghost;
        m.receiveShadow = !ghost;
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
        color: selected ? 0x2563eb : 0x1e293b, roughness: 0.45, metalness: 0.15,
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

      for (const obj of state.objects) {
        if (layerVis[obj.layerId] === false) continue;

        if (obj.kind === 'line') {
          const geom = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(...obj.a),
            new THREE.Vector3(...obj.b),
          ]);
          const mat = new THREE.LineBasicMaterial({ color: obj.id === selectedId ? 0x2563eb : 0x0f172a });
          const line = new THREE.Line(geom, mat);
          line.userData.id = obj.id;
          modelGroup.add(line);
          continue;
        }

        if (obj.kind === 'window' || obj.kind === 'door') {
          const wg = (obj.kind === 'door' ? buildDoorGroup : buildWindowGroup)(obj.w, obj.h, { selected: obj.id === selectedId, hidden: state.hiddenLine });
          wg.position.set(obj.x, obj.y, obj.z);
          wg.rotation.y = obj.rot || 0;
          wg.userData.id = obj.id;
          modelGroup.add(wg);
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
            color: state.hiddenLine ? 0xf8fafc : 0xffffff,
            map: state.hiddenLine ? null : rdef.texture,
            bumpMap: state.hiddenLine ? null : rdef.bump, bumpScale: 2,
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
              new THREE.LineBasicMaterial({ color: obj.id === selectedId ? 0x2563eb : 0x0f172a })
            ));
          }
          modelGroup.add(rmesh);
          continue;
        }

        const geom = obj.kind === 'wall' ? makeWallGeometry(obj) : new THREE.BoxGeometry(obj.w, obj.h, obj.d);
        const mdef = getMatDef(obj.matId);
        const mat = new THREE.MeshStandardMaterial({
          color: state.hiddenLine ? 0xf8fafc : 0xffffff,
          map: state.hiddenLine ? null : mdef.texture,
          bumpMap: state.hiddenLine ? null : mdef.bump, bumpScale: 2,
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
          const edgeMat = new THREE.LineBasicMaterial({ color: obj.id === selectedId ? 0x2563eb : 0x0f172a });
          mesh.add(new THREE.LineSegments(edges, edgeMat));
        }
        modelGroup.add(mesh);
      }
      updateEntityInfo();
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
        if (obj && (isBoxLike(obj) || obj.kind === 'roof') && raycaster.ray.intersectPlane(groundPlane, pt)) {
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
        ['Realistic Rendering', () => { state.realistic = true; state.hiddenLine = false; rebuildScene(); }],
        ['Flat Shading (classic)', () => { state.realistic = false; rebuildScene(); }],
        ['Shaded with Textures', () => { state.hiddenLine = false; rebuildScene(); }],
        ['Hidden Line', () => { state.hiddenLine = true; rebuildScene(); }],
        ['Toggle Axes', () => { state.showAxes = !state.showAxes; document.getElementById('chk-axes').checked = state.showAxes; rebuildScene(); }],
      ],
      camera: [
        ['Zoom Extents', () => { goto3d(); camera.position.set(...SCENES_CAM[0].pos); controls.target.set(...SCENES_CAM[0].target); controls.update(); }],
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
      document.querySelectorAll('#scene-tabs .scene-tab').forEach(tab => {
        tab.onclick = () => {
          document.querySelectorAll('#scene-tabs .scene-tab').forEach(t => t.classList.remove('active'));
          tab.classList.add('active');
          const idx = Number(tab.dataset.scene) || 0;
          const cam = SCENES_CAM[idx % SCENES_CAM.length];
          goto3d();
          camera.position.set(...cam.pos);
          controls.target.set(...cam.target);
          controls.update();
          document.getElementById('status-prompt').textContent = `Switched to scene: ${tab.textContent}`;
        };
      });
    }
    bindSceneTabs();
    document.getElementById('btn-add-scene').onclick = () => {
      const tabsWrap = document.getElementById('scene-tabs');
      const addBtn = document.getElementById('btn-add-scene');
      const idx = tabsWrap.querySelectorAll('.scene-tab').length;
      goto3d();
      SCENES_CAM.push({ pos: [...camera.position], target: [...controls.target] });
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
    if (btnReal) btnReal.onclick = () => { state.realistic = state.realistic === false; state.hiddenLine = false; rebuildScene(); };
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

    renderMaterials();
    renderLayers();
    rebuildScene();

    function animate() {
      requestAnimationFrame(animate);
      if (studioHidden()) return;
      controls.update();
      renderer.render(scene, camera);
    }
    animate();