import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';

// Synthetic 100 ms sine tones, generated locally with native FFmpeg; deliberately tagged.
// Expected hashes were independently measured with native FFmpeg streamhash -c:a copy.
const fixtures = [
 {ext:'m4a', data:"AAAAHGZ0eXBNNEEgAAACAE00QSBpc29taXNvMgAAAAhmcmVlAAAB+G1kYXTeAgBMYXZjNjEuMTkuMTAxAAJEoVpg6RVK7r7PrTiiZKkuVKQkg0dmHMWYbaxXEsV0lo3SXFuYti6O3DFoxmKeZ6pnKWcVKaeE4h/D1HC237/U0Bf3B3Wtys3Ktarc7ra67a21TOmzprU1qa0y0yUyUyUSUS0SUDAwMDAwMDAwMDAwMDAwMiBgYGBgYGBgZEbNmzYMiRSyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy8AEEltoZc2XLIsJtQkwm4nD/+5/3+taua1XP//L/1/Eatw5//q/+36mpd33//y/8/3NScWEvG7TML0vPPPBLyQwSL0VYXLNg8fOxeR5e89pbj3387d1M70870873NO9OpTyZznU89zVUqwl7s/eo59+ez99CEICBhEKS6kWMGUjRSpI6pBgm6SCboME3QYJCcgay7dtEjq4SV1+NVfoaR9uBzuEZpTAwMDEhzINmodnwAPiXtvwPA8f/t/5fHXf37+mgR1mxJbXhYAAWDRgAAEuO1SN6AAABLX3yORngAAS3WHI6S0AABKYkjGKAABLdYEjrLAAAEqaSM4wAAEuEXiO9rEtpPI6ySAAAAAEtLEI5+ASzLCOUQAAAAAEts8jsFEtUUjphYFoalzoAAAAAAAHAAAADXW1vb3YAAABsbXZoZAAAAAAAAAAAAAAAAAAAA+gAAABkAAEAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAIxdHJhawAAAFx0a2hkAAAAAwAAAAAAAAAAAAAAAQAAAAAAAABkAAAAAAAAAAAAAAABAQAAAAABAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAJGVkdHMAAAAcZWxzdAAAAAAAAAABAAAAZAAABAAAAQAAAAABqW1kaWEAAAAgbWRoZAAAAAAAAAAAAAAAAAAAPoAAAApAVcQAAAAAAC1oZGxyAAAAAAAAAABzb3VuAAAAAAAAAAAAAAAAU291bmRIYW5kbGVyAAAAAVRtaW5mAAAAEHNtaGQAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAARhzdGJsAAAAanN0c2QAAAAAAAAAAQAAAFptcDRhAAAAAAAAAAEAAAAAAAAAAAABABAAAAAAPoAAAAAAADZlc2RzAAAAAAOAgIAlAAEABICAgBdAFQAAAAAAXoMAAF6DBYCAgAUUCFblAAaAgIABAgAAACBzdHRzAAAAAAAAAAIAAAACAAAEAAAAAAEAAAJAAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAADAAAAAQAAACBzdHN6AAAAAAAAAAAAAAADAAAAvwAAALAAAACBAAAAFHN0Y28AAAAAAAAAAQAAACwAAAAac2dwZAEAAAByb2xsAAAAAgAAAAH//wAAABxzYmdwAAAAAHJvbGwAAAABAAAAAwAAAAEAAAC4dWR0YQAAALBtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAAINpbHN0AAAAK6lBUlQAAAAjZGF0YQAAAAEAAAAAUFJJVkFURV9URVNUX0FSVElTVAAAACSpdG9vAAAAHGRhdGEAAAABAAAAAExhdmY2MS43LjEwMwAAACypY210AAAAJGRhdGEAAAABAAAAAFBSSVZBVEVfVEVTVF9DT01NRU5U", sha256:'9dbfcfa6bdf42ff71e62024058991510d8272e76d9de8e9bac073c5a7937e9e5'},
 {ext:'mp3', data:"SUQzBAAAAAAAaVRQRTEAAAAVAAADUFJJVkFURV9URVNUX0FSVElTVABUWFhYAAAAHgAAA2NvbW1lbnQAUFJJVkFURV9URVNUX0NPTU1FTlQAVFNTRQAAAA4AAANMYXZmNjEuNy4xMDMAAAAAAAAAAAAAAP/zWMAAAAAAAAAAAABJbmZvAAAADwAAAAUAAAIcAHd3d3d3d3d3d3d3d3d3d3d3d3d3eZmZmZmZmZmZmZmZmZmZmZmZmZmZmbu7u7u7u7u7u7u7u7u7u7u7u7u7u73d3d3d3d3d3d3d3d3d3d3d3d3d3//////////////////////////wAAAABMYXZjNjEuMTkAAAAAAAAAAAAAAAAkAsAAAAAAAAACHBqOajAAAAAAAAAAAAAAAP/zKMQADPAC0b9BGAKpAGS4f//gA+D4Pg+fBCJwfOXS4Pg+D/BDg+//w/wI7KA/rBw5iAH9YEOZAH+BDnD/R7+hdJh3//onMv/zKMQHDeiykAGbeAAfgv4yYEOmwJAWIDZDkKhByYWA9hyk5CSpfQDwquxK5XQf///3r21oXwVCQNfiU6DS////8GhfeYM4Bf/zKMQKD5BuNAGe6AB5gWBimF2raatbkxjPBRn1IGWKLDGUy4OaKoACm0DgTMY6BMIgzUONLgsCHKGgU/2+z//6av+7fZyzL//zKMQGDdDSmAGaaACksPAudMZBOfEQMGTYHgoVNEpAjjSBfi0TBbgqInnrdlEqSRPNv/MTBEK/gVgV/lWD6m45i3E6MpzJ6P/zKMQJDsC2QAHPSAE2QMplIknJ0uNVKSkelnJSJqXFwTxpHUroEQJCpq0KFDqqFDlSWkiCngpsU3IK4N/H8UxBTUUzLjEwMA==", sha256:'ff7234311db169bb8b2ef72dd88295c4dba74da8d09ed84587728f42b4230b36'},
];
test('local sanitizer removes real audio tags and preserves audio under production CSP', async ({page},info) => {
 test.skip(info.project.name !== 'desktop-chromium','Run heavy WASM test once');
 test.setTimeout(180_000);
 const name = readdirSync('dist/assets').find(f=>/^audioSanitizer-.*\.js$/.test(f));
 expect(name).toBeTruthy();
 const policy = JSON.parse(readFileSync('vercel.json','utf8')).headers[0].headers.find((h:{key:string})=>h.key==='Content-Security-Policy').value;
 await page.route('**/sanitizer-test', route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Local test</title><div id="root"></div>',headers:{'Content-Security-Policy':policy}}));
 await page.goto('/sanitizer-test');
 for(const fixture of fixtures){
   const result=await page.evaluate(async ({name,fixture})=>{
     const mod=await import('/assets/'+name);
     const original=new File([Uint8Array.from(atob(fixture.data),c=>c.charCodeAt(0))],'PRIVATE_TEST.'+fixture.ext);
     const clean=await mod.sanitizeAudio(original);
     const bytes=await clean.file.arrayBuffer();
     return {sha256:clean.sha256,verified:mod.isVerifiedAudio(clean),filename:clean.file.name,containsPrivate:new TextDecoder().decode(bytes).includes('PRIVATE_TEST'),duration:clean.duration};
   },{name,fixture});
   expect(result.sha256).toBe(fixture.sha256);
   expect(result.verified).toBe(true);
   expect(result.containsPrivate).toBe(false);
   expect(result.filename).toBe('audio.'+fixture.ext);
   expect(result.duration).toBeGreaterThan(0);
 }
 const rejected=await page.evaluate(async name=>{
   const mod=await import('/assets/'+name);
   try {await mod.sanitizeAudio(new File(['not audio'],'invalid.m4a'));return false;}catch{return true;}
 },name);
 expect(rejected).toBe(true);
});
