# Kvothe — Smart Page Assistant

*A Safari extension for macOS & iOS*

---

### The story

I read a lot online. Long articles, documentation, newsletters — and before I know it, twenty tabs are open and I've absorbed maybe half. I wanted something that would meet me where I was: inside the page itself. Not a separate app, not a chatbot on another tab. Just a button in Safari that reads the page with me and hands back what matters, right there, with the relevant sentences lit up so I can see them for myself.

That's Kvothe. ✨

It sends the page to your own LLM key, returns a summary and key points, and highlights the exact parts of the page that back each point. Everything lives on your device — your key, your data, your browser.

---

### What it does

- **One-tap summarise** — Tap the ✨ and get a concise summary with key bullet points
- **Live page highlights** — The relevant sections are highlighted on the page so you can see the source
- **Frosted glass UI** — Native Apple design language with backdrop blur and smooth transitions
- **2-minute cache** — Re-open the popup and your last summary is still there
- **BYOK** — Bring your own API key. OpenAI, Anthropic (via proxy), Ollama, LM Studio, Groq — anything OpenAI-compatible
- **100% local** — Your key, settings, and cache live in Safari's extension storage. Nothing touches a third-party server except the API endpoint you configure
- **iOS ready** — The Xcode project builds for both macOS and iOS

---

### Screenshot

```
┌──────────────────────────┐
│  Kvothe            ✨  ⚙  │
│                          │
│  ┌────────────────────┐  │
│  │ Summary text here… │  │
│  │                    │  │
│  │ • Key point one    │  │
│  │ • Key point two    │  │
│  │ • Key point three  │  │
│  └────────────────────┘  │
│  4 highlights on page    │
└──────────────────────────┘
```

---

### Structure

```
Extension/
├── manifest.json         # MV3 manifest with Safari iOS/macOS targets
├── background.js         # Service worker — API calls, storage, routing
├── content/
│   ├── content.js        # Page injection — text extraction, highlighting
│   └── content.css       # Highlight styles + indicator
├── popup/
│   ├── popup.html        # Extension popup
│   ├── popup.js          # Popup logic + cache + rainbow glow
│   └── popup.css         # Frosted glass Safari-native styles
├── options/
│   ├── options.html      # API key / URL / model settings
│   ├── options.js        # Settings logic
│   └── options.css       # Settings styles
└── icons/

Kvothe – Smart Page Assistant.xcodeproj/
├── macOS (App) + macOS (Extension)
├── iOS (App) + iOS (Extension)
└── Shared (App/Extension)
```

---

### Get it running

**Prerequisites:** macOS 12+, Safari 16+, Xcode

```bash
# 1. Clone
git clone https://github.com/YOUR_USERNAME/kvothe.git
cd kvothe

# 2. Open in Xcode
open "Kvothe – Smart Page Assistant/Kvothe – Smart Page Assistant.xcodeproj"

# 3. In Xcode:
#    - Select the macOS or iOS scheme
#    - Set your Team under Signing & Capabilities for all targets
#    - ⌘R to build & run
```

For iOS: connect your iPhone, select it as the run destination, and ⌘R. Then enable the extension in **Settings → Safari → Extensions**.

---

### Configure your LLM

1. Tap the Kvothe icon in Safari's toolbar
2. Tap the ⚙ gear to open settings
3. Enter your API endpoint, key, and model name
4. Tap **Test Connection** to verify

| Provider | Endpoint |
|---|---|
| OpenAI | `https://api.openai.com/v1/chat/completions` |
| Groq | `https://api.groq.com/openai/v1/chat/completions` |
| Ollama (local) | `http://localhost:11434/v1/chat/completions` |
| LM Studio (local) | `http://localhost:1234/v1/chat/completions` |

---

### Privacy

- Your API key never leaves your device except when calling your configured endpoint
- No analytics, no tracking, no third-party servers
- Clear all stored data from the Settings panel with one tap

---

### License

MIT
