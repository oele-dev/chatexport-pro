/**
 * Markdown converter for ChatGPT conversations
 * Handles the tree-based message structure and converts to clean markdown
 */

import { formatDate, formatDateTime } from './utils.js';

/**
 * Traverse ChatGPT's mapping tree to get messages in chronological order.
 * Messages form a tree (branching conversations), we follow the main branch.
 */
function linearizeMessages(mapping) {
  // Find the root node (no parent)
  let rootId = null;
  for (const [id, node] of Object.entries(mapping)) {
    if (!node.parent) {
      rootId = id;
      break;
    }
  }

  if (!rootId) return [];

  // Walk the tree following the last child at each branch (main conversation path)
  const messages = [];
  let currentId = rootId;

  while (currentId) {
    const node = mapping[currentId];
    if (node && node.message) {
      const msg = node.message;
      const role = msg.author?.role;
      // Skip system messages and tool-internal messages
      if (role === 'user' || role === 'assistant') {
        const content = extractContent(msg.content);
        if (content.trim()) {
          messages.push({
            role,
            content,
            timestamp: msg.create_time,
            model: msg.metadata?.model_slug || null
          });
        }
      }
    }
    // Follow the last child (most recent branch)
    const children = node?.children || [];
    currentId = children.length > 0 ? children[children.length - 1] : null;
  }

  return messages;
}

/**
 * Extract text content from ChatGPT's content object
 */
function extractContent(content) {
  if (!content) return '';

  if (content.content_type === 'text') {
    return (content.parts || [])
      .filter(p => typeof p === 'string')
      .join('\n');
  }

  if (content.content_type === 'code') {
    const lang = content.language || '';
    const text = content.text || (content.parts || []).join('\n');
    return `\`\`\`${lang}\n${text}\n\`\`\``;
  }

  if (content.content_type === 'execution_output') {
    const text = content.text || (content.parts || []).join('\n');
    return `\`\`\`\n${text}\n\`\`\``;
  }

  if (content.content_type === 'multimodal_text') {
    return (content.parts || [])
      .map(p => {
        if (typeof p === 'string') return p;
        if (p.content_type === 'image_asset_pointer') {
          return `![image](${p.asset_pointer || 'image'})`;
        }
        return '';
      })
      .join('\n');
  }

  // Fallback: try to extract any text
  if (content.parts) {
    return content.parts
      .filter(p => typeof p === 'string')
      .join('\n');
  }

  return '';
}

/**
 * Convert a ChatGPT conversation object to Markdown
 */
export function conversationToMarkdown(conversation) {
  const title = conversation.title || 'Untitled';
  const created = formatDate(conversation.create_time);
  const updated = formatDate(conversation.update_time);

  const messages = linearizeMessages(conversation.mapping || {});

  // Detect model from first assistant message
  const model = messages.find(m => m.model)?.model || 'unknown';

  // Build markdown
  let md = '';

  // YAML frontmatter
  md += '---\n';
  md += `title: "${title.replace(/"/g, '\\"')}"\n`;
  md += `source: chatgpt\n`;
  md += `model: ${model}\n`;
  md += `created: ${created}\n`;
  md += `updated: ${updated}\n`;
  md += '---\n\n';

  md += `# ${title}\n\n`;

  for (const msg of messages) {
    const roleLabel = msg.role === 'user' ? 'User' : 'Assistant';
    const time = msg.timestamp ? formatDateTime(msg.timestamp) : '';
    const timeStr = time ? ` *(${time})*` : '';

    md += `## ${roleLabel}${timeStr}\n\n`;
    md += `${msg.content}\n\n`;
  }

  return md;
}

/**
 * Generate a filename for a conversation markdown file
 */
export function conversationFilename(conversation) {
  const date = formatDate(conversation.create_time);
  const title = (conversation.title || 'untitled')
    .replace(/[<>:"/\\|?*]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .substring(0, 80)
    .toLowerCase();

  return `${date}_${title}.md`;
}
