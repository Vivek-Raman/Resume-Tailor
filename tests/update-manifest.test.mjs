import assert from "node:assert/strict";
import { test } from "node:test";
import { createManifest, releaseVersion } from "../scripts/create-update-manifest.mjs";
function fixture() {
  const names = ["Resume.Tailor_1.4.0_aarch64.app.tar.gz", "Resume.Tailor_1.4.0_x64-setup.exe", "Resume.Tailor_1.4.0_amd64.AppImage"];
  const release = { tag_name: "v1.4.0", draft: false, prerelease: false, body: "## Fixed\nUpdates", published_at: "2026-12-04T01:00:00Z", assets: names.flatMap(name => [name, `${name}.sig`]).map(name => ({ name, size: 1024, browser_download_url: `https://github.com/Vivek-Raman/Resume-Tailor/releases/download/v1.4.0/${name}` })) };
  const signatures = Object.fromEntries(names.map(name => [`${name}.sig`, "signed-payload\n"]));
  return { release, signatures };
}
test("one complete manifest uses actual URLs, signatures, notes and publication date", () => {
  const { release, signatures } = fixture(); const manifest = createManifest(release, signatures);
  assert.equal(manifest.version, "1.4.0"); assert.equal(manifest.pub_date, release.published_at);
  assert.equal(manifest.notes, release.body);
  assert.deepEqual(Object.keys(manifest.platforms), ["darwin-aarch64", "windows-x86_64", "linux-x86_64"]);
  assert.equal(manifest.platforms["linux-x86_64"].signature, "signed-payload");
  assert.ok(manifest.platforms["windows-x86_64"].url.endsWith(".exe"));
});
test("missing, duplicate, wrong-version and wrong-architecture assets fail closed", () => {
  for (const mutate of [
    release => release.assets.shift(),
    release => { release.assets[0].size = 0; },
    release => { release.assets[1].size = 0; },
    release => release.assets.push(release.assets[0]),
    release => { release.assets[0].name = release.assets[0].name.replace("1.4.0", "1.3.0"); },
    release => { release.assets[0].name = release.assets[0].name.replace("aarch64", "x86_64"); },
    release => { release.assets[0].browser_download_url = "https://evil.example/payload"; },
    release => { release.draft = true; },
    release => { release.prerelease = true; },
  ]) { const { release, signatures } = fixture(); mutate(release); assert.throws(() => createManifest(release, signatures)); }
  const { release, signatures } = fixture(); signatures[release.assets[1].name] = "  ";
  assert.throws(() => createManifest(release, signatures), /Empty signature/);
});
test("stable tags accept optional v and reject prerelease, leading zeros and injection", () => {
  assert.equal(releaseVersion("1.4.0"), "1.4.0"); assert.equal(releaseVersion("v1.4.0"), "1.4.0");
  for (const tag of ["1.4.0-rc.1", "01.4.0", "latest", "1.4.0/evil"]) assert.throws(() => releaseVersion(tag));
});
