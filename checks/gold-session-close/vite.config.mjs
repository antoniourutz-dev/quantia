import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
export default defineConfig({optimizeDeps:{entries:['checks/gold-session-close/index.html']},plugins:[{name:'synthetic-session-close',enforce:'pre',resolveId(source){if(source.endsWith('/goldJourneyApi'))return fileURLToPath(new URL('./api.ts',import.meta.url));if(source.endsWith('/useStudyAnnotations'))return fileURLToPath(new URL('./annotations.ts',import.meta.url));if(source==='../lib/quantia/sessionStatsApi')return fileURLToPath(new URL('./retry.ts',import.meta.url));}},react()],server:{host:'127.0.0.1',port:4176,strictPort:true}});
