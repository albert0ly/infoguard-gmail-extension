import { DEFAULTS, getSettings, saveSettings, type Settings } from './shared/settings';
import { EXTENSION_BUILD_ID, EXTENSION_VERSION } from './shared/generated-version';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;

function applyTheme(theme: Settings['theme']): void {
  document.body.classList.toggle('theme-old', theme === 'old');
  document.body.classList.toggle('theme-new', theme === 'new');
  $('pageIntro').textContent =
    theme === 'new'
      ? 'Configure API access, Gmail integration, and the UI theme. The new theme applies across the extension UI, while the old theme preserves the current look.'
      : 'InfoGuard for Gmail - settings';
}

async function load() {
  const s = await getSettings();
  applyTheme(s.theme);
  $<HTMLSelectElement>('theme').value = s.theme;
  $<HTMLSelectElement>('apiMode').value = s.apiMode;
  $<HTMLInputElement>('apiBaseUrl').value = s.apiBaseUrl;
  $<HTMLInputElement>('oauthClientId').value = s.oauthClientId;
  $<HTMLInputElement>('rest02BaseUrl').value = s.rest02BaseUrl;
  $<HTMLTextAreaElement>('marker').value = s.marker;
  $<HTMLInputElement>('anchorSelector').value = s.anchorSelector;
  $('redirect').textContent = chrome.identity.getRedirectURL();
  $('versionMeta').textContent = `Version ${EXTENSION_VERSION} · Build ${EXTENSION_BUILD_ID}`;
}

$('save').addEventListener('click', async () => {
  const status = $('status');
  const s: Settings = {
    theme: $<HTMLSelectElement>('theme').value as Settings['theme'],
    apiMode: $<HTMLSelectElement>('apiMode').value as Settings['apiMode'],
    apiBaseUrl: $<HTMLInputElement>('apiBaseUrl').value.trim(),
    oauthClientId: $<HTMLInputElement>('oauthClientId').value.trim(),
    rest02BaseUrl: $<HTMLInputElement>('rest02BaseUrl').value.trim(),
    marker: $<HTMLTextAreaElement>('marker').value.trim() || DEFAULTS.marker,
    anchorSelector: $<HTMLInputElement>('anchorSelector').value.trim()
  };
  try {
    if (s.apiMode === 'live' && s.apiBaseUrl) {
      const origin = new URL(s.apiBaseUrl).origin + '/*';
      const ok = await chrome.permissions.request({ origins: [origin] });
      if (!ok) throw new Error('Permission to call the API origin was denied.');
    }
    await saveSettings(s);
    applyTheme(s.theme);
    status.textContent = 'Saved.';
  } catch (e) {
    status.textContent = 'Error: ' + (e as Error).message;
  }
});

$<HTMLSelectElement>('theme').addEventListener('change', () => {
  applyTheme($<HTMLSelectElement>('theme').value as Settings['theme']);
});

load();
