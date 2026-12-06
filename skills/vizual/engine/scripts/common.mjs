import { bundle } from "@remotion/bundler";
import { enableTailwind } from "@remotion/tailwind-v4";
import fs from "node:fs"; import path from "node:path";
// Remotion cannot always download its own Chrome; use a local one when present.
const local = ["/opt/pw-browsers/chromium", "/usr/bin/chromium", "/usr/bin/google-chrome"].find((p) => fs.existsSync(p));
export const opts = { chromiumOptions: { gl: process.env.VIZUAL_GL ?? "angle" }, browserExecutable: process.env.VIZUAL_CHROME || local || null, timeoutInMilliseconds: 180000 };
export const serve = () => bundle({ entryPoint: path.resolve("src/index.ts"), webpackOverride: (c0) => { const c = enableTailwind(c0); return { ...c, resolve: { ...c.resolve, alias: { ...(c.resolve?.alias ?? {}), "@": path.resolve("src") } } }; } });
