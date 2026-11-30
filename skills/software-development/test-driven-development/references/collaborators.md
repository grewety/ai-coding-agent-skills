# Collaborators and counterexamples

Prefer real owned collaborators. Substitute a system boundary when external I/O, nondeterminism, cost or failure modes make a test otherwise impractical; verify the observable contract, not internal call choreography.

When a formal model produces a counterexample, record the initial state and each transition. Replay the sequence step by step through the real application interface as a deterministic failing test. Compare observed intermediate states with the model; if they diverge, investigate the correspondence before calling it an application defect. Fix the verified defect and rerun the replay and relevant suite.
