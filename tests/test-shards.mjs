import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { accessSync, chmodSync, closeSync, constants, existsSync, lstatSync, mkdirSync, mkdtempSync, openSync, readFileSync, readdirSync, realpathSync, rmdirSync, rmSync, statfsSync, writeFileSync } from "node:fs";
import { availableParallelism, tmpdir, userInfo } from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";
import { privatePath, privateTemporaryDirectory } from "../skills/software-development/openspec-delivery/scripts/agent-configuration.mjs";

const directory = path.dirname(fileURLToPath(import.meta.url));

// Native fixture scheduling keeps the platform process limit bounded by the CPU
// count. Measured on the hosted runners, oversubscribing this bound timed out
// deadline-sensitive Direct-CLI fixtures on macOS and failed a fixture on
// Windows without reliable wall-time reduction across observed hosted variance,
// so the higher concurrency stays an explicit per-run override.
export function nativeFixtureConcurrency({ sharded = false, serial = false, parallelism = availableParallelism(),
  platform = process.platform, override } = {}) {
  if (serial) return 1;
  const trimmed = typeof override === "string" ? override.trim() : "";
  const requested = typeof override === "number" ? override : /^[0-9]+$/.test(trimmed) ? Number.parseInt(trimmed, 10) : Number.NaN;
  if (sharded && Number.isInteger(requested) && requested > 0) return Math.min(requested, 32);
  const platformLimit = sharded && platform === "win32" ? 8 : 4;
  return Math.max(1, Math.min(platformLimit, parallelism));
}

export function nativeFixtureConcurrencyFromEnv(options = {}, env = process.env) {
  return nativeFixtureConcurrency({ ...options, override: env?.AI_SKILLS_TEST_CONCURRENCY });
}

const PORTABLE_TEST_FILES = [
  "change-guard.test.mjs",
  "ci-supply-chain.test.mjs",
  "claude-packaging.test.mjs",
  "delivery-operations.test.mjs",
  "delivery-status.test.mjs",
  "evidence-retention.test.mjs",
  "executable-specs-and-tdd.test.mjs",
  "herdr-lifecycle-watch.test.mjs",
  "herdr-pane-state.test.mjs",
  "local-profile-installation.test.mjs",
  "native-installation.test.mjs",
  "openspec-metadata.test.mjs",
  "openspec-naming.test.mjs",
  "openspec-references.test.mjs",
  "openspec-routing.test.mjs",
  "pages-parity.test.mjs",
  "pr-watch.test.mjs",
  "release-notes.test.mjs",
  "skills.test.mjs",
  "well-known-skills.test.mjs",
  "wiki-bootstrap-installers.test.mjs",
  "workflow-hardening.test.mjs",
];
const shardKey = Symbol.for("ai-coding-agent-skills fixture shard");
const shardCounts = new Map([
  ["delivery-runtime.test.mjs", 5],
  ["operator-workflow.test.mjs", 3],
  ["low-touch-delivery.test.mjs", 3],
  ["protected-finish.test.mjs", 3],
  ["openspec-integration.test.mjs", 3],
  ["implementer-runtime.test.mjs", 5],
  ["review-direct.test.mjs", 8],
  ["item55-pr-fix-lineage.test.mjs", 4],
]);

const durations = JSON.parse(readFileSync(new URL("./fixture-durations.json", import.meta.url), "utf8"));
const estimates = JSON.parse(readFileSync(new URL("./fixture-shards.json", import.meta.url), "utf8"));
const pendingFixtures = [];
const windowsSetupDurations = new Map([
  ["Windows discovery validates script shims but native resolution still requires an executable", 90000],
  ["agy implementer setup pins exact settings and requires separately held, host-bound live controls", 240000],
  ["setup previews exact bytes, refuses drift and reads back independent role and host pins", 100000],
  ["configured opener requires approved root identities before forwarding attachments", 60000],
]);
// Schedule the native review suites early so their Windows process startup
// costs can overlap the shorter fixtures.
const windowsFileDurations = new Map([
  ["agent-setup.test.mjs", 18000],
  ["low-touch-review.test.mjs", 90000],
  ["review-incremental.test.mjs", 300000],
]);
export const fixtureNames = () => pendingFixtures.map(([name]) => name);
export function fixtureTest(...args) {
  const shard = globalThis[shardKey];
  if (!shard) return test(...args);
  pendingFixtures.push(args);
}

export function registerFixtureShard() {
  const shard = globalThis[shardKey];
  if (!shard) return;
  const bins = Array.from({ length: shard.count }, () => ({ duration: 0, fixtures: [] }));
  const estimate = (name) => (process.platform === "win32" ? windowsSetupDurations.get(name) : undefined) ??
    durations[name] ?? (name.startsWith("explicit receipt-only proof ") ? 3000 :
    name.startsWith("approach replay ") || name.startsWith("strict proof ") ? 2000 : 100);
  const jobs = pendingFixtures.map((args, order) => ({ args, order, duration: estimate(args[0]) }));
  jobs.sort((a, b) => b.duration - a.duration || a.order - b.order);
  for (const job of jobs) {
    const bin = bins.reduce((best, candidate) => candidate.duration < best.duration ? candidate : best);
    bin.fixtures.push(job);
    bin.duration += job.duration;
  }
  for (const job of bins[shard.index].fixtures) test(...job.args);
  pendingFixtures.length = 0;
}

export function spawnFixtureSync(executable, args, { input, encoding, ...options } = {}) {
  const nativePython = process.platform === "win32" && executable === "python3";
  const command = nativePython ? "python" : executable;
  if (nativePython) options.env = { ...(options.env ?? process.env), PYTHONUTF8: "1" };
  const directory = mkdtempSync(path.join(tmpdir(), "fixture-stdio-"));
  const file = (name) => path.join(directory, name);
  const descriptors = [];
  const open = (name, flags) => {
    const descriptor = openSync(file(name), flags, 0o600);
    descriptors.push(descriptor);
    return descriptor;
  };
  try {
    if (input !== undefined) writeFileSync(file("stdin"), input, { mode: 0o600, flag: "wx" });
    const stdin = input === undefined ? "ignore" : open("stdin", "r");
    const stdout = open("stdout", "wx");
    const stderr = open("stderr", "wx");
    const result = spawnSync(command, args, { ...options, stdio: [stdin, stdout, stderr] });
    return { ...result, stdout: readFileSync(file("stdout"), encoding), stderr: readFileSync(file("stderr"), encoding) };
  } finally {
    for (const descriptor of descriptors) closeSync(descriptor);
    rmSync(directory, { recursive: true, force: true });
  }
}

export function execFixtureSync(executable, args, options) {
  const result = spawnFixtureSync(executable, args, options);
  if (result.error || result.status !== 0) {
    throw Object.assign(result.error ?? new Error(`Fixture ${executable} exited with ${result.status}: ${result.stderr}`), result);
  }
  return result.stdout;
}

const ambientMarkers = [".grok", ".opencode", "opencode.json", "opencode.jsonc", ".agents", "AGENTS.md", ".codex", ".mcp.json"];

function scratchRoots() {
  const roots = [];
  if (process.platform === "linux") for (const dir of [process.env.XDG_RUNTIME_DIR, "/dev/shm"]) {
    try {
      if (!dir || !path.isAbsolute(dir) || realpathSync(dir) !== dir) continue;
      const stats = statfsSync(dir);
      if (stats.type !== 0x01021994 || stats.bavail * stats.bsize < 1024 ** 3) continue;
      let ancestor = dir, clean = true;
      while (true) {
        if (ambientMarkers.some(name => existsSync(path.join(ancestor, name)))) { clean = false; break; }
        const parent = path.dirname(ancestor); if (parent === ancestor) break; ancestor = parent;
      }
      if (clean && !roots.includes(dir)) roots.push(dir);
    } catch { /* unavailable or unsafe tmpfs */ }
  }
  const fallback = realpathSync(tmpdir());
  if (!roots.includes(fallback)) roots.push(fallback);
  return roots;
}

const minimumScratchBytes = 1024n ** 3n;
const scratchOverride = "AI_SKILLS_TEST_SCRATCH_ROOT";

function scratchPathKey(platform, file) {
  return platform === "win32" ? file.toLowerCase() : file;
}

function scratchPathComponents(platform, file) {
  const paths = platform === "win32" ? path.win32 : path.posix;
  const { root } = paths.parse(file);
  if (platform === "win32" ? !/^[a-z]:\\$/i.test(root) : root !== "/") return [];
  const parts = file.slice(root.length).split(platform === "win32" ? /[\\/]/ : "/");
  if (!parts.at(-1)) parts.pop();
  if (parts.some(part => !part || part === "." || part === ".." || /[\x00-\x1f]/.test(part) ||
      (platform === "win32" && (/[:*?"<>|]|[ .]$/.test(part) || /^(con|prn|aux|nul|com[1-9¹²³]|lpt[1-9¹²³])(?:\.|$)/i.test(part))))) return [];
  const components = [root];
  for (const part of parts) components.push(paths.join(components.at(-1), part));
  return components;
}

function sameDirectory(left, right) {
  return left.isDirectory() && right.isDirectory() && left.dev === right.dev && left.ino === right.ino;
}

function scratchStat(file, allowMissing = false) {
  return lstatSync(file, { bigint: true, throwIfNoEntry: !allowMissing });
}

function scratchAncestry(platform, file, { stat = scratchStat, canonical = realpathSync.native } = {}) {
  const components = scratchPathComponents(platform, file);
  if (components.length < 2) return null;
  for (const component of components) {
    if (!stat(component).isDirectory()) return null;
    if (ambientMarkers.some(name => stat((platform === "win32" ? path.win32 : path.posix).join(component, name), true))) return null;
  }
  const parent = components.at(-1);
  if (scratchPathKey(platform, canonical(parent)) !== scratchPathKey(platform, parent)) return null;
  return { parent, components, identity: stat(parent) };
}

// Keep the directory entry, ACL, and child creation checks in native PowerShell.
// Inherit-only ACEs on an ancestor are evaluated on each existing descendant.
const windowsScratchScript = String.raw`
$ErrorActionPreference = 'Stop'
$request = ConvertFrom-Json ([Console]::In.ReadToEnd())
$identity = [Security.Principal.WindowsIdentity]::GetCurrent()
$sid = $identity.User
$trusted = @($sid.Value, 'S-1-5-18', 'S-1-5-32-544', 'S-1-5-80-956008885-3418522649-1831038044-1853292631-2271478464')
function Get-DirectoryDescriptor($entry) {
  $attributes = [IO.File]::GetAttributes($entry)
  if (($attributes -band [IO.FileAttributes]::Directory) -eq 0 -or
      ($attributes -band [IO.FileAttributes]::ReparsePoint) -ne 0) { throw 'Unsafe directory entry' }
  $acl = [IO.Directory]::GetAccessControl($entry)
  return [Security.AccessControl.RawSecurityDescriptor]::new($acl.GetSecurityDescriptorBinaryForm(), 0)
}
function Get-DirectoryRejection($entry, $mask) {
  $descriptor = Get-DirectoryDescriptor $entry
  if ($null -eq $descriptor.DiscretionaryAcl) { return 'missing DACL' }
  if ($descriptor.Owner.Value -notin $trusted) { return 'untrusted owner' }
  foreach ($ace in $descriptor.DiscretionaryAcl) {
    if ($ace -isnot [Security.AccessControl.CommonAce] -or $ace.IsCallback -or
        $ace.AceQualifier -notin @('AccessAllowed', 'AccessDenied')) { return 'unsupported ACE' }
    if (([int]$ace.AceFlags -band [int][Security.AccessControl.AceFlags]::InheritOnly) -ne 0) { continue }
    if ($ace.AceQualifier -eq 'AccessAllowed' -and $ace.SecurityIdentifier.Value -notin $trusted -and
        ($ace.AccessMask -band ($mask -bor 0x50000000)) -ne 0) { return 'untrusted write or replacement rights' }
  }
}
function Get-AncestryRejection {
  for ($i = 0; $i -lt $request.components.Count; $i++) {
    # DELETE, WRITE_DAC, WRITE_OWNER, DELETE_CHILD and WRITE_ATTRIBUTES.
    # Ordinary ancestor grants to add unrelated siblings do not replace the next component.
    $mask = if ($i -eq $request.components.Count - 1) { 0x0d0156 } else { 0x0d0140 }
    $role = if ($i -eq $request.components.Count - 1) { 'scratch parent' } elseif ($i -eq 0) { 'drive root' } else { 'intermediate ancestor' }
    try { $reason = Get-DirectoryRejection $request.components[$i] $mask }
    catch { $reason = 'directory or ACL readback failed' }
    if ($reason) { return "$role at depth $($i): $reason" }
  }
}
function Test-DefaultParent($entry) {
  # Match the shared allocator's non-private parent check for the reference.
  $descriptor = Get-DirectoryDescriptor $entry
  if ($null -eq $descriptor.DiscretionaryAcl -or $descriptor.Owner.Value -notin $trusted) { return $false }
  $acl = [IO.Directory]::GetAccessControl($entry)
  foreach ($rule in $acl.GetAccessRules($true, $true, [Security.Principal.SecurityIdentifier])) {
    if ($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Value -notin $trusted -and
        ([int]$rule.FileSystemRights -band 0x0d0156) -ne 0) { return $false }
  }
  return $true
}
function Refuse($reason) {
  @{ rejected = $reason } | ConvertTo-Json -Compress
}
$rejection = Get-AncestryRejection
if ($rejection) { Refuse $rejection; exit }
if ($request.operation -eq 'probe') {
  $baseline = $request.defaultTemp
  try { $defaultTrusted = Test-DefaultParent $baseline }
  catch { $defaultTrusted = $false }
  if (!$defaultTrusted) {
    $baseline = $request.localTemp
    if (!$baseline -or !(Test-DefaultParent $baseline)) { Refuse 'default temp reference unavailable'; exit }
  }
  $candidateDrive = [IO.Path]::GetPathRoot($request.parent).TrimEnd('\', ':')
  $defaultDrive = [IO.Path]::GetPathRoot($baseline).TrimEnd('\', ':')
  try {
    $candidateInfo = [IO.DriveInfo]::new($candidateDrive)
    $defaultInfo = [IO.DriveInfo]::new($defaultDrive)
    if ($candidateInfo.DriveType -ne [IO.DriveType]::Fixed -or
        $defaultInfo.DriveType -ne [IO.DriveType]::Fixed -or
        $candidateInfo.DriveFormat -notin @('NTFS', 'ReFS')) { Refuse 'fixed NTFS/ReFS volume identity unavailable'; exit }
  } catch { Refuse 'fixed NTFS/ReFS volume identity unavailable'; exit }
  $mountvol = Join-Path $env:SystemRoot 'System32\mountvol.exe'
  function Get-MountvolId($letter) {
    try {
      $raw = & $mountvol "$($letter):\" /L 2>$null
      if ($LASTEXITCODE -ne 0 -or $null -eq $raw) { return $null }
      $id = (@($raw) -join '').Trim()
      if ($id -match '^\\\\\?\\Volume\{[0-9a-fA-F-]+\}\\$') { return $id }
    } catch {}
    return $null
  }
  $candidateId = Get-MountvolId $candidateDrive
  $defaultId = Get-MountvolId $defaultDrive
  if (!$candidateId -or !$defaultId) {
    # Fall back to the ReFS-aware Storage CIM provider when non-elevated mountvol cannot query volume GUIDs.
    try { $volumes = @(Get-CimInstance -Namespace root/Microsoft/Windows/Storage -ClassName MSFT_Volume -Filter 'DriveType = 3') }
    catch { Refuse 'fixed-volume query failed'; exit }
    $candidate = @($volumes | Where-Object DriveLetter -eq $candidateDrive)
    $default = @($volumes | Where-Object DriveLetter -eq $defaultDrive)
    if ($candidate.Count -ne 1 -or $default.Count -ne 1 -or
        $candidate[0].FileSystem -notin @('NTFS', 'ReFS')) { Refuse 'fixed NTFS/ReFS volume identity unavailable'; exit }
    $candidateId = $candidate[0].UniqueId
    $defaultId = $default[0].UniqueId
  }
  @{ candidate = $candidateId; baseline = $defaultId } | ConvertTo-Json -Compress
  exit
}
if ([IO.Directory]::Exists($request.child) -or [IO.File]::Exists($request.child)) {
  Refuse 'scratch directory already exists'; exit
}
$acl = [Security.AccessControl.DirectorySecurity]::new()
$acl.SetOwner($sid)
$acl.SetAccessRuleProtection($true, $false)
$acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new(
    $sid, 'FullControl', 'ContainerInherit,ObjectInherit', 'None', 'Allow'))
try { $null = [IO.Directory]::CreateDirectory($request.child, $acl) }
catch { Refuse 'private directory creation failed'; exit }
try {
  $descriptor = Get-DirectoryDescriptor $request.child
  $rules = $descriptor.DiscretionaryAcl
  $private = ($descriptor.Owner.Value -eq $sid.Value -and
    ([int]$descriptor.ControlFlags -band [int][Security.AccessControl.ControlFlags]::DiscretionaryAclProtected) -ne 0 -and
    $null -ne $rules -and $rules.Count -eq 1 -and $rules[0] -is [Security.AccessControl.CommonAce] -and
    !$rules[0].IsCallback -and $rules[0].AceQualifier -eq 'AccessAllowed' -and
    $rules[0].SecurityIdentifier.Value -eq $sid.Value -and $rules[0].AccessMask -eq 0x1f01ff -and
    [int]$rules[0].AceFlags -eq 3)
} catch { $private = $false }
@{ private = $private } | ConvertTo-Json -Compress
`;

function nativeScratchCommand(file, args, options) {
  const result = spawnSync(file, args, { encoding: "utf8", timeout: 15_000, windowsHide: true, ...options });
  if (result.error || result.status !== 0) {
    const error = new Error("Native scratch probe failed", { cause: result.error });
    error.diagnostic = result.error?.code === "ETIMEDOUT" ? "timeout" : `exit ${result.status ?? "error"}`;
    throw error;
  }
  return result.stdout.trim();
}

function windowsScratchCommand(request) {
  const system = process.env.SystemRoot;
  if (scratchPathComponents("win32", system ?? "").length < 2) throw new Error("Windows system directory is unavailable");
  const powershell = path.join(system, "System32", "WindowsPowerShell", "v1.0");
  return JSON.parse(nativeScratchCommand(path.join(powershell, "powershell.exe"),
    ["-NoProfile", "-NonInteractive", "-Command", windowsScratchScript], {
      timeout: 30_000,
      input: JSON.stringify(request).replace(/[^\x00-\x7f]/g, character =>
        "\\u" + character.charCodeAt(0).toString(16).padStart(4, "0")),
      env: { SystemRoot: system, WINDIR: system, PSModulePath: path.join(powershell, "Modules") },
    }));
}

function withinWindowsProfile(file, profiles) {
  return profiles.some(profile => {
    const relative = path.win32.relative(profile, file);
    return !relative || (relative !== ".." && !relative.startsWith("..\\") && !path.win32.isAbsolute(relative));
  });
}

function macDiskInfo(device, command) {
  const plist = command("/usr/sbin/diskutil", ["info", "-plist", device]);
  return JSON.parse(command("/usr/bin/plutil", ["-convert", "json", "-o", "-", "-"], { input: plist }));
}

function macBackingDisks(directory, command) {
  // POSIX df gives the mounted device even when the path is below the mount point.
  const device = command("/bin/df", ["-P", directory]).split("\n").at(-1).split(/\s+/)[0];
  if (!/^\/dev\/disk\d+(?:s\d+)*$/.test(device)) return null;
  const info = macDiskInfo(device, command);
  if (info.GlobalPermissionsEnabled !== true || !["apfs", "hfs"].includes(info.FilesystemType)) return null;
  const container = info.APFSContainerReference;
  const physicalStores = info.APFSPhysicalStores ??
    (info.FilesystemType === "apfs" && /^disk\d+$/.test(container) ?
      macDiskInfo(container, command).APFSPhysicalStores : undefined);
  const stores = info.FilesystemType === "apfs" ?
    physicalStores?.map(store => store.APFSPhysicalStore) : [info.DeviceIdentifier];
  if (!stores?.length || stores.some(store => !/^disk\d+(?:s\d+)*$/.test(store))) return null;
  const disks = stores.map(store => macDiskInfo(store, command).ParentWholeDisk);
  if (disks.some(disk => !/^disk\d+$/.test(disk) || macDiskInfo(disk, command).VirtualOrPhysical !== "Physical")) return null;
  return disks;
}

function macAclRules(file, command) {
  const [, ...rules] = command("/bin/ls", ["-lde", file], { env: { LC_ALL: "C" } }).split("\n");
  return rules;
}

export function nativeScratchProbe(platform, file, {
  stat = scratchStat, canonical = realpathSync.native, space = statfsSync,
  defaultTemp = tmpdir(), profile = userInfo().homedir, environmentProfile = process.env.USERPROFILE,
  uid = process.getuid?.(), windows = windowsScratchCommand, command = nativeScratchCommand,
  reject = () => {},
} = {}) {
  const entry = scratchAncestry(platform, file, { stat, canonical });
  if (!entry) {
    reject("unsafe or noncanonical path");
    return null;
  }
  const { parent, components, identity } = entry;
  if (platform === "win32") {
    const profiles = [profile, environmentProfile].filter(Boolean);
    if (profiles.some(profile => !path.win32.isAbsolute(profile))) return null;
    if (withinWindowsProfile(parent, profiles) || withinWindowsProfile(parent, profiles.map(profile => canonical(profile)))) return null;
    let localTemp;
    try { localTemp = canonical(path.win32.join(profile, "AppData", "Local")); }
    catch { /* the shared allocator's primary temp can still qualify as a reference */ }
    const volumes = windows({
      operation: "probe", parent, components, defaultTemp: canonical(defaultTemp),
      localTemp,
    });
    if (!volumes?.candidate || !volumes.baseline || volumes.candidate.toLowerCase() === volumes.baseline.toLowerCase()) {
      reject(volumes?.rejected ?? "same or unidentified temp volume");
      return null;
    }
  } else {
    const baseline = canonical(defaultTemp);
    if (identity.dev === stat(baseline).dev) return null;
    if (components.some(component => {
      const { uid: owner, mode } = stat(component);
      return (owner !== 0n && owner !== BigInt(uid)) || (mode & 0o022n) !== 0n ||
        macAclRules(component, command).some(rule => !/^\s*\d+:\s+(?:user|group):.+\sdeny\s/.test(rule));
    })) return null;
    const candidateDisks = macBackingDisks(parent, command);
    const baselineDisks = candidateDisks && macBackingDisks(baseline, command);
    if (!baselineDisks || candidateDisks.some(disk => baselineDisks.includes(disk))) return null;
  }
  const { bavail, bsize } = space(parent, { bigint: true });
  if (bavail * bsize >= minimumScratchBytes) return entry;
  reject("less than 1 GiB available");
  return null;
}

export function allocateNativeScratch(platform, entry, {
  windows = windowsScratchCommand, command = nativeScratchCommand, stat = scratchStat, makeTemp = mkdtempSync,
  uid = process.getuid?.(), reject = () => {},
} = {}) {
  const { parent, components, identity } = entry;
  const canonical = () => scratchPathKey(platform, realpathSync.native(parent)) === scratchPathKey(platform, parent);
  const parentMatches = () => sameDirectory(identity, stat(parent)) && canonical();
  if (!parentMatches()) return null;
  let root;
  let privateAcl;
  if (platform === "win32") {
    root = path.join(parent, "st-" + randomUUID());
    if (stat(root, true)) return null;
    try {
      const result = windows({ operation: "create", parent, components, child: root });
      if (result === null) return null;
      if (result?.rejected) {
        reject(result.rejected);
        return null;
      }
      if (typeof result?.private !== "boolean") throw new Error("Missing allocation readback");
      privateAcl = result.private;
    } catch (error) {
      // The creator is synchronous. If no entry exists after it settles there
      // is no allocation to reconcile. Never adopt an entry on lost readback.
      if (!parentMatches() || stat(root, true)) {
        throw new Error("Windows fixture scratch ownership is ambiguous", { cause: error });
      }
      reject("native directory creation probe failed");
      return null;
    }
  } else {
    try {
      root = makeTemp(path.join(parent, "st-"));
    } catch {
      if (!parentMatches()) throw new Error("macOS fixture scratch parent changed during allocation");
      return null;
    }
  }
  const owned = stat(root);
  const assertOwned = () => {
    if (!parentMatches() || !sameDirectory(owned, stat(root)) ||
        scratchPathKey(platform, realpathSync.native(root)) !== scratchPathKey(platform, root)) {
      throw new Error("Fixture scratch ownership changed");
    }
  };
  assertOwned();
  let verified;
  try {
    verified = platform === "win32" ? privateAcl && privatePath(root) :
      owned.uid === BigInt(uid) && (owned.mode & 0o7777n) === 0o700n && macAclRules(root, command).length === 0;
  } catch {
    verified = false;
  }
  if (!verified) {
    assertOwned();
    rmdirSync(root);
    if (stat(root, true)) throw new Error("Rejected fixture scratch directory still exists after cleanup");
    reject("created directory failed privacy verification");
    return null;
  }
  assertOwned();
  return { root, assertOwned };
}

export function selectNativeScratch({ sharded, platform = process.platform, env = process.env,
  probe = nativeScratchProbe, allocate = allocateNativeScratch, fallback = privateTemporaryDirectory,
  diagnose = () => {},
} = {}) {
  if (sharded && ["win32", "darwin"].includes(platform)) {
    const seen = new Set();
    for (const source of [scratchOverride, "RUNNER_TEMP"]) {
      const candidate = env[source];
      if (!candidate) continue;
      // Normalize only after rejecting aliases such as dot components.
      const parent = scratchPathComponents(platform, candidate).at(-1);
      if (!parent) continue;
      const key = scratchPathKey(platform, parent);
      if (seen.has(key)) continue;
      seen.add(key);
      const reject = reason => diagnose(source, reason);
      let entry;
      try {
        entry = probe(platform, candidate, { reject });
      } catch (error) {
        // A read-only probe failure makes this candidate unavailable.
        reject(error?.diagnostic ? `native scratch probe failed (${error.diagnostic})` : "native scratch probe failed");
        continue;
      }
      if (!entry) continue;
      const scratch = allocate(platform, entry, { reject });
      if (scratch) return { ...scratch, source };
    }
  }
  return { root: fallback("st-") };
}

function testFiles(filenames, root) {
  const weight = new Map([
    ["delivery-runtime.test.mjs", 111], ["review-direct.test.mjs", 88],
    ["item55-pr-fix-lineage.test.mjs", 69], ["operator-workflow.test.mjs", 64],
    ["protected-finish.test.mjs", 63], ["implementer-runtime.test.mjs", 105],
    ["low-touch-delivery.test.mjs", 68],
  ]);
  const parallelism = availableParallelism();
  const standalone = new Set(["delivery-operations.test.mjs", "git-environment.test.mjs", "local-profile-installation.test.mjs", "native-installation.test.mjs", "agent-setup.test.mjs"]);
  const sources = new Map(filenames.map(name => [name, readFileSync(path.join(directory, name), "utf8")]));
  const fileDuration = name => {
    const titles = [...sources.get(name).matchAll(/\b(?:test|fixtureTest)\(\s*(["'`])((?:\\.|(?!\1)[\s\S])*?)\1/g)];
    return Math.max(200, titles.reduce((sum, match) => sum + (durations[match[2]] ?? 120), 0));
  };
  const small = filenames.filter(name => !shardCounts.has(name) && !standalone.has(name) &&
    !/(?:delete\s+)?process\.env(?:\.[A-Za-z_][\w]*|\[[^\]]+\])?\s*=|delete\s+process\.env|process\.chdir\(|globalThis|process\.on\(|process\.once\(/.test(sources.get(name)));
  const batches = Array.from({ length: Math.min(3, parallelism) }, () => ({ names: [], duration: 0 }));
  for (const name of small.sort((a, b) => fileDuration(b) - fileDuration(a))) {
    const bin = batches.reduce((a, b) => b.duration < a.duration ? b : a);
    bin.names.push(name); bin.duration += fileDuration(name);
  }
  const jobs = filenames.filter(name => !small.includes(name)).flatMap((name) => {
    const base = shardCounts.get(name) ?? 1;
    const count = parallelism <= 4 ? Math.min(base, parallelism, ["operator-workflow.test.mjs", "low-touch-delivery.test.mjs", "protected-finish.test.mjs", "openspec-integration.test.mjs"].includes(name) ? 2 : base) : base;
    const measured = estimates[name];
    const duration = measured && count !== measured.length ? measured.reduce((sum, value) => sum + value, 0) / count : null;
    return Array.from({ length: count }, (_, index) => ({ name, count, index, sharded: shardCounts.has(name),
      duration: duration ?? measured?.[index] ?? (weight.has(name) ? weight.get(name) * 1000 / count : fileDuration(name)) }));
  });
  batches.forEach((batch, index) => { if (batch.names.length) jobs.push({ name: `batch-${index}.test.mjs`, names: batch.names, duration: Math.min(batch.duration, 11000), index: 0 }); });
  jobs.sort((a, b) => b.duration - a.duration || a.name.localeCompare(b.name) || a.index - b.index);
  return jobs.map(({ name, names, count, index, sharded }, order) => {
    const sources = (names ?? [name]).map(file => path.join(directory, file));
    const scratch = path.join(root, String(order).padStart(5, "0"));
    mkdirSync(scratch, { mode: 0o700 });
    const home = path.join(scratch, "home");
    const temporary = path.join(scratch, "tmp");
    mkdirSync(home, { mode: 0o700 });
    mkdirSync(temporary, { mode: 0o700 });
    const env = {
      PATH: ["delivery-operations.test.mjs", "git-environment.test.mjs"].includes(name) ? process.env.PATH : "/usr/bin:/bin",
      LC_ALL: "C",
      HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: path.join(home, "data"),
      XDG_CACHE_HOME: path.join(home, "cache"), XDG_STATE_HOME: path.join(home, "state"),
      TMPDIR: temporary, TMP: temporary, TEMP: temporary,
      GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: "/dev/null", AI_SKILLS_GIT_TEMPLATES: path.join(root, "git-templates"),
    };
    const wrapper = path.join(scratch, name);
    writeFileSync(wrapper, [
      // Preserve the native test reporter's parent/child protocol.
      'for (const key of Object.keys(process.env)) if (key !== "NODE_TEST_CONTEXT") delete process.env[key];',
      `Object.assign(process.env, ${JSON.stringify(env)});`,
      ...(sharded ? [`globalThis[Symbol.for(${JSON.stringify(Symbol.keyFor(shardKey))})] = ${JSON.stringify({ index, count })};`] : []),
      ...sources.map(source => `await import(${JSON.stringify(pathToFileURL(source).href)});`),
      ...(sharded ? [`(await import(${JSON.stringify(import.meta.url)})).registerFixtureShard();`] : []),
      "",
    ].join("\n"), { mode: 0o600, flag: "wx" });
    return wrapper;
  });
}

function runTests(args, options = {}) {
  return new Promise((resolve, reject) => {
    const runner = spawn(process.execPath, ["--test", ...args], { stdio: "inherit", ...options });
    runner.once("error", reject);
    runner.once("exit", (code) => resolve(code ?? 1));
  });
}

export function isolatedRunnerEnvironment(env = process.env) {
  return Object.fromEntries(Object.entries(env)
    .filter(([name]) => !/^(?:GIT_|NODE_OPTIONS$|LOCALAPPDATA$|APPDATA$|WIKI_OPERATOR$|AI_SKILLS_TEST_SCRATCH_ROOT$)/i.test(name)));
}

function unlockDirectory(dir) {
  if (!lstatSync(dir, { throwIfNoEntry: false })) return;
  chmodSync(dir, 0o700);
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) unlockDirectory(file);
    else if (entry.isFile()) chmodSync(file, 0o600);
  }
}

export async function runNativeFixtures(filenames, args, { serial = false, sharded = false,
  selectScratch = selectNativeScratch, run = runTests,
} = {}) {
  const { root, assertOwned, source } = selectScratch({
    sharded,
    diagnose(source, reason) {
      if (process.platform === "win32" && process.env.GITHUB_ACTIONS === "true") {
        process.stdout.write(`Native fixture scratch rejected ${source}: ${reason}\n`);
      }
    },
  });
  try {
    if (sharded && ["win32", "darwin"].includes(process.platform)) {
      process.stdout.write(`Native fixture scratch: ${source ?? "private temporary fallback"}\n`);
    }
    const config = path.join(root, "gitconfig");
    const templates = path.join(root, "templates");
    writeFileSync(config, "[core]\n\tautocrlf = false\n\tlongpaths = true\n");
    mkdirSync(templates);
    const concurrency = nativeFixtureConcurrencyFromEnv({ sharded, serial });
    const jobs = filenames.flatMap(name => {
      const windowsSetup = process.platform === "win32" && name === "agent-setup.test.mjs";
      const count = sharded ? Math.min(windowsSetup ? 3 : shardCounts.get(name) ?? 1, concurrency) : 1;
      const estimate = (process.platform === "win32" ? windowsFileDurations.get(name) : undefined) ??
        estimates[name]?.reduce((sum, duration) => sum + duration, 0) ?? 0;
      return Array.from({ length: count }, (_, shard) => ({ name, count, shard, duration: estimate / count }));
    });
    if (sharded) jobs.sort((a, b) => b.duration - a.duration || a.name.localeCompare(b.name) || a.shard - b.shard);
    const wrappers = jobs.map(({ name, count, shard }, index) => {
      const ordinal = String(index).padStart(3, "0");
      const fixture = path.join(root, ordinal);
      const home = path.join(fixture, "home");
      const temp = path.join(fixture, "tmp");
      const localAppData = path.join(home, "appdata-local");
      const appData = path.join(home, "appdata-roaming");
      mkdirSync(home, { recursive: true });
      mkdirSync(temp);
      mkdirSync(localAppData);
      mkdirSync(appData);
      const env = {
        HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: path.join(home, "config"),
        LOCALAPPDATA: localAppData, APPDATA: appData,
        XDG_DATA_HOME: path.join(home, "data"), XDG_CACHE_HOME: path.join(home, "cache"),
        XDG_STATE_HOME: path.join(home, "state"), TMPDIR: temp, TMP: temp, TEMP: temp,
        GIT_CONFIG_NOSYSTEM: "1", GIT_CONFIG_GLOBAL: config, AI_SKILLS_GIT_TEMPLATES: templates,
      };
      const file = path.join(root, ordinal + "-" + name);
      writeFileSync(file, [
        `Object.assign(process.env, ${JSON.stringify(env)});`,
        ...(count > 1 ? [`globalThis[Symbol.for(${JSON.stringify(Symbol.keyFor(shardKey))})] = ${JSON.stringify({ index: shard, count })};`] : []),
        `await import(${JSON.stringify(pathToFileURL(path.join(directory, name)).href)});`,
        ...(count > 1 ? [`(await import(${JSON.stringify(import.meta.url)})).registerFixtureShard();`] : []),
        "",
      ].join("\n"));
      return file;
    });
    return await run([...args, `--test-concurrency=${concurrency}`, ...wrappers], { env: isolatedRunnerEnvironment() });
  } finally {
    assertOwned?.();
    try {
      if (process.platform !== "win32") unlockDirectory(path.join(root, "templates"));
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
    if (assertOwned && scratchStat(root, true)) throw new Error("Fixture scratch directory still exists after cleanup");
  }
}

async function main() {
  const args = process.argv.slice(2);
  const modes = new Set();
  while (args[0] === "--serial" || args[0] === "--portable") modes.add(args.shift());
  const serial = modes.has("--serial");
  const portable = modes.has("--portable");
  const filenames = readdirSync(directory).filter((name) => name.endsWith(".test.mjs")).sort();
  if (portable) {
    const missing = PORTABLE_TEST_FILES.filter((name) => !filenames.includes(name));
    if (missing.length) throw new Error(`Missing portable test files: ${missing.join(", ")}`);
  }
  const native = (sharded = false) => runNativeFixtures(portable ? PORTABLE_TEST_FILES : filenames, args, { serial, sharded });
  if (portable || serial || args.length || availableParallelism() < 2) return native();
  if (process.platform !== "linux") return native(true);

  let root;
  let shardFiles;
  try {
    accessSync("/usr/bin/git", constants.X_OK);
    accessSync("/usr/bin/python3", constants.X_OK);
    for (const base of scratchRoots()) { try { root = mkdtempSync(path.join(base, "st-")); break; } catch { /* try next writable base */ } }
    if (!root) throw new Error("No writable private scratch directory");
    mkdirSync(path.join(root, "git-templates"), { mode: 0o700 });
    const info = lstatSync(root);
    if (info.uid !== process.getuid() || (info.mode & 0o777) !== 0o700) {
      throw new Error("Fixture shard directory is not owner-private");
    }
    // Node sorts file paths, so ordinal wrapper paths preserve the job order.
    shardFiles = testFiles(filenames, root);
  } catch (error) {
    if (root) rmSync(root, { recursive: true, force: true });
    process.stderr.write(`Using unsharded fixtures. ${error.message}\n`);
    return native();
  }

  try {
    // Prevent Node options or preloads from changing test-file process isolation.
    const env = isolatedRunnerEnvironment();
    const parallelism = availableParallelism();
    return await runTests([`--test-concurrency=${parallelism <= 4 ? parallelism * 4 : Math.min(20, parallelism)}`, ...shardFiles], { env });
  } finally {
    unlockDirectory(path.join(root, "git-templates"));
    rmSync(root, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await main();
}
