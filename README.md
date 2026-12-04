# Resume Tailor

Desktop app for tailoring a LaTeX resume to a job description with AI assistance.

## AI settings

In Settings → AI, enter an OpenAI-compatible API base URL, API key, and model ID.
Include the API version path, such as `https://api.example.com/v1`, without
`/chat/completions`. For a local server, use its HTTP URL and leave the key blank
if authentication is disabled. The server must allow requests from the desktop
webview through CORS.

You can browse the server's model list or enter a model ID manually. Connection
testing is optional for servers without a `/models` endpoint. Resume tailoring
uses streaming Chat Completions and requires a model with tool calling support.

OpenRouter remains the default, and existing saved keys and models still work.
Changing the base URL clears the key and model fields before saving.

## Development

Requirements: Node.js 24+, Rust, and Python 3.

```sh
npm install
npm run dev
```

To run the Tauri desktop app, download the platform-specific Tectonic sidecar and start Tauri:

```sh
python3 build.py
```

The script downloads Tectonic into `src-tauri/bin/` and runs the Tauri build. For iterative desktop development after the sidecar exists, use:

```sh
npm run tauri dev
```

Production checks:

```sh
npm test
npm run build
cargo check --manifest-path src-tauri/Cargo.toml
```
