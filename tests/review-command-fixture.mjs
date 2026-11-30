import { reviewCommand } from "../skills/autonomous-ai-agents/autonomous-implementation-review/scripts/review-candidate.mjs";

export async function reviewFixtureCommand(env, args) {
  const previous = process.env;
  const mask = process.umask(0o077);
  process.env = { ...env, NODE_TEST_CONTEXT: previous.NODE_TEST_CONTEXT,
    ...(previous.V8_PRECISE_COV_DIR ? { V8_PRECISE_COV_DIR: previous.V8_PRECISE_COV_DIR } : {}) };
  try {
    return await reviewCommand(args);
  } catch (error) {
    return { error: error.disposition ? JSON.stringify(error.disposition) + "\n" :
      `Review stopped: ${error.code ? `unsafe, missing or existing local artifact (${error.code})` : error.message}\n` };
  } finally {
    process.env = previous;
    process.umask(mask);
  }
}
