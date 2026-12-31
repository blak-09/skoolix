import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { authenticate } from "@/app/(live)/login/password";

const provider = vi.hoisted(() => ({
  signUp: vi.fn(), signInWithPassword: vi.fn(), verifyOtp: vi.fn(), signOut: vi.fn(),
}));
const complete = vi.hoisted(() => vi.fn());
vi.mock("@/server/auth/production", () => ({authClient: async () => provider, completeLogin: complete}));
vi.mock("@/server/session", () => ({clientIp: async () => "127.0.0.1"}));
vi.mock("@/server/db", () => ({getDb: async () => ({asSystem:async()=>[{ok:true}]})}));
vi.mock("@/server/auth/rate-limit", () => ({
  hitRateLimit: async () => true, isLocked: async () => false, emailHash: () => "test", recordAuthEvent: vi.fn(),
}));
vi.mock("next/navigation", () => ({redirect: (path:string) => {throw new Error(path);}}));

const email = "teacher@example.invalid";
const session = {user:{email, email_confirmed_at:"2026-01-01T00:00:00Z"}};
function form() {
  const data = new FormData();
  const password = "Aa1" + crypto.randomUUID();
  for (const [k,v] of Object.entries({email,password,confirmPassword:password,full_name:"Synthetic Teacher",interest:"teacher",contact_phone:"9876543210"}))
    data.set(k,v);
  return data;
}
beforeEach(() => vi.stubGlobal("fetch",vi.fn(() => {throw new Error("Network disabled");})));
afterEach(() => {vi.unstubAllGlobals(); vi.resetAllMocks();});

it("accepts a provider session without OTP and sends only profile hints as metadata", async () => {
  vi.stubEnv("SKOOLIX_PASSWORD_SIGNUP","1");
  provider.signUp.mockResolvedValue({data:{session}, error:null});
  const data = form();
  data.set("role","admin");
  await expect(authenticate("register","",data)).rejects.toThrow("/live");
  expect(provider.signUp.mock.calls[0][0].options.data).toEqual({
    full_name:"Synthetic Teacher", contact_phone:"9876543210", interest:"teacher",
  });
  expect(complete).toHaveBeenCalledOnce();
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

it("does not start a session when the provider still requires confirmation",async()=>{
  vi.stubEnv("SKOOLIX_PASSWORD_SIGNUP","1");
  provider.signUp.mockResolvedValue({data:{session:null},error:null});
  expect(await authenticate("register","",form())).toContain("email verification");
  expect(complete).not.toHaveBeenCalled();
});

it("handles admin signup without an activation code and redirects to school setup",async()=>{
  vi.stubEnv("SKOOLIX_PASSWORD_SIGNUP","1");
  const data=form();
  data.set("interest","admin");
  data.delete("contact_phone");
  provider.signUp.mockResolvedValue({data:{session},error:null});
  await expect(authenticate("register","",data)).rejects.toThrow("/live/join?role=admin");
  expect(complete).toHaveBeenCalledOnce();
});

it("distinguishes throttling, provider outages and session setup failures without exposing raw errors",async()=>{
  vi.stubEnv("SKOOLIX_PASSWORD_SIGNUP","1");
  provider.signUp.mockResolvedValue({data:{session:null},error:{code:"over_email_send_rate_limit",status:429}});
  expect(await authenticate("register","",form())).toContain("Too many attempts");
  provider.signInWithPassword.mockResolvedValue({data:{session:null},error:{status:503}});
  expect(await authenticate("login","",form())).toContain("service unavailable");
  provider.signInWithPassword.mockResolvedValue({data:{session},error:null});
  complete.mockRejectedValueOnce(new Error("synthetic provider detail"));
  expect(await authenticate("login","",form())).toContain("could not start your session");
});
