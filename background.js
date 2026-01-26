chrome.action.onClicked.addListener(async () => {
  await chrome.storage.local.set({ ytRouletteAutoRun: true });
  chrome.tabs.create({ url: 'https://www.youtube.com/feed/channels' });
});