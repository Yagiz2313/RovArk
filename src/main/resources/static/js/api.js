async function request(url, options = {}) {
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
  return res.json();
}

export function fetchFilters() {
  return request('/api/cars/filters');
}

export function searchCars(params) {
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
  return request(`/api/cars?${qs.toString()}`);
}

export function suggestCars(q) {
  return request(`/api/cars/suggest?q=${encodeURIComponent(q)}`);
}

export function fetchCarDetail(id) {
  return request(`/api/cars/${encodeURIComponent(id)}`);
}

export function fetchCarBySlug(slug) {
  return request(`/api/cars/slug/${encodeURIComponent(slug)}`);
}

export function fetchComparison(ids) {
  const qs = new URLSearchParams();
  ids.forEach((id) => qs.append('ids', String(id)));
  return request(`/api/compare?${qs.toString()}`);
}

export function fetchMarketStatus() {
  return request('/api/market/status');
}

export function syncExternalMarket(make, limit) {
  const qs = new URLSearchParams({ make: make || '', limit: String(limit || 20) });
  return request(`/api/market/sync?${qs.toString()}`, { method: 'POST' });
}

export function fetchNhtsaModels(make) {
  return request(`/api/market/nhtsa-models?make=${encodeURIComponent(make)}`);
}
