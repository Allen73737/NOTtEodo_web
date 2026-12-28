import { describe, expect, it } from "vitest";
import { GET as getLlmsFull } from "@/app/llms-full.txt/route";
import { GET as getLlms } from "@/app/llms.txt/route";
import robots from "@/app/robots";
import { CORE_FAQS } from "@/content/faqs";
import { modules, personas } from "@/content/site";

describe("SEO & AI discoverability endpoints", () => {
  it("robots.txt explicitly allows major search and AI crawlers while protecting private paths", () => {
    const r = robots();
    const rules = Array.isArray(r.rules) ? r.rules : [r.rules];
    const agents = new Set(rules.map((x) => x.userAgent));
    for (const bot of ["*", "Googlebot", "Bingbot", "OAI-SearchBot", "GPTBot", "ChatGPT-User", "ClaudeBot", "Claude-SearchBot", "Claude-User", "Google-Extended", "Google-Agent", "PerplexityBot", "Perplexity-User"]) {
      expect(agents.has(bot)).toBe(true);
    }
    for (const rule of rules) {
      expect(rule.allow).toBe("/");
      expect(rule.disallow).toEqual(["/admin", "/account", "/auth", "/api", "/open"]);
    }
    expect(r.sitemap).toMatch(/\/sitemap\.xml$/);
  });

  it("llms.txt serves valid plain-text Markdown referencing all features and personas", async () => {
    const res = getLlms();
    expect(res.headers.get("content-type")).toContain("text/plain");
    const text = await res.text();
    expect(text).toContain("# NOTtEodo");
    expect(text).toContain("/llms-full.txt");
    for (const m of modules) expect(text).toContain(`/features/${m.slug}`);
    for (const p of personas) expect(text).toContain(`/for/${p.slug}`);
  });

  it("llms-full.txt includes every feature and core FAQ entry", async () => {
    const res = getLlmsFull();
    expect(res.headers.get("content-type")).toContain("text/plain");
    const text = await res.text();
    for (const m of modules) expect(text).toContain(`### ${m.name}`);
    for (const f of CORE_FAQS) expect(text).toContain(f.q);
    expect(text).toContain("OpenStreetMap");
  });
});
