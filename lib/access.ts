// Password gate. Active only when DEMO_PASSWORD is set, so local development stays open.
// Showcase mode is always open: it only replays sample data, so there is nothing to protect.
// The cookie holds a hash, never the password.
export const ACCESS_COOKIE = "pulsora_access";

/** The password visitors must enter, or undefined when the app is open. */
export function requiredPassword(): string | undefined {
  if (process.env.PULSORA_SHOWCASE === "1") return undefined;
  return process.env.DEMO_PASSWORD || undefined;
}

export async function accessToken(password: string): Promise<string> {
  const data = new TextEncoder().encode(`pulsora-demo:${password}`);
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
