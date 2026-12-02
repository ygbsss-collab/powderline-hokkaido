// POWDERLINE admin console: powder alert test (시스템 관리 > 파우더 알림 테스트).
// - Test send: Edge Function powder-alert-test sends ONE "[TEST]" alert to one of the admin's own devices through the
//   real FCM / Web Push path (admin, device ownership, one send in flight and a 10 s gap are checked on the server).
// - Decision dry run: RPC powder_alert_simulate runs the real decision function on virtual snow amounts (no table).
// app.js calls refresh({client, regions}) when the system console loads (admins only).
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  let client = null, regions = {}, sending = false, simulating = false, filled = false;
  const PLATFORM = {android: 'Android 앱', web: '모바일 웹(PWA)', ios: 'iOS'};

  function setResult(text, kind = '') {
    const el = $('adminPowderTestResult');
    if (!el) return;
    el.textContent = text;
    el.classList.toggle('error', kind === 'error');
  }
  function fillRegions() {
    const entries = Object.entries(regions || {}).filter(([, r]) => r && !r.custom && r.isActive !== false)
      .sort((a, b) => (a[1].sortOrder ?? 999) - (b[1].sortOrder ?? 999));
    const options = entries.map(([id, r]) => `<option value="${id}">${String(r.label || id).replace(/[<>&"]/g, '')}</option>`).join('');
    ['adminPowderTestRegion1', 'adminPowderTestRegion2', 'adminPowderTestRegion3'].forEach((id, i) => {
      const sel = $(id);
      if (!sel) return;
      const keep = sel.value;
      sel.innerHTML = (i ? '<option value="">없음</option>' : '') + options;
      if (keep && [...sel.options].some(o => o.value === keep)) sel.value = keep;
    });
  }
  async function loadDevices() {
    const sel = $('adminPowderTestDevice');
    if (!sel || !client) return;
    sel.innerHTML = '<option value="">불러오는 중…</option>';
    const {data, error} = await client.rpc('powder_alert_test_devices');
    if (error) {
      sel.innerHTML = '<option value="">기기 목록을 불러오지 못했습니다</option>';
      setResult(['PGRST202', '42883'].includes(error.code) ? '서버 테스트 기능이 아직 설치되지 않았습니다(마이그레이션 적용 필요).' : `기기 목록 오류: ${error.message || error.code}`, 'error');
      return;
    }
    const mobile = (data || []).filter(d => d.platform === 'android' || d.platform === 'web');
    sel.innerHTML = mobile.length
      ? mobile.map(d => `<option value="${d.id}">${PLATFORM[d.platform] || d.platform} · ${new Date(d.last_registered_at).toLocaleString('ko-KR', {month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit'})} 등록</option>`).join('')
      : '<option value="">등록된 모바일 기기가 없습니다</option>';
  }
  function selectedRegions() {
    return [...new Set(['adminPowderTestRegion1', 'adminPowderTestRegion2', 'adminPowderTestRegion3'].map(id => $(id)?.value).filter(Boolean))];
  }
  async function send() {
    if (sending || !client) return;
    const deviceId = $('adminPowderTestDevice')?.value, list = selectedRegions();
    if (!deviceId) { setResult('발송할 내 기기를 선택하세요.', 'error'); return; }
    if (!list.length) { setResult('지역을 선택하세요.', 'error'); return; }
    const snow = Number($('adminPowderTestSnow')?.value), hours = Number($('adminPowderTestWindow')?.value);
    const names = list.map(id => regions[id]?.label || id).join(', ');
    if (!confirm(`선택한 내 기기로 [TEST] 파우더 알림을 보낼까요?\n${names} · ${snow}cm · ${hours}시간`)) return;
    sending = true;
    const btn = $('adminPowderTestSendBtn');
    if (btn) { btn.disabled = true; btn.textContent = '발송 중…'; }
    setResult('발송 중입니다…');
    try {
      const {data, error} = await client.functions.invoke('powder-alert-test', {body: {deviceId, regions: list, snowCm: snow, windowHours: hours}});
      let result = data;
      if (error) { try { result = await error.context?.json?.(); } catch { result = null; } }
      if (result?.ok) setResult(`발송 성공 (${PLATFORM[result.platform] || result.platform}) · ${result.title} — ${result.body}`);
      else setResult(`발송 실패: ${result?.error || error?.message || '알 수 없는 오류'}`, 'error');
    } catch (e) {
      setResult(`발송 실패: ${e?.message || e}`, 'error');
    } finally {
      // Server keeps a 10 s gap between sends; the button follows it.
      setTimeout(() => { sending = false; if (btn) { btn.disabled = false; btn.textContent = '테스트 알림 발송'; } }, 10000);
    }
  }
  async function simulate() {
    if (simulating || !client) return;
    simulating = true;
    const out = $('adminPowderTestSimulation');
    const btn = $('adminPowderTestSimulateBtn');
    if (btn) btn.disabled = true;
    try {
      const snows = [20, 20, 29, 30];
      const {data, error} = await client.rpc('powder_alert_simulate', {p_threshold: 20, p_snows: snows});
      if (error) throw error;
      const expect = ['최초 알림', '중복 차단', '재알림 없음', '재알림 발송'];
      const want = [true, false, false, true];
      const rows = (data || []).map((r, i) => {
        const ok = r.sent === want[i];
        return `<article class="admin-powder-sim${ok ? '' : ' is-bad'}"><strong>${i + 1}회차 · ${r.snow}cm</strong><span>${r.sent ? '발송' : '발송 안 함'} · 기대: ${expect[i]} ${ok ? '✓' : '✗'}</span></article>`;
      });
      const pass = (data || []).length === 4 && (data || []).every((r, i) => r.sent === want[i]);
      if (out) out.innerHTML = rows.join('') + `<p class="admin-courses-status${pass ? '' : ' error'}">${pass ? '모든 판정이 정책과 일치합니다.' : '정책과 다른 판정이 있습니다.'}</p>`;
    } catch (error) {
      if (out) out.innerHTML = `<p class="admin-courses-status error">모의 실행 실패: ${String(error?.message || error?.code || error).replace(/[<>&]/g, '')}</p>`;
    } finally {
      simulating = false;
      if (btn) btn.disabled = false;
    }
  }
  function bind() {
    if (filled) return;
    filled = true;
    $('adminPowderTestSendBtn')?.addEventListener('click', send);
    $('adminPowderTestDevicesBtn')?.addEventListener('click', () => void loadDevices());
    $('adminPowderTestSimulateBtn')?.addEventListener('click', simulate);
  }

  window.PowderlinePowderTest = {
    refresh(options = {}) {
      if (!$('adminPowderTestSection')) return;
      client = options.client || client;
      regions = options.regions || regions;
      bind();
      fillRegions();
      void loadDevices();
    }
  };
})();
