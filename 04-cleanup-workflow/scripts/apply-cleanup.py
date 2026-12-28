#!/usr/bin/env python3
"""
Local helper script to preview / apply the same cleanup rules as the GitHub workflow.
Usage:
  python scripts/cleanup/apply-cleanup.py --dry-run
  python scripts/cleanup/apply-cleanup.py --apply
"""
from __future__ import annotations
import argparse
import os
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]  # repo root when placed in scripts/cleanup/

NUMBERED_DIRS = [
    "01-ui-ux",
    "02-performance",
    "03-seo",
    "04-cro",
    "05-trust",
    "06-mobile-pwa",
    "07-admin",
    "08-marketing",
    "09-security",
    "10-content-ops",
]


def find_root_webps(root: Path) -> list[Path]:
    return sorted(root.glob("*.webp"))


def main() -> None:
    parser = argparse.ArgumentParser(description="Cleanup extra BarbiBash files")
    parser.add_argument("--dry-run", action="store_true", default=True, help="Only list files (default)")
    parser.add_argument("--apply", action="store_true", help="Actually delete files")
    parser.add_argument("--root-webps", action="store_true", default=True)
    parser.add_argument("--numbered", action="store_true", default=True)
    parser.add_argument("--upgrades", action="store_true", default=False)
    args = parser.parse_args()

    dry = not args.apply
    print(f"Repo root: {ROOT}")
    print(f"Mode: {'DRY-RUN' if dry else 'APPLY'}")
    print()

    to_delete: list[Path] = []

    if args.root_webps:
        webps = find_root_webps(ROOT)
        print(f"Root *.webp files: {len(webps)}")
        for p in webps:
            print(f"  {p.relative_to(ROOT)}")
            to_delete.append(p)

    if args.numbered:
        print("Numbered upgrade folders:")
        for name in NUMBERED_DIRS:
            p = ROOT / name
            if p.is_dir():
                print(f"  {name}/")
                to_delete.append(p)

    if args.upgrades:
        p = ROOT / "upgrades"
        if p.is_dir():
            print("upgrades/")
            to_delete.append(p)

    print()
    print(f"Total items: {len(to_delete)}")

    if dry:
        print("Dry-run finished. Re-run with --apply to delete.")
        return

    for p in to_delete:
        if p.is_dir():
            shutil.rmtree(p)
            print(f"Removed dir  {p.relative_to(ROOT)}")
        else:
            p.unlink()
            print(f"Removed file {p.relative_to(ROOT)}")

    print("Done.")


if __name__ == "__main__":
    main()