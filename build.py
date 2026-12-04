#!/usr/bin/env python3
"""
Build script for resume-tailor.

This script:
1. Downloads the Tectonic binary for the current platform's Tauri target triple.
2. Places it in src-tauri/bin/ for Tauri to use as a sidecar.
3. Optionally builds the Tauri application if --build is passed.
"""
print("Starting build script...")

import platform
import argparse
import shutil
import subprocess
import sys
import tarfile
import tempfile
import urllib.request
import zipfile
from pathlib import Path

# Paths
ROOT = Path(__file__).parent
SIDECAR_BIN_DIR = ROOT / "src-tauri" / "bin"

# Tectonic binary download
TECTONIC_VERSION = "0.16.8"
TECTONIC_RELEASE_URL = f"https://github.com/tectonic-typesetting/tectonic/releases/download/tectonic%40{TECTONIC_VERSION}"

def get_target_triple() -> str:
    """Return the Tauri target triple for the current platform."""
    system = platform.system().lower()
    machine = platform.machine().lower()

    if system == "darwin":
        if machine == "arm64":
            return "aarch64-apple-darwin"
        return "x86_64-apple-darwin"
    elif system == "windows":
        if machine == "amd64" or machine == "x86_64":
            return "x86_64-pc-windows-msvc"
        return "i686-pc-windows-msvc"
    elif system == "linux":
        if machine == "aarch64":
            return "aarch64-unknown-linux-gnu"
        return "x86_64-unknown-linux-gnu"
    else:
        raise RuntimeError(f"Unsupported platform: {system}/{machine}")


def get_tectonic_asset_name(target_triple: str) -> str:
    """Return the tectonic release asset filename for the given target triple."""
    # Map Tauri target triples to tectonic asset names
    asset_map = {
        "aarch64-apple-darwin":
        f"tectonic-{TECTONIC_VERSION}-aarch64-apple-darwin.tar.gz",
        "x86_64-apple-darwin":
        f"tectonic-{TECTONIC_VERSION}-x86_64-apple-darwin.tar.gz",
        "x86_64-unknown-linux-gnu":
        f"tectonic-{TECTONIC_VERSION}-x86_64-unknown-linux-gnu.tar.gz",
        "aarch64-unknown-linux-gnu":
        f"tectonic-{TECTONIC_VERSION}-aarch64-unknown-linux-musl.tar.gz",
        "x86_64-pc-windows-msvc":
        f"tectonic-{TECTONIC_VERSION}-x86_64-pc-windows-msvc.zip",
    }
    if target_triple not in asset_map:
        raise RuntimeError(
            f"No tectonic binary available for: {target_triple}")
    return asset_map[target_triple]


def get_tectonic_sidecar_name(target_triple: str) -> str:
    """Return the tectonic sidecar filename with target triple."""
    base = f"tectonic-{target_triple}"
    if "windows" in target_triple:
        return f"{base}.exe"
    return base


def download_tectonic(target_triple: str) -> Path:
    """Download tectonic binary and copy to sidecar directory."""
    print("\n=== Downloading tectonic binary ===")

    asset_name = get_tectonic_asset_name(target_triple)
    url = f"{TECTONIC_RELEASE_URL}/{asset_name}"
    sidecar_name = get_tectonic_sidecar_name(target_triple)
    dest = SIDECAR_BIN_DIR / sidecar_name

    print(f"+ Downloading: {url}")

    with tempfile.TemporaryDirectory() as tmpdir:
        tmppath = Path(tmpdir)
        archive_path = tmppath / asset_name

        # Download the archive
        urllib.request.urlretrieve(url, archive_path)
        print(f"+ Downloaded to: {archive_path}")

        # Extract the archive
        if asset_name.endswith(".tar.gz"):
            with tarfile.open(archive_path, "r:gz") as tar:
                tar.extractall(tmppath)
            binary_name = "tectonic"
        elif asset_name.endswith(".zip"):
            with zipfile.ZipFile(archive_path, "r") as zf:
                zf.extractall(tmppath)
            binary_name = "tectonic.exe"
        else:
            raise RuntimeError(f"Unknown archive format: {asset_name}")

        # Find and copy the binary
        binary_path = tmppath / binary_name
        if not binary_path.exists():
            raise FileNotFoundError(
                f"Binary not found in archive: {binary_path}")

        SIDECAR_BIN_DIR.mkdir(parents=True, exist_ok=True)
        shutil.copy2(binary_path, dest)

        # Ensure it's executable
        dest.chmod(0o755)

        print(f"+ Copied to: {dest}")

    return dest


def run(cmd,
        cwd=None,
        check=True):
    """Run a command and print it."""
    print(f"+ {' '.join(cmd)}")
    return subprocess.run(cmd, cwd=cwd, check=check)


def run_tauri_build():
    """Run tauri build to create the final app bundle."""
    print("\n=== Building Tauri app ===")
    # Windows: npm is a .cmd shim; list-form subprocess cannot spawn it (WinError 2).
    # Run through cmd.exe like an interactive shell does.
    if platform.system() == "Windows":
        cmd = ["cmd.exe", "/c", "npm", "run", "tauri", "build"]
    else:
        cmd = ["npm", "run", "tauri", "build"]
    run(cmd, cwd=ROOT)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--prepare-only", action="store_true", help="Prepare Tectonic without building the app")
    parser.add_argument("--expected-target", help="Fail if this runner has an unexpected architecture")
    args = parser.parse_args()
    print("=== resume-tailor setup script ===")

    target_triple = get_target_triple()
    if args.expected_target and args.expected_target != target_triple:
        raise RuntimeError(f"Expected {args.expected_target}, detected {target_triple}")
    print(f"+ Target triple: {target_triple}")

    # Download tectonic if binary is missing
    tectonic_sidecar = SIDECAR_BIN_DIR / get_tectonic_sidecar_name(
        target_triple)
    if not tectonic_sidecar.exists():
        download_tectonic(target_triple)

    print("\n=== Setup complete ===")

    if args.prepare_only:
        return

    print("\n=== Running Tauri build ===")
    run_tauri_build()


if __name__ == "__main__":
    try:
        main()
    except subprocess.CalledProcessError as e:
        print(f"\n!!! Script failed: command exited with code {e.returncode}",
              file=sys.stderr)
        sys.exit(1)
    except FileNotFoundError as e:
        print(f"\n!!! Script failed: {e}", file=sys.stderr)
        sys.exit(1)
