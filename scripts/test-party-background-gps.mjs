// Party location sharing in the background (Android APK): static checks of the native service, the JS wiring and
// the safety rules. Run: node scripts/test-party-background-gps.mjs
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = relative => readFileSync(path.join(root, relative), 'utf8')
const javaDir = 'android/app/src/main/java/com/powderline/hokkaido/'
const app = read('dist/app.js')
const manifest = read('android/app/src/main/AndroidManifest.xml')
const service = read(javaDir + 'PowderlineLocationService.java')
const sharer = read(javaDir + 'PartyLocationSharer.java')
const plugin = read(javaDir + 'PowderlineLocationPlugin.java')
const mainActivity = read(javaDir + 'MainActivity.java')
const gradle = read('android/app/build.gradle')
const migration = read('supabase/migrations/20261108050000_party_gps_location_sharing.sql')
const native = service + sharer + plugin
const results = []
const check = (name, pass) => results.push({ name, pass: Boolean(pass) })

// manifest / foreground service / permissions
check('location_foreground_service_declared', /android:name="\.PowderlineLocationService"/.test(manifest)
  && /android:foregroundServiceType="location"/.test(manifest) && /android:stopWithTask="false"/.test(manifest)
  && /android:exported="false"/.test(manifest))
for (const perm of ['FOREGROUND_SERVICE', 'FOREGROUND_SERVICE_LOCATION', 'POST_NOTIFICATIONS', 'ACCESS_NETWORK_STATE', 'WAKE_LOCK', 'ACCESS_FINE_LOCATION'])
  check(`permission_${perm}`, new RegExp(`android\\.permission\\.${perm}"`).test(manifest))
check('no_background_location_permission_requested', !/ACCESS_BACKGROUND_LOCATION/.test(manifest))
check('plugin_registered', /registerPlugin\(PowderlineLocationPlugin\.class\)/.test(mainActivity))
check('play_services_location_dependency', /play-services-location/.test(gradle))
check('start_foreground_with_location_type', /FOREGROUND_SERVICE_TYPE_LOCATION/.test(service) && /START_STICKY/.test(service))

// one collector, request modes, recording precision unchanged
check('single_fused_client', (service.match(/requestLocationUpdates\(/g) || []).length === 1)
check('recording_request_unchanged', /Builder\(Priority\.PRIORITY_HIGH_ACCURACY, 1000\)\s*\.setMaxUpdateDelayMillis\(1000\)\.setMinUpdateDistanceMeters\(recordingDistance\)/.test(service))
check('batched_fixes_oldest_first', /Collections\.sort\(locations, \(a, b\) -> Long\.compare\(a\.getTime\(\), b\.getTime\(\)\)\)/.test(service))
check('recording_same_location_fields', ['latitude', 'longitude', 'accuracy', 'altitude', 'altitudeAccuracy', 'simulated', 'speed', 'bearing', 'time']
  .every(f => plugin.includes(`obj.put("${f}"`)))
check('party_modes_moving_stationary', /party:stationary/.test(service) && /party:moving/.test(service))
check('stops_when_no_client', /recordingSink == null && !sharing/.test(service) && /stopSelf\(\)/.test(service))
check('task_removed_keeps_sharing', /onTaskRemoved/.test(service) && /recordingSink = null/.test(service))

// sending rules (same as the web code)
check('interval_and_stationary_rules', /STATIONARY_INTERVAL_MS = 300_000L/.test(sharer) && /STATIONARY_HOLD_MS = 60_000L/.test(sharer)
  && /FIX_MAX_AGE_MS = 120_000L/.test(sharer) && /intervalSec \* 1000L/.test(sharer))
check('web_rules_match', /PARTY_GPS_STATIONARY_INTERVAL_MS = 300000/.test(app) && /PARTY_GPS_STATIONARY_HOLD_MS = 60000/.test(app) && /PARTY_GPS_FIX_MAX_AGE_MS = 120000/.test(app))
check('never_older_than_sent', /fixTime <= lastSentFixTime/.test(sharer) && /loc\.getTime\(\) <= lastFix\.getTime\(\)/.test(sharer)
  && /if \(fix\.getTime\(\) > lastSentFixTime\)/.test(sharer))
check('existing_rpc_used', /\/rest\/v1\/rpc\/upsert_my_party_location/.test(sharer) && /p_party_id/.test(sharer)
  && /create or replace function public\.upsert_my_party_location/.test(migration))
check('offline_keeps_latest_and_retries_on_network', /registerDefaultNetworkCallback/.test(service) && /onNetworkAvailable/.test(sharer) && /Outcome\.OFFLINE/.test(sharer))
check('backoff_capped', /BACKOFF_MAX_MS = 120_000L/.test(sharer))

// auth / account / party guards
check('anon_key_and_user_jwt_only', /setRequestProperty\("apikey", anonKey\)/.test(sharer) && !/service_role/i.test(native + app.replace(/service_role[^\n]*\/\/[^\n]*/g, '')))
check('refresh_endpoint_and_rotation_handoff', /grant_type=refresh_token/.test(sharer) && /nativeRefreshed = true/.test(sharer)
  && /emit\("authRefreshed"/.test(sharer) && /ackAuthHandoff/.test(plugin))
check('foreground_refresh_left_to_webview', /appInForeground && exp > nowS/.test(sharer))
check('account_guard', /jwtSubject\(token\)/.test(sharer) && /ACCOUNT_MISMATCH/.test(sharer) && /account_changed/.test(sharer))
check('stale_result_dropped_after_switch', /!pid\.equals\(partyId\) \|\| !uid\.equals\(userId\)/.test(sharer))
check('server_refusal_stops', /Outcome\.REFUSED/.test(sharer) && /server_refused/.test(sharer))
check('no_token_or_coordinate_logging', !/Log\.[dviwe]\([^;]*(Token|token|getLatitude|getLongitude|lat|lng)/.test(native)
  && !/console\.(log|warn|error)\([^;]*(access_token|refresh_token|accessToken|refreshToken)/.test(app))

// notification
check('notification_texts_and_actions', /POWDERLINE 위치 공유 중/.test(service) && /My Riding 기록 중/.test(service)
  && /"앱 열기"/.test(service) && /"위치 공유 중지"/.test(service) && /마지막 전송/.test(sharer))
check('notification_off_updates_server', /set_my_party_location_sharing/.test(sharer) && /pendingSharingOffPartyId/.test(sharer)
  && /finishPendingSharingOff/.test(app))
check('os_restriction_explained', /os_restricted/.test(service) && /POWDERLINE 위치 공유가 중단되었습니다/.test(service))

// JS wiring
check('js_uses_native_when_available', /isPluginAvailable\('PowderlineLocation'\)/.test(app) && /if \(nativePartyLocation\(\)\) \{ void startNativePartySharing\(\); return; \}/.test(app))
check('js_no_duplicate_sender', /if \(partyGpsRuntime\.nativeActive\) return; \/\/ the native service uploads/.test(app))
check('js_recording_on_shared_collector', /getPowderlineLocationPlugin\(\) \|\| \(capacitor\.registerPlugin/.test(app))
check('js_stops_native_on_off_leave_logout', /stopNativePartySharing\(\{ clearAuth: true \}\)/.test(app) && /stopPartyGpsWatcher\(\{ keepNative \}\)/.test(app))
check('js_keeps_native_during_reinit', /stopPartyGpsRuntime\(\{ clearMarkers: true, keepNative: true \}\)/.test(app))
check('js_auth_storage_adapter', /storage: nativeAwareAuthStorage/.test(app) && /adoptNativeAuthPair/.test(app) && /stored\.user\?\.id !== pair\.userId/.test(app))
check('back_minimizes_while_sharing', /partyGpsRuntime\.nativeActive && typeof appPlugin\.minimizeApp === 'function'/.test(app)
  && (app.match(/exitApp\(\)/g) || []).length === 1)
check('pwa_limit_stated', /웹: 화면 OFF·다른 앱 사용 시 전송 중단/.test(app))
check('offline_not_shown_as_off', /오프라인 \(통신 끊김\)/.test(app) && /위치 공유 꺼짐/.test(app))

const failed = results.filter(r => !r.pass)
for (const r of results) console.log(`${r.pass ? 'PASS' : 'FAIL'} ${r.name}`)
console.log(`${results.length - failed.length}/${results.length} passed`)
if (failed.length) process.exit(1)
