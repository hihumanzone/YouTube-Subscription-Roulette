(function() {
  'use strict';

  const BUTTON_ID = 'subscription-roulette-btn';
  const CONTAINER_ID = 'subscription-roulette-container';
  const CHANNELS_PATH = '/feed/channels';
  const STORAGE_KEY = 'yt_roulette_pending';
  const IS_MOBILE = location.hostname === 'm.youtube.com';

  let isProcessing = false;
  let lastUrl = location.href;

  // Initialization
  function init() {
    injectButtonIfNeeded();
    observeUrlChanges();
    runPendingRoulette();
    runAutoTrigger();
  }

  // URL helpers
  function isSubscriptionPage() {
    const path = location.pathname;
    return path.includes('/feed/channels') || path.includes('/feed/subscriptions');
  }

  function isChannelsPage() {
    return location.pathname.includes(CHANNELS_PATH);
  }

  function normalizeUrl(href) {
    try {
      const u = new URL(href);
      return u.origin + u.pathname;
    } catch {
      return href;
    }
  }

  // Button management
  function injectButtonIfNeeded() {
    if (!isSubscriptionPage()) {
      document.getElementById(CONTAINER_ID)?.remove();
      return;
    }

    if (document.getElementById(BUTTON_ID)) return;

    const pageManager = document.querySelector(
      IS_MOBILE ? 'ytm-browse, ytm-page-manager' : 'ytd-page-manager'
    );

    if (!pageManager) {
      setTimeout(injectButtonIfNeeded, 1000);
      return;
    }

    const container = document.createElement('div');
    container.id = CONTAINER_ID;
    if (IS_MOBILE) {
      container.style.cssText = 'position:fixed;bottom:80px;right:20px;z-index:9999';
    }

    const button = document.createElement('button');
    button.id = BUTTON_ID;
    button.textContent = '🎲 Subscription Roulette';
    button.title = 'Pick a random channel from your subscriptions';
    button.onclick = onButtonClick;

    container.appendChild(button);
    document.body.appendChild(container);
  }

  function setButtonState(text, disabled) {
    const button = document.getElementById(BUTTON_ID);
    if (!button) return;
    button.textContent = text;
    button.disabled = disabled;
  }

  // Channel extraction
  function extractChannels() {
    const seen = new Set();
    const channels = [];

    const selectors = IS_MOBILE
      ? ['ytm-compact-channel-renderer', 'ytm-channel-renderer', 'ytm-grid-channel-renderer']
      : ['ytd-channel-renderer', 'ytd-grid-channel-renderer'];

    for (const selector of selectors) {
      const elements = document.querySelectorAll(selector);
      for (const el of elements) {
        const channel = parseChannelElement(el, seen);
        if (channel) channels.push(channel);
      }
      if (channels.length > 0) return channels;
    }

    // Mobile fallback: scan all channel links
    if (IS_MOBILE) {
      const links = document.querySelectorAll('a[href*="/channel/"], a[href*="/@"]');
      for (const link of links) {
        const channel = parseChannelLink(link, seen);
        if (channel) channels.push(channel);
      }
    }

    return channels;
  }

  function parseChannelElement(el, seen) {
    const link = el.querySelector('a[href*="/channel/"], a[href*="/@"], a#main-link, a#avatar-link');
    if (!link?.href || link.href.includes('/watch')) return null;

    const url = normalizeUrl(link.href);
    const key = url.replace('m.youtube.com', 'www.youtube.com');
    if (seen.has(key)) return null;
    seen.add(key);

    const nameEl = el.querySelector(
      '#channel-title, yt-formatted-string#text, #text, span#title, h3, .channel-name, [class*="title"], [class*="headline"]'
    );
    const name = nameEl?.textContent?.trim() || 'Unknown Channel';

    return { name, url };
  }

  function parseChannelLink(link, seen) {
    if (!link.href || link.href.includes('/watch')) return null;

    const url = normalizeUrl(link.href);
    const key = url.replace('m.youtube.com', 'www.youtube.com');
    if (seen.has(key)) return null;

    let name = link.textContent.trim().replace(/\s+/g, ' ');
    if (!name) {
      const parent = link.closest('ytm-compact-channel-renderer, ytm-channel-renderer');
      const nameEl = parent?.querySelector('h3, .channel-name, [class*="title"], [class*="name"]');
      name = nameEl?.textContent?.trim().replace(/\s+/g, ' ') || '';
    }

    if (!name || name === 'Unknown Channel') return null;

    seen.add(key);
    return { name, url };
  }

  async function loadMoreChannels() {
    const scrollY = window.scrollY;
    window.scrollTo(0, document.body.scrollHeight);
    await new Promise(r => setTimeout(r, 2000));
    window.scrollTo(0, scrollY);
  }

  // Core roulette logic
  async function runRoulette() {
    isProcessing = true;
    setButtonState('Finding channels...', true);

    try {
      let channels = extractChannels();

      if (channels.length === 0) {
        await loadMoreChannels();
        channels = extractChannels();
      }

      if (channels.length === 0) {
        showNotification('No channels found. Scroll down and try again.');
        isProcessing = false;
        setButtonState('🎲 Subscription Roulette', false);
        return;
      }

      const selected = channels[Math.floor(Math.random() * channels.length)];
      const displayName = selected.name.length > 30 
        ? selected.name.slice(0, 30) + '...' 
        : selected.name;

      setButtonState('🎯 Going to: ' + displayName, true);
      setTimeout(() => { location.href = selected.url; }, 500);

    } catch (e) {
      console.error('Roulette Error:', e);
      showNotification('An error occurred. Please try again.');
      isProcessing = false;
      setButtonState('🎲 Subscription Roulette', false);
    }
  }

  // Event handlers
  function onButtonClick() {
    if (isProcessing) return;

    if (!isChannelsPage()) {
      setButtonState('Redirecting...', true);
      sessionStorage.setItem(STORAGE_KEY, 'true');
      location.href = `https://${IS_MOBILE ? 'm' : 'www'}.youtube.com${CHANNELS_PATH}`;
      return;
    }

    runRoulette();
  }

  function runPendingRoulette() {
    if (sessionStorage.getItem(STORAGE_KEY) !== 'true' || !isChannelsPage()) return;
    sessionStorage.removeItem(STORAGE_KEY);

    setTimeout(() => {
      const button = document.getElementById(BUTTON_ID);
      if (button) {
        button.click();
      } else {
        setTimeout(() => document.getElementById(BUTTON_ID)?.click(), 1000);
      }
    }, 1500);
  }

  async function runAutoTrigger() {
    if (!chrome?.storage?.local || !isChannelsPage()) return;

    const { ytRouletteAutoRun } = await chrome.storage.local.get('ytRouletteAutoRun');
    if (!ytRouletteAutoRun) return;

    await chrome.storage.local.remove('ytRouletteAutoRun');
    setTimeout(runRoulette, 1500);
  }

  // URL change observer
  function observeUrlChanges() {
    let debounceTimer;
    new MutationObserver(() => {
      if (location.href === lastUrl) return;
      lastUrl = location.href;

      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(() => {
        injectButtonIfNeeded();
        runPendingRoulette();
        runAutoTrigger();
      }, 500);
    }).observe(document.body, { subtree: true, childList: true });
  }

  // Notification
  function showNotification(message) {
    const el = document.createElement('div');
    el.textContent = message;
    el.style.cssText = `
      position:fixed;
      top:${IS_MOBILE ? 20 : 80}px;
      left:50%;
      transform:translateX(-50%);
      z-index:10000;
      padding:12px 24px;
      background:#c00;
      color:#fff;
      border-radius:8px;
      font-size:14px;
      max-width:${IS_MOBILE ? '90%' : '400px'};
      text-align:center
    `;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  // Start
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();