/**
 * IAProjectExport — Popup Script
 * Routes: popup → content script (API) → service worker (download)
 */

const $ = (sel) => document.querySelector(sel);
const btnChat = $('#btnExportChat');
const btnProject = $('#btnExportProject');
const pageStatus = $('#pageStatus');
const progressEl = $('#progress');
const progressText = $('#progressText');
const resultEl = $('#result');
const resultText = $('#resultText');
const errorEl = $('#error');
const errorText = $('#errorText');

let currentContext = null;
let activeTabId = null;

// Detect page context on popup open
async function detectContext() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab?.url) { setStatus('No active tab'); return; }

    activeTabId = tab.id;
    const url = new URL(tab.url);

    if (!url.hostname.includes('chatgpt.com') && !url.hostname.includes('chat.openai.com')) {
      setStatus('Navigate to chatgpt.com to export');
      return;
    }

    const response = await chrome.tabs.sendMessage(tab.id, { action: 'getPageContext' });
    if (!response) {
      setStatus('Refresh the ChatGPT page and try again');
      return;
    }

    currentContext = response;

    if (response.type === 'conversation') {
      setStatus('Chat detected — ready to export');
      btnChat.disabled = false;
    } else if (response.type === 'project') {
      const name = response.projectName || response.projectId;
      setStatus('Project: ' + name);
      btnChat.disabled = !response.conversationId;
      btnProject.disabled = false;
    } else {
      setStatus('Open a chat or project to export');
    }
  } catch (e) {
    setStatus('Refresh the ChatGPT page and try again');
  }
}

function setStatus(text) { pageStatus.textContent = text; }

function showProgress(msg) {
  progressEl.classList.remove('hidden');
  progressText.textContent = msg;
  resultEl.classList.add('hidden');
  errorEl.classList.add('hidden');
  btnChat.disabled = true;
  btnProject.disabled = true;
}

function showResult(msg) {
  progressEl.classList.add('hidden');
  resultEl.classList.remove('hidden');
  resultText.textContent = msg;
}

function showError(msg) {
  progressEl.classList.add('hidden');
  errorEl.classList.remove('hidden');
  errorText.textContent = msg;
}

// Export single chat
btnChat.addEventListener('click', async () => {
  if (!currentContext || !activeTabId) return;
  const conversationId = currentContext.conversationId;
  if (!conversationId) { showError('No conversation detected'); return; }

  showProgress('Fetching conversation...');

  try {
    // Ask content script to fetch + convert (it has cookies)
    const result = await chrome.tabs.sendMessage(activeTabId, {
      action: 'exportChat',
      conversationId: conversationId
    });

    if (result?.error) { showError(result.error); return; }

    showProgress('Downloading...');

    // Send to service worker for download
    await chrome.runtime.sendMessage({
      action: 'downloadMarkdown',
      markdown: result.markdown,
      filename: result.filename
    });

    showResult('Exported: ' + result.filename);
  } catch (e) {
    showError(e.message || 'Export failed');
  }
});

// Export project
btnProject.addEventListener('click', async () => {
  if (!currentContext || currentContext.type !== 'project' || !activeTabId) return;

  showProgress('Fetching project conversations...');

  try {
    const result = await chrome.tabs.sendMessage(activeTabId, {
      action: 'exportProject',
      projectId: currentContext.projectId,
      projectName: currentContext.projectName
    });

    if (result?.error) { showError(result.error); return; }

    showProgress('Generating ZIP (' + result.count + ' conversations)...');

    await chrome.runtime.sendMessage({
      action: 'downloadZip',
      files: result.files,
      folderName: result.folderName
    });

    showResult('Exported ' + result.count + ' conversations as ZIP');
  } catch (e) {
    showError(e.message || 'Export failed');
  }
});

detectContext();
