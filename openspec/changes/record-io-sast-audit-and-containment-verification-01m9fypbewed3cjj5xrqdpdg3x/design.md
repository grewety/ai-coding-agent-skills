---
metadata_version: 1
artifact: design
change: record-io-sast-audit-and-containment-verification-01m9fypbewed3cjj5xrqdpdg3x
---

## Scanner references

The public report lists two locations on a moving `main` link and describes
four additional locations without naming them. The Aikido task did not expose
its detailed locations publicly. Git revision `5d5b4e9` contains both exact
public line matches. The full filesystem inventory below covers both mirrored
files independently of the scanner labels.

| Public report reference | Historical call at `5d5b4e9` | Audited baseline at `3bef0239` | Candidate |
| --- | --- | --- | --- |
| 108 | `readBytes` opens the target read-only | 169 | 171 |
| 176 | `publishBytes` creates the exclusive staging descriptor | 262 | 275 |
| Four additional locations | Location details unavailable | Complete filesystem inventory below | Complete filesystem inventory below |

## Containment and custody

Callers select records within their approved roots. `assertContainedPath`
enforces lexical ancestry against the supplied root. The low-level read and
publish helpers validate the target against its canonical parent, while
private record callers establish the broader trust boundary.
`directoryIdentity` checks each ancestor, and descriptor and path checks
compare device, inode, size, and timestamps where applicable. `O_NOFOLLOW`
and `O_NONBLOCK` apply where the host exposes them. These checks operate on
the supported private-directory or trusted-caller boundary. Path-based Node
operations rely on that boundary for namespace stability between syscalls.

The audited baseline lacked explicit safe-integer read-limit validation and
looked up recovery-target metadata before checking the parent. Direct staging
cleanup also needed canonical parent and distinct-name checks. The patch checks
limits before I/O, verifies parent identity and canonical leaves in recovery and
cleanup, and requires the expected two-link pair before removal. A clean
single-link destination or an absent recovery target in a valid parent returns
`false`. A nonregular target or an ambiguous publication fails closed.

## Filesystem sink matrix

Candidate line numbers apply to both byte-identical `record-io.mjs` copies.

| Line | Filesystem call | Containment and custody |
| --- | --- | --- |
| 53 | `lstatSync(current)` | Starts at a valid absolute normalized directory, walks only its ancestors, and requires directory type. |
| 54 | `realpathSync.native(current)` | Runs after directory type validation and must match the path under platform case rules. |
| 67 | Windows `.Attributes` | Checks ancestor reparse attributes after the Node ancestor check, using a fixed script and directory environment variable. |
| 69 | Windows `GetAccessControl()` | Reads the ACL after the Windows ancestor walk. |
| 74 | Windows `GetOwner()` | Requires the current user or its owner SID. |
| 75 | Windows `GetAccessRules()` | Refuses allow rules outside the current user, owner, SYSTEM, and Administrators. Directory identity is rechecked after ACL verification. |
| 116 | `git rev-parse --git-dir` | Uses the verified private directory and removes inherited `GIT_*` variables. Accepts only Git's explicit outside-repository result. |
| 133 | `mkdirSync(guard)` | Creates a contained sibling with owner-only POSIX mode after validating record and private parent. An existing guard stops the update. |
| 145 | `rmdirSync(guard)` | Removes the empty guard only after matching parent and guard identities. |
| 150 | `lstatSync(file)` in `leaf` | Callers use a contained path in the checked parent. Rejects nonregular or multiply linked leaves. |
| 155 | `realpathSync.native(file)` in `leaf` | Requires a canonical single-link regular file. |
| 171 | `openSync(file)` | Opens read-only after checking the parent, canonical leaf, link count, size, and read limit. Adds no-follow and nonblocking flags where available. |
| 173 | `fstatSync(fd)` before read | Requires a regular single-link descriptor. Compares identity, size, and timestamps against the initial and current leaf and rechecks the parent. |
| 180 | `readSync(fd)` | Reads through the verified descriptor into a buffer sized from the checked file size plus one byte to detect growth. |
| 184 | `fstatSync(fd)` after read | Requires the expected byte count and unchanged descriptor, leaf, and parent identity before returning bytes. |
| 189 | `closeSync(fd)` | Releases the read descriptor in `finally`. |
| 224 | `lstatSync(destination)` during cleanup | Requires a contained destination in the verified parent on each attempt. Matches expected device and inode and requires regular-file type. |
| 225 | `lstatSync(temporary)` during cleanup | Requires a distinct canonical sibling. A present stage must identify the expected regular inode and both names must report two links. |
| 226 | `realpathSync.native(destination)` | Confirms canonical spelling after identity and type checks. |
| 230 | `realpathSync.native(temporary)` | Confirms canonical spelling of the verified staging name. |
| 233 | `remove(temporary)` with default `unlinkSync` | Rechecks the parent immediately before removal. Retries revalidate custody. After removal, checks the parent and the surviving single-link destination. |
| 252 | `lstatSync(file)` for recovery | Runs after normalized target, lexical containment, and canonical parent checks. Requires a regular file with one link for clean state or two for recovery. |
| 254 | `realpathSync.native(file)` for recovery | Rejects a noncanonical published leaf before listing staging names. |
| 258 | `readdirSync(directory)` | Lists only the verified private parent with matching identity. Filters staging names by the supplied pattern. |
| 260 | `lstatSync(candidate)` | Stats contained entries from the private directory and filters by the published device and inode. |
| 261 | `lstatSync(file)` after listing | Recognizes already-completed cleanup only for the same inode with one link and no matching stage. Otherwise requires exactly one match and revalidates the private parent before delegated cleanup. |
| 275 | `openSync(temporary)` | Creates a UUID-named sibling exclusively with `O_EXCL`, mode `0o600`, and no-follow where available, after canonical parent checking. |
| 279 | `fstatSync(fd)` before write | Requires a regular descriptor, an identity-matching canonical single-link staging leaf, and an unchanged parent. |
| 284 | `writeSync(fd)` | Writes through the verified staging descriptor and requires forward progress. |
| 288 | `fsyncSync(fd)` | Flushes the staged bytes through the same descriptor before publication. |
| 289 | `fstatSync(fd)` after write | Captures staged metadata. Before publication, checks parent identity and staged metadata and rereads bytes for exact equality. |
| 296 | `renameSync(temporary, file)` | Replaces atomically only in replace mode after comparing the current destination with its original state and verifying the staged bytes. |
| 298 | `linkSync(temporary, file)` in replace mode | Publishes to a missing destination without clobbering a new arrival. Cleans up the validated same-directory staging link. |
| 302 | `linkSync(temporary, file)` without replace | Atomically refuses an existing destination, then uses the same verified staging cleanup on success. |
| 306 | `closeSync(fd)` | Releases the write descriptor before filesystem cleanup. |
| 309 | `lstatSync(temporary)` during failure cleanup | Requires unchanged parent identity and matches the staging inode captured from the open descriptor. |
| 309 | `unlinkSync(temporary)` during failure cleanup | Removes only the staging name whose inode matches the descriptor. |

## Regression evidence

The fixture suite covers invalid paths and limits, directory redirection,
symlink and hardlink leaves, strict JSON, fresh and replacement publication,
synchronous publication-hook tampering, interrupted staging recovery, cleanup
refusals, private ACL or POSIX mode checks, and outstanding update guards.
Windows parent redirection uses a directory junction. The file-symlink
fixture skips only if Windows denies the required symlink privilege.
