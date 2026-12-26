import {
  exportCsvFile,
  fetchAccessInfo,
  fetchCarBySlug,
  fetchCarDetail,
  fetchComparison,
  fetchFilters,
  fetchMarketStatus,
  fetchNhtsaModels,
  getServerBase,
  isCapacitorApp,
  searchCars,
  setServerBase,
  suggestCars,
  syncExternalMarket
} from './api.js';
import { renderQrSvg } from './qr.js';

let deferredInstallPrompt = null;

const STORAGE_COMPARE_KEY = 'rovark_compare_ids';
const STORAGE_LAYOUT_KEY = 'rovark_layout';

const state = {
  view: 'catalog',
  layout: localStorage.getItem(STORAGE_LAYOUT_KEY) || 'grid',
  filtersData: null,
  query: {
    q: '',
    brand: [],
    bodyType: [],
    fuelType: [],
    transmission: [],
    drivetrain: [],
    minPrice: '',
    maxPrice: '',
    minHp: '',
    minYear: '',
    maxYear: '',
    page: 0,
    size: 24,
    sort: 'price_asc'
  },
  compareIds: loadStoredCompareIds(),
  compareCache: new Map(),
  onlyDiff: false,
  lastSearchPage: null
};

const POPULAR_COMPARES = [
  {
    title: 'Elektrikli SUV Karşılaştırması',
    desc: 'Togg T10X, Tesla Model Y ve BYD Seal U EV',
    slugs: ['togg-t10x-2026-v2-rwd-uzun-menzil', 'tesla-model-y-2025-rwd-standart-menzil', 'byd-seal-u-ev-2025-design-87-kwh']
  },
  {
    title: 'C Segment Sedan',
    desc: 'Toyota Corolla Hybrid, Renault Megane ve Skoda Octavia',
    slugs: ['toyota-corolla-2025-1-8-hybrid-flame-e-cvt', 'renault-megane-sedan-2025-1-3-tce-icon-edc', 'skoda-octavia-2025-1-5-tsi-mhev-prestige-dsg']
  },
  {
    title: 'C-SUV Favorileri',
    desc: 'Volkswagen Tiguan, Hyundai Tucson ve Peugeot 3008',
    slugs: ['volkswagen-tiguan-2025-1-5-etsi-elegance-dsg', 'hyundai-tucson-2025-1-6-t-gdi-prime-plus-dct', 'peugeot-3008-2025-1-2-hybrid-allure-e-dcs6']
  },
  {
    title: 'Premium D Segment',
    desc: 'BMW 320i, Mercedes-Benz C 200 ve Audi A5',
    slugs: ['bmw-320i-sedan-2025-1-6-m-sport', 'mercedes-benz-c-200-4matic-2025-1-5-amg', 'audi-a5-sedan-2025-2-0-tfsi-quattro-s-tronic']
  }
];

const dom = {
  brandStripWrap: document.getElementById('brandStripWrap'),
  brandStrip: document.getElementById('brandStrip'),
  globalSearch: document.getElementById('globalSearch'),
  searchClearBtn: document.getElementById('searchClearBtn'),
  suggestMenu: document.getElementById('suggestMenu'),
  navCompareCount: document.getElementById('navCompareCount'),
  mNavCompareCount: document.getElementById('mNavCompareCount'),

  viewCatalog: document.getElementById('viewCatalog'),
  viewCompare: document.getElementById('viewCompare'),
  viewSync: document.getElementById('viewSync'),

  filterSidebar: document.getElementById('filterSidebar'),
  drawerBackdrop: document.getElementById('drawerBackdrop'),
  brandFacetSearch: document.getElementById('brandFacetSearch'),
  facetBrands: document.getElementById('facetBrands'),
  facetBodies: document.getElementById('facetBodies'),
  facetFuels: document.getElementById('facetFuels'),
  facetTransmissions: document.getElementById('facetTransmissions'),
  facetDrivetrains: document.getElementById('facetDrivetrains'),
  filterMinPrice: document.getElementById('filterMinPrice'),
  filterMaxPrice: document.getElementById('filterMaxPrice'),
  filterMinYear: document.getElementById('filterMinYear'),
  filterMaxYear: document.getElementById('filterMaxYear'),
  filterMinHp: document.getElementById('filterMinHp'),

  resultCount: document.getElementById('resultCount'),
  sortSelect: document.getElementById('sortSelect'),
  activeChips: document.getElementById('activeChips'),
  carList: document.getElementById('carList'),
  paginationBar: document.getElementById('paginationBar'),

  compareTray: document.getElementById('compareTray'),
  traySlots: document.getElementById('traySlots'),
  trayOpenCompareBtn: document.getElementById('trayOpenCompareBtn'),

  onlyDiffToggle: document.getElementById('onlyDiffToggle'),
  compareAddSearch: document.getElementById('compareAddSearch'),
  compareAddMenu: document.getElementById('compareAddMenu'),
  compareSlotHint: document.getElementById('compareSlotHint'),
  compareContent: document.getElementById('compareContent'),

  detailModal: document.getElementById('detailModal'),
  detailBrandMeta: document.getElementById('detailBrandMeta'),
  detailTitle: document.getElementById('detailTitle'),
  detailBody: document.getElementById('detailBody'),

  kpiTotalCars: document.getElementById('kpiTotalCars'),
  kpiTotalBrands: document.getElementById('kpiTotalBrands'),
  kpiTotalOffers: document.getElementById('kpiTotalOffers'),
  kpiLastSync: document.getElementById('kpiLastSync'),
  syncForm: document.getElementById('syncForm'),
  syncMakeInput: document.getElementById('syncMakeInput'),
  syncLimitSelect: document.getElementById('syncLimitSelect'),
  syncSubmitBtn: document.getElementById('syncSubmitBtn'),
  syncFeedback: document.getElementById('syncFeedback'),
  nhtsaForm: document.getElementById('nhtsaForm'),
  nhtsaMakeInput: document.getElementById('nhtsaMakeInput'),
  nhtsaSubmitBtn: document.getElementById('nhtsaSubmitBtn'),
  nhtsaResults: document.getElementById('nhtsaResults'),
  syncLogBody: document.getElementById('syncLogBody')
};

function loadStoredCompareIds() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_COMPARE_KEY) || '[]');
    if (Array.isArray(parsed)) {
      return parsed.map(Number).filter((n) => Number.isFinite(n) && n > 0).slice(0, 4);
    }
  } catch (_) {
    // ignore storage errors
  }
  return [];
}

function saveCompareIds() {
  try {
    localStorage.setItem(STORAGE_COMPARE_KEY, JSON.stringify(state.compareIds));
  } catch (_) {
    // ignore storage errors
  }
}

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatPrice(val) {
  if (val === null || val === undefined || Number.isNaN(Number(val))) return '-';
  return `${new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 0 }).format(Math.round(Number(val)))} TL`;
}

function formatNumber(val, suffix = '') {
  if (val === null || val === undefined) return '-';
  const formatted = new Intl.NumberFormat('tr-TR', { maximumFractionDigits: 1 }).format(Number(val));
  return suffix ? `${formatted} ${suffix}` : formatted;
}

function formatDate(iso) {
  if (!iso) return '-';
  try {
    return new Intl.DateTimeFormat('tr-TR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(new Date(iso));
  } catch (_) {
    return iso;
  }
}

function debounce(fn, delay) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), delay);
  };
}

function setView(viewName, updateHash = true) {
  state.view = viewName;
  dom.viewCatalog.hidden = viewName !== 'catalog';
  dom.viewCompare.hidden = viewName !== 'compare';
  dom.viewSync.hidden = viewName !== 'sync';
  dom.brandStripWrap.hidden = viewName !== 'catalog';

  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.view === viewName);
  });

  renderCompareTray();

  if (updateHash) {
    if (viewName === 'compare' && state.compareIds.length) {
      history.replaceState(null, '', `#compare=${state.compareIds.join(',')}`);
    } else if (viewName === 'compare') {
      history.replaceState(null, '', '#compare');
    } else if (viewName === 'sync') {
      history.replaceState(null, '', '#sync');
    } else {
      history.replaceState(null, '', '#catalog');
    }
  }

  if (viewName === 'compare') {
    loadComparisonView();
  } else if (viewName === 'sync') {
    loadMarketStatus();
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function setLayout(layout) {
  state.layout = layout;
  localStorage.setItem(STORAGE_LAYOUT_KEY, layout);
  dom.carList.classList.toggle('is-list', layout === 'list');
  document.querySelectorAll('.view-btn').forEach((b) => {
    b.classList.toggle('is-active', b.dataset.layout === layout);
  });
}

function toggleDrawer(open) {
  dom.filterSidebar.classList.toggle('is-open', open);
  dom.drawerBackdrop.hidden = !open;
  document.body.style.overflow = open ? 'hidden' : '';
}

async function initFilters() {
  state.filtersData = await fetchFilters();
  renderBrandStrip();
  renderAllFacets();
}

function renderBrandStrip() {
  if (!state.filtersData) return;
  const activeBrands = state.query.brand;
  const allBtn = `
    <button type="button" class="brand-chip ${activeBrands.length === 0 ? 'is-active' : ''}" data-strip-brand="">
      Tümü <span>${state.filtersData.totalCars}</span>
    </button>`;
  const items = state.filtersData.brands.slice(0, 26).map((b) => `
    <button type="button" class="brand-chip ${activeBrands.includes(b.value) ? 'is-active' : ''}" data-strip-brand="${esc(b.value)}">
      ${esc(b.value)} <span>${b.count}</span>
    </button>`).join('');
  dom.brandStrip.innerHTML = allBtn + items;
}

function renderFacetGroup(container, items, field, filterText = '') {
  const needle = filterText.trim().toLocaleLowerCase('tr');
  const selected = state.query[field];
  const filtered = needle
    ? items.filter((it) => it.value.toLocaleLowerCase('tr').includes(needle))
    : items;

  if (!filtered.length) {
    container.innerHTML = '<div class="muted-note">Eşleşen seçenek yok</div>';
    return;
  }

  container.innerHTML = filtered.map((it) => {
    const checked = selected.includes(it.value) ? 'checked' : '';
    return `
      <label class="facet-option">
        <span class="facet-label">
          <input type="checkbox" data-facet="${field}" value="${esc(it.value)}" ${checked}>
          <span>${esc(it.value)}</span>
        </span>
        <span class="facet-count">${it.count}</span>
      </label>`;
  }).join('');
}

function renderAllFacets() {
  if (!state.filtersData) return;
  renderFacetGroup(dom.facetBrands, state.filtersData.brands, 'brand', dom.brandFacetSearch.value);
  renderFacetGroup(dom.facetBodies, state.filtersData.bodyTypes, 'bodyType');
  renderFacetGroup(dom.facetFuels, state.filtersData.fuelTypes, 'fuelType');
  renderFacetGroup(dom.facetTransmissions, state.filtersData.transmissions, 'transmission');
  renderFacetGroup(dom.facetDrivetrains, state.filtersData.drivetrains, 'drivetrain');
}

function renderActiveChips() {
  const chips = [];
  if (state.query.q) {
    chips.push({ label: `Arama: ${state.query.q}`, action: () => { state.query.q = ''; dom.globalSearch.value = ''; dom.searchClearBtn.hidden = true; } });
  }
  const addMulti = (field, prefix) => {
    state.query[field].forEach((val) => {
      chips.push({
        label: `${prefix}: ${val}`,
        action: () => { state.query[field] = state.query[field].filter((v) => v !== val); }
      });
    });
  };
  addMulti('brand', 'Marka');
  addMulti('bodyType', 'Kasa');
  addMulti('fuelType', 'Yakıt');
  addMulti('transmission', 'Vites');
  addMulti('drivetrain', 'Çekiş');

  if (state.query.minPrice || state.query.maxPrice) {
    const minTxt = state.query.minPrice ? formatPrice(state.query.minPrice) : '0 TL';
    const maxTxt = state.query.maxPrice ? formatPrice(state.query.maxPrice) : 'Sınırsız';
    chips.push({
      label: `Fiyat: ${minTxt} - ${maxTxt}`,
      action: () => {
        state.query.minPrice = '';
        state.query.maxPrice = '';
        dom.filterMinPrice.value = '';
        dom.filterMaxPrice.value = '';
      }
    });
  }
  if (state.query.minYear || state.query.maxYear) {
    chips.push({
      label: `Yıl: ${state.query.minYear || '...'} - ${state.query.maxYear || '...'}`,
      action: () => {
        state.query.minYear = '';
        state.query.maxYear = '';
        dom.filterMinYear.value = '';
        dom.filterMaxYear.value = '';
      }
    });
  }
  if (state.query.minHp) {
    chips.push({
      label: `Güç: ${state.query.minHp}+ HP`,
      action: () => {
        state.query.minHp = '';
        dom.filterMinHp.value = '';
      }
    });
  }

  dom.activeChips.hidden = chips.length === 0;
  dom.activeChips.innerHTML = '';
  chips.forEach((chip) => {
    const el = document.createElement('span');
    el.className = 'filter-chip';
    el.innerHTML = `<span>${esc(chip.label)}</span><button type="button" aria-label="Filtreyi kaldır">&times;</button>`;
    el.querySelector('button').addEventListener('click', () => {
      chip.action();
      state.query.page = 0;
      renderBrandStrip();
      renderAllFacets();
      loadCatalog();
    });
    dom.activeChips.appendChild(el);
  });
}

async function loadCatalog() {
  renderActiveChips();
  dom.carList.innerHTML = '<div class="state-box"><p>Araçlar yükleniyor...</p></div>';
  try {
    const page = await searchCars(state.query);
    state.lastSearchPage = page;
    page.content.forEach((car) => state.compareCache.set(car.id, car));

    dom.resultCount.textContent = `${new Intl.NumberFormat('tr-TR').format(page.totalElements)} araç listeleniyor`;
    renderCarList(page.content);
    renderPagination(page);
    renderCompareTray();
  } catch (err) {
    dom.resultCount.textContent = 'Sonuç alınamadı';
    dom.carList.innerHTML = `<div class="state-box"><h3>Liste yüklenemedi</h3><p>${esc(err.message)}</p></div>`;
    dom.paginationBar.innerHTML = '';
  }
}

function renderCarList(cars) {
  dom.carList.classList.toggle('is-list', state.layout === 'list');
  if (!cars.length) {
    dom.carList.innerHTML = `
      <div class="state-box">
        <h3>Kriterlere uygun araç bulunamadı</h3>
        <p>Filtreleri gevşeterek veya tüm seçimleri temizleyerek tekrar arayabilirsiniz.</p>
        <button type="button" class="btn-outline" id="emptyResetBtn">Filtreleri Temizle</button>
      </div>`;
    const btn = document.getElementById('emptyResetBtn');
    if (btn) btn.addEventListener('click', resetAllFilters);
    return;
  }

  dom.carList.innerHTML = cars.map((car) => {
    const selected = state.compareIds.includes(car.id);
    const isEv = car.fuelType === 'Elektrik';
    const effLabel = isEv ? 'WLTP Menzil' : (car.wltpRangeKm ? 'Elektrik Menzili' : 'Karma Tüketim');
    const effValue = isEv
      ? formatNumber(car.wltpRangeKm, 'km')
      : (car.fuelConsumption != null ? `${formatNumber(car.fuelConsumption)} L/100km` : '-');

    return `
      <article class="car-card" data-car-id="${car.id}">
        <div class="car-media" data-open-car="${car.id}">
          <img src="${esc(car.imageUrl)}" alt="${esc(car.brand)} ${esc(car.model)}" loading="lazy">
          <span class="card-tag-fuel ${isEv ? 'is-ev' : ''}">${esc(car.fuelType)}</span>
          <span class="card-tag-year">${esc(car.modelYear)}</span>
        </div>
        <div class="car-body">
          <div class="car-list-info">
            <div class="car-brand-row">
              <span class="car-brand">${esc(car.brand)}</span>
              <span class="car-bodytype">${esc(car.bodyType)}</span>
            </div>
            <h2 class="car-title" data-open-car="${car.id}">${esc(car.model)}</h2>
            <p class="car-trim" title="${esc(car.trimName)}">${esc(car.trimName)}</p>
          </div>

          <div class="car-specs">
            <div class="spec-cell">
              <span class="spec-label">Motor Gücü</span>
              <span class="spec-val">${formatNumber(car.horsepower, 'HP')}</span>
            </div>
            <div class="spec-cell">
              <span class="spec-label">Şanzıman</span>
              <span class="spec-val">${esc(car.transmission)}</span>
            </div>
            <div class="spec-cell">
              <span class="spec-label">${effLabel}</span>
              <span class="spec-val">${effValue}</span>
            </div>
            <div class="spec-cell">
              <span class="spec-label">Bagaj</span>
              <span class="spec-val">${formatNumber(car.luggageLiters, 'L')}</span>
            </div>
          </div>

          <div class="car-footer">
            <div class="price-block">
              <span class="price-kicker">En düşük referans</span>
              <span class="price-main">${formatPrice(car.minPrice)}</span>
              <span class="price-offers">${car.offerCount} fiyat kaynağı</span>
            </div>
            <button
              type="button"
              class="compare-toggle-btn ${selected ? 'is-selected' : ''}"
              data-toggle-compare="${car.id}">
              ${selected ? 'Seçildi' : 'Karşılaştır'}
            </button>
          </div>
        </div>
      </article>`;
  }).join('');
}

function renderPagination(page) {
  if (page.totalPages <= 1) {
    dom.paginationBar.innerHTML = '';
    return;
  }
  const current = page.number;
  const total = page.totalPages;
  const buttons = [];

  buttons.push(`<button type="button" class="page-btn" data-page="${current - 1}" ${current === 0 ? 'disabled' : ''}>Önceki</button>`);

  const start = Math.max(0, current - 2);
  const end = Math.min(total - 1, current + 2);
  if (start > 0) {
    buttons.push(`<button type="button" class="page-btn" data-page="0">1</button>`);
    if (start > 1) buttons.push('<span class="muted-note">...</span>');
  }
  for (let i = start; i <= end; i++) {
    buttons.push(`<button type="button" class="page-btn ${i === current ? 'is-active' : ''}" data-page="${i}">${i + 1}</button>`);
  }
  if (end < total - 1) {
    if (end < total - 2) buttons.push('<span class="muted-note">...</span>');
    buttons.push(`<button type="button" class="page-btn" data-page="${total - 1}">${total}</button>`);
  }

  buttons.push(`<button type="button" class="page-btn" data-page="${current + 1}" ${current >= total - 1 ? 'disabled' : ''}>Sonraki</button>`);
  dom.paginationBar.innerHTML = buttons.join('');
}

function toggleCompareId(id) {
  const numId = Number(id);
  const exists = state.compareIds.includes(numId);
  if (exists) {
    state.compareIds = state.compareIds.filter((x) => x !== numId);
  } else {
    if (state.compareIds.length >= 4) {
      alert('En fazla 4 aracı aynı anda karşılaştırabilirsiniz.');
      return;
    }
    state.compareIds.push(numId);
  }
  saveCompareIds();
  syncCompareButtons();
  renderCompareTray();
  if (state.view === 'compare') {
    loadComparisonView();
  }
}

function syncCompareButtons() {
  document.querySelectorAll('[data-toggle-compare]').forEach((btn) => {
    const id = Number(btn.dataset.toggleCompare);
    const active = state.compareIds.includes(id);
    btn.classList.toggle('is-selected', active);
    btn.textContent = active ? 'Seçildi' : 'Karşılaştır';
  });

  const count = state.compareIds.length;
  dom.navCompareCount.hidden = count === 0;
  dom.navCompareCount.textContent = String(count);
  dom.mNavCompareCount.hidden = count === 0;
  dom.mNavCompareCount.textContent = String(count);
}

async function ensureCompareCache() {
  const missing = state.compareIds.filter((id) => !state.compareCache.has(id));
  if (!missing.length) return;
  try {
    const res = await fetchComparison(missing);
    res.cars.forEach((c) => state.compareCache.set(c.id, c));
  } catch (_) {
    // ignore cache warmup failure
  }
}

async function renderCompareTray() {
  syncCompareButtons();
  const showTray = state.view === 'catalog' && state.compareIds.length > 0;
  dom.compareTray.hidden = !showTray;
  if (!showTray) return;

  await ensureCompareCache();

  const slots = [];
  for (let i = 0; i < 4; i++) {
    const id = state.compareIds[i];
    const car = id ? state.compareCache.get(id) : null;
    if (car) {
      slots.push(`
        <div class="tray-slot">
          <img src="${esc(car.imageUrl)}" alt="${esc(car.brand)} ${esc(car.model)}">
          <span class="tray-slot-name">${esc(car.brand)} ${esc(car.model)}</span>
          <button type="button" class="tray-slot-remove" data-remove-tray="${car.id}" aria-label="Kaldır">&times;</button>
        </div>`);
    } else {
      slots.push('<div class="tray-slot is-empty">+ Araç seçin</div>');
    }
  }
  dom.traySlots.innerHTML = slots.join('');
  dom.trayOpenCompareBtn.textContent = `Karşılaştır (${state.compareIds.length})`;
  dom.trayOpenCompareBtn.disabled = state.compareIds.length < 2;
}

async function openCarDetail(idOrSlug, isSlug = false) {
  dom.detailModal.hidden = false;
  document.body.style.overflow = 'hidden';
  dom.detailBrandMeta.textContent = 'Yükleniyor...';
  dom.detailTitle.textContent = '';
  dom.detailBody.innerHTML = '<p class="muted-note">Araç bilgileri getiriliyor...</p>';

  try {
    const car = isSlug ? await fetchCarBySlug(idOrSlug) : await fetchCarDetail(idOrSlug);
    state.compareCache.set(car.id, car);
    renderCarDetail(car);
  } catch (err) {
    dom.detailBrandMeta.textContent = 'Hata';
    dom.detailTitle.textContent = 'Araç bulunamadı';
    dom.detailBody.innerHTML = `<p>${esc(err.message)}</p>`;
  }
}

function renderCarDetail(car) {
  dom.detailBrandMeta.textContent = `${car.brand} • ${car.modelYear} • ${car.segment} Segmenti • ${car.dataSource}`;
  dom.detailTitle.textContent = `${car.model} ${car.trimName}`;

  const selected = state.compareIds.includes(car.id);
  const sortedOffers = [...(car.offers || [])].sort((a, b) => Number(a.price) - Number(b.price));

  const offersHtml = sortedOffers.length
    ? sortedOffers.map((o, idx) => `
        <div class="offer-row ${idx === 0 ? 'is-cheapest' : ''}">
          <div>
            <div class="offer-source">${esc(o.sourceName)}</div>
            <div class="offer-type">${esc(o.offerType)}</div>
          </div>
          <div class="offer-right">
            ${idx === 0 ? '<span class="offer-badge">En Uygun</span>' : ''}
            <span class="offer-price">${formatPrice(o.price)}</span>
            ${o.sourceUrl ? `<a class="offer-link" href="${esc(o.sourceUrl)}" target="_blank" rel="noopener">Resmi Site</a>` : ''}
          </div>
        </div>`).join('')
    : '<div class="offer-row"><span class="muted-note">Fiyat kaynağı kaydı bulunmuyor.</span></div>';

  const specs = [
    ['Yakıt Tipi', car.fuelType],
    ['Şanzıman', car.transmission],
    ['Çekiş', car.drivetrain],
    ['Motor Gücü', formatNumber(car.horsepower, 'HP')],
    ['Maks. Tork', formatNumber(car.torqueNm, 'Nm')],
    ['Motor Hacmi', car.engineCc ? `${formatNumber(car.engineCc)} cc` : 'Elektrikli'],
    ['0 - 100 km/s', formatNumber(car.zeroToHundred, 'sn')],
    ['Azami Hız', formatNumber(car.topSpeedKmh, 'km/s')],
    ['Karma Tüketim', car.fuelConsumption != null ? `${formatNumber(car.fuelConsumption)} L/100km` : '-'],
    ['Elektrik Tüketimi', car.electricConsumption != null ? `${formatNumber(car.electricConsumption)} kWh/100km` : '-'],
    ['WLTP Menzil', formatNumber(car.wltpRangeKm, 'km')],
    ['Batarya', formatNumber(car.batteryKwh, 'kWh')],
    ['CO2 Salımı', car.co2Gkm != null ? `${car.co2Gkm} g/km` : '-'],
    ['Bagaj Hacmi', formatNumber(car.luggageLiters, 'L')],
    ['Boyutlar (U/G/Y)', car.lengthMm ? `${car.lengthMm} / ${car.widthMm} / ${car.heightMm} mm` : '-'],
    ['Boş Ağırlık', formatNumber(car.weightKg, 'kg')],
    ['Euro NCAP', car.ncapStars ? `${car.ncapStars} / 5 Yıldız` : '-'],
    ['Kasa Tipi', car.bodyType]
  ];

  const similarHtml = (car.similar || []).length
    ? car.similar.map((sim) => `
        <div class="similar-card">
          <img src="${esc(sim.imageUrl)}" alt="${esc(sim.brand)} ${esc(sim.model)}" loading="lazy">
          <div class="similar-info">
            <div class="similar-title">${esc(sim.brand)} ${esc(sim.model)}</div>
            <div class="similar-sub">${formatPrice(sim.minPrice)} • ${sim.horsepower} HP • ${esc(sim.fuelType)}</div>
          </div>
          <button type="button" class="btn-outline" data-quick-vs="${car.id}:${sim.id}">Karşılaştır</button>
        </div>`).join('')
    : '<p class="muted-note">Benzer segmentte başka kayıt bulunamadı.</p>';

  dom.detailBody.innerHTML = `
    <div class="detail-top">
      <img class="detail-photo" src="${esc(car.imageUrl)}" alt="${esc(car.brand)} ${esc(car.model)}">
      <div>
        <div class="detail-meta-tags">
          <span class="meta-tag">${esc(car.bodyType)}</span>
          <span class="meta-tag">${esc(car.fuelType)}</span>
          <span class="meta-tag">${esc(car.transmission)}</span>
          <span class="meta-tag">${esc(car.drivetrain)}</span>
        </div>
        <div class="detail-price-box">
          <div class="detail-price-row">
            <span class="price-kicker">En düşük referans fiyat</span>
            <span class="price-offers">${sortedOffers.length} kaynak</span>
          </div>
          <div class="detail-price-big">${formatPrice(car.minPrice)}</div>
          <div class="detail-price-avg">Ortalama piyasa referansı: ${formatPrice(car.avgPrice)}</div>
        </div>
        <div class="detail-actions">
          <button type="button" class="${selected ? 'btn-slate' : 'btn-primary'}" id="detailCompareToggle" data-id="${car.id}">
            ${selected ? 'Karşılaştırmadan Çıkar' : 'Karşılaştırmaya Ekle'}
          </button>
          <button type="button" class="btn-outline" id="detailFilterBrand" data-brand="${esc(car.brand)}">
            Tüm ${esc(car.brand)} Modelleri
          </button>
        </div>
      </div>
    </div>

    <h3 class="detail-section-title">Referans Fiyat Kaynakları</h3>
    <div class="offers-list">${offersHtml}</div>

    <h3 class="detail-section-title">Teknik Özellikler</h3>
    <div class="spec-grid-detail">
      ${specs.map(([k, v]) => `<div class="spec-box"><span class="spec-box-k">${k}</span><span class="spec-box-v">${esc(v)}</span></div>`).join('')}
    </div>

    <h3 class="detail-section-title">Benzer Araçlarla Kıyasla</h3>
    <div class="similar-grid">${similarHtml}</div>
  `;

  document.getElementById('detailCompareToggle').addEventListener('click', (e) => {
    toggleCompareId(Number(e.currentTarget.dataset.id));
    renderCarDetail(car);
  });

  document.getElementById('detailFilterBrand').addEventListener('click', (e) => {
    const brand = e.currentTarget.dataset.brand;
    closeDetailModal();
    state.query.brand = [brand];
    state.query.page = 0;
    setView('catalog');
    renderBrandStrip();
    renderAllFacets();
    loadCatalog();
  });

  dom.detailBody.querySelectorAll('[data-quick-vs]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [idA, idB] = btn.dataset.quickVs.split(':').map(Number);
      state.compareIds = [idA, idB];
      saveCompareIds();
      closeDetailModal();
      setView('compare');
    });
  });
}

function closeDetailModal() {
  dom.detailModal.hidden = true;
  document.body.style.overflow = '';
}

async function loadComparisonView() {
  const remaining = Math.max(0, 4 - state.compareIds.length);
  dom.compareSlotHint.textContent = remaining > 0
    ? `${state.compareIds.length}/4 araç seçili (${remaining} araç daha ekleyebilirsiniz)`
    : '4/4 araç seçili (maksimum kapasite)';
  dom.compareAddSearch.disabled = remaining === 0;

  if (state.compareIds.length === 0) {
    renderPopularCompares();
    return;
  }

  dom.compareContent.innerHTML = '<div class="state-box"><p>Karşılaştırma tablosu hazırlanıyor...</p></div>';
  try {
    const data = await fetchComparison(state.compareIds);
    data.cars.forEach((c) => state.compareCache.set(c.id, c));
    if (!data.cars.length) {
      state.compareIds = [];
      saveCompareIds();
      renderPopularCompares();
      return;
    }
    renderCompareMatrix(data);
  } catch (err) {
    dom.compareContent.innerHTML = `<div class="state-box"><h3>Karşılaştırma yüklenemedi</h3><p>${esc(err.message)}</p></div>`;
  }
}

function renderPopularCompares() {
  dom.compareContent.innerHTML = `
    <div class="state-box">
      <h3>Henüz karşılaştırmak için araç seçmediniz</h3>
      <p>Yukarıdaki arama kutusundan araç ekleyebilir veya katalogdan "Karşılaştır" butonunu kullanabilirsiniz.</p>
      <button type="button" class="btn-primary" id="goCatalogFromCompare">Araç Kataloğuna Git</button>
    </div>
    <h2 class="detail-section-title" style="margin-top:24px;">Hazır Karşılaştırmalar</h2>
    <div class="preset-compare-grid">
      ${POPULAR_COMPARES.map((p, idx) => `
        <div class="preset-compare-card">
          <div>
            <h3>${esc(p.title)}</h3>
            <p>${esc(p.desc)}</p>
          </div>
          <button type="button" class="btn-outline" data-preset-compare="${idx}">Karşılaştır</button>
        </div>`).join('')}
    </div>`;

  document.getElementById('goCatalogFromCompare')?.addEventListener('click', () => setView('catalog'));
  dom.compareContent.querySelectorAll('[data-preset-compare]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const preset = POPULAR_COMPARES[Number(btn.dataset.presetCompare)];
      btn.disabled = true;
      btn.textContent = 'Yükleniyor...';
      try {
        const fetched = await Promise.all(preset.slugs.map((s) => fetchCarBySlug(s).catch(() => null)));
        const ids = fetched.filter(Boolean).map((c) => {
          state.compareCache.set(c.id, c);
          return c.id;
        });
        if (ids.length >= 2) {
          state.compareIds = ids;
          saveCompareIds();
          syncCompareButtons();
          history.replaceState(null, '', `#compare=${ids.join(',')}`);
          loadComparisonView();
        }
      } finally {
        btn.disabled = false;
        btn.textContent = 'Karşılaştır';
      }
    });
  });
}

function renderCompareMatrix(data) {
  const { cars, bestByMetric } = data;
  const colSpan = cars.length + 1;

  const groups = [
    {
      title: 'Fiyat ve Kaynaklar',
      rows: [
        { key: 'minPrice', label: 'En Düşük Fiyat', get: (c) => formatPrice(c.minPrice) },
        { key: 'avgPrice', label: 'Ortalama Referans', get: (c) => formatPrice(c.avgPrice) },
        { key: 'offerCount', label: 'Fiyat Kaynağı', get: (c) => `${(c.offers || []).length} kaynak` },
        { key: 'dataSource', label: 'Veri Kaynağı', get: (c) => c.dataSource }
      ]
    },
    {
      title: 'Motor ve Performans',
      rows: [
        { key: 'fuelType', label: 'Yakıt Tipi', get: (c) => c.fuelType },
        { key: 'engineCc', label: 'Motor Hacmi', get: (c) => c.engineCc ? `${formatNumber(c.engineCc)} cc` : 'Elektrikli' },
        { key: 'cylinders', label: 'Silindir', get: (c) => c.cylinders ? `${c.cylinders} silindir` : '-' },
        { key: 'horsepower', label: 'Motor Gücü', get: (c) => formatNumber(c.horsepower, 'HP') },
        { key: 'torqueNm', label: 'Maks. Tork', get: (c) => formatNumber(c.torqueNm, 'Nm') },
        { key: 'zeroToHundred', label: '0 - 100 km/s', get: (c) => formatNumber(c.zeroToHundred, 'sn') },
        { key: 'topSpeedKmh', label: 'Azami Hız', get: (c) => formatNumber(c.topSpeedKmh, 'km/s') },
        { key: 'transmission', label: 'Şanzıman', get: (c) => c.transmission },
        { key: 'drivetrain', label: 'Çekiş Sistemi', get: (c) => c.drivetrain }
      ]
    },
    {
      title: 'Tüketim, Menzil ve Emisyon',
      rows: [
        { key: 'fuelConsumption', label: 'Karma Yakıt Tüketimi', get: (c) => c.fuelConsumption != null ? `${formatNumber(c.fuelConsumption)} L/100km` : '-' },
        { key: 'electricConsumption', label: 'Elektrik Tüketimi', get: (c) => c.electricConsumption != null ? `${formatNumber(c.electricConsumption)} kWh/100km` : '-' },
        { key: 'wltpRangeKm', label: 'WLTP Menzil', get: (c) => formatNumber(c.wltpRangeKm, 'km') },
        { key: 'batteryKwh', label: 'Batarya Kapasitesi', get: (c) => formatNumber(c.batteryKwh, 'kWh') },
        { key: 'co2Gkm', label: 'CO2 Emisyonu', get: (c) => c.co2Gkm != null ? `${c.co2Gkm} g/km` : '-' }
      ]
    },
    {
      title: 'Boyutlar ve Güvenlik',
      rows: [
        { key: 'bodyType', label: 'Kasa Tipi', get: (c) => c.bodyType },
        { key: 'segment', label: 'Segment', get: (c) => `${c.segment} Segmenti` },
        { key: 'luggageLiters', label: 'Bagaj Hacmi', get: (c) => formatNumber(c.luggageLiters, 'L') },
        { key: 'lengthMm', label: 'Uzunluk', get: (c) => formatNumber(c.lengthMm, 'mm') },
        { key: 'widthMm', label: 'Genişlik', get: (c) => formatNumber(c.widthMm, 'mm') },
        { key: 'heightMm', label: 'Yükseklik', get: (c) => formatNumber(c.heightMm, 'mm') },
        { key: 'weightKg', label: 'Boş Ağırlık', get: (c) => formatNumber(c.weightKg, 'kg') },
        { key: 'ncapStars', label: 'Euro NCAP', get: (c) => c.ncapStars ? `${c.ncapStars} / 5 Yıldız` : '-' }
      ]
    }
  ];

  const headerCells = cars.map((car) => `
    <th class="compare-head-cell">
      <img class="compare-head-img" src="${esc(car.imageUrl)}" alt="${esc(car.brand)} ${esc(car.model)}">
      <div class="compare-head-brand">${esc(car.brand)} • ${esc(car.modelYear)}</div>
      <div class="compare-head-model">${esc(car.model)}</div>
      <div class="compare-head-trim">${esc(car.trimName)}</div>
      <div class="compare-head-price">${formatPrice(car.minPrice)}</div>
      <div class="compare-head-actions">
        <button type="button" class="btn-outline" data-open-car="${car.id}">Detay</button>
        <button type="button" class="btn-outline" data-remove-compare="${car.id}">Kaldır</button>
      </div>
    </th>`).join('');

  let bodyRows = '';
  groups.forEach((group) => {
    const visibleRows = group.rows.filter((row) => {
      if (!state.onlyDiff || cars.length < 2) return true;
      const vals = new Set(cars.map((c) => row.get(c)));
      return vals.size > 1;
    });
    if (!visibleRows.length) return;

    bodyRows += `<tr class="group-row"><td colspan="${colSpan}">${esc(group.title)}</td></tr>`;
    visibleRows.forEach((row) => {
      const winnerId = bestByMetric ? bestByMetric[row.key] : null;
      const cells = cars.map((car) => {
        const isBest = winnerId != null && Number(winnerId) === Number(car.id);
        return `<td class="compare-val ${isBest ? 'is-best' : ''}">${esc(row.get(car))}</td>`;
      }).join('');
      bodyRows += `<tr><th class="metric-col">${esc(row.label)}</th>${cells}</tr>`;
    });
  });

  const hintHtml = cars.length === 1
    ? '<p class="muted-note" style="margin-bottom:10px;">En iyi değer vurgularını görmek için yukarıdan en az 1 araç daha ekleyin.</p>'
    : '<p class="muted-note" style="margin-bottom:10px;">Yeşil vurgulanan hücreler ilgili satırda öne çıkan değeri (en düşük fiyat/tüketim veya en yüksek güç/menzil/bagaj) gösterir.</p>';

  dom.compareContent.innerHTML = `
    ${hintHtml}
    <div class="compare-table-wrap">
      <table class="compare-table">
        <thead>
          <tr>
            <th class="metric-col">Özellik</th>
            ${headerCells}
          </tr>
        </thead>
        <tbody>${bodyRows}</tbody>
      </table>
    </div>`;

  dom.compareContent.querySelectorAll('[data-open-car]').forEach((btn) => {
    btn.addEventListener('click', () => openCarDetail(Number(btn.dataset.openCar)));
  });
  dom.compareContent.querySelectorAll('[data-remove-compare]').forEach((btn) => {
    btn.addEventListener('click', () => toggleCompareId(Number(btn.dataset.removeCompare)));
  });
}

async function loadMarketStatus() {
  try {
    const status = await fetchMarketStatus();
    dom.kpiTotalCars.textContent = new Intl.NumberFormat('tr-TR').format(status.totalCars);
    dom.kpiTotalBrands.textContent = new Intl.NumberFormat('tr-TR').format(status.totalBrands);
    dom.kpiTotalOffers.textContent = new Intl.NumberFormat('tr-TR').format(status.totalOffers);
    dom.kpiLastSync.textContent = status.recentSyncs.length ? formatDate(status.recentSyncs[0].ranAt) : '-';

    dom.syncLogBody.innerHTML = status.recentSyncs.map((item) => `
      <tr>
        <td>${esc(item.provider)}</td>
        <td>${esc(item.queryLabel)}</td>
        <td>${item.fetchedCount}</td>
        <td>${item.savedCount}</td>
        <td><span class="status-tag ${item.status === 'OK' ? 'is-ok' : 'is-err'}">${esc(item.status)}</span></td>
        <td>${esc(item.message)}</td>
        <td>${formatDate(item.ranAt)}</td>
      </tr>`).join('') || '<tr><td colspan="7" class="muted-note">Kayıt bulunmuyor.</td></tr>';
  } catch (err) {
    dom.syncLogBody.innerHTML = `<tr><td colspan="7">${esc(err.message)}</td></tr>`;
  }
}

function resetAllFilters() {
  state.query = {
    ...state.query,
    q: '',
    brand: [],
    bodyType: [],
    fuelType: [],
    transmission: [],
    drivetrain: [],
    minPrice: '',
    maxPrice: '',
    minHp: '',
    minYear: '',
    maxYear: '',
    page: 0
  };
  dom.globalSearch.value = '';
  dom.searchClearBtn.hidden = true;
  dom.brandFacetSearch.value = '';
  dom.filterMinPrice.value = '';
  dom.filterMaxPrice.value = '';
  dom.filterMinYear.value = '';
  dom.filterMaxYear.value = '';
  dom.filterMinHp.value = '';
  renderBrandStrip();
  renderAllFacets();
  loadCatalog();
}

function renderSuggestList(container, items, onPick) {
  if (!items.length) {
    container.hidden = true;
    container.innerHTML = '';
    return;
  }
  container.hidden = false;
  container.innerHTML = items.map((car) => `
    <button type="button" class="suggest-item" data-pick-id="${car.id}">
      <img class="suggest-thumb" src="${esc(car.imageUrl)}" alt="${esc(car.brand)} ${esc(car.model)}">
      <span class="suggest-main">
        <div class="suggest-title">${esc(car.brand)} ${esc(car.model)}</div>
        <div class="suggest-sub">${esc(car.trimName)} • ${esc(car.modelYear)} • ${esc(car.fuelType)}</div>
      </span>
      <span class="suggest-price">${formatPrice(car.minPrice)}</span>
    </button>`).join('');

  container.querySelectorAll('[data-pick-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = Number(btn.dataset.pickId);
      const picked = items.find((x) => x.id === id);
      if (picked) state.compareCache.set(picked.id, picked);
      container.hidden = true;
      onPick(id);
    });
  });
}

function bindEvents() {
  document.getElementById('logoHome').addEventListener('click', (e) => {
    e.preventDefault();
    setView('catalog');
  });

  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => setView(btn.dataset.view));
  });

  document.getElementById('mobileFilterNavBtn').addEventListener('click', () => {
    if (state.view !== 'catalog') setView('catalog');
    toggleDrawer(true);
  });
  document.getElementById('openFilterDrawer').addEventListener('click', () => toggleDrawer(true));
  document.getElementById('closeFilterDrawer').addEventListener('click', () => toggleDrawer(false));
  dom.drawerBackdrop.addEventListener('click', () => toggleDrawer(false));

  dom.brandStrip.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-strip-brand]');
    if (!chip) return;
    const brand = chip.dataset.stripBrand;
    state.query.brand = brand ? [brand] : [];
    state.query.page = 0;
    renderBrandStrip();
    renderAllFacets();
    loadCatalog();
  });

  dom.brandFacetSearch.addEventListener('input', () => {
    if (state.filtersData) {
      renderFacetGroup(dom.facetBrands, state.filtersData.brands, 'brand', dom.brandFacetSearch.value);
    }
  });

  dom.filterSidebar.addEventListener('change', (e) => {
    const cb = e.target.closest('input[type="checkbox"][data-facet]');
    if (!cb) return;
    const field = cb.dataset.facet;
    const val = cb.value;
    if (cb.checked) {
      if (!state.query[field].includes(val)) state.query[field].push(val);
    } else {
      state.query[field] = state.query[field].filter((x) => x !== val);
    }
    state.query.page = 0;
    if (field === 'brand') renderBrandStrip();
    loadCatalog();
  });

  const onRangeChange = debounce(() => {
    state.query.minPrice = dom.filterMinPrice.value.trim();
    state.query.maxPrice = dom.filterMaxPrice.value.trim();
    state.query.minYear = dom.filterMinYear.value.trim();
    state.query.maxYear = dom.filterMaxYear.value.trim();
    state.query.page = 0;
    loadCatalog();
  }, 350);

  [dom.filterMinPrice, dom.filterMaxPrice, dom.filterMinYear, dom.filterMaxYear].forEach((el) => {
    el.addEventListener('input', onRangeChange);
  });

  dom.filterMinHp.addEventListener('change', () => {
    state.query.minHp = dom.filterMinHp.value;
    state.query.page = 0;
    loadCatalog();
  });

  document.getElementById('pricePresets').addEventListener('click', (e) => {
    const btn = e.target.closest('.preset-btn');
    if (!btn) return;
    dom.filterMinPrice.value = btn.dataset.min;
    dom.filterMaxPrice.value = btn.dataset.max;
    state.query.minPrice = btn.dataset.min;
    state.query.maxPrice = btn.dataset.max;
    state.query.page = 0;
    loadCatalog();
  });

  document.getElementById('resetFiltersBtn').addEventListener('click', resetAllFilters);

  dom.sortSelect.addEventListener('change', () => {
    state.query.sort = dom.sortSelect.value;
    state.query.page = 0;
    loadCatalog();
  });

  document.querySelectorAll('.view-btn').forEach((btn) => {
    btn.addEventListener('click', () => setLayout(btn.dataset.layout));
  });

  dom.carList.addEventListener('click', (e) => {
    const compareBtn = e.target.closest('[data-toggle-compare]');
    if (compareBtn) {
      toggleCompareId(Number(compareBtn.dataset.toggleCompare));
      return;
    }
    const openEl = e.target.closest('[data-open-car]');
    if (openEl) {
      openCarDetail(Number(openEl.dataset.openCar));
    }
  });

  dom.paginationBar.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-page]');
    if (!btn || btn.disabled) return;
    state.query.page = Number(btn.dataset.page);
    loadCatalog();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  // Global search & live autocomplete
  const runGlobalSuggest = debounce(async () => {
    const q = dom.globalSearch.value.trim();
    if (q.length < 2) {
      dom.suggestMenu.hidden = true;
      return;
    }
    try {
      const items = await suggestCars(q);
      renderSuggestList(dom.suggestMenu, items, (id) => openCarDetail(id));
    } catch (_) {
      dom.suggestMenu.hidden = true;
    }
  }, 220);

  const runGlobalFilter = debounce(() => {
    const q = dom.globalSearch.value.trim();
    if (state.view !== 'catalog' && q.length >= 2) {
      setView('catalog');
    }
    state.query.q = q;
    state.query.page = 0;
    loadCatalog();
  }, 360);

  dom.globalSearch.addEventListener('input', () => {
    dom.searchClearBtn.hidden = dom.globalSearch.value.length === 0;
    runGlobalSuggest();
    runGlobalFilter();
  });

  dom.globalSearch.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      dom.suggestMenu.hidden = true;
      state.query.q = dom.globalSearch.value.trim();
      state.query.page = 0;
      if (state.view !== 'catalog') setView('catalog');
      loadCatalog();
    } else if (e.key === 'Escape') {
      dom.suggestMenu.hidden = true;
    }
  });

  dom.searchClearBtn.addEventListener('click', () => {
    dom.globalSearch.value = '';
    dom.searchClearBtn.hidden = true;
    dom.suggestMenu.hidden = true;
    state.query.q = '';
    state.query.page = 0;
    loadCatalog();
  });

  // Compare add autocomplete
  const runCompareSuggest = debounce(async () => {
    const q = dom.compareAddSearch.value.trim();
    if (q.length < 2) {
      dom.compareAddMenu.hidden = true;
      return;
    }
    try {
      const items = await suggestCars(q);
      renderSuggestList(dom.compareAddMenu, items, (id) => {
        dom.compareAddSearch.value = '';
        if (!state.compareIds.includes(id)) {
          toggleCompareId(id);
        }
      });
    } catch (_) {
      dom.compareAddMenu.hidden = true;
    }
  }, 220);

  dom.compareAddSearch.addEventListener('input', runCompareSuggest);

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.header-search')) dom.suggestMenu.hidden = true;
    if (!e.target.closest('.compare-add-wrap')) dom.compareAddMenu.hidden = true;
  });

  // Compare tray & view buttons
  dom.traySlots.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-tray]');
    if (btn) toggleCompareId(Number(btn.dataset.removeTray));
  });

  document.getElementById('trayClearBtn').addEventListener('click', () => {
    state.compareIds = [];
    saveCompareIds();
    syncCompareButtons();
    renderCompareTray();
  });

  dom.trayOpenCompareBtn.addEventListener('click', () => setView('compare'));
  document.getElementById('compareBackBtn').addEventListener('click', () => setView('catalog'));
  document.getElementById('compareClearBtn').addEventListener('click', () => {
    state.compareIds = [];
    saveCompareIds();
    syncCompareButtons();
    loadComparisonView();
  });

  dom.onlyDiffToggle.addEventListener('change', () => {
    state.onlyDiff = dom.onlyDiffToggle.checked;
    loadComparisonView();
  });

  // Modal close
  document.getElementById('closeDetailModal').addEventListener('click', closeDetailModal);
  dom.detailModal.addEventListener('click', (e) => {
    if (e.target === dom.detailModal) closeDetailModal();
  });

  const phoneModal = document.getElementById('phoneModal');
  const closePhoneModal = () => {
    phoneModal.hidden = true;
    document.body.style.overflow = '';
  };

  async function openPhoneModal() {
    phoneModal.hidden = false;
    document.body.style.overflow = 'hidden';
    const urlInput = document.getElementById('phoneAccessUrl');
    const qrBox = document.getElementById('phoneQrBox');
    urlInput.value = window.location.origin;
    qrBox.innerHTML = '<span class="muted-note">Yükleniyor...</span>';
    try {
      const info = await fetchAccessInfo();
      const targetUrl = (info && info.recommendedPhoneUrl) || window.location.origin;
      urlInput.value = targetUrl;
      qrBox.innerHTML = renderQrSvg(targetUrl, 176);
    } catch (_) {
      const fallback = window.location.origin;
      urlInput.value = fallback;
      qrBox.innerHTML = renderQrSvg(fallback, 176);
    }
  }

  document.getElementById('openPhoneModalBtn')?.addEventListener('click', openPhoneModal);
  document.getElementById('footerPhoneBtn')?.addEventListener('click', openPhoneModal);
  document.getElementById('closePhoneModal')?.addEventListener('click', closePhoneModal);
  phoneModal?.addEventListener('click', (e) => {
    if (e.target === phoneModal) closePhoneModal();
  });

  document.getElementById('copyPhoneUrlBtn')?.addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const val = document.getElementById('phoneAccessUrl').value;
    try {
      await navigator.clipboard.writeText(val);
      btn.textContent = 'Kopyalandı';
      setTimeout(() => { btn.textContent = 'Kopyala'; }, 1600);
    } catch (_) {
      document.getElementById('phoneAccessUrl').select();
    }
  });

  const pwaInstallBtn = document.getElementById('pwaInstallBtn');
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    if (pwaInstallBtn) pwaInstallBtn.hidden = false;
  });

  pwaInstallBtn?.addEventListener('click', async () => {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    pwaInstallBtn.hidden = true;
  });

  document.getElementById('exportCsvBtn')?.addEventListener('click', () => exportCsvFile());
  document.getElementById('footerCsvBtn')?.addEventListener('click', () => exportCsvFile());

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!dom.detailModal.hidden) closeDetailModal();
      if (phoneModal && !phoneModal.hidden) closePhoneModal();
    }
  });

  const serverUrlInput = document.getElementById('serverUrlInput');
  const serverConfigFeedback = document.getElementById('serverConfigFeedback');
  if (serverUrlInput) {
    serverUrlInput.value = getServerBase();
  }

  document.getElementById('serverConfigForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = serverUrlInput.value.trim();
    setServerBase(url);
    serverConfigFeedback.hidden = false;
    serverConfigFeedback.className = 'sync-feedback is-ok';
    serverConfigFeedback.textContent = url
      ? `Sunucu adresi kaydedildi (${url}). Katalog yenileniyor...`
      : 'Varsayılan moda dönüldü. Katalog yenileniyor...';
    try {
      await initFilters();
      await loadCatalog();
      await loadMarketStatus();
    } catch (err) {
      serverConfigFeedback.className = 'sync-feedback is-err';
      serverConfigFeedback.textContent = `Sunucuya ulaşılamadı: ${err.message}`;
    }
  });

  document.getElementById('resetServerUrlBtn')?.addEventListener('click', async () => {
    setServerBase('');
    if (serverUrlInput) serverUrlInput.value = '';
    serverConfigFeedback.hidden = false;
    serverConfigFeedback.className = 'sync-feedback is-ok';
    serverConfigFeedback.textContent = 'Varsayılan bağlantı moduna dönüldü.';
    await initFilters();
    await loadCatalog();
    await loadMarketStatus();
  });

  // Market sync form
  document.getElementById('refreshStatusBtn').addEventListener('click', loadMarketStatus);

  dom.syncForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const make = dom.syncMakeInput.value.trim();
    const limit = Number(dom.syncLimitSelect.value);
    dom.syncSubmitBtn.disabled = true;
    dom.syncSubmitBtn.textContent = 'Veri çekiliyor...';
    dom.syncFeedback.hidden = true;
    try {
      const res = await syncExternalMarket(make, limit);
      dom.syncFeedback.hidden = false;
      dom.syncFeedback.className = `sync-feedback ${res.status === 'OK' ? 'is-ok' : 'is-err'}`;
      dom.syncFeedback.textContent = `${res.query}: ${res.fetchedCount} kayıt tarandı, ${res.savedCount} yeni araç eklendi. (${res.message})`;
      await loadMarketStatus();
      await initFilters();
      await loadCatalog();
    } catch (err) {
      dom.syncFeedback.hidden = false;
      dom.syncFeedback.className = 'sync-feedback is-err';
      dom.syncFeedback.textContent = err.message;
    } finally {
      dom.syncSubmitBtn.disabled = false;
      dom.syncSubmitBtn.textContent = 'Veri Çek ve Kataloğa Ekle';
    }
  });

  dom.nhtsaForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const make = dom.nhtsaMakeInput.value.trim();
    if (!make) return;
    dom.nhtsaSubmitBtn.disabled = true;
    dom.nhtsaSubmitBtn.textContent = 'Sorgulanıyor...';
    dom.nhtsaResults.innerHTML = '<span class="muted-note">NHTSA vPIC API yanıtı bekleniyor...</span>';
    try {
      const models = await fetchNhtsaModels(make);
      if (!models.length) {
        dom.nhtsaResults.innerHTML = '<span class="muted-note">Bu marka için model kaydı bulunamadı.</span>';
      } else {
        dom.nhtsaResults.innerHTML = models.map((m) => `<button type="button" class="nhtsa-pill" data-nhtsa-q="${esc(make)} ${esc(m)}">${esc(m)}</button>`).join('');
      }
    } catch (err) {
      dom.nhtsaResults.innerHTML = `<span class="muted-note">${esc(err.message)}</span>`;
    } finally {
      dom.nhtsaSubmitBtn.disabled = false;
      dom.nhtsaSubmitBtn.textContent = 'Modelleri Getir';
    }
  });

  dom.nhtsaResults.addEventListener('click', (e) => {
    const pill = e.target.closest('[data-nhtsa-q]');
    if (!pill) return;
    const q = pill.dataset.nhtsaQ;
    dom.globalSearch.value = q;
    dom.searchClearBtn.hidden = false;
    state.query.q = q;
    state.query.page = 0;
    setView('catalog');
    loadCatalog();
  });
}

function handleInitialRoute() {
  const hash = window.location.hash || '';
  if (hash.startsWith('#compare=')) {
    const ids = hash.replace('#compare=', '').split(',').map(Number).filter((n) => n > 0).slice(0, 4);
    if (ids.length) {
      state.compareIds = ids;
      saveCompareIds();
    }
    setView('compare', false);
    return;
  }
  if (hash === '#compare') {
    setView('compare', false);
    return;
  }
  if (hash === '#sync') {
    setView('sync', false);
    return;
  }
  if (hash.startsWith('#car=')) {
    const slug = decodeURIComponent(hash.replace('#car=', ''));
    setView('catalog', false);
    openCarDetail(slug, true);
    return;
  }
  setView('catalog', false);
}

async function boot() {
  bindEvents();
  setLayout(state.layout);
  syncCompareButtons();

  if ('serviceWorker' in navigator && !isCapacitorApp()) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  try {
    await initFilters();
    await loadCatalog();
    handleInitialRoute();
  } catch (err) {
    dom.carList.innerHTML = `<div class="state-box"><h3>Sunucuya bağlanılamadı</h3><p>${esc(err.message)}</p></div>`;
  }
}

boot();
