# Spec Delta

## MODIFIED Requirements

### Requirement: Reconcile one bounded tick

The runner SHALL serialize `tick --once` by OS exclusive creation per canonical records root, bind the lock to host, boot, PID and native start token, and bound inline commands and tick duration.

#### Scenario: Concurrent first acquisition
- **WHEN** independent processes race on a valid fresh root without `tick.guard` and the winner holds its lease
- **THEN** the runner SHALL bound publication retries, admit exactly one owner and return `null` (busy) to every other caller without throwing on transient publication or turnover
- **AND** a new caller can acquire after release

#### Scenario: Unsafe guard
- **WHEN** a guard is corrupt, redirected, persistently hard-linked or has a version other than numeric 1
- **THEN** the runner SHALL reject it without modifying it or entering the lock transition

#### Scenario: Contention
- **WHEN** ticks race for a live or abandoned lock
- **THEN** return exit 0 and `{"status":"busy"}` for contention and admit at most one successor after proven local owner death and atomic custody revalidation
- **AND** hold on uncertain identity or foreign custody

#### Scenario: Held or overdue work
- **WHEN** a tick owns the lock, even under pause, grant expiry or pending decisions
- **THEN** inspect every active lease and result, ingest matching receipts once and update last_tick_at independently of dispatch
- **AND** terminate overdue verified local workloads under containment and require proof of full exit before clearing custody or replacing work. Retain custody and raise a Decision Card on uncertainty
- **AND** never judge or signal foreign owners. Use boot-local monotonic elapsed time, conservative UTC across boots and at most one bounded sleep grace per launch. Halt actions on material rollback
