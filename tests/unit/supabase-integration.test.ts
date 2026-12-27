import { afterEach, expect, it, vi } from "vitest";
import { SupabaseFileStore } from "@/server/files";
import { SupabaseOtpProvider } from "@/server/auth/provider";
import { websiteAiConfig } from "@/lib/ai/config";

const auth = vi.hoisted(() => ({ signInWithOtp: vi.fn(), verifyOtp: vi.fn() }));
vi.mock("@supabase/supabase-js", () => ({ createClient: () => ({ auth }) }));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.clearAllMocks(); });

it("sends a code without exposing it and accepts only a verified Supabase user", async () => {
  const otp = new SupabaseOtpProvider();
  const email = "teacher@example.invalid";
  auth.signInWithOtp.mockResolvedValueOnce({error:null});
  expect(await otp.send(email)).toEqual({});
  expect(auth.signInWithOtp).toHaveBeenCalledWith({email,options:{shouldCreateUser:true}});
  auth.verifyOtp.mockResolvedValueOnce({data:{user:{id:"teacher"}},error:null});
  expect(await otp.verify(email,"12345678")).toBe("teacher");
  expect(auth.verifyOtp).toHaveBeenCalledWith({email,token:"12345678",type:"email"});
  auth.verifyOtp.mockResolvedValueOnce({data:{user:null},error:{message:"expired"}});
  expect(await otp.verify(email,"000000")).toBeNull();
  auth.signInWithOtp.mockResolvedValueOnce({error:{message:"synthetic provider error"}});
  await expect(otp.send(email)).rejects.toThrow("otp_send_failed");
});

const root = "https://storage.example.invalid";
const path = "00000000-0000-4000-8000-000000000001/hw/test/1.jpg";
const store = new SupabaseFileStore(root,"sb_secret_synthetic");
it("keeps copy operations private, non-cacheable and server authenticated",async()=>{
  const fetchMock = vi.fn().mockResolvedValueOnce(Response.json({public:false}))
    .mockResolvedValueOnce(new Response()).mockResolvedValueOnce(new Response("synthetic"))
    .mockResolvedValueOnce(new Response());
  vi.stubGlobal("fetch",fetchMock);
  await store.put(path,Buffer.from("synthetic"),"image/jpeg");
  expect((await store.get(path)).toString()).toBe("synthetic");
  await store.remove([path]);
  expect(fetchMock.mock.calls.map(([url])=>url)).toEqual([
    root+"/storage/v1/bucket/copies",root+"/storage/v1/object/copies/"+path,
    root+"/storage/v1/object/copies/"+path,root+"/storage/v1/object/copies",
  ]);
  for (const [,opts] of fetchMock.mock.calls) {
    expect(opts.redirect).toBe("error");
    expect(opts.headers.authorization).toBeUndefined();
    expect(opts.headers.apikey).toBe("sb_secret_synthetic");
  }
  expect(fetchMock.mock.calls[2][1].cache).toBe("no-store");
});
it.each([{public:true},{}])("blocks an upload unless privacy is confirmed",async metadata=>{
  const fetchMock=vi.fn().mockResolvedValueOnce(Response.json(metadata));
  vi.stubGlobal("fetch",fetchMock);
  await expect(store.put(path,Buffer.from("synthetic"),"image/jpeg")).rejects.toThrow("Private bucket required");
  expect(fetchMock).toHaveBeenCalledTimes(1);
});
it("never forwards a hosted school copy to external grading",()=>{
  vi.stubEnv("DATABASE_URL","postgres://synthetic.invalid");
  vi.stubEnv("SKOOLIX_SYNTHETIC_AI","1");
  vi.stubEnv("SKOOLIX_DEMO","1");
  vi.stubEnv("SKOOLIX_DATA_DIR","memory");
  vi.stubEnv("GEMINI_API_KEY","synthetic");
  vi.stubEnv("AI_PILOT_CODE","synthetic");
  expect(websiteAiConfig()).toBeNull();
});
