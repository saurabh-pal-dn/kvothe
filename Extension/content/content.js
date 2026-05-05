// content/content.js – Injected into every page
// Handles text highlighting, clearing highlights, and text extraction

// ── Highlight references ─────────────────────────────────────────────────────

// Map of highlight id → DOM element for scroll-to
const highlightMap = new Map();
let highlightSeq = 0;

// Escape special regex characters in a string
function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Find a text node range that contains the given text
function findTextInDOM(root, searchText) {
  const walker = document.createTreeWalker(
    root,
    NodeFilter.SHOW_TEXT,
    {
      acceptNode: (node) => {
        // Skip script/style text and hidden elements
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (parent.closest('script, style, noscript, svg, [aria-hidden="true"]')) {
          return NodeFilter.FILTER_REJECT;
        }
        const style = window.getComputedStyle(parent);
        if (style.display === 'none' || style.visibility === 'hidden') {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    }
  );

  // Normalize search text
  const normalized = searchText.replace(/\s+/g, ' ').trim().toLowerCase();
  if (normalized.length < 4) return null; // Too short to be meaningful

  let node;
  while ((node = walker.nextNode())) {
    const nodeText = node.textContent.replace(/\s+/g, ' ').trim().toLowerCase();
    const idx = nodeText.indexOf(normalized);
    if (idx !== -1) {
      // Found it — create a range around the match
      // But we need to map back to the actual text node content (not normalized)
      const actualText = node.textContent;
      // Find in actual text by sliding window
      const range = document.createRange();
      const actualIdx = findBestMatch(actualText, searchText);
      if (actualIdx >= 0 && actualIdx + searchText.length <= actualText.length) {
        range.setStart(node, actualIdx);
        range.setEnd(node, actualIdx + searchText.length);
        return range;
      }
    }
  }

  return null;
}

// Find best fuzzy match position in actual text
function findBestMatch(actualText, searchText) {
  const normalizedActual = actualText.replace(/\s+/g, ' ').trim().toLowerCase();
  const normalizedSearch = searchText.replace(/\s+/g, ' ').trim().toLowerCase();
  return normalizedActual.indexOf(normalizedSearch);
}

// Highlight a single reference
function highlightRange(range, relevance, id) {
  try {
    const marker = document.createElement('mark');
    marker.className = `kvothe-highlight kvothe-${relevance}`;
    marker.title = `Relevance: ${relevance}`;
    marker.dataset.kvotheId = id;

    // Wrap the range in the marker
    range.surroundContents(marker);
    return marker;
  } catch (e) {
    // Range may cross element boundaries — try text-node-level wrapping
    return null;
  }
}

// Main highlight function
function highlightReferences(references) {
  clearHighlights();
  highlightSeq++;

  const highlights = [];
  for (let i = 0; i < references.length; i++) {
    const ref = references[i];
    const text = ref.text?.trim();
    if (!text || text.length < 4) continue;

    const id = `kv-${highlightSeq}-${i}`;
    const range = findTextInDOM(document.body, text);
    if (range) {
      const marker = highlightRange(range, ref.relevance || 'medium', id);
      if (marker) {
        highlights.push({ element: marker, ref, id });
      }
    } else {
      // Try a partial match (first 30 chars)
      const short = text.substring(0, 30).trim();
      if (short.length >= 4) {
        const shortRange = findTextInDOM(document.body, short);
        if (shortRange) {
          const marker = highlightRange(shortRange, ref.relevance || 'medium', id);
          if (marker) highlights.push({ element: marker, ref, id });
        }
      }
    }
  }

  // Build highlight map for scroll-to
  highlightMap.clear();
  for (const h of highlights) {
    highlightMap.set(h.id, h.element);
    // Also map by pointIndex if present (for popup click-to-jump)
    if (refIndexes.has(h.ref)) {
      highlightMap.set(`idx-${refIndexes.get(h.ref)}`, h.element);
    }
  }

  // Show indicator
  updateIndicator(highlights.length);

  // Scroll to first highlight if any
  if (highlights.length > 0) {
    highlights[0].element.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  return highlights.length;
}

// Track ref index mappings for popup linking
const refIndexes = new Map();
function setRefIndexes(refs) {
  refIndexes.clear();
  for (const ref of refs) {
    const idx = ref.pointIndex;
    if (idx !== undefined && idx !== null) {
      refIndexes.set(ref, idx);
    }
  }
}

function scrollToHighlight(hlId) {
  // Try direct id lookup
  let el = highlightMap.get(hlId);
  if (!el) {
    // Try by data attribute
    el = document.querySelector(`mark[data-kvothe-id="${hlId}"]`);
  }
  if (!el) {
    // Try index-based key
    el = highlightMap.get(`idx-${hlId}`);
  }
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    // Briefly pulse the highlight
    el.style.transition = 'box-shadow 0.3s ease';
    el.style.boxShadow = '0 0 0 4px rgba(15, 51, 96, 0.5)';
    setTimeout(() => {
      el.style.boxShadow = '';
    }, 1500);
  }
}

function clearHighlights() {
  const markers = document.querySelectorAll('mark.kvothe-highlight');
  markers.forEach((marker) => {
    const parent = marker.parentNode;
    // Replace marker with its text content
    while (marker.firstChild) {
      parent.insertBefore(marker.firstChild, marker);
    }
    parent.removeChild(marker);
    parent.normalize(); // Merge adjacent text nodes
  });
  highlightMap.clear();
  refIndexes.clear();
  hideIndicator();
}

// ── Floating highlight indicator ────────────────────────────────────────────

function updateIndicator(count) {
  let indicator = document.getElementById('kvothe-highlight-indicator');
  if (!indicator) {
    indicator = document.createElement('div');
    indicator.id = 'kvothe-highlight-indicator';
    document.body.appendChild(indicator);
  }
  indicator.textContent = `${count} highlight${count !== 1 ? 's' : ''} on page`;
  indicator.classList.add('visible');
}

function hideIndicator() {
  const indicator = document.getElementById('kvothe-highlight-indicator');
  if (indicator) {
    indicator.classList.remove('visible');
  }
}

// ── Text extraction ─────────────────────────────────────────────────────────

function extractPageText() {
  console.log('[Kvothe] extractPageText: starting');
  console.log('[Kvothe] extractPageText: document.body exists?', !!document.body);
  if (!document.body) {
    console.error('[Kvothe] extractPageText: document.body is null!');
    return '';
  }

  const t0 = performance.now();
  try {
    console.log('[Kvothe] extractPageText: cloning body (childElementCount:', document.body.childElementCount, ')');
    const clone = document.body.cloneNode(true);
    console.log('[Kvothe] extractPageText: clone done, raw textContent length:', clone.textContent?.length || 0);

    // Remove invisible / non-content elements
    const removals = clone.querySelectorAll(
      'script, style, noscript, nav, footer, header, aside, ' +
      '[role="navigation"], [role="banner"], [role="contentinfo"], ' +
      '.sidebar, .nav, .footer, .header, .menu, .ad, .advertisement, ' +
      '[aria-hidden="true"], svg, iframe, canvas, video, audio, img'
    );
    console.log('[Kvothe] extractPageText: elements to remove:', removals.length);
    removals.forEach(el => el.remove());

    let text = clone.textContent || '';
    console.log('[Kvothe] extractPageText: text after removals, before trim:', text.length, 'chars');
    text = text.replace(/\s+/g, ' ').trim();
    console.log('[Kvothe] extractPageText: text after trim:', text.length, 'chars');

    const MAX_CHARS = 12000;
    if (text.length > MAX_CHARS) {
      text = text.substring(0, MAX_CHARS) + '…';
    }

    const elapsed = (performance.now() - t0).toFixed(1);
    console.log('[Kvothe] extractPageText: done in', elapsed, 'ms, returning', text.length, 'chars');
    return text;
  } catch (e) {
    console.error('[Kvothe] extractPageText error:', e?.message || e);
    console.error('[Kvothe] extractPageText error stack:', e?.stack);
    return '';
  }
}

// ── Message listener ─────────────────────────────────────────────────────────

browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.action) {
    case 'extractText': {
      console.log('[Kvothe] content script received extractText message');
      const text = extractPageText();
      console.log('[Kvothe] content script sending extractText response, text length:', text?.length || 0);
      sendResponse({ text });
      console.log('[Kvothe] content script sendResponse called for extractText');
      break;
    }

    case 'highlightReferences':
      setRefIndexes(message.references);
      const count = highlightReferences(message.references);
      sendResponse({ highlighted: count });
      break;

    case 'scrollToHighlight':
      scrollToHighlight(message.hlId);
      sendResponse({ success: true });
      break;

    case 'clearHighlights':
      clearHighlights();
      sendResponse({ success: true });
      break;

    default:
      break;
  }
});

console.log('[Kvothe] Content script loaded');
