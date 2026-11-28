/**
 * Design Mate — MV3 Background Service Worker
 * Ephemeral, stateless: all persistent data lives in chrome.storage.local.
 */

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get([
    'colors',
    'typography',
    'recentColors',
    'lastPickedColor',
    'lastInspectedType',
    'lastInspectedSpacing'
  ]);

  const defaults = {};
  if (!Array.isArray(existing.colors)) defaults.colors = [];
  if (!Array.isArray(existing.typography)) defaults.typography = [];
  if (!Array.isArray(existing.recentColors)) defaults.recentColors = [];
  if (existing.lastPickedColor === undefined) defaults.lastPickedColor = null;
  if (existing.lastInspectedType === undefined) defaults.lastInspectedType = null;
  if (existing.lastInspectedSpacing === undefined) defaults.lastInspectedSpacing = null;

  if (Object.keys(defaults).length > 0) {
    await chrome.storage.local.set(defaults);
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (!message || !message.type) return;

  (async () => {
    try {
      switch (message.type) {
        case 'SAVE_COLOR_TOKEN': {
          const { colors = [] } = await chrome.storage.local.get('colors');
          const token = message.payload;
          const filtered = colors.filter((c) => c.hex !== token.hex);
          const updated = [token, ...filtered].slice(0, 200);
          await chrome.storage.local.set({ colors: updated });
          sendResponse({ ok: true, colors: updated });
          break;
        }

        case 'SAVE_TYPOGRAPHY_TOKEN': {
          const { typography = [] } = await chrome.storage.local.get('typography');
          const token = message.payload;
          const signature = `${token.primaryFont}|${token.fontSize}|${token.fontWeight}|${token.colorHex}`;
          const filtered = typography.filter(
            (t) => `${t.primaryFont}|${t.fontSize}|${t.fontWeight}|${t.colorHex}` !== signature
          );
          const updated = [token, ...filtered].slice(0, 200);
          await chrome.storage.local.set({ typography: updated });
          sendResponse({ ok: true, typography: updated });
          break;
        }

        case 'SET_LAST_INSPECTED_TYPE': {
          await chrome.storage.local.set({ lastInspectedType: message.payload });
          sendResponse({ ok: true });
          break;
        }

        case 'SET_LAST_INSPECTED_SPACING': {
          await chrome.storage.local.set({ lastInspectedSpacing: message.payload });
          sendResponse({ ok: true });
          break;
        }

        case 'INSPECTOR_STATE_CHANGED': {
          const tabId = message.tabId ?? sender.tab?.id;
          if (typeof tabId === 'number') {
            if (message.active) {
              await chrome.action.setBadgeText({ tabId, text: 'ON' });
              await chrome.action.setBadgeBackgroundColor({ tabId, color: '#ABDF75' });
              await chrome.action.setBadgeTextColor({ tabId, color: '#0B0D0A' });
            } else {
              await chrome.action.setBadgeText({ tabId, text: '' });
            }
          }
          sendResponse({ ok: true });
          break;
        }

        default:
          sendResponse({ ok: false, error: 'Unknown message type' });
      }
    } catch (err) {
      sendResponse({ ok: false, error: err?.message || 'Service worker error' });
    }
  })();

  return true;
});

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  if (changeInfo.status === 'loading') {
    try {
      await chrome.action.setBadgeText({ tabId, text: '' });
    } catch {
      // Tab may have been closed
    }
  }
});
