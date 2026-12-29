import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

/** Point the app at an empty throw-away database. Call before importing anything from lib/ or app/. */
export function isolate(env: Record<string, string> = {}) {
  for (const k of ["ANTHROPIC_API_KEY", "ANTHROPIC_AUTH_TOKEN", "ANTHROPIC_BASE_URL", "BLOB_READ_WRITE_TOKEN", "BLOB_STORE_ID", "PULSORA_DEMO", "PULSORA_SHOWCASE", "DEMO_PASSWORD"]) {
    delete process.env[k];
  }
  Object.assign(process.env, { DATA_DIR: mkdtempSync(path.join(tmpdir(), "pulsora-test-")) }, env);
}

export const params = <T>(p: T) => ({ params: Promise.resolve(p) });
