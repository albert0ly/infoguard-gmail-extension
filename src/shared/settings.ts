export interface Settings {
  apiMode: 'mock' | 'live';
  apiBaseUrl: string;
  oauthClientId: string;
  rest02BaseUrl: string;
  marker: string;
  anchorSelector: string;
  theme: 'old' | 'new';
}

export const DEFAULTS: Settings = {
  apiMode: 'mock',
  apiBaseUrl: '',
  oauthClientId: '',
  rest02BaseUrl: 'https://localhost:7043',
  marker: 'This message was sent securely and encrypted by the InfoBay System.\n##Reference##: ${Guid}',
  anchorSelector: '',
  theme: 'new'
};

export async function getSettings(): Promise<Settings> {
  const s = await chrome.storage.sync.get(DEFAULTS as unknown as Record<string, unknown>);
  return { ...DEFAULTS, ...(s as Partial<Settings>) };
}

export async function saveSettings(s: Settings): Promise<void> {
  await chrome.storage.sync.set(s as unknown as Record<string, unknown>);
}
