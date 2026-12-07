/* 명장프로 팀 스케줄표 — 서비스 워커
   (페이지를 캐시하지 않고, 푸시 알림만 담당합니다)
   - 앱을 완전히 닫아 둔 상태에서도 폰 알림이 오게 하는 Web Push 수신부
   - 알림을 누르면 앱 창을 열거나 앞으로 가져옵니다. */

const APP_URL = 'https://cha890508-ship-it.github.io/team/';
const SUPABASE_URL = 'https://tejdxsrnlzopbrodhsbb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRlamR4c3JubHpvcGJyb2Roc2JiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTYzMzI0NzcsImV4cCI6MjExMTkwODQ3N30.DoUtveGDD-q7Ur_w8vs0FqI7UC04h4GHsFmsfRvm6NM';
const VAPID_PUBLIC_KEY = 'BDZ61Up8Mbhz2XSCX7ZNm_1mV-1Eh5u1fwpgMFtwQhhALX6cx3kDiaPQq4xCccMcCNctBu-j4lb2yVK3U1PjnmU';
const EDGE_PUSH_URL = `${SUPABASE_URL}/functions/v1/team-push`;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

/* ---------- 푸시 수신: 앱이 닫혀 있어도 여기서 알림을 띄웁니다 ---------- */
self.addEventListener('push', (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch (e) {
    try { data = { body: event.data ? event.data.text() : '' }; } catch (e2) { data = {}; }
  }
  const title = data.title || '명장프로 팀 스케줄표';
  const body = data.body || '새 소식이 있어요.';
  const tag = data.id || data.tag || 'team-schedule';
  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: 'logo.png',
    badge: 'logo.png',
    tag: String(tag),
    renotify: true,
    vibrate: [120, 60, 120],
    data: { date: data.date || '', id: data.id || '', url: data.url || APP_URL }
  }));
});

/* ---------- 알림을 눌렀을 때: 앱 창 열기/앞으로 ---------- */
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || APP_URL;
  event.waitUntil((async () => {
    try {
      const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const client of list) {
        if (client.url.indexOf('myeongjang-team') >= 0) {
          await client.focus();
          return;
        }
      }
      if (list.length) {
        await list[0].focus();
        return;
      }
      await self.clients.openWindow(url);
    } catch (e) {
      try { await self.clients.openWindow(url); } catch (e2) {}
    }
  })());
});

/* ---------- 브라우저가 구독을 갱신했을 때 새 주소를 DB에 다시 저장 ---------- */
function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = atob(base64);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function saveSubscription(sub) {
  const json = sub.toJSON ? sub.toJSON() : sub;
  const keys = json.keys || {};
  if (!json.endpoint || !keys.p256dh || !keys.auth) return;
  await fetch(EDGE_PUSH_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`
    },
    body: JSON.stringify({
      action: 'subscribe',
      subscription: { endpoint: json.endpoint, p256dh: keys.p256dh, auth: keys.auth }
    })
  });
}

self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil((async () => {
    try {
      const sub = await self.registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
      });
      await saveSubscription(sub);
    } catch (e) {}
  })());
});
