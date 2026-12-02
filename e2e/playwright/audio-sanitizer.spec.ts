import { test, expect } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';

// Synthetic 100 ms sine tones, generated locally with native FFmpeg; deliberately tagged.
// Expected hashes were independently measured with native FFmpeg streamhash -c:a copy.
const fixtures = [
 {ext:'m4a', data:"AAAAHGZ0eXBNNEEgAAACAE00QSBpc29taXNvMgAAAAhmcmVlAAAB+G1kYXTeAgBMYXZjNjEuMTkuMTAxAAJEoVpg6RVK7r7PrTiiZKkuVKQkg0dmHMWYbaxXEsV0lo3SXFuYti6O3DFoxmKeZ6pnKWcVKaeE4h/D1HC237/U0Bf3B3Wtys3Ktarc7ra67a21TOmzprU1qa0y0yUyUyUSUS0SUDAwMDAwMDAwMDAwMDAwMiBgYGBgYGBgZEbNmzYMiRSyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyyy8AEEltoZc2XLIsJtQkwm4nD/+5/3+taua1XP//L/1/Eatw5//q/+36mpd33//y/8/3NScWEvG7TML0vPPPBLyQwSL0VYXLNg8fOxeR5e89pbj3387d1M70870873NO9OpTyZznU89zVUqwl7s/eo59+ez99CEICBhEKS6kWMGUjRSpI6pBgm6SCboME3QYJCcgay7dtEjq4SV1+NVfoaR9uBzuEZpTAwMDEhzINmodnwAPiXtvwPA8f/t/5fHXf37+mgR1mxJbXhYAAWDRgAAEuO1SN6AAABLX3yORngAAS3WHI6S0AABKYkjGKAABLdYEjrLAAAEqaSM4wAAEuEXiO9rEtpPI6ySAAAAAEtLEI5+ASzLCOUQAAAAAEts8jsFEtUUjphYFoalzoAAAAAAAHAAAADXW1vb3YAAABsbXZoZAAAAAAAAAAAAAAAAAAAA+gAAABkAAEAAAEAAAAAAAAAAAAAAAABAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAIAAAIxdHJhawAAAFx0a2hkAAAAAwAAAAAAAAAAAAAAAQAAAAAAAABkAAAAAAAAAAAAAAABAQAAAAABAAAAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAQAAAAAAAAAAAAAAAAAAAJGVkdHMAAAAcZWxzdAAAAAAAAAABAAAAZAAABAAAAQAAAAABqW1kaWEAAAAgbWRoZAAAAAAAAAAAAAAAAAAAPoAAAApAVcQAAAAAAC1oZGxyAAAAAAAAAABzb3VuAAAAAAAAAAAAAAAAU291bmRIYW5kbGVyAAAAAVRtaW5mAAAAEHNtaGQAAAAAAAAAAAAAACRkaW5mAAAAHGRyZWYAAAAAAAAAAQAAAAx1cmwgAAAAAQAAARhzdGJsAAAAanN0c2QAAAAAAAAAAQAAAFptcDRhAAAAAAAAAAEAAAAAAAAAAAABABAAAAAAPoAAAAAAADZlc2RzAAAAAAOAgIAlAAEABICAgBdAFQAAAAAAXoMAAF6DBYCAgAUUCFblAAaAgIABAgAAACBzdHRzAAAAAAAAAAIAAAACAAAEAAAAAAEAAAJAAAAAHHN0c2MAAAAAAAAAAQAAAAEAAAADAAAAAQAAACBzdHN6AAAAAAAAAAAAAAADAAAAvwAAALAAAACBAAAAFHN0Y28AAAAAAAAAAQAAACwAAAAac2dwZAEAAAByb2xsAAAAAgAAAAH//wAAABxzYmdwAAAAAHJvbGwAAAABAAAAAwAAAAEAAAC4dWR0YQAAALBtZXRhAAAAAAAAACFoZGxyAAAAAAAAAABtZGlyYXBwbAAAAAAAAAAAAAAAAINpbHN0AAAAK6lBUlQAAAAjZGF0YQAAAAEAAAAAUFJJVkFURV9URVNUX0FSVElTVAAAACSpdG9vAAAAHGRhdGEAAAABAAAAAExhdmY2MS43LjEwMwAAACypY210AAAAJGRhdGEAAAABAAAAAFBSSVZBVEVfVEVTVF9DT01NRU5U", sha256:'9dbfcfa6bdf42ff71e62024058991510d8272e76d9de8e9bac073c5a7937e9e5'},
 {ext:'mp3', data:"SUQzBAAAAAAAaVRQRTEAAAAVAAADUFJJVkFURV9URVNUX0FSVElTVABUWFhYAAAAHgAAA2NvbW1lbnQAUFJJVkFURV9URVNUX0NPTU1FTlQAVFNTRQAAAA4AAANMYXZmNjEuNy4xMDMAAAAAAAAAAAAAAP/zcMAAAAAAAAAAAABJbmZvAAAADwAAAAYAAAMpAFpaWlpaWlpaWlpaWlpaWlp7e3t7e3t7e3t7e3t7e3t7e5ycnJycnJycnJycnJycnJy9vb29vb29vb29vb29vb29vd7e3t7e3t7e3t7e3t7e3t7e/////////////////////wAAAABMYXZjNjEuMTkAAAAAAAAAAAAAAAAkAqMAAAAAAAADKUiYoEEAAAAAAAAAAAAAAAAA//NAxAATMGKEP08YAAvW27YIeaZpmmaaHubAhhBxCwHcAjAOwVY4zrZ3jx48ePAQBMHwfB/nOD/hiU9/Kef5Tz/Ke/o4IA+D7wfBwEAwoMA+D8uBAQ4Pv0e9IAkggwwAALzAIDaT9yb/80LEDhfxcnzVnGgA4mMRgYKfbWDKAuKAoYqmxp0GGCwYJWpUBkkIOSDpBXQVn8SYL0F2/HaMKMKTv8YYYYmj1Hr/5kXiSMS6XUv/8vF4xLpdSLxeO/5UJA0JQkDQlRJJG5HJB+8cZIr/80DEChC4Vlh/3QACBBcNjAUJAEJxguLxkmPB9uqJk0N5QIDXkJTzv7Gq9nZbQ1Vavprd/4rgb7f7/7P37P6LO3pvv/vcU5cDJCIJAwAQMArAUTANglkwFMGnMJHBxTCxBAoxIwIQN//zQsQiF9j6GCFfEABLhfYxK0KRMBIBPDA3gJIwJ4B0JAC8SAAlolYAGgMlnP//Ttr97fp/8RR/Wo/29di/6PL29lN9n9mj/q7dNawEBIJQ8JRMBgIAABtnlOokJJQ58zUwvaHzPowQAP/zQMQeG9G6kb+amADUVwWcccbQt+AvKeXHeiT4HMADBQ7XN0TcGxoMSilvem4XBB8IuYQW/Te45JNDnENKX999xyiNJQhxKlApf//lMmDhmXDhfLhz/8uGAcMhg0ZVSOMMYDDNfBgI//NCxAkVON48AdlIACgVgDJWN+Ayg20UCSKWNJ1oggEwgWbKUoBVcyx/p9pKgIFCEETKyKYVACTJoclKZCKWrj5S6qGUs8FT3b6j3EXUe3kcRX1HuIuo9yxMQU1FMy4xMDCqqqqqqqqq", sha256:'a3c45f639cf0a546078e01eaf88b6fd07b6ba98ab1fd7676159303b4243acac4'},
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
