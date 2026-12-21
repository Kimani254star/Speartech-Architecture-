const PLAN_CATEGORIES = [
  'Bedsitter',
  '1 Bedroom',
  '2 Bedroom',
  '3 Bedroom',
  '4 Bedroom',
  'Flats / Apartments'
];
const PLAN_STATUSES = ['Ready to Build', 'Approved', 'In Review', 'Concept'];
const STATUS_BADGE = {
  'Ready to Build': 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300',
  'Approved': 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300',
  'In Review': 'bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300',
  'Concept': 'bg-violet-100 text-violet-700 dark:bg-violet-900/40 dark:text-violet-300'
};
const KES_RATE = 130;

const DEFAULT_PLANS = [
  {
    id: 'plan-2b-001',
    title: 'Modern 2BR Flat-Roof Bungalow',
    code: 'ARC-2B-001',
    category: '2 Bedroom',
    status: 'Ready to Build',
    dimensions: "36'-0\" × 28'-0\"",
    area: 93.6,
    floors: '1',
    costUSD: 36500,
    plotSize: '50×100 ft',
    createdAt: new Date().toLocaleDateString(),
    notes: 'Contemporary flat-roof 2 bedroom bungalow featuring a recessed entry porch with dark marble steps, vertical wood-slat accent wall, open-plan living & kitchen/dining area, and two spacious bedrooms sharing a central bathroom.',
    fileData: null,
    fileType: null,
    videoData: null,
    videoUrl: null,
    rooms: [
      { name: 'Living Room', size: "15'-8\" × 12'-6\"", area: '18.2 m²' },
      { name: 'Kitchen / Dining', size: "13'-6\" × 11'-0\"", area: '13.8 m²' },
      { name: 'Bedroom 1', size: "11'-0\" × 16'-0\"", area: '16.4 m²' },
      { name: 'Bedroom 2', size: "11'-8\" × 15'-6\"", area: '16.8 m²' },
      { name: 'Bathroom', size: "6'-0\" × 8'-0\"", area: '4.5 m²' }
    ]
  }
];

const DEFAULT_SERVICES = [
  { id: 'srv-1', icon: 'fa-compass-drafting', name: 'Architectural Design & Concept', price: 'From 3.5% of project cost', description: 'Schematic design, space planning, floor plans, elevations, and full working drawings tailored to your site and budget.' },
  { id: 'srv-2', icon: 'fa-sitemap', name: 'Structural & MEP Coordination', price: 'Custom quote', description: 'Seamless integration of structural engineering, plumbing, electrical, and mechanical systems with architectural layouts.' },
  { id: 'srv-3', icon: 'fa-cube', name: '3D Visualization & Rendering', price: 'From $450 / view', description: 'Photorealistic exterior & interior renders, walkthrough animations, and daylighting studies prior to construction.' },
  { id: 'srv-4', icon: 'fa-stamp', name: 'County / Municipal Approvals', price: 'From $600', description: 'End-to-end submission, liaison, and compliance management for statutory building permits and occupancy certificates.' },
  { id: 'srv-5', icon: 'fa-calculator', name: 'Bill of Quantities (BOQ)', price: 'From $500', description: 'Accurate material take-offs, cost estimation, and tender documentation to keep construction budgets predictable.' },
  { id: 'srv-6', icon: 'fa-helmet-safety', name: 'Site Supervision & Project Management', price: 'Monthly retainer', description: 'Periodic site inspections, contractor coordination, quality assurance, and progress certification through handover.' },
  { id: 'srv-7', icon: 'fa-couch', name: 'Interior Design', price: 'From $800 / space', description: 'Bespoke spatial finishes, lighting design, cabinetry detailing, color palettes, and furniture curation.' },
  { id: 'srv-8', icon: 'fa-hammer', name: 'Renovation & Remodeling', price: 'Custom quote', description: 'Adaptive reuse, structural alterations, extensions, and modern façade upgrades for existing residential or commercial buildings.' }
];

const FONT_OPTIONS = {
  A: ['Aptos', 'Arial', 'Arial Black'],
  B: ['Bahnschrift', 'Baskerville', 'Book Antiqua'],
  C: ['Calibri', 'Cambria', 'Century Gothic'],
  D: ['Dubai'],
  E: ['Ebrima', 'Elephant', 'Engravers MT'],
  F: ['Forte', 'Franklin Gothic', 'Freestyle Script'],
  G: ['Garamond', 'Georgia', 'Gill Sans MT'],
  H: ['Haettenschweiler', 'Helvetica', 'High Tower Text'],
  I: ['Impact', 'Ink Free', 'Inter'],
  J: ['Javanese Text', 'Jokerman', 'Juice ITC'],
  K: ['Kristen ITC', 'Kunstler Script'],
  L: ['Lato', 'Lucida Console', 'Lucida Sans'],
  M: ['Merriweather', 'Microsoft Sans Serif', 'Montserrat'],
  N: ['Noto Sans', 'Noto Serif', 'Nunito'],
  O: ['OCR A Extended', 'Old English Text MT', 'Open Sans'],
  P: ['Palatino Linotype', 'Playfair Display', 'Poppins'],
  Q: ['Quicksand'],
  R: ['Roboto', 'Roboto Mono', 'Rockwell'],
  S: ['Segoe UI', 'Sitka', 'Stencil'],
  T: ['Tahoma', 'Times New Roman', 'Trebuchet MS'],
  V: ['Verdana', 'Viner Hand ITC', 'Vivaldi'],
  W: ['Wide Latin', 'Wingdings'],
  Y: ['Yu Gothic']
};

let chartInstances = {};
let plansMenuOpen = true;

let state = {
  view: 'dashboard',
  planFilter: 'all',
  dashboardSearch: '',
  dashboardStatus: 'all',
  currency: localStorage.getItem('archstudio_currency') || 'USD',
  zoom: 1,
  plans: JSON.parse(localStorage.getItem('archstudio_plans_v4') || 'null') || DEFAULT_PLANS,
  services: JSON.parse(localStorage.getItem('archstudio_services_v2') || 'null') || DEFAULT_SERVICES,
  inquiries: JSON.parse(localStorage.getItem('archstudio_inquiries') || '[]'),
  theme: localStorage.getItem('archstudio_theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'),
  font: localStorage.getItem('archstudio_font') || 'Inter',
  pendingUpload: null,
  pendingVideo: null
};

function saveState() {
  const writes = {
    archstudio_plans_v4: state.plans,
    archstudio_services_v2: state.services,
    archstudio_inquiries: state.inquiries
  };
  let failed = false;
  Object.keys(writes).forEach(k => {
    try { localStorage.setItem(k, JSON.stringify(writes[k])); } catch (e) { failed = true; }
  });
  try {
    localStorage.setItem('archstudio_theme', state.theme);
    localStorage.setItem('archstudio_font', state.font);
    localStorage.setItem('archstudio_currency', state.currency);
  } catch (e) {}
  if (failed) showToast('Storage limit reached. Try a smaller file.', 'error');
}

function escapeHtml(str) {
  return String(str || '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
}

function formatCost(usd) {
  const val = Number(usd || 0);
  if (state.currency === 'KES') {
    return 'KES ' + Math.round(val * KES_RATE).toLocaleString();
  }
  return '$' + Math.round(val).toLocaleString();
}

function generateBlueprintSVG(plan) {
  const safeTitle = escapeHtml(plan?.title || 'Floor Plan');
  const safeDim = typeof plan?.dimensions === 'string' ? plan.dimensions : '—';
  const code = escapeHtml(plan?.code || 'ARC-PLAN');
  const category = escapeHtml(plan?.category || 'Plan');
  const area = plan?.area ? `${plan.area} m²` : '';

  return `
    <div class="w-full h-full blueprint-grid bg-slate-50 dark:bg-slate-900 flex flex-col items-center justify-center p-6 text-center select-none">
      <div class="w-12 h-12 rounded-2xl bg-blueprint-100 dark:bg-blueprint-900/40 text-blueprint-600 dark:text-blueprint-400 flex items-center justify-center mb-3 shadow-sm">
        <i class="fa-solid fa-compass-drafting text-xl"></i>
      </div>
      <div class="text-[10px] font-mono font-bold uppercase tracking-widest text-slate-400">${code} • ${category}</div>
      <div class="text-sm font-bold text-slate-800 dark:text-slate-100 mt-1 max-w-[220px] truncate">${safeTitle}</div>
      <div class="text-[11px] text-slate-500 dark:text-slate-400 mt-1 font-mono">${escapeHtml(safeDim)}${area ? ' • ' + area : ''}</div>
      <div class="mt-3 px-3 py-1 rounded-full text-[10px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500">
        No image attached — click Upload Plan to add drawing
      </div>
    </div>
  `;
}

function initDashboardCharts() {
  if (typeof Chart === 'undefined') return;
  Object.values(chartInstances).forEach(c => c && c.destroy());
  chartInstances = {};

  const isDark = state.theme === 'dark';
  const gridColor = isDark ? 'rgba(148,163,184,0.12)' : 'rgba(148,163,184,0.2)';
  const textColor = isDark ? '#cbd5e1' : '#475569';
  const labels = PLAN_CATEGORIES.map(c => c.replace(' / Apartments', ''));
  const areaData = PLAN_CATEGORIES.map(cat => state.plans.filter(p => p.category === cat).reduce((s, p) => s + Number(p.area || 0), 0));
  const costAvgData = PLAN_CATEGORIES.map(cat => {
    const list = state.plans.filter(p => p.category === cat);
    if (!list.length) return 0;
    const avgUsd = list.reduce((s, p) => s + Number(p.costUSD || 0), 0) / list.length;
    return Math.round(state.currency === 'KES' ? avgUsd * KES_RATE : avgUsd);
  });
  const statusCounts = PLAN_STATUSES.map(st => state.plans.filter(p => (p.status || 'Concept') === st).length);

  const ctx1 = document.getElementById('chartCategoryArea');
  if (ctx1) {
    chartInstances.area = new Chart(ctx1, {
      type: 'bar',
      data: { labels, datasets: [{ label: 'Total Area (m²)', data: areaData, backgroundColor: isDark ? 'rgba(56,189,248,0.8)' : 'rgba(2,132,199,0.85)', borderRadius: 8, maxBarThickness: 48 }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, ticks: { color: textColor, font: { size: 11 } } }, y: { grid: { color: gridColor }, ticks: { color: textColor, font: { size: 11 } } } } }
    });
  }
  const ctx2 = document.getElementById('chartStatus');
  if (ctx2) {
    chartInstances.status = new Chart(ctx2, {
      type: 'doughnut',
      data: { labels: PLAN_STATUSES, datasets: [{ data: statusCounts, backgroundColor: ['#10b981', '#0ea5e9', '#f59e0b', '#8b5cf6'], borderWidth: 0 }] },
      options: { responsive: true, maintainAspectRatio: false, cutout: '66%', plugins: { legend: { position: 'bottom', labels: { color: textColor, font: { size: 11 }, usePointStyle: true } } } }
    });
  }
  const ctx3 = document.getElementById('chartCostTrend');
  if (ctx3) {
    chartInstances.cost = new Chart(ctx3, {
      type: 'line',
      data: { labels, datasets: [{ label: `Avg Cost (${state.currency})`, data: costAvgData, borderColor: '#0284c7', backgroundColor: isDark ? 'rgba(14,165,233,0.16)' : 'rgba(2,132,199,0.12)', fill: true, tension: 0.35, pointRadius: 5, pointBackgroundColor: '#0284c7' }] },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { grid: { display: false }, ticks: { color: textColor, font: { size: 11 } } }, y: { grid: { color: gridColor }, ticks: { color: textColor, font: { size: 11 } } } } }
    });
  }
}

function planCardHTML(p) {
  const sqft = Math.round(Number(p.area || 0) * 10.7639);
  const isPdf = p.fileType === 'pdf';
  const hasCustomImg = p.fileData && !isPdf;
  const hasVideo = Boolean(p.videoData || p.videoUrl);
  const statusCls = STATUS_BADGE[p.status] || STATUS_BADGE['Concept'];
  return `
    <div onclick="openPreviewModal('${p.id}')" class="group cursor-pointer rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm hover:shadow-md hover:border-blueprint-500/50 transition flex flex-col">
      <div class="h-72 bg-white dark:bg-slate-950 relative overflow-hidden flex items-center justify-center border-b border-slate-100 dark:border-slate-800">
        ${isPdf ? `<div class="flex flex-col items-center text-slate-500"><i class="fa-solid fa-file-pdf text-4xl text-rose-500 mb-2"></i><span class="text-xs font-semibold">PDF Floor Plan</span></div>`
          : hasCustomImg ? `<img src="${p.fileData}" alt="${escapeHtml(p.title)}" class="w-full h-full object-contain group-hover:scale-105 transition duration-300" />`
          : `<div class="w-full h-full flex items-center justify-center overflow-hidden">${generateBlueprintSVG(p)}</div>`}
        <span class="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-mono font-bold bg-slate-900/85 text-white">${escapeHtml(p.code || 'ARC-PLAN')}</span>
        <span class="absolute top-2.5 right-2.5 px-2 py-0.5 rounded-full text-[10px] font-semibold ${statusCls}">${escapeHtml(p.status || 'Concept')}</span>
        ${hasVideo ? `<span class="absolute bottom-2.5 left-2.5 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-rose-600 text-white shadow-sm"><i class="fa-solid fa-play mr-1"></i>Video</span>` : ''}
      </div>
      <div class="p-4 flex-1 flex flex-col">
        <div class="text-[10px] font-semibold uppercase tracking-wider text-blueprint-600 dark:text-blueprint-400">${escapeHtml(p.category)}</div>
        <h3 class="text-sm font-bold truncate mt-0.5">${escapeHtml(p.title)}</h3>
        <div class="grid grid-cols-2 gap-1.5 mt-3 text-[11px] text-slate-500 dark:text-slate-400">
          <div><i class="fa-solid fa-ruler-combined text-blueprint-500 mr-1"></i>${escapeHtml(p.dimensions)}</div>
          <div><i class="fa-solid fa-vector-square text-blueprint-500 mr-1"></i>${p.area} m² (${sqft} ft²)</div>
        </div>
        <div class="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs">
          <span class="text-slate-400">${escapeHtml(p.floors || '1')} floor(s)</span>
          <span class="font-extrabold text-blueprint-600 dark:text-blueprint-400">${formatCost(p.costUSD)}</span>
        </div>
      </div>
    </div>
  `;
}

function getFilteredDashboardPlans() {
  const q = (state.dashboardSearch || '').toLowerCase();
  return state.plans.filter(p => {
    const matchStatus = state.dashboardStatus === 'all' || (p.status || 'Concept') === state.dashboardStatus;
    const matchQuery = !q || [p.title, p.code, p.category, p.dimensions].some(v => String(v || '').toLowerCase().includes(q));
    return matchStatus && matchQuery;
  });
}

function renderDashboard() {
  const totalPlans = state.plans.length;
  const totalArea = state.plans.reduce((s, p) => s + Number(p.area || 0), 0);
  const totalCost = state.plans.reduce((s, p) => s + Number(p.costUSD || 0), 0);
  const readyCount = state.plans.filter(p => p.status === 'Ready to Build').length;

  return `
    <div class="space-y-6">
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Total Plans</div>
          <div class="text-2xl font-extrabold mt-1">${totalPlans}</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Ready to Build</div>
          <div class="text-2xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-1">${readyCount}</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Total Floor Area</div>
          <div class="text-2xl font-extrabold text-blueprint-600 dark:text-blueprint-400 mt-1">${totalArea.toLocaleString()} m²</div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <div class="text-[11px] font-semibold text-slate-500 dark:text-slate-400">Est. Portfolio Value</div>
          <div class="text-xl font-extrabold mt-1 truncate">${formatCost(totalCost)}</div>
        </div>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h3 class="text-xs font-bold mb-3">Floor Area by Category (m²)</h3>
          <div class="h-56"><canvas id="chartCategoryArea"></canvas></div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h3 class="text-xs font-bold mb-3">Plans by Status</h3>
          <div class="h-56"><canvas id="chartStatus"></canvas></div>
        </div>
        <div class="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
          <h3 class="text-xs font-bold mb-3">Average Cost by Category (${state.currency})</h3>
          <div class="h-56"><canvas id="chartCostTrend"></canvas></div>
        </div>
      </div>

      <div class="space-y-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h2 class="text-base font-bold">Your Floor Plans</h2>
          <button onclick="openUploadModal()" class="px-4 py-2 rounded-xl bg-blueprint-600 hover:bg-blueprint-700 text-white text-xs font-bold shadow-sm">+ New Plan</button>
        </div>
        <div id="dashboardRecentGrid" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          ${getFilteredDashboardPlans().map(p => planCardHTML(p)).join('') || `<div class="col-span-full py-12 text-center bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700"><p class="text-sm font-semibold text-slate-600 dark:text-slate-300">No plans uploaded yet</p><p class="text-xs text-slate-400 mt-1">Click <strong>+ New Plan</strong> to upload your own unique floor plan images or PDFs.</p></div>`}
        </div>
      </div>
    </div>
  `;
}

function renderPlans() {
  const list = state.planFilter === 'all' ? state.plans : state.plans.filter(p => p.category === state.planFilter);
  return `
    <div class="space-y-5">
      <div class="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200 dark:border-slate-800">
        <div class="flex flex-wrap gap-1.5">
          <button onclick="navigate('plans', 'all')" class="px-3 py-1.5 rounded-xl text-xs font-semibold ${state.planFilter === 'all' ? 'bg-blueprint-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}">All (${state.plans.length})</button>
          ${PLAN_CATEGORIES.map(c => `<button onclick="navigate('plans', '${c}')" class="px-3 py-1.5 rounded-xl text-xs font-semibold ${state.planFilter === c ? 'bg-blueprint-600 text-white' : 'bg-slate-100 dark:bg-slate-800'}">${c}</button>`).join('')}
        </div>
        <button onclick="openUploadModal()" class="px-4 py-2 rounded-xl bg-blueprint-600 hover:bg-blueprint-700 text-white text-xs font-bold">+ Upload Plan</button>
      </div>
      ${list.length ? `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">${list.map(p => planCardHTML(p)).join('')}</div>`
        : `<div class="text-center py-16 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-400">No plans in this category yet. Click <strong>Upload Plan</strong> to add one.</div>`}
    </div>
  `;
}

function renderServices() {
  return `
    <div class="space-y-6">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <p class="text-sm text-slate-500 dark:text-slate-400">Comprehensive architectural and engineering consultancy from initial concept to site handover.</p>
        <button onclick="openServiceModal()" class="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-blueprint-600 hover:bg-blueprint-700 text-white text-xs font-bold shadow-sm transition">
          <i class="fa-solid fa-plus"></i> Add Service
        </button>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        ${state.services.map(srv => `
          <div class="p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:shadow-md transition flex flex-col justify-between">
            <div>
              <div class="flex items-start justify-between gap-3 mb-4">
                <div class="w-11 h-11 rounded-xl bg-blueprint-50 dark:bg-blueprint-900/30 text-blueprint-600 dark:text-blueprint-400 flex items-center justify-center text-lg">
                  <i class="fa-solid ${srv.icon || 'fa-compass-drafting'}"></i>
                </div>
                <div class="flex items-center gap-1">
                  <button onclick="openServiceModal('${srv.id}')" title="Edit Service" class="p-2 rounded-lg text-slate-400 hover:text-blueprint-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition">
                    <i class="fa-solid fa-pen text-xs"></i>
                  </button>
                  <button onclick="deleteService('${srv.id}')" title="Delete Service" class="p-2 rounded-lg text-slate-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition">
                    <i class="fa-solid fa-trash-can text-xs"></i>
                  </button>
                </div>
              </div>
              <h3 class="text-base font-bold text-slate-900 dark:text-slate-100">${escapeHtml(srv.name)}</h3>
              <div class="text-xs font-semibold text-blueprint-600 dark:text-blueprint-400 mt-1">${escapeHtml(srv.price || 'Custom quote')}</div>
              <p class="text-xs text-slate-500 dark:text-slate-400 mt-3 leading-relaxed">${escapeHtml(srv.description)}</p>
            </div>
            <button onclick="openQuoteModal('${srv.id}')" class="mt-6 w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-200 text-xs font-semibold transition">
              Request Quote
            </button>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function openServiceModal(id = null) {
  document.getElementById('serviceForm').reset();
  document.getElementById('srvEditId').value = id || '';
  if (id) {
    const srv = state.services.find(s => s.id === id);
    if (!srv) return;
    document.getElementById('serviceModalTitle').textContent = 'Edit Consultancy Service';
    document.getElementById('srvName').value = srv.name;
    document.getElementById('srvPrice').value = srv.price || '';
    document.getElementById('srvIcon').value = srv.icon || 'fa-compass-drafting';
    document.getElementById('srvDesc').value = srv.description || '';
  } else {
    document.getElementById('serviceModalTitle').textContent = 'Add Consultancy Service';
  }
  document.getElementById('serviceModal').classList.remove('hidden');
  document.getElementById('serviceModal').classList.add('flex');
}

function closeServiceModal() {
  document.getElementById('serviceModal').classList.add('hidden');
  document.getElementById('serviceModal').classList.remove('flex');
}

function handleServiceSubmit(e) {
  e.preventDefault();
  const id = document.getElementById('srvEditId').value;
  const name = document.getElementById('srvName').value.trim();
  const price = document.getElementById('srvPrice').value.trim();
  const icon = document.getElementById('srvIcon').value;
  const description = document.getElementById('srvDesc').value.trim();
  if (id) {
    const idx = state.services.findIndex(s => s.id === id);
    if (idx !== -1) state.services[idx] = { ...state.services[idx], name, price, icon, description };
    showToast(`Updated "${name}"`);
  } else {
    state.services.push({ id: 'srv-' + Date.now(), name, price, icon, description });
    showToast(`Added "${name}"`);
  }
  saveState();
  closeServiceModal();
  render();
}

function deleteService(id) {
  state.services = state.services.filter(s => s.id !== id);
  saveState();
  render();
  showToast('Service removed');
}

function openQuoteModal(id) {
  const srv = state.services.find(s => s.id === id);
  if (!srv) return;
  document.getElementById('quoteForm').reset();
  document.getElementById('quoteServiceName').value = srv.name;
  document.getElementById('quoteServiceLabel').textContent = `${srv.name} — ${srv.price || 'Custom quote'}`;
  document.getElementById('quoteModal').classList.remove('hidden');
  document.getElementById('quoteModal').classList.add('flex');
}

function closeQuoteModal() {
  document.getElementById('quoteModal').classList.add('hidden');
  document.getElementById('quoteModal').classList.remove('flex');
}

function handleQuoteSubmit(e) {
  e.preventDefault();
  const service = document.getElementById('quoteServiceName').value;
  const client = document.getElementById('quoteClientName').value.trim();
  const contact = document.getElementById('quoteContact').value.trim();
  const brief = document.getElementById('quoteBrief').value.trim();
  state.inquiries.push({ id: 'inq-' + Date.now(), service, client, contact, brief, createdAt: new Date().toISOString() });
  saveState();
  closeQuoteModal();
  showToast(`Quote request sent for ${service}`);
}

function openUploadModal() {
  state.pendingUpload = null;
  state.pendingVideo = null;
  document.getElementById('uploadForm').reset();
  const hint = document.getElementById('videoUploadHint');
  if (hint) hint.textContent = 'Supports MP4, WebM, MOV (small clips for local storage) or YouTube/direct video links.';
  if (state.view === 'plans' && state.planFilter !== 'all') {
    document.getElementById('planCategory').value = state.planFilter;
  }
  const modal = document.getElementById('uploadModal');
  if (modal) {
    modal.classList.remove('hidden');
    modal.classList.add('flex');
  }
}

function closeUploadModal() {
  const modal = document.getElementById('uploadModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function handleFileSelect(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  const reader = new FileReader();
  reader.onload = ev => {
    state.pendingUpload = { data: ev.target.result, type: isPdf ? 'pdf' : 'image', name: file.name };
  };
  reader.readAsDataURL(file);
}

function handleVideoSelect(e) {
  const file = e.target.files?.[0];
  if (!file) return;
  const hint = document.getElementById('videoUploadHint');
  if (file.size > 4 * 1024 * 1024) {
    if (hint) hint.textContent = 'Video is large (>4MB). Local browser storage may be limited — a YouTube/direct URL is recommended.';
  } else if (hint) {
    hint.textContent = `Selected video: ${file.name}`;
  }
  const reader = new FileReader();
  reader.onload = ev => {
    state.pendingVideo = { data: ev.target.result, name: file.name, type: file.type || 'video/mp4' };
  };
  reader.readAsDataURL(file);
}

function getYouTubeEmbedUrl(url) {
  if (!url) return null;
  const m = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

function handlePlanUpload(e) {
  e.preventDefault();
  const title = document.getElementById('planTitle').value.trim();
  const code = document.getElementById('planCode').value.trim() || `ARC-${Math.floor(100 + Math.random() * 900)}`;
  const category = document.getElementById('planCategory').value;
  const status = document.getElementById('planStatus').value;
  const dimensions = document.getElementById('planDimensions').value.trim();
  const area = parseFloat(document.getElementById('planArea').value) || 0;
  const floors = document.getElementById('planFloors').value.trim() || '1';
  const costUSD = parseFloat(document.getElementById('planCost').value) || 0;
  const plotSize = document.getElementById('planPlot').value.trim() || '—';
  const notes = document.getElementById('planNotes').value.trim();
  const videoUrl = (document.getElementById('planVideoUrl')?.value || '').trim();

  const newPlan = {
    id: 'plan-' + Date.now(),
    title,
    code,
    category,
    status,
    dimensions,
    area,
    floors,
    costUSD,
    plotSize,
    notes,
    createdAt: new Date().toLocaleDateString(),
    fileData: state.pendingUpload?.data || null,
    fileType: state.pendingUpload?.type || null,
    videoData: state.pendingVideo?.data || null,
    videoUrl: videoUrl || null,
    rooms: []
  };

  state.plans.unshift(newPlan);
  saveState();
  closeUploadModal();
  render();
  showToast(`Saved "${title}"`);
}

function openPreviewModal(planId) {
  const p = state.plans.find(x => x.id === planId);
  if (!p) return;
  state.zoom = 1;
  document.getElementById('prevCode').textContent = p.code || 'ARC-PLAN';
  document.getElementById('prevCategory').textContent = p.category || '';
  const statusEl = document.getElementById('prevStatus');
  statusEl.textContent = p.status || 'Concept';
  statusEl.className = `px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${STATUS_BADGE[p.status] || STATUS_BADGE['Concept']}`;
  document.getElementById('prevTitle').textContent = p.title || '';
  document.getElementById('prevDate').textContent = p.createdAt ? `Added ${p.createdAt}` : '';
  document.getElementById('prevDimensions').textContent = p.dimensions || '—';
  document.getElementById('prevArea').textContent = `${p.area || 0} m²`;
  document.getElementById('prevPlot').textContent = p.plotSize || '—';
  document.getElementById('prevFloors').textContent = p.floors || '1';
  document.getElementById('prevCost').textContent = formatCost(p.costUSD);
  document.getElementById('prevNotes').textContent = p.notes || 'No notes provided.';

  const mediaEl = document.getElementById('prevMedia');
  mediaEl.style.transform = 'scale(1)';
  const zoomLabel = document.getElementById('zoomLabel');
  if (zoomLabel) zoomLabel.textContent = '100%';

  let html = '';
  if (p.fileType === 'pdf' && p.fileData) {
    html += `<iframe src="${p.fileData}" class="w-full h-96 rounded-xl border border-slate-200 dark:border-slate-800 bg-white"></iframe>`;
  } else if (p.fileData) {
    html += `<img src="${p.fileData}" alt="${escapeHtml(p.title)}" class="max-h-[60vh] w-auto object-contain rounded-xl shadow-sm" />`;
  } else {
    html += `<div class="w-full max-w-md h-64 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800">${generateBlueprintSVG(p)}</div>`;
  }

  if (p.videoData) {
    html += `<div class="w-full mt-4"><div class="text-xs font-bold mb-1.5 text-slate-600 dark:text-slate-300"><i class="fa-solid fa-video text-rose-500 mr-1"></i> Video Walkthrough</div><video src="${p.videoData}" controls class="w-full max-h-80 rounded-xl bg-black shadow-sm"></video></div>`;
  } else if (p.videoUrl) {
    const yt = getYouTubeEmbedUrl(p.videoUrl);
    if (yt) {
      html += `<div class="w-full mt-4"><div class="text-xs font-bold mb-1.5 text-slate-600 dark:text-slate-300"><i class="fa-brands fa-youtube text-rose-500 mr-1"></i> Video Walkthrough</div><iframe src="${yt}" allowfullscreen class="w-full aspect-video rounded-xl border-0 shadow-sm"></iframe></div>`;
    } else {
      html += `<div class="w-full mt-4"><div class="text-xs font-bold mb-1.5 text-slate-600 dark:text-slate-300"><i class="fa-solid fa-video text-rose-500 mr-1"></i> Video Walkthrough</div><video src="${escapeHtml(p.videoUrl)}" controls class="w-full max-h-80 rounded-xl bg-black shadow-sm"></video></div>`;
    }
  }

  mediaEl.innerHTML = `<div class="w-full flex flex-col items-center">${html}</div>`;

  const sched = document.getElementById('prevRoomSchedule');
  if (sched) {
    sched.innerHTML = (p.rooms && p.rooms.length)
      ? p.rooms.map(r => `<tr><td class="px-3 py-1.5">${escapeHtml(r.name)}</td><td class="px-2 py-1.5 text-slate-500">${escapeHtml(r.size)}</td><td class="px-3 py-1.5 text-right font-mono">${escapeHtml(r.area)}</td></tr>`).join('')
      : `<tr><td colspan="3" class="px-3 py-2 text-center text-slate-400">No room schedule added</td></tr>`;
  }

  const delBtn = document.getElementById('deletePlanBtn');
  if (delBtn) {
    delBtn.onclick = () => {
      state.plans = state.plans.filter(x => x.id !== p.id);
      saveState();
      closePreviewModal();
      render();
      showToast('Plan deleted');
    };
  }

  const modal = document.getElementById('previewModal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closePreviewModal() {
  const modal = document.getElementById('previewModal');
  if (modal) {
    modal.classList.add('hidden');
    modal.classList.remove('flex');
  }
}

function zoomBlueprint(delta) {
  state.zoom = Math.max(0.5, Math.min(2.5, state.zoom + delta));
  const mediaEl = document.getElementById('prevMedia');
  const zoomLabel = document.getElementById('zoomLabel');
  if (mediaEl) mediaEl.style.transform = `scale(${state.zoom})`;
  if (zoomLabel) zoomLabel.textContent = `${Math.round(state.zoom * 100)}%`;
}

function resetZoom() {
  state.zoom = 1;
  const mediaEl = document.getElementById('prevMedia');
  const zoomLabel = document.getElementById('zoomLabel');
  if (mediaEl) mediaEl.style.transform = 'scale(1)';
  if (zoomLabel) zoomLabel.textContent = '100%';
}

function showToast(msg, type = 'info') {
  const container = document.getElementById('toastContainer');
  if (!container) return;
  const el = document.createElement('div');
  el.className = `px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg text-white ${type === 'error' ? 'bg-rose-600' : 'bg-slate-900 dark:bg-blueprint-600'}`;
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => el.remove(), 3000);
}

function toggleMobileSidebar() {
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (!sidebar || !backdrop) return;
  sidebar.classList.toggle('-translate-x-full');
  backdrop.classList.toggle('hidden');
}

function togglePlansAccordion() {
  plansMenuOpen = !plansMenuOpen;
  const submenu = document.getElementById('plansSubmenu');
  const chevron = document.getElementById('plansChevron');
  if (submenu) submenu.classList.toggle('hidden', !plansMenuOpen);
  if (chevron) chevron.style.transform = plansMenuOpen ? 'rotate(0deg)' : 'rotate(-90deg)';
}

function renderSidebarSubmenu() {
  const submenu = document.getElementById('plansSubmenu');
  if (!submenu) return;
  submenu.innerHTML = PLAN_CATEGORIES.map(cat => {
    const count = state.plans.filter(p => p.category === cat).length;
    const active = state.view === 'plans' && state.planFilter === cat;
    return `
      <button onclick="navigate('plans', '${cat}')" class="w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition ${active ? 'bg-blueprint-50 dark:bg-blueprint-900/30 text-blueprint-700 dark:text-blueprint-300 font-semibold' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}">
        <span class="truncate">${cat}</span>
        <span class="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">${count}</span>
      </button>
    `;
  }).join('');
}

function navigate(view, filter = 'all') {
  state.view = view;
  state.planFilter = filter;
  const navDash = document.getElementById('nav-dashboard');
  const navSrv = document.getElementById('nav-services');
  const activeCls = 'bg-blueprint-600 text-white shadow-sm';
  const inactiveCls = 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800';
  if (navDash) navDash.className = `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${view === 'dashboard' ? activeCls : inactiveCls}`;
  if (navSrv) navSrv.className = `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${view === 'services' ? activeCls : inactiveCls}`;
  const sidebar = document.getElementById('sidebar');
  const backdrop = document.getElementById('sidebarBackdrop');
  if (window.innerWidth < 1024 && sidebar && backdrop) {
    sidebar.classList.add('-translate-x-full');
    backdrop.classList.add('hidden');
  }
  try { history.replaceState(null, '', '#' + view); } catch (e) {}
  window.scrollTo({ top: 0, behavior: 'auto' });
  render();
}

function populateFontSelector() {
  const sel = document.getElementById('fontSelector');
  if (!sel) return;
  sel.innerHTML = Object.entries(FONT_OPTIONS).map(([letter, fonts]) => `
    <optgroup label="${letter}">
      ${fonts.map(f => `<option value="${f}" ${f === state.font ? 'selected' : ''}>${f}</option>`).join('')}
    </optgroup>
  `).join('');
}

function applyFont(fontName, showNotice = true) {
  state.font = fontName;
  document.documentElement.style.setProperty('--app-font', `'${fontName}', sans-serif`);
  window.dispatchEvent(new Event('app:font'));
  saveState();
  if (showNotice) showToast(`Font changed to ${fontName}`);
}

function applyTheme(mode) {
  state.theme = mode;
  const isDark = mode === 'dark';
  document.documentElement.classList.toggle('dark', isDark);
  const headerIcon = document.getElementById('themeIconHeader');
  const sidebarIcon = document.getElementById('themeIconSidebar');
  const sidebarLabel = document.getElementById('themeLabelSidebar');
  if (headerIcon) headerIcon.className = isDark ? 'fa-solid fa-sun text-sm text-amber-400' : 'fa-solid fa-moon text-sm';
  if (sidebarIcon) sidebarIcon.className = isDark ? 'fa-solid fa-sun text-amber-400' : 'fa-solid fa-moon text-blueprint-600';
  if (sidebarLabel) sidebarLabel.textContent = isDark ? 'Light Mode' : 'Dark Mode';
  saveState();
  if (state.view === 'dashboard') initDashboardCharts();
}

function toggleTheme() {
  applyTheme(state.theme === 'dark' ? 'light' : 'dark');
}

function updateCurrencyButtons() {
  const usd = document.getElementById('curUSD');
  const kes = document.getElementById('curKES');
  if (!usd || !kes) return;
  usd.className = `px-2 py-1 rounded-lg transition ${state.currency === 'USD' ? 'bg-white dark:bg-slate-900 shadow-sm text-blueprint-600' : 'text-slate-500'}`;
  kes.className = `px-2 py-1 rounded-lg transition ${state.currency === 'KES' ? 'bg-white dark:bg-slate-900 shadow-sm text-blueprint-600' : 'text-slate-500'}`;
}

function setCurrency(cur) {
  state.currency = cur;
  updateCurrencyButtons();
  saveState();
  render();
}

function render() {
  const main = document.getElementById('mainContent');
  const titleEl = document.getElementById('pageTitle');
  const subEl = document.getElementById('pageSubtitle');
  if (!main) return;
  renderSidebarSubmenu();
  if ((state.view === 'site-admin' || state.view === 'site-consult') && !state.admin) state.view = 'dashboard';
  renderSiteNav();
  syncMainNav();
  main.classList.toggle('!p-0', state.view === 'site-home');
  const studioEl = document.getElementById('studioRoot');
  const inStudio = state.view === 'studio';
  main.classList.toggle('hidden', inStudio);
  document.body.classList.toggle('studio-open', inStudio);
  if (studioEl) {
    studioEl.classList.toggle('hidden', !inStudio);
    studioEl.classList.toggle('flex', inStudio);
    if (inStudio) window.dispatchEvent(new Event('studio:show'));
  }
  const topBtn = document.getElementById('topBtn');
  if (topBtn) topBtn.classList.toggle('hidden', !state.view.startsWith('site-'));

  if (state.view === 'dashboard') {
    if (titleEl) titleEl.textContent = 'Advanced Analytics Dashboard';
    if (subEl) subEl.textContent = 'Real-time portfolio metrics, CAD blueprint insights & cost analytics';
    main.innerHTML = renderDashboard();
    initDashboardCharts();
  } else if (state.view === 'plans') {
    if (titleEl) titleEl.textContent = state.planFilter === 'all' ? 'All House Plans' : `${state.planFilter} Plans`;
    if (subEl) subEl.textContent = 'Browse and manage your uploaded architectural floor plans';
    main.innerHTML = renderPlans();
  } else if (state.view === 'services') {
    if (titleEl) titleEl.textContent = 'Consultancy Services';
    if (subEl) subEl.textContent = 'Manage your architectural services and client quote requests';
    main.innerHTML = renderServices();
  } else if (state.view === 'studio') {
    if (titleEl) titleEl.textContent = '3D Studio';
    if (subEl) subEl.textContent = 'Acacia 3D architectural modelling workspace';
  } else if (state.view.startsWith('site-')) {
    renderSiteView(main, titleEl, subEl);
  }
  // footer on every page (website pages already include their own)
  if (!state.view.startsWith('site-') && state.view !== 'studio') main.insertAdjacentHTML('beforeend', siteFooter());
}

/* ====================================================================== */
/* WEBSITE MODULE: public pages, consultation form, admin CRUD (Index)    */
/* ====================================================================== */
const ADMIN_EMAIL = 'developeracaciabooks@gmail.com';
const ADMIN_PASS = 'admin123';
const INPUT_CLS = 'w-full px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 focus:outline-none focus:ring-2 focus:ring-blueprint-500';
const BTN_EDIT = 'px-2.5 py-1 rounded-md text-[11px] font-semibold bg-blue-600 hover:bg-blue-700 text-white';
const BTN_DEL = 'px-2.5 py-1 rounded-md text-[11px] font-semibold bg-rose-500 hover:bg-rose-600 text-white';

const SITE_KEYS = {
  projects: 'archstudio_site_projects',
  gallery: 'archstudio_site_gallery',
  team: 'archstudio_site_team',
  testimonials: 'archstudio_site_testimonials',
  consultations: 'archstudio_site_consultations'
};
const SITE_VIEWS = ['site-home', 'site-about', 'site-projects', 'site-gallery', 'site-team', 'site-contact', 'site-admin', 'site-consult'];
const SITE_PAGES = [
  { id: 'site-about', label: 'About', icon: 'fa-circle-info' },
  { id: 'site-projects', label: 'Projects', icon: 'fa-city' },
  { id: 'site-team', label: 'Team & Testimonials', icon: 'fa-users' }
];
const SITE_TITLES = {
  'site-home': ['Website: Home', 'Public landing page of Archtecure Hub'],
  'site-about': ['Website: About', 'Company story, track record and design process'],
  'site-projects': ['Website: Projects', 'Featured architectural projects'],
  'site-gallery': ['Website: Gallery', 'Finished spaces, details and design moments'],
  'site-team': ['Website: Team & Testimonials', 'Leadership team and client feedback'],
  'site-contact': ['Website: Book a Consultation', 'Client enquiry form and newsletter'],
  'site-admin': ['Manage Website', 'Add, edit and delete projects, gallery, team and testimonials'],
  'site-consult': ['Consultation Logs', 'Enquiries received from prospective clients']
};

const unsplash = (id, w = 1200) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;

const DEFAULT_SITE = {
  projects: [
    { id: 'prj-1', title: 'Corporate Business Tower', image: unsplash('1486406146926-c627a92ad1ab'), desc: 'A modern corporate building offering sustainable multi-story offices, high-tech engineering structures, and an iconic glass facade towering over the metropolitan landscape.' },
    { id: 'prj-2', title: 'Luxury Residential Villa', image: unsplash('1512917774080-9991f1c4c750'), desc: 'Crafted around open-plan layouts, premium organic stone fixtures, smart integration, and panoramic glass framing designed to fuse indoor space with natural landscapes seamlessly.' },
    { id: 'prj-3', title: 'Skyline Apartments', image: unsplash('1460317442991-0ec209397118'), desc: 'High-density residential urban living upgraded with solar capture facilities, localized community green zones, and robust contemporary structural planning.' },
    { id: 'prj-4', title: 'Nordic Eco-Lodge', image: unsplash('1510798831971-661eb04b3739'), desc: 'A sustainable timber escape focused on minimizing ecological footprints while optimizing interior warmth and cross-ventilation principles.' },
    { id: 'prj-5', title: 'Metropolitan Library', image: unsplash('1507842217343-583bb7270b66'), desc: 'An expansive civic institution utilizing sweeping concrete forms, complex structural geometry, and extensive reading halls bathed in diffuse daylight grids.' },
    { id: 'prj-6', title: 'Minimalist Waterfront Pavilion', image: unsplash('1549556259-3464d6fed0e2'), desc: 'A low-profile concrete pavilion interacting perfectly with coastal environments, utilizing stark horizontal slabs and massive glass panels.' },
    { id: 'prj-7', title: 'Futuristic Museum of Science', image: unsplash('1558588942-930faae5a389'), desc: 'An architectural wonder displaying complex fluid curves, polished metallic panels, and immersive exhibitions lit by intelligent energy-efficient arrays.' },
    { id: 'prj-8', title: 'Desert Oasis Resort', image: unsplash('1540555700478-4be289fbecef'), desc: 'A premium luxury getaway built using thermal clay variants and naturally cooling architectural layouts, featuring hidden interior courtyard pools.' },
    { id: 'prj-9', title: 'Biophilic Innovation Center', image: unsplash('1497366216548-37526070297c'), desc: 'A modern co-working corporate workspace featuring fully integrated vertical indoor living walls, high-clearance glass glasshouses, and purified oxygen loops.' }
  ],
  gallery: [
    { id: 'gal-1', title: 'Grand Entrance Hall', image: unsplash('1600585154340-be6161a56a0c') },
    { id: 'gal-2', title: 'Minimalist Living Space', image: unsplash('1600607687939-ce8a6c25118c') },
    { id: 'gal-3', title: 'Modern Kitchen Detail', image: unsplash('1556911220-e15b29be8c8f') },
    { id: 'gal-4', title: 'Rooftop Lounge', image: unsplash('1600210492486-724fe5c67fb0') },
    { id: 'gal-5', title: 'Glass Facade Close-up', image: unsplash('1493397212122-2b85dda8106b') },
    { id: 'gal-6', title: 'Courtyard Garden', image: unsplash('1416331108676-a22ccb276e35') },
    { id: 'gal-7', title: 'Staircase Architecture', image: unsplash('1521783988139-89397d761dce') },
    { id: 'gal-8', title: 'Evening Skyline View', image: unsplash('1449824913935-59a10b8d2000') },
    { id: 'gal-9', title: 'Cozy Reading Nook', image: unsplash('1523755231516-e43fd2e8dca5') }
  ],
  team: [
    { id: 'tem-1', name: 'David Carter', role: 'Chief Architect', image: unsplash('1500648767791-00dcc994a43e', 1000) },
    { id: 'tem-2', name: 'Sophia Williams', role: 'Interior Design Director', image: unsplash('1494790108377-be9c29b29330', 1000) },
    { id: 'tem-3', name: 'Michael Brown', role: 'Urban Planning Lead', image: unsplash('1506794778202-cad84cf45f1d', 1000) }
  ],
  testimonials: [
    { id: 'tes-1', name: 'James Anderson', text: 'Archtecure Hub transformed our vision into a landmark development that exceeded expectations.' },
    { id: 'tes-2', name: 'Sarah Johnson', text: 'Professional, innovative and highly reliable throughout the entire project lifecycle.' }
  ],
  consultations: [
    { id: 1, date: '2026-07-15 14:22', name: 'Alice Green', email: 'alice@example.com', phone: '+254 711 222 333', scope: 'Residential Project', details: 'Looking to build a sustainable multi-story cottage near Nakuru. Interested in low eco footprint materials.' },
    { id: 2, date: '2026-07-17 09:05', name: 'Robert K.', email: 'robert@apexholdings.co.ke', phone: '+254 733 444 555', scope: 'Commercial Project', details: 'Need a comprehensive layout restructuring and interior design blueprint proposal for an office complex floor.' }
  ]
};

const ITEM_CFG = {
  project: { key: 'projects', prefix: 'prj-', label: 'Project', fields: [
    { k: 'title', l: 'Project Name', t: 'text' },
    { k: 'image', l: 'Image', t: 'image' },
    { k: 'desc', l: 'Project Details / Description', t: 'textarea' }
  ] },
  gallery: { key: 'gallery', prefix: 'gal-', label: 'Gallery Image', fields: [
    { k: 'title', l: 'Image Title / Caption', t: 'text' },
    { k: 'image', l: 'Image', t: 'image' }
  ] },
  team: { key: 'team', prefix: 'tem-', label: 'Team Member', fields: [
    { k: 'name', l: 'Full Name', t: 'text' },
    { k: 'role', l: 'Role / Title', t: 'text' },
    { k: 'image', l: 'Photo', t: 'image' }
  ] },
  testimonial: { key: 'testimonials', prefix: 'tes-', label: 'Testimonial', fields: [
    { k: 'name', l: 'Client Name', t: 'text' },
    { k: 'text', l: 'Testimonial', t: 'textarea' }
  ] }
};

state.site = {};
Object.keys(SITE_KEYS).forEach(k => {
  let v = null;
  try { v = JSON.parse(localStorage.getItem(SITE_KEYS[k]) || 'null'); } catch (e) { v = null; }
  state.site[k] = Array.isArray(v) ? v : JSON.parse(JSON.stringify(DEFAULT_SITE[k]));
});
state.admin = (function () { try { return sessionStorage.getItem('archstudio_admin') === 'verified'; } catch (e) { return false; } })();
state.adminTab = 'projects';

function saveSite() {
  let failed = false;
  Object.keys(SITE_KEYS).forEach(k => {
    try { localStorage.setItem(SITE_KEYS[k], JSON.stringify(state.site[k])); } catch (e) { failed = true; }
  });
  if (failed) showToast('Storage limit reached. Use a smaller image or an image URL.', 'error');
}

/* ---------- sidebar ---------- */
function renderSiteNav() {
  const el = document.getElementById('siteNav');
  if (!el) return;
  const btn = (id, icon, label, extra = '') => {
    const active = state.view === id;
    return `<button onclick="navigate('${id}')" class="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${active ? 'bg-blueprint-50 dark:bg-blueprint-900/30 text-blueprint-700 dark:text-blueprint-300' : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'}">
      <i class="fa-solid ${icon} w-4 text-center"></i>
      <span class="sidebar-label truncate flex-1 text-left">${label}</span>${extra}
    </button>`;
  };
  let h = `<div class="px-3.5 pt-1 pb-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 sidebar-label">Website</div>`;
  h += SITE_PAGES.map(p => btn(p.id, p.icon, p.label)).join('');
  if (state.admin) {
    h += `<div class="px-3.5 pt-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-amber-500 sidebar-label">Admin Mode</div>`;
    h += btn('site-admin', 'fa-screwdriver-wrench', 'Manage Website');
    h += btn('site-consult', 'fa-envelope-open-text', 'Consultation Logs', `<span class="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">${state.site.consultations.length}</span>`);
    h += `<button onclick="adminLogout()" class="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-900/20 transition-colors"><i class="fa-solid fa-right-from-bracket w-4 text-center"></i><span class="sidebar-label">Logout</span></button>`;
  }
  el.innerHTML = h;
}

function syncMainNav() {
  const activeCls = 'bg-blueprint-600 text-white shadow-sm';
  const inactiveCls = 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800';
  const map = { 'nav-dashboard': 'dashboard', 'nav-home': 'site-home', 'nav-gallery': 'site-gallery', 'nav-studio': 'studio', 'nav-services': 'services' };
  Object.keys(map).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.className = `w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${state.view === map[id] ? activeCls : inactiveCls}`;
  });
}

/* ---------- shared pieces ---------- */
function emptyBox(msg) {
  return `<div class="text-center py-14 bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-400">${msg}</div>`;
}

function adminBtns(type, id) {
  if (!state.admin) return '';
  return `<div class="absolute top-3 right-3 flex gap-1.5 z-10">
    <button onclick="event.stopPropagation(); openItemModal('${type}', '${id}')" class="${BTN_EDIT}">Edit</button>
    <button onclick="event.stopPropagation(); deleteSiteItem('${type}', '${id}')" class="${BTN_DEL}">Delete</button>
  </div>`;
}

function siteHead(title, sub, addType) {
  const cfg = addType ? ITEM_CFG[addType] : null;
  return `<div class="text-center max-w-2xl mx-auto">
    <h2 class="text-2xl sm:text-3xl font-extrabold">${title}</h2>
    ${sub ? `<p class="text-sm text-slate-500 dark:text-slate-400 mt-2">${sub}</p>` : ''}
    ${state.admin && cfg ? `<button onclick="openItemModal('${addType}')" class="mt-4 inline-flex items-center gap-2 px-5 py-2 rounded-full bg-blueprint-600 hover:bg-blueprint-700 text-white text-xs font-bold shadow-sm"><i class="fa-solid fa-plus"></i> Add ${cfg.label}</button>` : ''}
  </div>`;
}

function siteFooter(flush) {
  const link = (onclick, label, extra = '') => `<button onclick="${onclick}" class="group flex items-center justify-between w-full text-left text-xs text-slate-500 dark:text-slate-400 hover:text-blueprint-600 dark:hover:text-white transition py-1"><span class="flex items-center gap-2"><i class="fa-solid fa-angle-right text-[9px] text-blueprint-500 group-hover:translate-x-0.5 transition"></i>${label}</span>${extra}</button>`;
  const count = n => `<span class="text-[10px] px-1.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500">${n}</span>`;
  const planLinks = PLAN_CATEGORIES.map(c => link(`navigate('plans', '${c}')`, c, count(state.plans.filter(p => p.category === c).length))).join('');
  const social = [['facebook-f', 'Facebook'], ['instagram', 'Instagram'], ['linkedin-in', 'LinkedIn'], ['x-twitter', 'X'], ['whatsapp', 'WhatsApp']]
    .map(s => `<a href="#" onclick="return false" aria-label="${s[1]}" title="${s[1]}" class="w-9 h-9 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-blueprint-600 text-slate-600 dark:text-slate-300 hover:text-white flex items-center justify-center text-sm transition"><i class="fa-brands fa-${s[0]}"></i></a>`).join('');
  const stat = (n, l) => `<div class="text-center"><div class="text-lg font-extrabold text-slate-900 dark:text-white">${n}</div><div class="text-[10px] uppercase tracking-wider text-slate-500 dark:text-slate-400">${l}</div></div>`;
  const wrap = flush ? '' : 'mt-10 rounded-2xl';
  return `<footer class="${wrap} relative overflow-hidden bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300">
    <div class="absolute inset-0 blueprint-grid opacity-40 pointer-events-none"></div>
    <div class="relative">
      <!-- call to action band -->
      <div class="px-6 sm:px-10 py-8 border-b border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
        <div>
          <h3 class="text-xl sm:text-2xl font-extrabold text-slate-900 dark:text-white">Ready to start your project?</h3>
          <p class="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">Book a free consultation and let us turn your plot into a plan.</p>
        </div>
        <div class="flex flex-wrap gap-3">
          <button onclick="navigate('site-contact')" class="px-6 py-2.5 rounded-full bg-blueprint-600 hover:bg-blueprint-700 text-white text-xs font-bold shadow-sm transition"><i class="fa-solid fa-calendar-check mr-2"></i>Book Consultation</button>
          <button onclick="navigate('services')" class="px-6 py-2.5 rounded-full border border-slate-300 dark:border-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-800 dark:text-white text-xs font-bold transition"><i class="fa-solid fa-briefcase mr-2"></i>View Services</button>
        </div>
      </div>

      <!-- main columns -->
      <div class="px-6 sm:px-10 py-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8">
        <div class="lg:col-span-4">
          <div class="flex items-center gap-3">
            <div class="w-10 h-10 rounded-xl bg-blueprint-600 text-white flex items-center justify-center"><i class="fa-solid fa-compass-drafting"></i></div>
            <div><div class="font-extrabold tracking-widest text-slate-900 dark:text-white text-sm">ARCHTECURE HUB</div><div class="text-[10px] text-slate-500 dark:text-slate-400">Architecture &amp; Interior Design</div></div>
          </div>
          <p class="text-xs text-slate-500 dark:text-slate-400 mt-4 leading-relaxed max-w-sm">Innovative architecture, interior design, urban planning and sustainable construction solutions for modern living.</p>
          <div class="grid grid-cols-3 gap-2 mt-5 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 max-w-sm">
            ${stat(state.plans.length, 'Plans')}${stat(state.site.projects.length, 'Projects')}${stat('20+', 'Years')}
          </div>
          <div class="flex flex-wrap gap-2 mt-5">${social}</div>
        </div>

        <div class="lg:col-span-2">
          <h4 class="font-bold text-slate-900 dark:text-white text-sm mb-3">House Plans</h4>
          ${link("navigate('dashboard')", 'Dashboard')}${planLinks}
        </div>

        <div class="lg:col-span-2">
          <h4 class="font-bold text-slate-900 dark:text-white text-sm mb-3">Company</h4>
          ${link("navigate('site-home')", 'Home')}${link("navigate('site-about')", 'About Us')}${link("navigate('site-projects')", 'Projects')}${link("navigate('site-gallery')", 'Gallery')}${link("navigate('site-team')", 'Team &amp; Testimonials')}${link("navigate('services')", 'Services')}
        </div>

        <div class="lg:col-span-4">
          <h4 class="font-bold text-slate-900 dark:text-white text-sm mb-3">Contact Us</h4>
          <div class="space-y-2 text-xs text-slate-500 dark:text-slate-400">
            <div class="flex items-center gap-3"><i class="fa-solid fa-envelope w-4 text-blueprint-600 dark:text-blueprint-400"></i>info@archtecurehub.com</div>
            <div class="flex items-center gap-3"><i class="fa-solid fa-phone w-4 text-blueprint-600 dark:text-blueprint-400"></i>+254 700 000 000</div>
            <div class="flex items-center gap-3"><i class="fa-solid fa-location-dot w-4 text-blueprint-600 dark:text-blueprint-400"></i>Nairobi, Kenya</div>
            <div class="flex items-center gap-3"><i class="fa-solid fa-clock w-4 text-blueprint-600 dark:text-blueprint-400"></i>Mon &ndash; Fri 8:00 &ndash; 17:00 &middot; Sat 9:00 &ndash; 13:00</div>
          </div>
          <h4 class="font-bold text-slate-900 dark:text-white text-sm mt-6 mb-2">Stay updated</h4>
          <form onsubmit="subscribeNewsletter(event)" class="flex gap-2">
            <input type="email" required placeholder="Your email address" class="flex-1 min-w-0 px-3 py-2 rounded-xl text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blueprint-500" />
            <button type="submit" class="px-4 py-2 rounded-xl bg-blueprint-600 hover:bg-blueprint-700 text-white text-xs font-bold transition">Subscribe</button>
          </form>
        </div>
      </div>

      <!-- bottom bar -->
      <div class="px-6 sm:px-10 py-4 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-500">
        <div>&copy; 2026 Archtecure Hub. All Rights Reserved.</div>
        <div class="flex items-center gap-4">
          <a href="#" onclick="return false" class="hover:text-blueprint-600 dark:hover:text-white transition">Privacy Policy</a>
          <a href="#" onclick="return false" class="hover:text-blueprint-600 dark:hover:text-white transition">Terms of Service</a>
          <button onclick="window.scrollTo({top:0,behavior:'smooth'})" class="flex items-center gap-1.5 hover:text-blueprint-600 dark:hover:text-white transition"><i class="fa-solid fa-arrow-up"></i>Back to top</button>
        </div>
      </div>
    </div>
  </footer>`;
}

/* ---------- public pages ---------- */
function renderSiteHome() {
  return `<div>
    <section class="overflow-hidden min-h-[calc(100vh-4rem)] flex items-center" style="background:linear-gradient(rgba(0,0,0,.55),rgba(0,0,0,.55)),url('${unsplash('1511818966892-d7d671e672a2', 1920)}') center/cover;">
      <div class="p-8 sm:p-14 max-w-3xl text-white">
        <h1 class="text-4xl sm:text-6xl font-extrabold leading-[1.05] mb-5">Designing Spaces That Inspire Future Generations</h1>
        <p class="text-sm sm:text-lg text-slate-200 leading-relaxed mb-7">Archtecure Hub delivers innovative architecture, interior design, urban planning, and sustainable construction solutions for residential, commercial, and corporate developments worldwide.</p>
        <div class="flex flex-wrap gap-3">
          <button onclick="navigate('site-projects')" class="px-7 py-3 rounded-full bg-blueprint-600 hover:bg-blueprint-700 text-white text-sm font-bold shadow-sm transition">Explore Projects</button>
          <button onclick="navigate('site-contact')" class="px-7 py-3 rounded-full border-2 border-white/80 hover:bg-white/10 text-white text-sm font-bold transition">Book Consultation</button>
        </div>
      </div>
    </section>
    ${siteFooter(true)}
  </div>`;
}

function renderSiteAbout() {
  const stats = [['350+', 'Projects Delivered'], ['20+', 'Years Experience'], ['150+', 'Global Clients'], ['40+', 'Awards Won']];
  const steps = ['Consultation', 'Planning', 'Design', 'Construction'];
  return `<div class="space-y-8">
    ${siteHead('About Us', 'Get to know Archtecure Hub, our track record, and how we bring every project to life.')}
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
      <img src="${unsplash('1518005020951-eccb494ad742')}" alt="Archtecure Hub studio" class="w-full max-h-96 object-cover rounded-2xl shadow-sm" />
      <div>
        <h3 class="text-xl font-extrabold mb-3">About Archtecure Hub</h3>
        <p class="text-sm leading-relaxed text-slate-600 dark:text-slate-300">Archtecure Hub is a modern architecture and design company dedicated to creating iconic structures and transformative spaces. We combine creativity, technology, and sustainability to deliver projects that exceed expectations while maintaining timeless beauty and functionality.</p>
      </div>
    </div>
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
      ${stats.map(s => `<div><div class="text-3xl sm:text-4xl font-extrabold text-blueprint-600 dark:text-blueprint-400">${s[0]}</div><div class="text-xs text-slate-500 dark:text-slate-400 mt-1">${s[1]}</div></div>`).join('')}
    </div>
    ${siteHead('Our Design Process')}
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
      ${steps.map((s, i) => `<div class="p-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center"><div class="text-3xl font-extrabold text-blueprint-600 dark:text-blueprint-400">0${i + 1}</div><div class="text-sm font-bold mt-1">${s}</div></div>`).join('')}
    </div>
    ${siteFooter()}
  </div>`;
}

function renderSiteProjects() {
  const list = state.site.projects;
  return `<div class="space-y-6">
    ${siteHead('Featured Projects', 'A curated gallery of architectural masterworks and spaces created globally.', 'project')}
    ${list.length ? `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">${list.map(p => `
      <div onclick="openDetail('project', '${p.id}')" class="group relative h-80 rounded-2xl overflow-hidden cursor-pointer shadow-sm">
        <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title)}" class="w-full h-full object-cover group-hover:scale-110 transition duration-500" />
        <div class="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/95 to-transparent"><h3 class="text-white font-bold text-base">${escapeHtml(p.title)}</h3></div>
        ${adminBtns('project', p.id)}
      </div>`).join('')}</div>` : emptyBox('No projects yet.')}
    ${siteFooter()}
  </div>`;
}

function renderSiteGallery() {
  const list = state.site.gallery;
  return `<div class="space-y-6">
    ${siteHead('Gallery', 'A visual showcase of finished spaces, details, and design moments from across our portfolio.', 'gallery')}
    ${list.length ? `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">${list.map(g => `
      <div onclick="openDetail('gallery', '${g.id}')" class="group relative h-64 rounded-2xl overflow-hidden cursor-pointer shadow-sm">
        <img src="${escapeHtml(g.image)}" alt="${escapeHtml(g.title)}" class="w-full h-full object-cover group-hover:scale-110 transition duration-500" />
        <div class="absolute inset-x-0 bottom-0 p-4 bg-gradient-to-t from-black/90 to-transparent"><h3 class="text-white font-semibold text-sm">${escapeHtml(g.title)}</h3></div>
        ${adminBtns('gallery', g.id)}
      </div>`).join('')}</div>` : emptyBox('No gallery images yet.')}
    ${siteFooter()}
  </div>`;
}

function renderSiteTeam() {
  const team = state.site.team;
  const tes = state.site.testimonials;
  return `<div class="space-y-8">
    ${siteHead('Leadership Team', '', 'team')}
    ${team.length ? `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">${team.map(t => `
      <div class="relative rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden text-center shadow-sm">
        <img src="${escapeHtml(t.image)}" alt="${escapeHtml(t.name)}" class="w-full h-72 object-cover" />
        <h3 class="font-bold mt-4">${escapeHtml(t.name)}</h3>
        <p class="text-xs text-slate-500 dark:text-slate-400 pb-4">${escapeHtml(t.role)}</p>
        ${adminBtns('team', t.id)}
      </div>`).join('')}</div>` : emptyBox('No team members yet.')}
    ${siteHead('Client Testimonials', '', 'testimonial')}
    ${tes.length ? `<div class="grid grid-cols-1 md:grid-cols-2 gap-5">${tes.map(t => `
      <div class="relative p-6 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <i class="fa-solid fa-quote-left text-blueprint-500 text-lg mb-2"></i>
        <p class="text-sm leading-relaxed text-slate-600 dark:text-slate-300">${escapeHtml(t.text)}</p>
        <h4 class="mt-4 text-sm font-bold text-blueprint-600 dark:text-blueprint-400">${escapeHtml(t.name)}</h4>
        ${adminBtns('testimonial', t.id)}
      </div>`).join('')}</div>` : emptyBox('No testimonials yet.')}
    ${siteFooter()}
  </div>`;
}

function renderSiteContact() {
  return `<div class="space-y-8">
    ${siteHead('Book a Consultation', 'Tell us about your project and we will schedule a meeting.')}
    <div class="max-w-3xl mx-auto p-6 sm:p-8 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
      <form id="consultationForm" onsubmit="submitConsultation(event)" class="space-y-3">
        <input type="text" id="c-name" placeholder="Full Name" required class="${INPUT_CLS}" />
        <input type="email" id="c-email" placeholder="Email Address" required class="${INPUT_CLS}" />
        <input type="tel" id="c-phone" placeholder="Phone Number" required class="${INPUT_CLS}" />
        <select id="c-scope" required class="${INPUT_CLS}">
          <option value="" disabled selected hidden>Select Project Scope</option>
          <option>Residential Project</option>
          <option>Commercial Project</option>
          <option>Interior Design</option>
          <option>Urban Planning</option>
        </select>
        <textarea id="c-details" rows="6" placeholder="Project Details" required class="${INPUT_CLS}"></textarea>
        <button type="submit" class="w-full py-3 rounded-xl bg-blueprint-600 hover:bg-blueprint-700 text-white text-sm font-bold shadow-sm transition">Schedule Meeting</button>
      </form>
    </div>
    <div class="max-w-3xl mx-auto p-8 rounded-2xl bg-blueprint-600 text-white text-center">
      <h3 class="text-xl font-extrabold mb-4">Join Our Newsletter</h3>
      <form onsubmit="subscribeNewsletter(event)" class="flex flex-col sm:flex-row gap-2">
        <input type="email" placeholder="Enter your email" required class="flex-1 px-4 py-2.5 rounded-xl text-sm bg-white text-slate-900 focus:outline-none" />
        <button type="submit" class="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold transition">Subscribe</button>
      </form>
    </div>
    ${siteFooter()}
  </div>`;
}

function submitConsultation(e) {
  e.preventDefault();
  const now = new Date();
  const p2 = n => String(n).padStart(2, '0');
  const stamp = `${now.getFullYear()}-${p2(now.getMonth() + 1)}-${p2(now.getDate())} ${p2(now.getHours())}:${p2(now.getMinutes())}`;
  state.site.consultations.unshift({
    id: Date.now(),
    date: stamp,
    name: document.getElementById('c-name').value.trim(),
    email: document.getElementById('c-email').value.trim(),
    phone: document.getElementById('c-phone').value.trim(),
    scope: document.getElementById('c-scope').value,
    details: document.getElementById('c-details').value.trim()
  });
  saveSite();
  e.target.reset();
  renderSiteNav();
  showToast('Consultation request captured successfully.');
}

function subscribeNewsletter(e) {
  e.preventDefault();
  e.target.reset();
  showToast('Subscription recorded.');
}

/* ---------- admin: consultation logs ---------- */
function renderConsultLogs() {
  const list = state.site.consultations;
  const rows = list.map(c => `
    <tr class="border-t border-slate-200 dark:border-slate-800 align-top">
      <td class="px-4 py-3 whitespace-nowrap text-blueprint-600 dark:text-blueprint-400 font-mono text-xs">${escapeHtml(c.date)}</td>
      <td class="px-4 py-3">
        <div class="font-semibold text-sm">${escapeHtml(c.name)}</div>
        <div class="text-[11px] text-slate-500"><i class="fa-solid fa-envelope mr-1"></i>${escapeHtml(c.email)}</div>
        <div class="text-[11px] text-slate-500"><i class="fa-solid fa-phone mr-1"></i>${escapeHtml(c.phone)}</div>
      </td>
      <td class="px-4 py-3"><span class="px-2 py-0.5 rounded bg-blueprint-50 dark:bg-blueprint-900/30 text-blueprint-700 dark:text-blueprint-300 text-[11px] font-semibold whitespace-nowrap">${escapeHtml(c.scope)}</span></td>
      <td class="px-4 py-3 text-xs text-slate-600 dark:text-slate-300 max-w-sm break-words">${escapeHtml(c.details)}</td>
      <td class="px-4 py-3"><button onclick="deleteConsultation('${c.id}')" class="${BTN_DEL}"><i class="fa-solid fa-trash-can mr-1"></i>Remove</button></td>
    </tr>`).join('');
  return `<div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
    <div class="p-5 border-b border-slate-200 dark:border-slate-800">
      <h3 class="text-base font-bold">Client Consultation Enquiries</h3>
      <p class="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Review form submissions received from prospective clients.</p>
    </div>
    <div class="overflow-x-auto">
      <table class="w-full text-left text-sm">
        <thead class="bg-slate-50 dark:bg-slate-800/80 text-[11px] uppercase text-slate-500">
          <tr><th class="px-4 py-2.5">Date &amp; Time</th><th class="px-4 py-2.5">Client Details</th><th class="px-4 py-2.5">Scope</th><th class="px-4 py-2.5">Project Requirements</th><th class="px-4 py-2.5">Actions</th></tr>
        </thead>
        <tbody>${rows || `<tr><td colspan="5" class="px-4 py-10 text-center text-slate-400 italic">No consultation enquiries found in history log.</td></tr>`}</tbody>
      </table>
    </div>
  </div>`;
}

function deleteConsultation(id) {
  if (!state.admin) return;
  if (!confirm('Permanently remove this consultation enquiry?')) return;
  state.site.consultations = state.site.consultations.filter(c => String(c.id) !== String(id));
  saveSite();
  render();
  showToast('Enquiry removed');
}

/* ---------- admin: manage content ---------- */
function setAdminTab(tab) {
  state.adminTab = tab;
  render();
}

function renderSiteAdmin() {
  const tabs = [
    ['projects', 'project', 'fa-images', 'Projects'],
    ['gallery', 'gallery', 'fa-photo-film', 'Gallery'],
    ['team', 'team', 'fa-users', 'Team'],
    ['testimonials', 'testimonial', 'fa-comment-dots', 'Testimonials']
  ];
  const cur = tabs.find(t => t[0] === state.adminTab) || tabs[0];
  const type = cur[1];
  const cfg = ITEM_CFG[type];
  const list = state.site[cur[0]];
  const rowHTML = item => {
    const title = item.title || item.name || '';
    const sub = item.role || item.text || item.desc || '';
    const thumb = item.image
      ? `<img src="${escapeHtml(item.image)}" class="w-12 h-12 rounded-lg object-cover shrink-0" alt="" />`
      : `<div class="w-12 h-12 rounded-lg bg-blueprint-50 dark:bg-blueprint-900/30 text-blueprint-600 flex items-center justify-center shrink-0"><i class="fa-solid fa-quote-left"></i></div>`;
    return `<div class="flex items-center gap-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60">
      ${thumb}
      <div class="min-w-0 flex-1">
        <div class="text-sm font-semibold truncate">${escapeHtml(title)}</div>
        <div class="text-[11px] text-slate-500 dark:text-slate-400 truncate">${escapeHtml(sub)}</div>
      </div>
      <div class="flex gap-1.5 shrink-0">
        <button onclick="openItemModal('${type}', '${item.id}')" class="${BTN_EDIT}">Edit</button>
        <button onclick="deleteSiteItem('${type}', '${item.id}')" class="${BTN_DEL}">Delete</button>
      </div>
    </div>`;
  };
  return `<div class="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm p-5 space-y-4">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap gap-1.5">
        ${tabs.map(t => `<button onclick="setAdminTab('${t[0]}')" class="px-3.5 py-2 rounded-xl text-xs font-semibold ${t[0] === cur[0] ? 'bg-blueprint-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}"><i class="fa-solid ${t[2]} mr-1.5"></i>${t[3]} (${state.site[t[0]].length})</button>`).join('')}
      </div>
      <button onclick="openItemModal('${type}')" class="px-4 py-2 rounded-xl bg-blueprint-600 hover:bg-blueprint-700 text-white text-xs font-bold shadow-sm"><i class="fa-solid fa-plus mr-1"></i> Add ${cfg.label}</button>
    </div>
    <div class="space-y-2">${list.length ? list.map(rowHTML).join('') : emptyBox('Nothing here yet.')}</div>
  </div>`;
}

function fieldHTML(f) {
  if (f.t === 'textarea') {
    return `<div><label class="block text-xs font-semibold mb-1">${f.l}</label><textarea id="f_${f.k}" rows="4" required class="${INPUT_CLS}"></textarea></div>`;
  }
  if (f.t === 'image') {
    return `<div>
      <label class="block text-xs font-semibold mb-1">${f.l}</label>
      <div class="flex items-center gap-2">
        <input type="text" id="f_${f.k}" placeholder="Image URL, or upload from your device" required class="${INPUT_CLS}" />
        <label for="f_${f.k}_file" class="px-3 py-2 rounded-xl text-xs font-semibold bg-blueprint-50 text-blueprint-700 dark:bg-blueprint-900/40 dark:text-blueprint-300 cursor-pointer whitespace-nowrap"><i class="fa-solid fa-upload mr-1"></i>Upload</label>
        <input type="file" id="f_${f.k}_file" accept="image/*" class="hidden" />
      </div>
      <img id="f_${f.k}_preview" class="hidden mt-2 w-20 h-20 object-cover rounded-xl border border-slate-200 dark:border-slate-700" alt="Preview" />
    </div>`;
  }
  return `<div><label class="block text-xs font-semibold mb-1">${f.l}</label><input type="text" id="f_${f.k}" required class="${INPUT_CLS}" /></div>`;
}

function wireImageField(k) {
  const fileInput = document.getElementById(`f_${k}_file`);
  const textInput = document.getElementById(`f_${k}`);
  const preview = document.getElementById(`f_${k}_preview`);
  if (!fileInput || !textInput || !preview) return;
  const sync = () => {
    if (textInput.value) { preview.src = textInput.value; preview.classList.remove('hidden'); }
    else { preview.classList.add('hidden'); }
  };
  fileInput.onchange = function () {
    const file = this.files && this.files[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      showToast('Please choose an image smaller than 4MB.', 'error');
      fileInput.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = ev => { textInput.value = ev.target.result; sync(); };
    reader.readAsDataURL(file);
  };
  textInput.oninput = sync;
  sync();
}

function openItemModal(type, id = null) {
  if (!state.admin) return;
  const cfg = ITEM_CFG[type];
  if (!cfg) return;
  const item = id ? state.site[cfg.key].find(x => String(x.id) === String(id)) : null;
  if (id && !item) return;
  document.getElementById('itemType').value = type;
  document.getElementById('itemId').value = id || '';
  document.getElementById('itemModalTitle').textContent = (item ? 'Edit ' : 'Add ') + cfg.label;
  document.getElementById('itemFields').innerHTML = cfg.fields.map(fieldHTML).join('');
  cfg.fields.forEach(f => {
    document.getElementById(`f_${f.k}`).value = item ? (item[f.k] || '') : '';
    if (f.t === 'image') wireImageField(f.k);
  });
  const m = document.getElementById('itemModal');
  m.classList.remove('hidden');
  m.classList.add('flex');
}

function closeItemModal() {
  const m = document.getElementById('itemModal');
  m.classList.add('hidden');
  m.classList.remove('flex');
}

function handleItemSubmit(e) {
  e.preventDefault();
  if (!state.admin) return;
  const type = document.getElementById('itemType').value;
  const id = document.getElementById('itemId').value;
  const cfg = ITEM_CFG[type];
  if (!cfg) return;
  const data = {};
  cfg.fields.forEach(f => { data[f.k] = document.getElementById(`f_${f.k}`).value.trim(); });
  const arr = state.site[cfg.key];
  if (id) {
    const i = arr.findIndex(x => String(x.id) === String(id));
    if (i > -1) arr[i] = { ...arr[i], ...data };
    showToast(`${cfg.label} updated`);
  } else {
    arr.push({ id: cfg.prefix + Date.now(), ...data });
    showToast(`${cfg.label} added`);
  }
  saveSite();
  closeItemModal();
  render();
}

function deleteSiteItem(type, id) {
  if (!state.admin) return;
  const cfg = ITEM_CFG[type];
  if (!cfg) return;
  if (!confirm(`Permanently delete this ${cfg.label.toLowerCase()}?`)) return;
  state.site[cfg.key] = state.site[cfg.key].filter(x => String(x.id) !== String(id));
  saveSite();
  render();
  showToast(`${cfg.label} deleted`);
}

/* ---------- detail popup (same layout as the plan preview) ---------- */
state.detail = null;
state.detailZoom = 1;

function renderDetail() {
  const d = state.detail;
  if (!d) return;
  const list = d.type === 'project' ? state.site.projects : state.site.gallery;
  const idx = list.findIndex(x => String(x.id) === String(d.id));
  if (idx < 0) { closeDetail(); return; }
  const item = list[idx];
  const isProject = d.type === 'project';
  state.detailZoom = 1;
  document.getElementById('detMedia').style.transform = 'scale(1)';
  document.getElementById('detZoomLabel').textContent = '100%';
  document.getElementById('detCode').textContent = (isProject ? 'PRJ-' : 'GAL-') + String(idx + 1).padStart(3, '0');
  document.getElementById('detCategory').textContent = isProject ? 'Featured Project' : 'Gallery';
  document.getElementById('detBadge').textContent = isProject ? 'Portfolio' : 'Showcase';
  const img = document.getElementById('detailImg');
  img.src = item.image;
  img.alt = item.title || '';
  document.getElementById('detailTitle').textContent = item.title || '';
  document.getElementById('detType').textContent = isProject ? 'Project' : 'Gallery Image';
  document.getElementById('detPos').textContent = `${idx + 1} of ${list.length}`;
  document.getElementById('detDescHead').textContent = isProject ? 'Project Details' : 'Caption';
  document.getElementById('detailDesc').textContent = isProject ? (item.desc || 'No additional details provided for this project.') : (item.title || '');
  document.getElementById('detAdmin').innerHTML = state.admin
    ? `<button type="button" onclick="detailEdit()" class="${BTN_EDIT} !px-3.5 !py-2 !rounded-xl !text-xs">Edit</button><button type="button" onclick="detailDelete()" class="${BTN_DEL} !px-3.5 !py-2 !rounded-xl !text-xs"><i class="fa-solid fa-trash-can mr-1"></i>Delete</button>`
    : '';
}

function openDetail(type, id) {
  state.detail = { type, id };
  renderDetail();
  if (!state.detail) return;
  const m = document.getElementById('detailModal');
  m.classList.remove('hidden');
  m.classList.add('flex');
}

function closeDetail() {
  state.detail = null;
  const m = document.getElementById('detailModal');
  m.classList.add('hidden');
  m.classList.remove('flex');
}

function zoomDetail(delta) {
  state.detailZoom = delta === 0 ? 1 : Math.max(0.5, Math.min(2.5, state.detailZoom + delta));
  document.getElementById('detMedia').style.transform = `scale(${state.detailZoom})`;
  document.getElementById('detZoomLabel').textContent = `${Math.round(state.detailZoom * 100)}%`;
}

function stepDetail(dir) {
  const d = state.detail;
  if (!d) return;
  const list = d.type === 'project' ? state.site.projects : state.site.gallery;
  if (!list.length) return;
  const idx = list.findIndex(x => String(x.id) === String(d.id));
  const next = list[(idx + dir + list.length) % list.length];
  state.detail = { type: d.type, id: next.id };
  renderDetail();
}

function detailEdit() {
  const d = state.detail;
  if (!d) return;
  closeDetail();
  openItemModal(d.type, d.id);
}

function detailDelete() {
  const d = state.detail;
  if (!d) return;
  const { type, id } = d;
  closeDetail();
  deleteSiteItem(type, id);
}

window.addEventListener('keydown', function (event) {
  if (!state.detail) return;
  if (event.key === 'Escape') closeDetail();
  else if (event.key === 'ArrowRight') stepDetail(1);
  else if (event.key === 'ArrowLeft') stepDetail(-1);
});

/* ---------- admin login (Ctrl+Shift+L) ---------- */
function openAuthModal() {
  const m = document.getElementById('authModal');
  m.classList.remove('hidden');
  m.classList.add('flex');
  document.getElementById('authUser').focus();
}

function closeAuthModal() {
  const m = document.getElementById('authModal');
  m.classList.add('hidden');
  m.classList.remove('flex');
  document.getElementById('authForm').reset();
}

function handleAuthSubmit(e) {
  e.preventDefault();
  const user = document.getElementById('authUser').value;
  const pass = document.getElementById('authPass').value;
  if (user === ADMIN_EMAIL && pass === ADMIN_PASS) {
    try { sessionStorage.setItem('archstudio_admin', 'verified'); } catch (err) {}
    state.admin = true;
    closeAuthModal();
    showToast('Admin mode enabled');
    navigate('site-admin');
  } else {
    showToast('Authorization failed.', 'error');
  }
}

function adminLogout() {
  if (!confirm('Exit Administrative Mode?')) return;
  try { sessionStorage.removeItem('archstudio_admin'); } catch (err) {}
  state.admin = false;
  if (state.view === 'site-admin' || state.view === 'site-consult') navigate('site-home');
  else render();
}

window.addEventListener('keydown', function (event) {
  if (event.ctrlKey && event.shiftKey && event.key.toLowerCase() === 'l') {
    event.preventDefault();
    openAuthModal();
  }
});

function renderSiteView(main, titleEl, subEl) {
  const t = SITE_TITLES[state.view];
  if (t) {
    if (titleEl) titleEl.textContent = t[0];
    if (subEl) subEl.textContent = t[1];
  }
  const map = {
    'site-home': renderSiteHome,
    'site-about': renderSiteAbout,
    'site-projects': renderSiteProjects,
    'site-gallery': renderSiteGallery,
    'site-team': renderSiteTeam,
    'site-contact': renderSiteContact,
    'site-admin': renderSiteAdmin,
    'site-consult': renderConsultLogs
  };
  main.innerHTML = (map[state.view] || renderSiteHome)();
}

function init() {
  populateFontSelector();
  updateCurrencyButtons();
  applyTheme(state.theme);
  applyFont(state.font, false);
  const hash = (location.hash || '').replace('#', '');
  if (SITE_VIEWS.indexOf(hash) > -1 || ['dashboard', 'services', 'studio'].indexOf(hash) > -1) state.view = hash;
  render();
}

window.__archApp = { get state() { return state; }, saveState, render, showToast, KES_RATE };
window.addEventListener('DOMContentLoaded', init);
