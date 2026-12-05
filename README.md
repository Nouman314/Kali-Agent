Kali Agent

Kali Agent is a Chrome Extension AI assistant that provides a chat interface within Chrome’s side panel. It integrates with Google Gemini to generate responses and uses a local Python (Flask) backend to handle requests and manage the conversation flow.

---

Overview

The extension allows users to interact with an AI assistant directly inside the browser without switching tabs. It supports multi-turn conversations, model selection, and message-level actions such as retrying and editing inputs.

---

Features

* Chrome Extension built with Manifest V3
* Side panel chat interface
* Coding workspace for Rust, Python, JavaScript, and TypeScript with source capture, before/after review, and copyable results
* Integration with Google Gemini models
* Multi-turn conversation support
* Model selection for different Gemini variants
* Web search mode powered by DuckDuckGo, with cited source links and no search API key
* Message actions include retry, copy, edit, Like/Dislike feedback, and auto-collapsing "Show more" for long user messages.
* Attach PDFs, DOCX, PPTX, and common image files from the composer
* Notes library with folders, search, sorting, pinning, archiving, deletion, rich-text editing, local autosave, and Markdown/PDF/DOCX export
* Chat History with saved conversations, search, resume, and delete
* Page Assistant that reads the active tab, summarizes it, extracts key points, explains it simply, and answers questions grounded in that page
* Quick Actions palette (Ctrl K, Ctrl /, or Alt K) to jump between views, summarize the active page, explain or fix the grammar of selected text, toggle web search, and start a new chat
* Local Flask backend with CORS support

---

Project Structure

.
├── background.js
├── manifest.json
├── popup.html
├── popup/
│   ├── popup-base.css
│   ├── popup-chat.css
│   ├── popup-input.css
│   ├── popup-views.css
│   ├── popup-agents.css
│   ├── popup-workspace.css
│   ├── popup-notes.css
│   ├── popup-coding.css
│   ├── popup-page.css
│   ├── popup-history.css
│   └── popup-palette.css
├── server.py
├── requirements.txt
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   ├── icon128.png
│   └── icon400.png
├── js/
│   ├── main.js
│   ├── config.js
│   ├── state.js
│   ├── dom.js
│   ├── services/
│   │   ├── chatApi.js
│   │   └── chatStore.js
│   ├── utils/
│   │   ├── codeBlocks.js
│   │   └── pageCapture.js
│   └── features/
│       ├── attachments.js
│       ├── coding.js
│       ├── composer.js
│       ├── grammar.js
│       ├── history.js
│       ├── messages.js
│       ├── navigation.js
│       ├── notes.js
│       ├── pageassistant.js
│       ├── palette.js
│       └── workspace.js
└── README.md

---

Requirements

* Google Chrome or any Chromium-based browser
* Python 3.10 or higher
* A valid Google Gemini API key

---

Installation and Setup

1. Clone the Repository

git clone <your-repo-url>
cd Kali-Agent

2. Configure Environment Variables

Create a .env file in the root directory and add your API key:

GEMINI_API_KEY=your_api_key_here

You can obtain an API key from:
https://aistudio.google.com/app/apikey

Web search uses DuckDuckGo and does not require additional API credentials.

---

3. Install Dependencies

pip install -r requirements.txt

---

4. Start the Backend Server

python server.py

The server will run at:

http://localhost:5000

---

5. Load the Extension in Chrome

1. Open chrome://extensions/
2. Enable Developer Mode
3. Click “Load unpacked.”
4. Select the project folder.

> Troubleshooting: Chrome refuses to load any unpacked extension containing a file or directory whose name starts with `_` (for example `__pycache__`). If you see that error, delete `__pycache__` from the project folder and reload the extension. Running the backend normally (`python server.py`) does not create it; it only appears if you compile or import `server.py` as a module.

---

Usage

* Open the extension side panel.
* Open Coding to paste code, load a code file, or explicitly capture the current page. The first capture from a site asks for access to that site. Review the generated result before copying it; Coding never applies changes to a page or file. For visual-asset requests, Coding can preview a self-contained SVG response and export it as a PNG without running generated code.
* Enter a message and submit it.
* Open Notes to create and organize notes. Notes are saved in the browser's local extension storage.
* Open Actions (Ctrl K or Alt K) and choose Chat History to browse past conversations, search them, resume one, or delete one. History is stored locally in the extension.
* Open Page to read the current tab. Kali loads the page, summarizes it automatically, and lets you switch between Summary, Key points, and Explain simply or ask follow-up questions about that page.
* Press Ctrl K (or Alt K) or use the Actions button in the navigation rail to open Quick Actions, then type to find a command. Page actions read the active tab and may ask for access to that site the first time.
* Use the plus button to attach up to 5 files per message.
* Choose a model: Gemini 4 Argon, Gemini 3.8 Flash, Gemini 3.6 Flash, or Gemini 3.1 Flash-Lite (default).
* Toggle the Web button next to the model selector to search DuckDuckGo, follow live search progress and source links, and get answers with clickable citations. Sources and image previews are saved with the conversation, so they come back when you reopen the side panel or resume the chat from History. Source, image, and inline links always open in a normal browser tab instead of replacing the extension UI.
* Use message actions to retry, edit, copy, or provide feedback.

---

API Endpoints

POST /chat

Sends a message to the AI model.

Request:

{
  "message": "Hello",
  "model": "gemini-3.1-flash-lite",
  "web_search": false
}

Set `web_search` to `true` to search DuckDuckGo before answering. The response then includes the cited sources:

For live search progress, send `Accept: application/x-ndjson` with a web-search request. The response streams newline-delimited `status` and `source` events, followed by a `result` event containing the usual response payload. Requests without this header continue to return JSON.

{
  "reply": "Hello! How can I assist you?",
  "sources": [
    { "title": "...", "link": "https://...", "snippet": "..." }
  ]
}

Multipart form-data is also supported for attachments:

* `message`: optional text prompt
* `model`: selected model name
* `web_search`: `true` or `false`
* `attachments`: up to 5 files, each up to 10 MB

Supported attachments:

* PDF
* DOCX
* PPTX
* PNG, JPG, JPEG, GIF, WEBP

Response:

{
  "reply": "Hello! How can I assist you?"
}

POST /summarize

Summarizes note text without using or changing the Chat tab's conversation history.
Accepts JSON with `text` and an optional `model`, and returns a `reply`.

---

POST /page-assistant

Summarizes, explains, or answers questions about a web page without using or changing the Chat or Workspace histories.

Request:

{
  "text": "Visible page text",
  "title": "Page title",
  "url": "https://example.com/article",
  "mode": "summary",
  "question": "",
  "model": "gemini-3.1-flash-lite"
}

`mode` is one of `summary`, `keypoints`, `explain`, or `question`. Send a non-empty `question` when `mode` is `question`. Page text is capped at 20,000 characters. The response is `{ "reply": "..." }`.

---

POST /reset

Clears the current conversation history.

---

GET /health

Returns the backend status and active model.

Example response:

{
  "status": "ok",
  "model": "gemini-3.1-flash-lite"
}

---

Permissions

The extension uses the following permissions:

* storage for saving local data
* sidePanel for rendering the chat interface
* activeTab and scripting for reading the active page in Quick Actions and Code
* optional host permissions for the sites where page actions run

---

Notes

* The backend server must be running for the extension to function correctly.
* Conversation history is stored in memory and resets when the server restarts.
* If the backend is unavailable, the extension will not return responses.
* `popup.html` uses a strict `script-src 'self'` CSP, so `marked.min.js`, `highlight.min.js`, and the popup modules must remain local files rather than CDN links.

---

Troubleshooting

Backend does not start.

* Ensure the .env file exists.
* Verify that the API key is correct.
* Confirm all dependencies are installed.

No response in the extension

* Check that the backend server is running.
* Verify it is accessible at http://localhost:5000.
* Reload the extension

Changes not reflected

* Reload the extension from chrome://extensions/
* Remove and re-add the unpacked extension if necessary.

---

License

MIT License

Copyright (c) 2026 Nouman Khan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including, without limitation, the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES, OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT, OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
