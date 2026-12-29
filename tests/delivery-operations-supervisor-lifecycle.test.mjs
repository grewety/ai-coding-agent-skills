import { testPolicyCorrection, testPolicySettlement } from "./delivery-operations-pipeline-policy.mjs";
import { fixtureTest } from "./test-shards.mjs";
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

fixtureTest("pipeline policy: pinned checks and correction", testPolicyCorrection);
fixtureTest("pipeline policy: template review settlement", testPolicySettlement);
