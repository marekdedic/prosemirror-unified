/// <reference types="vitest/config" />

import webpackStats from "rollup-plugin-webpack-stats";
import dts from "unplugin-dts/vite";
import { defineConfig } from "vite";

export default defineConfig({
  build: {
    emptyOutDir: false,
    lib: {
      entry: "src/index",
      formats: ["es", "cjs"],
    },
    minify: false,
    rolldownOptions: {
      external: [
        "prosemirror-commands",
        "prosemirror-inputrules",
        "prosemirror-keymap",
        "prosemirror-model",
        "prosemirror-state",
        "unified",
      ],
    },
    // Matches `unified`, which ships ES2018.
    target: "es2018",
  },
  plugins: [
    dts({ bundleTypes: true }),
    webpackStats({ fileName: "webpack-stats.json" }),
  ],
  test: {
    coverage: {
      exclude: ["tests/**"],
    },
    environment: "jsdom",
    mockReset: true,
    setupFiles: ["vitest-prosemirror/setup"],
  },
});
