# ChatExport Pro — Reddit Launch Posts

> **Rules**: One subreddit per day. Story format. Never "check out my extension." Don't post link unless asked. Post 8-10 AM EST.

---

## Day +1 — r/ChatGPT (~5M) 🔴 HIGH

**Title:** I got tired of losing my ChatGPT conversations, so I built something

I've been using ChatGPT daily for months. Research, coding, planning — hundreds of conversations.

The problem? I can't search old conversations effectively. I can't back them up. If OpenAI changes something, it's all gone. I tried copy-pasting but the formatting is a mess — code blocks break, no metadata.

So I built a Chrome extension that exports any conversation to a clean Markdown file with proper formatting — headers, code blocks, timestamps, YAML frontmatter. It also exports entire projects (all conversations) as a ZIP with a README index.

Everything runs locally in the browser. No data leaves your device. No account needed.

Would love feedback from anyone who's had the same frustration.

---

## Day +2 — r/ObsidianMD (~200K) 🔴 HIGH

**Title:** I built a way to export ChatGPT conversations directly to Markdown for your vault

For those of us who use both ChatGPT and Obsidian — I was frustrated that there's no clean way to get conversations into my vault.

Built a Chrome extension that exports any ChatGPT conversation as a clean .md file with:
- YAML frontmatter (title, model, created date)
- Proper ## headers for each message
- Code blocks with language tags preserved
- Timestamps per message

Also exports entire ChatGPT projects as a ZIP with all conversations organized in folders with a README index.

Just click → download → drop in your vault. No server, no account, runs 100% locally.

Anyone else been looking for something like this?

---

## Day +3 — r/SideProject (~500K) 🟡 MED

**Title:** Built a Chrome extension in a week — exports ChatGPT conversations to Markdown

I've been wanting to export my ChatGPT conversations as proper Markdown files for months. Tried a few existing tools but they were either broken, required API keys, or sent your data to some random server.

So I built my own: a Chrome extension that reads ChatGPT's page directly (no API key needed), converts conversations to clean Markdown with YAML frontmatter, and downloads them locally. Also handles full project exports as ZIP archives.

Tech stack is dead simple — Manifest V3, vanilla JS, JSZip for the ZIP generation. No framework, no build step. The content script reads from ChatGPT's internal API using your existing session cookies.

Learned a lot about MutationObservers, Chrome extension message passing, and ChatGPT's DOM structure along the way.

What would you add to it?

---

## Day +4 — r/chrome_extensions (~15K) 🟡 MED

**Title:** ChatExport Pro — Export ChatGPT conversations to Markdown (MV3, open source)

Just finished v1.0 of a Manifest V3 extension for exporting ChatGPT conversations.

**What it does:**
- Exports single ChatGPT conversations as .md files with YAML frontmatter
- Exports entire ChatGPT projects as ZIP archives (all conversations + README index)
- Clean Markdown: proper headers, fenced code blocks, timestamps

**Technical details:**
- MV3 with content script + service worker architecture
- Content script runs in chatgpt.com origin → has cookie access for API calls
- Uses ChatGPT's backend API directly (no separate API key needed)
- JSZip loaded via importScripts in service worker for ZIP generation
- MutationObserver for detecting tab switches on project pages
- Zero external dependencies besides JSZip

**Permissions:** `activeTab`, `downloads`, host permission for `chatgpt.com` only

Open source. Would appreciate any code review or feedback on the extension architecture.

---

## Day +5 — r/productivity (~2M) 🟡 MED

**Title:** Finally organized my AI conversations — here's my system

I've been struggling with the same problem a lot of people have: I use ChatGPT for everything (research, writing, coding, planning) but all those conversations just... sit there. No way to organize them, search them properly, or integrate them into my actual workflow.

My solution: I built a tool that exports any ChatGPT conversation as a clean Markdown file. YAML frontmatter with the title, date, and model used. Proper formatting with headers and code blocks.

Now my workflow is:
1. Have a ChatGPT conversation
2. One click → Markdown file downloads
3. Drop it into my notes (I use Obsidian, but any Markdown tool works)
4. Tag, link, and search it like any other note

For research-heavy projects, I export the entire ChatGPT project as a ZIP — all conversations organized in folders with an index file.

The tool runs entirely in the browser, nothing leaves your device.

Has anyone else figured out a good system for managing their AI conversations?

---

## Day +6 — r/PKM (~50K) 🟢 LOW

**Title:** Adding ChatGPT conversations to your knowledge base — my approach

One thing that's been missing from my PKM workflow: my ChatGPT conversations. I have hundreds of them — research, brainstorming, problem-solving — but they're locked in OpenAI's interface with no good way to integrate them into my knowledge graph.

I built a Chrome extension that exports any ChatGPT conversation as a clean Markdown file with:
- YAML frontmatter: title, model, created/updated dates
- Structured headers (## User / ## Assistant)
- Proper code blocks with language tags
- Timestamps per message

The frontmatter means tools like Obsidian and Logseq can parse the metadata automatically. You can link them to other notes, add tags, build connections — treat them like any other knowledge artifact.

Also exports entire ChatGPT projects as organized ZIP archives with an index.

Everything runs locally in your browser. What does your AI-to-PKM workflow look like?

---

## Day +7 — r/webdev (~2M) 🟢 LOW

**Title:** How I built a Chrome Extension (MV3) that exports ChatGPT conversations — lessons learned

Just shipped a Chrome extension that exports ChatGPT conversations to Markdown. Wanted to share some interesting technical challenges:

**1. Reading ChatGPT's data**
The content script runs in chatgpt.com's origin, so it has cookie access. It calls `/backend-api/conversation/{id}` with the user's session token — no separate API key needed. The conversation data comes back as a tree (each message has parent/children), so I wrote a tree linearization function to flatten it into a readable sequence.

**2. Project exports**
ChatGPT projects don't have an API endpoint to list conversations. The content script has to scrape the DOM — finding all `<a>` tags with conversation URLs, then fetching each one via the API. Uses a MutationObserver to wait for the "Chats" tab to load before scraping.

**3. ZIP generation in a service worker**
MV3 service workers can't use the DOM, so I load JSZip via `importScripts`. Files are passed as base64-encoded data URLs through `chrome.downloads.download()`.

**4. Message passing architecture**
Popup → Content Script (API access) → Service Worker (file downloads). Three layers because each has different capabilities and permissions in MV3.

**Stack:** Vanilla JS, no build step, no framework. Just Manifest V3 + JSZip.

Repo is open source if anyone wants to look at the code or contribute.
