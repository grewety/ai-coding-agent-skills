import { loadBootstrappedWiki } from "./delivery-operations-supervisor-helpers.mjs";
import {
  testTerminalEvidence, testWaveTrainLifecycle, testParallelFailure, testBeforeClaim,
  testReviewRejection, testCorrectionRounds,
} from "./delivery-operations-wave-train.mjs";

testTerminalEvidence();

testWaveTrainLifecycle(loadBootstrappedWiki);

testParallelFailure();
testBeforeClaim([["dirty", "locked"]]);
testReviewRejection([["oversized", "agy-protocol"]]);
testCorrectionRounds([1]);
