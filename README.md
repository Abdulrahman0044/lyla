# FAT Culinary — Lyla

Lyla is a restaurant assistant with voice chat, local Ollama support, optional Groq backup, and browser-local document uploads.
Uploaded documents can supply assistant guidance, reference information, or both.

## Requirements

- Node.js 20.16+ or 22.3+
- A modern browser (Chrome or Edge recommended for voice features)
- Optional: [Ollama](https://ollama.com/) for local answers
- Optional: a Groq API key for cloud answers

## Run locally

```powershell
npm install
npm run dev
```

Open <http://localhost:3000>.

For a production build:

```powershell
npm run typecheck
npm run build
npm start
```

## Connect Ollama

1. Install Ollama and download a chat model, for example:

   ```powershell
   ollama pull llama3.2:3b
   ```

2. Allow the local Next.js page to connect to Ollama. In PowerShell, restart
   Ollama with:

   ```powershell
   $env:OLLAMA_ORIGINS="http://localhost:3000"; ollama serve
   ```

3. Open **Settings & documents** in Lyla and choose **Check model connections**.
   The default Ollama address is `http://localhost:11434`.

## Connect Groq (optional)

Open **Settings & documents**, enter a Groq API key, then select **Save key and
check**. You can choose Auto (Ollama first, Groq backup), Ollama only, or Groq
only. The key is stored in this browser's local storage.

When Groq answers, the question, selected assistant guidance, and matching
document excerpts are sent to Groq. With Ollama, model requests stay on the
local computer. Browser speech recognition may use an online service.

## Upload assistant documents

Use **Settings & documents → Upload documents** to add PDF, DOCX, TXT, or
Markdown files (up to 10 MB per file, 20 documents total). Lyla extracts text in
the browser and saves it in IndexedDB for this browser only. For each file,
choose whether it provides assistant guidance, reference facts, or both.
Guidance is limited to 8,000 characters per prompt; reference text is retrieved
when it matches the customer's question.

Scanned/image-only PDFs are not OCR'd and must contain selectable text. To
remove a document, use the × button next to its name. Clearing browser site data
also removes saved documents and settings.

## Customize the assistant

- Restaurant menu and built-in facts: `src/lib/knowledge.ts`
- Chat, model setup, and document-upload UI: `src/app/page.tsx`
- App styling: `src/app/globals.css`

## Privacy

There is no account or application server storing uploaded documents. Files are
read locally and extracted text remains in this browser's IndexedDB. Ollama
requests stay on the local computer. If Groq is selected or used as a fallback,
the customer's question, relevant excerpts, and assistant guidance are sent to
Groq. Speech recognition can also use your browser provider's service.


Project by PromptTo (https://www.promptto.co)