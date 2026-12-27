import { X509Certificate } from "node:crypto";
import { checkServerIdentity, createSecureContext } from "node:tls";
import { expect, it } from "vitest";
import { supabaseTls } from "@/server/db/supabase-tls";

it("loads the audited Supabase production CA as a valid trust anchor", () => {
  const ca = new X509Certificate(supabaseTls.ca);
  expect(ca.fingerprint256).toBe("80:70:25:AD:50:D4:ED:21:9D:2C:9C:7D:29:9C:00:4F:82:4E:B0:0C:F7:F6:5A:FE:F6:07:D0:7B:72:E6:CA:FA");
  expect(ca.ca && ca.verify(ca.publicKey)).toBe(true);
  expect(Date.parse(ca.validFrom)).toBeLessThan(Date.now());
  expect(Date.parse(ca.validTo)).toBeGreaterThan(Date.now());
  expect(() => createSecureContext(supabaseTls)).not.toThrow();
});

it("requires a trusted chain and rejects the wrong hostname", () => {
  expect(supabaseTls.rejectUnauthorized).toBe(true);
  expect(supabaseTls.checkServerIdentity).toBe(checkServerIdentity);
  const peer = new X509Certificate(supabaseTls.ca).toLegacyObject();
  expect(supabaseTls.checkServerIdentity("wrong.example.invalid", peer)).toBeInstanceOf(Error);
});
