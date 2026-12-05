import {defineConfig} from 'vite';
import react from '@vitejs/plugin-react';
import {fileURLToPath} from 'node:url';
export default defineConfig({optimizeDeps:{entries:['checks/gold-student-ui/index.html']},plugins:[{name:'synthetic-gold-api',enforce:'pre',resolveId(source){if(source.endsWith('/goldJourneyApi'))return fileURLToPath(new URL('./api.ts',import.meta.url));}},react()],server:{host:'127.0.0.1',port:4175,strictPort:true}});
