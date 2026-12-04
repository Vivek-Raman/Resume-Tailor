# Resume Tailor

Desktop app for tailoring a LaTeX resume to a job description with AI assistance.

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
npm run build
cargo check --manifest-path src-tauri/Cargo.toml
```
