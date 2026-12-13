import { describe, expect, it } from "vitest";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import en from "../../messages/en.json";
import hi from "../../messages/hi.json";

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

const EN = flatten(en as Tree);
const HI = flatten(hi as Tree);
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)[,}]/g)].map((m) => m[1]).sort();

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? sourceFiles(p) : /\.(tsx?)$/.test(f) ? [p] : [];
  });
}

describe("translations", () => {
  it("Hindi has exactly the same keys as English", () => {
    expect([...EN.keys()].filter((k) => !HI.has(k))).toEqual([]);
    expect([...HI.keys()].filter((k) => !EN.has(k))).toEqual([]);
  });

  it("Hindi keeps the same placeholders, like {name}", () => {
    const bad = [...EN.keys()].filter((k) => placeholders(EN.get(k)!).join() !== placeholders(HI.get(k) ?? "").join());
    expect(bad).toEqual([]);
  });

  it("Hindi text is really in Devanagari (not English copied over)", () => {
    const copied = [...EN.keys()].filter((k) => EN.get(k) === HI.get(k) && /[a-z]{4,}/i.test(EN.get(k)!.replace(/\{[^}]+\}/g, "")));
    // A few strings are the same in both languages on purpose (brand names, codes).
    expect(copied.filter((k) => !["common.roles.platform"].includes(k))).toEqual([]);
  });

  it("every text key used in the code exists", () => {
    const missing: string[] = [];
    for (const file of sourceFiles(join(process.cwd(), "src"))) {
      const whole = readFileSync(file, "utf8");
      // Look at each function on its own, so two functions may both call their translator "t".
      for (const code of whole.split(/\n(?=export (?:default )?(?:async )?function )/)) {
      // t("key") calls, resolved against the namespace given to getTranslations / useTranslations.
      const vars = [...code.matchAll(/const (\w+) = (?:await )?(?:getTranslations|useTranslations)\((?:"([\w.]+)")?\)/g)];
      for (const [, name, ns] of vars) {
        for (const m of code.matchAll(new RegExp(`\\b${name}\\("([\\w.]+)"`, "g"))) {
          const key = ns ? `${ns}.${m[1]}` : m[1];
          if (!EN.has(key)) missing.push(`${file.split(/[\\/]src[\\/]/)[1]}: ${key}`);
        }
      }
      // Message keys returned by server actions, like "errors.no_match".
      for (const m of code.matchAll(/"((?:errors|csv|common|groups|students|teachers|links|platform|join)\.[\w]+)"/g)) {
        if (!EN.has(m[1])) missing.push(`${file.split(/[\\/]src[\\/]/)[1]}: ${m[1]}`);
      }
      }
    }
    expect([...new Set(missing)]).toEqual([]);
  });
});
