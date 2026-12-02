/* POWDERLINE desktop weather modal. Standalone: does not depend on app.js/weather.js. */
(() => {
  'use strict';

  const SUPABASE_WEATHER = 'https://lxfsvhwibiaspnaduhri.supabase.co/storage/v1/object/public/weather-public/';
  const FALLBACK_REGIONS = [
    ['furano', 'Furano'], ['niseko', 'Niseko'], ['rusutsu', 'Rusutsu'],
    ['kiroro', 'Kiroro'], ['sapporo_kokusai', 'Sapporo Kokusai'], ['asahidake', 'Asahidake']
  ];
  const TEXT = {
    ko: {title:'지역 날씨', region:'지역', updated:'갱신', current:'고도별 현재 날씨', hourly:'시간별 예보', daily:'16일 예보',
      close:'닫기', retry:'다시 불러오기', loading:'날씨 데이터를 불러오는 중…', empty:'게시된 날씨 데이터가 없습니다.',
      summit:'상단', mid:'중단', base:'하단', center:'중심', temp:'기온', feels:'체감', snow:'강설량', depth:'적설량', wind:'바람', gust:'돌풍', rain:'강수량',
      today:'오늘', source:'게시 데이터', noRegions:'지역 목록을 불러오지 못했습니다.'},
    en: {title:'Area weather', region:'Area', updated:'Updated', current:'Current weather by elevation', hourly:'Hourly forecast', daily:'16-day forecast',
      close:'Close', retry:'Retry', loading:'Loading published weather…', empty:'No published weather data is available.',
      summit:'Summit', mid:'Mid', base:'Base', center:'Center', temp:'Temp', feels:'Feels', snow:'Snowfall', depth:'Snow depth', wind:'Wind', gust:'Gust', rain:'Precipitation',
      today:'Today', source:'Published data', noRegions:'Could not load the area list.'}
  };
  const WMO = {
    0:['맑음','Clear','☀'], 1:['대체로 맑음','Mainly clear','🌤'], 2:['부분 흐림','Partly cloudy','⛅'], 3:['흐림','Overcast','☁'],
    45:['안개','Fog','≋'], 48:['서리 안개','Rime fog','≋'], 51:['이슬비','Drizzle','🌧'], 53:['이슬비','Drizzle','🌧'], 55:['강한 이슬비','Heavy drizzle','🌧'],
    61:['비','Rain','🌧'], 63:['비','Rain','🌧'], 65:['강한 비','Heavy rain','🌧'], 71:['눈','Snow','❄'], 73:['눈','Snow','❄'], 75:['강한 눈','Heavy snow','❄'],
    77:['싸락눈','Snow grains','❄'], 80:['소나기','Showers','🌦'], 81:['소나기','Showers','🌦'], 82:['강한 소나기','Heavy showers','🌧'],
    85:['눈 소나기','Snow showers','🌨'], 86:['강한 눈 소나기','Heavy snow showers','🌨'], 95:['뇌우','Thunderstorm','⚡'], 96:['우박 뇌우','Thunderstorm','⛈'], 99:['강한 우박 뇌우','Thunderstorm','⛈']
  };

  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const finite = value => typeof value === 'number' && Number.isFinite(value);
  const n = (value, digits = 0) => finite(value) ? value.toFixed(digits).replace(/^-0(?=\.)/, '0') : '—';
  const amount = (value, digits, unit, scale = 1) => finite(value) ? `${n(value * scale, digits)} ${unit}` : '-';
  const amountClass = (value, positiveClass = '') => finite(value) && value > 0 ? positiveClass : 'web-weather-amount-empty';
  const dateKey = value => typeof value === 'string' ? value.slice(0, 10) : '';
  const timeLabel = value => typeof value === 'string' && value.length >= 16 ? value.slice(11, 16) : '—';
  const formatPublished = value => typeof value === 'string' && value.length >= 16 ? `${value.slice(0,10)} ${value.slice(11,16)}` : '—';
  const pointOrder = ['summit', 'mid', 'base', 'center'];
  const weather = (code, lang) => WMO[code] ? {label: WMO[code][lang === 'ko' ? 0 : 1], icon: WMO[code][2]} : {label: lang === 'ko' ? '날씨 정보 없음' : 'No condition', icon:'·'};
  const windDir = (degrees, lang) => {
    if (!finite(degrees)) return '—';
    const ko = ['북','북동','동','남동','남','남서','서','북서'];
    const en = ['N','NE','E','SE','S','SW','W','NW'];
    return (lang === 'ko' ? ko : en)[Math.round(degrees / 45) % 8];
  };

  function getJson(url) {
    return fetch(url, {cache:'no-cache'}).then(r => r.ok ? r.json() : null).catch(() => null);
  }
  const usable = (json, id) => Boolean(json && json.region_id === id && json.current && json.hourly && json.daily);
  const fetched = json => Number.isFinite(Date.parse(json?.fetched_at || '')) ? Date.parse(json.fetched_at) : -Infinity;
  async function loadFrom(get, id, primary) {
    const key = encodeURIComponent(id);
    const [best, multi] = await Promise.all([
      get(`data/weather/${key}.json`),
      primary === 'multimodel' ? get(`data/weather-multimodel/${key}.json`) : null
    ]);
    const bestOk = usable(best, id);
    const multiOk = usable(multi, id) && multi.data_kind === 'powderline_multimodel_service' && multi.multimodel?.validation?.ok === true
      && (!bestOk || fetched(multi) >= fetched(best) - 3600e3);
    return multiOk ? multi : (bestOk ? best : null);
  }
  async function loadSupabase(id, primary) {
    const manifest = await getJson(`${SUPABASE_WEATHER}manifest.json`);
    if (!manifest?.files) return null;
    const candidates = [`weather/${encodeURIComponent(id)}.json`];
    if (primary === 'multimodel') candidates.unshift(`weather-multimodel/${encodeURIComponent(id)}.json`);
    const results = await Promise.all(candidates.filter(path => manifest.files[path]?.sha256).map(async path => {
      const json = await getJson(`${SUPABASE_WEATHER}${path}?v=${manifest.files[path].sha256.slice(0, 16)}`);
      return usable(json, id) ? json : null;
    }));
    const valid = results.filter(Boolean);
    return valid.length ? valid.reduce((a, b) => fetched(b) > fetched(a) ? b : a) : null;
  }
  async function loadForecast(id) {
    const config = await getJson('data/weather-source.json');
    const primary = config?.primary === 'multimodel' ? 'multimodel' : 'best_match';
    const [published, supabase] = await Promise.all([
      loadFrom(path => getJson(path), id, primary),
      config?.supabase === true ? loadSupabase(id, primary) : null
    ]);
    if (supabase && (!published || fetched(supabase) > fetched(published))) return supabase;
    return published;
  }

  class WebWeather {
    constructor(options = {}) {
      this.options = options;
      this.lang = options.language === 'en' ? 'en' : 'ko';
      this.regions = [];
      this.regionId = '';
      this.data = null;
      this.point = '';
      this.selectedDate = '';
      this.loadToken = 0;
      this.lastFocus = null;
      this.onKeyDown = event => { if (event.key === 'Escape' && this.isOpen()) this.close(); };
    }
    text(key) { return TEXT[this.lang][key] || key; }
    mount() {
      if (this.element) return this;
      this.element = document.createElement('div');
      this.element.className = 'web-weather-layer';
      this.element.hidden = true;
      this.element.innerHTML = `<div class="web-weather-backdrop" data-weather-close></div><section class="web-weather-modal" role="dialog" aria-modal="true" aria-labelledby="webWeatherTitle"><div class="web-weather-shell"></div></section>`;
      (this.options.root || document.body).appendChild(this.element);
      this.element.addEventListener('click', event => this.handleClick(event));
      this.element.addEventListener('change', event => {
        if (event.target.matches('[data-weather-region]')) this.selectRegion(event.target.value);
        if (event.target.matches('[data-weather-altitude]')) {
          const points = this.sliderPoints();
          const point = points[Number(event.target.value)];
          if (point) { this.point = point; this.renderFrame('ready'); }
        }
      });
      document.addEventListener('keydown', this.onKeyDown);
      if (this.options.trigger) this.options.trigger.addEventListener('click', () => this.open());
      this.renderFrame();
      return this;
    }
    destroy() {
      document.removeEventListener('keydown', this.onKeyDown);
      this.element?.remove();
      this.element = null;
    }
    isOpen() { return Boolean(this.element && !this.element.hidden); }
    async open(regionId) {
      this.mount();
      this.lastFocus = document.activeElement;
      this.element.hidden = false;
      document.documentElement.classList.add('web-weather-is-open');
      await this.loadRegions();
      const current = regionId || this.options.getCurrentRegion?.() || this.regionId || this.regions[0]?.id;
      await this.selectRegion(current);
      this.element.querySelector('.web-weather-close')?.focus();
    }
    close() {
      if (!this.element) return;
      this.element.hidden = true;
      document.documentElement.classList.remove('web-weather-is-open');
      if (this.lastFocus?.focus) this.lastFocus.focus({preventScroll:true});
      this.options.onClose?.();
    }
    async loadRegions() {
      const cfg = window.POWDERLINE_CONFIG || {};
      const url = this.options.supabaseUrl || cfg.supabaseUrl;
      const key = this.options.supabaseKey || cfg.supabasePublishableKey;
      let rows = null;
      if (url && key) {
        const endpoint = `${url.replace(/\/$/, '')}/rest/v1/powderline_regions?select=id,label,sort_order,is_default&is_active=eq.true&order=sort_order.asc`;
        rows = await fetch(endpoint, {headers:{apikey:key}, cache:'no-cache'}).then(r => r.ok ? r.json() : null).catch(() => null);
      }
      this.regions = Array.isArray(rows) && rows.length ? rows.map(row => ({id:row.id, label:row.label || row.id, isDefault:row.is_default}))
        : FALLBACK_REGIONS.map(([id,label]) => ({id,label,isDefault:id === 'furano'}));
      this.renderFrame();
    }
    async selectRegion(id) {
      if (!id) return;
      this.regionId = id;
      this.data = null;
      this.point = '';
      this.selectedDate = '';
      const token = ++this.loadToken;
      this.renderFrame('loading');
      const data = await loadForecast(id);
      if (token !== this.loadToken) return;
      this.data = data;
      if (data) {
        this.point = this.availablePoints()[0] || '';
        this.selectedDate = this.forecastDates()[0] || '';
      }
      this.renderFrame(data ? 'ready' : 'empty');
    }
    setLanguage(lang) {
      this.lang = lang === 'en' ? 'en' : 'ko';
      this.renderFrame(this.data ? 'ready' : 'empty');
    }
    availablePoints() {
      if (!this.data) return [];
      const named = (this.data.points || []).map(item => item.point_type).filter(key => this.data.current?.[key]);
      const keys = named.length ? named : Object.keys(this.data.current || {});
      return [...new Set(keys)].sort((a,b) => (pointOrder.indexOf(a) < 0 ? 99 : pointOrder.indexOf(a)) - (pointOrder.indexOf(b) < 0 ? 99 : pointOrder.indexOf(b)));
    }
    pointName(key) {
      const label = this.text(key);
      if (label !== key) return label;
      return this.data?.points?.find(item => item.point_type === key)?.label || key;
    }
    elevation(key) {
      return this.data?.points?.find(item => item.point_type === key)?.elevation;
    }
    sliderPoints() {
      return this.availablePoints().slice().sort((a, b) => {
        const aElevation = this.elevation(a), bElevation = this.elevation(b);
        if (finite(aElevation) && finite(bElevation)) return aElevation - bElevation;
        return pointOrder.indexOf(b) - pointOrder.indexOf(a);
      });
    }
    forecastDates() {
      const dates = this.data?.daily?.time || [];
      const today = new Date().toISOString().slice(0,10);
      const future = dates.filter(value => dateKey(value) >= today);
      return (future.length ? future : dates).slice(0,16).map(dateKey);
    }
    conditionCard(key) {
      const c = this.data.current[key] || {};
      const w = weather(c.weather_code, this.lang);
      const elevation = this.elevation(key);
      const points = this.sliderPoints();
      const selectedIndex = Math.max(0, points.indexOf(key));
      const slider = points.length > 1 ? `<div class="web-weather-altitude-slider">
        <div class="web-weather-slider-title"><strong>${this.lang === 'ko' ? '고도 선택' : 'Elevation'}</strong><span>${esc(this.pointName(key))} · ${finite(elevation) ? `${Math.round(elevation)}m` : '—'}</span></div>
        <div class="web-weather-slider-control"><div class="web-weather-slider-rail" aria-hidden="true"><span style="width:${points.length > 1 ? selectedIndex / (points.length - 1) * 100 : 0}%"></span></div>
          <input data-weather-altitude type="range" min="0" max="${points.length - 1}" step="1" value="${selectedIndex}" aria-label="${this.lang === 'ko' ? '고도 선택' : 'Select elevation'}">
        </div><div class="web-weather-slider-points">${points.map((point, index) => `<button type="button" data-weather-point="${esc(point)}" class="${point === key ? 'is-selected' : ''}" aria-pressed="${point === key}"><span>${esc(this.pointName(point))}</span><small>${finite(this.elevation(point)) ? `${Math.round(this.elevation(point))}m` : '—'}</small></button>`).join('')}</div></div>` : '';
      return `<article class="web-weather-current-card">
        <div class="web-weather-current-primary"><span class="web-weather-condition-icon">${w.icon}</span><div><strong>${esc(w.label)}</strong><small>${esc(this.pointName(key))}${finite(elevation) ? ` · ${Math.round(elevation)}m` : ''}</small></div><div class="web-weather-temperature">${n(c.temperature_2m,1)}<small>°C</small></div></div>
        <dl><div><dt>${this.text('feels')}</dt><dd>${n(c.apparent_temperature,1)}°</dd></div><div><dt>${this.text('rain')}</dt><dd class="${amountClass(c.rain,'web-weather-rain')}">${amount(c.rain,1,'mm')}</dd></div>
        <div><dt>${this.text('snow')}</dt><dd class="${amountClass(c.snowfall,'web-weather-snow')}">${amount(c.snowfall,1,'cm')}</dd></div><div><dt>${this.text('depth')}</dt><dd class="${amountClass(c.snow_depth)}">${amount(c.snow_depth,0,'cm',100)}</dd></div>
        <div><dt>${this.text('wind')}</dt><dd>${windDir(c.wind_direction_10m,this.lang)} ${n(c.wind_speed_10m,0)} km/h</dd></div><div><dt>${this.text('gust')}</dt><dd>${n(c.wind_gusts_10m,0)} km/h</dd></div></dl>${slider}</article>`;
    }
    dailyCards() {
      const daily = this.data.daily?.[this.point] || {};
      const allDates = this.data.daily?.time || [];
      return this.forecastDates().map(date => {
        const i = allDates.findIndex(value => dateKey(value) === date);
        const w = weather(daily.weather_code?.[i], this.lang);
        const dateObj = new Date(`${date}T00:00:00`);
        const weekday = dateObj.toLocaleDateString(this.lang === 'ko' ? 'ko-KR' : 'en-US', {weekday:'short'});
        return `<button class="web-weather-day ${date === this.selectedDate ? 'is-selected' : ''}" data-weather-date="${date}" type="button"><span>${date.slice(5).replace('-','/')} · ${weekday}</span><b>${w.icon} ${esc(w.label)}</b><strong>${n(daily.temperature_2m_max?.[i],0)}° / ${n(daily.temperature_2m_min?.[i],0)}°</strong><small class="web-weather-day-amounts"><span class="${amountClass(daily.rain_sum?.[i],'web-weather-rain')}">${this.text('rain')} ${amount(daily.rain_sum?.[i],1,'mm')}</span><span class="${amountClass(daily.snowfall_sum?.[i],'web-weather-snow')}">${this.text('snow')} ${amount(daily.snowfall_sum?.[i],1,'cm')}</span></small></button>`;
      }).join('');
    }
    hourlyRows() {
      const hourly = this.data.hourly?.[this.point] || {};
      const times = this.data.hourly?.time || [];
      return times.map((value, i) => ({value, i})).filter(row => dateKey(row.value) === this.selectedDate).map(({value,i}) => {
        const w = weather(hourly.weather_code?.[i], this.lang);
        return `<tr><th>${timeLabel(value)}</th><td><span class="web-weather-hour-condition">${w.icon} ${esc(w.label)}</span></td><td>${n(hourly.temperature_2m?.[i],1)}°</td><td class="${amountClass(hourly.rain?.[i],'web-weather-rain')}">${amount(hourly.rain?.[i],1,'mm')}</td><td class="${amountClass(hourly.snowfall?.[i],'web-weather-snow')}">${amount(hourly.snowfall?.[i],1,'cm')}</td><td class="${amountClass(hourly.snow_depth?.[i])}">${amount(hourly.snow_depth?.[i],0,'cm',100)}</td><td>${windDir(hourly.wind_direction_10m?.[i],this.lang)} ${n(hourly.wind_speed_10m?.[i],0)}</td><td>${n(hourly.wind_gusts_10m?.[i],0)}</td></tr>`;
      }).join('');
    }
    renderFrame(state = this.data ? 'ready' : 'loading') {
      if (!this.element) return;
      const regionOptions = this.regions.map(region => `<option value="${esc(region.id)}" ${region.id === this.regionId ? 'selected' : ''}>${esc(region.label)}</option>`).join('');
      const shell = this.element.querySelector('.web-weather-shell');
      shell.innerHTML = `<header class="web-weather-header"><div><span class="web-weather-eyebrow">POWDERLINE / WEATHER</span><h1 id="webWeatherTitle">${this.text('title')}</h1></div>
        <div class="web-weather-tools"><label>${this.text('region')}<select data-weather-region ${this.regions.length ? '' : 'disabled'}>${regionOptions}</select></label>
        <div class="web-weather-languages" aria-label="Language"><button type="button" data-weather-lang="ko" class="${this.lang === 'ko' ? 'is-selected' : ''}">KO</button><button type="button" data-weather-lang="en" class="${this.lang === 'en' ? 'is-selected' : ''}">EN</button></div>
        <button class="web-weather-close" type="button" data-weather-close aria-label="${this.text('close')}">×</button></div></header>
        <main class="web-weather-content">${state === 'loading' ? `<div class="web-weather-status"><span class="web-weather-spinner"></span>${this.text('loading')}</div>` : state === 'empty' ? `<div class="web-weather-status"><p>${this.text('empty')}</p><button type="button" data-weather-retry>${this.text('retry')}</button></div>` : this.renderWeather()}</main>`;
    }
    renderWeather() {
      return `<div class="web-weather-fixed"><div class="web-weather-meta"><span>${esc(this.regions.find(r => r.id === this.regionId)?.label || this.regionId)}</span><span>${this.text('updated')} ${formatPublished(this.data.published_at || this.data.fetched_at)}</span></div>
        <section class="web-weather-current"><h2>${this.text('current')}</h2>${this.conditionCard(this.point)}</section>
        <section class="web-weather-forecast"><h2>${this.text('daily')}</h2><div class="web-weather-days">${this.dailyCards()}</div></section></div>
        <section class="web-weather-hourly"><h2>${this.text('hourly')} · ${esc(this.selectedDate)}</h2><div class="web-weather-table-wrap"><table><thead><tr><th>TIME</th><th>WEATHER</th><th>${this.text('temp')}</th><th>${this.text('rain')} (mm)</th><th>${this.text('snow')} (cm)</th><th>${this.text('depth')} (cm)</th><th>${this.text('wind')} km/h</th><th>${this.text('gust')}</th></tr></thead><tbody>${this.hourlyRows()}</tbody></table></div></section>`;
    }
    handleClick(event) {
      if (event.target.closest('[data-weather-close]')) return this.close();
      const lang = event.target.closest('[data-weather-lang]')?.dataset.weatherLang;
      if (lang) return this.setLanguage(lang);
      const point = event.target.closest('[data-weather-point]')?.dataset.weatherPoint;
      if (point && this.availablePoints().includes(point)) { this.point = point; this.renderFrame('ready'); return; }
      const date = event.target.closest('[data-weather-date]')?.dataset.weatherDate;
      if (date) { this.selectedDate = date; this.renderFrame('ready'); return; }
      if (event.target.closest('[data-weather-retry]')) this.selectRegion(this.regionId);
    }
  }

  window.PowderlineWebWeather = {
    create(options) { return new WebWeather(options).mount(); }
  };
})();
