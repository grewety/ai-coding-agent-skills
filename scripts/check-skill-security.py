#!/usr/bin/env python3
"""Release-only community scan; never install packages or change Hermes policy."""
import importlib.util
import argparse
from collections import Counter
from contextlib import contextmanager
from dataclasses import asdict
from hashlib import sha256
from importlib.machinery import PathFinder, all_suffixes
import json
import os
from pathlib import Path
import re
import sys


class HermesCheckoutFinder:
    """Keep imports owned by this checkout separate from ambient modules."""

    def __init__(self, source):
        self.source = source
        self.tools = source / "tools"
        suffixes = all_suffixes()
        self.module_roots = {"tools"}
        for entry in source.iterdir():
            name = entry.name if entry.is_dir() else next(
                (entry.name[:-len(suffix)] for suffix in suffixes if entry.name.endswith(suffix)), ""
            )
            if name.isidentifier():
                self.module_roots.add(name)

    def find_spec(self, fullname, path=None, target=None):
        root = fullname.partition(".")[0]
        if root not in self.module_roots:
            return None
        boundary = self.tools if root == "tools" else self.source
        search = [str(self.source)] if fullname == root else path
        if not search or (fullname != root and not all(self.contains(item, boundary) for item in search)):
            raise ImportError(f"Unverified search path for {fullname}")
        spec = PathFinder.find_spec(fullname, search, target)
        if spec is None:
            raise ModuleNotFoundError(f"No module named {fullname!r} in the selected Hermes checkout", name=fullname)
        locations = spec.submodule_search_locations
        if (spec.origin is not None and not self.contains(spec.origin, boundary)) or (
            locations is not None and (not locations or not all(self.contains(item, boundary) for item in locations))
        ):
            raise ImportError(f"Unverified origin for {fullname}")
        if fullname == "tools" and locations is None:
            raise ImportError("The selected Hermes checkout has no tools package")
        if locations is not None:
            # A namespace package must keep the same search roots for lazy imports.
            spec.submodule_search_locations = list(locations)
        return spec

    @staticmethod
    def contains(location, boundary):
        return Path(location).resolve(strict=True).is_relative_to(boundary)


@contextmanager
def load_guard(source):
    """Scope the trusted checkout to scanner loading and the complete scan."""
    source = source.resolve(strict=True)
    finder = HermesCheckoutFinder(source)
    guard_path = source / "tools/skills_guard.py"
    if not finder.contains(guard_path, finder.tools):
        raise ImportError("Unverified origin for the selected Hermes scanner")
    spec = importlib.util.spec_from_file_location("release_skills_guard", guard_path)
    if spec is None or spec.loader is None:
        raise ValueError("Cannot load the selected Hermes scanner")

    def scanner_module(name):
        return name == spec.name or name.partition(".")[0] in finder.module_roots

    previous_modules = {name: sys.modules.pop(name) for name in tuple(sys.modules) if scanner_module(name)}
    previous_path = sys.path.copy()
    root = os.path.normcase(str(source))
    sys.path[:] = [str(source), *(entry for entry in previous_path
                                  if not isinstance(entry, str) or os.path.normcase(os.path.abspath(entry)) != root)]
    sys.meta_path.insert(0, finder)
    try:
        guard = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = guard
        spec.loader.exec_module(guard)
        yield guard
    finally:
        sys.meta_path.remove(finder)
        sys.path[:] = previous_path
        for name in tuple(sys.modules):
            if scanner_module(name):
                del sys.modules[name]
        sys.modules.update(previous_modules)


def scan_package(guard, package):
    files = [p for p in package.rglob("*") if p.is_file()]
    extensions = guard.SCANNABLE_EXTENSIONS
    try:
        # Include .mjs/.cjs and extensionless text without renaming shipped files.
        # This changes only this invocation, never the installed scanner source.
        guard.SCANNABLE_EXTENSIONS = extensions | {p.suffix.lower() for p in files}
        for file in files:
            file.read_text(encoding="utf-8-sig")  # No silently skipped binary/undecodable content.
        return guard.scan_skill(package, source="community")
    finally:
        guard.SCANNABLE_EXTENSIONS = extensions


def scan_endpoint(source, endpoint):
    with load_guard(source) as guard:
        return scan_inventory(guard, endpoint)


def scan_parity(source, baseline, candidate):
    with load_guard(source) as guard:
        before = scan_inventory(guard, baseline)
        after = scan_inventory(guard, candidate)
    if before["scanner_sha256"] != after["scanner_sha256"]:
        raise ValueError("Scanner changed during baseline comparison")
    if {package["name"] for package in before["packages"]} != {package["name"] for package in after["packages"]}:
        raise ValueError("Baseline and candidate package names differ")

    def findings(report):
        return Counter(
            (package["name"], finding["pattern_id"], finding["severity"],
             finding["category"], Path(finding["file"]).as_posix(), finding["match"])
            for package in report["packages"] for finding in package["findings"]
        )

    additions = findings(after) - findings(before)
    return {"ok": not additions, "addedFindings": additions.total(),
            "baseline": before, "candidate": after}


def scan_inventory(guard, endpoint):
    skills = json.loads((endpoint / "index.json").read_text(encoding="utf-8"))["skills"]
    if not isinstance(skills, list) or not skills:
        raise ValueError("Expected a nonempty package inventory")
    names = [s["name"] for s in skills]
    if any(not isinstance(n, str) or not re.fullmatch(r"[a-z][a-z0-9_-]*", n) for n in names) or len(set(names)) != len(names):
        raise ValueError("Invalid or duplicate package inventory names")
    if endpoint.is_symlink() or any(p.is_symlink() for p in endpoint.rglob("*")):
        raise ValueError("Symlink in package inventory")
    if {p.name for p in endpoint.iterdir()} != set(names) | {"index.json"}:
        raise ValueError("Endpoint inventory differs from index")
    results = []
    for entry in skills:
        package = endpoint / entry["name"]
        files = entry["files"]
        if not isinstance(files, list) or not all(isinstance(f, str) and (re.fullmatch(r"[A-Za-z0-9_][A-Za-z0-9_.-]*(?:/[A-Za-z0-9_][A-Za-z0-9_.-]*)*", f) or (entry["name"] == "openspec-spec-as-source" and f == "assets/.gherkin-lintrc")) for f in files):
            raise ValueError("Invalid package inventory paths")
        if "SKILL.md" not in files or len(set(files)) != len(files) or set(files) != {p.relative_to(package).as_posix() for p in package.rglob("*") if p.is_file()}:
            raise ValueError(f"Package inventory mismatch: {entry['name']}")
        result = scan_package(guard, package)
        allowed, reason = guard.should_allow_install(result, force=False)
        results.append({"name": entry["name"], "files_scanned": len(files),
                        "verdict": result.verdict, "allowed": allowed is True,
                        "reason": reason, "findings": [asdict(f) for f in result.findings]})
    return {"scanner_version": guard.SCANNER_VERSION,
            "scanner_sha256": sha256(Path(guard.__file__).read_bytes()).hexdigest(),
            "coverage": "all UTF-8 package files, including .mjs/.cjs; no ignore exclusions",
            "packages": results,
            "ok": all(r["verdict"] == "safe" and r["allowed"] for r in results)}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--hermes-source", default=os.environ.get("HERMES_SOURCE"),
                        help="Trusted Hermes source checkout (or HERMES_SOURCE); no automatic download")
    parser.add_argument("--endpoint", type=Path, default=Path(__file__).resolve().parents[1] / "dist/.well-known/skills")
    parser.add_argument("--baseline-endpoint", type=Path, default=os.environ.get("HERMES_BASELINE_ENDPOINT"),
                        help="Previously built trusted integrated endpoint for finding parity")
    args = parser.parse_args()
    try:
        if not args.hermes_source:
            raise ValueError("Set HERMES_SOURCE or --hermes-source to a trusted Hermes checkout")
        source = Path(args.hermes_source).expanduser().resolve(strict=True)
        report = (scan_parity(source, args.baseline_endpoint, args.endpoint)
                  if args.baseline_endpoint else scan_endpoint(source, args.endpoint))
    except Exception as error:
        report = {"ok": False, "error": str(error)}
    print(json.dumps(report, indent=2))
    sys.exit(0 if report["ok"] else 1)
