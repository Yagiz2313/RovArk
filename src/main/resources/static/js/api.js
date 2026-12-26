const STORAGE_SERVER_KEY = 'rovark_server_url';

let embeddedCatalogPromise = null;
let usingEmbeddedFallback = false;

export function isCapacitorApp() {
  return Boolean(window.Capacitor && typeof window.Capacitor.isNativePlatform === 'function' && window.Capacitor.isNativePlatform());
}

export function getServerBase() {
  try {
    const saved = (localStorage.getItem(STORAGE_SERVER_KEY) || '').trim().replace(/\/+$/, '');
    if (saved) return saved;
  } catch (_) {
    // ignore storage errors
  }
  return '';
}

export function setServerBase(url) {
  const clean = (url || '').trim().replace(/\/+$/, '');
  try {
    if (clean) localStorage.setItem(STORAGE_SERVER_KEY, clean);
    else localStorage.removeItem(STORAGE_SERVER_KEY);
  } catch (_) {
    // ignore storage errors
  }
  usingEmbeddedFallback = false;
}

export function isUsingEmbeddedCatalog() {
  return usingEmbeddedFallback || (isCapacitorApp() && !getServerBase());
}

function shouldUseEmbedded() {
  if (isCapacitorApp() && !getServerBase()) return true;
  if (window.location.protocol === 'file:') return true;
  return usingEmbeddedFallback;
}

async function loadEmbeddedCatalog() {
  if (!embeddedCatalogPromise) {
    embeddedCatalogPromise = fetch('/data/cars-catalog.json')
      .then((r) => {
        if (!r.ok) throw new Error('Yerel katalog dosyası okunamadı.');
        return r.json();
      })
      .then((rows) => rows.map((row, idx) => {
        const offers = (row.offers || []).map((o, oi) => ({
          id: idx * 10 + oi + 1,
          sourceName: o.sourceName,
          offerType: o.offerType,
          price: Number(o.price),
          sourceUrl: o.sourceUrl || null,
          checkedAt: new Date().toISOString()
        })).sort((a, b) => a.price - b.price);
        const minPrice = offers.length ? offers[0].price : Number(row.price || 0);
        const avgPrice = offers.length
          ? Math.round(offers.reduce((s, o) => s + o.price, 0) / offers.length)
          : minPrice;
        return {
          ...row,
          id: idx + 1,
          offers,
          offerCount: offers.length,
          minPrice,
          avgPrice,
          updatedAt: new Date().toISOString()
        };
      }));
  }
  return embeddedCatalogPromise;
}

async function request(path, options = {}) {
  const base = getServerBase();
  const url = base ? `${base}${path}` : path;
  const res = await fetch(url, {
    headers: { Accept: 'application/json', ...(options.headers || {}) },
    ...options
  });
  if (!res.ok) {
    let msg = `İstek başarısız oldu (${res.status})`;
    try {
      const body = await res.json();
      if (body && body.message) msg = body.message;
    } catch (_) {
      // keep fallback message
    }
    throw new Error(msg);
  }
  usingEmbeddedFallback = false;
  return res.json();
}

function toSummary(car) {
  return {
    id: car.id,
    slug: car.slug,
    brand: car.brand,
    model: car.model,
    trimName: car.trimName,
    modelYear: car.modelYear,
    bodyType: car.bodyType,
    segment: car.segment,
    fuelType: car.fuelType,
    transmission: car.transmission,
    drivetrain: car.drivetrain,
    horsepower: car.horsepower,
    zeroToHundred: car.zeroToHundred,
    fuelConsumption: car.fuelConsumption,
    electricConsumption: car.electricConsumption,
    wltpRangeKm: car.wltpRangeKm,
    luggageLiters: car.luggageLiters,
    ncapStars: car.ncapStars,
    minPrice: car.minPrice,
    avgPrice: car.avgPrice,
    offerCount: car.offerCount,
    imageUrl: car.imageUrl,
    dataSource: car.dataSource
  };
}

function countFacets(cars, key) {
  const counts = new Map();
  cars.forEach((c) => {
    if (c[key]) counts.set(c[key], (counts.get(c[key]) || 0) + 1);
  });
  return [...counts.entries()]
    .map(([value, count]) => ({ value, count }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value, 'tr'));
}

async function embeddedFilters() {
  const cars = await loadEmbeddedCatalog();
  const prices = cars.map((c) => c.minPrice).filter((n) => n > 0);
  const years = cars.map((c) => c.modelYear).filter((n) => n > 0);
  return {
    totalCars: cars.length,
    brands: countFacets(cars, 'brand'),
    bodyTypes: countFacets(cars, 'bodyType'),
    fuelTypes: countFacets(cars, 'fuelType'),
    transmissions: countFacets(cars, 'transmission'),
    drivetrains: countFacets(cars, 'drivetrain'),
    minPrice: Math.min(...prices),
    maxPrice: Math.max(...prices),
    minYear: Math.min(...years),
    maxYear: Math.max(...years)
  };
}

async function embeddedSearch(params) {
  const cars = await loadEmbeddedCatalog();
  const q = (params.q || '').trim().toLocaleLowerCase('tr');
  let list = cars.filter((c) => {
    if (q && !`${c.brand} ${c.model} ${c.trimName} ${c.bodyType} ${c.fuelType}`.toLocaleLowerCase('tr').includes(q)) return false;
    if (params.brand?.length && !params.brand.includes(c.brand)) return false;
    if (params.bodyType?.length && !params.bodyType.includes(c.bodyType)) return false;
    if (params.fuelType?.length && !params.fuelType.includes(c.fuelType)) return false;
    if (params.transmission?.length && !params.transmission.includes(c.transmission)) return false;
    if (params.drivetrain?.length && !params.drivetrain.includes(c.drivetrain)) return false;
    if (params.minPrice && c.minPrice < Number(params.minPrice)) return false;
    if (params.maxPrice && c.minPrice > Number(params.maxPrice)) return false;
    if (params.minHp && c.horsepower < Number(params.minHp)) return false;
    if (params.minYear && c.modelYear < Number(params.minYear)) return false;
    if (params.maxYear && c.modelYear > Number(params.maxYear)) return false;
    return true;
  });

  const sorters = {
    price_asc: (a, b) => a.minPrice - b.minPrice || a.brand.localeCompare(b.brand, 'tr'),
    price_desc: (a, b) => b.minPrice - a.minPrice || a.brand.localeCompare(b.brand, 'tr'),
    hp_desc: (a, b) => b.horsepower - a.horsepower || a.minPrice - b.minPrice,
    economy: (a, b) => (a.fuelConsumption ?? 999) - (b.fuelConsumption ?? 999) || a.minPrice - b.minPrice,
    range_desc: (a, b) => (b.wltpRangeKm ?? -1) - (a.wltpRangeKm ?? -1) || a.minPrice - b.minPrice,
    luggage_desc: (a, b) => (b.luggageLiters ?? -1) - (a.luggageLiters ?? -1) || a.minPrice - b.minPrice,
    year_desc: (a, b) => b.modelYear - a.modelYear || a.minPrice - b.minPrice,
    brand_asc: (a, b) => a.brand.localeCompare(b.brand, 'tr') || a.model.localeCompare(b.model, 'tr')
  };
  list.sort(sorters[params.sort] || sorters.price_asc);

  const page = Math.max(0, Number(params.page || 0));
  const size = Math.max(1, Number(params.size || 24));
  const slice = list.slice(page * size, (page + 1) * size).map(toSummary);
  return {
    content: slice,
    totalElements: list.length,
    totalPages: Math.max(1, Math.ceil(list.length / size)),
    number: page,
    size
  };
}

function buildDetailWithSimilar(car, allCars) {
  const similar = allCars
    .filter((c) => c.id !== car.id && c.bodyType === car.bodyType)
    .sort((a, b) => Math.abs(a.minPrice - car.minPrice) - Math.abs(b.minPrice - car.minPrice))
    .slice(0, 4)
    .map(toSummary);
  return { ...car, similar };
}

function computeBestByMetric(cars) {
  const best = {};
  if (cars.length < 2) return best;
  const pick = (key, getter, mode) => {
    const valid = cars.filter((c) => getter(c) != null && (mode === 'min0' ? getter(c) >= 0 : getter(c) > 0));
    if (valid.length < 2) return;
    const sorted = [...valid].sort((a, b) => mode === 'max' ? getter(b) - getter(a) : getter(a) - getter(b));
    if (getter(sorted[0]) !== getter(sorted[1])) best[key] = sorted[0].id;
  };
  pick('minPrice', (c) => c.minPrice, 'min');
  pick('horsepower', (c) => c.horsepower, 'max');
  pick('torqueNm', (c) => c.torqueNm, 'max');
  pick('zeroToHundred', (c) => c.zeroToHundred, 'min');
  pick('topSpeedKmh', (c) => c.topSpeedKmh, 'max');
  pick('fuelConsumption', (c) => c.fuelConsumption, 'min');
  pick('electricConsumption', (c) => c.electricConsumption, 'min');
  pick('wltpRangeKm', (c) => c.wltpRangeKm, 'max');
  pick('luggageLiters', (c) => c.luggageLiters, 'max');
  pick('ncapStars', (c) => c.ncapStars, 'max');
  pick('co2Gkm', (c) => c.co2Gkm, 'min0');
  return best;
}

export async function fetchFilters() {
  if (shouldUseEmbedded()) return embeddedFilters();
  try {
    return await request('/api/cars/filters');
  } catch (err) {
    if (isCapacitorApp()) {
      usingEmbeddedFallback = true;
      return embeddedFilters();
    }
    throw err;
  }
}

export async function searchCars(params) {
  if (shouldUseEmbedded()) return embeddedSearch(params);
  const qs = new URLSearchParams();
  if (params.q) qs.set('q', params.q);
  (params.brand || []).forEach((v) => qs.append('brand', v));
  (params.bodyType || []).forEach((v) => qs.append('bodyType', v));
  (params.fuelType || []).forEach((v) => qs.append('fuelType', v));
  (params.transmission || []).forEach((v) => qs.append('transmission', v));
  (params.drivetrain || []).forEach((v) => qs.append('drivetrain', v));
  if (params.minPrice) qs.set('minPrice', params.minPrice);
  if (params.maxPrice) qs.set('maxPrice', params.maxPrice);
  if (params.minHp) qs.set('minHp', params.minHp);
  if (params.minYear) qs.set('minYear', params.minYear);
  if (params.maxYear) qs.set('maxYear', params.maxYear);
  qs.set('page', String(params.page || 0));
  qs.set('size', String(params.size || 24));
  qs.set('sort', params.sort || 'price_asc');
  try {
    return await request(`/api/cars?${qs.toString()}`);
  } catch (err) {
    if (isCapacitorApp()) {
      usingEmbeddedFallback = true;
      return embeddedSearch(params);
    }
    throw err;
  }
}

export async function suggestCars(q) {
  if (shouldUseEmbedded()) {
    const res = await embeddedSearch({ q, page: 0, size: 8, sort: 'price_asc' });
    return res.content;
  }
  return request(`/api/cars/suggest?q=${encodeURIComponent(q)}`);
}

export async function fetchCarDetail(id) {
  if (shouldUseEmbedded()) {
    const all = await loadEmbeddedCatalog();
    const car = all.find((c) => c.id === Number(id));
    if (!car) throw new Error('Araç bulunamadı.');
    return buildDetailWithSimilar(car, all);
  }
  return request(`/api/cars/${encodeURIComponent(id)}`);
}

export async function fetchCarBySlug(slug) {
  if (shouldUseEmbedded()) {
    const all = await loadEmbeddedCatalog();
    const car = all.find((c) => c.slug === slug);
    if (!car) throw new Error('Araç bulunamadı.');
    return buildDetailWithSimilar(car, all);
  }
  return request(`/api/cars/slug/${encodeURIComponent(slug)}`);
}

export async function fetchComparison(ids) {
  if (shouldUseEmbedded()) {
    const all = await loadEmbeddedCatalog();
    const picked = ids.slice(0, 4).map((id) => all.find((c) => c.id === Number(id))).filter(Boolean);
    return { cars: picked.map((c) => ({ ...c, similar: [] })), bestByMetric: computeBestByMetric(picked) };
  }
  const qs = new URLSearchParams();
  ids.forEach((id) => qs.append('ids', String(id)));
  return request(`/api/compare?${qs.toString()}`);
}

export async function fetchMarketStatus() {
  if (shouldUseEmbedded()) {
    const all = await loadEmbeddedCatalog();
    const brands = new Set(all.map((c) => c.brand));
    const offers = all.reduce((sum, c) => sum + c.offerCount, 0);
    return {
      totalCars: all.length,
      totalBrands: brands.size,
      totalOffers: offers,
      recentSyncs: [{
        id: 1,
        provider: 'Yerel Mobil Katalog',
        queryLabel: 'Dahili Çevrimdışı Paket',
        fetchedCount: all.length,
        savedCount: all.length,
        status: 'OK',
        message: 'Cihaz içi katalog aktif. Canlı EPA/NHTSA senkronizasyonu için aşağıdan RovArk sunucu adresi girin.',
        ranAt: new Date().toISOString()
      }]
    };
  }
  return request('/api/market/status');
}

export function syncExternalMarket(make, limit) {
  if (shouldUseEmbedded()) {
    throw new Error('Canlı API senkronizasyonu için aşağıdan bilgisayarındaki veya buluttaki RovArk sunucu adresini kaydet.');
  }
  const qs = new URLSearchParams({ make: make || '', limit: String(limit || 20) });
  return request(`/api/market/sync?${qs.toString()}`, { method: 'POST' });
}

export function fetchNhtsaModels(make) {
  if (shouldUseEmbedded()) {
    throw new Error('NHTSA canlı sorgusu için aşağıdan RovArk sunucu adresini bağla.');
  }
  return request(`/api/market/nhtsa-models?make=${encodeURIComponent(make)}`);
}

export async function fetchAllCarsSummary() {
  if (shouldUseEmbedded()) {
    const all = await loadEmbeddedCatalog();
    return all.map(toSummary);
  }
  const page = await request('/api/cars?page=0&size=300&sort=price_asc');
  return page.content || [];
}

export function fetchAccessInfo() {
  if (shouldUseEmbedded()) {
    return Promise.resolve({
      port: 8080,
      localUrl: 'http://localhost:8080',
      networkUrls: [],
      recommendedPhoneUrl: getServerBase() || 'http://localhost:8080'
    });
  }
  return request('/api/system/access-info');
}

export async function exportCsvFile() {
  if (!shouldUseEmbedded()) {
    const base = getServerBase();
    window.location.href = `${base}/api/cars/export/csv`;
    return;
  }
  const all = await loadEmbeddedCatalog();
  const header = 'id,marka,model,donanim,yil,kasa,yakit,vites,guc_hp,tuketim_l,menzil_km,bagaj_l,en_dusuk_fiyat_tl';
  const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const rows = all.map((c) => [
    c.id, cell(c.brand), cell(c.model), cell(c.trimName), c.modelYear,
    cell(c.bodyType), cell(c.fuelType), cell(c.transmission), c.horsepower,
    c.fuelConsumption ?? '', c.wltpRangeKm ?? '', c.luggageLiters ?? '', c.minPrice
  ].join(','));
  const blob = new Blob([[header, ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'rovark_araclar.csv';
  a.click();
  URL.revokeObjectURL(url);
}
