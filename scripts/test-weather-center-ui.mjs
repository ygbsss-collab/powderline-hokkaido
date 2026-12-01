// Weather screens of a region with ONE centre point: home card, detail page and admin list (real code, no browser).
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL(`../dist/${f}`, import.meta.url), 'utf8');
const mm = JSON.parse(read('data/weather-multimodel/kiroro.json'));
const src = read('weather.js');
// The pure render helpers, evaluated with a given data object.
const cut = (from, to) => { const a = src.indexOf(from), b = src.indexOf(to, a); assert.ok(a >= 0 && b > a, from); return src.slice(a, b); };
const code = cut('  // Region without ski points', '  const pointInfo') + cut('  const pointInfo', '  // Sum of hourly values') + cut('  function sliderHtml()', '  function conditionHtml()') + cut('  function conditionHtml()', '</div></section>`;') + '</div></section>`;\n  }';
const render = data => vm.runInNewContext(`(() => { const POINTS = [['summit','정상'],['mid','중간'],['base','하단']]; let detailPoint = 'summit';
  const num = v => (typeof v === 'number' && Number.isFinite(v) ? v : null), fmt = (v, d) => (num(v) == null ? '--' : v.toFixed(d)), meters = v => Math.round(v) + 'm';
  const currentOf = p => data?.current?.[p] || null, snowPrevNext = () => [null, null], snowText = () => '--', dir8Ko = () => '--', tipLeft = () => '', fillStyle = () => '';
  ${code}
  return {slider: sliderHtml(), cond: conditionHtml(), name: pointName('summit')}; })()`, {data});
const center = {...mm, points: [{...mm.points.find(p => p.point_type === 'summit'), elevation: 48.2, point_mode: 'center'}], current: {summit: mm.current.summit}};

let r = render(center);
assert.match(r.cond, /지역 기온/); assert.doesNotMatch(r.cond + r.slider, /정상|하단|베이스/);
assert.match(r.slider, /지역 대표 지점/); assert.match(r.slider, /약 48m/); assert.doesNotMatch(r.slider, /type="range"/);
r = render(mm);
assert.match(r.cond, /정상 기온/); assert.match(r.slider, /type="range"/); assert.doesNotMatch(r.slider, /지역 대표 지점/);
// One received point without the centre mark (not expected) keeps the normal labels.
assert.match(render({...center, points: [{...center.points[0], point_mode: undefined}]}).cond, /정상 기온/);

const app = read('app.js');
const a = app.indexOf('  // ---- weather admin console (pure) ----'), b = app.indexOf('  // ---- end weather admin console (pure) ----');
const ctx = vm.createContext({Date, Number, String, Map, Array, JSON, Object, Math});
vm.runInContext(`${app.match(/  function escapeHtml\(value\) \{[^\n]*\n/)[0]}${app.slice(a, b)}\nthis.m = {weatherAdminModel, weatherAdminHtml};`, ctx);
const item = (region_id, point) => ({region_id, point, model: 'best_match', status: 'ok', last_success_at: new Date().toISOString()});
const overview = {items: [item('d', 'summit'), item('k', 'summit')], publish: [{region_id: 'd', published_at: new Date().toISOString()}, {region_id: 'k', published_at: new Date().toISOString()}], alerts: [],
  registry: [{region_id: 'd', status: 'ready', point_mode: 'center', reason: 'ski_data_empty'}, {region_id: 'w', status: 'capacity_wait', point_mode: 'ski', reason: '<b>'}]};
const model = ctx.m.weatherAdminModel(overview), html = ctx.m.weatherAdminHtml(model, 'all');
assert.match(html.items, /d · Best Match · 대표 지점/); assert.match(html.items, /k · Best Match · 정상/);
assert.match(html.regions, /자동 등록 수집 중 · 중심 1지점/); assert.match(html.regions, /자동 등록 수집 한도 대기 · 상·중·하단 3지점 · &lt;b&gt;/); assert.match(html.summary, /게시 지역 2\/2/);
delete overview.registry;
assert.doesNotMatch(ctx.m.weatherAdminHtml(ctx.m.weatherAdminModel(overview), 'all').regions, /자동 등록/);
console.log('center UI: all passed');
