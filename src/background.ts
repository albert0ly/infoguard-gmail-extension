import { getSettings, type Settings } from './shared/settings';
import type {
  PhoneItem,
  Req,
  Res,
  RestLogEntry,
  RestSanitizationParams,
  RestSendReportRequest
} from './shared/types';

chrome.action.onClicked.addListener(() => chrome.runtime.openOptionsPage());

chrome.runtime.onMessage.addListener((msg: Req, _sender, sendResponse) => {
  handle(msg).then(
    (data) => sendResponse({ ok: true, data } satisfies Res),
    (err) => sendResponse({ ok: false, error: String(err?.message ?? err) } satisfies Res)
  );
  return true; // async response
});

async function handle(msg: Req): Promise<unknown> {
  const s = await getSettings();
  switch (msg.type) {
    case 'lookup':
      return s.apiMode === 'mock' ? mockLookup(msg.emails) : liveLookup(s, msg.emails);
    case 'save':
      return s.apiMode === 'mock' ? mockSave(msg.items) : liveSave(s, msg.items);
    case 'rest02-get-user-data':
      return rest02GetUserData(s);
    case 'rest02-get-sanitization-params':
      return rest02GetSanitizationParams(s, msg.email, msg.token, msg.itemId);
    case 'rest02-add-report-transaction':
      return rest02AddReportTransaction(s, msg.payload);
    case 'rest02-send-log':
      return rest02SendLog(s, msg.email, msg.logContent, msg.token, msg.itemId);
  }
}

/* ---------- mock mode: numbers kept in chrome.storage.local ---------- */

const MOCK_KEY = 'mockPhones';

async function readMock(): Promise<Record<string, string>> {
  const r = await chrome.storage.local.get(MOCK_KEY);
  return (r[MOCK_KEY] as Record<string, string> | undefined) ?? {};
}

async function mockLookup(emails: string[]): Promise<PhoneItem[]> {
  const db = await readMock();
  return emails.map((email) => ({ email, mobile: db[email.toLowerCase()] ?? null }));
}

async function mockSave(items: { email: string; mobile: string }[]): Promise<void> {
  const db = await readMock();
  for (const it of items) db[it.email.toLowerCase()] = it.mobile;
  await chrome.storage.local.set({ [MOCK_KEY]: db });
}

/* ---------- live mode: REST + Google ID token ---------- */

async function liveLookup(s: Settings, emails: string[]): Promise<PhoneItem[]> {
  const r = await post<{ items: PhoneItem[] }>(s, '/api/phones/lookup', { emails });
  return r.items ?? [];
}

async function liveSave(s: Settings, items: { email: string; mobile: string }[]): Promise<void> {
  await post<unknown>(s, '/api/phones/save', { items });
}

async function post<T>(s: Settings, path: string, body: unknown): Promise<T> {
  if (!s.apiBaseUrl) throw new Error('API base URL is not set (extension settings).');
  const token = await getIdToken(s);
  const resp = await fetch(s.apiBaseUrl.replace(/\/+$/, '') + path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
    body: JSON.stringify(body)
  });
  if (resp.status === 401) await chrome.storage.session.remove('idToken');
  if (!resp.ok) throw new Error(`Server returned HTTP ${resp.status}`);
  const text = await resp.text();
  return (text ? JSON.parse(text) : {}) as T;
}

function getRest02BaseUrl(s: Settings): string {
  const baseUrl = s.rest02BaseUrl || s.apiBaseUrl;
  if (!baseUrl) throw new Error('REST02 base URL is not set (extension settings).');
  return baseUrl.replace(/\/+$/, '');
}

async function rest02Fetch<T>(s: Settings, path: string, init?: RequestInit): Promise<T> {
  const url = getRest02BaseUrl(s) + path;
  console.log('[InfoGuard][background] REST02 request start', { url, init });
  try {
    const resp = await fetch(url, init);
    const text = await resp.text();
    console.log('[InfoGuard][background] REST02 response', {
      url,
      status: resp.status,
      ok: resp.ok,
      bodyPreview: text.slice(0, 500)
    });
    if (!resp.ok) throw new Error(`REST02 returned HTTP ${resp.status}`);
    return (text ? JSON.parse(text) : {}) as T;
  } catch (error) {
    console.error('[InfoGuard][background] REST02 request failed', { url, init, error });
    throw error;
  }
}

async function rest02GetUserData(s: Settings): Promise<unknown> {
  const token = await getAccessToken(s);
  return rest02Fetch<unknown>(s, '/api/outlookproxy/getuserdata', {
    headers: { Authorization: 'Bearer ' + token }
  });
}

async function rest02GetSanitizationParams(
  s: Settings,
  email: string,
  token?: string,
  itemId?: string
): Promise<RestSanitizationParams> {
  return rest02Fetch<RestSanitizationParams>(s, '/api/outlookproxy/GetSanitarizationParamsByEmail', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, token: token ?? '', itemID: itemId ?? '' })
  });
}

async function rest02AddReportTransaction(s: Settings, payload: RestSendReportRequest): Promise<unknown> {
  return rest02Fetch<unknown>(s, '/api/outlookproxy/AddNewReportTransactionExtExchangeDLP', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sender: payload.sender,
      recipients: payload.recipients,
      files: payload.files,
      subject: payload.subject,
      body: payload.body,
      counter: payload.counter,
      cltParams: payload.cltParams,
      senderEmail: payload.senderEmail,
      token: payload.token ?? '',
      itemID: payload.itemId ?? ''
    })
  });
}

async function rest02SendLog(
  s: Settings,
  email: string | undefined,
  logContent: RestLogEntry[],
  token?: string,
  itemId?: string
): Promise<unknown> {
  return rest02Fetch<unknown>(s, '/api/outlookproxy/SendLogToServer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      email: email ?? '',
      logContent,
      token: token ?? '',
      itemID: itemId ?? ''
    })
  });
}

interface CachedToken {
  token: string;
  exp: number;
}

function decodeJwtPayload(token: string): { exp?: number; nonce?: string } {
  return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))) as {
    exp?: number;
    nonce?: string;
  };
}

async function launchGoogleAuthFlow(
  s: Settings,
  responseType: 'id_token' | 'token',
  extraParams?: Record<string, string>
): Promise<string> {
  if (!s.oauthClientId) throw new Error('OAuth client ID is not set (extension settings).');

  const nonce = responseType === 'id_token' ? crypto.randomUUID() : undefined;
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: s.oauthClientId,
    response_type: responseType,
    redirect_uri: chrome.identity.getRedirectURL(),
    scope: 'openid email profile',
    ...(nonce ? { nonce } : {}),
    ...(extraParams ?? {})
  }).toString();

  const redirected = await chrome.identity.launchWebAuthFlow({ url: url.toString(), interactive: true });
  if (!redirected) throw new Error('Sign-in was cancelled.');

  const params = new URLSearchParams(new URL(redirected).hash.slice(1));
  const tokenKey = responseType === 'id_token' ? 'id_token' : 'access_token';
  const token = params.get(tokenKey);
  if (!token) throw new Error(`Google did not return a ${tokenKey}.`);

  if (nonce) {
    const payload = decodeJwtPayload(token);
    if (payload.nonce !== nonce) throw new Error('ID token nonce mismatch.');
  }

  return token;
}

/** Google ID token via launchWebAuthFlow (implicit id_token flow). Cached until shortly before expiry. */
async function getIdToken(s: Settings): Promise<string> {
  const cached = (await chrome.storage.session.get('idToken')).idToken as CachedToken | undefined;
  if (cached && cached.exp - 60 > Date.now() / 1000) return cached.token;

  const token = await launchGoogleAuthFlow(s, 'id_token');
  const payload = decodeJwtPayload(token);
  await chrome.storage.session.set({ idToken: { token, exp: payload.exp ?? 0 } satisfies CachedToken });
  return token;
}

async function getAccessToken(s: Settings): Promise<string> {
  const cached = (await chrome.storage.session.get('accessToken')).accessToken as CachedToken | undefined;
  if (cached && cached.exp - 60 > Date.now() / 1000) return cached.token;

  const token = await launchGoogleAuthFlow(s, 'token', { prompt: 'consent' });
  const payload = new URLSearchParams();
  const url = new URL('https://oauth2.googleapis.com/tokeninfo');
  url.search = new URLSearchParams({ access_token: token }).toString();
  const resp = await fetch(url.toString());
  if (!resp.ok) throw new Error(`Google tokeninfo returned HTTP ${resp.status}`);
  const tokenInfo = (await resp.json()) as { exp?: string };
  const exp = tokenInfo.exp ? Number(tokenInfo.exp) : 0;
  await chrome.storage.session.set({ accessToken: { token, exp } satisfies CachedToken });
  return token;
}
