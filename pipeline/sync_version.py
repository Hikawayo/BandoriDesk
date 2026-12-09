#!/usr/bin/env python3
"""Sync release version across package.json, tauri.conf.json, and Cargo.toml."""

import json
import pathlib
import re
import sys


def main():
    if len(sys.argv) < 2:
        raise SystemExit("Usage: python pipeline/sync_version.py <version>")
    version = sys.argv[1].lstrip("v")

    for path_str in ("package.json", "src-tauri/tauri.conf.json"):
        p = pathlib.Path(path_str)
        data = json.loads(p.read_text("utf-8"))
        data["version"] = version
        p.write_text(json.dumps(data, indent=2) + "\n", "utf-8")

    cargo = pathlib.Path("src-tauri/Cargo.toml")
    text = cargo.read_text("utf-8")
    updated = re.sub(r'^version = ".*"', f'version = "{version}"', text, count=1, flags=re.M)
    cargo.write_text(updated, "utf-8")
    print(f"[OK] Synced version to {version}")


if __name__ == "__main__":
    main()
