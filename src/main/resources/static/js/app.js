import {
  exportCsvFile,
  fetchAccessInfo,
  fetchAllCarsSummary,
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

const STORAGE_COMPARE_KEY = 'rovark_compare_ids';
const STORAGE_FAV_KEY = 'rovark_favorite_ids';
const STORAGE_RECENT_KEY = 'rovark_recent_ids';
const STORAGE_LAYOUT_KEY = 'rovark_layout';
const STORAGE_THEME_KEY = 'rovark_theme';

let deferredInstallPrompt = null;

const state = {
  view: 'catalog',
  layout: localStorage.getItem(STORAGE_LAYOUT_KEY) || 'grid',
  theme: localStorage.getItem(STORAGE_THEME_KEY) || 'light',
  filtersData: null,
  allCars: null,
  onlyFavorites: false,
  activeQuick: '',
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
  compareIds: loadStoredIds(STORAGE_COMPARE_KEY, 4),
  favoriteIds: loadStoredIds(STORAGE_FAV_KEY, 50),
  recentIds: loadStoredIds(STORAGE_RECENT_KEY, 8),
  compareCache: new Map(),
  onlyDiff: false,
  finderTopIds: [],
  calcInitialized: false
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
  quickStrip: document.getElementById('quickStrip'),
  quickFavPill: document.getElementById('quickFavPill'),
  globalSearch: document.getElementById('globalSearch'),
  searchClearBtn: document.getElementById('searchClearBtn'),
  suggestMenu: document.getElementById('suggestMenu'),
  navCompareCount: document.getElementById('navCompareCount'),
  mNavCompareCount: document.getElementById('mNavCompareCount'),
  favFilterBtn: document.getElementById('favFilterBtn'),
  favCountBadge: document.getElementById('favCountBadge'),
  compareFavsBtn: document.getElementById('compareFavsBtn'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  themeIconMoon: document.getElementById('themeIconMoon'),
  themeIconSun: document.getElementById('themeIconSun'),

  viewCatalog: document.getElementById('viewCatalog'),
  viewCompare: document.getElementById('viewCompare'),
  viewFinder: document.getElementById('viewFinder'),
  viewCalc: document.getElementById('viewCalc'),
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
  recentWrap: document.getElementById('recentWrap'),
  recentStrip: document.getElementById('recentStrip'),

  compareTray: document.getElementById('compareTray'),
  traySlots: document.getElementById('traySlots'),
  trayOpenCompareBtn: document.getElementById('trayOpenCompareBtn'),

  onlyDiffToggle: document.getElementById('onlyDiffToggle'),
  compareAddSearch: document.getElementById('compareAddSearch'),
  compareAddMenu: document.getElementById('compareAddMenu'),
  compareSlotHint: document.getElementById('compareSlotHint'),
  compareCharts: document.getElementById('compareCharts'),
  compareContent: document.getElementById('compareContent'),

  finderBudget: document.getElementById('finderBudget'),
  finderUsage: document.getElementById('finderUsage'),
  finderBody: document.getElementById('finderBody'),
  finderTrans: document.getElementById('finderTrans'),
  finderSummaryNote: document.getElementById('finderSummaryNote'),
  finderCompareTop3Btn: document.getElementById('finderCompareTop3Btn'),
  finderResults: document.getElementById('finderResults'),

  loanCarSelect: document.getElementById('loanCarSelect'),
  loanPriceInput: document.getElementById('loanPriceInput'),
  loanDownPct: document.getElementById('loanDownPct'),
  loanTermSelect: document.getElementById('loanTermSelect'),
  loanRateInput: document.getElementById('loanRateInput'),
  loanTaxToggle: document.getElementById('loanTaxToggle'),
  loanDownVal: document.getElementById('loanDownVal'),
  loanPrincipalVal: document.getElementById('loanPrincipalVal'),
  loanMonthlyVal: document.getElementById('loanMonthlyVal'),
  loanTotalVal: document.getElementById('loanTotalVal'),
  loanExtraNote: document.getElementById('loanExtraNote'),

  fuelCarASelect: document.getElementById('fuelCarASelect'),
  fuelCarBSelect: document.getElementById('fuelCarBSelect'),
  annualKmInput: document.getElementById('annualKmInput'),
  homeChargePct: document.getElementById('homeChargePct'),
  priceGas: document.getElementById('priceGas'),
  priceDiesel: document.getElementById('priceDiesel'),
  priceLpg: document.getElementById('priceLpg'),
  priceHomeKwh: document.getElementById('priceHomeKwh'),
  priceDcKwh: document.getElementById('priceDcKwh'),
  fuelCompareOutput: document.getElementById('fuelCompareOutput'),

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

function loadStoredIds(key, limit) {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    if (Array.isArray(parsed)) {
      return parsed.map(Number).filter((n) => Number.isFinite(n) && n > 0).slice(0, limit);
    }
  } catch (_) {
    // ignore storage errors
  }
  return [];
}

function saveStoredIds(key, ids) {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch (_) {
    // ignore storage errors
  }
}

function applyTheme(theme) {
  state.theme = theme === 'dark' ? 'dark' : 'light';
  document.documentElement.dataset.theme = state.theme;
  const isDark = state.theme === 'dark';
  dom.themeIconMoon.toggleAttribute('hidden', isDark);
  dom.themeIconSun.toggleAttribute('hidden', !isDark);
  dom.themeIconMoon.style.display = isDark ? 'none' : 'block';
  dom.themeIconSun.style.display = isDark ? 'block' : 'none';
  try {
    localStorage.setItem(STORAGE_THEME_KEY, state.theme);
  } catch (_) {
    // ignore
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

async function ensureAllCars() {
  if (!state.allCars) {
    state.allCars = await fetchAllCarsSummary();
    state.allCars.forEach((c) => state.compareCache.set(c.id, c));
  }
  return state.allCars;
}

function setView(viewName, updateHash = true) {
  state.view = viewName;
  dom.viewCatalog.hidden = viewName !== 'catalog';
  dom.viewCompare.hidden = viewName !== 'compare';
  dom.viewFinder.hidden = viewName !== 'finder';
  dom.viewCalc.hidden = viewName !== 'calc';
  dom.viewSync.hidden = viewName !== 'sync';
  dom.brandStripWrap.hidden = viewName !== 'catalog';

  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.view === viewName);
  });

  renderCompareTray();

  if (updateHash) {
    if (viewName === 'compare' && state.compareIds.length) {
      history.replaceState(null, '', `#compare=${state.compareIds.join(',')}`);
    } else {
      history.replaceState(null, '', `#${viewName}`);
    }
  }

  if (viewName === 'compare') {
    loadComparisonView();
  } else if (viewName === 'finder') {
    runFinder();
  } else if (viewName === 'calc') {
    initCalculators();
  } else if (viewName === 'sync') {
    loadMarketStatus();
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
}

function setLayout(layout) {
  state.layout = layout;
  try { localStorage.setItem(STORAGE_LAYOUT_KEY, layout); } catch (_) {}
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

function syncFavoriteUi() {
  const count = state.favoriteIds.length;
  dom.favCountBadge.hidden = count === 0;
  dom.favCountBadge.textContent = String(count);
  dom.favFilterBtn.classList.toggle('is-active', state.onlyFavorites);
  dom.quickFavPill.textContent = count > 0 ? `Favorilerim (${count})` : 'Favorilerim';
  dom.quickFavPill.classList.toggle('is-active', state.onlyFavorites);
  dom.compareFavsBtn.hidden = !(state.onlyFavorites && count >= 2);

  document.querySelectorAll('[data-toggle-fav]').forEach((btn) => {
    const active = state.favoriteIds.includes(Number(btn.dataset.toggleFav));
    btn.classList.toggle('is-fav', active);
    btn.setAttribute('aria-pressed', active ? 'true' : 'false');
  });
}

function toggleFavoriteId(id) {
  const numId = Number(id);
  if (state.favoriteIds.includes(numId)) {
    state.favoriteIds = state.favoriteIds.filter((x) => x !== numId);
  } else {
    state.favoriteIds.unshift(numId);
  }
  saveStoredIds(STORAGE_FAV_KEY, state.favoriteIds);
  syncFavoriteUi();
  if (state.onlyFavorites) {
    loadCatalog();
  }
}

function recordRecentId(car) {
  state.compareCache.set(car.id, car);
  state.recentIds = [car.id, ...state.recentIds.filter((x) => x !== car.id)].slice(0, 8);
  saveStoredIds(STORAGE_RECENT_KEY, state.recentIds);
  renderRecentStrip();
}

async function renderRecentStrip() {
  if (!state.recentIds.length) {
    dom.recentWrap.hidden = true;
    return;
  }
  const missing = state.recentIds.some((id) => !state.compareCache.has(id));
  if (missing) {
    await ensureAllCars().catch(() => {});
  }
  const items = state.recentIds.map((id) => state.compareCache.get(id)).filter(Boolean);
  if (!items.length) {
    dom.recentWrap.hidden = true;
    return;
  }
  dom.recentWrap.hidden = false;
  dom.recentStrip.innerHTML = items.map((c) => `
    <button type="button" class="recent-item" data-open-recent="${c.id}">
      <img src="${esc(c.imageUrl)}" alt="${esc(c.brand)} ${esc(c.model)}" loading="lazy">
      <div class="recent-item-body">
        <div class="recent-item-title">${esc(c.brand)} ${esc(c.model)}</div>
        <div class="recent-item-price">${formatPrice(c.minPrice)}</div>
      </div>
    </button>`).join('');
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
    <button type="button" class="brand-chip ${activeBrands.length === 0 && !state.onlyFavorites ? 'is-active' : ''}" data-strip-brand="">
      Tümü <span>${state.filtersData.totalCars}</span>
    </button>`;
  const items = state.filtersData.brands.slice(0, 26).map((b) => `
    <button type="button" class="brand-chip ${activeBrands.includes(b.value) ? 'is-active' : ''}" data-strip-brand="${esc(b.value)}">
      ${esc(b.value)} <span>${b.count}</span>
    </button>`).join('');
  dom.brandStrip.innerHTML = allBtn + items;
}

function syncQuickPills() {
  dom.quickStrip.querySelectorAll('[data-quick]').forEach((btn) => {
    const key = btn.dataset.quick;
    if (key === 'favorites') {
      btn.classList.toggle('is-active', state.onlyFavorites);
    } else {
      btn.classList.toggle('is-active', state.activeQuick === key);
    }
  });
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
  if (state.onlyFavorites) {
    chips.push({ label: 'Sadece Favorilerim', action: () => { state.onlyFavorites = false; syncFavoriteUi(); } });
  }
  if (state.query.q) {
    chips.push({ label: `Arama: ${state.query.q}`, action: () => { state.query.q = ''; dom.globalSearch.value = ''; dom.searchClearBtn.hidden = true; } });
  }
  const addMulti = (field, prefix) => {
    state.query[field].forEach((val) => {
      chips.push({
        label: `${prefix}: ${val}`,
        action: () => { state.query[field] = state.query[field].filter((v) => v !== val); state.activeQuick = ''; }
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
        state.activeQuick = '';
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
      action: () => { state.query.minHp = ''; dom.filterMinHp.value = ''; state.activeQuick = ''; }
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
      syncQuickPills();
      loadCatalog();
    });
    dom.activeChips.appendChild(el);
  });
}

async function loadCatalog() {
  renderActiveChips();
  syncFavoriteUi();
  syncQuickPills();
  dom.carList.innerHTML = '<div class="state-box"><p>Araçlar yükleniyor...</p></div>';

  if (state.onlyFavorites) {
    try {
      const all = await ensureAllCars();
      const favCars = state.favoriteIds
        .map((id) => all.find((c) => c.id === id))
        .filter(Boolean);
      dom.resultCount.textContent = `${favCars.length} favori araç`;
      if (!favCars.length) {
        dom.carList.innerHTML = `
          <div class="state-box">
            <h3>Henüz favori araç eklemediniz</h3>
            <p>Araç kartlarındaki kalp simgesine tıklayarak beğendiğiniz modelleri burada toplayabilirsiniz.</p>
            <button type="button" class="btn-primary" id="exitFavEmptyBtn">Tüm Araçlara Dön</button>
          </div>`;
        document.getElementById('exitFavEmptyBtn')?.addEventListener('click', () => {
          state.onlyFavorites = false;
          loadCatalog();
        });
      } else {
        renderCarList(favCars);
      }
      dom.paginationBar.innerHTML = '';
      renderCompareTray();
      return;
    } catch (err) {
      dom.carList.innerHTML = `<div class="state-box"><h3>Favoriler yüklenemedi</h3><p>${esc(err.message)}</p></div>`;
      return;
    }
  }

  try {
    const page = await searchCars(state.query);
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

function buildCarCardHtml(car, extraMediaHtml = '', reasonsHtml = '') {
  const selected = state.compareIds.includes(car.id);
  const fav = state.favoriteIds.includes(car.id);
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
        <button type="button" class="card-fav-btn ${fav ? 'is-fav' : ''}" data-toggle-fav="${car.id}" title="Favorilere ekle" aria-label="Favorilere ekle" aria-pressed="${fav}">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path>
          </svg>
        </button>
        ${extraMediaHtml}
      </div>
      <div class="car-body">
        <div class="car-list-info">
          <div class="car-brand-row">
            <span class="car-brand">${esc(car.brand)}</span>
            <span class="car-bodytype">${esc(car.bodyType)}</span>
          </div>
          <h2 class="car-title" data-open-car="${car.id}">${esc(car.model)}</h2>
          <p class="car-trim" title="${esc(car.trimName)}">${esc(car.trimName)}</p>
          ${reasonsHtml}
        </div>

        <div class="car-specs">
          <div class="spec-cell">
            <span class="spec-label">Motor Gücü</span>
            <span class="spec-val">${formatNumber(car.horsepower, 'HP')}</span>
          </div>
          <div class="spec-cell">
            <span class="spec-label">${car.zeroToHundred ? '0 - 100 km/s' : 'Şanzıman'}</span>
            <span class="spec-val">${car.zeroToHundred ? formatNumber(car.zeroToHundred, 'sn') : esc(car.transmission)}</span>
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
    document.getElementById('emptyResetBtn')?.addEventListener('click', resetAllFilters);
    return;
  }

  dom.carList.innerHTML = cars.map((car) => buildCarCardHtml(car)).join('');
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
    buttons.push('<button type="button" class="page-btn" data-page="0">1</button>');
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
  saveStoredIds(STORAGE_COMPARE_KEY, state.compareIds);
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
    // ignore
  }
}

async function renderCompareTray() {
  syncCompareButtons();
  const showTray = (state.view === 'catalog' || state.view === 'finder') && state.compareIds.length > 0;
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
    recordRecentId(car);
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
  const fav = state.favoriteIds.includes(car.id);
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
          <button type="button" class="btn-outline" id="detailFavToggle" data-id="${car.id}">
            ${fav ? 'Favorilerden Çıkar' : 'Favorilere Ekle'}
          </button>
          <button type="button" class="btn-outline" id="detailOpenCalc" data-id="${car.id}">
            Taksit &amp; Yakıt Hesapla
          </button>
          <button type="button" class="btn-outline" id="detailFilterBrand" data-brand="${esc(car.brand)}">
            Tüm ${esc(car.brand)}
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

  document.getElementById('detailFavToggle').addEventListener('click', (e) => {
    toggleFavoriteId(Number(e.currentTarget.dataset.id));
    renderCarDetail(car);
  });

  document.getElementById('detailOpenCalc').addEventListener('click', async () => {
    closeDetailModal();
    setView('calc');
    await initCalculators(car.id);
  });

  document.getElementById('detailFilterBrand').addEventListener('click', (e) => {
    const brand = e.currentTarget.dataset.brand;
    closeDetailModal();
    state.onlyFavorites = false;
    state.activeQuick = '';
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
      saveStoredIds(STORAGE_COMPARE_KEY, state.compareIds);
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
    dom.compareCharts.hidden = true;
    renderPopularCompares();
    return;
  }

  dom.compareContent.innerHTML = '<div class="state-box"><p>Karşılaştırma tablosu hazırlanıyor...</p></div>';
  try {
    const data = await fetchComparison(state.compareIds);
    data.cars.forEach((c) => state.compareCache.set(c.id, c));
    if (!data.cars.length) {
      state.compareIds = [];
      saveStoredIds(STORAGE_COMPARE_KEY, state.compareIds);
      dom.compareCharts.hidden = true;
      renderPopularCompares();
      return;
    }
    renderCompareCharts(data);
    renderCompareMatrix(data);
  } catch (err) {
    dom.compareCharts.hidden = true;
    dom.compareContent.innerHTML = `<div class="state-box"><h3>Karşılaştırma yüklenemedi</h3><p>${esc(err.message)}</p></div>`;
  }
}

function renderCompareCharts(data) {
  const { cars, bestByMetric } = data;
  if (cars.length < 2) {
    dom.compareCharts.hidden = true;
    return;
  }

  const metrics = [
    { key: 'minPrice', title: 'En Düşük Referans Fiyat', get: (c) => Number(c.minPrice || 0), fmt: (v) => formatPrice(v) },
    { key: 'horsepower', title: 'Motor Gücü (HP)', get: (c) => Number(c.horsepower || 0), fmt: (v) => `${v} HP` },
    { key: 'luggageLiters', title: 'Bagaj Hacmi (Litre)', get: (c) => Number(c.luggageLiters || 0), fmt: (v) => `${v} L` },
    { key: 'zeroToHundred', title: '0 - 100 km/s Hızlanma (Düşük daha iyi)', get: (c) => Number(c.zeroToHundred || 0), fmt: (v) => `${formatNumber(v, 'sn')}` }
  ];

  dom.compareCharts.hidden = false;
  dom.compareCharts.innerHTML = `<div class="compare-charts-grid">${metrics.map((m) => {
    const vals = cars.map((c) => m.get(c));
    const maxVal = Math.max(...vals, 1);
    const winnerId = bestByMetric ? bestByMetric[m.key] : null;
    const bars = cars.map((c, idx) => {
      const val = vals[idx];
      const pct = val > 0 ? Math.max(8, Math.round((val / maxVal) * 100)) : 0;
      const isBest = winnerId != null && Number(winnerId) === Number(c.id);
      return `
        <div class="chart-bar-row">
          <div class="chart-bar-meta">
            <span>${esc(c.brand)} ${esc(c.model)}</span>
            <strong>${val > 0 ? m.fmt(val) : '-'}</strong>
          </div>
          <div class="chart-bar-track"><div class="chart-bar-fill ${isBest ? 'is-best' : ''}" style="width:${pct}%"></div></div>
        </div>`;
    }).join('');
    return `<div class="chart-card"><h3>${m.title}</h3>${bars}</div>`;
  }).join('')}</div>`;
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
          saveStoredIds(STORAGE_COMPARE_KEY, state.compareIds);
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
    ? '<p class="muted-note" style="margin-bottom:10px;">En iyi değer vurgularını ve grafikleri görmek için yukarıdan en az 1 araç daha ekleyin.</p>'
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

/* Vehicle Finder (Deterministic Multi-Factor Scoring) */
async function runFinder() {
  dom.finderResults.innerHTML = '<div class="state-box"><p>Katalog değerlendiriliyor...</p></div>';
  const all = await ensureAllCars();
  const budget = Number(dom.finderBudget.value || 15000000);
  const usage = dom.finderUsage.value;
  const bodyPref = dom.finderBody.value;
  const transPref = dom.finderTrans.value;

  const filtered = all.filter((c) => {
    if (Number(c.minPrice) > budget * 1.05) return false;
    if (bodyPref === 'suv' && !['SUV', 'Crossover'].includes(c.bodyType)) return false;
    if (bodyPref === 'sedan' && c.bodyType !== 'Sedan') return false;
    if (bodyPref === 'hatchback' && c.bodyType !== 'Hatchback') return false;
    if (bodyPref === 'large' && !['Station Wagon', 'MPV'].includes(c.bodyType)) return false;
    if (bodyPref === 'pickup' && c.bodyType !== 'Pick-up') return false;
    if (transPref === 'auto' && c.transmission === 'Manuel') return false;
    if (transPref === 'manual' && c.transmission !== 'Manuel') return false;
    if (usage === 'ev' && c.fuelType !== 'Elektrik') return false;
    if (usage === 'offroad' && c.drivetrain !== '4x4') return false;
    return true;
  });

  const scored = filtered.map((c) => {
    let score = 55;
    const reasons = [];
    const priceRatio = Number(c.minPrice) / Math.max(budget, 1);
    if (priceRatio <= 0.92) { score += 12; reasons.push('Bütçeye uygun'); }
    else if (priceRatio <= 1.0) { score += 8; reasons.push('Bütçe içinde'); }
    else { score -= 5; }

    if ((c.ncapStars || 0) >= 5) { score += 6; }

    if (usage === 'economy') {
      if (c.fuelType === 'Elektrik') { score += 20; reasons.push(`${c.wltpRangeKm || 400} km menzil`); }
      else if (c.fuelConsumption != null) {
        score += Math.max(0, Math.round((8.5 - Number(c.fuelConsumption)) * 5));
        if (Number(c.fuelConsumption) <= 5.5) reasons.push(`${formatNumber(c.fuelConsumption)} L/100km`);
      }
      if (c.fuelType === 'Hibrit') { score += 8; reasons.push('Hibrit tasarruf'); }
    } else if (usage === 'family') {
      const lug = Number(c.luggageLiters || 0);
      score += Math.min(22, Math.round(lug / 28));
      if (lug >= 470) reasons.push(`${lug} L geniş bagaj`);
      if ((c.ncapStars || 0) >= 5) reasons.push('5 yıldız NCAP');
      if (['SUV', 'Station Wagon', 'Sedan', 'MPV'].includes(c.bodyType)) score += 6;
    } else if (usage === 'ev') {
      const rng = Number(c.wltpRangeKm || 0);
      score += Math.min(28, Math.round(rng / 22));
      if (rng > 0) reasons.push(`${rng} km WLTP`);
      if (c.horsepower >= 200) reasons.push(`${c.horsepower} HP`);
    } else if (usage === 'performance') {
      score += Math.min(24, Math.round((c.horsepower || 100) / 14));
      if (c.zeroToHundred && Number(c.zeroToHundred) <= 7.5) {
        score += 12;
        reasons.push(`0-100: ${formatNumber(c.zeroToHundred, 'sn')}`);
      }
      reasons.push(`${c.horsepower} HP güç`);
    } else if (usage === 'offroad') {
      score += 15;
      reasons.push('4x4 çekiş');
      if (['SUV', 'Pick-up'].includes(c.bodyType)) { score += 10; reasons.push(c.bodyType); }
      if (c.horsepower >= 180) reasons.push(`${c.horsepower} HP`);
    }

    const finalScore = Math.max(60, Math.min(99, score));
    return { car: c, score: finalScore, reasons: reasons.slice(0, 3) };
  }).sort((a, b) => b.score - a.score || a.car.minPrice - b.car.minPrice).slice(0, 6);

  state.finderTopIds = scored.slice(0, 3).map((x) => x.car.id);
  dom.finderCompareTop3Btn.disabled = state.finderTopIds.length < 2;
  dom.finderSummaryNote.textContent = `${filtered.length} uygun model içinden en yüksek puanlı ilk ${scored.length} araç sıralandı.`;

  if (!scored.length) {
    dom.finderResults.innerHTML = '<div class="state-box"><h3>Bu kriterlerde araç bulunamadı</h3><p>Bütçeyi biraz yükseltip veya kasa tercihini "Fark Etmez" yaparak tekrar deneyebilirsin.</p></div>';
    return;
  }

  dom.finderResults.innerHTML = scored.map(({ car, score, reasons }) => {
    const scoreBadge = `<span class="finder-score-badge">%${score} Uyum</span>`;
    const reasonsHtml = `<div class="finder-reasons">${reasons.map((r) => `<span class="reason-pill">${esc(r)}</span>`).join('')}</div>`;
    return buildCarCardHtml(car, scoreBadge, reasonsHtml);
  }).join('');
}

/* Loan & Fuel Cost Calculators */
async function initCalculators(preselectCarId = null) {
  const all = await ensureAllCars();
  const sorted = [...all].sort((a, b) => a.brand.localeCompare(b.brand, 'tr') || a.model.localeCompare(b.model, 'tr'));

  if (!state.calcInitialized) {
    const opts = sorted.map((c) => `<option value="${c.id}">${esc(c.brand)} ${esc(c.model)} ${esc(c.trimName)} (${formatPrice(c.minPrice)})</option>`).join('');
    dom.loanCarSelect.innerHTML = opts;
    dom.fuelCarASelect.innerHTML = opts;
    dom.fuelCarBSelect.innerHTML = opts;

    const egea = sorted.find((c) => c.slug.includes('fiat-egea-sedan-2025-1-4')) || sorted[0];
    const togg = sorted.find((c) => c.slug.includes('togg-t10x-2026')) || sorted[1] || sorted[0];
    dom.loanCarSelect.value = String(togg.id);
    dom.loanPriceInput.value = String(Math.round(Number(togg.minPrice)));
    dom.fuelCarASelect.value = String(egea.id);
    dom.fuelCarBSelect.value = String(togg.id);
    state.calcInitialized = true;
  }

  if (preselectCarId) {
    const chosen = sorted.find((c) => c.id === Number(preselectCarId));
    if (chosen) {
      dom.loanCarSelect.value = String(chosen.id);
      dom.loanPriceInput.value = String(Math.round(Number(chosen.minPrice)));
      dom.fuelCarBSelect.value = String(chosen.id);
    }
  }

  recalcLoan();
  recalcFuelComparison();
}

function recalcLoan() {
  const price = Math.max(0, Number(dom.loanPriceInput.value || 0));
  const downPct = Math.min(95, Math.max(0, Number(dom.loanDownPct.value || 0)));
  const months = Math.max(1, Number(dom.loanTermSelect.value || 24));
  const baseRate = Math.max(0, Number(dom.loanRateInput.value || 0)) / 100;
  const effRate = dom.loanTaxToggle.checked ? baseRate * 1.30 : baseRate;

  const downAmt = price * (downPct / 100);
  const principal = Math.max(0, price - downAmt);

  let monthly = 0;
  if (principal > 0) {
    if (effRate === 0) {
      monthly = principal / months;
    } else {
      const f = Math.pow(1 + effRate, months);
      monthly = principal * (effRate * f) / (f - 1);
    }
  }
  const totalRepay = monthly * months;
  const totalInterest = Math.max(0, totalRepay - principal);

  dom.loanDownVal.textContent = formatPrice(downAmt);
  dom.loanPrincipalVal.textContent = formatPrice(principal);
  dom.loanMonthlyVal.textContent = formatPrice(monthly);
  dom.loanTotalVal.textContent = formatPrice(totalRepay);
  dom.loanExtraNote.textContent = `Toplam faiz${dom.loanTaxToggle.checked ? ' ve KKDF/BSMV' : ''} maliyeti: ${formatPrice(totalInterest)} • Peşinat + kredi toplamı: ${formatPrice(downAmt + totalRepay)}`;
}

function estimateCostPer100Km(car) {
  const gas = Number(dom.priceGas.value || 47);
  const diesel = Number(dom.priceDiesel.value || 46);
  const lpg = Number(dom.priceLpg.value || 26);
  const homeKwh = Number(dom.priceHomeKwh.value || 3.2);
  const dcKwh = Number(dom.priceDcKwh.value || 11.5);
  const homeRatio = Math.min(100, Math.max(0, Number(dom.homeChargePct.value || 75))) / 100;
  const blendedKwh = homeKwh * homeRatio + dcKwh * (1 - homeRatio);

  if (car.fuelType === 'Elektrik') {
    const kwh = Number(car.electricConsumption || 16.5);
    return { per100: kwh * blendedKwh, note: `${formatNumber(kwh)} kWh/100km` };
  }
  if (car.fuelType === 'Plug-in Hibrit') {
    const kwh = Number(car.electricConsumption || 18.0);
    const l = Number(car.fuelConsumption || 2.5);
    const per100 = (kwh * blendedKwh * 0.5) + (l * gas * 0.5);
    return { per100, note: `Karma EV + ${formatNumber(l)} L` };
  }
  const l = Number(car.fuelConsumption || 6.5);
  const unit = car.fuelType === 'Dizel' ? diesel : car.fuelType === 'LPG' ? lpg : gas;
  return { per100: l * unit, note: `${formatNumber(l)} L/100km (${car.fuelType})` };
}

function recalcFuelComparison() {
  if (!state.allCars) return;
  const carA = state.allCars.find((c) => c.id === Number(dom.fuelCarASelect.value));
  const carB = state.allCars.find((c) => c.id === Number(dom.fuelCarBSelect.value));
  if (!carA || !carB) return;

  const annualKm = Math.max(1000, Number(dom.annualKmInput.value || 15000));
  const costA = estimateCostPer100Km(carA);
  const costB = estimateCostPer100Km(carB);

  const annualA = (annualKm / 100) * costA.per100;
  const annualB = (annualKm / 100) * costB.per100;
  const tcoA = Number(carA.minPrice) + annualA * 5;
  const tcoB = Number(carB.minPrice) + annualB * 5;

  const cheaper5y = tcoA <= tcoB ? 'A' : 'B';

  let paybackText = '';
  const priceDiff = Number(carB.minPrice) - Number(carA.minPrice);
  const annualSavingB = annualA - annualB;
  if (Math.abs(annualSavingB) < 500) {
    paybackText = 'İki aracın yıllık yakıt/şarj maliyeti neredeyse eşit.';
  } else if (priceDiff > 0 && annualSavingB > 0) {
    const years = priceDiff / annualSavingB;
    paybackText = `${carB.brand} ${carB.model}, yıllık ${formatPrice(annualSavingB)} tasarruf ederek ${formatPrice(priceDiff)} alım farkını yaklaşık ${formatNumber(years)} yılda amorti ediyor.`;
  } else if (priceDiff < 0 && annualSavingB < 0) {
    const years = (-priceDiff) / (-annualSavingB);
    paybackText = `${carA.brand} ${carA.model}, yıllık ${formatPrice(-annualSavingB)} tasarruf ederek ${formatPrice(-priceDiff)} alım farkını yaklaşık ${formatNumber(years)} yılda amorti ediyor.`;
  } else if (annualSavingB > 0) {
    paybackText = `${carB.brand} ${carB.model} hem alım fiyatında hem de yıllık kullanımda (${formatPrice(annualSavingB)}/yıl) daha avantajlı.`;
  } else {
    paybackText = `${carA.brand} ${carA.model} hem alım fiyatında hem de yıllık kullanımda (${formatPrice(-annualSavingB)}/yıl) daha avantajlı.`;
  }

  dom.fuelCompareOutput.innerHTML = `
    <div class="fuel-compare-cards">
      <div class="fuel-card ${cheaper5y === 'A' ? 'is-winner' : ''}">
        <div class="fuel-card-title">${esc(carA.brand)} ${esc(carA.model)}</div>
        <div class="fuel-card-line"><span>Tüketim</span><span>${esc(costA.note)}</span></div>
        <div class="fuel-card-line"><span>100 km Maliyeti</span><span>${formatPrice(costA.per100)}</span></div>
        <div class="fuel-card-line"><span>Yıllık Enerji (${formatNumber(annualKm)} km)</span><span>${formatPrice(annualA)}</span></div>
        <div class="fuel-card-line"><span>5 Yıl Toplam (Araç + Enerji)</span><span>${formatPrice(tcoA)}</span></div>
      </div>
      <div class="fuel-card ${cheaper5y === 'B' ? 'is-winner' : ''}">
        <div class="fuel-card-title">${esc(carB.brand)} ${esc(carB.model)}</div>
        <div class="fuel-card-line"><span>Tüketim</span><span>${esc(costB.note)}</span></div>
        <div class="fuel-card-line"><span>100 km Maliyeti</span><span>${formatPrice(costB.per100)}</span></div>
        <div class="fuel-card-line"><span>Yıllık Enerji (${formatNumber(annualKm)} km)</span><span>${formatPrice(annualB)}</span></div>
        <div class="fuel-card-line"><span>5 Yıl Toplam (Araç + Enerji)</span><span>${formatPrice(tcoB)}</span></div>
      </div>
    </div>
    <div class="payback-banner">${esc(paybackText)}</div>`;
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
  state.onlyFavorites = false;
  state.activeQuick = '';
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
  syncQuickPills();
  loadCatalog();
}

function applyQuickShortcut(key) {
  if (key === 'favorites') {
    state.onlyFavorites = !state.onlyFavorites;
    if (state.view !== 'catalog') setView('catalog');
    loadCatalog();
    return;
  }
  const turningOff = state.activeQuick === key;
  resetAllFilters();
  if (turningOff) return;
  state.activeQuick = key;
  if (key === 'ev') state.query.fuelType = ['Elektrik'];
  else if (key === 'hybrid') state.query.fuelType = ['Hibrit', 'Plug-in Hibrit'];
  else if (key === 'suv') state.query.bodyType = ['SUV'];
  else if (key === 'under15') { state.query.maxPrice = '1500000'; dom.filterMaxPrice.value = '1500000'; }
  else if (key === 'awd') state.query.drivetrain = ['4x4'];
  else if (key === 'power200') { state.query.minHp = '200'; dom.filterMinHp.value = '200'; }

  renderBrandStrip();
  renderAllFacets();
  syncQuickPills();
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

function bindCardContainerEvents(container) {
  container.addEventListener('click', (e) => {
    const favBtn = e.target.closest('[data-toggle-fav]');
    if (favBtn) {
      e.stopPropagation();
      toggleFavoriteId(Number(favBtn.dataset.toggleFav));
      return;
    }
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
}

function bindEvents() {
  document.getElementById('logoHome').addEventListener('click', (e) => {
    e.preventDefault();
    setView('catalog');
  });

  document.querySelectorAll('[data-view]').forEach((btn) => {
    btn.addEventListener('click', () => setView(btn.dataset.view));
  });

  dom.themeToggleBtn.addEventListener('click', () => {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  });

  dom.favFilterBtn.addEventListener('click', () => {
    if (state.view !== 'catalog') {
      state.onlyFavorites = true;
      setView('catalog');
      loadCatalog();
    } else {
      state.onlyFavorites = !state.onlyFavorites;
      loadCatalog();
    }
  });

  dom.compareFavsBtn.addEventListener('click', () => {
    if (state.favoriteIds.length < 2) return;
    state.compareIds = state.favoriteIds.slice(0, 4);
    saveStoredIds(STORAGE_COMPARE_KEY, state.compareIds);
    setView('compare');
  });

  document.getElementById('openFilterDrawer').addEventListener('click', () => toggleDrawer(true));
  document.getElementById('closeFilterDrawer').addEventListener('click', () => toggleDrawer(false));
  dom.drawerBackdrop.addEventListener('click', () => toggleDrawer(false));

  dom.brandStrip.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-strip-brand]');
    if (!chip) return;
    state.onlyFavorites = false;
    state.activeQuick = '';
    const brand = chip.dataset.stripBrand;
    state.query.brand = brand ? [brand] : [];
    state.query.page = 0;
    renderBrandStrip();
    renderAllFacets();
    loadCatalog();
  });

  dom.quickStrip.addEventListener('click', (e) => {
    const pill = e.target.closest('[data-quick]');
    if (pill) applyQuickShortcut(pill.dataset.quick);
  });

  dom.brandFacetSearch.addEventListener('input', () => {
    if (state.filtersData) {
      renderFacetGroup(dom.facetBrands, state.filtersData.brands, 'brand', dom.brandFacetSearch.value);
    }
  });

  dom.filterSidebar.addEventListener('change', (e) => {
    const cb = e.target.closest('input[type="checkbox"][data-facet]');
    if (!cb) return;
    state.onlyFavorites = false;
    state.activeQuick = '';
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
    state.onlyFavorites = false;
    state.activeQuick = '';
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
    state.onlyFavorites = false;
    state.query.minHp = dom.filterMinHp.value;
    state.query.page = 0;
    loadCatalog();
  });

  document.getElementById('pricePresets').addEventListener('click', (e) => {
    const btn = e.target.closest('.preset-btn');
    if (!btn) return;
    state.onlyFavorites = false;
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

  bindCardContainerEvents(dom.carList);
  bindCardContainerEvents(dom.finderResults);

  dom.recentStrip.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-open-recent]');
    if (btn) openCarDetail(Number(btn.dataset.openRecent));
  });

  document.getElementById('clearRecentBtn').addEventListener('click', () => {
    state.recentIds = [];
    saveStoredIds(STORAGE_RECENT_KEY, []);
    renderRecentStrip();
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
    state.onlyFavorites = false;
    if (state.view !== 'catalog' && q.length >= 2) setView('catalog');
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
      state.onlyFavorites = false;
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
        if (!state.compareIds.includes(id)) toggleCompareId(id);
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

  // Compare controls
  dom.traySlots.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-remove-tray]');
    if (btn) toggleCompareId(Number(btn.dataset.removeTray));
  });

  document.getElementById('trayClearBtn').addEventListener('click', () => {
    state.compareIds = [];
    saveStoredIds(STORAGE_COMPARE_KEY, []);
    syncCompareButtons();
    renderCompareTray();
  });

  dom.trayOpenCompareBtn.addEventListener('click', () => setView('compare'));
  document.getElementById('compareBackBtn').addEventListener('click', () => setView('catalog'));
  document.getElementById('compareClearBtn').addEventListener('click', () => {
    state.compareIds = [];
    saveStoredIds(STORAGE_COMPARE_KEY, []);
    syncCompareButtons();
    loadComparisonView();
  });

  document.getElementById('compareShareBtn').addEventListener('click', async (e) => {
    const btn = e.currentTarget;
    const shareUrl = `${window.location.origin}/#compare=${state.compareIds.join(',')}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      btn.textContent = 'Kopyalandı';
      setTimeout(() => { btn.textContent = 'Linki Kopyala'; }, 1600);
    } catch (_) {
      window.prompt('Karşılaştırma adresi:', shareUrl);
    }
  });

  document.getElementById('comparePrintBtn').addEventListener('click', () => window.print());

  dom.onlyDiffToggle.addEventListener('change', () => {
    state.onlyDiff = dom.onlyDiffToggle.checked;
    loadComparisonView();
  });

  // Finder controls
  document.getElementById('finderBudgetPills').addEventListener('click', (e) => {
    const btn = e.target.closest('[data-fbudget]');
    if (!btn) return;
    dom.finderBudget.value = btn.dataset.fbudget;
    runFinder();
  });

  [dom.finderBudget, dom.finderUsage, dom.finderBody, dom.finderTrans].forEach((el) => {
    el.addEventListener('change', runFinder);
  });

  dom.finderCompareTop3Btn.addEventListener('click', () => {
    if (state.finderTopIds.length < 2) return;
    state.compareIds = [...state.finderTopIds];
    saveStoredIds(STORAGE_COMPARE_KEY, state.compareIds);
    setView('compare');
  });

  // Calculator controls
  dom.loanCarSelect.addEventListener('change', () => {
    const car = state.allCars?.find((c) => c.id === Number(dom.loanCarSelect.value));
    if (car) dom.loanPriceInput.value = String(Math.round(Number(car.minPrice)));
    recalcLoan();
  });

  [dom.loanPriceInput, dom.loanDownPct, dom.loanTermSelect, dom.loanRateInput, dom.loanTaxToggle].forEach((el) => {
    el.addEventListener('input', recalcLoan);
    el.addEventListener('change', recalcLoan);
  });

  [dom.fuelCarASelect, dom.fuelCarBSelect, dom.annualKmInput, dom.homeChargePct, dom.priceGas, dom.priceDiesel, dom.priceLpg, dom.priceHomeKwh, dom.priceDcKwh].forEach((el) => {
    el.addEventListener('input', recalcFuelComparison);
    el.addEventListener('change', recalcFuelComparison);
  });

  // Modals & Phone QR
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

  // Server config & market sync
  const serverUrlInput = document.getElementById('serverUrlInput');
  const serverConfigFeedback = document.getElementById('serverConfigFeedback');
  if (serverUrlInput) serverUrlInput.value = getServerBase();

  document.getElementById('serverConfigForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const url = serverUrlInput.value.trim();
    setServerBase(url);
    state.allCars = null;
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
    state.allCars = null;
    if (serverUrlInput) serverUrlInput.value = '';
    serverConfigFeedback.hidden = false;
    serverConfigFeedback.className = 'sync-feedback is-ok';
    serverConfigFeedback.textContent = 'Varsayılan bağlantı moduna dönüldü.';
    await initFilters();
    await loadCatalog();
    await loadMarketStatus();
  });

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
      state.allCars = null;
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
      saveStoredIds(STORAGE_COMPARE_KEY, state.compareIds);
    }
    setView('compare', false);
    return;
  }
  if (hash === '#compare' || hash === '#finder' || hash === '#calc' || hash === '#sync') {
    setView(hash.slice(1), false);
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
  applyTheme(state.theme);
  bindEvents();
  setLayout(state.layout);
  syncCompareButtons();
  syncFavoriteUi();

  if ('serviceWorker' in navigator && !isCapacitorApp()) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }

  try {
    await initFilters();
    await loadCatalog();
    renderRecentStrip();
    handleInitialRoute();
  } catch (err) {
    dom.carList.innerHTML = `<div class="state-box"><h3>Sunucuya bağlanılamadı</h3><p>${esc(err.message)}</p></div>`;
  }
}

boot();
