# Resume Tailor updater and GitHub release plan

Add signed desktop updates using Sideglance's release design. Users see available updates, review release notes, download, then explicitly install and restart. GitHub builds the existing three platforms and automatically publishes one complete update manifest after every build succeeds.

This is the authoritative implementation plan. Planning adds no application changes, keys, secrets, tags, or releases.

## Evidence and decisions

- Resume Tailor currently has version `1.3.0` in `package.json`, `src-tauri/Cargo.toml`, and `src-tauri/tauri.conf.json`. Its release workflow starts on `release.created` and uploads ordinary installers. It has no updater plugin, signing configuration, or manifest.
- The public repository is `Vivek-Raman/Resume-Tailor`, default branch `main`. At inspection, GitHub's latest published release was `1.2.3`, with macOS arm64, Windows x64, and Linux x64 installers. New code and the latest published release therefore have different versions. Inspect the actual release base before choosing the first updater version.
- Sideglance's [original updater thread](t3-thread://v2/7e19e216-ca3f-4b25-be2c-e6069dbfe343/cb9463ab-83b4-4299-936f-f4728fbc3fbc) explicitly settled on `release.created`, parallel builds, and one automatic dependent manifest job. It accepted temporary update-check errors while a newly created release builds. Carry that decision over as a proposed default.
- Useful Sideglance history: `bcc4dee` introduced signing and installation, `1143de7` restored the release-created workflow, `264f212` fixed Markdown release notes, and `9b74f0c` added background checks. Inspect their current implementations under `/Users/vivek/Documents/Code/sideglance`, especially `.github/workflows/release.yml`, `src/settings/UpdateSettings.svelte`, `src/viewer/ToolbarUpdateButton.svelte`, and `src/shared/update-schedule.ts`.
- Reuse the pipeline design and lifecycle lessons. Implement React controls with the existing Button, Dialog, ReactMarkdown, and remark-gfm components. Keep the current Python Tectonic preparation and artifact upload mechanism, rather than introducing tauri-action solely to upload assets. Exclude Sideglance's skill hashes, MCP integrations, and Svelte code.
- Proposed scope is macOS arm64, Windows x64, and Linux x64 AppImage. Keep MSI, DEB, RPM, and DMG downloads available. Intel macOS and other architectures require separate builds and are outside this initial setup.

## Intended behavior

1. Production desktop builds check after startup and every three hours with small jitter. A check never downloads or installs anything automatically. Background failures stay quiet and retry at the next interval.
2. Settings > About shows the running application version, a manual check button, available version, formatted release notes, download progress, and installation controls. A small sidebar indicator links to this section when an update is available.
3. One application-level controller owns update state across routes. Manual and background checks cannot race. Development builds disable updater operations, and React StrictMode does not start duplicate timers or leak plugin resources.
4. The user downloads first and explicitly chooses "Install and restart" afterward. Installation proceeds only after pending saves and active work are safe to close. Manual failures explain the problem and allow retry. A failed check never reports "up to date".
5. Upgrades preserve the app identifier, AI connection settings, conversations, Documents folder, templates, and resume files. The installed app can still compile a PDF with its bundled Tectonic executable.

## 1. Prove a signed macOS build through the existing build path

Affected files: `package.json`, `package-lock.json`, `src-tauri/Cargo.toml`, `src-tauri/Cargo.lock`, `src-tauri/src/lib.rs`, `src-tauri/capabilities/default.json`, `src-tauri/tauri.conf.json`, `.gitignore`, and `build.py`.

- Add compatible Tauri 2 updater Rust and JavaScript packages, initialize the plugin, and grant `updater:default` to the main window. Follow the [Tauri updater documentation](https://v2.tauri.app/plugin/updater/).
- Enable `bundle.createUpdaterArtifacts: true`. Embed a Resume Tailor public key and endpoint `https://github.com/Vivek-Raman/Resume-Tailor/releases/latest/download/latest.json`.
- Generate a separate Resume Tailor key pair outside the checkout, with restrictive file permissions and a recoverable backup. Never copy Sideglance's key or log private key contents. Ignore project-local signing keys as defense against accidental commits.
- Configure `TAURI_SIGNING_PRIVATE_KEY` in this repository's GitHub Actions secrets, plus `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` if the key has a password. Secret availability could not be checked during planning because GitHub returned HTTP 403. Resolve that access before publication.
- Retain `python build.py` as the default preparation-and-build command. Add `--prepare-only` for validation jobs to download Tectonic without starting a release build. Preserve the Windows `cmd.exe /c npm` handling.
- Set macOS ad-hoc `signingIdentity: "-"`, matching Sideglance. Updater signatures authenticate update payloads; paid OS signing and notarization remain separate. Document any first-install macOS instructions for Resume Tailor without promising Gatekeeper acceptance.
- Keep `dev.vivekraman.resumetailor`, the product name, external binary path, and resource mappings unchanged. Use `"version": "../package.json"` in Tauri config, as Sideglance does, and verify package/Cargo versions stay aligned.

Acceptance: a local signed production build produces an `.app.tar.gz` plus nonempty `.sig`; the app launches with the expected version and compiles a sample resume. No publication is needed to prove this slice.

## 2. Add the shared update flow and safe installation boundary

New modules: `src/lib/updates/controller.ts`, `src/lib/updates/schedule.ts`, `src/context/UpdateContext.tsx`, `src/components/settings/UpdateSettingsSection.tsx`, and a narrowly scoped pending-work registry such as `src/lib/app-lifecycle.ts`.

Integrate the provider above route changes in `src/main.tsx`. Extend `src/components/settings/AboutSettingsSection.tsx`, `src/pages/Settings.tsx`, and `src/components/sidebar/DashboardSidebar.tsx`. Use a URL tab parameter such as `/settings?tab=about` for the indicator destination. Read the installed version with `getVersion()`.

- Model idle, checking, up-to-date, available, downloading, downloaded, preparing, installing, restart-required, and error states. Own the native `Update` handle outside serializable React state. Use a generation/disposal guard for stale async results, close superseded handles, and let in-flight operations finish before closing their resources.
- Use separate `download()` and `install()` calls. Show bytes when total size is unknown, prevent duplicate operations, and retain or reacquire the handle as needed for retries. Do not treat the download's Finished event as successful installation.
- Use existing ReactMarkdown with raw HTML disabled. Allow only safe external links opened through the existing opener integration, and omit remote images/media. Release notes must not execute HTML or JavaScript.
- Before `install()`, freeze new writes and work, flush dirty editors, and await queued persistence. Register lifecycle participants at the operation's lifetime, not merely while its UI is mounted. Include dirty drafts retained after route changes. Reject installation on save failure and restore editing so the user can recover.
- Adapt `src/components/tailor/source-editor.tsx` and `src/components/dashboard/MarkdownDocumentEditor.tsx` so their flush methods propagate failure to the coordinator. They currently catch save errors locally, and unmount/pagehide cleanup does not provide an awaited shutdown guarantee.
- Track active AI requests and message persistence in `src/hooks/useAgentChat.ts` and `src/components/tailor/ai-chat.tsx`. Track all Tectonic work centrally in `src/lib/os/pdf.ts`, including calls made by `src/lib/ai/agent.ts`. Block installation while AI generation or compilation is active and explain that the user must finish or stop it. Avoid forcibly terminating tools or adding cancellation semantics in this change.
- Serialize the final idle check and install lock so a new request, save, or compilation cannot start between them. If preparation fails, release the lock and keep the current app running.
- Add a small `restart_app` Rust command using `AppHandle::restart`, following Sideglance. The install action authorizes restart; expose a retry if installation succeeds but restart fails. On Windows, prepare before installation because the updater may exit the app during install. See [Windows updater behavior](https://v2.tauri.app/plugin/updater/#windows-before-exit-hook).
- Offer self-installation on Linux only for an AppImage installation. Detect this through a small native installation-kind query, such as the presence of the AppImage runtime environment. Other Linux installs show the release download/package-update path.

Acceptance: mocked controller tests demonstrate the full flow, errors, cleanup, one active operation, and prevention of installation with unsaved or active work. The update survives navigating away from Settings and back.

## 3. Publish signed assets and one complete manifest

Affected files: `.github/workflows/release.yml`, new `scripts/create-update-manifest.mjs`, and focused tests for that script.

- Keep `release.created`. Explicitly check out `github.event.release.tag_name` in every source-dependent job. Add a preflight job that checks stable-release status, SemVer tag matching, package/lock/Cargo/config version consistency, and required signing-secret presence without printing secrets. Accept existing unprefixed tags and optional `v` prefixes; use the real tag in asset URLs.
- Use named runners with known architectures, matching Sideglance's macOS arm64, Windows x64, and Linux x64 builds. Verify detected target triples against the matrix rather than relying on mutable `macos-latest` architecture. Keep native builds so `build.py` prepares the matching Tectonic binary.
- Keep dependency installation, Rust/Tectonic caches, and platform dependencies. Supply signing environment variables to `python build.py`, then upload installers and signatures to the triggering release ID/tag. Missing required updater artifacts fail the build instead of passing through permissive file globs.
- After all build jobs succeed, run an automatic `publish` job. It lists that release's actual assets, downloads their signatures, and generates one new `latest.json`. Build jobs must never upload partial manifests.
- Generate `version`, release-body `notes`, release publication date, and exactly these platform entries:
  - `darwin-aarch64`: `.app.tar.gz` and `.app.tar.gz.sig`.
  - `windows-x86_64`: NSIS `-setup.exe` and matching `.sig`.
  - `linux-x86_64`: `.AppImage` and `.AppImage.sig`.
- For each entry require exactly one matching payload and signature, verify both exist, embed the signature contents, and use the payload's actual download URL. Fail on absent, duplicate, empty, mismatched-version, or wrong-architecture inputs. Do not copy the stale Linux `.AppImage.tar.gz` patterns from the current workflow. These artifact types and manifest fields follow the [Tauri updater format](https://v2.tauri.app/plugin/updater/#static-json-file).
- Upload `latest.json` last. Same-release reruns may replace that manifest after validating the complete asset set; never combine assets from different releases. Use per-release workflow concurrency to avoid two runs writing the same assets simultaneously.

Acceptance: all three native builds pass, each payload has a signature, every manifest URL resolves, and the public endpoint returns a complete manifest for the intended release. A build failure prevents manifest publication. The release is usable for updates only after the final job succeeds.

## 4. Verify upgrades and document release operation

Add a brief release procedure to `docs/releasing.md` and updater/install guidance to `README.md`. If a reusable release skill is desired later, derive it from the proven procedure instead of copying Sideglance's skill as part of this feature.

- Run read-only release preflight first: intended source commit, working tree, version, tag availability, signing setup, and reviewed user-facing notes. Prepare one concrete publication proposal when a release is requested. This planning task does not authorize creating a release.
- Document that older installations need one manual installation of the first updater-enabled release. Prove subsequent A-to-B updates using two signed builds with the same identifier and key. Choose actual versions during release preparation, not in this plan.
- Before claiming completion, verify workflow success, installers, signatures, `latest.json`, and the public download endpoint. Release creation alone is insufficient. Note the accepted temporary 404/check-error window during builds.

Verification commands after implementation:

```sh
npm ci
npm run build
python build.py --prepare-only
cargo check --manifest-path src-tauri/Cargo.toml --locked
npm run test
git diff --check
```

The repository currently has no test script. Add a small Vitest setup for controller/scheduler and pending-work tests, plus manifest fixtures. Cover timeout/offline/malformed feed, no update, invalid signature, download/install/restart failure, unknown content length, navigation, disposal during download, duplicate checks, failed save, active compile, and retained dirty drafts. Keep existing application behavior checks focused on the shutdown boundary.

Real upgrade gates, using disposable user profiles with seeded settings, chat history, persona/instructions, and a resume:

- macOS arm64: install A, update to B, restart without repeating quarantine removal, verify version and preserved data, and compile a PDF. If quarantine or nested Tectonic signing prevents this, report that blocker rather than claiming the free-signing approach is proven.
- Windows x64: update A to B after a compilation completes, verify installer shutdown/relaunch and unlocked Tectonic replacement, then compile again. An attempted install during compilation must be blocked.
- Linux x64 AppImage: update a writable A to B and launch it; verify clear recovery on an unwritable installation. DEB/RPM installations must direct users to the appropriate external update path.

## Recovery and execution limits

- Offline, missing manifest, bad signature, or download failure leaves the current installation usable. Preserve user data and provide retry or the release-download link. Do not disable signature verification or permit automatic downgrades.
- Do not move published tags or mix new code into a previously built release. A source fix after publication requires a new version; a transient infrastructure failure may rerun the same release build. For a bad published update, publish a higher corrective version or provide manual reinstall guidance.
- Keep a backup of the signing key. Losing it can require a manual reinstall for existing users. Adding paid OS certificates, notarization, new architectures, database migrations, and a custom update server is outside this plan.
- The working tree already contains substantial application edits. Preserve them, re-read the touched interfaces before implementing, and commit only updater-related changes. If concurrent edits remove or replace those interfaces, revise the affected step before proceeding.
- Stop the publication phase if signing access is unavailable, versions disagree, the target tag already exists, a payload has the wrong architecture, or safe install preparation fails. These conditions do not prevent independent local implementation and testing.
- During implementation keep `docs/plans/github-release-updater.notes.md` with `Deviations` and `How the run ended`. Record conservative adaptations and whether the real upgrade gates passed, remain externally blocked, or exposed required work beyond this scope.

Finish when the app flow and signed pipeline pass automated checks and the native A-to-B upgrade gates pass. If a platform cannot be exercised, report it explicitly as unverified rather than treating mocked tests as installation proof.
