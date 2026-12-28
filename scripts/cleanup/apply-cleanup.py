#!/usr/bin/env python3
"""
اعمال مانیفست پاکسازی scripts/cleanup/cleanup-extra-files.yaml

Usage:
  python3 scripts/cleanup/apply-cleanup.py                  # dry-run
  python3 scripts/cleanup/apply-cleanup.py --execute        # git rm
  python3 scripts/cleanup/apply-cleanup.py --execute --include-optional
  python3 scripts/cleanup/apply-cleanup.py --list
"""
from __future__ import annotations

import argparse
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
DEFAULT_MANIFEST = Path(__file__).resolve().parent / "cleanup-extra-files.yaml"


def load_yaml(path: Path) -> dict:
    try:
        import yaml  # type: ignore
    except ImportError:
        # Minimal subset parser fallback for simple structure we emit
        print("PyYAML required: pip install pyyaml", file=sys.stderr)
        sys.exit(1)
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def collect_paths(data: dict, include_optional: bool, actions: set[str]) -> list[str]:
    out: list[str] = []
    for cat in data.get("categories") or []:
        action = cat.get("action")
        if action not in actions:
            continue
        if cat.get("optional") and not include_optional:
            continue
        for p in cat.get("paths") or []:
            p = str(p).rstrip("/")
            if p and p not in out:
                out.append(p)
    return out


def existing_paths(paths: list[str]) -> list[str]:
    found = []
    for p in paths:
        target = ROOT / p
        if target.exists() or any(ROOT.glob(p)):
            found.append(p)
        else:
            # still pass to git rm --ignore-unmatch
            found.append(p)
    return found


def main() -> int:
    ap = argparse.ArgumentParser(description="Cleanup extra repo files from YAML manifest")
    ap.add_argument(
        "--manifest",
        type=Path,
        default=DEFAULT_MANIFEST,
        help="Path to cleanup-extra-files.yaml",
    )
    ap.add_argument("--execute", action="store_true", help="Run git rm (default: dry-run)")
    ap.add_argument("--include-optional", action="store_true", help="Also delete optional docs")
    ap.add_argument(
        "--include-review",
        action="store_true",
        help="Also process action: review paths (e.g. data/)",
    )
    ap.add_argument("--list", action="store_true", help="Only print paths")
    args = ap.parse_args()

    if not args.manifest.is_file():
        print(f"Manifest not found: {args.manifest}", file=sys.stderr)
        return 1

    data = load_yaml(args.manifest)
    actions = {"delete"}
    if args.include_review:
        actions.add("review")

    paths = collect_paths(data, args.include_optional, actions)
    if not paths:
        print("No paths selected.")
        return 0

    print(f"Manifest: {args.manifest}")
    print(f"Paths ({len(paths)}):")
    for p in paths:
        exists = (ROOT / p).exists()
        print(f"  [{'Y' if exists else ' '}] {p}")

    if args.list:
        return 0

    cmd = ["git", "rm", "-r", "--ignore-unmatch", "--", *paths]
    print("\nCommand:")
    print(" ", " ".join(cmd))

    if not args.execute:
        print("\nDry-run only. Re-run with --execute to apply.")
        return 0

    subprocess.check_call(cmd, cwd=ROOT)
    print("\nApplied. Review with: git status")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
