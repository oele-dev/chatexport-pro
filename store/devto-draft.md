---
title: How I Built a Chrome Extension to Export ChatGPT Conversations to Markdown
published: false
description: Building ChatExport Pro — a Manifest V3 Chrome extension that exports ChatGPT conversations to clean Markdown with YAML frontmatter, code blocks, and ZIP project bundles
tags: chrome, javascript, chatgpt, productivity
cover_image:
---

I use ChatGPT every day — research, coding, brainstorming, planning. Over time I've accumulated hundreds of conversations, and I kept running into the same problem: **I can't get my conversations out of ChatGPT in a useful format.**

Copy-paste breaks code formatting. There's no bulk export. No Markdown. No metadata. If I want to reference an old conversation in my notes, I have to go digging through ChatGPT's interface.

So I built **ChatExport Pro** — a Chrome extension that exports any ChatGPT conversation to a clean Markdown file with one click.

Here's how I built it, and the interesting problems I solved along the way.

## What it does

- **Single chat export**: Any ChatGPT conversation → `.md` file with YAML frontmatter
- **Project export**: All conversations in a ChatGPT project → ZIP archive with organized folders and README index
- **Clean Markdown**: Proper headers, fenced code blocks with language tags, timestamps
- **100% local**: No external servers, no API key needed, no data leaves your browser

## Architecture

The extension has three layers, each with different capabilities:

```
┌─────────┐     ┌────────────────┐     ┌────────────────┐
│  Popup  │ ──→ │ Content Script │ ──→ │ Service Worker │
│  (UI)   │     │ (API access)   │     │ (Downloads)    │
└─────────┘     └────────────────┘     └────────────────┘
```

**Popup** (`popup.js`): The UI. Detects if you're on a ChatGPT page, shows export buttons.

**Content Script** (`chatgpt.js`): Runs in the `chatgpt.com` origin. Has cookie access, so it can call ChatGPT's backend API directly using your session token. This is where the real work happens — fetching conversation data and converting it to Markdown.

**Service Worker** (`service-worker.js`): Handles file downloads. Receives Markdown/ZIP data from the content script and triggers `chrome.downloads`.

Why three layers? Manifest V3 restrictions. The popup can't make authenticated API calls to chatgpt.com. The content script can make API calls but can't trigger downloads. The service worker can trigger downloads but doesn't have DOM access. So they work together.

## Reading ChatGPT's conversation data

The content script fetches conversation data from ChatGPT's internal API:

```javascript
async function getToken() {
  const res = await fetch('https://chatgpt.com/api/auth/session',
    { credentials: 'include' });
  const data = await res.json();
  return data.accessToken;
}

async function api(path, token) {
  const res = await fetch('https://chatgpt.com/backend-api' + path, {
    headers: { 'Authorization': 'Bearer ' + token },
    credentials: 'include'
  });
  return res.json();
}
```

Because the content script runs in `chatgpt.com`'s origin, it shares the same cookies as the ChatGPT page. The session token is fetched from `/api/auth/session`, then used for all subsequent API calls. No separate API key needed.

## The tree problem

ChatGPT conversations aren't a flat list of messages. They're a **tree**. Each message has a `parent` and `children` array, because conversations can branch (when you edit a message and get a new response).

```json
{
  "mapping": {
    "msg-1": { "parent": null, "children": ["msg-2"], "message": {...} },
    "msg-2": { "parent": "msg-1", "children": ["msg-3", "msg-4"], "message": {...} },
    "msg-3": { "parent": "msg-2", "children": [], "message": {...} },
    "msg-4": { "parent": "msg-2", "children": ["msg-5"], "message": {...} }
  }
}
```

I needed to linearize this tree into a readable sequence. The approach: start from the root (message with no parent), then always follow the **last child** at each branch. This gives you the most recent version of the conversation:

```javascript
function linearizeMessages(mapping) {
  // Find root (no parent)
  let rootId = null;
  for (const [id, node] of Object.entries(mapping)) {
    if (!node.parent) { rootId = id; break; }
  }

  const messages = [];
  let currentId = rootId;
  while (currentId) {
    const node = mapping[currentId];
    if (node?.message) {
      const msg = node.message;
      const role = msg.author?.role;
      if (role === 'user' || role === 'assistant') {
        messages.push({
          role,
          content: extractContent(msg.content),
          timestamp: msg.create_time
        });
      }
    }
    const children = node?.children || [];
    currentId = children.length > 0
      ? children[children.length - 1]
      : null;
  }
  return messages;
}
```

## Handling content types

ChatGPT messages aren't just text. The `content` object has different `content_type` values:

```javascript
function extractContent(content) {
  if (content.content_type === 'text') {
    return content.parts.filter(p => typeof p === 'string').join('\n');
  }
  if (content.content_type === 'code') {
    return '```' + (content.language || '') + '\n'
      + content.text + '\n```';
  }
  if (content.content_type === 'execution_output') {
    return '```\n' + content.text + '\n```';
  }
  if (content.content_type === 'multimodal_text') {
    return content.parts.map(p => {
      if (typeof p === 'string') return p;
      if (p.content_type === 'image_asset_pointer')
        return '![image](' + p.asset_pointer + ')';
      return '';
    }).join('\n');
  }
  // Fallback
  return content.parts?.filter(p => typeof p === 'string').join('\n') || '';
}
```

This handles regular text, code generation (Canvas/Code Interpreter), execution output, and multimodal messages (images).

## Scraping project conversations

ChatGPT projects group conversations together, but there's no API endpoint to list a project's conversations. The only way to get them is from the DOM.

The content script clicks the "Chats" tab (if needed), then uses a MutationObserver to wait for the conversation links to render:

```javascript
async function clickTab(tabName) {
  const buttons = document.querySelectorAll('button, [role="tab"]');
  for (const btn of buttons) {
    if (btn.textContent?.trim() === tabName) {
      btn.click();
      await new Promise((resolve) => {
        const observer = new MutationObserver(() => {
          if (document.querySelectorAll('a[href*="/c/"]').length > 0) {
            observer.disconnect();
            resolve();
          }
        });
        observer.observe(document.body,
          { childList: true, subtree: true });
      });
      return;
    }
  }
}
```

Then it scrapes all conversation links and fetches each one via the API with a small delay between requests to avoid rate limiting.

## Generating ZIPs in a service worker

MV3 service workers don't have DOM access, so creating and downloading files is trickier than in MV2. I load JSZip via `importScripts` and generate ZIPs in memory:

```javascript
importScripts('lib/jszip.min.js');

async function downloadZip(files, folderName) {
  const zip = new JSZip();
  for (const file of files) {
    zip.file(file.path, file.content);
  }
  const blob = await zip.generateAsync({ type: 'base64' });
  const dataUrl = 'data:application/zip;base64,' + blob;
  chrome.downloads.download({
    url: dataUrl,
    filename: folderName + '.zip'
  });
}
```

Individual Markdown files use the same pattern — base64-encode the content as a data URL and pass it to `chrome.downloads.download()`.

## The Markdown output

Each exported file gets YAML frontmatter compatible with Obsidian, Logseq, and other PKM tools:

```markdown
---
title: "Building a REST API"
source: chatgpt
model: gpt-4o
created: 2026-02-20
updated: 2026-02-20
---

# Building a REST API

## User *(2026-02-20 14:30:00)*

How do I set up Express with TypeScript?

## Assistant *(2026-02-20 14:30:05)*

Here's a minimal Express + TypeScript setup...
```

## What I learned

1. **MV3 is restrictive but workable.** The three-layer architecture (popup → content script → service worker) is verbose but each layer has clear responsibilities.

2. **ChatGPT's DOM is unstable.** URL patterns and DOM structure change frequently. Using the API where possible and falling back to DOM scraping only when necessary makes the extension more resilient.

3. **Tree linearization is a real problem.** ChatGPT's branching conversation model means you can't just iterate through messages. Following the last child at each branch gives the most intuitive result.

4. **Minimal permissions build trust.** The extension only requests `activeTab`, `downloads`, and host permission for `chatgpt.com`. No `storage`, no `cookies`, no broad host permissions. This speeds up Chrome Web Store review and makes users more comfortable.

## Try it

- **Chrome Web Store**: [Install ChatExport Pro](https://chrome.google.com/webstore/detail/TODO)
- **Source code**: [github.com/oele-dev/chatexport-pro](https://github.com/oele-dev/chatexport-pro)

The extension is open source (MIT license). Issues and PRs welcome.

---

*What tools do you use to manage your AI conversations? I'd love to hear about other approaches.*
