import { defineConfig } from 'vite'; import m from '@motion-canvas/vite-plugin';
const motionCanvas = m.default ?? m;
export default defineConfig({ plugins: [motionCanvas({ project: './src/project.ts' })], server: { port: +process.env.MC_PORT || 9123, strictPort: true } });
