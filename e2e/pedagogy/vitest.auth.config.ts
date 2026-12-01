import { defineConfig } from 'vitest/config';
export default defineConfig({test:{environment:'node',include:['e2e/pedagogy/authenticatedMemory.test.ts'],testTimeout:45000,hookTimeout:60000}});
