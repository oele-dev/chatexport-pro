/**
 * ChatExport Pro — Popup Script
 * Routes: popup → content script (API) → service worker (download)
 */

const $ = (sel) => document.querySelector(sel);

const platformBadge = $('#platformBadge');
const emptyState = $('#emptyState');
const chatCard = $('#chatCard');
const chatTitle = $('#chatTitle');
const btnChat = $('#btnExportChat');
const projectCard = $('#projectCard');
const projectTitle = $('#projectTitle');
const projectSub = $('#projectSub');
const btnProject = $('#btnExportProject');
const progressBar = $('#progressBar');
const progressFill = $('#progressFill');
const progressLabel = $('#progressLabel');
const progressCount = $('#progressCount');
const toast = $('#toast');
const toastIcon = $('#toastIcon');
const toastText = $('#toastText');
const toastRetry = $('#toastRetry');

let currentContext = null;
let activeTabId = null;
let lastAction = null;
let toastTimer = null;

// Listen for progress updates from content script
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.action === 'exportProgress') {
    updateProgress(msg.current, msg.total);
  }
});

async function detectContext() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) { showEmpty(); return; }

    activeTabId = tab.id;
    const url = new URL(tab.url);

    if (!url.hostname.includes('chatgpt.com') && !url.hostname.includes('chat.openai.com')) {
      showEmpty();
      return;
    }

    platformBadge.classList.remove('hidden');

    const response = await chrome.tabs.sendMessage(tab.id, { action: 'getPageContext' });
    if (!response) {
      showEmpty();
      return;
    }

    currentContext = response;

    if (response.type === 'conversation') {
      chatCard.classList.remove('hidden');
      chatTitle.textContent = document.title?.replace(' | ChatGPT', '').replace('ChatGPT - ', '') || 'Conversation';
      // Fetch actual title from content script context
      fetchChatTitle();
    } else if (response.type === 'project') {
      const name = response.projectName || response.projectId;
      projectCard.classList.remove('hidden');
      projectTitle.textContent = name;
      projectSub.textContent = 'ZIP archive';
      if (response.conversationId) {
        chatCard.classList.remove('hidden');
        chatTitle.textContent = 'Current conversation';
      }
    } else {
      showEmpty();
    }
  } catch (e) {
    showEmpty();
  }
}

function showEmpty() {
  emptyState.classList.remove('hidden');
}

async function fetchChatTitle() {
  // Try to get a better title from the tab
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab?.title) {
      const clean = tab.title.replace(' | ChatGPT', '').replace('ChatGPT - ', '').trim();
      if (clean && clean !== 'ChatGPT') {
        chatTitle.textContent = clean;
      }
    }
  } catch (e) { /* ignore */ }
}

function showProgress(current, total) {
  progressBar.classList.remove('hidden');
  updateProgress(current, total);
}

function updateProgress(current, total) {
  const pct = total > 0 ? Math.round((current / total) * 100) : 0;
  progressFill.style.width = pct + '%';
  progressCount.textContent = current + '/' + total;
}

function hideProgress() {
  progressBar.classList.add('hidden');
  progressFill.style.width = '0%';
}

function showToast(type, message, retryFn) {
  clearTimeout(toastTimer);
  toast.className = 'toast toast-' + type;
  toastIcon.textContent = type === 'success' ? '✓' : '✕';
  toastText.textContent = message;

  if (retryFn) {
    toastRetry.classList.remove('hidden');
    toastRetry.onclick = retryFn;
  } else {
    toastRetry.classList.add('hidden');
  }

  if (type === 'success') {
    toastTimer = setTimeout(() => { toast.classList.add('hidden'); }, 3000);
  }
}

function setExporting(exporting) {
  btnChat.disabled = exporting;
  btnProject.disabled = exporting;
}

// Export single chat
async function doExportChat() {
  if (!currentContext || !activeTabId) return;
  const conversationId = currentContext.conversationId;
  if (!conversationId) { showToast('error', 'No conversation detected'); return; }

  setExporting(true);
  toast.classList.add('hidden');
  showProgress(0, 1);
  lastAction = 'chat';

  try {
    const result = await chrome.tabs.sendMessage(activeTabId, {
      action: 'exportChat',
      conversationId: conversationId
    });

    if (result?.error) throw new Error(result.error);

    updateProgress(1, 1);

    await chrome.runtime.sendMessage({
      action: 'downloadMarkdown',
      markdown: result.markdown,
      filename: result.filename
    });

    hideProgress();
    showToast('success', 'Exported: ' + result.filename);
  } catch (e) {
    hideProgress();
    showToast('error', e.message || 'Export failed', doExportChat);
  } finally {
    setExporting(false);
  }
}

// Export project
async function doExportProject() {
  if (!currentContext || currentContext.type !== 'project' || !activeTabId) return;

  setExporting(true);
  toast.classList.add('hidden');
  showProgress(0, 1);
  lastAction = 'project';

  try {
    const result = await chrome.tabs.sendMessage(activeTabId, {
      action: 'exportProject',
      projectId: currentContext.projectId,
      projectName: currentContext.projectName
    });

    if (result?.error) throw new Error(result.error);

    updateProgress(result.count, result.count);

    await chrome.runtime.sendMessage({
      action: 'downloadZip',
      files: result.files,
      folderName: result.folderName
    });

    hideProgress();
    showToast('success', 'Exported ' + result.count + ' conversations as ZIP');
  } catch (e) {
    hideProgress();
    showToast('error', e.message || 'Export failed', doExportProject);
  } finally {
    setExporting(false);
  }
}

btnChat.addEventListener('click', doExportChat);
btnProject.addEventListener('click', doExportProject);

detectContext();
