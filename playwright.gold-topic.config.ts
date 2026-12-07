import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'./e2e/gold-topic',
 fullyParallel:true,forbidOnly:!!process.env.CI,retries:process.env.CI?1:0,workers:2,
 reporter:'list',timeout:45000,
 use:{baseURL:'http://127.0.0.1:4177',serviceWorkers:'block',reducedMotion:'reduce',trace:'on-first-retry',screenshot:'only-on-failure'},
 projects:[
   {name:'desktop',use:{...devices['Desktop Chrome'],viewport:{width:1280,height:800}}},
   {name:'mobile-390',use:{...devices['Pixel 7'],viewport:{width:390,height:844}}},
   {name:'mobile-375',use:{...devices['Pixel 7'],viewport:{width:375,height:667}}},
 ],
 webServer:{command:'npx vite --config checks/gold-guided-route/vite.config.mjs',url:'http://127.0.0.1:4177/checks/gold-guided-route/',reuseExistingServer:!process.env.CI,timeout:60000,
  env:{...process.env,VITE_SUPABASE_URL:'https://playwright-mock.supabase.co',VITE_SUPABASE_ANON_KEY:'playwright-mock-anon-key'}}
});
