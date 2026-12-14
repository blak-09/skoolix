import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";
import mktEn from "../../messages/marketing/en.json";
import mktHi from "../../messages/marketing/hi.json";

type Tree = { [k: string]: string | Tree };

function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(tree)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === "string") out.set(key, v);
    else for (const [kk, vv] of flatten(v, key)) out.set(kk, vv);
  }
  return out;
}

// App text and website text live in separate files but share one key space.
const EN = flatten({ ...en, ...mktEn } as unknown as Tree);
const HI = flatten({ ...hi, ...mktHi } as unknown as Tree);
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)[,}]/g)].map((m) => m[1]).sort();

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    // src/server is the paused Week 1 backend; its message keys come back with the backend.
    if (p.endsWith(join("src", "server"))) return [];
    return statSync(p).isDirectory() ? sourceFiles(p) : /\.(tsx?)$/.test(f) ? [p] : [];
  });
}

describe("translations", () => {
  it("menu labels, status badges and subjects all have text", () => {
    const need = [
      ...["home", "homework", "marks", "alerts", "attendance", "remarks", "sports", "meetings", "settings", "today", "tests", "scan", "students", "dashboard", "parentRequests", "reports", "teachers", "groups", "branding", "notifications", "audit"].map((k) => `nav.${k}`),
      ...["maths", "science", "english", "hindi", "social"].map((k) => `subjects.${k}`),
    ];
    expect(need.filter((k) => !EN.has(k))).toEqual([]);
  });

  it("Hindi has exactly the same keys as English", () => {
    expect([...EN.keys()].filter((k) => !HI.has(k))).toEqual([]);
    expect([...HI.keys()].filter((k) => !EN.has(k))).toEqual([]);
  });

  it("Hindi keeps the same placeholders, like {name}", () => {
    const bad = [...EN.keys()].filter((k) => placeholders(EN.get(k)!).join() !== placeholders(HI.get(k) ?? "").join());
    expect(bad).toEqual([]);
  });

  it("Hindi text is really in Devanagari (not English copied over)", () => {
    // Language names are shown in their own language on purpose.
    const same = new Set(["mkt.form.languages.en", "mkt.form.languages.hi", "parent.settings.channel.whatsapp", "admin.alerts.ch.whatsapp"]);
    const copied = [...EN.keys()].filter((k) => !same.has(k) && EN.get(k) === HI.get(k) && /[a-z]{4,}/i.test(EN.get(k)!.replace(/\{[^}]+\}/g, "")));
    // A few strings are the same in both languages on purpose (brand names, codes).
    expect(copied).toEqual([]);
  });

  it("every text key used in the code exists", () => {
    const missing: string[] = [];
    for (const file of sourceFiles(join(process.cwd(), "src"))) {
      const whole = readFileSync(file, "utf8");
      // Look at each function on its own, so two functions may both call their translator "t".
      for (const code of whole.split(/\n(?=(?:export )?(?:default )?(?:async )?function )/)) {
      // t("key") calls, resolved against the namespace given to getTranslations / useTranslations.
      const vars = [...code.matchAll(/const (\w+) = (?:await )?(?:getTranslations|useTranslations)\((?:"([\w.]+)")?\)/g)];
      for (const [, name, ns] of vars) {
        for (const m of code.matchAll(new RegExp(`\\b${name}\\("([\\w.]+)"`, "g"))) {
          const key = ns ? `${ns}.${m[1]}` : m[1];
          if (!EN.has(key)) missing.push(`${file.split(/[\\/]src[\\/]/)[1]}: ${key}`);
        }
      }
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });
});
