<p align="center">
  <img src="icons/icon128.png" alt="ChatExport Pro" width="80" />
</p>

<h1 align="center">ChatExport Pro</h1>

<p align="center">
  Export ChatGPT conversations to clean Markdown files. One click.
</p>

<p align="center">
  <a href="https://chrome.google.com/webstore/detail/TODO"><img src="https://img.shields.io/chrome-web-store/v/TODO?label=Chrome%20Web%20Store&logo=googlechrome&logoColor=white&color=4285F4" alt="Chrome Web Store"></a>
  <a href="https://github.com/oele-dev/chatexport-pro/releases"><img src="https://img.shields.io/github/v/release/oele-dev/chatexport-pro?color=green" alt="Release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="License"></a>
</p>

<p align="center">
  <a href="https://chrome.google.com/webstore/detail/TODO">
    <img src="https://img.shields.io/badge/Install_from-Chrome_Web_Store-4285F4?style=for-the-badge&logo=googlechrome&logoColor=white" alt="Install from Chrome Web Store" />
  </a>
</p>

---

<!-- Replace with your 15-second GIF demo -->
<!-- <p align="center"><img src="store/demo.gif" alt="ChatExport Pro Demo" width="600" /></p> -->

## Features

- **Single Chat Export** — Export any ChatGPT conversation as a `.md` file with YAML frontmatter (title, model, date)
- **Full Project Export** — Export all conversations in a ChatGPT project as a ZIP with organized folders and a README index
- **Clean Markdown** — Proper headers, fenced code blocks with language tags, timestamps per message
- **YAML Frontmatter** — Title, model, created/updated dates — ready for Obsidian, Logseq, or any PKM tool
- **100% Local** — All processing happens in your browser. No data ever leaves your device
- **Zero Setup** — Works instantly with your existing ChatGPT session. No API keys, no account, no config

## How to Use

1. **Open** any ChatGPT conversation or project on [chatgpt.com](https://chatgpt.com)
2. **Click** the ChatExport Pro icon in your browser toolbar
3. **Export** — choose "Export as Markdown" for a single chat, or "Export Project as ZIP" for an entire project

That's it. Your file downloads instantly.

## Output Example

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

## Screenshots

<p align="center">
  <img src="store/screenshots/screenshot-1.png" alt="Export a single conversation" width="280" />
  <img src="store/screenshots/screenshot-2.png" alt="Export an entire project" width="280" />
  <img src="store/screenshots/screenshot-3.png" alt="Clean Markdown output" width="280" />
</p>

## Works With

- **[Obsidian](https://obsidian.md)** — Drop `.md` files directly into your vault
- **[Notion](https://notion.so)** — Import Markdown files
- **[Logseq](https://logseq.com)** — YAML frontmatter compatible
- Any Markdown editor or knowledge base tool

## Privacy

ChatExport Pro is completely private:

- No data collection or tracking
- No external servers or analytics
- No account required
- All files download directly to your device
- [Privacy Policy](https://oele-dev.github.io/chatexport-pro/privacy-policy.html)

## Tech Stack

- Chrome Extension (Manifest V3)
- Content script reads ChatGPT's internal API using your existing session
- [JSZip](https://stuk.github.io/jszip/) for project bundle generation
- Zero external dependencies — no build step, no frameworks

## Permissions

| Permission | Why |
|------------|-----|
| `activeTab` | Read the current ChatGPT page to detect conversations |
| `downloads` | Save exported Markdown/ZIP files to your device |
| `host_permissions: chatgpt.com` | Access ChatGPT's API using your authenticated session |

## Development

```bash
# Clone the repo
git clone https://github.com/oele-dev/chatexport-pro.git

# Load in Chrome
# 1. Go to chrome://extensions
# 2. Enable "Developer mode"
# 3. Click "Load unpacked"
# 4. Select the cloned folder
```

No build step required — the extension runs as-is.

## Contributing

Issues and pull requests are welcome. For feature requests, please open a [Discussion](https://github.com/oele-dev/chatexport-pro/discussions).

## License

[MIT](LICENSE)
