// background.js – Service worker for Kvothe
// Handles API calls to user's BYOK LLM, message routing, and storage

const DEFAULT_API_URL = "https://api.openai.com/v1/chat/completions";
const DEFAULT_MODEL = "gpt-4o-mini";

// ── Storage helpers ──────────────────────────────────────────────────────────

async function getSettings() {
  const data = await browser.storage.local.get(["apiUrl", "apiKey", "model"]);
  return {
    apiUrl: data.apiUrl || DEFAULT_API_URL,
    apiKey: data.apiKey || "",
    model: data.model || DEFAULT_MODEL,
  };
}

async function isConfigured() {
  const { apiKey } = await getSettings();
  return !!apiKey;
}

// ── Page text extraction (via content script) ────────────────────────────────

async function getPageText(tabId) {
  console.log("[Kvothe] getPageText called, tabId:", tabId);
  try {
    const response = await browser.tabs.sendMessage(tabId, {
      action: "extractText",
    });
    console.log("[Kvothe] getPageText response:", JSON.stringify({ hasResponse: !!response, hasText: !!response?.text, textLen: response?.text?.length || 0 }));
    if (!response?.text) {
      console.warn("[Kvothe] getPageText: response had no text. Full response:", JSON.stringify(response));
    }
    return response?.text || "";
  } catch (err) {
    console.error("[Kvothe] getPageText: sendMessage threw:", err?.message || err, "\nStack:", err?.stack);
    return "";
  }
}

// ── LLM API call ─────────────────────────────────────────────────────────────

async function callLLM(prompt, pageText) {
  const { apiUrl, apiKey, model } = await getSettings();

  if (!apiKey) {
    throw new Error("API key not configured. Open extension settings.");
  }

  const systemPrompt = `You are a helpful assistant that analyzes web page content. 
Respond ONLY with valid JSON. No markdown, no explanations outside the JSON.`;

  const userMessage = `${prompt}\n\nPage content:\n"""\n${pageText}\n"""`;

  const response = await fetch(apiUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userMessage },
      ],
      temperature: 0.3,
      max_tokens: 2000,
    }),
  });

  if (!response.ok) {
    const errBody = await response.text().catch(() => "");
    throw new Error(`API error ${response.status}: ${errBody}`);
  }

  const data = await response.json();
  const content = data.choices?.[0]?.message?.content || "";
  return content;
}

// ── Summary ──────────────────────────────────────────────────────────────────

async function handleSummarize(tabId) {
  const pageText = await getPageText(tabId);
  if (!pageText) return { error: "Could not extract page text." };

  const targetLen = Math.max(Math.round(pageText.length / 5), 200);

  const prompt = `Summarize the following web page content concisely. The total output (summary + bullet points) should be roughly 1/5 the length of the original or less.
Return a JSON object with:
- "summary": a 2-4 sentence plain-text summary of what the page is about.
- "keyPoints": an array of 3-6 bullet point strings with the most important information. Keep each point under 160 characters.
- "tone": one of "informational", "persuasive", "news", "technical", "opinion", or "other".
- "references": an array of objects, one per key point, each with:
  - "pointIndex": 0-based index matching the keyPoints array position.
  - "text": an exact short phrase or sentence (20-80 chars) copy-pasted from the page content that best supports this bullet point. Must be verbatim from the source.
  - "relevance": "high", "medium", or "low".`;

  try {
    const raw = await callLLM(prompt, pageText);
    const parsed = JSON.parse(raw);
    // Send references to content script for highlighting
    if (parsed.references?.length > 0) {
      await browser.tabs.sendMessage(tabId, {
        action: "highlightReferences",
        references: parsed.references,
      });
    }
    return parsed;
  } catch (e) {
    console.error("Summarize error:", e);
    return { error: e.message };
  }
}

// ── Clear highlights ─────────────────────────────────────────────────────────

async function handleClearHighlights(tabId) {
  try {
    await browser.tabs.sendMessage(tabId, { action: "clearHighlights" });
  } catch (e) {
    // Tab may not have content script loaded
  }
}

// ── Message router ───────────────────────────────────────────────────────────

browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
  const tabId = message.tabId || sender.tab?.id;

  (async () => {
    switch (message.action) {
      case "summarize": {
        if (!(await isConfigured())) {
          sendResponse({
            error: "Please configure your API key in extension settings.",
          });
          return;
        }
        const result = await handleSummarize(tabId);
        sendResponse(result);
        break;
      }

      case "scrollToHighlight": {
        try {
          await browser.tabs.sendMessage(tabId, {
            action: "scrollToHighlight",
            hlId: message.hlId,
          });
          sendResponse({ success: true });
        } catch (e) {
          sendResponse({ error: e.message });
        }
        break;
      }
      case "clearHighlights": {
        await handleClearHighlights(tabId);
        sendResponse({ success: true });
        break;
      }
      case "getSettings": {
        const settings = await getSettings();
        sendResponse(settings);
        break;
      }
      case "checkConfigured": {
        sendResponse({ configured: await isConfigured() });
        break;
      }
      default:
        sendResponse({ error: "Unknown action" });
    }
  })();

  return true; // Keep channel open for async response
});
