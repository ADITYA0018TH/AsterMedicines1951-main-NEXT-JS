import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { hindi } from "./hindi";
import { faqStructuredData } from "./structuredData";
import { manufacturingSections } from "@/lib/manufacturing";

const srcDir = join(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.tsx?$/.test(name) && !name.endsWith(".test.ts") ? [path] : [];
  });
}

// tx("…"), tx('…'), msg("…"), <T>…</T> and tx(cond ? "…" : "…")
const patterns = [
  /\btx\(\s*"((?:[^"\\]|\\.)*)"/g,
  /\btx\(\s*'((?:[^'\\]|\\.)*)'/g,
  /\bmsg\(\s*"((?:[^"\\]|\\.)*)"/g,
  /<T>([^<{]+)<\/T>/g,
  /\btx\(\s*[\w.]+\s*(?:===\s*"[^"]*"\s*)?\?\s*"((?:[^"\\]|\\.)*)"\s*:\s*"((?:[^"\\]|\\.)*)"/g,
];

function phrasesInSource() {
  const found = new Set<string>();
  for (const file of sourceFiles(srcDir)) {
    const text = readFileSync(file, "utf8");
    for (const pattern of patterns) {
      for (const match of text.matchAll(pattern)) {
        for (const group of match.slice(1)) if (group) found.add(group.replace(/\\(["'])/g, "$1"));
      }
    }
  }
  return [...found];
}

const placeholders = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort();

describe("Hindi translations", () => {
  it("cover every phrase the public pages pass to tx(), msg() or <T>", () => {
    const missing = phrasesInSource().filter(phrase => !(phrase in hindi));
    expect(missing).toEqual([]);
  });

  it("cover the FAQ shown on the home page and the manufacturing pages", () => {
    const dynamic = [
      ...faqStructuredData.mainEntity.slice(0, 5).flatMap(faq => [faq.name, faq.acceptedAnswer.text]),
      ...manufacturingSections.flatMap(page => [page.title, page.description, page.link]),
    ];
    expect(dynamic.filter(phrase => !(phrase in hindi))).toEqual([]);
  });

  it("keep the same {placeholders} as the English", () => {
    const wrong = Object.entries(hindi).filter(([en, hi]) => placeholders(en).join() !== placeholders(hi).join());
    expect(wrong).toEqual([]);
  });
});
