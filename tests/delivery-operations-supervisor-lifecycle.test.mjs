import { loadBootstrappedWiki } from "./delivery-operations-supervisor-helpers.mjs";
import {
  testBeforeClaim, testParallelFailure, testCredentialLiterals, testTerminalEvidence,
  testWaveTrainLifecycle,
} from "./delivery-operations-wave-train.mjs";

testBeforeClaim([["unknown", "offline"]]);

testParallelFailure();

testCredentialLiterals();

testTerminalEvidence();

testWaveTrainLifecycle(loadBootstrappedWiki);
