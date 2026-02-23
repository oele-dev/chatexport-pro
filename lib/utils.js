/**
 * Utility functions for IAProjectExport
 * Handles authentication, API calls, and common helpers
 */

const CHATGPT_BASE = 'https://chatgpt.com';

/**
 * Fetch ChatGPT access token from session endpoint
 */
export async function getChatGPTToken() {
  const res = await fetch(`${CHATGPT_BASE}/api/auth/session`, {
    credentials: 'include'
  });
  if (!res.ok) throw new Error(`Auth failed: ${res.status}`);
  const data = await res.json();
  if (!data.accessToken) throw new Error('No access token in session');
  return data.accessToken;
}

/**
 * Make authenticated request to ChatGPT backend API
 */
export async function chatgptAPI(path, token) {
  const res = await fetch(`${CHATGPT_BASE}/backend-api${path}`, {
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    credentials: 'include'
  });
  if (!res.ok) throw new Error(`API error ${res.status}: ${path}`);
  return res.json();
}

/**
 * Fetch a single ChatGPT conversation
 */
export async function fetchConversation(conversationId, token) {
  return chatgptAPI(`/conversation/${conversationId}`, token);
}

/**
 * Fetch conversations list with pagination
 */
export async function fetchConversations(token, offset = 0, limit = 100) {
  return chatgptAPI(`/conversations?offset=${offset}&limit=${limit}`, token);
}

/**
 * Fetch all conversations (handles pagination)
 */
export async function fetchAllConversations(token) {
  const all = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const data = await fetchConversations(token, offset, limit);
    all.push(...data.items);
    if (all.length >= data.total || data.items.length < limit) break;
    offset += limit;
  }

  return all;
}

/**
 * Fetch project details (ChatGPT Projects / Gizmos)
 * Note: These endpoints are reverse-engineered and may change
 */
export async function fetchProject(projectId, token) {
  return chatgptAPI(`/gizmos/${projectId}`, token);
}

/**
 * Fetch conversations filtered by project
 */
export async function fetchProjectConversations(projectId, token) {
  const all = await fetchAllConversations(token);
  // Filter conversations that belong to this project
  return all.filter(c => c.gizmo_id === projectId || c.project_id === projectId);
}

/**
 * Sanitize a string for use as filename
 */
export function sanitizeFilename(name) {
  return name
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 100);
}

/**
 * Format timestamp to ISO date string
 */
export function formatDate(timestamp) {
  if (!timestamp) return 'unknown-date';
  const d = new Date(typeof timestamp === 'number' ? timestamp * 1000 : timestamp);
  return d.toISOString().split('T')[0];
}

/**
 * Format timestamp to full datetime string
 */
export function formatDateTime(timestamp) {
  if (!timestamp) return '';
  const d = new Date(typeof timestamp === 'number' ? timestamp * 1000 : timestamp);
  return d.toISOString().replace('T', ' ').split('.')[0];
}

/**
 * Trigger file download via Chrome downloads API
 */
export function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  chrome.downloads.download({
    url,
    filename,
    saveAs: true
  }, () => {
    URL.revokeObjectURL(url);
  });
}
