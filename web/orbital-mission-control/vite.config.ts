import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  base: "./",
  plugins: [react()],
  build: {
    chunkSizeWarningLimit: 750,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          // Rule 5: Normalize Windows backslashes so vendor chunks never collapse into index.js
          const n = id.split("\\").join("/");
          if (
            n.includes("/node_modules/react/") ||
            n.includes("/node_modules/react-dom/") ||
            n.includes("/node_modules/scheduler/")
          ) {
            return "react";
          }
          if (n.includes("/node_modules/three/")) {
            return "three";
          }
          if (n.includes("/src/tools/")) {
            return "orbital-wave13-tools";
          }
          if (
            n.includes("/src/graphics/") ||
            n.includes("/src/components/OrbitalScene3D")
          ) {
            return "graphics-aaa";
          }
          if (
            n.includes("/src/components/OrbitalDeepWorkbench") ||
            n.includes("/src/components/ConjunctionLabPanel") ||
            n.includes("/src/components/TelemetryExportPanel") ||
            n.includes("/src/components/SolarStormKesslerLab") ||
            n.includes("/src/components/LinkBudgetDiversityLab") ||
            n.includes("/src/components/LatencyComparisonChart") ||
            n.includes("/src/components/BPlaneConjunctionPlot")
          ) {
            return "workbench-deep";
          }
          return undefined;
        },
      },
    },
  },
});
