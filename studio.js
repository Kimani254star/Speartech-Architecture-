    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
    import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
    import { OBJExporter } from 'three/addons/exporters/OBJExporter.js';
    import { Sky } from 'three/addons/objects/Sky.js';

    const studioRoot = document.getElementById('studioRoot');
    const studioHidden = () => studioRoot.classList.contains('hidden');
    const STORAGE_KEY = 'acacia_pro_en_scene_v1';
    const uid = () => Math.random().toString(36).slice(2, 10);
    const snap = (v) => (snapLock ? v : Math.round(v * 4) / 4);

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
      } else if (kind === 'wood') {
        const ph = TEX / 4;
        for (let r = 0; r < 4; r++) {
          ctx.fillStyle = shade(hex, 0.88 + Math.random() * 0.24);
          ctx.fillRect(0, r * ph + 1, TEX, ph - 2);
          for (let i = 0; i < 26; i++) {
            ctx.strokeStyle = shade(hex, 0.68 + Math.random() * 0.25); ctx.globalAlpha = 0.35; ctx.lineWidth = 1;
            const y = r * ph + 3 + Math.random() * (ph - 6);
            ctx.beginPath(); ctx.moveTo(0, y);
            ctx.bezierCurveTo(TEX * 0.3, y + (Math.random() - 0.5) * 7, TEX * 0.6, y + (Math.random() - 0.5) * 7, TEX, y + (Math.random() - 0.5) * 4);
            ctx.stroke();
          }
          ctx.globalAlpha = 1;
          ctx.fillStyle = shade(hex, 0.42); ctx.fillRect(0, r * ph, TEX, 2);
          ctx.fillRect(((r * 173) % 400) + 40, r * ph, 2, ph);
        }
        addGrain(ctx, 10, false);
      } else if (kind === 'tile' || kind === 'mosaic') {
        const n = kind === 'tile' ? 4 : 16, sz = TEX / n, g = kind === 'tile' ? 3 : 1;
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
          ctx.fillStyle = shade(hex, kind === 'tile' ? 0.96 + Math.random() * 0.08 : 0.8 + Math.random() * 0.4);
          ctx.fillRect(c * sz + g, r * sz + g, sz - 2 * g, sz - 2 * g);
        }
        addGrain(ctx, 8, false);
      } else if (kind === 'checker') {
        const n = 4, sz = TEX / n;
        for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { ctx.fillStyle = (r + c) % 2 ? mortar : hex; ctx.fillRect(c * sz, r * sz, sz, sz); }
        addGrain(ctx, 8, false);
      } else if (kind === 'terrazzo') {
        ctx.fillStyle = hex; ctx.fillRect(0, 0, TEX, TEX);
        const cols = ['#8b8f96', '#c9b79c', '#f2efe9', '#5d6168', '#b88a6a', '#a7b4a0'];
        for (let i = 0; i < 650; i++) {
          ctx.fillStyle = cols[i % cols.length]; const x = Math.random() * TEX, y = Math.random() * TEX, r = 1.5 + Math.random() * 4.5;
          ctx.beginPath(); ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * 0.4); ctx.lineTo(x - r * 0.8, y + r); ctx.closePath(); ctx.fill();
        }
        addGrain(ctx, 8, false);
      } else if (kind === 'marble') {
        ctx.fillStyle = hex; ctx.fillRect(0, 0, TEX, TEX);
        const vein = lum(hex) > 128 ? shade(hex, 0.7) : shade(hex, 2.0);
        for (let i = 0; i < 9; i++) {
          ctx.strokeStyle = vein; ctx.globalAlpha = 0.25 + Math.random() * 0.35; ctx.lineWidth = 0.8 + Math.random() * 2.4;
          ctx.beginPath(); let x = Math.random() * TEX, y = 0; ctx.moveTo(x, y);
          for (let k = 0; k < 8; k++) { x += (Math.random() - 0.5) * 110; y += TEX / 8; ctx.lineTo(x, y); }
          ctx.stroke();
        }
        ctx.globalAlpha = 1; addGrain(ctx, 7, true);
      } else if (kind === 'granite') {
        ctx.fillStyle = hex; ctx.fillRect(0, 0, TEX, TEX);
        for (let i = 0; i < 5000; i++) { ctx.fillStyle = shade(hex, 0.5 + Math.random() * 1.1); ctx.fillRect(Math.random() * TEX, Math.random() * TEX, 1 + Math.random() * 2, 1 + Math.random() * 2); }
        addGrain(ctx, 18, true);
      } else if (kind === 'slate') {
        for (let r = 0; r < 5; r++) { let x = 0; while (x < TEX) { const w = 60 + Math.random() * 120; ctx.fillStyle = shade(hex, 0.8 + Math.random() * 0.35); ctx.fillRect(x + 2, r * TEX / 5 + 2, w - 4, TEX / 5 - 4); x += w; } }
        addGrain(ctx, 22, true);
      } else if (kind === 'rooftile') {
        const rows = 8, h = TEX / rows, w = TEX / 4;
        for (let r = 0; r < rows; r++) for (let c = -1; c < 5; c++) {
          const x = c * w + (r % 2) * w / 2;
          ctx.fillStyle = shade(hex, 0.86 + Math.random() * 0.26); ctx.fillRect(x + 1, r * h, w - 2, h);
          ctx.fillStyle = shade(hex, 0.55); ctx.fillRect(x + 1, r * h + h - 4, w - 2, 4);
        }
        addGrain(ctx, 14, false);
      } else if (kind === 'corrugated') {
        const n = 16, w = TEX / n;
        for (let i = 0; i < n; i++) {
          const g = ctx.createLinearGradient(i * w, 0, (i + 1) * w, 0);
          g.addColorStop(0, shade(hex, 0.7)); g.addColorStop(0.5, shade(hex, 1.2)); g.addColorStop(1, shade(hex, 0.7));
          ctx.fillStyle = g; ctx.fillRect(i * w, 0, w, TEX);
        }
        addGrain(ctx, 9, false);
      } else if (kind === 'thatch') {
        ctx.fillStyle = shade(hex, 0.7); ctx.fillRect(0, 0, TEX, TEX);
        for (let i = 0; i < 6500; i++) {
          ctx.strokeStyle = shade(hex, 0.6 + Math.random() * 0.75); ctx.lineWidth = 1 + Math.random();
          const x = Math.random() * TEX, y = Math.random() * TEX;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (Math.random() - 0.5) * 6, y + 10 + Math.random() * 14); ctx.stroke();
        }
        addGrain(ctx, 10, false);
      } else if (kind === 'sand') {
        ctx.fillStyle = hex; ctx.fillRect(0, 0, TEX, TEX);
        for (let i = 0; i < 6000; i++) { ctx.fillStyle = shade(hex, 0.8 + Math.random() * 0.4); ctx.fillRect(Math.random() * TEX, Math.random() * TEX, 1.5, 1.5); }
        addGrain(ctx, 16, true);
      } else if (kind === 'gravel' || kind === 'cobble') {
        ctx.fillStyle = shade(hex, 0.45); ctx.fillRect(0, 0, TEX, TEX);
        const cnt = kind === 'gravel' ? 520 : 56, rr = kind === 'gravel' ? [3, 8] : [32, 22];
        for (let i = 0; i < cnt; i++) {
          ctx.fillStyle = shade(hex, 0.7 + Math.random() * 0.6);
          const r = rr[0] + Math.random() * rr[1];
          ctx.beginPath(); ctx.ellipse(Math.random() * TEX, Math.random() * TEX, r, r * (0.7 + Math.random() * 0.3), Math.random() * 3, 0, 6.3); ctx.fill();
        }
        addGrain(ctx, 16, false);
      } else if (kind === 'water') {
        ctx.fillStyle = hex; ctx.fillRect(0, 0, TEX, TEX);
        for (let i = 0; i < 70; i++) {
          ctx.strokeStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.28)' : 'rgba(0,40,80,0.18)'; ctx.lineWidth = 1 + Math.random() * 2;
          const y = Math.random() * TEX; ctx.beginPath(); ctx.moveTo(0, y);
          for (let x = 0; x <= TEX; x += 32) ctx.lineTo(x, y + Math.sin(x * 0.04 + i) * 5);
          ctx.stroke();
        }
      } else if (kind === 'metal') {
        ctx.fillStyle = hex; ctx.fillRect(0, 0, TEX, TEX);
        for (let i = 0; i < 700; i++) { ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)'; ctx.fillRect(0, Math.random() * TEX, TEX, 1); }
        addGrain(ctx, 6, false);
      } else if (kind === 'plaster') {
        ctx.fillStyle = hex; ctx.fillRect(0, 0, TEX, TEX); addGrain(ctx, 12, true);
      } else if (kind === 'concrete') {
        ctx.fillStyle = hex; ctx.fillRect(0, 0, TEX, TEX); addGrain(ctx, 26, true);
        ctx.fillStyle = shade(hex, 0.7); ctx.fillRect(TEX / 2 - 1, 0, 2, TEX); ctx.fillRect(0, TEX / 2 - 1, TEX, 2);
        for (const [x, y] of [[TEX / 4, TEX / 4], [3 * TEX / 4, TEX / 4], [TEX / 4, 3 * TEX / 4], [3 * TEX / 4, 3 * TEX / 4]]) { ctx.beginPath(); ctx.arc(x, y, 4, 0, 6.3); ctx.fill(); }
      } else if (kind === 'blocks') {
        const rows = 4, h = TEX / rows, w = TEX / 2;
        for (let r = 0; r < rows; r++) for (let c = -1; c < 2; c++) {
          ctx.fillStyle = shade(hex, 0.92 + Math.random() * 0.16); ctx.fillRect(c * w + (r % 2) * w / 2 + 2, r * h + 2, w - 4, h - 4);
        }
        addGrain(ctx, 20, true);
      } else if (kind === 'solid') {
        ctx.fillStyle = hex; ctx.fillRect(0, 0, TEX, TEX);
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


    // [id, name, category, texture kind, hex, mortar/second colour, description, roughness, metalness, opacity]
    const MORE_MATS = [
      // paint colours (solid)
      ...[['pure_white','Pure White','#ffffff'],['warm_white','Warm White','#f5f0e6'],['ivory','Ivory','#f3ead3'],['cream','Cream','#efe3c2'],['light_grey','Light Grey','#d4d8de'],['silver_grey','Silver Grey','#b4bac4'],['mid_grey','Mid Grey','#8a919c'],['charcoal','Charcoal','#3d4450'],['jet_black','Jet Black','#1b1e24'],
        ['brick_paint','Brick Red','#a33b2f'],['crimson','Crimson','#b71c35'],['terracotta_paint','Terracotta','#c8643f'],['coral','Coral','#f0735a'],['rose','Rose','#e8a0b0'],['burgundy','Burgundy','#6e1f2d'],
        ['orange','Orange','#f28c28'],['amber','Amber','#f2b134'],['sunflower','Sunflower','#f6d338'],['lemon','Lemon','#f5ee7a'],['mustard','Mustard','#c9a227'],['sand_paint','Sand','#d8c08e'],['beige','Beige','#d9c7a5'],
        ['forest','Forest Green','#2f6b3a'],['emerald','Emerald','#1f9d63'],['olive','Olive','#7a8a3a'],['lime','Lime','#8dcf3f'],['mint','Mint','#a8dcc0'],['sage','Sage','#9caf88'],['teal','Teal','#1f8a8a'],
        ['navy','Navy','#1f3a68'],['royal_blue','Royal Blue','#2f5fb8'],['sky_blue','Sky Blue','#6fb1e3'],['baby_blue','Baby Blue','#bcd8f0'],['cyan','Cyan','#35b8d6'],['steel_blue','Steel Blue','#5a7fa6'],
        ['violet','Violet','#7a4fb0'],['lavender','Lavender','#b9a7dc'],['plum','Plum','#5d2a63'],['magenta','Magenta','#c2368f'],
        ['chocolate','Chocolate','#5b3a29'],['coffee','Coffee','#7b5a44'],['tan','Tan','#b88a5a'],['khaki','Khaki','#b6a775'],['sandstone_paint','Sandstone','#c9a77e']
      ].map(([id, name, hex]) => [id, name, 'colors', 'solid', hex, hex, 'Paint colour ' + hex.toUpperCase(), 0.75, 0, 1]),
      // wood
      ...[['oak','Oak Planks','#b78a54'],['walnut','Walnut','#5f4129'],['teak','Teak','#a0723d'],['mahogany','Mahogany','#6d2f22'],['pine','Pine','#d8b377'],['bamboo','Bamboo','#cdb26a'],['ebony','Ebony','#2b211c'],['whitewash','Whitewashed Wood','#e6dccb'],['cedar','Cedar','#b5693a'],['deck_wood','Dark Timber Deck','#5a4630'],['parquet','Parquet Floor','#a37a4a'],['plywood','Plywood','#d6b98a']
      ].map(([id, name, hex]) => [id, name, 'wood', 'wood', hex, shade(hex, 0.5).replace(/rgb\((\d+),(\d+),(\d+)\)/, (m, r, g, b) => '#' + [r, g, b].map(v => (+v).toString(16).padStart(2, '0')).join('')), name + ' board', 0.65, 0, 1]),
      // concrete & plaster
      ['smooth_conc','Smooth Concrete','concrete','plaster','#b8bcc2','#b8bcc2','Smooth cast concrete',0.85,0,1],
      ['exposed_conc','Exposed Concrete','concrete','concrete','#9da1a8','#9da1a8','Board-marked concrete with tie holes',0.9,0,1],
      ['white_plaster','White Plaster','concrete','plaster','#f3f1ec','#f3f1ec','Painted white plaster',0.9,0,1],
      ['cream_plaster','Cream Plaster','concrete','plaster','#ecdfbf','#ecdfbf','Warm cream plaster',0.9,0,1],
      ['sand_render','Sand Render','concrete','plaster','#d6c3a0','#d6c3a0','Sand coloured render',0.95,0,1],
      ['grey_render','Grey Render','concrete','plaster','#a9aeb5','#a9aeb5','Grey cement render',0.95,0,1],
      ['screed','Polished Screed','concrete','plaster','#8f949b','#8f949b','Polished floor screed',0.4,0,1],
      ['stucco','Terracotta Stucco','concrete','plaster','#d89b72','#d89b72','Terracotta stucco',0.95,0,1],
      ['white_block','Whitewashed Block','concrete','blocks','#e9e6df','#c9c6bf','Whitewashed concrete block',0.95,0,1],
      ['cement_block','Cement Block','concrete','blocks','#a2a6ab','#7d8186','Plain cement block wall',0.95,0,1],
      // tiles & floors
      ['tile_white','White Ceramic Tile','tile','tile','#f1f3f5','#c9ced6','Glossy white tile',0.25,0,1],
      ['tile_cream','Cream Tile','tile','tile','#eadfc5','#c9bd9f','Cream floor tile',0.35,0,1],
      ['tile_grey','Grey Tile','tile','tile','#9aa1ab','#6c727b','Grey porcelain tile',0.35,0,1],
      ['tile_black','Black Tile','tile','tile','#22262d','#0f1115','Black tile',0.25,0,1],
      ['tile_terra','Terracotta Tile','tile','tile','#b9603d','#8e4a30','Terracotta floor tile',0.7,0,1],
      ['mosaic_blue','Blue Mosaic','tile','mosaic','#3b78b0','#e8edf2','Blue mosaic tile',0.3,0,1],
      ['checker','Black and White Checker','tile','checker','#f1f3f5','#1f2329','Chequerboard floor',0.3,0,1],
      ['terrazzo','Terrazzo','tile','terrazzo','#d9d6cf','#d9d6cf','Terrazzo with chips',0.35,0,1],
      ['marble_white','White Marble','tile','marble','#ecebe8','#ecebe8','Polished white marble',0.15,0,1],
      ['marble_black','Black Marble','tile','marble','#25272b','#25272b','Polished black marble',0.15,0,1],
      ['marble_green','Green Marble','tile','marble','#3d6b55','#3d6b55','Polished green marble',0.15,0,1],
      ['granite','Granite','tile','granite','#6f6a66','#6f6a66','Speckled granite',0.3,0,1],
      ['slate_tile','Slate Tile','tile','slate','#4a525b','#2b3036','Natural slate',0.6,0,1],
      ['paving_brick','Paving Brick','tile','brick','#a5553f','#6b6560','Brick paviors',0.9,0,1],
      // metal & glass
      ['steel','Steel','metal','metal','#9aa5b1','#9aa5b1','Brushed steel',0.35,0.9,1],
      ['stainless','Stainless Steel','metal','metal','#c3cad3','#c3cad3','Stainless steel',0.25,0.95,1],
      ['aluminium','Aluminium','metal','metal','#b9c0c9','#b9c0c9','Anodised aluminium',0.35,0.85,1],
      ['copper','Copper','metal','metal','#b87333','#b87333','Copper sheet',0.35,0.9,1],
      ['brass','Brass','metal','metal','#c9a24b','#c9a24b','Brass',0.3,0.9,1],
      ['zinc','Zinc','metal','metal','#8e99a3','#8e99a3','Zinc cladding',0.45,0.8,1],
      ['black_steel','Black Steel','metal','metal','#2a2d33','#2a2d33','Powder-coated black steel',0.45,0.7,1],
      ['corr_iron','Galvanised Iron Sheet','metal','corrugated','#8c97a3','#8c97a3','Corrugated galvanised iron',0.4,0.8,1],
      ['glass_clear','Clear Glass','metal','solid','#bfe3f0','#bfe3f0','Clear glazing',0.05,0,0.35],
      ['glass_blue','Blue Glass','metal','solid','#5aa0d0','#5aa0d0','Blue tinted glazing',0.05,0,0.45],
      ['glass_green','Green Glass','metal','solid','#6cc3a8','#6cc3a8','Green tinted glazing',0.05,0,0.45],
      ['glass_bronze','Bronze Glass','metal','solid','#b58b5a','#b58b5a','Bronze tinted glazing',0.05,0,0.45],
      ['mirror','Mirror','metal','solid','#dfe9f1','#dfe9f1','Mirror',0.03,1,1],
      // roofing
      ['roof_clay_red','Red Clay Tile','roof','rooftile','#b5532f','#7a3620','Red clay roof tile',0.8,0,1],
      ['roof_clay_brown','Brown Clay Tile','roof','rooftile','#7a4a32','#4a2c1e','Brown clay roof tile',0.8,0,1],
      ['roof_terra','Terracotta Tile','roof','rooftile','#cf6d3e','#8e4524','Terracotta roof tile',0.8,0,1],
      ['roof_concrete','Concrete Roof Tile','roof','rooftile','#7d8187','#4f5359','Concrete roof tile',0.85,0,1],
      ['roof_shingle','Charcoal Shingle','roof','rooftile','#3a3f47','#1e2127','Asphalt shingle',0.9,0,1],
      ['roof_iron_red','Red Iron Sheet','roof','corrugated','#a8362b','#a8362b','Red corrugated iron roof',0.45,0.5,1],
      ['roof_iron_green','Green Iron Sheet','roof','corrugated','#3b7a4f','#3b7a4f','Green corrugated iron roof',0.45,0.5,1],
      ['roof_iron_blue','Blue Iron Sheet','roof','corrugated','#2f5f9e','#2f5f9e','Blue corrugated iron roof',0.45,0.5,1],
      ['roof_iron_grey','Grey Iron Sheet','roof','corrugated','#9aa1a9','#9aa1a9','Grey corrugated iron roof',0.45,0.6,1],
      ['roof_makuti','Makuti Thatch','roof','thatch','#b59a5b','#7a6638','Coastal makuti thatch',1,0,1],
      ['roof_green','Green Roof','roof','grass','#5a8f3c','#5a8f3c','Planted green roof',1,0,1],
      // ground & landscape
      ['lawn','Lawn Grass','ground','grass','#5f9e3f','#5f9e3f','Fresh lawn',1,0,1],
      ['dry_grass','Dry Grass','ground','grass','#b5ad63','#b5ad63','Dry savannah grass',1,0,1],
      ['sand','Sand','ground','sand','#e0cf9f','#e0cf9f','Beach sand',1,0,1],
      ['gravel','Gravel','ground','gravel','#9a9690','#9a9690','Crushed gravel',1,0,1],
      ['red_soil','Red Soil (murram)','ground','soil','#a2492f','#a2492f','Red murram earth',1,0,1],
      ['black_soil','Black Cotton Soil','ground','soil','#3b2f2a','#3b2f2a','Black cotton soil',1,0,1],
      ['mulch','Mulch','ground','soil','#5a3b27','#5a3b27','Garden mulch',1,0,1],
      ['cobble','Cobblestone','ground','cobble','#8a8d92','#8a8d92','Cobble paving',0.95,0,1],
      ['paving_slab','Paving Slabs','ground','tile','#b0b3b8','#8b8e93','Concrete paving slabs',0.9,0,1],
      ['conc_path','Concrete Path','ground','plaster','#c4c6ca','#c4c6ca','Broom-finished concrete',0.9,0,1],
      ['water','Water','ground','water','#3a9fd0','#3a9fd0','Pool or pond water',0.1,0,0.75],
      // extra brick and cladding
      ['sandstone','Sandstone Block','brick','brick','#cfa876','#e5d3b3','Sandstone masonry',0.9,0,1],
      ['white_brick','White Brick','brick','brick','#e6e2d9','#bdb8ad','White painted brick',0.9,0,1],
      ['dark_brick','Dark Brick','brick','brick','#5a2e29','#2f2523','Dark engineering brick',0.85,0,1],
      ['yellow_brick','Yellow Brick','brick','brick','#c9a85a','#d6d3d1','Yellow London stock brick',0.9,0,1],
      ['limestone','Limestone Block','brick','brick','#d9cfb4','#b3a98f','Limestone masonry',0.9,0,1],
      ['quarry_stone','Machine-cut Stone','brick','brick','#a89f91','#d3cdc2','Machine-cut quarry stone',0.9,0,1],
      ['cedar_clad','Cedar Cladding','brick','cladding','#a8683a','#6f4424','Cedar boards',0.7,0,1],
      ['white_clad','White Cladding','brick','cladding','#eceff2','#b9bec6','White weatherboard',0.6,0,1],
      ['green_clad','Green Cladding','brick','cladding','#4d6b57','#2c3d32','Green weatherboard',0.6,0,1],
      ['blue_clad','Blue Cladding','brick','cladding','#46688f','#2a3e57','Blue weatherboard',0.6,0,1],
    ].map(([id, name, cat, kind, hex, mortar, desc, rough, metal, opacity]) => ({ id, name, cat, kind, hex, mortar, desc, rough, metal, opacity, solid: kind === 'solid' }));

    const MAT_BASE = [
      { id: 'lk_white', name: 'Lekki White Render', cat: 'stone', kind: 'solid', solid: true, hex: '#e9ebec', mortar: '#e9ebec', desc: 'Lekki White Render' },
      { id: 'lk_grey', name: 'Lekki Grey Render', cat: 'stone', kind: 'solid', solid: true, hex: '#85888c', mortar: '#85888c', desc: 'Lekki Grey Render' },
      { id: 'lk_char', name: 'Lekki Charcoal', cat: 'stone', kind: 'solid', solid: true, hex: '#3c4046', mortar: '#3c4046', desc: 'Lekki Charcoal' },
      { id: 'lk_black', name: 'Lekki Black Metal', cat: 'stone', kind: 'solid', solid: true, hex: '#17191d', mortar: '#17191d', desc: 'Lekki Black Metal' },
      { id: 'lk_tan', name: 'Lekki Tan Panel', cat: 'stone', kind: 'solid', solid: true, hex: '#d79c55', mortar: '#d79c55', desc: 'Lekki Tan Panel' },
      { id: 'lk_brown', name: 'Lekki Brown Panel', cat: 'stone', kind: 'solid', solid: true, hex: '#7a4a26', mortar: '#7a4a26', desc: 'Lekki Brown Panel' },
      { id: 'lk_blue', name: 'Lekki Blue Frame', cat: 'stone', kind: 'solid', solid: true, hex: '#11648c', mortar: '#11648c', desc: 'Lekki Blue Frame' },
      { id: 'lk_glass', name: 'Lekki Dark Glass', cat: 'stone', kind: 'solid', solid: true, hex: '#1c252c', mortar: '#1c252c', desc: 'Lekki Dark Glass' },
      { id: 'lk_road', name: 'Lekki Road', cat: 'stone', kind: 'solid', solid: true, hex: '#6f7276', mortar: '#6f7276', desc: 'Lekki Road' },
      { id: 'lk_lawn', name: 'Lekki Lawn', cat: 'stone', kind: 'solid', solid: true, hex: '#4f7a28', mortar: '#4f7a28', desc: 'Lekki Lawn' },
      { id: 'lk_leaf', name: 'Lekki Foliage', cat: 'stone', kind: 'solid', solid: true, hex: '#2f5f22', mortar: '#2f5f22', desc: 'Lekki Foliage' },
      { id: 'lk_rail', name: 'Lekki Glass Rail', cat: 'stone', kind: 'solid', solid: true, hex: '#8fb8c4', mortar: '#8fb8c4', desc: 'Balustrade glass', opacity: 0.45 },
      { id: 'lk_stripe', name: 'Lekki Grooved Cladding', cat: 'brick', kind: 'cladding', hex: '#7d8085', mortar: '#4b4f55', desc: 'Horizontal grey cladding' },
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
    ];
    // Textures are built lazily (first time a material is shown or used) so a large library stays fast to start.
    function lazyMat(m) {
      const texKind = ({ grass: 'grass', asphalt: 'asphalt', soil: 'soil' })[m.id] || m.kind;
      let built = null;
      const get = () => {
        if (built) return built;
        if (m.solid) {
          const c = document.createElement('canvas'); c.width = c.height = 64;
          const g = c.getContext('2d'); g.fillStyle = m.hex; g.fillRect(0, 0, 64, 64);
          if ((m.opacity || 1) < 1) { g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(0, 64); g.lineTo(64, 0); g.lineTo(64, 20); g.lineTo(20, 64); g.fill(); }
          return (built = { url: c.toDataURL(), tex: null, bump: null });
        }
        built = makeTexture(texKind, m.hex, m.mortar || m.hex);
        if (typeof maxAniso !== 'undefined') { built.tex.anisotropy = maxAniso; built.bump.anisotropy = maxAniso; }
        return built;
      };
      const out = { ...m };
      Object.defineProperties(out, {
        dataUrl: { get: () => get().url, enumerable: true },
        texture: { get: () => get().tex, enumerable: true },
        bump: { get: () => get().bump, enumerable: true },
      });
      return out;
    }
    const MAT_DEFS = [...MAT_BASE, ...MORE_MATS].map(lazyMat);
    // custom colours the user created are kept in this browser
    try {
      (JSON.parse(localStorage.getItem('archstudio_custom_mats_v1') || '[]')).forEach(c =>
        MAT_DEFS.push(lazyMat({ id: c.id, name: c.name, cat: 'custom', kind: 'solid', solid: true, hex: c.hex, mortar: c.hex, desc: 'Custom colour ' + c.hex.toUpperCase(), rough: c.rough, metal: c.metal, opacity: c.opacity })));
    } catch (e) { /* ignore */ }

    const SCENES_CAM = [
      { pos: [26, 20, 28], target: [0, 1, 0] },
      { pos: [-24, 18, 26], target: [0, 1, 0] },
      { pos: [0, 38, 12], target: [0, 0, 0] },
      { pos: [-19.5, 4.5, 27], target: [-0.8, 7.4, -1.5] },   // Lekki Apartment street view
      { pos: [30, 14, -20], target: [0, 2, 0] },
      { pos: [18, 18, 28], target: [0, 1, 0] },
    ];

    // ---- Lekki Apartment: 4 residential floors over open parking, boundary wall and gatehouse ----
    // Front (road) face looks +Z, long balcony side looks -X. Units are metres.
    function buildLekkiApartment() {
      const objs = [];
      const box = (name, x0, x1, y0, y1, z0, z1, matId, layerId = 'Building', extra) => {
        objs.push({ id: uid(), name, kind: 'box', x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: (z0 + z1) / 2, w: x1 - x0, h: y1 - y0, d: z1 - z0, matId, layerId, ...extra });
      };
      // Window on a face: 'f' = front (+Z, u runs along x), 's' = side (-X, u runs along z). p = wall plane.
      const win = (face, p, u0, u1, y0, y1) => {
        const part = (name, a, b, c, d, t, matId) => (face === 'f'
          ? box(name, a, b, c, d, p, p + t, matId, 'Windows')
          : box(name, p - t, p, c, d, a, b, matId, 'Windows'));
        part('Window glass', u0, u1, y0, y1, 0.04, 'lk_glass');
        part('Window frame', u0, u1, y1 - 0.08, y1, 0.09, 'lk_blue');
        part('Window frame', u0, u1, y0, y0 + 0.08, 0.09, 'lk_blue');
        const n = Math.max(1, Math.round((u1 - u0) / 0.75));
        for (let i = 0; i <= n; i++) { const c = u0 + (u1 - u0 - 0.07) * i / n; part('Window mullion', c, c + 0.07, y0, y1, 0.09, 'lk_blue'); }
      };
      const floors = [3, 6, 9, 12];

      // Ground, road, lawn
      box('Road', -30, 24, -0.2, 0, 7.2, 20, 'lk_road', 'Site');
      box('Paving', -7.5, 24, -0.2, 0.01, -18, 7.2, 'lk_road', 'Site');
      box('Lawn', -30, -7.5, -0.2, 0.03, -18, 7.2, 'lk_lawn', 'Site');

      // Parking columns
      for (const x of [-5.3, -1.5, 2, 5.1]) for (const z of [3.6, -0.5, -4.5, -8.5, -13.6]) box('Parking column', x, x + 0.3, 0, 3, z, z + 0.3, 'lk_grey', 'Structure');

      // Main volume (the balcony bays are recesses in the side face)
      box('First floor slab', -5.7, 5.6, 2.85, 3.15, -14.2, 4.2, 'lk_white', 'Structure');
      box('Core front', -5.5, 5.5, 3.15, 15, -0.2, 4, 'lk_white');
      box('Core middle', -4.3, 5.5, 3.15, 15, -2.6, -0.2, 'lk_white');
      box('Core dark bay', -5.5, 5.5, 3.15, 15, -7.8, -2.6, 'lk_white');
      box('Core rear', -4.6, 5.5, 3.15, 15, -14, -7.8, 'lk_stripe');

      // Front face: left bay (grey cladding)
      box('Cladding front left', -5.52, -1.7, 3.15, 15, 3.95, 4.06, 'lk_stripe', 'Facade');
      box('White pier', -1.7, -1.35, 3.15, 15.3, 3.9, 4.25, 'lk_white', 'Facade');
      for (const y of floors) win('f', 4.06, -4.2, -2.6, y + 0.15, y + 2.45);
      for (const y of [6, 9]) box('Floor band front', -5.95, -1.35, y - 0.3, y + 0.05, 4, 4.6, 'lk_white', 'Facade');

      // Vertical dark slat screen
      box('Slat backing', -1.35, 0.25, 3.15, 15.3, 3.9, 4.12, 'lk_black', 'Facade');
      for (let x = -1.3; x < 0.2; x += 0.2) box('Slat fin', x, x + 0.08, 3.15, 15.3, 4.12, 4.3, 'lk_char', 'Facade');

      // Front face: right bay
      box('Cladding top right', 0.25, 4.95, 12.1, 15, 3.95, 4.05, 'lk_stripe', 'Facade');
      box('White end pier', 4.95, 5.6, 3.15, 15.2, 3.9, 4.4, 'lk_white', 'Facade');
      floors.forEach((y, i) => {
        if (i % 2 === 0) {
          box('Tan panel', 2.4, 4.85, y + 0.25, y + 2.45, 4, 4.07, 'lk_tan', 'Facade');
          box('Frame bottom', 0.3, 5.3, y - 0.15, y + 0.2, 4, 4.55, 'lk_white', 'Facade');
          box('Frame top', 0.3, 5.3, y + 2.55, y + 2.9, 4, 4.55, 'lk_white', 'Facade');
          box('Frame left', 0.3, 0.65, y + 0.2, y + 2.55, 4, 4.55, 'lk_white', 'Facade');
          box('Frame right', 4.95, 5.3, y + 0.2, y + 2.55, 4, 4.55, 'lk_white', 'Facade');
        }
        win('f', 4.07, 0.9, 2.4, y + 0.3, y + 2.4);
        win('f', 4.07, 3.7, 4.35, y + 0.3, y + 2.4);
      });

      // Side face, front part (matches the front-left bay)
      box('Cladding side front', -5.56, -5.5, 3.15, 15, 0, 3.9, 'lk_stripe', 'Facade');
      box('Side slat backing', -5.64, -5.5, 3.15, 14.6, 0.7, 2, 'lk_black', 'Facade');
      for (let z = 0.75; z < 1.95; z += 0.22) box('Side slat fin', -5.74, -5.64, 3.15, 14.6, z, z + 0.08, 'lk_char', 'Facade');
      for (const y of floors) win('s', -5.56, 2.6, 3.2, y + 0.2, y + 2.4);
      for (const y of [6, 9]) box('Floor band side', -6.1, -5.5, y - 0.3, y + 0.05, -0.1, 4.6, 'lk_white', 'Facade');
      box('Brown panel', -5.6, -5.56, 6.05, 8.7, 2.1, 3.9, 'lk_brown', 'Facade');

      // Balcony bay
      for (const y of floors) {
        box('Balcony slab', -5.6, -4.3, y - 0.15, y + 0.05, -2.6, -0.2, 'lk_white', 'Balconies');
        box('Balcony door', -4.36, -4.3, y + 0.05, y + 2.3, -1.9, -0.8, 'lk_brown', 'Balconies');
        box('Glass rail', -5.58, -5.54, y + 0.05, y + 1.0, -2.6, -0.2, 'lk_rail', 'Balconies');
        box('Handrail', -5.62, -5.52, y + 1.0, y + 1.08, -2.6, -0.2, 'lk_black', 'Balconies');
      }

      // Projecting charcoal window bay: frames around floor pairs
      for (const [y0, y1] of [[3.2, 8.7], [9.2, 14.2]]) {
        box('Dark frame bottom', -6.2, -5.5, y0, y0 + 0.35, -7.5, -2.6, 'lk_char', 'Facade');
        box('Dark frame top', -6.2, -5.5, y1 - 0.35, y1, -7.5, -2.6, 'lk_char', 'Facade');
        box('Dark frame end', -6.2, -5.5, y0 + 0.35, y1 - 0.35, -2.95, -2.6, 'lk_char', 'Facade');
        box('Dark frame end', -6.2, -5.5, y0 + 0.35, y1 - 0.35, -7.5, -7.15, 'lk_char', 'Facade');
      }
      box('Dark frame mid rail', -6.1, -5.5, 5.8, 6.1, -7.15, -2.95, 'lk_char', 'Facade');
      box('Dark frame mid rail', -6.1, -5.5, 11.6, 11.9, -7.15, -2.95, 'lk_char', 'Facade');
      for (const y of floors) {
        win('s', -5.5, -4.3, -3.2, y + 0.35, y + 2.3);
        win('s', -5.5, -6.9, -5.9, y + 0.35, y + 2.3);
        for (let z = -5.6; z < -4.6; z += 0.22) box('Bay slat', -5.62, -5.5, y + 0.1, y + 2.7, z, z + 0.09, 'lk_black', 'Facade');
      }

      // Tall leaning white fin
      box('Side fin', -6.6, -5.5, 3, 14.9, -8.35, -7.95, 'lk_white', 'Facade', { rx: -0.035 });

      // Rear bay: balconies, planters, projecting slabs
      for (const y of floors) {
        box('Rear slab', -6.3, -4.5, y - 0.15, y + 0.1, -14.6, -8.3, 'lk_white', 'Balconies');
        win('s', -4.6, -13, -11.9, y + 0.15, y + 2.4);
        win('s', -4.6, -10.2, -8.9, y + 0.15, y + 2.4);
        box('Rear glass rail', -6.15, -6.11, y + 0.1, y + 1.05, -10.8, -8.4, 'lk_rail', 'Balconies');
        if (y < 12) {
          box('Planter', -5.9, -5.4, y + 0.1, y + 0.5, -9.6, -9.1, 'lk_brown', 'Landscape');
          box('Plant', -6.0, -5.3, y + 0.5, y + 1.6, -9.7, -9.0, 'lk_leaf', 'Landscape');
        }
      }
      box('Rear brown panel', -4.66, -4.6, 6.1, 8.8, -11.8, -10.3, 'lk_brown', 'Facade');

      // Roofs: two sloping blades over the front bay, flat slabs elsewhere
      const tilt = -0.17;
      box('Roof blade upper', -6.5, -1.4, 16.05, 16.45, -5.6, 5.2, 'lk_white', 'Roof', { rx: tilt });
      box('Roof blade lower', -6.2, -1.4, 14.85, 15.15, -4.6, 4.9, 'lk_white', 'Roof', { rx: tilt });
      box('Roof infill', -5.3, -1.5, 15, 15.9, 0.2, 3.7, 'lk_white', 'Roof');
      box('Roof slab right', -0.1, 6.3, 15.3, 15.75, -2, 5.1, 'lk_white', 'Roof');
      for (let x = 0.4; x < 6; x += 0.28) box('Soffit louvre', x, x + 0.12, 15.14, 15.3, 4.2, 5, 'lk_char', 'Roof');
      box('Roof slab rear', -5.9, 5.8, 15, 15.3, -14.4, -5, 'lk_white', 'Roof');

      // Boundary wall and gatehouse
      box('Boundary wall', -7.5, -7.25, 0, 2.3, -15, 4.6, 'lk_grey', 'Site');
      box('Corner pylon', -7.55, -5.2, 0, 3.9, 4.6, 7, 'lk_white', 'Gatehouse');
      box('Pylon side infill', -7.57, -7.5, 0, 3.0, 4.6, 6.2, 'lk_grey', 'Gatehouse');
      box('Gatehouse screen wall', -5.2, -1.6, 0, 3.3, 6.2, 6.8, 'lk_white', 'Gatehouse');
      box('Screen backing', -5.0, -1.8, 1.5, 3.2, 6.8, 6.84, 'lk_white', 'Gatehouse');
      for (let x = -4.95; x < -1.85; x += 0.2) box('Screen fin', x, x + 0.08, 1.5, 3.2, 6.84, 6.98, 'lk_black', 'Gatehouse');
      box('Sign panel', -5.0, -1.8, 0.35, 1.45, 6.8, 6.9, 'lk_tan', 'Gatehouse');
      objs.push({ id: uid(), name: 'Sign', kind: 'text', text: 'LEKKI APARTMENT', x: -3.4, y: 0.92, z: 6.98, size: 0.55, depth: 0.08, rot: 0, upright: true, color: '#1b1d22', matId: 'lk_char', layerId: 'Gatehouse' });
      box('Guard room', -1.6, 2.6, 0, 2.95, 5, 6.5, 'lk_grey', 'Gatehouse');
      box('Guard room canopy', -5.2, 3.1, 3.05, 3.55, 4.7, 7.05, 'lk_white', 'Gatehouse');
      box('Plinth line', -1.6, 2.6, 0.55, 0.62, 6.5, 6.54, 'lk_white', 'Gatehouse');
      win('f', 6.5, -1.2, -0.7, 1.55, 2.45);
      win('f', 6.5, -0.1, 2.2, 1.1, 2.5);
      box('Rear boundary wall', 5.6, 14, 0, 3, -6, -5.7, 'lk_grey', 'Site');

      // Parked car and trees
      box('Car body', 4.4, 7.6, 0.35, 1.1, 2.4, 4.0, 'lk_white', 'Site');
      box('Car cabin', 5.1, 6.9, 1.1, 1.7, 2.5, 3.9, 'lk_glass', 'Site');
      for (const x of [4.8, 6.6]) box('Wheel', x, x + 0.6, 0.02, 0.6, 3.9, 4.08, 'lk_black', 'Site');
      for (const [x, z, h] of [[9, -8, 5.5], [11.5, -7.5, 4.6]]) {
        box('Tree trunk', x - 0.15, x + 0.15, 0, h - 1, z - 0.15, z + 0.15, 'lk_brown', 'Landscape');
        for (let k = 0; k < 3; k++) box('Tree crown', x - 1.3 + k * 0.35, x + 1.3 - k * 0.35, h - 1.6 + k * 0.7, h - 0.9 + k * 0.7, z - 1.2 + k * 0.3, z + 1.2 - k * 0.3, 'lk_leaf', 'Landscape', { rot: k * 0.6 });
      }
      return objs;
    }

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
      { id: 'Building', name: 'Building', visible: true, color: '#e2e8f0' },
      { id: 'Structure', name: 'Structure', visible: true, color: '#94a3b8' },
      { id: 'Facade', name: 'Facade', visible: true, color: '#64748b' },
      { id: 'Windows', name: 'Windows', visible: true, color: '#0ea5e9' },
      { id: 'Balconies', name: 'Balconies', visible: true, color: '#a16207' },
      { id: 'Roof', name: 'Roof', visible: true, color: '#f43f5e' },
      { id: 'Gatehouse', name: 'Gatehouse', visible: true, color: '#f59e0b' },
      { id: 'Site', name: 'Site', visible: true, color: '#84cc16' },
      { id: 'Landscape', name: 'Landscape', visible: true, color: '#16a34a' },
      { id: 'FACADE 3', name: 'FACADE 3', visible: true, color: '#60a5fa' },
      { id: 'FACADE 4', name: 'FACADE 4', visible: true, color: '#f472b6' },
      { id: 'SECTION A', name: 'SECTION A', visible: true, color: '#f59e0b' },
      { id: 'SECTION B', name: 'SECTION B', visible: true, color: '#38bdf8' },
    ];

    const state = {
      objects: buildLekkiApartment(),
      paperBg: true,
      layers: JSON.parse(JSON.stringify(INITIAL_LAYERS)),
      activeLayerId: 'Layer0',
      activeMatId: 'Color_000',
      hiddenLine: false,
      realistic: false,
      showEdges: true,
      showAxes: false,
      showGrid: false,
      shadows: true,
      visualStyle: 'cad',      // cad = Shaded with Edges (default) | shaded | realistic | hidden
      showCallouts: false,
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
    const isDarkTheme = () => document.documentElement.classList.contains('dark');
    function applyRealism() {
      const real = isReal();
      sky.visible = real;
      groundMesh.visible = real;
      scene.background = real ? null : new THREE.Color(state.paperBg ? (state.objects.some(o => o.matId === 'lk_white') ? 0xd5e2e2 : 0xffffff) : (isDarkTheme() ? 0x1a212d : 0xeef2f7));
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

    // Follow the app's light / dark mode
    function applyStudioTheme() {
      const dark = isDarkTheme();
      const next = new THREE.GridHelper(200, 100, dark ? 0x3b5578 : 0x94a3b8, dark ? 0x273650 : 0xcbd5e1);
      gridHelper.geometry.dispose();
      gridHelper.geometry = next.geometry;
      applyRealism();
    }
    new MutationObserver(applyStudioTheme).observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    queueMicrotask(applyStudioTheme);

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
        if (o.userData && o.userData.id) return acReady ? acOk(o.userData.id) : o.userData.id;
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
      if (acReady) { const so = acSnapOverride(e); if (so) return so; }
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
      if (s) return { x: snap(s.point.x), z: snap(s.point.z), y: acLevelY() };
      updatePointer(e);
      if (!raycaster.ray.intersectPlane(groundPlane, pt)) return null;
      return { x: snap(pt.x), z: snap(pt.z), y: acLevelY() };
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
    const pbrFor = (id, base) => { const d = MAT_DEFS.find(m => m.id === id); return (d && d.rough != null) ? { roughness: d.rough, metalness: d.metal || 0 } : (PBR[id] || { roughness: base, metalness: 0 }); };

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
        color: selected ? 0x38bdf8 : (obj.color || (isReal() ? 0x1e293b : 0xe8eef6)), roughness: 0.45, metalness: 0.15,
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
      const edgeCol = (id) => isSel(id) ? 0x38bdf8 : (isReal() ? 0x0f172a : 0x0a0f18);
      const faceColor = (def) => state.hiddenLine ? 0xf8fafc : (flat ? new THREE.Color(def.hex).lerp(new THREE.Color(0xffffff), def.solid ? 0.08 : 0.22) : (def.solid ? new THREE.Color(def.hex) : 0xffffff));
      const useTex = !state.hiddenLine && !flat;

      for (const obj of state.objects) {
        if (layerVis[obj.layerId] === false) continue;
        if (acReady && acLevelHidden(obj)) continue;

        if (obj.kind === 'line') {
          const geom = new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(...obj.a),
            new THREE.Vector3(...obj.b),
          ]);
          const mat = new THREE.LineBasicMaterial({ color: isSel(obj.id) ? 0x38bdf8 : (obj.color || (isReal() ? 0x0f172a : acLineColor(obj))) });
          const line = new THREE.Line(geom, mat);
          line.userData.id = obj.id;
          modelGroup.add(line);
          continue;
        }

        if (obj.kind === 'window' || obj.kind === 'door') {
          const wg = (obj.kind === 'door' ? buildDoorGroup : buildWindowGroup)(obj.w, obj.h, { selected: isSel(obj.id), hidden: state.hiddenLine, edges: state.showEdges });
          wg.position.set(obj.x, obj.y, obj.z);
          wg.rotation.y = obj.rot || 0;
          wg.userData.id = obj.id;
          modelGroup.add(wg);
          continue;
        }

        if (['stairs', 'lathe', 'loft', 'sweep', 'dim', 'mleader', 'prism'].includes(obj.kind)) {
          const xg = acBuild(obj, { sel: isSel(obj.id), faceColor, useTex, edgeCol });
          xg.traverse(n => { n.userData.id = obj.id; });
          modelGroup.add(xg);
          continue;
        }

        if (obj.kind === 'item') {
          const ig = buildItemGroup(obj.itemType, { selected: isSel(obj.id), hidden: state.hiddenLine, edges: state.showEdges });
          ig.position.set(obj.x, obj.y, obj.z);
          ig.rotation.y = obj.rot || 0;
          ig.scale.setScalar(obj.s || 1);
          ig.traverse(n => { n.userData.id = obj.id; });
          modelGroup.add(ig);
          continue;
        }

        if (obj.kind === 'text') {
          modelGroup.add(buildText3D(obj, isSel(obj.id)));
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
            emissive: isSel(obj.id) ? 0x1d4ed8 : 0x000000,
            emissiveIntensity: isSel(obj.id) ? 0.18 : 0,
          });
          if (rdef.opacity < 1) { rmat.transparent = true; rmat.opacity = rdef.opacity; }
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
        if (obj.tiled && obj.kind === 'box') {   // repeat the texture every 2 m on the top face
          const uv = geom.attributes.uv;
          for (let i = 8; i < 12; i++) uv.setXY(i, uv.getX(i) * obj.w / 2, uv.getY(i) * obj.d / 2);
        }
        const mdef = getMatDef(obj.matId);
        const mat = new THREE.MeshStandardMaterial({
          color: obj.tiled && !state.hiddenLine ? 0xffffff : faceColor(mdef),
          map: useTex || (obj.tiled && !state.hiddenLine) ? mdef.texture : null,
          bumpMap: useTex ? mdef.bump : null, bumpScale: 2,
          ...pbrFor(mdef.id, 0.8),
          emissive: isSel(obj.id) ? 0x1d4ed8 : 0x000000,
          emissiveIntensity: isSel(obj.id) ? 0.18 : 0,
        });
        if (mdef.opacity < 1) { mat.transparent = true; mat.opacity = mdef.opacity; }
        // Lekki materials get a soft fill light so the elevations read as brightly as the design drawing
        if (flat && !state.hiddenLine && !isSel(obj.id) && String(obj.matId).startsWith('lk_')) { mat.emissive.copy(mat.color); mat.emissiveIntensity = 0.28; }
        const mesh = new THREE.Mesh(geom, mat);
        mesh.position.set(obj.x, obj.y, obj.z);
        if (obj.rot) mesh.rotation.y = obj.rot;
        if (obj.rx) mesh.rotation.x = obj.rx;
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
          if (typeof matsPickChanged === 'function') matsPickChanged(m);
          document.getElementById('active-swatch').style.backgroundImage = `url(${m.dataUrl})`;
          document.getElementById('active-swatch').style.backgroundSize = 'cover';
          document.getElementById('mat-name-input').value = m.name;
          document.getElementById('mat-desc').textContent = m.desc;
          renderMaterials();
        };
        grid.appendChild(btn);
      });
    }


    // ---- Edit tab: pick any colour, tune the finish, save to "My Colours" ----
    function matsPickChanged(m) {
      const hx = document.getElementById('me-hex'); if (hx && m.hex) { hx.value = m.hex; document.getElementById('me-hextxt').value = m.hex; }
      const del = document.getElementById('me-del'); if (del) del.style.display = m.cat === 'custom' ? '' : 'none';
    }
    function matsInit() {
      const body = document.getElementById('acc-materials');
      const sel = document.getElementById('tab-select-mat'), ed = document.getElementById('tab-edit-mat');
      const catSel = document.getElementById('mat-category'), grid = document.getElementById('mat-grid');
      catSel.innerHTML = `<option value="colors">Paint Colours</option><option value="brick">Brick and Cladding</option><option value="stone">Stone & Roof</option>
        <option value="roof">Roofing</option><option value="wood">Wood</option><option value="concrete">Concrete and Plaster</option><option value="tile">Tiles and Floors</option>
        <option value="metal">Metal and Glass</option><option value="ground">Ground and Landscape</option><option value="custom">My Colours</option>`;
      catSel.value = 'brick';
      grid.classList.remove('grid-cols-5'); grid.classList.add('grid-cols-6'); grid.style.maxHeight = '230px'; grid.style.overflowY = 'auto';
      const pane = document.createElement('div');
      pane.id = 'mat-edit-pane'; pane.style.display = 'none';
      pane.innerHTML = `<div class="space-y-1.5 text-[11px]">
        <div class="flex items-center gap-2"><input id="me-hex" type="color" value="#c2c6cc" style="width:44px;height:30px;padding:0;border:1px solid #64748b;background:none"><input id="me-hextxt" type="text" value="#c2c6cc" class="mono flex-1 px-1.5 py-0.5 border rounded-sm"></div>
        <input id="me-name" type="text" placeholder="Colour name" class="w-full px-1.5 py-0.5 border rounded-sm">
        <label class="flex items-center justify-between gap-2"><span>Roughness</span><input id="me-rough" type="range" min="0" max="1" step="0.05" value="0.7"></label>
        <label class="flex items-center justify-between gap-2"><span>Metallic</span><input id="me-metal" type="range" min="0" max="1" step="0.05" value="0"></label>
        <label class="flex items-center justify-between gap-2"><span>Opacity</span><input id="me-opac" type="range" min="0.1" max="1" step="0.05" value="1"></label>
        <div class="flex flex-wrap gap-1"><button id="me-add" class="px-2 py-1 border rounded-sm bg-white">Add to My Colours</button><button id="me-apply" class="px-2 py-1 border rounded-sm bg-white">Add and paint selected</button><button id="me-del" class="px-2 py-1 border rounded-sm bg-white" style="display:none">Delete this colour</button></div>
        <div class="text-[10px] text-slate-500">Pick a swatch or colour, then use the Paint Bucket tool (B) on any object.</div></div>`;
      body.appendChild(pane);
      const showTab = (edit) => {
        pane.style.display = edit ? '' : 'none'; grid.style.display = edit ? 'none' : ''; catSel.style.display = edit ? 'none' : '';
        sel.className = edit ? 'px-2 py-0.5 text-slate-600 hover:bg-slate-200 rounded-t-sm' : 'px-2 py-0.5 bg-white border border-b-0 border-slate-400 font-semibold rounded-t-sm';
        ed.className = edit ? 'px-2 py-0.5 bg-white border border-b-0 border-slate-400 font-semibold rounded-t-sm' : 'px-2 py-0.5 text-slate-600 hover:bg-slate-200 rounded-t-sm';
      };
      sel.onclick = () => showTab(false); ed.onclick = () => showTab(true);
      const hx = pane.querySelector('#me-hex'), ht = pane.querySelector('#me-hextxt');
      hx.oninput = () => { ht.value = hx.value; };
      ht.onchange = () => { if (/^#[0-9a-f]{6}$/i.test(ht.value.trim())) hx.value = ht.value.trim(); else ht.value = hx.value; };
      const makeCustom = () => {
        const hex = hx.value.toLowerCase();
        const c = { id: 'custom_' + Date.now().toString(36), name: pane.querySelector('#me-name').value.trim() || ('Custom ' + hex.toUpperCase()), hex,
          rough: +pane.querySelector('#me-rough').value, metal: +pane.querySelector('#me-metal').value, opacity: +pane.querySelector('#me-opac').value };
        const list = JSON.parse(localStorage.getItem('archstudio_custom_mats_v1') || '[]'); list.push(c);
        try { localStorage.setItem('archstudio_custom_mats_v1', JSON.stringify(list)); } catch (e) { /* storage full */ }
        const m = lazyMat({ id: c.id, name: c.name, cat: 'custom', kind: 'solid', solid: true, hex, mortar: hex, desc: 'Custom colour ' + hex.toUpperCase(), rough: c.rough, metal: c.metal, opacity: c.opacity });
        MAT_DEFS.push(m);
        state.activeMatId = m.id; catSel.value = 'custom';
        document.getElementById('active-swatch').style.backgroundImage = `url(${m.dataUrl})`; document.getElementById('mat-name-input').value = m.name; document.getElementById('mat-desc').textContent = m.desc;
        renderMaterials(); matsPickChanged(m);
        return m;
      };
      pane.querySelector('#me-add').onclick = () => { makeCustom(); say('Saved to My Colours. Use the Paint Bucket to apply it.'); };
      pane.querySelector('#me-apply').onclick = () => {
        const m = makeCustom(); const o = findObj(selectedId);
        if (o && o.kind !== 'line' && o.kind !== 'text' && o.kind !== 'item') { o.matId = m.id; pushHistory(); rebuildScene(); } else say('Saved. Select a wall, box or roof first to paint it.');
      };
      pane.querySelector('#me-del').onclick = () => {
        const id = state.activeMatId; if (!String(id).startsWith('custom_')) return;
        const list = JSON.parse(localStorage.getItem('archstudio_custom_mats_v1') || '[]').filter(c => c.id !== id);
        localStorage.setItem('archstudio_custom_mats_v1', JSON.stringify(list));
        const i = MAT_DEFS.findIndex(m => m.id === id); if (i > -1) MAT_DEFS.splice(i, 1);
        state.objects.forEach(o => { if (o.matId === id) o.matId = 'Color_000'; });
        state.activeMatId = 'Color_000'; renderMaterials(); rebuildScene();
      };
      catSel.onchange = renderMaterials;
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
          <input type="checkbox" data-lock title="Lock layer" ${l.locked ? 'checked' : ''} />
          <input type="color" data-col title="Layer colour" value="${/^#[0-9a-f]{6}$/i.test(l.color) ? l.color : '#cbd5e1'}" style="width:18px;height:18px;padding:0;border:0;background:none" />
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
        row.querySelector('input[data-lock]').onclick = (e) => { e.stopPropagation(); l.locked = e.target.checked; say(`Layer ${l.name} ${l.locked ? 'locked' : 'unlocked'}.`); };
        row.querySelector('input[data-col]').oninput = (e) => { e.stopPropagation(); l.color = e.target.value; rebuildScene(); };
        list.appendChild(row);
      }
    }

    function setTool(t) {
      tlReset();
      // Axes is an on/off switch, not a drawing tool
      if (t === 'axes') {
        state.showAxes = !state.showAxes;
        const c = document.getElementById('chk-axes'); if (c) c.checked = state.showAxes;
        rebuildScene(); setTool('select'); tlSay(state.showAxes ? 'Axes shown.' : 'Axes hidden.'); return;
      }
      if (t === 'section' && TL.section) { tlSectionOff(); setTool('select'); tlSay('Section cut removed.'); return; }
      currentTool = t;
      if (acReady && !acToolHook.busy) acCancel();   // drop any half-finished command (e.g. Dimension)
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
      if (typeof acToolHook === 'function') acToolHook(t);
      if (TL_HELP[t]) tlSay(TL_HELP[t]);
    }

    function updatePointer(e) {
      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);
      if (typeof acSnapRay === 'function' && acReady) acSnapRay(e);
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
          y: acLevelY() + 0.25,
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
        const p = [snap(pt.x), acLevelY() + 0.05, snap(pt.z)];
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

      if (dragMode === 'move') {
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
      if (currentTool === 'offset' && tlTyped(raw)) return;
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
        ['Load Sample Mansard Palace', () => { state.paperBg = false; state.objects = buildSamplePalace(); pushHistory(); rebuildScene(); }],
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
        ['Load Lekki Apartment', () => loadLekkiApartment()],
        ['Load Construction Site', () => { state.objects = buildConstructionSite(); pushHistory(); rebuildScene(); }],
        ['Load Mansard Palace', () => { state.paperBg = false; state.objects = buildSamplePalace(); pushHistory(); rebuildScene(); }],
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
    // ---- Furnished apartment sample (cut-away interior) ----
    function buildSampleApartment() {
      const objs = [];
      const tags = [['Walls', '#94a3b8'], ['Floor', '#b78a54'], ['Kitchen', '#0d9488'], ['Island', '#a16207'], ['Living', '#6366f1'], ['Dining', '#db2777'], ['Bedroom', '#0ea5e9'], ['Bathroom', '#22c55e']];
      for (const [id, color] of tags) if (!state.layers.some(l => l.id === id)) state.layers.push({ id, name: id, visible: true, color });
      const wall = (ax, az, bx, bz, h = 2.6) => {
        const o = makeWallObj({ x: ax, y: 0, z: az }, { x: bx, y: 0, z: bz });
        Object.assign(o, { h, y: h / 2, matId: 'white_plaster', layerId: 'Walls' }); objs.push(o); return o;
      };
      const door = (host, x, z) => objs.push({ id: uid(), name: 'Door', kind: 'door', hostId: host.id, x, y: 1.05, z, w: 0.95, h: 2.1, d: host.d, rot: host.rot, matId: 'Color_000', layerId: 'Walls' });
      const put = (type, x, z, turn = 0, layerId = 'Living', y = 0) => {
        const d = ITEM_MAP[type];
        objs.push({ id: uid(), name: d.name, kind: 'item', itemType: type, x, y, z, rot: turn * Math.PI / 180, s: 1, w: d.w, h: d.h, d: d.d, matId: 'Color_000', layerId });
      };
      objs.push({ id: uid(), name: 'Oak floor', kind: 'box', x: 0, y: -0.05, z: -2, w: 12, h: 0.1, d: 12, matId: 'whitewash', layerId: 'Floor', tiled: true });
      wall(-6, -8, 6, -8); wall(-6, -8, -6, 4); wall(6, -8, 6, 4, 1.1); wall(-6, 4, 6, 4, 0.9);
      const mid = wall(-6, -4, 6, -4); door(mid, -0.45, -4); door(mid, 5.1, -4);
      const split = wall(-1.4, -8, -1.4, -4); door(split, -1.4, -5);
      const back = -4 + mid.d / 2;
      put('kitchensink', -4.65, back + 0.33, 0, 'Kitchen'); put('uppers', -4.65, back + 0.2, 0, 'Kitchen');
      put('rangecooker', -2.95, back + 0.33, 0, 'Kitchen'); put('hood', -2.95, back + 0.27, 0, 'Kitchen');
      put('tallunit', -1.76, back + 0.34, 0, 'Kitchen');
      put('angledisland', -3.7, -1.5, 0, 'Island');
      for (const [x, z, t] of [[-4.85, -0.65, 180], [-4.1, -0.65, 180], [-2.85, -0.45, 151]]) put('barstool', x, z, t, 'Island');
      put('rug', 2.6, -1.8, 0, 'Living', 0.001);
      put('modsofa', 2.9, back + 0.53, 0); put('wallart', 2.9, back + 0.03, 0);
      put('modsofa', 0.65, -1.6, 90); put('coffee', 2.8, -1.7); put('mediaunit', 2.9, 0.15, 180);
      put('arclamp', 4.7, back + 0.5); put('pot', 0.6, back + 0.5); put('pot', -5.45, 3.4);
      put('bigtable', 1.9, 2.4, 0, 'Dining');
      for (const x of [1.2, 1.9, 2.6]) { put('shellchair', x, 1.75, 0, 'Dining'); put('shellchair', x, 3.05, 180, 'Dining'); }
      put('bed2', 2.2, -6.9, 0, 'Bedroom'); put('bedside', 0.9, -7.6, 0, 'Bedroom'); put('bedside', 3.5, -7.6, 0, 'Bedroom'); put('wardrobe', 5.55, -6.6, -90, 'Bedroom');
      put('shower', -5.4, -7.4, 0, 'Bathroom'); put('toilet', -3.8, -7.55, 0, 'Bathroom'); put('basin', -2.6, -7.65, 0, 'Bathroom');
      return objs;
    }
    function loadSampleApartment() {
      state.objects = buildSampleApartment(); selectedId = null; state.showCallouts = false; state.paperBg = true; state.showGrid = false;
      pushHistory(); goto3d(); renderLayers(); applyVisualStyle('cad', true); state.showGrid = false; rebuildScene(); cadSyncUI();
      placeCam({ pos: [3.4, 9.2, 5.6], target: [-0.6, 0, -2] }); controls.update();
    }
    document.getElementById('rb-apartment').onclick = loadSampleApartment;
    function loadLekkiApartment() {
      state.objects = buildLekkiApartment(); selectedId = null; state.showCallouts = false; state.paperBg = true; state.showGrid = false;
      for (const l of INITIAL_LAYERS) if (!state.layers.some(x => x.id === l.id)) state.layers.push({ ...l });
      pushHistory(); goto3d(); renderLayers(); applyVisualStyle('cad', true); state.showGrid = false; rebuildScene(); cadSyncUI();
      placeCam(SCENES_CAM[3]); controls.update();
    }
    document.getElementById('rb-lekki').onclick = loadLekkiApartment;

    document.getElementById('rb-sample').onclick = () => { state.paperBg = false; state.objects = buildSamplePalace(); selectedId = null; pushHistory(); rebuildScene(); };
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
      state.paperBg = false; state.objects = buildSamplePalace(); selectedId = null; pushHistory(); rebuildScene();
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
      if (AC.prompt) { const pr = AC.prompt; AC.prompt = null; cmdLog('> ' + txt); pr.fn(txt); return; }
      if (AC.pick) {
        if (!txt) { acCancel(); cmdLog('Finished.'); return; }
        const pp = acParsePoint(txt, AC.refPt);
        if (pp && !AC.pick.obj) { const cb = AC.pick.cb; AC.pick = null; AC.refPt = null; cmdLog('> ' + txt); cb({ x: pp.x, z: pp.z, y: acLevelY() }); return; }
        acCancel();   // a new command word cancels the pending pick
      }
      if (!txt) return;
      cmdLog('Command: ' + txt);
      if (acTypedPoint(txt)) return;
      const parts = txt.toUpperCase().split(/\s+/);
      const c = parts[0], a = parts.slice(1).join(' ');
      if (acCommand(c, a)) return;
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
      if (acReady) { AC.cands = null; acPropsRefresh(); }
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
        _ray.camera = camera;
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
      const tg = { grid: state.showGrid, edges: state.showEdges, shadows: state.shadows, axes: state.showAxes, callouts: state.showCallouts, model: true, osnap: AC && AC.osnap, ortho: AC && AC.ortho, polar: AC && AC.polar };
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
        else if (e.key === 'Escape') { ci.value = ''; ci.blur(); acCancel(); }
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
        else if (o.kind === 'stairs') add('stairs', 'Staircases (concrete)', 'no.', 450, 1);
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
      if (key === 'plan') {   // wall poché and openings
        const pjx = (x, y, z) => { const p = new THREE.Vector3(x, y, z).project(cam); return [ix + (p.x + 1) / 2 * iw, iy + (1 - p.y) / 2 * ih]; };
        const polyDraw = (corners, fill) => { ctx.beginPath(); corners.forEach((c, i) => { const q = pjx(c[0], 0, c[1]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = '#000'; ctx.lineWidth = 1.4; ctx.stroke(); };
        state.objects.filter(o => o.kind === 'wall').forEach(o => { const f = acFoot(o); if (f) polyDraw(f.corners, '#2b2f36'); });
        state.objects.filter(o => o.kind === 'window' || o.kind === 'door').forEach(o => { const host = findObj(o.hostId); const f = acFoot({ ...o, d: (host && host.d) || 0.25 }); if (f) polyDraw(f.corners, o.kind === 'window' ? '#dff1fa' : '#ffffff'); });
        const nx = x + w - 50, ny = y + 90;
        void nx; void ny;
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
      const pdf = peMakePDF(acExtraPages([
        { w: 1191, h: 842, pw: sh.width, ph: sh.height, jpeg: peSheet.jpeg },
        { w: 595, h: 842, pw: es.width, ph: es.height, jpeg: es.toDataURL('image/jpeg', 0.92) },
      ]));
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
      peEls.schedPane.style.display = name === 'sched' ? '' : 'none';
      peEls.sectPane.style.display = name === 'sect' ? '' : 'none';
      if (name === 'est') peRenderEstimate();
      if (name === 'sched') peEls.sched.innerHTML = acScheduleHTML();
      if (name === 'sect' && !AC.section) peEls.sectGo.click();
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
        <div class="pe-head"><h3>Plans &amp; Estimate</h3><div class="pe-tab on" data-tab="sheet">Plan sheet</div><div class="pe-tab" data-tab="est">Cost estimate</div><div class="pe-tab" data-tab="sched">Schedules</div><div class="pe-tab" data-tab="sect">Section</div><div class="pe-x" id="pe-close">×</div></div>
        <div class="bar">
          <label>Project <input id="pe-title" value="ArchStudio Project" style="width:200px"></label>
          <label>Currency <select id="pe-cur"><option>USD</option><option>KES</option></select></label>
          <button class="btn" id="pe-regen">Redraw from model</button>
          <button class="btn" id="pe-png">Download PNG</button>
          <button class="btn" id="pe-pdf">Download PDF (plans + estimate)</button>
          <button class="btn" id="pe-csv">Download estimate CSV</button>
          <button class="btn" id="pe-dxf3">DXF 3D</button><button class="btn" id="pe-dxf2">DXF plan</button><button class="btn" id="pe-dxfin">Import DXF</button>
          <span style="margin-left:auto"></span>
          <label>Category <select id="pe-cat"><option>Bedsitter</option><option>1 Bedroom</option><option selected>2 Bedroom</option><option>3 Bedroom</option><option>4 Bedroom</option><option>Flats / Apartments</option></select></label>
          <button class="btn pri" id="pe-add">Add to Plans</button>
        </div>
        <div class="pane" id="pe-sheet-pane"><div id="pe-status"></div><img class="pe-img" id="pe-img" alt="Plan sheet"></div>
        <div class="pane" id="pe-est-pane" style="display:none"><div id="pe-est"></div></div>
        <div class="pane" id="pe-sched-pane" style="display:none"><div id="pe-sched"></div></div>
        <div class="pane" id="pe-sect-pane" style="display:none"><div class="bar" style="padding:0 0 8px;border:0"><label>Cut <select id="pe-sect-axis"><option value="A">Section A–A (looking north)</option><option value="B">Section B–B (looking west)</option></select></label><label>Position <input id="pe-sect-pos" type="range" min="2" max="98" value="50" style="width:200px"></label><button class="btn pri" id="pe-sect-go">Draw section</button><button class="btn" id="pe-sect-png">Download PNG</button><span id="pe-sect-status" style="font-size:11px;color:#8fa0b5"></span></div><img class="pe-img" id="pe-sect-img" alt="Section"></div>
      </div>`;
      studioRoot.appendChild(m);
      Object.assign(peEls, { modal: m, title: m.querySelector('#pe-title'), cur: m.querySelector('#pe-cur'), cat: m.querySelector('#pe-cat'),
        status: m.querySelector('#pe-status'), img: m.querySelector('#pe-img'), sheetPane: m.querySelector('#pe-sheet-pane'),
        estPane: m.querySelector('#pe-est-pane'), est: m.querySelector('#pe-est'), dirty: false,
        schedPane: m.querySelector('#pe-sched-pane'), sched: m.querySelector('#pe-sched'), sectPane: m.querySelector('#pe-sect-pane'), sectImg: m.querySelector('#pe-sect-img'), sectGo: m.querySelector('#pe-sect-go') });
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
      m.querySelector('#pe-dxf3').onclick = () => acDxfOut('3d');
      m.querySelector('#pe-dxf2').onclick = () => acDxfOut('plan');
      m.querySelector('#pe-dxfin').onclick = () => { peClose(); acDxfIn(); };
      peEls.sectGo.onclick = () => {
        const st = m.querySelector('#pe-sect-status'); st.textContent = 'Drawing section...';
        setTimeout(() => { try { AC.section = acBuildSection(m.querySelector('#pe-sect-axis').value, m.querySelector('#pe-sect-pos').value / 100); peEls.sectImg.src = AC.section.png; st.textContent = 'Cut walls and slabs are hatched. This page is added to the PDF export.'; } catch (err) { st.textContent = 'Could not draw: ' + err.message; console.error(err); } }, 30);
      };
      m.querySelector('#pe-sect-png').onclick = () => { if (AC.section) peDownload(new Blob([peDataToBytes(AC.section.png)], { type: 'image/png' }), 'archstudio_section.png'); };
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
    const IT_CATS = ['Living', 'Bedroom', 'Kitchen & Bath', 'Vehicles', 'Plants', 'Outdoor', 'Office', 'Site', 'Blocks'];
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
    // ---- Interior set: fitted kitchen, lounge and dining pieces ----
    const OAK = 0xb07f4e, STONE = 0x6f7278, FAB = 0x9aa0a8, CUSH = 0x3f5672;
    const soft = (B, w, h, d, x, y, z, c, r = 0.06) => B.addTo(B.g, new RoundedBoxGeometry(w, h, d, 3, r), c, x, y + h / 2, z, 0);
    const legs = (B, hx, hz, h, c = C.black) => { for (const x of [-hx, hx]) for (const z of [-hz, hz]) B.cyl(0.018, 0.014, h, x, 0, z, c); };
    const modSofa = (B, W) => {
      soft(B, W, 0.28, 0.98, 0, 0.1, 0, FAB); soft(B, W, 0.45, 0.24, 0, 0.32, -0.37, FAB, 0.09);
      for (const x of [-1, 1]) soft(B, 0.22, 0.26, 0.98, x * (W / 2 - 0.11), 0.34, 0, FAB, 0.08);
      const s = (W - 0.44) / 2;
      for (const x of [-s / 2, s / 2]) { soft(B, s - 0.02, 0.14, 0.72, x, 0.37, 0.11, 0xa9afb7); soft(B, 0.46, 0.34, 0.14, x, 0.52, -0.2, CUSH).rotation.x = -0.2; }
      legs(B, W / 2 - 0.1, 0.4, 0.1);
    };
    const doors = (B, W, n, y, h, z, handleY) => {
      const s = W / n;
      for (let i = 0; i < n; i++) { const x = -W / 2 + s * (i + 0.5); B.box(s - 0.012, h, 0.02, x, y, z, C.white); B.box(Math.min(0.28, s * 0.5), 0.015, 0.02, x, handleY, z + 0.02, C.steel); }
    };
    ITEM_DEFS.push(
      { id: 'modsofa', cat: 'Living', name: 'Modular sofa', w: 2.4, d: 0.98, h: 0.86, price: 900, build: (B) => modSofa(B, 2.4) },
      { id: 'rug', cat: 'Living', name: 'Patterned rug', w: 3.4, d: 2.5, h: 0.02, price: 140, build: (B) => {
        B.box(3.4, 0.012, 2.5, 0, 0, 0, 0x5d5248);
        for (let i = -2; i <= 2; i++) for (let j = 0; j < 3; j++) { const x = i * 0.66, z = (j - 1) * 0.8;
          B.box(0.54, 0.003, 0.66, x, 0.012, z, 0x8a7d6d); B.box(0.4, 0.003, 0.5, x, 0.014, z, 0x5d5248); B.box(0.2, 0.003, 0.28, x, 0.016, z, 0x8a7d6d); } } },
      { id: 'wallart', cat: 'Living', name: 'Panoramic wall art', w: 3.0, d: 0.05, h: 1.9, price: 180, build: (B) => {
        B.box(3.0, 0.95, 0.03, 0, 0.95, 0, C.black);
        const cv = document.createElement('canvas'); cv.width = 768; cv.height = 240; const g = cv.getContext('2d');
        g.fillStyle = '#f4efe6'; g.fillRect(0, 0, 768, 240);
        const cols = ['#e4572e', '#f3a712', '#7b2d8e', '#2e86ab', '#d7263d', '#669900'];
        for (let i = 0; i < 260; i++) { const x = 120 + ((i * 137) % 540), y = 30 + ((i * 89) % 180);
          g.fillStyle = cols[i % 6]; g.globalAlpha = 0.28; g.beginPath(); g.ellipse(x, y, 6 + (i % 7) * 6, 4 + (i % 5) * 4, i, 0, 7); g.fill(); }
        const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
        const m = B.addTo(B.g, new THREE.PlaneGeometry(2.92, 0.87), C.white, 0, 1.425, 0.017, 0);
        m.material = new THREE.MeshBasicMaterial({ map: tex }); } },
      { id: 'mediaunit', cat: 'Living', name: 'Low media unit', w: 2.2, d: 0.42, h: 1.2, price: 320, build: (B) => {
        B.box(2.2, 0.42, 0.42, 0, 0, 0, C.white); B.box(0.3, 0.02, 0.22, 0, 0.42, 0, C.black); B.box(0.06, 0.12, 0.04, 0, 0.44, 0, C.black);
        B.box(1.25, 0.7, 0.05, 0, 0.52, 0, C.black); } },
      { id: 'arclamp', cat: 'Living', name: 'Arc floor lamp', w: 1.3, d: 0.4, h: 2.0, price: 110, build: (B) => {
        B.cyl(0.18, 0.18, 0.05, 0.6, 0, 0, C.black);
        const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0.6, 0.05, 0), new THREE.Vector3(0.55, 2.5, 0), new THREE.Vector3(-0.5, 1.65, 0));
        B.addTo(B.g, new THREE.TubeGeometry(curve, 32, 0.014, 8), C.steel, 0, 0, 0, 0);
        B.sph(0.17, -0.52, 1.56, 0, C.cream, 0.75); } },
      { id: 'shellchair', cat: 'Living', name: 'Shell dining chair', w: 0.52, d: 0.52, h: 0.85, price: 55, build: (B) => {
        soft(B, 0.48, 0.07, 0.46, 0, 0.43, 0, C.white, 0.03); soft(B, 0.48, 0.38, 0.07, 0, 0.47, -0.22, C.white, 0.03).rotation.x = -0.12;
        soft(B, 0.36, 0.035, 0.34, 0, 0.5, 0.02, 0x3a3f47, 0.015); legs(B, 0.19, 0.19, 0.43, C.dwood); } },
      { id: 'bigtable', cat: 'Living', name: 'Solid wood table', w: 2.2, d: 0.95, h: 0.76, price: 420, build: (B) => {
        B.box(2.2, 0.06, 0.95, 0, 0.7, 0, OAK); for (const x of [-0.85, 0.85]) B.box(0.08, 0.7, 0.7, x, 0, 0, C.black);
        B.cyl(0.09, 0.06, 0.2, 0, 0.76, 0, C.black); } },
      { id: 'barstool', cat: 'Kitchen & Bath', name: 'Bar stool', w: 0.46, d: 0.46, h: 1.0, price: 65, build: (B) => {
        legs(B, 0.17, 0.17, 0.66, C.dwood); B.box(0.36, 0.015, 0.015, 0, 0.25, 0.17, C.black);
        soft(B, 0.44, 0.07, 0.42, 0, 0.66, 0, C.white, 0.03); soft(B, 0.42, 0.26, 0.06, 0, 0.7, -0.19, C.white, 0.025); soft(B, 0.32, 0.03, 0.3, 0, 0.73, 0.02, 0x3a3f47, 0.012); } },
      { id: 'island', cat: 'Kitchen & Bath', name: 'Island with breakfast bar', w: 2.3, d: 1.2, h: 1.07, price: 1100, build: (B) => {
        B.box(2.2, 0.86, 0.7, 0, 0, -0.2, C.white); B.box(2.3, 0.05, 0.76, 0, 0.86, -0.2, STONE);
        B.box(2.3, 0.06, 0.45, 0, 1.01, 0.34, OAK); B.box(2.2, 1.01, 0.08, 0, 0, 0.14, C.white); B.box(0.06, 1.01, 0.45, 1.12, 0, 0.34, OAK); } },
      { id: 'angledisland', cat: 'Kitchen & Bath', name: 'Angled island with breakfast bar', w: 3.3, d: 1.9, h: 1.07, price: 1500, build: (B) => {
        const wing = (x, z, turn, len) => { const f = new THREE.Group(); f.position.set(x, 0, z); f.rotation.y = turn; B.g.add(f);
          const part = (w, h, d, y, dz, c) => B.addTo(f, new THREE.BoxGeometry(w, h, d), c, 0, y + h / 2, dz, 0);
          part(len, 0.86, 0.7, 0, -0.2, C.white); part(len + 0.06, 0.05, 0.76, 0.86, -0.2, STONE);
          part(len, 1.01, 0.08, 0, 0.14, C.white); part(len + 0.06, 0.06, 0.45, 1.01, 0.34, OAK); };
        wing(-0.75, 0, 0, 1.6); wing(0.72, 0.32, -0.5, 1.45); } },
      { id: 'kitchensink', cat: 'Kitchen & Bath', name: 'Base units with sink', w: 2.4, d: 0.62, h: 1.25, price: 950, build: (B) => {
        B.box(2.4, 0.08, 0.54, 0, 0, -0.04, C.black); B.box(2.4, 0.78, 0.58, 0, 0.08, -0.02, C.white); doors(B, 2.4, 4, 0.09, 0.76, 0.28, 0.74);
        B.box(2.42, 0.05, 0.64, 0, 0.86, 0, STONE); B.box(2.4, 0.55, 0.02, 0, 0.91, -0.3, STONE);
        B.box(0.7, 0.015, 0.42, -0.2, 0.91, 0.02, C.steel); B.box(0.6, 0.004, 0.32, -0.2, 0.926, 0.02, 0x555d68);
        B.cyl(0.018, 0.018, 0.3, -0.2, 0.91, -0.22, C.steel); B.box(0.025, 0.025, 0.2, -0.2, 1.2, -0.13, C.steel); } },
      { id: 'rangecooker', cat: 'Kitchen & Bath', name: 'Range cooker', w: 0.9, d: 0.62, h: 0.95, price: 780, build: (B) => {
        B.box(0.9, 0.9, 0.6, 0, 0, -0.01, C.steel); B.box(0.9, 0.025, 0.62, 0, 0.9, 0, C.black);
        B.box(0.78, 0.48, 0.02, 0, 0.18, 0.3, C.black); B.box(0.68, 0.025, 0.04, 0, 0.68, 0.33, C.steel);
        for (const x of [-0.3, -0.1, 0.1, 0.3]) B.box(0.05, 0.05, 0.03, x, 0.79, 0.3, C.black);
        for (const x of [-0.24, 0.24]) for (const z of [-0.14, 0.14]) B.cyl(0.11, 0.11, 0.006, x, 0.925, z, 0x555d68); } },
      { id: 'hood', cat: 'Kitchen & Bath', name: 'Chimney hood', w: 0.9, d: 0.5, h: 2.6, price: 260, build: (B) => {
        B.box(0.9, 0.1, 0.5, 0, 1.6, 0, C.steel); B.box(0.34, 0.9, 0.3, 0, 1.7, -0.1, C.steel); } },
      { id: 'uppers', cat: 'Kitchen & Bath', name: 'Oak wall cabinets', w: 2.4, d: 0.36, h: 2.2, price: 420, build: (B) => {
        B.box(2.4, 0.65, 0.34, 0, 1.55, -0.01, OAK); for (const x of [-0.6, 0, 0.6]) B.box(0.008, 0.65, 0.004, x, 1.55, 0.162, C.black); } },
      { id: 'tallunit', cat: 'Kitchen & Bath', name: 'Fridge and pantry wall', w: 1.45, d: 0.64, h: 2.2, price: 1300, build: (B) => {
        for (const x of [-0.45, 0.45]) { B.box(0.55, 2.2, 0.62, x, 0, -0.01, C.white); B.box(0.54, 0.008, 0.004, x, 1.25, 0.302, C.black); B.box(0.015, 0.45, 0.025, x - 0.2 * Math.sign(x), 1.35, 0.315, C.steel); }
        B.box(0.35, 2.2, 0.04, 0, 0, -0.3, OAK); for (let i = 0; i <= 8; i++) B.box(0.35, 0.025, 0.6, 0, i * 0.27, -0.01, OAK); } },
    );

    // ---- extra items: office, bathroom, outdoor, site ----
    {
      const W = 0xf1f3f5, K = 0x23262b, S = 0x9ca3af, O = 0xb98a55, D = 0x6b4a2b, B_ = 0x3b6ea5, R = 0xc0392b, G = 0x3f7d3a, Y = 0xe9b308, A = 0x8fc7d9;
      const legs4 = (B, x, z, h, c = K) => { for (const i of [-x, x]) for (const k of [-z, z]) B.box(0.05, h, 0.05, i, 0, k, c); };
      const add = (id, cat, name, w, d, h, price, build) => ITEM_DEFS.push({ id, cat, name, w, d, h, price, build });
      add('officedesk', 'Office', 'Office desk', 1.4, 0.7, 0.75, 160, B => { B.box(1.4, 0.04, 0.7, 0, 0.71, 0, O); legs4(B, 0.65, 0.3, 0.71); B.box(0.4, 0.55, 0.6, 0.45, 0.16, 0, W); });
      add('officechair', 'Office', 'Office chair', 0.6, 0.6, 1.1, 120, B => { B.cyl(0.3, 0.3, 0.04, 0, 0, 0, K); B.cyl(0.04, 0.04, 0.4, 0, 0.04, 0, S); B.box(0.5, 0.08, 0.5, 0, 0.44, 0, K); B.box(0.46, 0.55, 0.07, 0, 0.55, -0.22, K); });
      add('computer', 'Office', 'Computer set', 0.6, 0.45, 0.45, 500, B => { B.box(0.55, 0.33, 0.03, 0, 0.1, -0.1, K); B.box(0.05, 0.1, 0.05, 0, 0, -0.1, S); B.box(0.4, 0.02, 0.15, 0, 0, 0.1, W); });
      add('filecab', 'Office', 'Filing cabinet', 0.5, 0.6, 1.3, 110, B => { B.box(0.5, 1.3, 0.6, 0, 0, 0, S); for (const y of [0.35, 0.75, 1.15]) B.box(0.2, 0.03, 0.02, 0, y, 0.31, K); });
      add('meeting', 'Office', 'Meeting table', 2.8, 1.2, 0.75, 450, B => { B.box(2.8, 0.05, 1.2, 0, 0.7, 0, D); for (const x of [-0.9, 0.9]) B.box(0.15, 0.7, 0.6, x, 0, 0, K); });
      add('reception', 'Office', 'Reception counter', 2.2, 0.7, 1.1, 600, B => { B.box(2.2, 1.05, 0.12, 0, 0, 0.29, O); B.box(2.2, 0.04, 0.7, 0, 0.75, 0, W); B.box(2.3, 0.05, 0.25, 0, 1.05, 0.29, K); });
      add('toilet2', 'Kitchen & Bath', 'WC with cistern', 0.4, 0.68, 0.8, 130, B => { B.cyl(0.17, 0.12, 0.4, 0, 0, 0.08, W); B.box(0.4, 0.45, 0.18, 0, 0.35, -0.24, W); });
      add('basin2', 'Kitchen & Bath', 'Vanity basin with mirror', 0.8, 0.5, 1.8, 250, B => { B.box(0.8, 0.8, 0.5, 0, 0, 0, O); B.cyl(0.2, 0.15, 0.12, 0, 0.8, 0.02, W); B.box(0.7, 0.7, 0.03, 0, 1.1, -0.23, A); });
      add('shower2', 'Kitchen & Bath', 'Glass shower', 0.9, 0.9, 2.1, 380, B => { B.box(0.9, 0.08, 0.9, 0, 0, 0, W); B.box(0.02, 2, 0.9, 0.44, 0.08, 0, A); B.box(0.9, 2, 0.02, 0, 0.08, 0.44, A); B.cyl(0.02, 0.02, 1.9, -0.38, 0.08, -0.38, S); B.cyl(0.12, 0.12, 0.03, -0.25, 1.95, -0.25, S); });
      add('washer2', 'Kitchen & Bath', 'Washing machine', 0.6, 0.6, 0.85, 320, B => { B.box(0.6, 0.85, 0.58, 0, 0, 0, W); B.box(0.36, 0.36, 0.02, 0, 0.22, 0.3, K); B.box(0.55, 0.1, 0.02, 0, 0.72, 0.3, S); });
      add('wardrobe3', 'Bedroom', 'Three-door wardrobe', 1.8, 0.6, 2.2, 520, B => { B.box(1.8, 2.2, 0.58, 0, 0, 0, O); for (const x of [-0.3, 0.3]) B.box(0.012, 2.1, 0.01, x, 0.05, 0.295, D); for (const x of [-0.4, 0.2, 0.4]) B.box(0.025, 0.3, 0.03, x, 1, 0.31, K); });
      add('bunk', 'Bedroom', 'Bunk bed', 1.0, 2.0, 1.7, 300, B => { legs4(B, 0.47, 0.97, 1.7, D); for (const y of [0.3, 1.25]) { B.box(1, 0.1, 2, 0, y, 0, D); B.box(0.92, 0.15, 1.9, 0, y + 0.1, 0, B_); } });
      add('bench2', 'Outdoor', 'Garden bench', 1.6, 0.6, 0.85, 90, B => { B.box(1.6, 0.05, 0.45, 0, 0.42, 0.03, O); B.box(1.6, 0.35, 0.05, 0, 0.5, -0.22, O); legs4(B, 0.72, 0.18, 0.42); });
      add('umbrella', 'Outdoor', 'Patio umbrella set', 2.4, 2.4, 2.3, 180, B => { B.cyl(0.03, 0.03, 2.2, 0, 0, 0, S); B.cyl(0.05, 1.2, 0.35, 0, 1.95, 0, R); B.cyl(0.5, 0.5, 0.04, 0, 0.72, 0, W); });
      add('pool', 'Outdoor', 'Swimming pool', 6.0, 3.0, 0.35, 8000, B => { B.box(6, 0.3, 3, 0, 0, 0, S); B.box(5.6, 0.02, 2.6, 0, 0.3, 0, 0x2aa7d8); });
      add('streetlamp', 'Outdoor', 'Street light', 0.9, 0.3, 4.5, 250, B => { B.cyl(0.07, 0.1, 4.4, -0.3, 0, 0, K); B.box(0.8, 0.07, 0.07, 0.05, 4.35, 0, K); B.box(0.3, 0.1, 0.22, 0.35, 4.25, 0, Y); });
      add('gate', 'Outdoor', 'Sliding gate', 4.0, 0.12, 2.0, 700, B => { for (let i = 0; i <= 20; i++) B.box(0.05, 1.9, 0.05, -2 + i * 0.2, 0.08, 0, K); for (const y of [0.1, 1.9]) B.box(4, 0.1, 0.1, 0, y, 0, K); });
      add('solar', 'Outdoor', 'Solar panel rack', 2.0, 1.2, 0.6, 350, B => { legs4(B, 0.9, 0.5, 0.35, S); B.box(2, 0.05, 1.2, 0, 0.4, 0, 0x1d3a6e); });
      add('tank', 'Site', 'Water tank on stand', 1.6, 1.6, 4.2, 600, B => { legs4(B, 0.65, 0.65, 2.4, S); B.box(1.6, 0.08, 1.6, 0, 2.4, 0, S); B.cyl(0.7, 0.7, 1.6, 0, 2.48, 0, K); });
      add('generator', 'Site', 'Generator', 1.8, 0.9, 1.2, 4000, B => { B.box(1.8, 1.05, 0.9, 0, 0.1, 0, Y); B.box(1.9, 0.1, 1, 0, 0, 0, K); B.cyl(0.06, 0.06, 0.3, 0.7, 1.15, 0, K); });
      add('mixer', 'Site', 'Concrete mixer', 1.3, 0.8, 1.4, 900, B => { legs4(B, 0.45, 0.3, 0.55); B.cyl(0.35, 0.45, 0.75, 0, 0.55, 0, Y); });
      add('scaffold', 'Site', 'Scaffold tower', 2.0, 1.2, 4.0, 500, B => { legs4(B, 0.95, 0.55, 4, S); for (const y of [2, 3.9]) B.box(2, 0.06, 1.2, 0, y, 0, O); });
      add('bricks', 'Site', 'Stack of blocks', 1.2, 0.8, 0.8, 80, B => { for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) B.box(0.38, 0.19, 0.8, -0.4 + i * 0.4, j * 0.2, 0, 0xa8543b); });
      add('cone', 'Site', 'Safety cone', 0.4, 0.4, 0.7, 10, B => { B.box(0.4, 0.04, 0.4, 0, 0, 0, K); B.cyl(0.03, 0.15, 0.66, 0, 0.04, 0, 0xf97316); });
      add('hedge', 'Plants', 'Hedge section', 2.0, 0.5, 1.0, 40, B => { B.box(2, 1, 0.5, 0, 0, 0, G); });
    }

    const ITEM_MAP = Object.fromEntries(ITEM_DEFS.map(d => [d.id, d]));

    function buildItemGroup(type, o = {}) {
      const def = ITEM_MAP[type];
      const g = new THREE.Group();
      if (!def) return g;
      const mats = new Map();
      const mat = (c, op = 1) => {
        const k = c + '|' + op;
        const grain = c === OAK && !o.hidden ? getMatDef('oak').texture : null;
        if (!mats.has(k)) mats.set(k, new THREE.MeshStandardMaterial({
          map: grain,
          color: o.hidden ? (op < 1 ? 0xe0f2fe : 0xf8fafc) : (grain ? 0xffffff : c), roughness: 0.7, metalness: 0.05,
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
      if (IT.cat === 'Blocks' && !IT.q.trim()) {
        const names = Object.keys(state.blocks || {});
        grid.innerHTML = names.length ? names.map(n => `<div class="it-card" data-b="${n}"><div class="n">${n}</div><div class="s">${state.blocks[n].length} objects · click to insert</div></div>`).join('') : '<div style="padding:10px;color:#8fa0b5;grid-column:1/3">No blocks yet. Select objects, then type BLOCK in the command line.</div>';
        grid.querySelectorAll('[data-b]').forEach(c => { c.onclick = () => acInsertBlock(c.dataset.b); });
        IT.panel.querySelectorAll('.it-cat').forEach(b => b.classList.toggle('on', b.dataset.cat === IT.cat));
        return;
      }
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
      const slot = document.getElementById('acc-items'), head = slot.previousElementSibling, tray = document.getElementById('tray');
      const on = show == null ? slot.classList.contains('collapsed') || tray.classList.contains('hidden') : show;
      slot.classList.toggle('collapsed', !on);
      head.querySelector('span').textContent = (on ? '▾' : '▸') + ' Items';
      if (on) { tray.classList.remove('hidden'); head.scrollIntoView({ block: 'start' }); }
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
#it-panel .foot { border-top:1px solid #394558; padding:6px 10px; color:#8fa0b5; font-size:10px; line-height:1.4; }
#acc-items #it-panel { position:static; width:100%; height:440px; border:0; border-radius:0; box-shadow:none; }
#acc-items #it-panel .hd { display:none; }`;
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
      const slot = document.getElementById('acc-items');
      slot.appendChild(p);
      IT.panel = p;
      p.style.display = 'flex';
      p.querySelector('#it-x').style.display = 'none';
      slot.previousElementSibling.addEventListener('click', () => setTimeout(() => {
        if (slot.classList.contains('collapsed')) { if (IT.placing) itemsStopPlacing(); } else itemsRender();
      }, 0));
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


    // =====================================================================
    //  AutoCAD-class tools, part 1: object snaps, ortho/polar, selection sets,
    //  command prompts, typed coordinates, levels, layers, properties palette
    // =====================================================================
    var acReady = false;
    var snapLock = false;
    var AC = { osnap: true, ortho: false, polar: false, sel: new Set(), level: 'L0', levelMode: 'all', prompt: null, pick: null, refPt: null,
      cands: null, marker: null, props: null, rband: null, cur: null };
    const RAD = Math.PI / 180;
    function isSel(id) { return id === selectedId || (AC !== undefined && AC.sel.has(id)); }
    const acLevels = () => (state.levels || (state.levels = [{ id: 'L0', name: 'Ground Floor', elev: 0 }, { id: 'L1', name: 'First Floor', elev: 3 }]));
    const acLvl = () => acLevels().find(l => l.id === AC.level) || acLevels()[0];
    const acLevelY = () => (acReady ? acLvl().elev : 0);
    const isBoxy = (o) => o.kind === 'box' || o.kind === 'wall' || o.kind === 'window' || o.kind === 'door' || o.kind === 'loft';
    const acBase = (o) => (isBoxy(o) ? o.y - (o.h || 0) / 2 : (o.y != null ? o.y : (o.a ? o.a[1] : 0)));
    function acLevelOf(o) {
      const b = acBase(o) + 0.05; let r = acLevels()[0];
      for (const l of acLevels()) if (l.elev <= b && l.elev >= r.elev) r = l;
      return r;
    }
    function acLevelHidden(o) {
      if (!acReady || AC.levelMode === 'all') return false;
      const lv = acLevels(), li = lv.indexOf(acLevelOf(o)), ci = lv.indexOf(acLvl());
      return AC.levelMode === 'current' ? li !== ci : li > ci;
    }
    const acTargets = () => { const s = new Set(AC.sel); if (selectedId) s.add(selectedId); return [...s].filter(id => findObj(id)); };
    const acOk = (id) => { const o = findObj(id); if (!o) return id; const l = state.layers.find(x => x.id === o.layerId); return l && l.locked ? null : id; };
    const fmtM = (v) => { const u = (state.dimStyle && state.dimStyle.units) || 'm', d = (state.dimStyle && state.dimStyle.decimals) != null ? state.dimStyle.decimals : 2;
      return u === 'mm' ? Math.round(v * 1000) + ' mm' : u === 'ft' ? (v * 3.28084).toFixed(d) + ' ft' : v.toFixed(d) + ' m'; };

    // ---------- footprint helpers ----------
    function acFoot(o) {   // rotated rectangle corners in xz for box-like objects
      let w = o.w, d = o.d;
      if (o.kind === 'item') { w = o.w; d = o.d; }
      if (w == null || d == null || o.x == null) return null;
      const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0);
      const P = (lx, lz) => [o.x + lx * c + lz * s, o.z - lx * s + lz * c];
      return { P, corners: [P(-w / 2, -d / 2), P(w / 2, -d / 2), P(w / 2, d / 2), P(-w / 2, d / 2)], w, d };
    }
    function acSegs(o) {
      if (o.kind === 'line' || o.kind === 'stairs') return [[[o.a[0], o.a[2]], [o.b[0], o.b[2]]]];
      if (o.kind === 'wall') { const f = acFoot(o); const L = (o.w - o.d) / 2; return [[f.P(-L, 0), f.P(L, 0)]]; }
      return [];
    }
    function acEdgeSegs(o) {
      if (o.kind === 'line') return acSegs(o);
      if (['box', 'wall', 'roof', 'loft', 'stairs'].includes(o.kind)) {
        if (o.kind === 'stairs') return acSegs(o);
        const f = acFoot(o); if (!f) return []; const c = f.corners;
        return [[c[0], c[1]], [c[1], c[2]], [c[2], c[3]], [c[3], c[0]]];
      }
      return [];
    }
    function acLocal(o, wx, wz) { const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0); const dx = wx - o.x, dz = wz - o.z; return [dx * c - dz * s, dx * s + dz * c]; }
    function acWorld(o, lx, lz) { const c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0); return [o.x + lx * c + lz * s, o.z - lx * s + lz * c]; }
    function segInt(p, q, r, s2) {
      const d = (q[0] - p[0]) * (s2[1] - r[1]) - (q[1] - p[1]) * (s2[0] - r[0]);
      if (Math.abs(d) < 1e-9) return null;
      const t = ((r[0] - p[0]) * (s2[1] - r[1]) - (r[1] - p[1]) * (s2[0] - r[0])) / d;
      const u = ((r[0] - p[0]) * (q[1] - p[1]) - (r[1] - p[1]) * (q[0] - p[0])) / d;
      if (t < -1e-6 || t > 1 + 1e-6 || u < -1e-6 || u > 1 + 1e-6) return null;
      return { t, u, x: p[0] + t * (q[0] - p[0]), z: p[1] + t * (q[1] - p[1]) };
    }

    // ---------- object snaps ----------
    function acBuildCands() {
      const out = [];
      const add = (x, y, z, type, o, lx, lz) => out.push({ x, y, z, type, id: o && o.id, lx, lz });
      for (const o of state.objects) {
        if (acLevelHidden(o)) continue;
        const b = acBase(o);
        if (o.kind === 'line' || o.kind === 'stairs') {
          add(o.a[0], o.a[1], o.a[2], 'Endpoint', o); add(o.b[0], o.b[1], o.b[2], 'Endpoint', o);
          add((o.a[0] + o.b[0]) / 2, o.a[1], (o.a[2] + o.b[2]) / 2, 'Midpoint', o);
        } else if (['box', 'wall', 'roof', 'loft'].includes(o.kind)) {
          const f = acFoot(o); if (!f) continue;
          const hw = f.w / 2, hd = f.d / 2;
          for (const [lx, lz] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) { const p = f.P(lx, lz); add(p[0], b, p[1], 'Endpoint', o, lx, lz); }
          for (const [lx, lz] of [[0, -hd], [hw, 0], [0, hd], [-hw, 0]]) { const p = f.P(lx, lz); add(p[0], b, p[1], 'Midpoint', o, lx, lz); }
          add(o.x, b, o.z, 'Centre', o, 0, 0);
          if (o.kind === 'wall') { const L = (o.w - o.d) / 2; for (const lx of [-L, L]) { const p = f.P(lx, 0); add(p[0], b, p[1], 'Endpoint', o, lx, 0); } }
        } else if (o.kind === 'item') add(o.x, o.y, o.z, 'Centre', o, 0, 0);
      }
      AC.cands = out; return out;
    }
    function acSnapRay(e) {
      snapLock = false; AC.cur = null;
      if (!acReady || !e || e.clientX == null) { acMarker(null); return; }
      const tool = currentTool;
      const active = AC.pick || ['wall', 'line', 'rect', 'circle', 'roof'].includes(tool);
      if (!active) { acMarker(null); return; }
      const rect = renderer.domElement.getBoundingClientRect();
      const mx = e.clientX - rect.left, my = e.clientY - rect.top;
      const planeY = placeStart ? placeStart.y : acLevelY();
      const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -planeY);
      const gp = new THREE.Vector3();
      if (!raycaster.ray.intersectPlane(plane, gp)) { acMarker(null); return; }
      let best = null, bd = 14;
      if (AC.osnap) {
        if (!AC.cands) acBuildCands();
        const v = new THREE.Vector3();
        for (const c of AC.cands) {
          v.set(c.x, c.y, c.z).project(camera);
          if (v.z > 1) continue;
          const px = (v.x + 1) / 2 * rect.width, py = (1 - v.y) / 2 * rect.height;
          const d = Math.hypot(px - mx, py - my) - (c.type === 'Endpoint' ? 3 : c.type === 'Midpoint' ? 1.5 : 0);
          if (d < bd) { bd = d; best = { x: c.x, z: c.z, y: c.y, type: c.type, id: c.id, lx: c.lx, lz: c.lz, px, py }; }
        }
        // intersections of nearby edges
        if (!best || bd > 6) {
          const near = [];
          for (const o of state.objects) { if (acLevelHidden(o)) continue; for (const sg of acEdgeSegs(o)) { const mxw = (sg[0][0] + sg[1][0]) / 2, mzw = (sg[0][1] + sg[1][1]) / 2; if (Math.hypot(mxw - gp.x, mzw - gp.z) < 12) near.push(sg); } }
          for (let i = 0; i < near.length && i < 60; i++) for (let j = i + 1; j < near.length && j < 60; j++) {
            const r = segInt(near[i][0], near[i][1], near[j][0], near[j][1]); if (!r) continue;
            v.set(r.x, planeY, r.z).project(camera);
            const px = (v.x + 1) / 2 * rect.width, py = (1 - v.y) / 2 * rect.height, d = Math.hypot(px - mx, py - my);
            if (d < bd) { bd = d; best = { x: r.x, z: r.z, y: planeY, type: 'Intersection', px, py }; }
          }
        }
      }
      let x = gp.x, z = gp.z, label = null;
      if (best) { x = best.x; z = best.z; label = best.type; snapLock = true; AC.cur = { ...best }; }
      else {
        const ref = AC.refPt || (placeStart ? [placeStart.x, placeStart.z] : (tool === 'line' && lineStart ? [lineStart[0], lineStart[2]] : ((dragMode === 'rect' || dragMode === 'circle') && dragStart && dragStart.x != null ? [dragStart.x, dragStart.z] : null)));
        if (ref && (AC.ortho || AC.polar)) {
          const dx = x - ref[0], dz = z - ref[1], len = Math.hypot(dx, dz), ang = Math.atan2(dz, dx);
          const step = AC.ortho ? Math.PI / 2 : 15 * RAD, k = Math.round(ang / step);
          if (len > 0.01 && (AC.ortho || Math.abs(ang - k * step) < 4 * RAD)) {
            x = ref[0] + len * Math.cos(k * step); z = ref[1] + len * Math.sin(k * step); snapLock = true;
            label = AC.ortho ? 'Ortho' : `Polar ${Math.round(((-k * step) / RAD + 360) % 360)}°`;
            AC.cur = { x, z, y: planeY, type: label };
          }
        }
      }
      if (snapLock) { raycaster.ray.origin.set(x, 500, z); raycaster.ray.direction.set(0, -1, 0); AC.cur = AC.cur || { x, z, y: planeY, type: label }; }
      if (label) { const v2 = new THREE.Vector3(x, planeY, z).project(camera); acMarker({ px: (v2.x + 1) / 2 * rect.width, py: (1 - v2.y) / 2 * rect.height, label }); } else acMarker(null);
    }
    function acMarker(m) {
      const el = AC.marker; if (!el) return;
      if (!m) { el.style.display = 'none'; return; }
      el.style.display = ''; el.style.left = m.px + 'px'; el.style.top = m.py + 'px'; el.querySelector('span').textContent = m.label;
    }
    function acSnapOverride(e) {   // used by wall/roof first-point placement
      updatePointer(e);
      if (!AC.cur || !snapLock) return null;
      return { x: AC.cur.x, z: AC.cur.z, y: AC.cur.y != null ? AC.cur.y : acLevelY() };
    }

    // ---------- prompts and picks ----------
    function acAsk(q, fn) { AC.prompt = { fn }; cmdLog(q); const i = document.getElementById('cmd-input'); if (i) i.focus(); }
    function acPick(q, cb, refPt) { AC.pick = { cb }; AC.refPt = refPt || null; cmdLog(q); say(q); }
    function acCancel() { AC.prompt = null; AC.pick = null; AC.refPt = null; acMarker(null); }
    function acParsePoint(txt, ref) {
      let m = txt.trim().match(/^(@?)\s*(-?[\d.]+)\s*<\s*(-?[\d.]+)$/);
      if (m) { const dd = +m[2], a = +m[3] * RAD, rel = !!m[1]; const dx = dd * Math.cos(a), dz = -dd * Math.sin(a); return rel && ref ? { x: ref[0] + dx, z: ref[1] + dz } : { x: dx, z: dz }; }
      m = txt.trim().match(/^(@?)\s*(-?[\d.]+)\s*,\s*(-?[\d.]+)$/);
      if (m) { const rel = !!m[1], x = +m[2], z = -(+m[3]); return rel && ref ? { x: ref[0] + x, z: ref[1] + (-(+m[3])) } : { x, z }; }
      return null;
    }
    function acGroundPoint(e) {
      updatePointer(e);
      if (AC.cur && snapLock) return { x: AC.cur.x, z: AC.cur.z, y: AC.cur.y != null ? AC.cur.y : acLevelY(), ref: AC.cur };
      const pt = new THREE.Vector3(); const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -acLevelY());
      if (!raycaster.ray.intersectPlane(plane, pt)) return null;
      return { x: snap(pt.x), z: snap(pt.z), y: acLevelY() };
    }

    // ---------- selection sets ----------
    function acBoxes() {
      const map = new Map();
      modelGroup.traverse(n => { if (n.isMesh || n.isLine) { const id = ownerId(n); if (!id) return; const b = new THREE.Box3().setFromObject(n); if (!b.isEmpty()) { if (map.has(id)) map.get(id).union(b); else map.set(id, b); } } });
      return map;
    }
    function acRectSelect(x0, y0, x1, y1, crossing, additive) {
      const rect = renderer.domElement.getBoundingClientRect();
      const L = Math.min(x0, x1) - rect.left, R = Math.max(x0, x1) - rect.left, T = Math.min(y0, y1) - rect.top, B = Math.max(y0, y1) - rect.top;
      const ids = [];
      acBoxes().forEach((b, id) => {
        const o = findObj(id); if (!o || !acOk(id)) return;
        const v = new THREE.Vector3(); let mnx = 1e9, mxx = -1e9, mny = 1e9, mxy = -1e9;
        for (const X of [b.min.x, b.max.x]) for (const Y of [b.min.y, b.max.y]) for (const Z of [b.min.z, b.max.z]) {
          v.set(X, Y, Z).project(camera); const px = (v.x + 1) / 2 * rect.width, py = (1 - v.y) / 2 * rect.height;
          mnx = Math.min(mnx, px); mxx = Math.max(mxx, px); mny = Math.min(mny, py); mxy = Math.max(mxy, py);
        }
        const inside = mnx >= L && mxx <= R && mny >= T && mxy <= B, touch = !(mxx < L || mnx > R || mxy < T || mny > B);
        if (crossing ? touch : inside) ids.push(id);
      });
      if (!additive) AC.sel.clear();
      ids.forEach(id => AC.sel.add(id));
      selectedId = ids[0] || (additive ? selectedId : null);
      acExpandGroups(); rebuildScene();
      say(`${AC.sel.size} object(s) selected.`);
    }
    function acExpandGroups() {
      const gs = new Set(); acTargets().forEach(id => { const o = findObj(id); if (o && o.grp) gs.add(o.grp); });
      if (gs.size) state.objects.forEach(o => { if (o.grp && gs.has(o.grp)) AC.sel.add(o.id); });
    }

    // ---------- layers (lock, colour, linetype) ----------
    function acLayerFix() {
      state.layers.forEach(l => { if (l.locked == null) l.locked = false; });
    }

    // ---------- levels ----------
    function acSetLevel(id) {
      AC.level = id; groundPlane.constant = -acLevelY(); AC.cands = null;
      const s = document.getElementById('ac-level'); if (s) s.value = id;
      rebuildScene(); say(`Level: ${acLvl().name} (${acLvl().elev.toFixed(2)} m). New objects are drawn at this height.`);
    }
    function acRefreshLevelUI() {
      const s = document.getElementById('ac-level'); if (!s) return;
      s.innerHTML = acLevels().map(l => `<option value="${l.id}">${l.name} (+${l.elev.toFixed(1)})</option>`).join(''); s.value = AC.level;
    }
    function acAddLevel(name, elev) {
      const lv = acLevels(); const id = 'L' + (Date.now() % 100000);
      lv.push({ id, name: name || `Level ${lv.length + 1}`, elev }); lv.sort((a, b) => a.elev - b.elev); acRefreshLevelUI(); return id;
    }
    function acCopyLevel(fromId, toId) {
      const lv = acLevels(), from = lv.find(l => l.id === fromId), to = lv.find(l => l.id === toId);
      if (!from || !to) return 0;
      const ids = state.objects.filter(o => acLevelOf(o).id === from.id && o.kind !== 'roof' && !(o.kind === 'box' && /road|verge|plaza|base/i.test(o.name || ''))).map(o => o.id);
      const dy = to.elev - from.elev;
      const cl = acCloneSet(ids, (c) => { acShift(c, 0, 0, dy); });
      pushHistory(); rebuildScene(); return cl.length;
    }

    // ---------- properties palette ----------
    function acPropsBuild() {
      const p = document.createElement('div'); p.id = 'ac-props';
      p.innerHTML = `<div class="hd">Properties <span class="x" id="acp-x">×</span></div><div id="acp-body"></div>`;
      wrap.appendChild(p); AC.props = p;
      p.querySelector('#acp-x').onclick = () => { p.style.display = 'none'; };
      p.addEventListener('pointerdown', e => e.stopPropagation()); p.addEventListener('wheel', e => e.stopPropagation());
      p.addEventListener('keydown', e => e.stopPropagation());
    }
    function acPropsRefresh() {
      if (!AC.props || getComputedStyle(AC.props).display === 'none') return;
      const body = AC.props.querySelector('#acp-body');
      if (body.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return;
      const ids = acTargets();
      if (!ids.length) { body.innerHTML = '<div class="mut">Nothing selected. Click an object, or drag a window around several.</div>'; return; }
      if (ids.length > 1) {
        body.innerHTML = `<div class="mut">${ids.length} objects selected</div><label>Layer<select id="acp-layer">${state.layers.map(l => `<option value="${l.id}">${l.name}</option>`).join('')}</select></label><button id="acp-del" class="b">Delete selected</button>`;
        body.querySelector('#acp-layer').onchange = (e) => { ids.forEach(id => { findObj(id).layerId = e.target.value; }); pushHistory(); rebuildScene(); };
        body.querySelector('#acp-del').onclick = acEraseSel; return;
      }
      const o = findObj(ids[0]);
      const row = (k, label, val, step) => `<label>${label}<input data-k="${k}" type="number" step="${step || 0.05}" value="${val}"></label>`;
      const f = (v) => Math.round(v * 1000) / 1000;
      let h = `<div class="mut">${o.name || o.kind} · ${o.kind} · ${acLevelOf(o).name}</div>`;
      h += `<label>Layer<select id="acp-layer">${state.layers.map(l => `<option value="${l.id}"${l.id === o.layerId ? ' selected' : ''}>${l.name}</option>`).join('')}</select></label>`;
      if (o.x != null) h += row('x', 'X (east)', f(o.x)) + row('z', 'Z (south)', f(o.z)) + row('base', 'Base elevation', f(acBase(o)));
      if (o.w != null && o.kind !== 'item') h += row('w', 'Width / length', f(o.w));
      if (o.d != null && o.kind !== 'item') h += row('d', 'Depth / thickness', f(o.d));
      if (o.h != null && o.kind !== 'item') h += row('h', 'Height', f(o.h));
      if (o.rot != null || o.x != null) h += row('rotdeg', 'Rotation (deg)', f((o.rot || 0) / RAD), 5);
      if (o.kind === 'item') h += row('s', 'Scale', f(o.s || 1), 0.1);
      if (o.kind === 'stairs') h += row('rise', 'Total rise', f(o.rise), 0.1) + row('w', 'Width', f(o.w), 0.1);
      if (o.matId != null && o.kind !== 'item') h += `<label>Material<select id="acp-mat">${MAT_DEFS.map(m => `<option value="${m.id}"${m.id === o.matId ? ' selected' : ''}>${m.name}</option>`).join('')}</select></label>`;
      h += `<div class="row"><button id="acp-copy" class="b">Copy here</button><button id="acp-del" class="b">Delete</button></div>`;
      body.innerHTML = h;
      body.querySelector('#acp-layer').onchange = (e) => { o.layerId = e.target.value; pushHistory(); rebuildScene(); };
      const mat = body.querySelector('#acp-mat'); if (mat) mat.onchange = () => { o.matId = mat.value; pushHistory(); rebuildScene(); };
      body.querySelector('#acp-del').onclick = acEraseSel;
      body.querySelector('#acp-copy').onclick = () => { const c = acCloneSet([o.id], (q) => acShift(q, 0.5, 0.5, 0)); selectedId = c[0].id; AC.sel.clear(); pushHistory(); rebuildScene(); };
      body.querySelectorAll('input[data-k]').forEach(inp => inp.onchange = () => {
        const k = inp.dataset.k, v = parseFloat(inp.value); if (isNaN(v)) return;
        if (k === 'base') { const d = v - acBase(o); o.y += d; if (o.a) { o.a[1] += d; o.b[1] += d; } }
        else if (k === 'rotdeg') o.rot = v * RAD;
        else if (k === 's') { const d = ITEM_MAP[o.itemType]; o.s = Math.max(0.1, v); o.w = d.w * o.s; o.d = d.d * o.s; o.h = d.h * o.s; }
        else if (k === 'h' && isBoxy(o)) { const b = acBase(o); o.h = Math.max(0.05, v); o.y = b + o.h / 2; }
        else o[k] = (k === 'w' || k === 'd' || k === 'h') ? Math.max(0.02, v) : v;
        if (o.kind === 'wall') { const ch = state.objects.filter(c => c.hostId === o.id); /* openings stay in place */ void ch; }
        pushHistory(); rebuildScene();
      });
    }
    function acEraseSel() {
      const ids = new Set(acTargets()); if (!ids.size) return;
      state.objects = state.objects.filter(o => !ids.has(o.id) && !ids.has(o.hostId));
      AC.sel.clear(); selectedId = null; pushHistory(); rebuildScene();
    }

    function acCoreInit() {
      acLayerFix(); acLevels();
      const st = document.createElement('style');
      st.textContent = `
#ac-snap { position:absolute; width:14px; height:14px; margin:-7px 0 0 -7px; border:2px solid #facc15; pointer-events:none; display:none; z-index:15; }
#ac-snap span { position:absolute; left:16px; top:-2px; white-space:nowrap; font:600 11px Inter,system-ui,sans-serif; color:#facc15; text-shadow:0 0 3px #000,0 0 3px #000; }
#ac-rband { position:absolute; border:1px solid #4a90e2; background:rgba(74,144,226,.14); pointer-events:none; display:none; z-index:14; }
#ac-rband.cross { border-style:dashed; border-color:#4ade80; background:rgba(74,222,128,.12); }
#ac-props { position:absolute; right:56px; top:210px; width:250px; max-height:calc(100% - 230px); overflow:auto; z-index:20; display:none; background:rgba(35,44,56,.97); border:1px solid #46546a; border-radius:6px; color:#e5ecf4; font:12px Inter,system-ui,sans-serif; box-shadow:0 8px 24px rgba(0,0,0,.45); }
#ac-props .hd { display:flex; padding:7px 10px; border-bottom:1px solid #394558; font-weight:700; } #ac-props .x { margin-left:auto; cursor:pointer; font-size:18px; line-height:1; color:#aeb9c8; }
#acp-body { padding:8px 10px; display:flex; flex-direction:column; gap:6px; } #acp-body .mut { color:#8fa0b5; font-size:11px; }
#acp-body label { display:flex; justify-content:space-between; align-items:center; gap:8px; } #acp-body input, #acp-body select { width:118px; height:24px; background:#1d2530 !important; color:#e5ecf4; border:1px solid #46546a; border-radius:3px; padding:0 6px; }
#acp-body .row { display:flex; gap:6px; } #acp-body .b { height:24px; padding:0 10px; border-radius:3px; border:1px solid #46546a; background:#2f3a49; color:#e5ecf4; cursor:pointer; }`;
      document.head.appendChild(st);
      const mk = document.createElement('div'); mk.id = 'ac-snap'; mk.innerHTML = '<span></span>'; wrap.appendChild(mk); AC.marker = mk;
      const rb = document.createElement('div'); rb.id = 'ac-rband'; wrap.appendChild(rb); AC.rband = rb;
      acPropsBuild(); acRefreshLevelUI();

      // click / drag handling in the select tool
      let drag = null;
      window.addEventListener('pointerdown', (e) => {
        if (e.target !== renderer.domElement || e.button !== 0) return;
        if (AC.pick) {
          e.stopImmediatePropagation(); e.preventDefault();
          const p = acGroundPoint(e); if (!p) return;
          const cb = AC.pick.cb; AC.pick = null; AC.refPt = null; acMarker(null); cb(p); return;
        }
        if (currentTool !== 'select') return;
        if (e.shiftKey) {   // add / remove from selection
          updatePointer(e);
          const hits = raycaster.intersectObjects(modelGroup.children, true); const id = hits.length ? acOk(ownerId(hits[0].object)) : null;
          if (id) { if (selectedId && !AC.sel.has(selectedId)) AC.sel.add(selectedId); if (AC.sel.has(id)) AC.sel.delete(id); else AC.sel.add(id); selectedId = id; rebuildScene(); }
          e.stopImmediatePropagation(); e.preventDefault(); return;
        }
        drag = { x: e.clientX, y: e.clientY, moved: false };
      }, true);
      window.addEventListener('pointermove', (e) => {
        if (!drag) return;
        if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 6) drag.moved = true;
        if (!drag.moved) return;
        const rect = wrap.getBoundingClientRect(); const rb2 = AC.rband;
        rb2.style.display = ''; rb2.classList.toggle('cross', e.clientX < drag.x);
        rb2.style.left = Math.min(drag.x, e.clientX) - rect.left + 'px'; rb2.style.top = Math.min(drag.y, e.clientY) - rect.top + 'px';
        rb2.style.width = Math.abs(e.clientX - drag.x) + 'px'; rb2.style.height = Math.abs(e.clientY - drag.y) + 'px';
      });
      window.addEventListener('pointerup', (e) => {
        if (!drag) return; const d = drag; drag = null; AC.rband.style.display = 'none';
        if (d.moved && dragMode == null) acRectSelect(d.x, d.y, e.clientX, e.clientY, e.clientX < d.x, false);
        else if (!d.moved) { AC.sel.clear(); const o = findObj(selectedId); if (o && o.grp) { acExpandGroups(); rebuildScene(); } }
      });
      renderer.domElement.addEventListener('pointermove', (e) => { if (AC.pick || ['wall', 'line', 'rect', 'circle', 'roof'].includes(currentTool)) updatePointer(e); });

      window.addEventListener('keydown', (e) => {
        if (!acReady || studioHidden() || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
        if (e.key === 'F3') { e.preventDefault(); acToggle('osnap'); }
        else if (e.key === 'F8') { e.preventDefault(); acToggle('ortho'); }
        else if (e.key === 'F10') { e.preventDefault(); acToggle('polar'); }
        else if (e.key === 'Escape') { acCancel(); AC.sel.clear(); rebuildScene(); }
        else if (e.key === 'Delete' || e.key === 'Backspace') { if (acTargets().length) { e.preventDefault(); acEraseSel(); } }
        else if ((e.ctrlKey || e.metaKey) && e.key === '1') { e.preventDefault(); acShowProps(true); }
        else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') { e.preventDefault(); state.objects.forEach(o => { if (acOk(o.id)) AC.sel.add(o.id); }); rebuildScene(); }
        else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c' && acTargets().length) { e.preventDefault(); acCommand('COPY', ''); }
      }, true);

      // level controls
      const ls = document.getElementById('ac-level');
      if (ls) ls.onchange = () => acSetLevel(ls.value);
      const lm = document.getElementById('ac-levelmode'); if (lm) lm.onchange = () => { AC.levelMode = lm.value; AC.cands = null; rebuildScene(); };
      const la = document.getElementById('ac-addlevel'); if (la) la.onclick = () => acCommand('LEVEL', 'ADD');
      const lc = document.getElementById('ac-copyup'); if (lc) lc.onclick = () => acCommand('COPYLEVEL', '');
      const pb = document.getElementById('cad-props'); if (pb) pb.onclick = () => acShowProps();
      document.querySelectorAll('#cad-toggles [data-tg]').forEach(b => { if (['osnap', 'ortho', 'polar'].includes(b.dataset.tg)) b.onclick = () => acToggle(b.dataset.tg); });
      acReady = true;
      acSyncToggles();
    }
    function acShowProps(on) { const p = AC.props; const show = on == null ? getComputedStyle(p).display === 'none' : on; p.style.display = show ? 'block' : 'none'; if (show) acPropsRefresh(); }
    function acToggle(k) { AC[k] = !AC[k]; if (k === 'ortho' && AC.ortho) AC.polar = false; if (k === 'polar' && AC.polar) AC.ortho = false; acSyncToggles(); say(`${k.toUpperCase()} ${AC[k] ? 'on' : 'off'}`); }
    function acSyncToggles() { document.querySelectorAll('#cad-toggles [data-tg]').forEach(b => { if (['osnap', 'ortho', 'polar'].includes(b.dataset.tg)) b.classList.toggle('on', !!AC[b.dataset.tg]); }); }

    // =====================================================================
    //  part 2: edit commands, levels/slab/stairs, blocks, dimensions, solids
    // =====================================================================
    function acShift(o, dx, dz, dy) {
      if (o.x != null) { o.x += dx; o.z += dz; if (o.y != null) o.y += dy; }
      for (const k of ['a', 'b', 'tip', 'at']) if (Array.isArray(o[k]) && o[k].length === 3) o[k] = [o[k][0] + dx, o[k][1] + dy, o[k][2] + dz];
      if (o.segs) o.segs = o.segs.map(s => s.map(p => [p[0] + dx, p[1] + dy, p[2] + dz]));
      if (o.x == null && o.y != null && !o.a) o.y += dy;
    }
    function acMapXZ(o, f) {
      if (o.x != null && o.z != null) { const p = f(o.x, o.z); o.x = p[0]; o.z = p[1]; }
      for (const k of ['a', 'b', 'tip', 'at']) if (Array.isArray(o[k]) && o[k].length === 3) { const p = f(o[k][0], o[k][2]); o[k] = [p[0], o[k][1], p[1]]; }
      if (o.segs) o.segs = o.segs.map(s => s.map(q => { const p = f(q[0], q[2]); return [p[0], q[1], p[1]]; }));
    }
    function acWithChildren(ids) { const s = new Set(ids); state.objects.forEach(o => { if (o.hostId && s.has(o.hostId)) s.add(o.id); }); return [...s]; }
    function acCloneSet(ids, xf) {
      const map = new Map(), out = [];
      acWithChildren(ids).forEach(id => { const o = findObj(id); if (!o) return; const c = JSON.parse(JSON.stringify(o)); c.id = uid(); map.set(id, c.id); out.push(c); });
      out.forEach(c => { if (c.hostId && map.has(c.hostId)) c.hostId = map.get(c.hostId); if (xf) xf(c); state.objects.push(c); });
      return out;
    }
    function acDone(msg) { pushHistory(); rebuildScene(); if (msg) { say(msg); cmdLog(msg); } }
    function acNeedSel(cmd) { const ids = acTargets(); if (!ids.length) { cmdLog(`${cmd}: select objects first (click, shift-click or drag a window), then run it again.`); say(`${cmd}: select objects first.`); return null; } return ids; }
    const num = (s, d) => { const v = parseFloat(s); return isNaN(v) ? d : v; };

    // ----- segments (lines and wall centre-lines) -----
    const segOf = (o) => (o.kind === 'line' ? [[o.a[0], o.a[2]], [o.b[0], o.b[2]]] : o.kind === 'wall' ? acSegs(o)[0] : null);
    function setSeg(o, a, b) {
      if (o.kind === 'line') { o.a = [a[0], o.a[1], a[1]]; o.b = [b[0], o.b[1], b[1]]; return; }
      const w = makeWallObj({ x: a[0], z: a[1], y: o.y - o.h / 2 }, { x: b[0], z: b[1], y: o.y - o.h / 2 });
      if (w) { o.x = w.x; o.z = w.z; o.w = w.w; o.rot = w.rot; }
    }
    function acNearSeg(p, skipId) {
      let best = null, bd = 1.0;
      for (const o of state.objects) {
        if (o.id === skipId || acLevelHidden(o)) continue; const s = segOf(o); if (!s) continue;
        const vx = s[1][0] - s[0][0], vz = s[1][1] - s[0][1], L2 = vx * vx + vz * vz || 1e-9;
        let t = ((p.x - s[0][0]) * vx + (p.z - s[0][1]) * vz) / L2; t = Math.max(0, Math.min(1, t));
        const d = Math.hypot(s[0][0] + vx * t - p.x, s[0][1] + vz * t - p.z);
        if (d < bd) { bd = d; best = { o, s, t }; }
      }
      return best;
    }
    const lerp2 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    function acTrim(p) {
      const hit = acNearSeg(p); if (!hit) { say('Trim: click on a line or wall.'); return; }
      const { o, s, t } = hit; const ts = [];
      for (const q of state.objects) { if (q.id === o.id || acLevelHidden(q)) continue; for (const e of (q.kind === 'line' || q.kind === 'wall' ? acSegs(q) : acEdgeSegs(q))) { const r = segInt(s[0], s[1], e[0], e[1]); if (r && r.t > 1e-4 && r.t < 1 - 1e-4) ts.push(r.t); } }
      const lo = Math.max(-1, ...ts.filter(v => v < t)), hi = Math.min(2, ...ts.filter(v => v > t));
      const hasLo = ts.some(v => v < t), hasHi = ts.some(v => v > t);
      if (!hasLo && !hasHi) { state.objects = state.objects.filter(q => q.id !== o.id && q.hostId !== o.id); acDone('Trim: nothing to cut against, object removed.'); return; }
      const A = s[0], B = s[1];
      if (hasLo && hasHi) { const c = JSON.parse(JSON.stringify(o)); c.id = uid(); setSeg(c, lerp2(A, B, hi), B); state.objects.push(c); setSeg(o, A, lerp2(A, B, lo)); }
      else if (hasLo) setSeg(o, A, lerp2(A, B, lo)); else setSeg(o, lerp2(A, B, hi), B);
      acDone('Trimmed.');
    }
    function acExtend(p) {
      const hit = acNearSeg(p); if (!hit) { say('Extend: click near the end of a line or wall.'); return; }
      const { o, s, t } = hit; const atEnd = t > 0.5; const e = atEnd ? s[1] : s[0], f = atEnd ? s[0] : s[1];
      const dx = e[0] - f[0], dz = e[1] - f[1], L = Math.hypot(dx, dz) || 1;
      const far = [e[0] + dx / L * 500, e[1] + dz / L * 500]; let bt = null, bx = null;
      for (const q of state.objects) { if (q.id === o.id || acLevelHidden(q)) continue; for (const sg of acEdgeSegs(q)) { const r = segInt(e, far, sg[0], sg[1]); if (r && r.t > 1e-5 && (bt == null || r.t < bt)) { bt = r.t; bx = [r.x, r.z]; } } }
      if (!bx) { say('Extend: no boundary found beyond that end.'); return; }
      atEnd ? setSeg(o, s[0], bx) : setSeg(o, bx, s[1]); acDone('Extended.');
    }
    function lineX(s1, s2) {   // infinite line intersection
      const d = (s1[1][0] - s1[0][0]) * (s2[1][1] - s2[0][1]) - (s1[1][1] - s1[0][1]) * (s2[1][0] - s2[0][0]);
      if (Math.abs(d) < 1e-9) return null;
      const t = ((s2[0][0] - s1[0][0]) * (s2[1][1] - s2[0][1]) - (s2[0][1] - s1[0][1]) * (s2[1][0] - s2[0][0])) / d;
      return [s1[0][0] + t * (s1[1][0] - s1[0][0]), s1[0][1] + t * (s1[1][1] - s1[0][1])];
    }
    function acFilletChamfer(mode, val, p1, p2) {
      const h1 = acNearSeg(p1), h2 = acNearSeg(p2, h1 && h1.o.id);
      if (!h1 || !h2) { say('Pick two lines or walls near the corner.'); return; }
      const X = lineX(h1.s, h2.s); if (!X) { say('Those lines are parallel.'); return; }
      const keep = (h, p) => { const [a, b] = h.s; const side = (q) => (q[0] - X[0]) * (p.x - X[0]) + (q[1] - X[1]) * (p.z - X[1]); return side(a) >= side(b) ? a : b; };
      const e1 = keep(h1, p1), e2 = keep(h2, p2);
      const u = (e) => { const L = Math.hypot(e[0] - X[0], e[1] - X[1]) || 1; return [(e[0] - X[0]) / L, (e[1] - X[1]) / L]; };
      const u1 = u(e1), u2 = u(e2);
      let d = 0;
      if (mode === 'F' && val > 0) { const cosT = u1[0] * u2[0] + u1[1] * u2[1], th = Math.acos(Math.max(-1, Math.min(1, cosT))); d = val / Math.tan(th / 2); }
      if (mode === 'C') d = val;
      const T1 = [X[0] + u1[0] * d, X[1] + u1[1] * d], T2 = [X[0] + u2[0] * d, X[1] + u2[1] * d];
      setSeg(h1.o, e1, T1); setSeg(h2.o, e2, T2);
      const y = h1.o.kind === 'line' ? h1.o.a[1] : acLevelY() + 0.05, lay = h1.o.layerId;
      const L = (a, b) => state.objects.push({ id: uid(), name: 'Line', kind: 'line', a: [a[0], y, a[1]], b: [b[0], y, b[1]], layerId: lay });
      if (mode === 'C' && d > 0) L(T1, T2);
      if (mode === 'F' && val > 0 && h1.o.kind === 'line' && h2.o.kind === 'line') {
        const cosT = u1[0] * u2[0] + u1[1] * u2[1], th = Math.acos(Math.max(-1, Math.min(1, cosT)));
        const bis = [u1[0] + u2[0], u1[1] + u2[1]], bl = Math.hypot(bis[0], bis[1]) || 1, cd = val / Math.sin(th / 2);
        const C = [X[0] + bis[0] / bl * cd, X[1] + bis[1] / bl * cd];
        const a1 = Math.atan2(T1[1] - C[1], T1[0] - C[0]); let a2 = Math.atan2(T2[1] - C[1], T2[0] - C[0]); let da = a2 - a1;
        while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
        let prev = T1; for (let i = 1; i <= 8; i++) { const a = a1 + da * i / 8, q = [C[0] + val * Math.cos(a), C[1] + val * Math.sin(a)]; L(prev, q); prev = q; }
      }
      acDone(mode === 'F' ? 'Filleted.' : 'Chamfered.');
    }

    // ----- the command dispatcher -----
    function acPickObj(q, cb) { AC.pick = { cb, obj: true }; AC.refPt = null; cmdLog(q); say(q); }
    function acCommand(c, a) {
      const A = (a || '').trim();
      switch (c) {
        case 'COPY': case 'CO': case 'CP': {
          const ids = acNeedSel('COPY'); if (!ids) return true;
          acPick('COPY: pick the base point', (b) => {
            const again = (p) => { const dx = p.x - b.x, dz = p.z - b.z; const c2 = acCloneSet(ids, (o) => acShift(o, dx, dz, 0)); pushHistory(); rebuildScene(); cmdLog(`Copied ${c2.length}. Pick another point, or Esc/Enter to finish.`); acPick('COPY: pick the next point', again, [b.x, b.z]); };
            acPick('COPY: pick the second point', again, [b.x, b.z]);
          });
          return true;
        }
        case 'MIRROR': case 'MI': {
          const ids = acNeedSel('MIRROR'); if (!ids) return true;
          acPick('MIRROR: first point of the mirror line', (p1) => acPick('MIRROR: second point of the mirror line', (p2) => {
            acAsk('Delete the original objects? [Y/N] <N>', (ans) => {
              const dx = p2.x - p1.x, dz = p2.z - p1.z, L = Math.hypot(dx, dz) || 1, d = [dx / L, dz / L];
              const refl = (x, z) => { const vx = x - p1.x, vz = z - p1.z, k = vx * d[0] + vz * d[1]; return [p1.x + 2 * k * d[0] - vx, p1.z + 2 * k * d[1] - vz]; };
              const cl = acCloneSet(ids, (o) => { acMapXZ(o, refl); if (o.rot != null) { const v = [Math.cos(o.rot), -Math.sin(o.rot)], k = v[0] * d[0] + v[1] * d[1], r = [2 * k * d[0] - v[0], 2 * k * d[1] - v[1]]; o.rot = -Math.atan2(r[1], r[0]); } });
              if (/^y/i.test(ans)) { const del = new Set(acWithChildren(ids)); state.objects = state.objects.filter(o => !del.has(o.id) || cl.includes(o)); }
              acDone(`Mirrored ${cl.length} object(s).`);
            });
          }, [p1.x, p1.z]));
          return true;
        }
        case 'ARRAY': case 'AR': {
          const ids = acNeedSel('ARRAY'); if (!ids) return true;
          acAsk('ARRAY: [R]ectangular or [P]olar? <R>', (t) => {
            if (/^p/i.test(t)) {
              acAsk('ARRAY: number of items (including the original)', (n) => acAsk('ARRAY: angle to fill in degrees <360>', (ang) => acPick('ARRAY: pick the centre point', (cen) => {
                const N = Math.max(2, Math.round(num(n, 6))), tot = num(ang, 360) * RAD, step = tot / (Math.abs(tot - 2 * Math.PI) < 1e-6 ? N : N - 1);
                for (let i = 1; i < N; i++) { const th = step * i, c1 = Math.cos(th), s1 = Math.sin(th);
                  acCloneSet(ids, (o) => { acMapXZ(o, (x, z) => { const dx = x - cen.x, dn = -(z - cen.z); return [cen.x + dx * c1 - dn * s1, cen.z - (dx * s1 + dn * c1)]; }); if (o.rot != null) o.rot += th; }); }
                acDone(`Polar array of ${N}.`);
              })));
            } else {
              acAsk('ARRAY: rows, columns (e.g. 2,3)', (rc) => acAsk('ARRAY: row spacing, column spacing in metres (e.g. 3,4)', (sp) => {
                const [r, cc] = rc.split(/[ ,]+/).map(v => Math.max(1, Math.round(num(v, 1)))), [rs, cs] = sp.split(/[ ,]+/).map(v => num(v, 2));
                for (let i = 0; i < r; i++) for (let j = 0; j < (cc || 1); j++) { if (!i && !j) continue; acCloneSet(ids, (o) => acShift(o, j * (cs || rs), -i * rs, 0)); }
                acDone(`Array ${r} x ${cc || 1}.`);
              }));
            }
          });
          return true;
        }
        case 'ROTATE': case 'RO': {
          const ids = acNeedSel('ROTATE'); if (!ids) return true;
          acPick('ROTATE: pick the base point', (b) => acAsk('ROTATE: angle in degrees (counter-clockwise is positive)', (ang) => {
            const th = num(ang, 0) * RAD, c1 = Math.cos(th), s1 = Math.sin(th);
            acWithChildren(ids).forEach(id => { const o = findObj(id); acMapXZ(o, (x, z) => { const dx = x - b.x, dn = -(z - b.z); return [b.x + dx * c1 - dn * s1, b.z - (dx * s1 + dn * c1)]; }); if (o.rot != null) o.rot += th; });
            acDone(`Rotated ${num(ang, 0)}°.`);
          }));
          return true;
        }
        case 'SCALE': case 'SC': {
          const ids = acNeedSel('SCALE'); if (!ids) return true;
          acPick('SCALE: pick the base point', (b) => acAsk('SCALE: scale factor (e.g. 2 or 0.5)', (f) => {
            const k = num(f, 1); if (k <= 0) return;
            acWithChildren(ids).forEach(id => { const o = findObj(id);
              acMapXZ(o, (x, z) => [b.x + (x - b.x) * k, b.z + (z - b.z) * k]);
              for (const key of ['w', 'h', 'd', 'size', 'rise']) if (o[key] != null) o[key] *= k;
              if (o.s != null) o.s *= k; if (o.y != null && !o.a) o.y = b.y + (o.y - b.y) * k; if (o.a) { o.a[1] = b.y + (o.a[1] - b.y) * k; o.b[1] = b.y + (o.b[1] - b.y) * k; } });
            acDone(`Scaled by ${k}.`);
          }));
          return true;
        }
        case 'OFFSET': case 'O': {
          acAsk('OFFSET: distance in metres', (d) => { const dist = Math.abs(num(d, 0.5));
            const again = () => acPick('OFFSET: click the line or wall to offset (Esc to finish)', (p) => { const h = acNearSeg(p); if (!h) { again(); return; }
              acPick('OFFSET: click the side to offset towards', (q) => {
                const s = h.s, vx = s[1][0] - s[0][0], vz = s[1][1] - s[0][1], L = Math.hypot(vx, vz) || 1, nx = -vz / L, nz = vx / L;
                const side = ((q.x - s[0][0]) * nx + (q.z - s[0][1]) * nz) >= 0 ? 1 : -1;
                const c2 = JSON.parse(JSON.stringify(h.o)); c2.id = uid(); setSeg(c2, [s[0][0] + nx * dist * side, s[0][1] + nz * dist * side], [s[1][0] + nx * dist * side, s[1][1] + nz * dist * side]);
                state.objects.push(c2); acDone('Offset created.'); again();
              }); });
            again(); });
          return true;
        }
        case 'TRIM': case 'TR': { const again = () => acPick('TRIM: click the part to remove (Esc or Enter to finish)', (p) => { acTrim(p); again(); }); again(); return true; }
        case 'EXTEND': case 'EX': { const again = () => acPick('EXTEND: click near the end to extend (Esc or Enter to finish)', (p) => { acExtend(p); again(); }); again(); return true; }
        case 'FILLET': case 'F': case 'CHAMFER': case 'CHA': {
          const mode = c[0] === 'F' ? 'F' : 'C';
          acAsk(mode === 'F' ? 'FILLET: radius <0>' : 'CHAMFER: distance <0.5>', (r) => { const v = num(r, mode === 'F' ? 0 : 0.5);
            acPick('Pick the first line or wall', (p1) => acPick('Pick the second line or wall', (p2) => acFilletChamfer(mode, v, p1, p2))); });
          return true;
        }
        case 'ERASE': if (acTargets().length) { acEraseSel(); return true; } return false;
        case 'SELECTALL': state.objects.forEach(o => { if (acOk(o.id)) AC.sel.add(o.id); }); rebuildScene(); cmdLog(`${AC.sel.size} selected.`); return true;
        case 'ORTHO': acToggle('ortho'); return true;
        case 'POLAR': acToggle('polar'); return true;
        case 'OSNAP': acToggle('osnap'); return true;
        case 'PROPERTIES': case 'PR': case 'PROPS': acShowProps(true); return true;
        case 'UCS': cmdLog('UCS: a custom user coordinate system is not available. Coordinates are world X (east) and Y (north).'); return true;
        case 'LEVEL': case 'LV': {
          if (/^ADD/i.test(A)) { acAsk('LEVEL: name of the new level', (nm) => acAsk('LEVEL: elevation in metres', (el) => { const id = acAddLevel(nm, num(el, 3)); acSetLevel(id); })); return true; }
          const m = acLevels().find(l => l.id === A || l.name.toLowerCase().startsWith(A.toLowerCase()) && A);
          if (m) { acSetLevel(m.id); return true; }
          cmdLog('Levels: ' + acLevels().map(l => `${l.name} +${l.elev}`).join(' · ') + '   (LEVEL ADD, or LEVEL <name>)'); return true;
        }
        case 'COPYLEVEL': {
          const lv = acLevels(), i = lv.indexOf(acLvl());
          let to = lv[i + 1]; if (!to) { const h = acAddLevel(`Level ${lv.length + 1}`, acLvl().elev + 3); to = lv.find(l => l.id === h); }
          const n = acCopyLevel(acLvl().id, to.id); acRefreshLevelUI(); cmdLog(`Copied ${n} object(s) from ${acLvl().name} to ${to.name}.`); say(`Copied ${n} object(s) to ${to.name}.`); return true;
        }
        case 'SLAB': {
          const mk = (x0, z0, x1, z1) => { const w = Math.abs(x1 - x0), d = Math.abs(z1 - z0); if (w < 0.3 || d < 0.3) { say('Slab too small.'); return; }
            const y = acLevelY(); state.objects.push({ id: uid(), name: 'Floor Slab', kind: 'box', x: (x0 + x1) / 2, y: y - 0.1, z: (z0 + z1) / 2, w, h: 0.2, d, matId: state.activeMatId, layerId: state.activeLayerId }); acDone(`Floor slab ${w.toFixed(2)} x ${d.toFixed(2)} m at ${acLvl().name}.`); };
          if (/AUTO/i.test(A)) {
            const y = acLevelY(), walls = state.objects.filter(o => o.kind === 'wall' && Math.abs(acBase(o) - y) < 0.2);
            if (!walls.length) { cmdLog('SLAB AUTO: no walls on this level.'); return true; }
            let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; walls.forEach(o => acFoot(o).corners.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[1]); z1 = Math.max(z1, p[1]); })); mk(x0, z0, x1, z1); return true;
          }
          acPick('SLAB: first corner', (p) => acPick('SLAB: opposite corner', (q) => mk(p.x, p.z, q.x, q.z), [p.x, p.z]));
          return true;
        }
        case 'STAIRS': case 'ST': {
          acPick('STAIRS: pick the bottom of the stair', (p) => acPick('STAIRS: pick the top end (sets direction and run)', (q) => {
            const lv = acLevels(), nxt = lv[lv.indexOf(acLvl()) + 1], rise0 = nxt ? nxt.elev - acLvl().elev : 3;
            acAsk(`STAIRS: width in metres <1.0>`, (w) => acAsk(`STAIRS: total rise in metres <${rise0}>`, (r) => {
              const rise = num(r, rise0), n = Math.max(2, Math.round(rise / 0.17)); const y = acLevelY();
              state.objects.push({ id: uid(), name: 'Staircase', kind: 'stairs', a: [p.x, y, p.z], b: [q.x, y, q.z], w: num(w, 1), rise, n, matId: state.activeMatId, layerId: state.activeLayerId });
              acDone(`Staircase: ${n} steps, riser ${(rise / n * 1000).toFixed(0)} mm, run ${Math.hypot(q.x - p.x, q.z - p.z).toFixed(2)} m.`);
            }));
          }, [p.x, p.z]));
          return true;
        }
        case 'BLOCK': {
          const ids = acNeedSel('BLOCK'); if (!ids) return true;
          acAsk('BLOCK: name for the new block', (nm) => acPick('BLOCK: pick the base (insertion) point', (b) => {
            const objs = acWithChildren(ids).map(id => JSON.parse(JSON.stringify(findObj(id))));
            objs.forEach(o => { acShift(o, -b.x, -b.z, -b.y); });
            (state.blocks || (state.blocks = {}))[nm.trim() || 'Block'] = objs; if (itemsReady) itemsRender();
            cmdLog(`Block "${nm}" saved with ${objs.length} object(s). Use INSERT ${nm}, or the Items panel (Blocks).`);
          }));
          return true;
        }
        case 'INSERT': case 'BLOCKS': {
          const bl = state.blocks || {}; const names = Object.keys(bl);
          if (!A) { cmdLog(names.length ? 'Blocks: ' + names.join(', ') + '  (INSERT <name>)' : 'No blocks yet. Select objects and run BLOCK.'); return true; }
          const nm = names.find(n => n.toLowerCase() === A.toLowerCase()); if (!nm) { cmdLog(`No block named "${A}".`); return true; }
          acInsertBlock(nm); return true;
        }
        case 'DIM': case 'DIMLINEAR': case 'DLI': {
          acPick('DIM: first point (snap to a corner to make it follow the object)', (p) => acPick('DIM: second point', (q) => acPick('DIM: click where the dimension line goes', (r) => {
            const dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, off = (r.x - p.x) * nx + (r.z - p.z) * nz;
            const refOf = (pt) => (pt.ref && pt.ref.id ? { id: pt.ref.id, lx: pt.ref.lx || 0, lz: pt.ref.lz || 0 } : null);
            state.objects.push({ id: uid(), name: 'Dimension', kind: 'dim', a: [p.x, acLevelY() + 0.05, p.z], b: [q.x, acLevelY() + 0.05, q.z], off, refA: refOf(p), refB: refOf(q), layerId: state.activeLayerId });
            acDone('Dimension added.' + (refOf(p) || refOf(q) ? ' It updates when the object changes.' : ''));
          }, [p.x, p.z]), [p.x, p.z]));
          return true;
        }
        case 'DIMSTYLE': {
          const ds = state.dimStyle || (state.dimStyle = { units: 'm', decimals: 2, size: 0.3 });
          acAsk(`DIMSTYLE: units m / mm / ft <${ds.units}>`, (u) => acAsk(`DIMSTYLE: decimals <${ds.decimals}>`, (d) => acAsk(`DIMSTYLE: text height in metres <${ds.size}>`, (s) => {
            if (/^(m|mm|ft)$/i.test(u)) ds.units = u.toLowerCase(); ds.decimals = Math.max(0, Math.min(4, Math.round(num(d, ds.decimals)))); ds.size = Math.max(0.05, num(s, ds.size));
            acDone(`Dimension style: ${ds.units}, ${ds.decimals} decimals, text ${ds.size} m.`);
          })));
          return true;
        }
        case 'MLEADER': case 'MLD': {
          acPick('MLEADER: click the point to point at', (p) => acPick('MLEADER: click where the text goes', (q) => acAsk('MLEADER: text', (t) => {
            const y = acLevelY() + 0.05; state.objects.push({ id: uid(), name: 'Leader', kind: 'mleader', tip: [p.x, y, p.z], at: [q.x, y + 0.6, q.z], text: t || 'Note', layerId: state.activeLayerId }); acDone('Leader added.');
          }), [p.x, p.z]));
          return true;
        }
        case 'REVOLVE': case 'REV': {
          acPick('REVOLVE: pick the axis (centre) point', (p) => acAsk('REVOLVE: profile as radius,height pairs, e.g. 0.5,0 0.5,1 0.2,1.5 0,1.7', (t) => {
            const nums = t.split(/[\s;]+/).map(s => s.split(',').map(Number)).filter(a => a.length === 2 && !a.some(isNaN));
            if (nums.length < 2) { cmdLog('REVOLVE: need at least two radius,height pairs.'); return; }
            state.objects.push({ id: uid(), name: 'Revolved solid', kind: 'lathe', x: p.x, y: acLevelY(), z: p.z, prof: nums, matId: state.activeMatId, layerId: state.activeLayerId }); acDone('Revolved solid created.');
          }));
          return true;
        }
        case 'LOFT': {
          acPick('LOFT: pick the centre of the base', (p) => acAsk('LOFT: base width,depth in metres (e.g. 4,3)', (b) => acAsk('LOFT: top width,depth (e.g. 2,1)', (t) => acAsk('LOFT: height in metres', (h) => {
            const [w1, d1] = b.split(/[ ,]+/).map(v => num(v, 2)), [w2, d2] = t.split(/[ ,]+/).map(v => num(v, 1)), H = num(h, 3);
            state.objects.push({ id: uid(), name: 'Lofted solid', kind: 'loft', x: p.x, y: acLevelY() + H / 2, z: p.z, w: w1, d: d1, w2, d2, h: H, rot: 0, matId: state.activeMatId, layerId: state.activeLayerId }); acDone('Lofted solid created.');
          }))));
          return true;
        }
        case 'SWEEP': {
          const lines = acTargets().map(findObj).filter(o => o && o.kind === 'line'); if (!lines.length) { cmdLog('SWEEP: select one or more lines to use as the path.'); return true; }
          acAsk('SWEEP: profile width,height in metres (e.g. 0.2,0.3)', (pr) => { const [pw, ph] = pr.split(/[ ,]+/).map(v => num(v, 0.2));
            const segs = lines.map(l => [l.a.slice(), l.b.slice()]);
            state.objects = state.objects.filter(o => !lines.includes(o));
            state.objects.push({ id: uid(), name: 'Swept solid', kind: 'sweep', segs, pw, ph, matId: state.activeMatId, layerId: state.activeLayerId }); AC.sel.clear(); acDone('Swept solid created from the path.'); });
          return true;
        }
        case 'UNION': case 'UNI': { const ids = acNeedSel('UNION'); if (!ids) return true; if (ids.length < 2) { cmdLog('UNION: select two or more objects.'); return true; } const g = 'g' + Date.now(); ids.forEach(id => { findObj(id).grp = g; }); acDone(`Grouped ${ids.length} objects. They now select and move together.`); return true; }
        case 'SUBTRACT': case 'SU': case 'INTERSECT': case 'IN': {
          const isInt = c === 'INTERSECT' || c === 'IN';
          acPickObj(`${isInt ? 'INTERSECT' : 'SUBTRACT'}: click the first box`, (i1) => acPickObj(`${isInt ? 'INTERSECT' : 'SUBTRACT'}: click the second box`, (i2) => {
            const A1 = findObj(i1), B1 = findObj(i2);
            const ok = (o) => o && o.kind === 'box' && !(o.rot);
            if (!ok(A1) || !ok(B1) || A1.id === B1.id) { cmdLog('Boolean: needs two unrotated box objects (rectangles, slabs, columns).'); return; }
            const ab = (o) => ({ x: [o.x - o.w / 2, o.x + o.w / 2], y: [o.y - o.h / 2, o.y + o.h / 2], z: [o.z - o.d / 2, o.z + o.d / 2] });
            const a1 = ab(A1), b1 = ab(B1), I = {}; let ov = true;
            for (const k of ['x', 'y', 'z']) { I[k] = [Math.max(a1[k][0], b1[k][0]), Math.min(a1[k][1], b1[k][1])]; if (I[k][1] - I[k][0] < 1e-4) ov = false; }
            if (!ov) { cmdLog('Boolean: the two boxes do not overlap.'); return; }
            const mk = (r, src) => ({ id: uid(), name: src.name, kind: 'box', x: (r.x[0] + r.x[1]) / 2, y: (r.y[0] + r.y[1]) / 2, z: (r.z[0] + r.z[1]) / 2, w: r.x[1] - r.x[0], h: r.y[1] - r.y[0], d: r.z[1] - r.z[0], matId: src.matId, layerId: src.layerId });
            const out = [];
            if (isInt) out.push(mk(I, A1));
            else {   // A minus B, as up to six boxes
              const cur = { x: a1.x.slice(), y: a1.y.slice(), z: a1.z.slice() };
              for (const k of ['x', 'y', 'z']) {
                if (I[k][0] > cur[k][0] + 1e-4) { const r = { x: cur.x.slice(), y: cur.y.slice(), z: cur.z.slice() }; r[k] = [cur[k][0], I[k][0]]; out.push(mk(r, A1)); }
                if (I[k][1] < cur[k][1] - 1e-4) { const r = { x: cur.x.slice(), y: cur.y.slice(), z: cur.z.slice() }; r[k] = [I[k][1], cur[k][1]]; out.push(mk(r, A1)); }
                cur[k] = I[k].slice();
              }
            }
            state.objects = state.objects.filter(o => o.id !== A1.id && o.id !== B1.id); state.objects.push(...out); AC.sel.clear(); selectedId = out[0] ? out[0].id : null;
            acDone(isInt ? 'Intersection created.' : `Subtracted: result is ${out.length} box(es).`);
          }));
          return true;
        }
        case 'LAYLOCK': case 'LAYUNLOCK': { const l = state.layers.find(x => x.name.toLowerCase() === A.toLowerCase() || x.id === A); if (!l) { cmdLog('Layer not found.'); return true; } l.locked = c === 'LAYLOCK'; renderLayers(); cmdLog(`Layer ${l.name} ${l.locked ? 'locked' : 'unlocked'}.`); return true; }
        case 'DXFOUT': acDxfOut(/PLAN|2D/i.test(A) ? 'plan' : '3d'); return true;
        case 'DXFIN': acDxfIn(); return true;
        case 'SCHEDULE': peOpen('sched'); return true;
        case 'SECTION': peOpen('sect'); return true;
      }
      return false;
    }
    function acInsertBlock(nm) {
      const objs = (state.blocks || {})[nm]; if (!objs) return;
      const again = () => acPick(`INSERT "${nm}": click the insertion point (Esc to finish)`, (p) => {
        const map = new Map(); const cl = objs.map(o => { const c2 = JSON.parse(JSON.stringify(o)); map.set(o.id, c2.id = uid()); return c2; });
        cl.forEach(c2 => { if (c2.hostId && map.has(c2.hostId)) c2.hostId = map.get(c2.hostId); acShift(c2, p.x, p.z, p.y); state.objects.push(c2); });
        pushHistory(); rebuildScene(); again();
      });
      again();
    }
    // typed coordinates for the line / wall tools
    function acTypedPoint(txt) {
      const ref = currentTool === 'line' && lineStart ? [lineStart[0], lineStart[2]] : (placeStart ? [placeStart.x, placeStart.z] : null);
      const p = acParsePoint(txt, ref); if (!p) return false;
      const y = acLevelY();
      if (currentTool === 'line') {
        const q = [p.x, y + 0.05, p.z];
        if (!lineStart) lineStart = q; else { state.objects.push({ id: uid(), name: 'Line', kind: 'line', a: lineStart, b: q, layerId: state.activeLayerId }); lineStart = q; pushHistory(); rebuildScene(); }
        cmdLog(`Point ${p.x.toFixed(3)}, ${(-p.z).toFixed(3)}`); return true;
      }
      if (currentTool === 'wall') {
        if (!placeStart) { placeStart = { x: p.x, z: p.z, y }; say('Wall: type or click the end point.'); }
        else if (!commitWall(placeStart, { x: p.x, z: p.z, y: placeStart.y })) { placeStart = null; clearGhost(); }
        cmdLog(`Point ${p.x.toFixed(3)}, ${(-p.z).toFixed(3)}`); return true;
      }
      return false;
    }
    function acToolHook(t) {
      if (!acReady || acToolHook.busy) return;
      const map = { dimension: 'DIM' };
      if (map[t]) { acToolHook.busy = true; setTool('select'); acToolHook.busy = false; acCommand(map[t], ''); }
    }

    // ---------- builders for the new object kinds ----------
    function acText(txt, size, color) {
      const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
      g.font = '700 64px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = 'rgba(10,15,24,0.9)'; g.strokeText(txt, 256, 64); g.fillStyle = color; g.fillText(txt, 256, 64);
      const tex = new THREE.CanvasTexture(c); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
      sp.scale.set(size * 4, size, 1); sp.renderOrder = 10; return sp;
    }
    function acBuild(o, H) {
      const g = new THREE.Group();
      const mdef = getMatDef(o.matId);
      const mat = () => { const m = new THREE.MeshStandardMaterial({ color: H.faceColor(mdef), map: H.useTex ? mdef.texture : null, bumpMap: H.useTex ? mdef.bump : null, bumpScale: 2, ...pbrFor(mdef.id, 0.8),
        emissive: H.sel ? 0x1d4ed8 : 0, emissiveIntensity: H.sel ? 0.18 : 0 }); if (mdef.opacity < 1) { m.transparent = true; m.opacity = mdef.opacity; } return m; };
      const edge = (mesh) => { if (state.showEdges) mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 25), new THREE.LineBasicMaterial({ color: H.edgeCol(o.id) }))); return mesh; };
      const add = (geom, x, y, z, ry) => { const m = new THREE.Mesh(geom, mat()); m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.castShadow = m.receiveShadow = true; edge(m); g.add(m); return m; };
      if (o.kind === 'prism') {
        const r = o.w / 2, sh = new THREE.Shape();
        for (let i = 0; i <= o.sides; i++) { const a = i / o.sides * Math.PI * 2; sh[i ? 'lineTo' : 'moveTo'](r * Math.cos(a), r * Math.sin(a)); }
        const geo = new THREE.ExtrudeGeometry(sh, { depth: o.h, bevelEnabled: false });
        geo.rotateX(-Math.PI / 2); geo.translate(0, -o.h / 2, 0);
        add(geo, o.x, o.y, o.z, o.rot);
      } else if (o.kind === 'stairs') {
        const dx = o.b[0] - o.a[0], dz = o.b[2] - o.a[2], run = Math.hypot(dx, dz) || 1, n = o.n || 16, rh = o.rise / n, tr = run / n;
        const grp = new THREE.Group(); grp.position.set(o.a[0], o.a[1], o.a[2]); grp.rotation.y = Math.atan2(dx, dz);
        for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(o.w, (i + 1) * rh, tr), mat()); m.position.set(0, (i + 1) * rh / 2, (i + 0.5) * tr); m.castShadow = m.receiveShadow = true; edge(m); grp.add(m); }
        g.add(grp);
      } else if (o.kind === 'lathe') {
        const pts = o.prof.map(p => new THREE.Vector2(Math.max(0, p[0]), p[1]));
        const m = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), mat()); m.material.side = THREE.DoubleSide; m.position.set(o.x, o.y, o.z); m.castShadow = m.receiveShadow = true; g.add(m);
      } else if (o.kind === 'loft') {
        const hw1 = o.w / 2, hd1 = o.d / 2, hw2 = o.w2 / 2, hd2 = o.d2 / 2, hh = o.h / 2;
        const v = [[-hw1, -hh, -hd1], [hw1, -hh, -hd1], [hw1, -hh, hd1], [-hw1, -hh, hd1], [-hw2, hh, -hd2], [hw2, hh, -hd2], [hw2, hh, hd2], [-hw2, hh, hd2]];
        const quads = [[0, 1, 2, 3].reverse(), [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
        const pos = [], uv = []; quads.forEach(q => { [[0, 1, 2], [0, 2, 3]].forEach(t => t.forEach(i => { pos.push(...v[q[i]]); uv.push(i === 0 || i === 3 ? 0 : 1, i < 2 ? 0 : 1); })); });
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
        const m = new THREE.Mesh(geo, mat()); m.material.side = THREE.DoubleSide; m.position.set(o.x, o.y, o.z); m.castShadow = m.receiveShadow = true; edge(m); g.add(m);
      } else if (o.kind === 'sweep') {
        o.segs.forEach(s => { const dx = s[1][0] - s[0][0], dz = s[1][2] - s[0][2], dy = s[1][1] - s[0][1], L = Math.hypot(dx, dz) || 0.01;
          const geo = new THREE.BoxGeometry(Math.hypot(dx, dy, dz) + o.pw, o.ph, o.pw); geo.rotateZ(Math.atan2(dy, Math.hypot(dx, dz)));   // tilt sloping members
          add(geo, (s[0][0] + s[1][0]) / 2, (s[0][1] + s[1][1]) / 2 + o.ph / 2, (s[0][2] + s[1][2]) / 2, -Math.atan2(dz, dx)); });
      } else if (o.kind === 'dim') {
        const res = (r, p) => { const t = r && findObj(r.id); if (t) { const w = acWorld(t, r.lx, r.lz); return [w[0], p[1], w[1]]; } return p; };
        const A = res(o.refA, o.a), B = res(o.refB, o.b); o.a = A; o.b = B;
        const dx = B[0] - A[0], dz = B[2] - A[2], L = Math.hypot(dx, dz) || 0.001, ux = dx / L, uz = dz / L, nx = -uz, nz = ux, off = o.off || 0.5, sg = off >= 0 ? 1 : -1, y = A[1];
        const V = (x, z) => new THREE.Vector3(x, y, z);
        const A2 = V(A[0] + nx * off, A[2] + nz * off), B2 = V(B[0] + nx * off, B[2] + nz * off), t = 0.12;
        const pts = [V(A[0] + nx * 0.05 * sg, A[2] + nz * 0.05 * sg), V(A2.x + nx * 0.15 * sg, A2.z + nz * 0.15 * sg), V(B[0] + nx * 0.05 * sg, B[2] + nz * 0.05 * sg), V(B2.x + nx * 0.15 * sg, B2.z + nz * 0.15 * sg), A2, B2];
        [A2, B2].forEach(q => { pts.push(V(q.x - (ux + nx) * t, q.z - (uz + nz) * t), V(q.x + (ux + nx) * t, q.z + (uz + nz) * t)); });
        const ls = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: H.sel ? 0x38bdf8 : 0xffd54a, depthTest: false })); ls.renderOrder = 9; g.add(ls);
        const size = (state.dimStyle && state.dimStyle.size) || 0.3, sp = acText(fmtM(L), size, H.sel ? '#7dd3fc' : '#ffd54a'); sp.position.set((A2.x + B2.x) / 2 + nx * size * 0.8 * sg, y + 0.02, (A2.z + B2.z) / 2 + nz * size * 0.8 * sg); g.add(sp);
      } else if (o.kind === 'mleader') {
        const col = H.sel ? 0x38bdf8 : 0xffffff, a = new THREE.Vector3(...o.tip), b = new THREE.Vector3(...o.at);
        const ls = new THREE.Line(new THREE.BufferGeometry().setFromPoints([a, b]), new THREE.LineBasicMaterial({ color: col, depthTest: false })); ls.renderOrder = 9; g.add(ls);
        const cone = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 10), new THREE.MeshBasicMaterial({ color: col })); cone.position.copy(a).lerp(b, 0.05); cone.lookAt(b); cone.rotateX(-Math.PI / 2); g.add(cone);
        const size = (state.dimStyle && state.dimStyle.size) || 0.3; const sp = acText(o.text, size, '#ffffff'); sp.position.copy(b).add(new THREE.Vector3(size * 2, size * 0.5, 0)); g.add(sp);
      }
      return g;
    }

    // =====================================================================
    //  part 3: DXF in/out, schedules, section drawings
    // =====================================================================
    function acLineColor(o) {
      const l = state.layers.find(x => x.id === o.layerId);
      if (l && l.color && /^#[0-9a-f]{6}$/i.test(l.color)) { const c = new THREE.Color(l.color); if ((c.r + c.g + c.b) / 3 > 0.3) return c.getHex(); }
      return 0xe5edf7;
    }
    // ---------- DXF out ----------
    function acDxfOut(mode) {
      const clean = (s) => String(s || '0').replace(/[^A-Za-z0-9_$-]/g, '_').toUpperCase().slice(0, 30) || '0';
      const lay = (o) => { const l = state.layers.find(x => x.id === o.layerId); return clean(l ? l.name : '0'); };
      const kindLayer = (o) => ({ wall: 'A-WALL', window: 'A-GLAZ', door: 'A-DOOR', roof: 'A-ROOF', stairs: 'A-STRS', dim: 'A-DIMS', mleader: 'A-ANNO', box: 'A-MASS', loft: 'A-MASS', lathe: 'A-MASS', sweep: 'A-MASS' })[o.kind] || (o.kind === 'item' ? ({ Vehicles: 'A-VEHICLE', Plants: 'A-PLANT' })[ITEM_MAP[o.itemType] && ITEM_MAP[o.itemType].cat] || 'A-FURN' : lay(o));
      const used = new Set(['0']); const ent = []; const w = (c, v) => ent.push(String(c), String(v));
      const P = (x, y, z) => [x, -z, y];
      const line = (L, a, b) => { used.add(L); w(0, 'LINE'); w(8, L); [[10, a], [11, b]].forEach(([c, p]) => { const q = P(...p); w(c, q[0].toFixed(4)); w(c + 10, q[1].toFixed(4)); w(c + 20, q[2].toFixed(4)); }); };
      const text = (L, p, h, t, rot) => { used.add(L); const q = P(...p); w(0, 'TEXT'); w(8, L); w(10, q[0].toFixed(4)); w(20, q[1].toFixed(4)); w(30, q[2].toFixed(4)); w(40, h); w(1, t); if (rot) w(50, rot); };
      if (mode === '3d') {
        const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
        modelGroup.traverse(m => {
          if (!m.isMesh || !m.geometry) return; const id = ownerId(m), o = id && findObj(id); const L = o ? (o.kind === 'item' ? kindLayer(o) : lay(o)) : '0'; used.add(L);
          m.updateWorldMatrix(true, false); const g = m.geometry, pos = g.attributes.position, idx = g.index;
          const n = idx ? idx.count : pos.count;
          for (let i = 0; i < n; i += 3) {
            const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
            a.fromBufferAttribute(pos, i0).applyMatrix4(m.matrixWorld); b.fromBufferAttribute(pos, i1).applyMatrix4(m.matrixWorld); c.fromBufferAttribute(pos, i2).applyMatrix4(m.matrixWorld);
            w(0, '3DFACE'); w(8, L);
            [a, b, c, c].forEach((v, k) => { const q = P(v.x, v.y, v.z); w(10 + k, q[0].toFixed(4)); w(20 + k, q[1].toFixed(4)); w(30 + k, q[2].toFixed(4)); });
          }
        });
        state.objects.filter(o => o.kind === 'line').forEach(o => line(lay(o), o.a, o.b));
      } else {
        for (const o of state.objects) {
          if (o.kind === 'line') { line(lay(o), o.a, o.b); continue; }
          const L = kindLayer(o), y = acBase(o);
          if (o.kind === 'stairs') { const dx = o.b[0] - o.a[0], dz = o.b[2] - o.a[2], l2 = Math.hypot(dx, dz) || 1, nx = -dz / l2 * o.w / 2, nz = dx / l2 * o.w / 2;
            const c = [[o.a[0] + nx, o.a[2] + nz], [o.b[0] + nx, o.b[2] + nz], [o.b[0] - nx, o.b[2] - nz], [o.a[0] - nx, o.a[2] - nz]]; for (let i = 0; i < 4; i++) line(L, [c[i][0], y, c[i][1]], [c[(i + 1) % 4][0], y, c[(i + 1) % 4][1]]);
            for (let i = 1; i < (o.n || 12); i++) { const t = i / (o.n || 12); line(L, [c[0][0] + (c[1][0] - c[0][0]) * t, y, c[0][1] + (c[1][1] - c[0][1]) * t], [c[3][0] + (c[2][0] - c[3][0]) * t, y, c[3][1] + (c[2][1] - c[3][1]) * t]); } continue; }
          if (o.kind === 'dim') { line(L, o.a, o.b); text(L, [(o.a[0] + o.b[0]) / 2, o.a[1], (o.a[2] + o.b[2]) / 2], 0.25, fmtM(Math.hypot(o.b[0] - o.a[0], o.b[2] - o.a[2]))); continue; }
          if (o.kind === 'mleader') { line(L, o.tip, o.at); text(L, o.at, 0.25, o.text); continue; }
          const host = o.hostId && findObj(o.hostId); const oo = (o.kind === 'window' || o.kind === 'door') ? { ...o, d: (host && host.d) || 0.2 } : o;
          const f = acFoot(oo); if (!f) continue; const c = f.corners;
          for (let i = 0; i < 4; i++) line(L, [c[i][0], y, c[i][1]], [c[(i + 1) % 4][0], y, c[(i + 1) % 4][1]]);
        }
      }
      const out = ['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER', '1', 'AC1009', '9', '$INSUNITS', '70', '6', '0', 'ENDSEC', '0', 'SECTION', '2', 'TABLES', '0', 'TABLE', '2', 'LAYER', '70', String(used.size)];
      [...used].forEach((n, i) => out.push('0', 'LAYER', '2', n, '70', '0', '62', String(7 - (i % 6)), '6', 'CONTINUOUS'));
      out.push('0', 'ENDTAB', '0', 'ENDSEC', '0', 'SECTION', '2', 'ENTITIES', ...ent, '0', 'ENDSEC', '0', 'EOF');
      peDownload(new Blob([out.join('\n')], { type: 'application/dxf' }), mode === '3d' ? 'archstudio_3d.dxf' : 'archstudio_plan.dxf');
      cmdLog(`DXF written (${mode === '3d' ? '3D faces' : '2D plan'}, ${used.size} layers). Open it in AutoCAD, BricsCAD or LibreCAD.`);
    }
    // ---------- DXF in ----------
    function acDxfIn() {
      let inp = document.getElementById('ac-dxf-file');
      if (!inp) { inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.dxf'; inp.id = 'ac-dxf-file'; inp.style.display = 'none'; document.body.appendChild(inp);
        inp.onchange = () => { const f = inp.files[0]; if (!f) return; const r = new FileReader(); r.onload = () => { try { acDxfParse(String(r.result)); } catch (e) { cmdLog('DXF import failed: ' + e.message); } }; r.readAsText(f); inp.value = ''; }; }
      inp.click();
    }
    function acDxfParse(txt) {
      const L = txt.split(/\r?\n/); const segs = []; let i = 0;
      while (i < L.length - 1 && L[i].trim() !== 'ENTITIES') i++;
      let cur = null; const flush = () => {
        if (!cur) return;
        const addSeg = (x1, y1, x2, y2) => segs.push({ l: cur.layer, a: [x1, y1], b: [x2, y2] });
        if (cur.t === 'LINE' && cur.p.length >= 2) addSeg(cur.p[0][0], cur.p[0][1], cur.p[1][0], cur.p[1][1]);
        else if (cur.t === 'LWPOLYLINE' || cur.t === 'POLYLINE') { const p = cur.p; for (let k = 0; k + 1 < p.length; k++) addSeg(p[k][0], p[k][1], p[k + 1][0], p[k + 1][1]); if ((cur.flag & 1) && p.length > 2) addSeg(p[p.length - 1][0], p[p.length - 1][1], p[0][0], p[0][1]); }
        else if (cur.t === 'CIRCLE' && cur.p.length && cur.r) { const [cx, cy] = cur.p[0]; let px = cx + cur.r, py = cy; for (let k = 1; k <= 24; k++) { const a = k / 24 * Math.PI * 2, qx = cx + cur.r * Math.cos(a), qy = cy + cur.r * Math.sin(a); addSeg(px, py, qx, qy); px = qx; py = qy; } }
        cur = null;
      };
      for (i = i + 1; i < L.length - 1; i += 2) {
        const code = parseInt(L[i].trim(), 10), val = L[i + 1].trim();
        if (code === 0) { flush(); if (val === 'ENDSEC') break; if (['LINE', 'LWPOLYLINE', 'POLYLINE', 'CIRCLE'].includes(val)) cur = { t: val, layer: '0', p: [], flag: 0, r: 0, pend: null };
          else if (val === 'VERTEX' && cur && cur.t === 'POLYLINE') cur.vtx = true; else if (val !== 'VERTEX' && val !== 'SEQEND') cur = null; continue; }
        if (!cur) continue;
        if (code === 8) cur.layer = val; else if (code === 70) cur.flag = parseInt(val, 10) || 0; else if (code === 40 && cur.t === 'CIRCLE') cur.r = parseFloat(val);
        else if (code === 10) { cur.pend = parseFloat(val); } else if (code === 20 && cur.pend != null) { cur.p.push([cur.pend, parseFloat(val)]); cur.pend = null; }
        else if (code === 11) cur.px2 = parseFloat(val); else if (code === 21 && cur.px2 != null) { cur.p.push([cur.px2, parseFloat(val)]); cur.px2 = null; }
      }
      flush();
      if (!segs.length) { cmdLog('DXF: no lines, polylines or circles found (only 2D linework is imported).'); return; }
      let mx = 0; segs.forEach(s => { mx = Math.max(mx, Math.abs(s.a[0]), Math.abs(s.a[1]), Math.abs(s.b[0]), Math.abs(s.b[1])); });
      const guess = mx > 2000 ? 'mm' : mx > 300 ? 'cm' : 'm';
      const u = (window.prompt(`DXF units? Type m, cm or mm (${segs.length} segments found, largest coordinate ${Math.round(mx)})`, guess) || guess).toLowerCase();
      const k = u === 'mm' ? 0.001 : u === 'cm' ? 0.01 : 1; const y = acLevelY() + 0.05;
      segs.slice(0, 30000).forEach(s => {
        let ly = state.layers.find(l => l.name.toUpperCase() === s.l.toUpperCase());
        if (!ly) { ly = { id: 'dxf_' + s.l, name: s.l, visible: true, color: '#cbd5e1', locked: false }; state.layers.push(ly); }
        state.objects.push({ id: uid(), name: 'Line', kind: 'line', a: [s.a[0] * k, y, -s.a[1] * k], b: [s.b[0] * k, y, -s.b[1] * k], layerId: ly.id });
      });
      renderLayers(); acDone(`Imported ${Math.min(segs.length, 30000)} line segments from DXF (${u}).`); zoomExtents();
    }

    // ---------- schedules ----------
    function acScheduleData() {
      const lv = acLevels(); const g = new Map();
      const vis = (o) => { const l = state.layers.find(x => x.id === o.layerId); return !l || l.visible !== false; };
      state.objects.filter(o => (o.kind === 'window' || o.kind === 'door') && vis(o)).forEach(o => {
        const sill = Math.max(0, acBase(o) - acLevelOf(o).elev), key = `${o.kind}|${o.w.toFixed(2)}|${o.h.toFixed(2)}|${sill.toFixed(2)}`;
        if (!g.has(key)) g.set(key, { kind: o.kind, w: o.w, h: o.h, sill, qty: 0, lv: new Set() }); const r = g.get(key); r.qty++; r.lv.add(acLevelOf(o).name);
      });
      const rows = [...g.values()].sort((a, b) => (a.kind === b.kind ? b.w * b.h - a.w * a.h : a.kind < b.kind ? 1 : -1));
      let nw = 0, nd = 0; rows.forEach(r => { r.mark = r.kind === 'window' ? 'W' + (++nw) : 'D' + (++nd); r.area = r.w * r.h * r.qty; });
      const walls = lv.map(l => { const ws = state.objects.filter(o => o.kind === 'wall' && acLevelOf(o).id === l.id && vis(o)); const len = ws.reduce((s, o) => s + o.w - o.d, 0), area = ws.reduce((s, o) => s + (o.w - o.d) * o.h, 0);
        const op = state.objects.filter(o => (o.kind === 'window' || o.kind === 'door') && acLevelOf(o).id === l.id).reduce((s, o) => s + o.w * o.h, 0); return { name: l.name, count: ws.length, len, area: Math.max(0, area - op) }; }).filter(w => w.count);
      const slabs = state.objects.filter(o => o.kind === 'box' && /slab/i.test(o.name || '')); const stairs = state.objects.filter(o => o.kind === 'stairs');
      return { rows, walls, slabs: { n: slabs.length, area: slabs.reduce((s, o) => s + o.w * o.d, 0) }, stairs };
    }
    function acScheduleHTML() {
      const d = acScheduleData(); const mm = (v) => Math.round(v * 1000);
      let h = '<h4>Door and window schedule</h4>';
      h += d.rows.length ? `<table class="pe-table"><thead><tr><th>Mark</th><th>Type</th><th class="r">Width mm</th><th class="r">Height mm</th><th class="r">Sill mm</th><th class="r">Qty</th><th>Level</th><th class="r">Area m²</th></tr></thead><tbody>${d.rows.map(r => `<tr><td><b>${r.mark}</b></td><td>${r.kind === 'window' ? 'Window' : 'Door'}</td><td class="r">${mm(r.w)}</td><td class="r">${mm(r.h)}</td><td class="r">${mm(r.sill)}</td><td class="r">${r.qty}</td><td>${[...r.lv].join(', ')}</td><td class="r">${r.area.toFixed(2)}</td></tr>`).join('')}</tbody></table>` : '<p class="pe-note">No windows or doors yet. Use the Window and Door tools on a wall.</p>';
      h += '<h4 style="margin-top:14px">Walls by level</h4>';
      h += d.walls.length ? `<table class="pe-table"><thead><tr><th>Level</th><th class="r">Walls</th><th class="r">Length m</th><th class="r">Net area m²</th></tr></thead><tbody>${d.walls.map(w => `<tr><td>${w.name}</td><td class="r">${w.count}</td><td class="r">${w.len.toFixed(2)}</td><td class="r">${w.area.toFixed(2)}</td></tr>`).join('')}</tbody></table>` : '<p class="pe-note">No walls yet.</p>';
      h += `<h4 style="margin-top:14px">Other</h4><table class="pe-table"><tbody><tr><td>Floor slabs</td><td class="r">${d.slabs.n}</td><td class="r">${d.slabs.area.toFixed(1)} m²</td></tr><tr><td>Staircases</td><td class="r">${d.stairs.length}</td><td class="r">${d.stairs.map(s => s.n + ' steps').join(', ')}</td></tr></tbody></table>`;
      return h;
    }
    function acScheduleCanvas() {
      const d = acScheduleData(), c = document.createElement('canvas'); c.width = 1240; c.height = 1754; const g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.textBaseline = 'top'; g.fillStyle = '#111'; g.font = '700 38px Arial'; g.fillText('SCHEDULES', 70, 70);
      g.font = '22px Arial'; g.fillStyle = '#444'; g.fillText(`${peEls.title.value || 'ArchStudio Project'}  ·  ${new Date().toLocaleDateString()}`, 70, 122);
      let y = 180; const cols = [70, 190, 330, 480, 640, 780, 880, 1030]; const heads = ['Mark', 'Type', 'Width mm', 'Height mm', 'Sill mm', 'Qty', 'Level', 'Area m²'];
      g.fillStyle = '#111'; g.fillRect(70, y, 1100, 38); g.fillStyle = '#fff'; g.font = '700 19px Arial'; heads.forEach((h, i) => g.fillText(h, cols[i] + 6, y + 9)); y += 38;
      g.font = '18px Arial'; const mm = (v) => String(Math.round(v * 1000));
      d.rows.forEach((r, k) => { g.fillStyle = k % 2 ? '#f3f4f6' : '#fff'; g.fillRect(70, y, 1100, 36); g.fillStyle = '#111';
        [r.mark, r.kind === 'window' ? 'Window' : 'Door', mm(r.w), mm(r.h), mm(r.sill), String(r.qty), [...r.lv].join(', ').slice(0, 14), r.area.toFixed(2)].forEach((t, i) => g.fillText(t, cols[i] + 6, y + 9)); y += 36; });
      y += 30; g.font = '700 26px Arial'; g.fillStyle = '#111'; g.fillText('Walls by level', 70, y); y += 40; g.font = '19px Arial';
      d.walls.forEach(w => { g.fillText(`${w.name}: ${w.count} walls, ${w.len.toFixed(1)} m long, ${w.area.toFixed(1)} m² net`, 70, y); y += 30; });
      y += 20; g.fillText(`Floor slabs: ${d.slabs.n} (${d.slabs.area.toFixed(1)} m²)    Staircases: ${d.stairs.length}`, 70, y);
      return c;
    }
    function acExtraPages(pages) {
      const sc = acScheduleCanvas(); pages.push({ w: 595, h: 842, pw: sc.width, ph: sc.height, jpeg: sc.toDataURL('image/jpeg', 0.92) });
      if (AC.section) pages.push({ w: 1191, h: 842, pw: AC.section.canvas.width, ph: AC.section.canvas.height, jpeg: AC.section.jpeg });
      return pages;
    }

    // ---------- section drawing (cut plane, hatch, levels) ----------
    function acCutRect(o, axis, pos) {   // horizontal extent of an object where the plane cuts it
      let oo = o;
      if (o.kind === 'window' || o.kind === 'door') { const host = findObj(o.hostId); oo = { ...o, d: (host && host.d) || 0.25 }; }
      const f = acFoot(oo); if (!f) return null; const c = f.corners, vals = [];
      const k = axis === 'A' ? 1 : 0, m = axis === 'A' ? 0 : 1;
      for (let i = 0; i < 4; i++) { const p = c[i], q = c[(i + 1) % 4]; const dp = p[k] - pos, dq = q[k] - pos;
        if (dp === 0) vals.push(p[m]); if (dp * dq < 0) vals.push(p[m] + (q[m] - p[m]) * (dp / (dp - dq))); }
      if (vals.length < 2) return null; return [Math.min(...vals), Math.max(...vals)];
    }
    function acBuildSection(axis, frac) {
      if (!peR) { peR = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); peR.setPixelRatio(1); peR.setClearColor(0xffffff, 1); peR.outputColorSpace = THREE.SRGBColorSpace; }
      const W = 2100, H = 1485, sheet = document.createElement('canvas'); sheet.width = W; sheet.height = H; const ctx = sheet.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = '#111'; ctx.lineWidth = 3; ctx.strokeRect(20, 20, W - 40, H - 40);
      const saved = { style: state.visualStyle, grid: state.showGrid, edges: state.showEdges, axes: state.showAxes, vm: viewMode, sel: selectedId, lm: AC.levelMode };
      let bounds, pos;
      try {
        selectedId = null; viewMode = '3d'; AC.levelMode = 'all'; applyVisualStyle('hidden', true);
        scene.background = new THREE.Color(0xffffff); gridHelper.visible = false; axesHelper.visible = false; if (IT.ghost) IT.ghost.visible = false;
        bounds = sceneBounds(); const sz = bounds.getSize(new THREE.Vector3()), cen = bounds.getCenter(new THREE.Vector3());
        pos = axis === 'A' ? bounds.min.z + sz.z * frac : bounds.min.x + sz.x * frac;
        const plane = axis === 'A' ? new THREE.Plane(new THREE.Vector3(0, 0, -1), pos) : new THREE.Plane(new THREE.Vector3(-1, 0, 0), pos);
        const cell = [40, 40, W - 80, H - 80 - 130 - 14], iw = cell[2] - 16, ih = cell[3] - 44, ix = cell[0] + 8, iy = cell[1] + 36;
        const diag = sz.length() || 10, cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, diag * 6);
        cam.position.copy(cen).add(axis === 'A' ? new THREE.Vector3(0, 0, diag * 2) : new THREE.Vector3(diag * 2, 0, 0)); cam.lookAt(cen); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
        const cs = []; for (const X of [bounds.min.x, bounds.max.x]) for (const Y of [bounds.min.y, bounds.max.y]) for (const Z of [bounds.min.z, bounds.max.z]) cs.push(new THREE.Vector3(X, Y, Z).applyMatrix4(cam.matrixWorldInverse));
        const mnU = Math.min(...cs.map(v => v.x)), mxU = Math.max(...cs.map(v => v.x)), mnV = Math.min(...cs.map(v => v.y)), mxV = Math.max(...cs.map(v => v.y));
        let fw = (mxU - mnU) * 1.3, fh = (mxV - mnV) * 1.4; if (fw / fh < iw / ih) fw = fh * iw / ih; else fh = fw * ih / iw;
        const cu = (mnU + mxU) / 2, cv = (mnV + mxV) / 2; cam.left = cu - fw / 2; cam.right = cu + fw / 2; cam.top = cv + fh / 2; cam.bottom = cv - fh / 2; cam.updateProjectionMatrix();
        peR.setSize(iw, ih, false); peR.clippingPlanes = [plane]; peR.render(scene, cam); peR.clippingPlanes = []; ctx.drawImage(peR.domElement, ix, iy, iw, ih);
        const pj = (x, y, z) => { const v = new THREE.Vector3(x, y, z).project(cam); return [ix + (v.x + 1) / 2 * iw, iy + (1 - v.y) / 2 * ih]; };
        const P3 = (h, y) => (axis === 'A' ? pj(h, y, pos) : pj(pos, y, h));
        // hatch pattern
        const tile = document.createElement('canvas'); tile.width = tile.height = 12; const tg = tile.getContext('2d'); tg.strokeStyle = '#111'; tg.lineWidth = 1.1; tg.beginPath(); tg.moveTo(0, 12); tg.lineTo(12, 0); tg.moveTo(-3, 3); tg.lineTo(3, -3); tg.moveTo(9, 15); tg.lineTo(15, 9); tg.stroke();
        const hatch = ctx.createPattern(tile, 'repeat');
        const poly = (a, b, y0, y1) => [P3(a, y0), P3(b, y0), P3(b, y1), P3(a, y1)];
        const drawPoly = (pts, fill, lw) => { ctx.beginPath(); pts.forEach((p, i) => (i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1]))); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } ctx.strokeStyle = '#000'; ctx.lineWidth = lw; ctx.stroke(); };
        const cuttable = state.objects.filter(o => (o.kind === 'wall' || (o.kind === 'box' && !/road|verge|grass|soil|excav|lawn/i.test(o.name || ''))) && o.h > 0.05);
        cuttable.forEach(o => { const r = acCutRect(o, axis, pos); if (!r) return; drawPoly(poly(r[0], r[1], o.y - o.h / 2, o.y + o.h / 2), '#fff', 1); drawPoly(poly(r[0], r[1], o.y - o.h / 2, o.y + o.h / 2), hatch, 3.2); });
        state.objects.filter(o => o.kind === 'window' || o.kind === 'door').forEach(o => { const r = acCutRect(o, axis, pos); if (!r) return; const y0 = o.y - o.h / 2, y1 = o.y + o.h / 2; drawPoly(poly(r[0], r[1], y0, y1), '#fff', 1.6);
          if (o.kind === 'window') { const m = (r[0] + r[1]) / 2, a = P3(m - 0.02, y0), b = P3(m - 0.02, y1), c2 = P3(m + 0.02, y0), d2 = P3(m + 0.02, y1); ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.moveTo(c2[0], c2[1]); ctx.lineTo(d2[0], d2[1]); ctx.stroke(); } });
        // level datums
        const hExt = axis === 'A' ? [bounds.min.x, bounds.max.x] : [bounds.min.z, bounds.max.z];
        acLevels().forEach(l => { const a = P3(hExt[0], l.elev), b = P3(hExt[1], l.elev); ctx.save(); ctx.setLineDash([14, 6, 3, 6]); ctx.strokeStyle = '#1d4ed8'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(a[0] - 30, a[1]); ctx.lineTo(b[0] + 30, b[1]); ctx.stroke(); ctx.restore();
          ctx.fillStyle = '#1d4ed8'; ctx.font = '700 17px Arial'; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom'; ctx.fillText(`${l.elev >= 0 ? '+' : ''}${l.elev.toFixed(3)}  ${l.name.toUpperCase()}`, Math.min(b[0] + 36, ix + iw - 250), b[1] - 4); });
        // overall height dim
        const p0 = P3(hExt[0], bounds.min.y), p1 = P3(hExt[0], bounds.max.y); peDim(ctx, Math.max(p0[0] - 40, ix + 10), p0[1], Math.max(p0[0] - 40, ix + 10), p1[1], (bounds.max.y - bounds.min.y).toFixed(2) + ' m');
        // frame, title and scale
        ctx.strokeStyle = '#111'; ctx.lineWidth = 1.5; ctx.strokeRect(cell[0], cell[1], cell[2], cell[3]);
        const lab = axis === 'A' ? 'A–A' : 'B–B'; ctx.fillStyle = '#111'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.font = '700 24px Arial'; ctx.fillText(`SECTION ${lab}`, cell[0] + 14, cell[1] + 20);
        const pxPerM = iw / fw, sc = PE_SCALES.find(v => v >= 4285.7 / pxPerM) || 10000; ctx.font = '600 15px Arial'; ctx.textAlign = 'right'; ctx.fillText(`Scale 1:${sc} @ A3  ·  looking ${axis === 'A' ? 'north' : 'west'}`, cell[0] + cell[2] - 14, cell[1] + 20);
        // plan key (cut line)
        const kx = ix + iw - 330, ky = iy + 8, kw = 310, kh = 230; ctx.fillStyle = '#fff'; ctx.fillRect(kx, ky, kw, kh); ctx.strokeStyle = '#111'; ctx.lineWidth = 1; ctx.strokeRect(kx, ky, kw, kh);
        const bw = bounds.max.x - bounds.min.x || 1, bd = bounds.max.z - bounds.min.z || 1, ks = Math.min((kw - 30) / bw, (kh - 40) / bd), kox = kx + 15 + ((kw - 30) - bw * ks) / 2, koy = ky + 28 + ((kh - 40) - bd * ks) / 2;
        ctx.strokeStyle = '#333'; ctx.lineWidth = 1; state.objects.filter(o => ['wall', 'box', 'roof'].includes(o.kind) && o.w > 0.5).forEach(o => { const f = acFoot(o); if (!f) return; ctx.beginPath(); f.corners.forEach((p, i) => { const X = kox + (p[0] - bounds.min.x) * ks, Y = koy + (p[1] - bounds.min.z) * ks; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.closePath(); ctx.stroke(); });
        ctx.strokeStyle = '#d00'; ctx.lineWidth = 2; ctx.setLineDash([8, 4]); ctx.beginPath();
        if (axis === 'A') { const Y = koy + (pos - bounds.min.z) * ks; ctx.moveTo(kox - 8, Y); ctx.lineTo(kox + bw * ks + 8, Y); } else { const X = kox + (pos - bounds.min.x) * ks; ctx.moveTo(X, koy - 8); ctx.lineTo(X, koy + bd * ks + 8); } ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#d00'; ctx.font = '700 15px Arial'; ctx.textAlign = 'left'; ctx.fillText(`Cut ${lab}`, kx + 8, ky + 14);
      } finally {
        peR.clippingPlanes = []; selectedId = saved.sel; viewMode = saved.vm; AC.levelMode = saved.lm; applyVisualStyle(saved.style, true);
        state.showGrid = saved.grid; state.showEdges = saved.edges; state.showAxes = saved.axes; rebuildScene(); cadSyncUI();
      }
      const ty = H - 40 - 130, tw = W - 80; ctx.strokeStyle = '#111'; ctx.lineWidth = 2; ctx.strokeRect(40, ty, tw, 130);
      const cols = [0.4, 0.22, 0.14, 0.24], heads = ['PROJECT', 'SHEET', 'DATE', 'CUT POSITION'];
      const vals = [peEls.title.value.trim() || 'ArchStudio Project', `SECTION ${axis === 'A' ? 'A–A' : 'B–B'}`, new Date().toLocaleDateString(), `${axis === 'A' ? 'Z' : 'X'} = ${pos.toFixed(2)} m`];
      let cx = 40; cols.forEach((f, i) => { const cw = tw * f; ctx.strokeRect(cx, ty, cw, 130); ctx.fillStyle = '#555'; ctx.font = '600 15px Arial'; ctx.textAlign = 'left'; ctx.textBaseline = 'top'; ctx.fillText(heads[i], cx + 12, ty + 12); ctx.fillStyle = '#111'; ctx.font = i === 0 ? '700 34px Arial' : '700 24px Arial'; ctx.fillText(vals[i], cx + 12, ty + 52, cw - 24); cx += cw; });
      return { canvas: sheet, png: sheet.toDataURL('image/png'), jpeg: sheet.toDataURL('image/jpeg', 0.92) };
    }

    // =====================================================================
    //  Toolbar tools: push/pull on any face, move, rotate, scale, offset,
    //  freehand, arc, circle, polygon, follow me, tape, section, zoom, walk
    // =====================================================================
    const TL = { drag: null, pts: [], preview: null, section: null };
    const TL_TOOLS = ['push', 'move', 'rotate', 'scale', 'offset', 'freehand', 'arc', 'circle', 'polygon', 'followme', 'tape', 'section', 'zoom', 'walk'];
    const TL_HELP = {
      push: 'Push/Pull: press on any face (top, bottom or side) and drag. Drag out to pull, back in to push.',
      move: 'Move: drag an object along the ground. Hold Shift to move it up or down.',
      rotate: 'Rotate: press on an object and drag left or right (5° steps).',
      scale: 'Scale: press on an object and drag up to enlarge, down to shrink.',
      offset: 'Offset: click a face or line, move the mouse, click again (or press and drag).',
      freehand: 'Freehand: press and drag to sketch.',
      arc: 'Arc: click the start, then the end, then a point the curve passes through.',
      circle: 'Circle: press at the centre and drag out the radius.',
      polygon: 'Polygon (6 sides): press at the centre and drag out the radius.',
      followme: 'Follow Me: click a drawn line, arc or sketch to run a profile along it.',
      tape: 'Tape Measure: click two points to read the distance.',
      section: 'Section: drag up or down to move the cut. Click the Section button again to remove it.',
      zoom: 'Zoom: drag up to zoom in, down to zoom out.',
      walk: 'Walk: drag up/down to walk forward/back, left/right to turn. Arrow keys also work.',
    };
    const tlRound = (v, s = 0.05) => Math.round(v / s) * s;
    const tlVal = (t) => { document.getElementById('vcb-input').value = t; };
    function tlSay(t) { document.getElementById('status-prompt').textContent = t; }
    function tlScreen(v) {
      const r = renderer.domElement.getBoundingClientRect(), p = v.clone().project(camera);
      return { x: (p.x + 1) / 2 * r.width + r.left, y: (1 - p.y) / 2 * r.height + r.top };
    }
    function tlHit(e) {
      updatePointer(e); raycaster.setFromCamera(pointer, camera);
      const hits = raycaster.intersectObjects(modelGroup.children, true).filter(h => !TL.section || h.point.y <= TL.section.constant);
      const h = hits.find(x => x.object.isMesh || x.object.isLine && !x.object.isLineSegments);
      if (!h) return null;
      const obj = findObj(ownerId(h.object));
      if (!obj) return null;
      const n = h.face ? h.face.normal.clone().transformDirection(h.object.matrixWorld) : null;
      return { obj, point: h.point.clone(), n };
    }
    function tlPoint(e, y) {
      updatePointer(e);
      const pt = new THREE.Vector3();
      return raycaster.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -y), pt) ? pt : null;
    }
    // every object that travels together: its group, plus windows / doors hosted on it
    function tlFamily(o) {
      const set = o.grp ? state.objects.filter(x => x.grp === o.grp) : [o];
      return set.concat(state.objects.filter(c => c.hostId && set.some(s => s.id === c.hostId) && !set.includes(c)));
    }
    function tlMap(o, fn) {   // apply fn([x,y,z]) -> [x,y,z] to whatever positions an object has
      if (o.x != null) [o.x, o.y, o.z] = fn([o.x, o.y, o.z]);
      for (const k of ['a', 'b', 'tip', 'at']) if (Array.isArray(o[k])) o[k] = fn(o[k]);
      if (o.segs) o.segs = o.segs.map(s => s.map(fn));
    }
    function tlLine(a, b, grp) { return { id: uid(), name: 'Line', kind: 'line', a, b, grp, layerId: state.activeLayerId }; }
    function tlChain(points, closed) {
      const grp = 'g' + uid(), out = [];
      for (let i = 0; i < points.length - 1; i++) out.push(tlLine(points[i], points[i + 1], grp));
      if (closed) out.push(tlLine(points[points.length - 1], points[0], grp));
      return out;
    }
    function tlPreview(points) {
      if (TL.preview) { scene.remove(TL.preview); TL.preview.geometry.dispose(); TL.preview = null; }
      if (!points || points.length < 2) return;
      TL.preview = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points.map(p => new THREE.Vector3(...p))), new THREE.LineBasicMaterial({ color: 0x2563eb, depthTest: false }));
      TL.preview.renderOrder = 20; scene.add(TL.preview);
    }
    function tlDone() { pushHistory(); rebuildScene(); }
    function tlReset() { TL.drag = null; TL.pts = []; tlPreview(null); }
    function tlSectionOff() { TL.section = null; renderer.clippingPlanes = []; }
    function tlArc(a, b, c) {   // circle through start a, end b and a third point c (plan view)
      const d = 2 * (a[0] * (b[2] - c[2]) + b[0] * (c[2] - a[2]) + c[0] * (a[2] - b[2]));
      if (Math.abs(d) < 1e-6) return [a, b];
      const sq = (p) => p[0] * p[0] + p[2] * p[2];
      const ux = (sq(a) * (b[2] - c[2]) + sq(b) * (c[2] - a[2]) + sq(c) * (a[2] - b[2])) / d;
      const uz = (sq(a) * (c[0] - b[0]) + sq(b) * (a[0] - c[0]) + sq(c) * (b[0] - a[0])) / d;
      const r = Math.hypot(a[0] - ux, a[2] - uz), ang = (p) => Math.atan2(p[2] - uz, p[0] - ux);
      const a0 = ang(a), turn = (x) => ((x - a0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
      let sweep = turn(ang(b)); if (turn(ang(c)) > sweep) sweep -= Math.PI * 2;
      return Array.from({ length: 25 }, (_, i) => { const t = a0 + sweep * i / 24; return [ux + r * Math.cos(t), a[1], uz + r * Math.sin(t)]; });
    }

    function tlDown(e) {
      if (TL.drag && TL.drag.sticky) { tlMove(e); TL.lastMade = TL.drag.result; tlOffsetCommit(TL.drag.result); return; }
      const t = currentTool, hit = tlHit(e), D = { t, sx: e.clientX, sy: e.clientY, changed: false };
      const ground = () => { const p = hit ? hit.point : tlPoint(e, acLevelY()); return p ? [p.x, p.y + 0.03, p.z] : null; };

      if (t === 'zoom' || t === 'walk') { D.x = e.clientX; D.y = e.clientY; TL.drag = D; return; }
      if (t === 'section') {
        if (!TL.section) { TL.section = new THREE.Plane(new THREE.Vector3(0, -1, 0), hit ? Math.max(0.2, hit.point.y) : 4); renderer.clippingPlanes = [TL.section]; }
        D.base = TL.section.constant; TL.drag = D; return;
      }
      if (t === 'tape' || t === 'arc') {
        const p = ground(); if (!p) return;
        TL.pts.push(p);
        if (t === 'tape' && TL.pts.length === 2) {
          const d = new THREE.Vector3(...TL.pts[0]).distanceTo(new THREE.Vector3(...TL.pts[1]));
          tlPreview(TL.pts); tlVal(`${Math.round(d * 1000)}mm`); tlSay(`Distance: ${d.toFixed(3)} m`); TL.pts = [];
        } else if (t === 'arc' && TL.pts.length === 3) {
          state.objects.push(...tlChain(tlArc(...TL.pts))); TL.pts = []; tlPreview(null); tlDone();
        } else { tlPreview(null); tlSay(t === 'tape' ? 'Click the second point.' : (TL.pts.length === 1 ? 'Click the end of the arc.' : 'Click a point on the curve.')); }
        return;
      }
      if (t === 'freehand') {
        const p = ground(); if (!p) return;
        D.level = p[1]; D.path = [p]; TL.drag = D; return;
      }
      if (t === 'circle' || t === 'polygon') {
        const p = ground(); if (!p) return;
        D.level = p[1] - 0.03;
        D.obj = { id: uid(), name: t === 'circle' ? 'Cylinder' : 'Polygon', kind: 'prism', sides: t === 'circle' ? 40 : 6, x: p[0], y: D.level + 0.25, z: p[2], w: 0.5, h: 0.5, d: 0.5, matId: state.activeMatId, layerId: state.activeLayerId };
        state.objects.push(D.obj); selectedId = D.obj.id; TL.drag = D; rebuildScene(); return;
      }

      if (!hit) { selectedId = null; rebuildScene(); tlSay(TL_HELP[t]); return; }
      const o = hit.obj;
      if (state.layers.some(l => l.id === o.layerId && l.locked)) { tlSay('That layer is locked.'); return; }
      D.obj = o; selectedId = o.id;

      if (t === 'followme') {
        if (o.kind !== 'line') { tlSay('Follow Me needs a path: draw a Line, Arc or Freehand sketch first, then click it.'); return; }
        const lines = tlFamily(o).filter(x => x.kind === 'line');
        state.objects = state.objects.filter(x => !lines.includes(x));
        const s = { id: uid(), name: 'Swept solid', kind: 'sweep', segs: lines.map(l => [l.a, l.b]), pw: 0.2, ph: 0.3, matId: state.activeMatId, layerId: state.activeLayerId };
        state.objects.push(s); selectedId = s.id; tlDone(); tlSay('Profile 200 × 300 mm swept along the path.'); return;
      }
      if (t === 'push') {
        if (!['box', 'wall', 'prism'].includes(o.kind) || !hit.n) { tlSay('Push/Pull works on the faces of boxes, walls, circles and polygons.'); rebuildScene(); return; }
        const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.rot || 0, 0));
        const l = hit.n.clone().applyQuaternion(q.clone().invert());
        let axis = ['x', 'y', 'z'].reduce((m, k) => Math.abs(l[k]) > Math.abs(l[m]) ? k : m, 'x');
        if (o.kind === 'prism' && axis !== 'y') { D.key = 'r'; D.dir = new THREE.Vector3(l.x, 0, l.z).normalize().applyQuaternion(q); D.base = o.w; }
        else {
          D.key = { x: 'w', y: 'h', z: 'd' }[axis];
          D.dir = new THREE.Vector3(); D.dir[axis] = Math.sign(l[axis]) || 1; D.dir.applyQuaternion(q);
          D.base = o[D.key];
        }
        D.pos = new THREE.Vector3(o.x, o.y, o.z);
        const a = tlScreen(hit.point), b = tlScreen(hit.point.clone().add(D.dir));
        D.sdir = { x: b.x - a.x, y: b.y - a.y };
        const cam = camera.position.distanceTo(hit.point);
        D.mpp = camera.isOrthographicCamera ? (camera.top - camera.bottom) / camera.zoom / wrap.clientHeight
          : 2 * cam * Math.tan(camera.fov * Math.PI / 360) / wrap.clientHeight;
      } else {
        D.fam = tlFamily(o);
        D.orig = JSON.stringify(D.fam);
        D.center = o.x != null ? new THREE.Vector3(o.x, o.y, o.z)
          : new THREE.Box3().setFromPoints(D.fam.flatMap(f => (f.segs ? f.segs.flat() : [f.a, f.b]).filter(Boolean).map(p => new THREE.Vector3(...p)))).getCenter(new THREE.Vector3());
        D.level = hit.point.y;
        D.start = hit.point;
        if (t === 'offset') {
          D.face = tlFace(o, hit);
          if (!D.face) { tlSay('Offset works on flat faces of boxes and walls, the top of circles and polygons, and lines.'); return; }
          TL.face = D.face; TL.lastMade = null; tlSay('Move inside the face to inset, or outside to expand. Click or release to finish, or type a distance.');
        }
      }
      TL.drag = D; rebuildScene();
    }

    // Offset outline on the clicked face. d > 0 grows outward, d < 0 insets.
    function tlFace(o, hit) {
      if (o.kind === 'line') return { o, line: true, plane: new THREE.Plane(new THREE.Vector3(0, 1, 0), -o.a[1]) };
      if (!['box', 'wall', 'prism'].includes(o.kind) || !hit.n) return null;
      const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, o.rot || 0, 0));
      const l = hit.n.clone().applyQuaternion(q.clone().invert());
      const k = ['x', 'y', 'z'].reduce((m, a) => Math.abs(l[a]) > Math.abs(l[m]) ? a : m, 'x');
      if (o.kind === 'prism' && k !== 'y') return null;
      const [U, V] = ['x', 'y', 'z'].filter(a => a !== k), size = { x: o.w, y: o.h, z: o.d };
      const sign = Math.sign(l[k]) || 1, C = new THREE.Vector3(o.x, o.y, o.z), n = new THREE.Vector3();
      n[k] = sign; n.applyQuaternion(q);
      return { o, q, k, U, V, sign, C, a: size[U] / 2, b: size[V] / 2, depth: size[k] / 2,
        plane: new THREE.Plane().setFromNormalAndCoplanarPoint(n, C.clone().addScaledVector(n, size[k] / 2)) };
    }
    function tlFaceDist(F, p) {
      if (F.line) {
        const o = F.o, L = Math.hypot(o.b[0] - o.a[0], o.b[2] - o.a[2]) || 1;
        return (-(o.b[2] - o.a[2]) * (p.x - o.a[0]) + (o.b[0] - o.a[0]) * (p.z - o.a[2])) / L;
      }
      const l = p.clone().sub(F.C).applyQuaternion(F.q.clone().invert());
      return F.o.kind === 'prism' ? Math.hypot(l.x, l.z) - F.a : Math.max(Math.abs(l[F.U]) - F.a, Math.abs(l[F.V]) - F.b);
    }
    function tlOffsetShapes(F, raw) {
      let d = tlRound(raw, 0.01);
      const paint = (list) => list.map(x => Object.assign(x, { color: '#1d4ed8' }));
      if (F.line) {
        const o = F.o, L = Math.hypot(o.b[0] - o.a[0], o.b[2] - o.a[2]) || 1, nx = -(o.b[2] - o.a[2]) / L, nz = (o.b[0] - o.a[0]) / L;
        const move = (v) => [v[0] + nx * d, v[1], v[2] + nz * d];
        return { d, objs: Math.abs(d) > 0.005 ? paint([tlLine(move(o.a), move(o.b), 'g' + uid())]) : [] };
      }
      d = Math.max(d, -Math.min(F.a, F.b) + 0.01);
      const world = (u, v) => {
        const l = new THREE.Vector3(); l[F.U] = u; l[F.V] = v; l[F.k] = F.sign * (F.depth + 0.015);
        return l.applyQuaternion(F.q).add(F.C).toArray();
      };
      const a = F.a + d, b = F.b + d;
      const pts = F.o.kind === 'prism'
        ? Array.from({ length: F.o.sides }, (_, i) => world(a * Math.cos(i / F.o.sides * Math.PI * 2), -a * Math.sin(i / F.o.sides * Math.PI * 2)))
        : [world(-a, -b), world(a, -b), world(a, b), world(-a, b)];
      return { d, objs: Math.abs(d) > 0.005 ? paint(tlChain(pts, true)) : [] };
    }
    function tlOffsetCursor(F, e) {
      updatePointer(e); raycaster.setFromCamera(pointer, camera);   // no object snapping here
      const p = new THREE.Vector3();
      return raycaster.ray.intersectPlane(F.plane, p) ? p : null;
    }
    function tlOffsetCommit(objs) {
      TL.drag = null; tlPreview(null);
      if (objs && objs.length) { state.objects.push(...objs); tlDone(); tlSay('Offset created. Click another face, or type a distance and press Enter to redo it.'); }
    }
    function tlTyped(raw) {   // a typed distance insets the last face picked (negative = outward)
      const v = parseDim(raw);
      if (!TL.face || !v) return false;
      const made = TL.lastMade, fresh = !TL.drag && made && made.every(x => state.objects.includes(x));
      if (fresh) state.objects = state.objects.filter(x => !made.includes(x));
      const r = tlOffsetShapes(TL.face, TL.face.line ? v : -v);
      TL.lastMade = r.objs; tlOffsetCommit(r.objs);
      return true;
    }

    function tlWalk(forward, turn) {
      if (viewMode !== '3d') return;
      const dir = controls.target.clone().sub(camera.position); dir.y = 0; dir.normalize();
      dir.applyAxisAngle(new THREE.Vector3(0, 1, 0), turn);
      camera.position.addScaledVector(dir, forward); camera.position.y = 1.7;
      controls.target.copy(camera.position).addScaledVector(dir, 6);
      controls.update();
    }

    function tlMove(e) {
      const D = TL.drag; if (!D) return;
      const dx = e.clientX - D.sx, dy = e.clientY - D.sy, o = D.obj;
      if (D.t === 'zoom') {
        const k = Math.exp((e.clientY - D.y) * 0.008); D.y = e.clientY;
        if (camera.isOrthographicCamera) { camera.zoom /= k; camera.updateProjectionMatrix(); }
        else camera.position.sub(controls.target).multiplyScalar(k).add(controls.target);
        controls.update(); return;
      }
      if (D.t === 'walk') { tlWalk((D.y - e.clientY) * 0.05, (D.x - e.clientX) * 0.004); D.x = e.clientX; D.y = e.clientY; return; }
      if (D.t === 'section') { TL.section.constant = Math.max(0.1, D.base - dy * 0.04); tlVal(`${Math.round(TL.section.constant * 1000)}mm`); return; }
      if (D.t === 'freehand') {
        const p = tlPoint(e, D.level); if (!p) return;
        const q = [p.x, D.level, p.z], last = D.path[D.path.length - 1];
        if (Math.hypot(q[0] - last[0], q[2] - last[2]) > 0.15) { D.path.push(q); tlPreview(D.path); }
        return;
      }
      if (Math.hypot(dx, dy) < 3 && !D.changed) return;
      D.changed = true;
      if (D.t === 'circle' || D.t === 'polygon') {
        const p = tlPoint(e, D.level); if (!p) return;
        const r = Math.max(0.1, tlRound(Math.hypot(p.x - o.x, p.z - o.z)));
        o.w = o.d = r * 2; tlVal(`R ${Math.round(r * 1000)}mm`); rebuildScene(); return;
      }
      if (D.t === 'push') {
        const len2 = D.sdir.x ** 2 + D.sdir.y ** 2;
        // faces pointing straight at the camera have no screen direction, so drag up / down instead
        const move = Math.sqrt(len2) * D.mpp > 0.25 ? (dx * D.sdir.x + dy * D.sdir.y) / len2 : -dy * D.mpp;
        const size = Math.max(Math.min(0.05, D.base), tlRound(D.base + move * (D.key === 'r' ? 2 : 1)));
        if (D.key === 'r') o.w = o.d = size;
        else {
          o[D.key] = size;
          const c = D.pos.clone().addScaledVector(D.dir, (size - D.base) / 2);
          o.x = c.x; o.y = c.y; o.z = c.z;
        }
        tlVal(`${Math.round(size * 1000)}mm`); rebuildScene(); return;
      }
      if (D.t === 'offset') {
        const p = tlOffsetCursor(D.face, e); if (!p) return;
        const r = tlOffsetShapes(D.face, tlFaceDist(D.face, p)); D.result = r.objs;
        tlPreview(r.objs.length ? r.objs.flatMap(x => [x.a, x.b]) : null);
        tlVal(`${Math.round(Math.abs(r.d) * 1000)}mm`); return;
      }
      // move / rotate / scale always work from the state at the start of the drag
      const orig = JSON.parse(D.orig);
      orig.forEach((s, i) => Object.assign(D.fam[i], s));
      const C = D.center;
      if (D.t === 'move') {
        let mx = 0, my = 0, mz = 0;
        if (e.shiftKey) my = tlRound(-dy * 0.03);
        else { const p = tlPoint(e, D.level); if (!p) return; mx = tlRound(p.x - D.start.x); mz = tlRound(p.z - D.start.z); }
        D.fam.forEach(f => tlMap(f, v => [v[0] + mx, v[1] + my, v[2] + mz]));
        tlVal(`${Math.round(Math.hypot(mx, my, mz) * 1000)}mm`);
      } else if (D.t === 'rotate') {
        const deg = Math.round(dx * 0.6 / 5) * 5, th = deg * Math.PI / 180, c = Math.cos(th), s = Math.sin(th);
        D.fam.forEach((f, i) => {
          tlMap(f, v => [C.x + (v[0] - C.x) * c + (v[2] - C.z) * s, v[1], C.z - (v[0] - C.x) * s + (v[2] - C.z) * c]);
          if (f.x != null) f.rot = (orig[i].rot || 0) + th;
        });
        tlVal(`${deg}°`);
      } else {
        const k = Math.max(0.1, Math.round(Math.exp(-dy * 0.006) * 20) / 20);
        const base = D.obj.h ? D.obj.y - D.obj.h / 2 : C.y;
        D.fam.forEach((f, i) => {
          tlMap(f, v => [C.x + (v[0] - C.x) * k, base + (v[1] - base) * k, C.z + (v[2] - C.z) * k]);
          for (const key of ['w', 'h', 'd', 'size', 'rise', 'pw', 'ph']) if (f[key] != null && f.kind !== 'item') f[key] *= k;
          if (f.kind === 'item') f.s = (orig[i].s || 1) * k;
        });
        tlVal(`× ${k.toFixed(2)}`);
      }
      rebuildScene();
    }

    function tlUp() {
      const D = TL.drag; if (!D) return;
      if (D.t === 'offset') {
        if (!D.changed) { D.sticky = true; return; }   // click, move, click
        TL.lastMade = D.result; tlOffsetCommit(D.result); return;
      }
      TL.drag = null;
      if (D.t === 'freehand') { tlPreview(null); if (D.path.length > 1) { state.objects.push(...tlChain(D.path)); tlDone(); } }
      else if (D.t === 'circle' || D.t === 'polygon') tlDone();
      else if (['push', 'move', 'rotate', 'scale'].includes(D.t) && D.changed) tlDone();
    }

    window.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target !== renderer.domElement || !TL_TOOLS.includes(currentTool) || AC.pick) return;
      e.stopImmediatePropagation(); e.preventDefault();
      tlDown(e);
    }, true);
    window.addEventListener('pointermove', tlMove);
    window.addEventListener('pointerup', tlUp);
    window.addEventListener('keydown', (e) => {
      if (studioHidden() || ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
      if (e.key === 'Escape') tlReset();
      if (currentTool !== 'walk') return;
      const k = { ArrowUp: [0.5, 0], ArrowDown: [-0.5, 0], ArrowLeft: [0, 0.08], ArrowRight: [0, -0.08] }[e.key];
      if (k) { e.preventDefault(); tlWalk(...k); }
    });

    // ===== More Tools panel: extra drawing / camera / style tools and building generators =====
    const MT = { pts: [], mode: '', prev: null, drag: null };
    const mtSel = () => findObj(selectedId);
    const mtBox = (name, x, y, z, w, h, d, rot, matId, grp) => ({ id: uid(), name, kind: 'box', x, y, z, w, h, d, rot, matId, grp, layerId: state.activeLayerId });
    function mtSaveView() { MT.prev = [camera.position.clone(), controls.target.clone()]; }
    // Replace the selected box with parts laid out in its own frame: u along its long side, y up from its base, v across
    function mtGen(make) {
      const o = mtSel();
      if (!o || !['box', 'wall'].includes(o.kind)) return tlSay('Select a box or wall first (Select tool), then press the button.');
      const long = o.w >= o.d, L = long ? o.w : o.d, T = long ? o.d : o.w, rot = (o.rot || 0) + (long ? 0 : Math.PI / 2);
      const c = Math.cos(rot), s = Math.sin(rot), y0 = o.y - o.h / 2, grp = 'g' + uid(), out = [];
      make({ L, T, H: o.h, add: (u, y, v, w, h, d, turn = 0) => out.push(mtBox('Part', o.x + u * c + v * s, y0 + y, o.z - u * s + v * c, w, h, d, rot + turn, o.matId, grp)) });
      state.objects = state.objects.filter(x => x !== o && x.hostId !== o.id).concat(out);
      selectedId = out[0].id; tlDone(); tlSay(`${out.length} parts created (grouped). Undo restores the original.`);
    }
    const mtCount = (len, step) => Math.max(2, Math.round(len / step));
    const MT_GEN = {
      'Stairs': () => mtGen(({ L, T, H, add }) => { const n = mtCount(H, 0.17), t = L / n; for (let i = 0; i < n; i++) add(-L / 2 + t * (i + 0.5), H * (i + 1) / n / 2, 0, t, H * (i + 1) / n, T); }),
      'Spiral stair': () => mtGen(({ L, H, add }) => { const n = mtCount(H, 0.18), r = Math.max(1, L / 2); add(0, H / 2, 0, 0.2, H, 0.2); for (let i = 0; i < n; i++) { const a = i * Math.PI / 8; add(Math.cos(a) * r / 2, H * (i + 1) / n, -Math.sin(a) * r / 2, r, 0.06, 0.32, a); } }),
      'Louvres': () => mtGen(({ L, T, H, add }) => { const n = mtCount(H, 0.2); for (let i = 0; i < n; i++) add(0, H * (i + 0.5) / n, 0, L, 0.05, T); }),
      'Slats': () => mtGen(({ L, T, H, add }) => { const n = mtCount(L, 0.2); for (let i = 0; i < n; i++) add(-L / 2 + L * (i + 0.5) / n, H / 2, 0, 0.06, H, T); }),
      'Grid screen': () => mtGen(({ L, T, H, add }) => { const nx = mtCount(L, 0.6), ny = mtCount(H, 0.6); for (let i = 0; i <= nx; i++) add(-L / 2 + L * i / nx, H / 2, 0, 0.05, H, T); for (let j = 0; j <= ny; j++) add(0, H * j / ny, 0, L, 0.05, T); }),
      'Frame': () => mtGen(({ L, T, H, add }) => { const f = 0.08; add(0, f / 2, 0, L, f, T); add(0, H - f / 2, 0, L, f, T); add(-L / 2 + f / 2, H / 2, 0, f, H - 2 * f, T); add(L / 2 - f / 2, H / 2, 0, f, H - 2 * f, T); add(0, H / 2, 0, f, H - 2 * f, T); }),
      'Wall panels': () => mtGen(({ L, T, H, add }) => { const n = mtCount(L, 1.2), w = L / n; for (let i = 0; i < n; i++) add(-L / 2 + w * (i + 0.5), H / 2, 0, w - 0.03, H, T); }),
      'Joists': () => mtGen(({ L, T, H, add }) => { const n = mtCount(L, 0.45); for (let i = 0; i <= n; i++) add(-L / 2 + L * i / n, H / 2, 0, 0.05, H, T); }),
    };
    function mtLine(fn) {
      const o = mtSel();
      if (!o || o.kind !== 'line') return tlSay('Draw a line and select it first.');
      fn(o, Math.hypot(o.b[0] - o.a[0], o.b[2] - o.a[2]), (t) => [0, 1, 2].map(i => o.a[i] + (o.b[i] - o.a[i]) * t)); tlDone();
    }
    const MT_PATH = {
      'Columns on line': () => mtLine((o, len, at) => { const n = Math.max(1, Math.round(len / 3)), g = 'g' + uid(); for (let i = 0; i <= n; i++) { const p = at(i / n); state.objects.push(mtBox('Column', p[0], p[1] + 1.5, p[2], 0.3, 3, 0.3, 0, state.activeMatId, g)); } }),
      'Railing on line': () => mtLine((o, len, at) => { const n = mtCount(len, 1), g = 'g' + uid(), rot = -Math.atan2(o.b[2] - o.a[2], o.b[0] - o.a[0]), m = at(0.5); for (let i = 0; i <= n; i++) { const p = at(i / n); state.objects.push(mtBox('Post', p[0], p[1] + 0.5, p[2], 0.06, 1, 0.06, rot, state.activeMatId, g)); } state.objects.push(mtBox('Handrail', m[0], m[1] + 1.03, m[2], len, 0.06, 0.09, rot, state.activeMatId, g)); }),
      'Divide line in 5': () => mtLine((o, len, at) => { state.objects = state.objects.filter(x => x !== o); for (let i = 0; i < 5; i++) state.objects.push(tlLine(at(i / 5), at((i + 1) / 5))); selectedId = null; }),
    };
    const MT_DRAW = { 'Rotated rectangle': 'rrect', '3 point arc': 'arc3', 'Pie': 'pie', 'Protractor': 'protractor', 'Zoom window': 'zwin', 'Position camera': 'poscam', 'Look around': 'look' };
    const MT_ACT = {
      'Make component': () => { const ids = acTargets(); if (!ids.length) return tlSay('Select objects first (Shift-click for several).'); const g = 'g' + uid(); ids.forEach(i => { findObj(i).grp = g; }); tlDone(); tlSay('Component made: its parts now move together.'); },
      'Explode': () => { const o = mtSel(); if (!o || !o.grp) return tlSay('Select a component first.'); const g = o.grp; state.objects.forEach(x => { if (x.grp === g) delete x.grp; }); AC.sel.clear(); tlDone(); tlSay('Component exploded.'); },
      'Zoom extents': () => { mtSaveView(); zoomExtents(); },
      'Previous view': () => { if (!MT.prev) return tlSay('No previous view yet.'); const [p, t] = MT.prev; mtSaveView(); camera.position.copy(p); controls.target.copy(t); controls.update(); },
      'X-ray': () => { MT.mode = MT.mode === 'xray' ? '' : 'xray'; rebuildScene(); },
      'Wireframe': () => { MT.mode = MT.mode === 'wire' ? '' : 'wire'; rebuildScene(); },
      'Monochrome': () => { MT.mode = MT.mode === 'mono' ? '' : 'mono'; rebuildScene(); },
    };
    function mtStyle() {
      if (!MT.mode) return;
      modelGroup.traverse(n => {
        const m = n.isMesh && n.material;
        if (!m || Array.isArray(m) || m.userData.mt === MT.mode) return;
        m.userData.mt = MT.mode;
        if (MT.mode === 'xray') Object.assign(m, { transparent: true, opacity: 0.3, depthWrite: false });
        else if (MT.mode === 'wire') m.visible = false;
        else { m.color.set(0xe5e7eb); m.emissive.set(0x222222); m.map = null; }
        m.needsUpdate = true;
      });
    }
    // ----- second batch: sloping members, openings, more stairs, copies -----
    const mtOpening = (ow, oh, sill, glass) => mtGen(({ L, T, H, add }) => {
      const w = Math.min(ow, L * 0.8), h = Math.min(oh, H * 0.85), s = Math.min(sill, H - h), side = (L - w) / 2, top = H - s - h, f = 0.06;
      for (const k of [-1, 1]) { add(k * (w + side) / 2, H / 2, 0, side, H, T); add(k * (w - f) / 2, s + h / 2, 0, f, h, T + 0.04); }
      if (top > 0.01) add(0, H - top / 2, 0, w, top, T);
      if (s > 0.01) add(0, s / 2, 0, w, s, T);
      add(0, s + h - f / 2, 0, w - 2 * f, f, T + 0.04);
      if (glass) { add(0, s + f / 2, 0, w - 2 * f, f, T + 0.04); add(0, s + h / 2, 0, f, h - 2 * f, 0.05); }
    });
    // sloping members run between two points given in the box's own frame; they sit on top of it
    function mtFrame(make) {
      const o = mtSel();
      if (!o || !['box', 'wall'].includes(o.kind)) return tlSay('Select a box or wall first.');
      const long = o.w >= o.d, L = long ? o.w : o.d, T = long ? o.d : o.w, rot = (o.rot || 0) + (long ? 0 : Math.PI / 2);
      const c = Math.cos(rot), s = Math.sin(rot), y0 = o.y + o.h / 2, grp = 'g' + uid();
      const at = (u, y, v) => [o.x + u * c + v * s, y0 + y, o.z - u * s + v * c];
      make({ L, T, beam: (a, b, size = 0.08) => state.objects.push({ id: uid(), name: 'Member', kind: 'sweep', segs: [[at(...a), at(...b)]], pw: size, ph: size, grp, matId: state.activeMatId, layerId: state.activeLayerId }) });
      tlDone(); tlSay('Roof members added on top (grouped).');
    }
    const mtStep = (add, u, v, h, w, d) => add(u, h / 2, v, w, h, d);
    Object.assign(MT_GEN, {
      'Window opening': () => mtOpening(1.2, 1.2, 0.9, true),
      'Door opening': () => mtOpening(0.9, 2.1, 0, false),
      'L-shaped stair': () => mtGen(({ L, H, add }) => { const n = mtCount(H, 0.17), h = H / n, half = Math.floor(n / 2), t = 0.27, run = half * t; for (let i = 0; i < half; i++) mtStep(add, i * t - run / 2, 0, h * (i + 1), t, 1); mtStep(add, run / 2 + 0.5, 0, h * (half + 1), 1, 1); for (let i = half + 1; i < n; i++) mtStep(add, run / 2 + 0.5, 0.5 + (i - half - 0.5) * t, h * (i + 1), 1, t); }),
      'U-shaped stair': () => mtGen(({ H, add }) => { const n = mtCount(H, 0.17), h = H / n, half = Math.floor(n / 2), t = 0.27, run = half * t; for (let i = 0; i < half; i++) mtStep(add, i * t - run / 2, -0.55, h * (i + 1), t, 1); mtStep(add, run / 2 + 0.5, 0, h * (half + 1), 1, 2.1); for (let i = half + 1; i < n; i++) mtStep(add, run / 2 - (i - half - 0.5) * t, 0.55, h * (i + 1), t, 1); }),
      'Ramp': () => mtFrame(({ L, T, beam }) => { const o = mtSel(); for (let i = 0; i < 10; i++) { const v = -T / 2 + T * (i + 0.5) / 10; beam([-L / 2, -o.h, v], [L / 2, 0, v], T / 10); } }),
      'Rafters (gable)': () => mtFrame(({ L, T, beam }) => { const n = mtCount(L, 0.6), r = T * 0.3; for (let i = 0; i <= n; i++) { const u = -L / 2 + L * i / n; beam([u, 0, -T / 2], [u, r, 0]); beam([u, r, 0], [u, 0, T / 2]); } beam([-L / 2, r, 0], [L / 2, r, 0], 0.1); }),
      'Roof trusses': () => mtFrame(({ L, T, beam }) => { const n = mtCount(L, 2), r = T * 0.25; for (let i = 0; i <= n; i++) { const u = -L / 2 + L * i / n, A = [u, 0, -T / 2], B = [u, 0, T / 2], C = [u, r, 0]; beam(A, B); beam(A, C); beam(C, B); beam(C, [u, 0, 0]); for (const k of [-1, 1]) beam([u, 0, 0], [u, r / 2, k * T / 4], 0.06); } }),
      'Hip roof': () => mtFrame(({ L, T, beam }) => { const r = T * 0.3, e = Math.max(0, L / 2 - T / 2); beam([-e, r, 0], [e, r, 0], 0.1); for (const k of [-1, 1]) for (const j of [-1, 1]) beam([k * L / 2, 0, j * T / 2], [k * e, r, 0], 0.1); for (const j of [-1, 1]) { beam([-L / 2, 0, j * T / 2], [L / 2, 0, j * T / 2]); beam([j * L / 2, 0, -T / 2], [j * L / 2, 0, T / 2]); } }),
      'Shelves': () => mtGen(({ L, T, H, add }) => { const n = mtCount(H, 0.4); for (let j = 0; j <= n; j++) add(0, H * j / n, 0, L, 0.03, T); for (const k of [-1, 1]) add(k * L / 2, H / 2, 0, 0.04, H, T); }),
      'Brick courses': () => mtGen(({ L, T, H, add }) => { const ny = Math.min(20, mtCount(H, 0.15)), bh = H / ny, nx = Math.min(20, mtCount(L, 0.45)), bw = L / nx; for (let j = 0; j < ny; j++) for (let i = 0; i <= nx; i++) { const a = Math.max(-L / 2, -L / 2 + (i - (j % 2) / 2) * bw), b = Math.min(L / 2, -L / 2 + (i + 1 - (j % 2) / 2) * bw); if (b - a > 0.05) add((a + b) / 2, bh * (j + 0.5), 0, b - a - 0.01, bh - 0.01, T); } }),
    });
    function mtCopy(o, dx, dy, dz, grp) { const n = JSON.parse(JSON.stringify(o)); n.id = uid(); n.grp = grp; tlMap(n, v => [v[0] + dx, v[1] + dy, v[2] + dz]); state.objects.push(n); }
    Object.assign(MT_PATH, {
      'Wall from line': () => mtLine((o, len, at) => { const m = at(0.5); state.objects.push(mtBox('Wall', m[0], m[1] + 1.5, m[2], len, 3, 0.2, -Math.atan2(o.b[2] - o.a[2], o.b[0] - o.a[0]), state.activeMatId)); }),
      'Beam from line': () => mtLine((o) => { state.objects.push({ id: uid(), name: 'Beam', kind: 'sweep', segs: [[o.a, o.b]], pw: 0.2, ph: 0.4, matId: state.activeMatId, layerId: state.activeLayerId }); }),
    });
    Object.assign(MT_ACT, {
      'Array copy x5': () => { const o = mtSel(); if (!o || o.x == null) return tlSay('Select an object first.'); const gap = (o.w || 1) + 0.5, c = Math.cos(o.rot || 0), s = Math.sin(o.rot || 0); for (let i = 1; i <= 5; i++) mtCopy(o, c * gap * i, 0, -s * gap * i); tlDone(); },
      'Copy along line': () => { const sel = acTargets().map(findObj), line = sel.find(x => x.kind === 'line'), o = sel.find(x => x.x != null); if (!line || !o) return tlSay('Shift-click one object and one line, then press this.'); const len = Math.hypot(line.b[0] - line.a[0], line.b[2] - line.a[2]), n = mtCount(len, (o.w || 1) + 0.5); for (let i = 0; i <= n; i++) mtCopy(o, line.a[0] + (line.b[0] - line.a[0]) * i / n - o.x, 0, line.a[2] + (line.b[2] - line.a[2]) * i / n - o.z); tlDone(); },
    });

    function mtPanel() {
      const first = document.querySelector('.tool-big[data-tool="select"]'); if (!first) return;
      const btn = document.createElement('button');
      btn.id = 'mt-open'; btn.className = 'tool-big'; btn.title = 'More Tools'; btn.textContent = '＋';
      first.parentElement.appendChild(btn);
      const p = document.createElement('div');
      p.id = 'mt-panel';
      p.style.cssText = 'position:absolute;left:8px;top:28px;z-index:40;width:380px;max-height:95%;overflow:auto;display:block;background:#fff;color:#0f172a;border:1px solid #94a3b8;border-radius:6px;padding:6px;box-shadow:0 8px 24px rgba(0,0,0,.2)';
      const section = (title, map, run) => {
        const h = document.createElement('div'); h.textContent = title; h.style.cssText = 'font-weight:700;margin:4px 0'; p.appendChild(h);
        const g = document.createElement('div'); g.style.cssText = 'display:grid;grid-template-columns:1fr 1fr 1fr;gap:3px'; p.appendChild(g);
        for (const name of Object.keys(map)) {
          const b = document.createElement('button'); b.textContent = name; b.dataset.mt = name;
          b.style.cssText = 'border:1px solid #cbd5e1;border-radius:4px;padding:4px;font-size:11px';
          b.onclick = () => run(name); g.appendChild(b);
        }
      };
      section('Build from selected box or wall', MT_GEN, (n) => MT_GEN[n]());
      section('Build from selected line', MT_PATH, (n) => MT_PATH[n]());
      section('Draw and camera', MT_DRAW, (n) => { MT.pts = []; setTool(MT_DRAW[n]); tlSay({ rrect: 'Click two corners of one edge, then the width.', arc3: 'Click start, a point on the curve, then end.', pie: 'Click centre, start, then end.', protractor: 'Click the corner, then a point on each arm.', zwin: 'Drag a window to zoom into.', poscam: 'Click where to stand.', look: 'Drag to look around.' }[MT_DRAW[n]]); });
      section('Components, views, styles', MT_ACT, (n) => MT_ACT[n]());
      p.addEventListener('pointerdown', e => e.stopPropagation()); p.addEventListener('wheel', e => e.stopPropagation());
      wrap.appendChild(p);
      const toggle = () => { p.style.display = p.style.display === 'none' ? 'block' : 'none'; };
      btn.onclick = toggle;
      const top = document.getElementById('rb-more'); if (top) top.onclick = toggle;
      const close = document.createElement('button'); close.textContent = '✕ Close (reopen with MORE TOOLS)';
      close.style.cssText = 'width:100%;font-size:11px;border:1px solid #cbd5e1;border-radius:4px;padding:3px;margin-bottom:4px';
      close.onclick = toggle; p.prepend(close);
    }
    window.addEventListener('pointerdown', (e) => {
      const t = currentTool;
      if (e.button !== 0 || e.target !== renderer.domElement || !Object.values(MT_DRAW).includes(t)) return;
      e.stopImmediatePropagation(); e.preventDefault();
      if (t === 'zwin' || t === 'look') { mtSaveView(); MT.drag = { x: e.clientX, y: e.clientY }; return; }
      const hit = tlHit(e), q = hit ? hit.point : tlPoint(e, acLevelY()); if (!q) return;
      if (t === 'poscam') { mtSaveView(); const d = controls.target.clone().sub(camera.position).setY(0).normalize(); camera.position.set(q.x, q.y + 1.7, q.z); controls.target.copy(camera.position).addScaledVector(d, 6); controls.update(); return; }
      MT.pts.push([q.x, q.y + 0.03, q.z]);
      if (MT.pts.length < 3) { tlPreview(MT.pts.length > 1 ? MT.pts : null); return; }
      const [a, b, c] = MT.pts; MT.pts = []; tlPreview(null);
      const ang = (o, p) => Math.atan2(p[2] - o[2], p[0] - o[0]);
      if (t === 'arc3') state.objects.push(...tlChain(tlArc(a, c, b)));
      else if (t === 'pie') {
        const r = Math.hypot(b[0] - a[0], b[2] - a[2]), a0 = ang(a, b), sw = ((ang(a, c) - a0) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
        state.objects.push(...tlChain([a, ...Array.from({ length: 21 }, (_, i) => [a[0] + r * Math.cos(a0 + sw * i / 20), a[1], a[2] + r * Math.sin(a0 + sw * i / 20)])], true));
      } else if (t === 'protractor') {
        let d = Math.abs(ang(a, c) - ang(a, b)) * 180 / Math.PI; if (d > 180) d = 360 - d;
        tlVal(`${d.toFixed(1)}°`); return tlSay(`Angle: ${d.toFixed(1)}°`);
      } else {
        const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz) || 1, nx = -dz / L, nz = dx / L, w = (c[0] - a[0]) * nx + (c[2] - a[2]) * nz;
        const o = mtBox('Rectangle', (a[0] + b[0]) / 2 + nx * w / 2, a[1], (a[2] + b[2]) / 2 + nz * w / 2, L, 0.05, Math.max(0.05, Math.abs(w)), -Math.atan2(dz, dx), state.activeMatId);
        state.objects.push(o); selectedId = o.id;
      }
      tlDone();
    }, true);
    window.addEventListener('pointermove', (e) => {
      if (!MT.drag || currentTool !== 'look') return;
      const d = controls.target.clone().sub(camera.position), s = new THREE.Spherical().setFromVector3(d);
      s.theta += (e.clientX - MT.drag.x) * 0.004; s.phi = Math.min(3, Math.max(0.15, s.phi + (e.clientY - MT.drag.y) * 0.004));
      controls.target.copy(camera.position).add(d.setFromSpherical(s)); MT.drag = { x: e.clientX, y: e.clientY }; controls.update();
    });
    window.addEventListener('pointerup', (e) => {
      const D = MT.drag; MT.drag = null;
      if (!D || currentTool !== 'zwin' || camera.isOrthographicCamera) return;
      const size = Math.max(Math.abs(e.clientX - D.x) / wrap.clientWidth, Math.abs(e.clientY - D.y) / wrap.clientHeight);
      if (size < 0.03) return;
      const mid = { clientX: (D.x + e.clientX) / 2, clientY: (D.y + e.clientY) / 2 };
      const h = tlHit(mid), t = h ? h.point : tlPoint(mid, 0); if (!t) return;
      camera.position.sub(controls.target).multiplyScalar(size).add(t); controls.target.copy(t); controls.update();
    });

    // used by auth.js to load and save the signed-in user's own drawing
    window.studioData = {
      get: () => ({ objects: state.objects, layers: state.layers }),
      set(d) {
        state.objects = Array.isArray(d.objects) ? d.objects : [];
        if (Array.isArray(d.layers) && d.layers.length) state.layers = d.layers;
        selectedId = null; history.splice(0, history.length, JSON.stringify(state.objects)); historyIdx = 0;
        renderLayers(); rebuildScene();
      },
    };

    matsInit();
    mtPanel();
    renderMaterials();
    renderLayers();
    cadInit();
    peInit();
    itemsInit();
    acCoreInit();
    rebuildScene();
    placeCam(SCENES_CAM[3]); controls.update();

    function animate() {
      requestAnimationFrame(animate);
      if (studioHidden()) return;
      if (typeof cadTween === 'function') cadTween();
      controls.update();
      mtStyle();
      renderer.render(scene, camera);
      if (typeof cadFrame === 'function') cadFrame();
    }
    animate();