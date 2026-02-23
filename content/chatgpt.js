/**
 * ChatExport Pro — Content Script for ChatGPT
 * Runs in chatgpt.com origin → has cookie access for API calls
 */

(function() {
  'use strict';

  // === URL Parsing ===

  function getPageContext() {
    const url = window.location.href;
    const pathname = window.location.pathname;

    // Single conversation: /c/{id}
    const convMatch = pathname.match(/^\/c\/([a-f0-9-]+)/);
    if (convMatch) {
      return { type: 'conversation', conversationId: convMatch[1], url };
    }

    // GPT/Project: /g/{slug} optionally /c/{conv_id}
    const gptMatch = pathname.match(/^\/g\/([a-zA-Z0-9_-]+)/);
    if (gptMatch) {
      const convInProject = pathname.match(/\/c\/([a-f0-9-]+)/);
      return {
        type: 'project',
        projectId: gptMatch[1],
        projectName: getProjectNameFromDOM(),
        conversationId: convInProject ? convInProject[1] : null,
        url
      };
    }

    // Newer project URL: /project/{id}
    const projMatch = pathname.match(/^\/project\/([a-f0-9-]+)/);
    if (projMatch) {
      const convInProject = pathname.match(/\/c\/([a-f0-9-]+)/);
      return {
        type: 'project',
        projectId: projMatch[1],
        projectName: getProjectNameFromDOM(),
        conversationId: convInProject ? convInProject[1] : null,
        url
      };
    }

    return { type: 'unknown', url };
  }

  function getProjectNameFromDOM() {
    // Check all h1s — skip "ChatGPT"
    const h1s = document.querySelectorAll('h1');
    for (const h1 of h1s) {
      const text = h1.textContent?.trim();
      if (text && text !== 'ChatGPT' && text.length < 200) {
        return text;
      }
    }
    // Fallback: document title
    const title = document.title?.replace(' | ChatGPT', '').replace('ChatGPT - ', '').trim();
    if (title && title !== 'ChatGPT') return title;
    // Fallback: extract from URL slug (e.g. g-p-xxx-dr-edicxon-gelviz → dr edicxon gelviz)
    const slugMatch = window.location.pathname.match(/\/g\/g-p-[a-f0-9]+-(.+?)(?:\/|$)/);
    if (slugMatch) return slugMatch[1].replace(/-/g, ' ');
    return null;
  }

  // === ChatGPT API (runs in page origin, has cookies) ===

  async function getToken() {
    const res = await fetch('https://chatgpt.com/api/auth/session', { credentials: 'include' });
    if (!res.ok) throw new Error('Auth failed: ' + res.status);
    const data = await res.json();
    if (!data.accessToken) throw new Error('No access token');
    return data.accessToken;
  }

  async function api(path, token) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000);
    try {
      const res = await fetch('https://chatgpt.com/backend-api' + path, {
        headers: { 'Authorization': 'Bearer ' + token },
        credentials: 'include',
        signal: controller.signal
      });
      if (!res.ok) throw new Error('API ' + res.status + ': ' + path);
      return res.json();
    } catch (e) {
      if (e.name === 'AbortError') throw new Error('Request timed out: ' + path);
      throw e;
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function fetchAllConversations(token) {
    const all = [];
    let offset = 0;
    while (true) {
      const data = await api('/conversations?offset=' + offset + '&limit=100', token);
      all.push(...data.items);
      if (all.length >= data.total || data.items.length < 100) break;
      offset += 100;
    }
    return all;
  }

  // === Markdown Conversion ===

  function formatDate(ts) {
    if (!ts) return 'unknown-date';
    const d = new Date(typeof ts === 'number' ? ts * 1000 : ts);
    return d.toISOString().split('T')[0];
  }

  function formatDateTime(ts) {
    if (!ts) return '';
    const d = new Date(typeof ts === 'number' ? ts * 1000 : ts);
    return d.toISOString().replace('T', ' ').split('.')[0];
  }

  function linearizeMessages(mapping) {
    // Find root (no parent)
    let rootId = null;
    for (const [id, node] of Object.entries(mapping)) {
      if (!node.parent) { rootId = id; break; }
    }
    if (!rootId) return [];

    const messages = [];
    let currentId = rootId;
    while (currentId) {
      const node = mapping[currentId];
      if (node?.message) {
        const msg = node.message;
        const role = msg.author?.role;
        if (role === 'user' || role === 'assistant') {
          const content = extractContent(msg.content);
          if (content.trim()) {
            messages.push({
              role, content,
              timestamp: msg.create_time,
              model: msg.metadata?.model_slug || null
            });
          }
        }
      }
      const children = node?.children || [];
      currentId = children.length > 0 ? children[children.length - 1] : null;
    }
    return messages;
  }

  function extractContent(content) {
    if (!content) return '';
    if (content.content_type === 'text') {
      return (content.parts || []).filter(p => typeof p === 'string').join('\n');
    }
    if (content.content_type === 'code') {
      const lang = content.language || '';
      const text = content.text || (content.parts || []).join('\n');
      return '```' + lang + '\n' + text + '\n```';
    }
    if (content.content_type === 'execution_output') {
      const text = content.text || (content.parts || []).join('\n');
      return '```\n' + text + '\n```';
    }
    if (content.content_type === 'multimodal_text') {
      return (content.parts || []).map(p => {
        if (typeof p === 'string') return p;
        if (p.content_type === 'image_asset_pointer') return '![image](' + (p.asset_pointer || 'image') + ')';
        return '';
      }).join('\n');
    }
    if (content.parts) {
      return content.parts.filter(p => typeof p === 'string').join('\n');
    }
    return '';
  }

  function toMarkdown(conv) {
    const title = conv.title || 'Untitled';
    const created = formatDate(conv.create_time);
    const updated = formatDate(conv.update_time);
    const messages = linearizeMessages(conv.mapping || {});
    const model = messages.find(m => m.model)?.model || 'unknown';

    let md = '---\n';
    md += 'title: "' + title.replace(/"/g, '\\"') + '"\n';
    md += 'source: chatgpt\n';
    md += 'model: ' + model + '\n';
    md += 'created: ' + created + '\n';
    md += 'updated: ' + updated + '\n';
    md += '---\n\n';
    md += '# ' + title + '\n\n';

    for (const msg of messages) {
      const roleLabel = msg.role === 'user' ? 'User' : 'Assistant';
      const time = msg.timestamp ? formatDateTime(msg.timestamp) : '';
      const timeStr = time ? ' *(' + time + ')*' : '';
      md += '## ' + roleLabel + timeStr + '\n\n';
      md += msg.content + '\n\n';
    }
    return md;
  }

  function safeFilename(name) {
    return (name || 'untitled')
      .replace(/[<>:"/\\|?*]/g, '-')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 80)
      .toLowerCase();
  }

  function convFilename(conv) {
    return formatDate(conv.create_time) + '_' + safeFilename(conv.title) + '.md';
  }

  // === Export Handlers ===

  async function exportChat(conversationId) {
    const token = await getToken();
    const conv = await api('/conversation/' + conversationId, token);
    const md = toMarkdown(conv);
    const filename = convFilename(conv);
    return { markdown: md, filename: filename };
  }

  /**
   * Click a tab by its visible text ("Chats" or "Sources") and wait for DOM update
   */
  async function clickTab(tabName) {
    const buttons = document.querySelectorAll('button, [role="tab"]');
    for (const btn of buttons) {
      if (btn.textContent?.trim() === tabName) {
        btn.click();
        // Wait for links to appear in DOM via MutationObserver (max 5s)
        await new Promise((resolve) => {
          const timeout = setTimeout(() => { observer.disconnect(); resolve(); }, 5000);
          const observer = new MutationObserver(() => {
            const links = document.querySelectorAll('a[href*="/c/"]');
            if (links.length > 0) {
              observer.disconnect();
              clearTimeout(timeout);
              resolve();
            }
          });
          observer.observe(document.body, { childList: true, subtree: true });
          // Check immediately in case links already exist
          if (document.querySelectorAll('a[href*="/c/"]').length > 0) {
            observer.disconnect();
            clearTimeout(timeout);
            resolve();
          }
        });
        return true;
      }
    }
    return false;
  }

  /**
   * Scrape conversation IDs from the project page DOM.
   * Automatically switches to Chats tab if needed.
   */
  async function scrapeProjectConversations(projectId) {
    // Ensure we're on the Chats tab
    await clickTab('Chats');

    const convs = [];
    const seen = new Set();

    const links = document.querySelectorAll('a[href*="/' + projectId + '/c/"]');
    for (const link of links) {
      const href = link.getAttribute('href') || '';
      const match = href.match(/\/c\/([a-f0-9-]+)/);
      if (match && !seen.has(match[1])) {
        seen.add(match[1]);
        const title = link.textContent?.trim() || 'Untitled';
        convs.push({ id: match[1], title: title });
      }
    }

    return convs;
  }

  async function exportProject(projectId, projectName, sendProgress) {
    const token = await getToken();

    // Scrape conversation list directly from the project page DOM
    const projectConvs = await scrapeProjectConversations(projectId);

    if (projectConvs.length === 0) {
      throw new Error('No conversations found on this project page. Make sure the project chat list is visible.');
    }

    const files = [];
    const folderName = safeFilename(projectName || 'project');
    const total = projectConvs.length;

    // Build README
    let readme = '# ' + (projectName || 'Project Export') + '\n\n';
    readme += 'Exported: ' + new Date().toISOString() + '\n';
    readme += 'Conversations: ' + total + '\n';
    readme += 'Source: ChatGPT\n\n';
    readme += '## Conversations\n\n';

    // Fetch and convert each conversation
    for (let i = 0; i < total; i++) {
      const summary = projectConvs[i];
      if (sendProgress) sendProgress(i + 1, total);
      try {
        const conv = await api('/conversation/' + summary.id, token);
        const md = toMarkdown(conv);
        const fname = convFilename(conv);
        files.push({ path: folderName + '/conversations/' + fname, content: md });
        readme += '- [' + (conv.title || 'Untitled') + '](conversations/' + fname + ')\n';
      } catch (e) {
        readme += '- ' + (summary.title || summary.id) + ' *(export failed)*\n';
      }
      // Small delay to avoid rate limiting
      if (i < total - 1) {
        await new Promise(r => setTimeout(r, 300));
      }
    }

    files.push({ path: folderName + '/README.md', content: readme });

    return { files: files, folderName: folderName, count: total };
  }

  // === Message Listener ===

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
    if (msg.action === 'getPageContext') {
      sendResponse(getPageContext());
      return;
    }

    if (msg.action === 'exportChat') {
      exportChat(msg.conversationId)
        .then(result => sendResponse({ success: true, ...result }))
        .catch(e => sendResponse({ error: e.message }));
      return true;
    }

    if (msg.action === 'exportProject') {
      const sendProgress = (current, total) => {
        chrome.runtime.sendMessage({ action: 'exportProgress', current, total });
      };
      exportProject(msg.projectId, msg.projectName, sendProgress)
        .then(result => sendResponse({ success: true, ...result }))
        .catch(e => sendResponse({ error: e.message }));
      return true;
    }
  });
})();
