import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { PROJECT_DOCS } from "../ProjectDocsDrawer";

const DOC_FILES = [
  "01-project-overview.md",
  "02-user-guide.md",
  "03-tech-architecture.md",
  "04-engineering-skills.md",
] as const;

const FORBIDDEN_EMOJI_RE = /[\u{1F300}-\u{1FAFF}\u2600-\u27BF]/u;
const FORBIDDEN_HTML_RE =
  /<\s*(script|iframe|object|embed|style|img|svg|link|meta|form|input)\b|on[a-z]+\s*=|javascript:/i;

describe("Wave 18 Project Documentation Dossier & Interactive Docs Reader", () => {
  it("loads all 4 standalone markdown docs non-empty via Vite ?raw imports", () => {
    expect(PROJECT_DOCS).toHaveLength(4);
    PROJECT_DOCS.forEach((doc, idx) => {
      expect(doc.index).toBe(idx);
      expect(doc.filename).toBe(`docs/${DOC_FILES[idx]}`);
      expect(doc.content.trim().length).toBeGreaterThan(1500);
      expect(doc.content).toMatch(/^#\s+/m);
      expect(doc.content).toMatch(/^##\s+/m);
    });
  });

  it("mirrors all 4 docs identically between web/orbital-mission-control/docs/ and repo root docs/", () => {
    for (let i = 0; i < DOC_FILES.length; i++) {
      const filename = DOC_FILES[i];
      const webDoc = readFileSync(resolve(process.cwd(), "docs", filename), "utf-8");
      const rootDoc = readFileSync(resolve(process.cwd(), "../../docs", filename), "utf-8");
      expect(webDoc).toBe(rootDoc);
      expect(PROJECT_DOCS[i].content).toBe(webDoc);
    }
  });

  it("covers required factual domain topics across all 4 dossier documents", () => {
    const [overview, guide, arch, skills] = PROJECT_DOCS.map((d) => d.content);

    expect(overview).toContain("Walker-Delta");
    expect(overview).toContain("Optical ISL");
    expect(overview).toContain("Foster-1992");
    expect(overview).toContain("MEV-3");
    expect(overview).toContain("Canadarm-3");

    expect(guide).toContain("MEV-3");
    expect(guide).toContain("Canadarm-3");
    expect(guide).toContain("DOCKING_LOCK");
    expect(guide).toContain("SOLAR_DEPLOY");
    expect(guide).toContain("DEBRIS_BURN");
    expect(guide).toContain("Foster Pc");
    expect(guide).toContain("Optical ISL");

    expect(arch).toContain("FastAPI");
    expect(arch).toContain("three ^0.170.0");
    expect(arch).toContain("PointLight");
    expect(arch).toContain("SwiftShader");
    expect(arch).toContain("Content-Security-Policy");

    expect(skills).toContain("Solution");
    expect(skills).toContain("golden_vectors.json");
    expect(skills).toContain("GLSL");
    expect(skills).toContain("CCSDS");
  });

  it("enforces zero UI emojis, zero dingbats, and zero raw HTML injection tags in docs and reader", () => {
    for (const doc of PROJECT_DOCS) {
      expect(FORBIDDEN_EMOJI_RE.test(doc.content)).toBe(false);
      expect(FORBIDDEN_HTML_RE.test(doc.content)).toBe(false);
    }

    const drawerSrc = readFileSync(
      resolve(process.cwd(), "src/components/ProjectDocsDrawer.tsx"),
      "utf-8",
    );
    expect(FORBIDDEN_EMOJI_RE.test(drawerSrc)).toBe(false);
    expect(drawerSrc).not.toContain("dangerouslySetInnerHTML");
    expect(drawerSrc).not.toContain("innerHTML");
    expect(drawerSrc).not.toMatch(/\beval\s*\(/);
  });

  it("wires required test IDs, tvt:pause-bg-webgl event, and lazy App.tsx mount", () => {
    const drawerSrc = readFileSync(
      resolve(process.cwd(), "src/components/ProjectDocsDrawer.tsx"),
      "utf-8",
    );
    const appSrc = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf-8");

    expect(drawerSrc).toContain('data-testid="project-docs-launcher"');
    expect(drawerSrc).toContain('data-testid="project-docs-drawer"');
    expect(drawerSrc).toContain("project-docs-tab-");
    expect(drawerSrc).toContain("tvt:pause-bg-webgl");
    expect(appSrc).toContain('lazy(() => import("./components/ProjectDocsDrawer"))');
    expect(appSrc).toContain("<ProjectDocsDrawer");
  });
});
