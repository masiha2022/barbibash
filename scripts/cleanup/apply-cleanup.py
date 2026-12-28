#!/usr/bin/env python3
"""
Local helper – same rules as the stronger GitHub workflow.
Usage:
  python scripts/cleanup/apply-cleanup.py --dry-run
  python scripts/cleanup/apply-cleanup.py --apply
  python scripts/cleanup/apply-cleanup.py --apply --fix-packages
"""
from __future__ import annotations
import argparse
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]

OLD_DIRS = [
    "01-ui-ux", "02-performance", "03-seo", "04-cro", "05-trust",
    "06-mobile-pwa", "07-admin", "08-marketing", "09-security", "10-content-ops",
    "upgrades",
]
FIX_DIRS = [
    "01-performance", "02-ui-ux", "03-features-cro", "04-cleanup-workflow", "05-docs",
]
CLUTTER_DOCS = ["HOW-TO-SEE-CHANGES.md", "IMPORTANT-DEPLOY.md"]


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dry-run", action="store_true", default=True)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--root-webps", action="store_true", default=True)
    parser.add_argument("--old-folders", action="store_true", default=True)
    parser.add_argument("--fix-packages", action="store_true", default=False)
    parser.add_argument("--clutter-docs", action="store_true", default=False)
    args = parser.parse_args()
    dry = not args.apply

    print(f"Repo root: {ROOT}")
    print(f"Mode: {'DRY-RUN' if dry else 'APPLY'}\n")

    to_delete: list[Path] = []

    if args.root_webps:
        webps = sorted(ROOT.glob("*.webp"))
        print(f"Root *.webp: {len(webps)}")
        to_delete.extend(webps)

    if args.old_folders:
        print("Old upgrade folders:")
        for name in OLD_DIRS:
            p = ROOT / name
            if p.exists():
                print(f"  {name}/")
                to_delete.append(p)

    if args.fix_packages:
        print("Fix package folders:")
        for name in FIX_DIRS:
            p = ROOT / name
            if p.exists():
                print(f"  {name}/")
                to_delete.append(p)

    if args.clutter_docs:
        for name in CLUTTER_DOCS:
            p = ROOT / name
            if p.exists():
                print(f"  {name}")
                to_delete.append(p)

    print(f"\nTotal items: {len(to_delete)}")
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