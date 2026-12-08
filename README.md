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

To run the Tauri desktop app in development, prepare the bundled Tectonic
compiler and start Tauri:

```sh
python3 build.py --prepare-only
npm run tauri dev
```

`make dev` runs both commands. Sidecar preparation refreshes the compiler when
the pinned release changes. Run `python3 build.py` to prepare it and build the app.

Production checks:

```sh
npm test
npm run build
cargo check --manifest-path src-tauri/Cargo.toml
```

## Application updates

Production desktop builds check for updates after startup and periodically while running.
Open Settings → About to check manually, review release notes, and download an update.
Choose **Install and restart** when ready. Resume Tailor saves pending editor changes and
blocks installation while an AI request or PDF compilation is active. Downloads never
install automatically.

Existing installations need one manual installation of an updater-enabled version.
Linux self-updates require AppImage; DEB/RPM users should update through their usual
installer or package process. Development builds disable update operations.

macOS downloads are ad-hoc signed and not notarized. If macOS reports that a trusted
GitHub download is damaged, remove quarantine from that installed app and open it again:

```sh
xattr -dr com.apple.quarantine '/Applications/Resume Tailor.app'
```

See [the release procedure](docs/releasing.md) for signing setup and release verification.
