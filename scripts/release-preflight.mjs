import { readFileSync } from "node:fs";
import { releaseVersion } from "./create-update-manifest.mjs";

const tag = process.env.RELEASE_TAG;
const version = releaseVersion(tag ?? "");
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const lock = JSON.parse(readFileSync("package-lock.json", "utf8"));
const config = JSON.parse(readFileSync("src-tauri/tauri.conf.json", "utf8"));
const cargo = readFileSync("src-tauri/Cargo.toml", "utf8").split(/^\[/m).find(section => section.startsWith("package]"));
const cargoVersion = cargo?.match(/^version\s*=\s*"([^"]+)"/m)?.[1];
const cargoLock = readFileSync("src-tauri/Cargo.lock", "utf8").split("[[package]]").find(section => /^name = "resume-tailor"$/m.test(section));
const cargoLockVersion = cargoLock?.match(/^version = "([^"]+)"/m)?.[1];
if ([pkg.version, lock.version, lock.packages[""].version, cargoVersion, cargoLockVersion, config.version === "../package.json" ? pkg.version : config.version].some(value => value !== version)) throw new Error("Release tag and application versions disagree");
if (process.env.RELEASE_PRERELEASE !== "false" || process.env.RELEASE_DRAFT !== "false") throw new Error("Only published stable releases can update the stable feed");
if (!process.env.TAURI_SIGNING_PRIVATE_KEY?.trim()) throw new Error("TAURI_SIGNING_PRIVATE_KEY is not configured");
console.log(`Release ${tag} matches application version ${version}; signing key is configured.`);
