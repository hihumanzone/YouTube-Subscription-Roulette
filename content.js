/**
 * YouTube Subscription Roulette
 * Randomly selects a channel from your YouTube subscriptions
 * Compatible with both desktop (www.youtube.com) and mobile (m.youtube.com)
 */

(function() {
  'use strict';

  // ============================================================================
  // Configuration
  // ============================================================================

  const CONFIG = {
    BUTTON_ID: 'subscription-roulette-btn',
    CONTAINER_ID: 'subscription-roulette-container',
    VALID_PATHS: ['/feed/channels', '/feed/subscriptions'],
    CHANNELS_PATH: '/feed/channels',
    STORAGE_KEY: 'yt_roulette_pending',
    DELAYS: {
      SHOW_COUNT: 800,
      SHOW_SELECTION: 700,
      RETRY_INJECT: 1000,
      SCROLL_WAIT: 2000,
      PAGE_LOAD: 1500
    },
    MOBILE_POSITION: {
      bottom: '20px',
      right: '20px'
    }
  };

  // ============================================================================
  // State
  // ============================================================================

  let isProcessing = false;
  let lastUrl = location.href;
  const isMobile = window.location.hostname === 'm.youtube.com';

  // ============================================================================
  // Initialization
  // ============================================================================

  function init() {
    checkAndInjectButton();
    observeUrlChanges();
    handlePendingRoulette();
  }

  // ============================================================================
  // Button Management
  // ============================================================================

  function checkAndInjectButton() {
    if (!isOnSubscriptionPage()) {
      removeButton();
      return;
    }

    if (document.getElementById(CONFIG.BUTTON_ID)) return;

    const pageManager = isMobile 
      ? document.querySelector('ytm-browse, ytm-page-manager')
      : document.querySelector('ytd-page-manager');
      
    if (!pageManager) {
      setTimeout(checkAndInjectButton, CONFIG.DELAYS.RETRY_INJECT);
      return;
    }

    injectButton();
  }

  function injectButton() {
    const container = document.createElement('div');
    container.id = CONFIG.CONTAINER_ID;
    
    const button = document.createElement('button');
    button.id = CONFIG.BUTTON_ID;
    button.innerHTML = '🎲 Subscription Roulette';
    button.title = 'Pick a random channel from your subscriptions';
    button.addEventListener('click', handleButtonClick);
    
    container.appendChild(button);
    document.body.appendChild(container);
    
    if (isMobile) {
      Object.assign(container.style, {
        position: 'fixed',
        bottom: CONFIG.MOBILE_POSITION.bottom,
        right: CONFIG.MOBILE_POSITION.right,
        zIndex: '9999'
      });
    }
  }

  function removeButton() {
    const container = document.getElementById(CONFIG.CONTAINER_ID);
    if (container) container.remove();
  }

  function updateButton(text, showSpinner = false, disabled = false) {
    const button = document.getElementById(CONFIG.BUTTON_ID);
    if (!button) return;
    
    button.disabled = disabled;
    button.style.opacity = disabled ? '0.8' : '1';
    button.innerHTML = showSpinner ? getSpinnerHTML(text) : text;
  }

  function resetButton() {
    isProcessing = false;
    updateButton('🎲 Subscription Roulette');
  }

  function getSpinnerHTML(text) {
    return `
      <svg class="spinning" viewBox="0 0 24 24" width="20" height="20" style="margin-right: 6px; vertical-align: middle;">
        <path fill="currentColor" d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/>
      </svg>
      ${text}
    `;
  }

  // ============================================================================
  // Navigation & Routing
  // ============================================================================

  function isOnSubscriptionPage() {
    return CONFIG.VALID_PATHS.some(path => window.location.pathname.includes(path));
  }

  function isOnChannelsPage() {
    return window.location.pathname.includes(CONFIG.CHANNELS_PATH);
  }

  function redirectToChannelsPage() {
    updateButton('Redirecting...', true, true);
    sessionStorage.setItem(CONFIG.STORAGE_KEY, 'true');
    
    const channelsUrl = `https://${isMobile ? 'm' : 'www'}.youtube.com${CONFIG.CHANNELS_PATH}`;
    window.location.href = channelsUrl;
  }

  async function handlePendingRoulette() {
    if (sessionStorage.getItem(CONFIG.STORAGE_KEY) !== 'true') return;
    if (!isOnChannelsPage()) return;
    
    sessionStorage.removeItem(CONFIG.STORAGE_KEY);
    await sleep(CONFIG.DELAYS.PAGE_LOAD);
    
    const button = document.getElementById(CONFIG.BUTTON_ID);
    if (button) {
      button.click();
    } else {
      setTimeout(() => {
        const btn = document.getElementById(CONFIG.BUTTON_ID);
        if (btn) btn.click();
      }, CONFIG.DELAYS.RETRY_INJECT);
    }
  }

  // ============================================================================
  // Event Handlers
  // ============================================================================

  async function handleButtonClick() {
    if (isProcessing) return;
    
    if (!isOnChannelsPage()) {
      redirectToChannelsPage();
      return;
    }
    
    await performRoulette();
  }

  async function performRoulette() {
    isProcessing = true;
    
    try {
      updateButton('Finding channels...', true, true);
      
      const channels = await getChannels();
      
      if (channels.length === 0) {
        showNotification('No channels found. Please scroll down to load more and try again.');
        resetButton();
        return;
      }
      
      updateButton(`Found ${channels.length} channel${channels.length !== 1 ? 's' : ''}! Picking one...`, true, true);
      await sleep(CONFIG.DELAYS.SHOW_COUNT);
      
      const selected = selectRandom(channels);
      const displayName = truncate(selected.name, 30);
      
      updateButton(`🎯 Going to: ${displayName}`, false, true);
      await sleep(CONFIG.DELAYS.SHOW_SELECTION);
      
      window.location.href = selected.url;
      
    } catch (error) {
      console.error('Subscription Roulette Error:', error);
      showNotification('An error occurred. Please try again.');
      resetButton();
    }
  }

  // ============================================================================
  // Channel Extraction
  // ============================================================================

  async function getChannels() {
    let channels = await extractChannels();
    
    if (channels.length === 0) {
      await loadMoreChannels();
      channels = await extractChannels();
    }
    
    return deduplicateChannels(channels);
  }

  async function extractChannels() {
    return isMobile ? extractMobileChannels() : extractDesktopChannels();
  }

  function extractDesktopChannels() {
    const selectors = [
      'ytd-channel-renderer',
      'ytd-grid-channel-renderer',
      'ytd-item-section-renderer ytd-channel-renderer'
    ];
    
    for (const selector of selectors) {
      const elements = document.querySelectorAll(selector);
      if (elements.length > 0) {
        return parseChannelElements(elements);
      }
    }
    
    return [];
  }

  function extractMobileChannels() {
    const selectors = [
      'ytm-compact-channel-renderer',
      'ytm-channel-renderer',
      'ytm-grid-channel-renderer'
    ];
    
    for (const selector of selectors) {
      const elements = document.querySelectorAll(selector);
      if (elements.length > 0) {
        return parseChannelElements(elements);
      }
    }
    
    // Fallback: extract from all channel links
    return parseChannelLinks(document.querySelectorAll('a[href*="/channel/"], a[href*="/@"]'));
  }

  function parseChannelElements(elements) {
    const channels = [];
    
    elements.forEach(element => {
      const channel = isMobile 
        ? parseMobileChannelElement(element)
        : parseDesktopChannelElement(element);
        
      if (channel) channels.push(channel);
    });
    
    return channels;
  }

  function parseDesktopChannelElement(element) {
    const link = element.querySelector('a#main-link, a#avatar-link, a.ytd-channel-renderer, a#endpoint');
    if (!link?.href || link.href.includes('/watch')) return null;
    
    const nameElement = element.querySelector(
      '#channel-title, ' +
      'yt-formatted-string#text, ' +
      '#text.ytd-channel-name, ' +
      'span#title'
    );
    
    const name = nameElement?.textContent.trim() || 'Unknown Channel';
    
    return {
      name,
      url: normalizeUrl(link.href)
    };
  }

  function parseMobileChannelElement(element) {
    let link = element.querySelector('a[href*="/channel/"], a[href*="/@"]');
    if (!link && element.tagName === 'A') link = element;
    
    if (!link?.href || link.href.includes('/watch')) return null;
    
    const nameElement = element.querySelector('h3, .channel-name, [class*="title"], [class*="headline"]');
    const name = nameElement?.textContent.trim() || 'Unknown Channel';
    
    return {
      name,
      url: normalizeUrl(link.href)
    };
  }

  function parseChannelLinks(links) {
    const channels = [];
    const seen = new Set();
    
    links.forEach(link => {
      if (!link.href || link.href.includes('/watch')) return;
      
      const url = normalizeUrl(link.href);
      if (seen.has(url)) return;
      
      let name = link.textContent.trim();
      
      if (!name) {
        const parent = link.closest('ytm-compact-channel-renderer, ytm-channel-renderer');
        const nameElement = parent?.querySelector('h3, .channel-name, [class*="title"], [class*="name"]');
        if (nameElement) name = nameElement.textContent.trim();
      }
      
      name = name.replace(/\s+/g, ' ').trim();
      
      if (name && name !== 'Unknown Channel') {
        channels.push({ name, url });
        seen.add(url);
      }
    });
    
    return channels;
  }

  function deduplicateChannels(channels) {
    const seen = new Set();
    
    return channels.filter(channel => {
      if (!channel.url || !channel.name) return false;
      
      const normalized = channel.url.replace('m.youtube.com', 'www.youtube.com');
      if (seen.has(normalized)) return false;
      
      seen.add(normalized);
      return true;
    });
  }

  async function loadMoreChannels() {
    const currentScroll = window.scrollY;
    window.scrollTo(0, document.body.scrollHeight);
    await sleep(CONFIG.DELAYS.SCROLL_WAIT);
    window.scrollTo(0, currentScroll);
  }

  // ============================================================================
  // URL Change Detection
  // ============================================================================

  function observeUrlChanges() {
    new MutationObserver(() => {
      const url = location.href;
      if (url !== lastUrl) {
        lastUrl = url;
        setTimeout(() => {
          checkAndInjectButton();
          handlePendingRoulette();
        }, CONFIG.DELAYS.RETRY_INJECT);
      }
    }).observe(document.body, {
      subtree: true,
      childList: true
    });
  }

  // ============================================================================
  // UI Helpers
  // ============================================================================

  function showNotification(message) {
    const notification = document.createElement('div');
    notification.textContent = message;
    
    Object.assign(notification.style, {
      position: 'fixed',
      top: isMobile ? '20px' : '80px',
      left: '50%',
      transform: 'translateX(-50%)',
      zIndex: '10000',
      padding: '12px 24px',
      background: '#ff0000',
      color: '#ffffff',
      borderRadius: '8px',
      fontSize: isMobile ? '12px' : '14px',
      maxWidth: isMobile ? '90%' : '400px',
      textAlign: 'center',
      boxShadow: '0 2px 8px rgba(0,0,0,0.3)'
    });
    
    document.body.appendChild(notification);
    setTimeout(() => notification.remove(), 3000);
  }

  // ============================================================================
  // Utilities
  // ============================================================================

  function normalizeUrl(url) {
    try {
      const urlObj = new URL(url);
      return urlObj.origin + urlObj.pathname;
    } catch {
      return url;
    }
  }

  function selectRandom(array) {
    return array[Math.floor(Math.random() * array.length)];
  }

  function truncate(text, maxLength) {
    return text.length <= maxLength ? text : text.substring(0, maxLength) + '...';
  }

  function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // ============================================================================
  // Start
  // ============================================================================

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();