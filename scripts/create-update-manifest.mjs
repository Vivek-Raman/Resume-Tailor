import { readFileSync, writeFileSync } from "node:fs";
import { resolve, join } from "node:path";
import { pathToFileURL } from "node:url";

export function releaseVersion(tag) {
  const version = tag.replace(/^v/, "");
  if (!/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/.test(version)) throw new Error(`Expected a stable SemVer tag, got ${tag}`);
  return version;
}

export function createManifest(release, signatures, repository = "Vivek-Raman/Resume-Tailor") {
  if (release.draft || release.prerelease) throw new Error("Updates require a published stable release");
  const version = releaseVersion(release.tag_name);
  if (!release.published_at || !Number.isFinite(Date.parse(release.published_at))) throw new Error("Missing release publication date");
  const escaped = version.replaceAll(".", "\\.");
  const patterns = {
    "darwin-aarch64": new RegExp(`^Resume[ .]Tailor_${escaped}_aarch64\\.app\\.tar\\.gz$`),
    "windows-x86_64": new RegExp(`^Resume[ .]Tailor_${escaped}_x64-setup\\.exe$`),
    "linux-x86_64": new RegExp(`^Resume[ .]Tailor_${escaped}_amd64\\.AppImage$`),
  };
  const platforms = {};
  for (const [target, pattern] of Object.entries(patterns)) {
    const candidates = release.assets.filter(asset => pattern.test(asset.name));
    if (candidates.length !== 1) throw new Error(`Expected exactly one ${target} payload for ${version}, found ${candidates.length}`);
    const payload = candidates[0];
    const sigs = release.assets.filter(asset => asset.name === `${payload.name}.sig`);
    if (sigs.length !== 1) throw new Error(`Missing or duplicate signature for ${payload.name}`);
    if (!(payload.size > 0) || !(sigs[0].size > 0)) throw new Error(`Empty published asset for ${payload.name}`);
    const signature = signatures[sigs[0].name]?.trim();
    if (!signature) throw new Error(`Empty signature for ${payload.name}`);
    const url = new URL(payload.browser_download_url);
    const expectedPath = `/${repository}/releases/download/${release.tag_name}/${payload.name}`;
    if (url.origin !== "https://github.com" || decodeURIComponent(url.pathname) !== expectedPath) throw new Error(`Unexpected asset URL for ${payload.name}`);
    platforms[target] = { signature, url: payload.browser_download_url };
  }
  return { version, notes: release.body || "", pub_date: release.published_at, platforms };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [releaseFile, signatureDir, output = "latest.json"] = process.argv.slice(2);
  const release = JSON.parse(readFileSync(releaseFile, "utf8"));
  const signatures = Object.fromEntries(release.assets.filter(asset => asset.name.endsWith(".sig")).map(asset => {
    if (asset.name !== asset.name.split(/[\\/]/).pop()) throw new Error("Invalid signature filename");
    return [asset.name, readFileSync(join(signatureDir, asset.name), "utf8")];
  }));
  writeFileSync(output, `${JSON.stringify(createManifest(release, signatures, process.env.GITHUB_REPOSITORY), null, 2)}\n`);
}
