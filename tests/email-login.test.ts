import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { authenticate } from "@/app/(live)/login/password";

const provider = vi.hoisted(() => ({
  signUp: vi.fn(), signInWithPassword: vi.fn(), verifyOtp: vi.fn(), signOut: vi.fn(),
}));
const complete = vi.hoisted(() => vi.fn());
vi.mock("@/server/auth/production", () => ({authClient: async () => provider, completeLogin: complete}));
vi.mock("@/server/session", () => ({clientIp: async () => "127.0.0.1"}));
vi.mock("@/server/db", () => ({getDb: async () => ({})}));
vi.mock("@/server/auth/rate-limit", () => ({
  hitRateLimit: async () => true, isLocked: async () => false, emailHash: () => "test", recordAuthEvent: vi.fn(),
}));
vi.mock("next/navigation", () => ({redirect: (path:string) => {throw new Error(path);}}));

const email = "teacher@example.invalid";
const session = {user:{email, email_confirmed_at:"2026-01-01T00:00:00Z"}};
function form() {
  const data = new FormData();
  const password = "Aa1" + crypto.randomUUID();
  for (const [k,v] of Object.entries({email,password,confirmPassword:password,full_name:"Synthetic Teacher",interest:"teacher"}))
    data.set(k,v);
  return data;
}
beforeEach(() => vi.stubGlobal("fetch",vi.fn(() => {throw new Error("Network disabled");})));
afterEach(() => {vi.unstubAllGlobals(); vi.resetAllMocks();});

it("sends only profile fields as signup metadata and requires verification", async () => {
  provider.signUp.mockResolvedValue({data:{session:null}, error:null});
  const data = form();
  data.set("role","admin");
  await expect(authenticate("register","",data)).rejects.toThrow("/login?mode=verify&sent=1");
  expect(provider.signUp.mock.calls[0][0].options.data).toEqual({
    full_name:"Synthetic Teacher", contact_phone:"", interest:"teacher",
  });
  expect(complete).not.toHaveBeenCalled();
});

it("requires matching verified email before creating a login session", async () => {
  const data = form();
  for (const user of [{email}, {...session.user,email:"other@example.invalid"}]) {
    provider.signInWithPassword.mockResolvedValue({data:{session:{user}},error:null});
    expect(await authenticate("login","",data)).toContain("Unable to continue");
  }
  expect(complete).not.toHaveBeenCalled();
  provider.signInWithPassword.mockResolvedValue({data:{session},error:null});
  data.set("remember","on");
  await expect(authenticate("login","",data)).rejects.toThrow("/live");
  expect(complete).toHaveBeenCalledExactlyOnceWith(session,true);
});

it("rejects invalid verification input and completes a verified signup", async () => {
  const data = form();
  expect(await authenticate("verify","",data)).toContain("Check your email code");
  expect(provider.verifyOtp).not.toHaveBeenCalled();
  data.set("token","0".repeat(8));
  provider.verifyOtp.mockResolvedValue({data:{session},error:null});
  await expect(authenticate("verify","",data)).rejects.toThrow("/live");
  expect(provider.verifyOtp.mock.calls[0][0].type).toBe("signup");
  expect(complete).toHaveBeenCalledExactlyOnceWith(session,false);
});
