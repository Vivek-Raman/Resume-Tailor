"""Validate native updater artifacts and copy release bundles into one upload directory."""
import argparse
import json
from pathlib import Path
import shutil

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("platform", choices=["macos", "windows", "linux"])
args = parser.parse_args()
version = json.loads(Path("package.json").read_text())["version"]
bundle = Path("src-tauri/target/release/bundle")
output = Path("release-assets")
output.mkdir(exist_ok=True)
patterns = {
    "macos": ["dmg/*.dmg", "macos/*.app.tar.gz", "macos/*.app.tar.gz.sig"],
    "windows": ["nsis/*-setup.exe", "nsis/*-setup.exe.sig", "msi/*.msi", "msi/*.msi.sig"],
    "linux": ["appimage/*.AppImage", "appimage/*.AppImage.sig", "deb/*.deb", "rpm/*.rpm"],
}
for pattern in patterns[args.platform]:
    files = list(bundle.glob(pattern))
    if len(files) != 1 or files[0].stat().st_size == 0:
        raise RuntimeError(f"Expected one nonempty {pattern}, got {len(files)}")
    source = files[0]
    name = source.name
    if args.platform == "macos" and ".app.tar.gz" in name:
        name = f"Resume.Tailor_{version}_aarch64.app.tar.gz" + (".sig" if name.endswith(".sig") else "")
    shutil.copy2(source, output / name)
