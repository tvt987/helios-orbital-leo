import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("Wave 11 AAA Field-Hardening & Smoothness Regression Guards", () => {
  it("enforces visibilitychange + IntersectionObserver pause, clamped dt, fenceSync, and preserveDrawingBuffer: false", () => {
    const runtimeSrc = readFileSync(
      resolve(process.cwd(), "src/graphics/studioStageRuntime.ts"),
      "utf-8",
    );
    expect(runtimeSrc).toContain("visibilitychange");
    expect(runtimeSrc).toContain("document.hidden");
    expect(runtimeSrc).toContain("new IntersectionObserver");
    expect(runtimeSrc).toContain("threshold: 0.05");
    expect(runtimeSrc).toContain("clampDeltaTime");
    expect(runtimeSrc).toContain("preserveDrawingBuffer: false");
    expect(runtimeSrc).toContain("fenceSync");
    expect(runtimeSrc).toContain("SYNC_GPU_COMMANDS_COMPLETE");
    expect(runtimeSrc).toContain("shadowMap.autoUpdate");
    expect(runtimeSrc).toContain("Math.min(60, Math.round(");
  });

  it("enforces exhaustive Three.js GPU disposal in StudioStageRuntime and OrbitalStageController", () => {
    const runtimeSrc = readFileSync(
      resolve(process.cwd(), "src/graphics/studioStageRuntime.ts"),
      "utf-8",
    );
    const stageSrc = readFileSync(
      resolve(process.cwd(), "src/graphics/orbitalStageScene.ts"),
      "utf-8",
    );
    expect(runtimeSrc).toContain("scene.traverse(");
    expect(runtimeSrc).toContain("geometry?.dispose()");
    expect(runtimeSrc).toContain("mat.dispose()");
    expect(runtimeSrc).toContain("renderer.dispose()");
    expect(stageSrc).toContain("this.runtime.dispose()");
    expect(stageSrc).toContain("removeEventListener");
  });

  it("enforces zero backdrop-blur overlays and CSS smoothness primitives", () => {
    const css = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf-8");
    expect(css).not.toContain("backdrop-filter");
    expect(css).not.toContain("backdrop-blur");
    expect(css).toContain("@media (prefers-reduced-motion: reduce)");
    expect(css).toContain("content-visibility: auto");
    expect(css).not.toContain("overscroll-behavior: contain");
    expect(css).toContain("cubic-bezier(0.22, 1, 0.36, 1)");
  });

  it("enforces Rule 9 zero continuous setInterval setState loop and VIP Pro keyboard shortcuts", () => {
    const appSrc = readFileSync(resolve(process.cwd(), "src/App.tsx"), "utf-8");
    expect(appSrc).not.toContain("setInterval(");
    expect(appSrc).toContain('window.addEventListener("keydown"');
    expect(appSrc).toContain('target.tagName === "INPUT"');
    expect(appSrc).toContain('target.tagName === "TEXTAREA"');
    expect(appSrc).toContain('target.tagName === "SELECT"');
    expect(appSrc).toContain("target.isContentEditable");
    expect(appSrc).toContain('e.code === "Space"');
    expect(appSrc).toContain('e.key === "?"');
    expect(appSrc).toContain("shortcut-legend-pill");
  });

  it("enforces Rule 5 Windows backslash normalization, base './', and 4-chunk split in vite.config.ts", () => {
    const viteSrc = readFileSync(resolve(process.cwd(), "vite.config.ts"), "utf-8");
    expect(viteSrc).toContain('base: "./"');
    expect(viteSrc).toContain('split("\\\\").join("/")');
    expect(viteSrc).toContain('"workbench-deep"');
    expect(viteSrc).toContain('"graphics-aaa"');
  });

  it("enforces strict OWASP CSP without unsafe-eval or external CDN dependencies", () => {
    const html = readFileSync(resolve(process.cwd(), "index.html"), "utf-8");
    expect(html).toContain("Content-Security-Policy");
    expect(html).not.toContain("unsafe-eval");
    expect(html).not.toContain("fonts.googleapis.com");
    expect(html).not.toContain("unpkg.com");
    expect(html).not.toContain("cdn.jsdelivr.net");
  });

  it("verifies custom orbital GLSL shaders and Rule 2 normalStrength <= 0.65 caps", () => {
    const shaders = readFileSync(resolve(process.cwd(), "src/graphics/orbitalShaders.ts"), "utf-8");
    const pbr = readFileSync(resolve(process.cwd(), "src/graphics/aerospacePbr.ts"), "utf-8");
    expect(shaders).toContain("OrbitalEarthHorizonGLSL");
    expect(shaders).toContain("EarthTerminatorSurfaceGLSL");
    expect(shaders).toContain("KryptonIonPlumeGLSL");
    expect(shaders).toContain("PhotonicIslFilamentGLSL");
    expect(pbr).toContain("gold-kapton-mli");
    expect(pbr).toContain("solar-photovoltaic-array");
    expect(pbr).toContain("0.65");
  });

  it("verifies direct-DOM FPS telemetry pill and 0 continuous React setState in OrbitalScene3D", () => {
    const sceneComp = readFileSync(
      resolve(process.cwd(), "src/components/OrbitalScene3D.tsx"),
      "utf-8",
    );
    expect(sceneComp).toContain("fps-telemetry-pill");
    expect(sceneComp).toContain("fpsRef.current.textContent");
    expect(sceneComp).toContain("clockRef.current.textContent");
    expect(sceneComp).toContain("Math.min(60, Math.round(fps))");
  });

  it("enforces Rule 12 Anti-Scroll-Trap & Anti-Snapback Law (modifier-only canvas wheel, clip overflow, zoom buttons)", () => {
    const stageSrc = readFileSync(
      resolve(process.cwd(), "src/graphics/orbitalStageScene.ts"),
      "utf-8",
    );
    const css = readFileSync(resolve(process.cwd(), "src/styles.css"), "utf-8");
    const sceneComp = readFileSync(
      resolve(process.cwd(), "src/components/OrbitalScene3D.tsx"),
      "utf-8",
    );
    expect(stageSrc).toContain("if (!e.ctrlKey && !e.metaKey && !e.altKey)");
    expect(stageSrc).toContain("public zoomBy(");
    expect(css).toContain("overflow-x: clip");
    expect(css).not.toContain("overflow-x: hidden");
    expect(css).not.toContain("scroll-behavior: smooth");
    expect(sceneComp).toContain('aria-label="Zoom In"');
    expect(sceneComp).toContain('aria-label="Zoom Out"');
  });

  it("verifies Wave 13 signed CCSDS CDM replay codec and iGPU/dGPU DPR caps", async () => {
    const { detectRenderTier } = await import("../graphics/studioStageRuntime");
    expect(detectRenderTier(null).tier).toBe("balanced-swiftshader");

    const { encodeReplayToken, decodeAndVerifyReplayToken } = await import(
      "../tools/deterministicReplayCodec"
    );
    const { token } = await encodeReplayToken({
      appId: "helios-orbital-leo",
      seed: 1408,
      stepCount: 1,
      params: { altitudeKm: 550, kpIndex: 6.5, burnExecuted: true },
    });
    const decoded = await decodeAndVerifyReplayToken(token);
    expect(decoded.valid).toBe(true);
    expect(decoded.payload?.appId).toBe("helios-orbital-leo");
    expect(decoded.payload?.params.kpIndex).toBe(6.5);
  });
});
