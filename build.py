#!/usr/bin/env python3
"""
Build script for resume-tailor.

This script:
1. Downloads the Tectonic binary for the current platform's Tauri target triple.
2. Places it in src-tauri/bin/ for Tauri to use as a sidecar.
3. Builds the Tauri application unless --prepare-only is passed.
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
TECTONIC_VERSION = "0.17.0"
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
        # The GNU build requires a newer glibc than our Ubuntu 22.04 runner.
        f"tectonic-{TECTONIC_VERSION}-x86_64-unknown-linux-musl.tar.gz",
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


def prepare_tectonic(target_triple: str) -> None:
    """Install the pinned Tectonic release if the sidecar needs refreshing."""
    asset_name = get_tectonic_asset_name(target_triple)
    sidecar_name = get_tectonic_sidecar_name(target_triple)
    dest = SIDECAR_BIN_DIR / sidecar_name

    try:
        installed_version = subprocess.check_output(
            [str(dest), "--version"], stderr=subprocess.DEVNULL, text=True
        ).strip()
    except (OSError, subprocess.CalledProcessError):
        installed_version = ""

    if installed_version == f"Tectonic {TECTONIC_VERSION}":
        print(f"+ Using cached Tectonic {TECTONIC_VERSION}: {dest}")
        return

    SIDECAR_BIN_DIR.mkdir(parents=True, exist_ok=True)
    url = f"{TECTONIC_RELEASE_URL}/{asset_name}"
    print(f"+ Downloading: {url}")

    with tempfile.TemporaryDirectory(dir=SIDECAR_BIN_DIR, prefix="tectonic-") as tmpdir:
        tmppath = Path(tmpdir)
        archive_path = tmppath / asset_name

        # Download the archive
        urllib.request.urlretrieve(url, archive_path)
        print(f"+ Downloaded to: {archive_path}")

        # Extract just the sidecar executable.
        if asset_name.endswith(".tar.gz"):
            binary_path = tmppath / "tectonic"
            with tarfile.open(archive_path, "r:gz") as tar:
                member = tar.getmember(binary_path.name)
                if not member.isfile():
                    raise RuntimeError(f"Expected a regular executable in {asset_name}")
                with tar.extractfile(member) as source, binary_path.open("wb") as output:
                    shutil.copyfileobj(source, output)
        elif asset_name.endswith(".zip"):
            binary_path = tmppath / "tectonic.exe"
            with zipfile.ZipFile(archive_path) as archive:
                archive.extract(binary_path.name, tmppath)
        else:
            raise RuntimeError(f"Unknown archive format: {asset_name}")

        binary_path.chmod(0o755)
        binary_path.replace(dest)

        print(f"+ Copied to: {dest}")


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

    prepare_tectonic(target_triple)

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
