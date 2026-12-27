import "server-only";

export function sessionSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error("Invalid session configuration");
  return new TextEncoder().encode(secret);
}
