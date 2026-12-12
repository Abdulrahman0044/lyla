# FAT Culinary Lyla

Lyla is a browser-based restaurant assistant for FAT Culinary. It provides menu and
restaurant information through typed or spoken chat and can use a local Ollama
model or Groq as a cloud backup.

## Requirements

- A modern desktop browser: Chrome or Edge recommended for voice input
- Python 3 for the local development server
- Optional: [Ollama](https://ollama.com/) for on-device answers
- Optional: A Groq API key for cloud answers
- Optional: `lyla-idle.mp4` and `lyla-talking.mp4` for video characters

## Run the app

From the project directory, start a local HTTP server:

```powershell
cd d:\Lyla
python -m http.server 8000
```

Open:

```text
http://localhost:8000/fat-culinary-lyla.html
```

A local server is recommended over opening the HTML file directly, especially
for browser permissions and voice features.

## Set up the local AI (Ollama)

1. Install Ollama and start the Ollama application or service.
2. Install the default model:

   ```powershell
   ollama pull llama3.2:3b
   ```

3. Allow the browser page to call Ollama:

   ```powershell
   $env:OLLAMA_ORIGINS="*"
   ollama serve
   ```

   If Ollama is already running, quit it first, then run the command above.
4. Reload the page and open **Setup check** (the shield icon).

The setup check confirms Ollama availability, the installed model, and that the
model can answer. The default Ollama address is
`http://localhost:11434`. It can be changed in the setup panel.

Other compatible Ollama chat models can be selected in the setup panel or
downloaded with `ollama pull`, for example:

```powershell
ollama pull qwen2.5:3b
ollama pull gemma2:2b
```

## Set up Groq backup

Groq is optional. Open **Setup check**, enter a Groq API key beginning with
`gsk_`, and select **Save and test**.

- `Auto`: Ollama first, Groq as a backup
- `Ollama only`
- `Groq only`

Groq settings and the API key are stored in the browser's local storage. The
API key is not included in the HTML or this repository.

## Voice setup

Use Chrome or Edge and allow microphone access when prompted. Voice recognition
also requires an internet connection. Spoken replies use the browser's available
text-to-speech voices.

The setup panel provides a microphone test. Voice recognition can send
speech to Google's recognition service, depending on the browser. Voice
features may not work inside embedded or in-app browsers.

## Customize the demo

The menu, hours, pricing, restaurant details, retrieval data, and model
instructions are in `fat-culinary-lyla.html`.

The main sections to edit are:

- `KB`: the searchable menu and business information
- `SYSTEM`: the assistant instructions
- `HEARD`: speech-recognition corrections
- The `<style>` and SVG sections: appearance and character artwork

To use video instead of the built-in SVG character, place MP4 files next to the
HTML file:

```text
lyla-idle.mp4
lyla-talking.mp4
```

## Privacy

With Ollama, the model, menu data, and conversation can remain on the local
computer. If Groq is used, the question and retrieved menu details are sent to
Groq. Browser speech recognition and browser voice services may use external
services.
