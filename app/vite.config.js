import { defineConfig } from "vite";

// Anchor/web3.js in the browser need a Buffer/global shim.
export default defineConfig({
  base: "./",
  define: { global: "globalThis" },
  resolve: { alias: { buffer: "buffer" } },
  optimizeDeps: { esbuildOptions: { define: { global: "globalThis" } } },
});
