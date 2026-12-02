#!/usr/bin/env python3
"""Read-only check of the current public frontend tree, not historical commits."""
import pathlib
import re
import subprocess
import sys

ROOT = pathlib.Path(__file__).resolve().parents[1]
DENIED_NAMES = {
    "engine.js", "climate-study.js", "scientific-report.js",
    "adaptive-climate.js", "design-weather.js", "analysis-worker.js",
    "workspace-legacy.js", "original-workspace.mjs", "worker.mjs",
    "cloud-run.mjs", "local-review.js",
}
DENIED_DIRS = {"legacy-reference", "private-engine", "original-workspace"}
CODE_SUFFIXES = {".js", ".mjs", ".cjs", ".ts", ".tsx", ".jsx", ".html", ".json", ".map", ".py"}
RULES = {
    "engine implementation": re.compile(r"\b(?:KlimaEngine|KlimaStudy)\s*=|\bfunction\s+(?:humidityRatio|outdoorAirComponents|renderOriginalWorkspace)\s*\("),
    "private credential material": re.compile(r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|\"private_key\"\s*:\s*\"-----BEGIN"),
    "hardcoded gateway credential": re.compile(r"""(?:CLOUD_RUN_GATEWAY_SECRET|GATEWAY_SECRET)\s*[:=]\s*["'][a-fA-F0-9]{64}["']"""),
}

def main():
    paths = subprocess.check_output(["git", "ls-files", "-z"], cwd=ROOT).decode("utf-8").split("\0")
    violations = []
    checked = 0
    for rel in filter(None, paths):
        path = pathlib.PurePosixPath(rel)
        if path.parts[0] in {".github", "scripts"}:
            continue
        if path.name in DENIED_NAMES or DENIED_DIRS.intersection(path.parts):
            violations.append((rel, "private implementation path"))
            continue
        if path.name.endswith(".map") or path.name in {".env", "service-account.json", "credentials.json"}:
            violations.append((rel, "source map or credential file"))
            continue
        if path.suffix.lower() not in CODE_SUFFIXES:
            continue
        full = ROOT / rel
        if not full.is_file():
            continue
        if full.stat().st_size > 25 * 1024 * 1024:
            violations.append((rel, "oversized code/data requires manual review"))
            continue
        value = full.read_text(encoding="utf-8", errors="replace")
        checked += 1
        for rule, pattern in RULES.items():
            if pattern.search(value):
                violations.append((rel, rule))
    for rel, rule in violations:
        print(f"REVIEW: {rel}: {rule}")
    print(f"Public source check: {checked} files scanned; {len(violations)} findings.")
    return int(bool(violations))

if __name__ == "__main__":
    sys.exit(main())
