import {
  type BlockObjectResponse,
  type Client,
  collectPaginatedAPI,
  isFullBlock,
  type RichTextItemResponse,
} from '@notionhq/client';
import { processContentImage } from './images';

interface BlockTreeNode {
  block: BlockObjectResponse;
  children: BlockTreeNode[];
}

function escapeHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeHref(href: string): string | null {
  const trimmed = href.trim();
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('mailto:') ||
    trimmed.startsWith('/') ||
    trimmed.startsWith('#')
  ) {
    return escapeHtml(trimmed);
  }
  return null;
}

function renderRichText(items: RichTextItemResponse[] | undefined): string {
  if (!items || items.length === 0) return '';

  return items
    .map((item) => {
      let html = escapeHtml(item.plain_text).replaceAll('\n', '<br />');
      if (!html) return '';

      const { bold, italic, strikethrough, underline, code } = item.annotations;
      if (code) html = `<code>${html}</code>`;
      if (bold) html = `<strong>${html}</strong>`;
      if (italic) html = `<em>${html}</em>`;
      if (strikethrough) html = `<s>${html}</s>`;
      if (underline) html = `<u>${html}</u>`;

      if (item.href) {
        const safeUrl = sanitizeHref(item.href);
        if (safeUrl) {
          const isExternal = safeUrl.startsWith('http://') || safeUrl.startsWith('https://');
          const attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
          html = `<a href="${safeUrl}"${attrs}>${html}</a>`;
        }
      }
      return html;
    })
    .join('');
}

async function fetchBlockTree(notion: Client, blockId: string): Promise<BlockTreeNode[]> {
  const rawBlocks = await collectPaginatedAPI(notion.blocks.children.list, {
    block_id: blockId,
  });

  const fullBlocks = rawBlocks.filter(isFullBlock);
  const nodes: BlockTreeNode[] = await Promise.all(
    fullBlocks.map(async (block) => {
      const children = block.has_children ? await fetchBlockTree(notion, block.id) : [];
      return { block, children };
    }),
  );

  return nodes;
}

async function renderNodes(nodes: BlockTreeNode[], isPrivate: boolean): Promise<string> {
  const parts: string[] = [];
  let i = 0;

  while (i < nodes.length) {
    const current = nodes[i];
    const { block } = current;

    // 連続する箇条書きリストを <ul> にまとめる
    if (block.type === 'bulleted_list_item') {
      const listItems: string[] = [];
      while (i < nodes.length && nodes[i].block.type === 'bulleted_list_item') {
        const node = nodes[i];
        const b = node.block;
        if (b.type === 'bulleted_list_item') {
          const text = renderRichText(b.bulleted_list_item.rich_text);
          const nested =
            node.children.length > 0 ? await renderNodes(node.children, isPrivate) : '';
          listItems.push(`<li>${text}${nested}</li>`);
        }
        i += 1;
      }
      parts.push(`<ul>${listItems.join('')}</ul>`);
      continue;
    }

    // 連続する番号付きリストを <ol> にまとめる
    if (block.type === 'numbered_list_item') {
      const listItems: string[] = [];
      while (i < nodes.length && nodes[i].block.type === 'numbered_list_item') {
        const node = nodes[i];
        const b = node.block;
        if (b.type === 'numbered_list_item') {
          const text = renderRichText(b.numbered_list_item.rich_text);
          const nested =
            node.children.length > 0 ? await renderNodes(node.children, isPrivate) : '';
          listItems.push(`<li>${text}${nested}</li>`);
        }
        i += 1;
      }
      parts.push(`<ol>${listItems.join('')}</ol>`);
      continue;
    }

    const rendered = await renderSingleNode(current, isPrivate);
    if (rendered) {
      parts.push(rendered);
    }
    i += 1;
  }

  return parts.join('\n');
}

async function renderSingleNode(node: BlockTreeNode, isPrivate: boolean): Promise<string> {
  const { block, children } = node;
  const blockId = block.id.replaceAll('-', '').toLowerCase();

  switch (block.type) {
    case 'paragraph': {
      const text = renderRichText(block.paragraph.rich_text);
      if (!text) return '';
      return `<p>${text}</p>`;
    }
    case 'heading_1': {
      // ページタイトルが <h1> のため、本文内の見出しは <h2>〜<h4> に段階を合わせる
      const text = renderRichText(block.heading_1.rich_text);
      return text ? `<h2>${text}</h2>` : '';
    }
    case 'heading_2': {
      const text = renderRichText(block.heading_2.rich_text);
      return text ? `<h3>${text}</h3>` : '';
    }
    case 'heading_3': {
      const text = renderRichText(block.heading_3.rich_text);
      return text ? `<h4>${text}</h4>` : '';
    }
    case 'quote': {
      const text = renderRichText(block.quote.rich_text);
      const nested = children.length > 0 ? await renderNodes(children, isPrivate) : '';
      return `<blockquote><p>${text}</p>${nested}</blockquote>`;
    }
    case 'callout': {
      const text = renderRichText(block.callout.rich_text);
      const iconEmoji =
        block.callout.icon?.type === 'emoji' ? escapeHtml(block.callout.icon.emoji) : '';
      const nested = children.length > 0 ? await renderNodes(children, isPrivate) : '';
      const iconHtml = iconEmoji
        ? `<span class="notion-callout__icon" aria-hidden="true">${iconEmoji}</span>`
        : '';
      return `<aside class="notion-callout" role="note">${iconHtml}<div class="notion-callout__body"><p>${text}</p>${nested}</div></aside>`;
    }
    case 'code': {
      const rawCode = block.code.rich_text.map((t) => escapeHtml(t.plain_text)).join('');
      const lang = escapeHtml(block.code.language || 'plaintext');
      const caption = renderRichText(block.code.caption);
      const preHtml = `<pre tabindex="0"><code class="language-${lang}">${rawCode}</code></pre>`;
      return caption
        ? `<figure class="notion-code-figure">${preHtml}<figcaption>${caption}</figcaption></figure>`
        : preHtml;
    }
    case 'divider':
      return '<hr />';
    case 'image': {
      const rawUrl =
        block.image.type === 'external' ? block.image.external.url : block.image.file.url;
      const caption = renderRichText(block.image.caption);
      const plainCaption = block.image.caption.map((c) => c.plain_text).join('').trim();
      const alt = escapeHtml(plainCaption);

      const optimized = await processContentImage({
        blockId,
        imageUrl: rawUrl,
        isPrivate,
      });
      if (!optimized) return '';

      const imgHtml = `<img src="${escapeHtml(optimized.url)}" alt="${alt}" width="${optimized.width}" height="${optimized.height}" loading="lazy" />`;
      return caption
        ? `<figure class="notion-figure">${imgHtml}<figcaption>${caption}</figcaption></figure>`
        : `<div class="notion-image">${imgHtml}</div>`;
    }
    case 'toggle': {
      const summary = renderRichText(block.toggle.rich_text);
      const nested = children.length > 0 ? await renderNodes(children, isPrivate) : '';
      return `<details class="notion-toggle"><summary>${summary}</summary><div class="notion-toggle__content">${nested}</div></details>`;
    }
    case 'bookmark': {
      const safeUrl = sanitizeHref(block.bookmark.url);
      if (!safeUrl) return '';
      const caption = renderRichText(block.bookmark.caption);
      const label = caption || safeUrl;
      return `<p class="notion-bookmark"><a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${label}</a></p>`;
    }
    case 'link_preview': {
      const safeUrl = sanitizeHref(block.link_preview.url);
      if (!safeUrl) return '';
      return `<p class="notion-bookmark"><a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${safeUrl}</a></p>`;
    }
    case 'table': {
      const hasColHeader = block.table.has_column_header;
      const hasRowHeader = block.table.has_row_header;
      const rowHtmls: string[] = [];

      children.forEach((rowNode, rowIdx) => {
        if (rowNode.block.type !== 'table_row') return;
        const cells = rowNode.block.table_row.cells.map((cell, colIdx) => {
          const content = renderRichText(cell);
          if (hasColHeader && rowIdx === 0) {
            return `<th scope="col">${content}</th>`;
          }
          if (hasRowHeader && colIdx === 0) {
            return `<th scope="row">${content}</th>`;
          }
          return `<td>${content}</td>`;
        });
        rowHtmls.push(`<tr>${cells.join('')}</tr>`);
      });

      if (rowHtmls.length === 0) return '';
      if (hasColHeader) {
        const [headRow, ...bodyRows] = rowHtmls;
        return `<div class="notion-table-wrap"><table class="notion-table"><thead>${headRow}</thead><tbody>${bodyRows.join('')}</tbody></table></div>`;
      }
      return `<div class="notion-table-wrap"><table class="notion-table"><tbody>${rowHtmls.join('')}</tbody></table></div>`;
    }
    default:
      return '';
  }
}

export async function fetchPageBodyHtml(
  notion: Client,
  pageId: string,
  isPrivate: boolean,
): Promise<string> {
  try {
    const tree = await fetchBlockTree(notion, pageId);
    if (tree.length === 0) return '';
    return (await renderNodes(tree, isPrivate)).trim();
  } catch (err) {
    console.warn(
      `[notion-blocks] Failed to fetch blocks for page ${pageId}:`,
      err instanceof Error ? err.message : err,
    );
    return '';
  }
}
