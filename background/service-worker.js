/**
 * IAProjectExport — Background Service Worker
 * Handles file downloads using data: URLs (no Blob/createObjectURL in SW)
 */

importScripts('../lib/jszip.min.js');

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === 'downloadMarkdown') {
    downloadMarkdown(msg.markdown, msg.filename);
    sendResponse({ success: true });
  }

  if (msg.action === 'downloadZip') {
    generateAndDownloadZip(msg.files, msg.folderName)
      .then(() => sendResponse({ success: true }))
      .catch(e => sendResponse({ error: e.message }));
    return true; // async
  }
});

function downloadMarkdown(markdown, filename) {
  // Encode as base64 data URL (service workers can't use createObjectURL)
  const base64 = btoa(unescape(encodeURIComponent(markdown)));
  const dataUrl = 'data:text/markdown;base64,' + base64;

  chrome.downloads.download({
    url: dataUrl,
    filename: filename,
    saveAs: true
  });
}

async function generateAndDownloadZip(files, folderName) {
  const zip = new JSZip();

  for (const file of files) {
    zip.file(file.path, file.content);
  }

  const base64 = await zip.generateAsync({ type: 'base64' });
  const dataUrl = 'data:application/zip;base64,' + base64;

  chrome.downloads.download({
    url: dataUrl,
    filename: folderName + '.zip',
    saveAs: true
  });
}
