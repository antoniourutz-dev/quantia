import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
export default defineConfig({optimizeDeps:{entries:['checks/gold-transitions/index.html']},plugins:[{name:'synthetic-transitions',enforce:'pre',resolveId(source){if(source.endsWith('/goldJourneyApi'))return fileURLToPath(new URL('./api.ts',import.meta.url));if(source.endsWith('/studyTopicsApi'))return fileURLToPath(new URL('./study.ts',import.meta.url));if(source.endsWith('/useStudyAnnotations'))return fileURLToPath(new URL('../gold-session-close/annotations.ts',import.meta.url));}},react()],server:{host:'127.0.0.1',port:4178,strictPort:true}});
