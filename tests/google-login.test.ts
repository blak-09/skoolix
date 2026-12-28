import {afterEach,expect,it,vi} from "vitest";
import {googleLogin} from "@/app/(live)/login/password";

const {set,limit}=vi.hoisted(()=>({set:vi.fn(),limit:vi.fn()}));
vi.mock("next/headers",()=>({cookies:async()=>({get:()=>undefined,set,delete:vi.fn()})}));
vi.mock("@/server/session",()=>({clientIp:async()=>"127.0.0.1"}));
vi.mock("@/server/db",()=>({getDb:async()=>({})}));
vi.mock("@/server/db/target",()=>({assertTarget:vi.fn()}));
vi.mock("@/server/auth/rate-limit",()=>({hitRateLimit:limit}));
afterEach(()=>{vi.unstubAllEnvs();vi.unstubAllGlobals();vi.clearAllMocks();});

it("asks for an account choice and keeps the PKCE verifier in a secure cookie",async()=>{
  const network=vi.fn(()=>{throw new Error("Unexpected network access");});
  vi.stubGlobal("fetch",network);
  vi.stubEnv("SKOOLIX_GOOGLE_ENABLED","1");
  vi.stubEnv("SKOOLIX_ORIGIN","https://school.example.invalid");
  vi.stubEnv("SUPABASE_URL","https://auth.example.invalid");
  vi.stubEnv("SUPABASE_ANON_KEY","synthetic-public");
  limit.mockResolvedValue(true);
  const result=await googleLogin();
  if(!("url" in result)) throw new Error("No authorization URL");
  const url=new URL(result.url);
  expect(url.origin+url.pathname).toBe("https://auth.example.invalid/auth/v1/authorize");
  expect(url.searchParams.get("prompt")).toBe("select_account");
  expect(url.searchParams.get("redirect_to")).toBe("https://school.example.invalid/auth/callback");
  expect(url.searchParams.has("code_challenge")).toBe(true);
  expect(set.mock.calls.some(([key,,options])=>key.endsWith("-code-verifier") && options.httpOnly && options.secure && options.sameSite==="lax")).toBe(true);
  expect(network).not.toHaveBeenCalled();
});

it("does not redirect when Google is disabled or rate limited",async()=>{
  vi.stubEnv("SKOOLIX_GOOGLE_ENABLED","0");
  expect(await googleLogin()).toHaveProperty("error");
  expect(limit).not.toHaveBeenCalled();
  vi.stubEnv("SKOOLIX_GOOGLE_ENABLED","1");
  limit.mockResolvedValue(false);
  expect(await googleLogin()).toHaveProperty("error");
  expect(set).not.toHaveBeenCalled();
});
