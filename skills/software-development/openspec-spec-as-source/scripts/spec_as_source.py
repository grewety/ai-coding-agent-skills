#!/usr/bin/env python3
"""Adapted from intent-driven-dev/intent-driven-template; see references/LICENSE.md."""
import json
import os
from pathlib import Path
import re
import sys


def fail(file, line, message):
    raise ValueError(f'{file}:{line}: {message}')


def walk(root, relative):
    directory = root / relative
    if directory.is_symlink():
        fail(relative, 1, 'symbolic link')
    if not directory.exists():
        return []
    result = []
    for entry in sorted(directory.iterdir(), key=lambda p: p.name):
        rel = relative / entry.name
        if entry.is_symlink():
            fail(rel, 1, 'symbolic link')
        if entry.is_dir():
            result.extend(walk(root, rel))
        elif entry.is_file() and entry.name == 'spec.md':
            result.append(rel)
    return result


def sources(root):
    found = walk(root, Path('specs'))
    changes = root / 'changes'
    if changes.is_symlink():
        fail('changes', 1, 'symbolic link')
    if changes.exists():
        for entry in sorted(changes.iterdir(), key=lambda p: p.name):
            if entry.is_symlink():
                fail(entry.name, 1, 'symbolic link')
            if entry.is_dir() and entry.name != 'archive':
                found.extend(walk(root, Path('changes') / entry.name / 'specs'))
    return sorted(p for p in found if not any(a == 'changes' and b == 'archive' for a, b in zip(p.parts, p.parts[1:])))


def extract(file):
    lines = file.read_bytes().decode('utf8').split('\n')
    state, ticks, opened, titles, pending = '', 0, 0, 0, 0
    result = []
    for i, original in enumerate(lines, 1):
        line = original[:-1] if original.endswith('\r') else original
        if state:
            close = re.fullmatch(r'(`{3,})\s*', line)
            if close and len(close.group(1)) >= ticks:
                state = ''
                result.append('#')
            elif state == 'gherkin':
                if re.match(r'^\s*(Feature|Rule|Scenario(?: Outline)?|Example):', line, re.I):
                    fail(file, i, 'structure inside Gherkin fence')
                result.append(line)
            else:
                result.append('#')
            continue
        if re.match(r'^\s+`{3,}gherkin\s*$', line):
            fail(file, i, 'indented Gherkin fence')
        fence = re.match(r'^(`{3,})(.*)$', line)
        if fence:
            ticks, opened = len(fence.group(1)), i
            state = 'gherkin' if fence.group(2).strip() == 'gherkin' else 'other'
            if state == 'gherkin':
                pending = 0
            result.append('#')
            continue
        if re.match(r'^#{1,6}\s', line) and pending:
            fail(file, pending, 'scenario has no Gherkin fence')
        title = re.match(r'^#\s+(.+?)\s*$', line)
        section = re.match(r'^##\s+(ADDED|MODIFIED|REMOVED|RENAMED)\s+Requirements\s*$', line, re.I)
        rule = re.match(r'^###\s+Requirement:\s*(.+?)\s*$', line, re.I)
        scenario = re.match(r'^####\s+(Scenario(?:\s+Outline)?):\s*(.+?)\s*$', line, re.I)
        if title:
            titles += 1
            if titles > 1:
                fail(file, i, 'multiple titles')
            result.append(f'Feature: {title.group(1)}')
        elif section:
            result.append(f'  # @openspec: {section.group(1).upper()}')
        elif rule:
            result.append(f'  Rule: {rule.group(1)}')
        elif scenario:
            pending = i
            keyword = 'Scenario Outline' if 'outline' in scenario.group(1).lower() else 'Scenario'
            result.append(f'    {keyword}: {scenario.group(2)}')
        else:
            result.append('#')
    if state:
        fail(file, opened, 'unclosed fence')
    if pending:
        fail(file, pending, 'scenario has no Gherkin fence')
    if not titles:
        fail(file, 1, 'missing title')
    return '\n'.join(result)


def run(root, output, compose):
    root, output = Path(root).resolve(), Path(output).resolve()
    if output == root or root in output.parents or output in root.parents:
        raise ValueError('Output overlaps OpenSpec input')
    if output.exists() and any(output.iterdir()):
        raise ValueError('Output must be an empty directory')
    data = [(f, extract(root / f)) for f in sources(root)]
    superseded = {}
    if compose:
        for file, text in data:
            parts = file.parts
            if parts[0] != 'changes' or parts[1] == 'archive':
                continue
            capability, op = '/'.join(parts[3:-1]), ''
            for line in text.split('\n'):
                marker = re.match(r'^\s*# @openspec: (\w+)', line)
                if marker:
                    op = marker.group(1)
                    continue
                rule = re.match(r'^\s*Rule: (.+)$', line)
                if rule and op in ('MODIFIED', 'REMOVED'):
                    key = (capability, rule.group(1))
                    if key in superseded:
                        raise ValueError(f'Conflicting supersession: {capability} / {rule.group(1)}')
                    superseded[key] = parts[1]
    seen, written = set(), []
    for file, text in data:
        parts = file.parts
        if parts[0] == 'changes' and parts[1] == 'archive':
            continue
        result = text
        if compose and parts[0] == 'specs':
            capability, omit, output_lines = '/'.join(parts[1:-1]), False, []
            for i, line in enumerate(text.split('\n'), 1):
                rule = re.match(r'^\s*Rule: (.+)$', line)
                if rule:
                    key = (capability, rule.group(1))
                    seen.add(key)
                    omit = key in superseded
                    if omit:
                        print(f'[effective-spec] {capability} / Rule: {rule.group(1)} superseded by {superseded[key]}', file=sys.stderr)
                if omit:
                    scenario = re.match(r'^\s*Scenario(?: Outline)?: (.+)$', line)
                    if scenario:
                        print(f'[effective-spec]   left out: {scenario.group(1)} ({file.as_posix()}:{i})', file=sys.stderr)
                    output_lines.append('#')
                else:
                    output_lines.append(line)
            result = '\n'.join(output_lines)
            if not re.search(r'^\s*Scenario(?: Outline)?: ', result, re.M):
                continue
        dest = output / file.parent / 'spec.feature'
        dest.parent.mkdir(parents=True, exist_ok=True)
        dest.write_bytes(result.encode('utf8'))
        written.append(dest.relative_to(output).as_posix())
    for (capability, rule), change in superseded.items():
        if (capability, rule) not in seen:
            print(f'[effective-spec] WARNING: {change} supersedes missing {capability} / {rule}', file=sys.stderr)
    print(json.dumps(written, separators=(',', ':')))


try:
    if len(sys.argv) != 4 or sys.argv[1] not in ('extract', 'compose'):
        raise ValueError('Usage: spec_as_source.py extract|compose OPENSPEC OUTPUT')
    run(sys.argv[2], sys.argv[3], sys.argv[1] == 'compose')
except (OSError, UnicodeError, ValueError) as error:
    print(error, file=sys.stderr)
    sys.exit(1)
