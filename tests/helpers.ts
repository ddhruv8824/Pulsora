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

let visitor: string | undefined;
/** Stand in for next/headers, which only works inside a running server. Call before importing the app. */
export function fakeCookies() {
  const file = require.resolve("next/headers");
  const cookies = async () => ({ get: (name: string) => (name === "pulsora_visitor" && visitor ? { value: visitor } : undefined) });
  require.cache[file] = { id: file, filename: file, loaded: true, exports: { cookies } } as unknown as NodeJS.Module;
}
/** The following calls are made by this visitor. */
export const asVisitor = (id?: string) => { visitor = id; };
