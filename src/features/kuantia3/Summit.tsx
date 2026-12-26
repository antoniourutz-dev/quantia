// Decorative landscape. The route is not a score.
export default function Summit(){
  return <svg className="k3-art" viewBox="0 0 640 360" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
    <defs>
      <linearGradient id="k3sky" x2="0.8" y2="1">
        <stop stopColor="#0c294d"/><stop offset=".48" stopColor="#226781"/><stop offset=".8" stopColor="#72c4c2"/><stop offset="1" stopColor="#ffe8b8"/>
      </linearGradient>
      <linearGradient id="k3sun" x2="0" y2="1"><stop stopColor="#fff7d9"/><stop offset="1" stopColor="#ffba7d"/></linearGradient>
      <linearGradient id="k3hill" x2=".95" y2=".38"><stop stopColor="#0e3754"/><stop offset="1" stopColor="#198286"/></linearGradient>
      <linearGradient id="k3fade"><stop stopColor="#102d4b"/><stop offset=".52" stopColor="#102d4b" stopOpacity=".55"/><stop offset=".84" stopColor="#102d4b" stopOpacity="0"/></linearGradient>
      <path id="k3pine" d="M0 0l-4 11h2l-5 10h4l-6 10h8v4h2v-4h8l-6-10h4l-5-10h2Z"/>
    </defs>
    <path fill="url(#k3sky)" d="M0 0h640v360H0z"/>
    <circle cx="493" cy="128" r="95" fill="#ffefbd" opacity=".055"/>
    <circle cx="493" cy="128" r="77" fill="#ffefbd" opacity=".08"/>
    <circle cx="493" cy="128" r="60" fill="url(#k3sun)"/>
    <g fill="#e0f6f6" opacity=".43"><path d="M273 119q22-7 58-4 22-10 48-1l70 5Z M526 92q17-5 42-4 14-7 32-1l40 5Z M465 145q33-7 90-4l85-5v9Z"/></g>
    <path fill="#66aeb6" d="M150 240l130-69 27 9 61-32 19 8 21-4 57 29 45-21 25 6 54-44 51 24v214H150Z"/>
    <path fill="#40899a" d="M280 234l92-52 37 15 39-15 28 7 47-17 20 9 65-32 32 7v204H280Z"/>
    <path fill="url(#k3hill)" d="M0 243l95 7 107-55 54 18 43-34 25 6 45-34 33-11 38-41 19 14 26 36 27 15 29 36 99 40v120H0Z"/>
    <path fill="#78c5bd" d="M440 99l19 14 26 36 27 15 29 36 21 9-51-9-24-19-24-11-18-35-16 11Z"/>
    <path fill="#b9e2d6" d="M402 140l38-41 19 14 11 16-18-11 1 11-13-17-11 20 1-12Z"/>
    <path fill="#164863" d="M440 99l-20 45-29 20-21 29-78 46 32-54 45-34 33-11Z"/>
    <path fill="#0b485b" d="M640 178l-62 28-35 3-38 27-44 11-39 33-48 12-64 68h330Z"/>
    <path fill="#113a52" d="M0 277l249-70 71 30 48 3 65 34 134 86H0Z"/>
    <path d="M368 365Q580 306 419 279T409 220Q490 202 431 188T422 154Q453 144 432 132L440 100" fill="none" stroke="#ffe2a6" strokeWidth="2.6" strokeLinecap="round" strokeDasharray="3 7"/>
    {[[423,280],[421,217],[420,154]].map(([x,y])=><circle key={x} cx={x} cy={y} r="5" stroke="#e4f8e9" strokeWidth="2.5" fill="#0d666c"/>)}
    <path stroke="#fff5c7" strokeWidth="2" d="M440 102V69"/><path fill="#ffaf73" d="M441 69l24 7-24 8Z"/>
    <g stroke="#113a52" strokeWidth="2" fill="none" strokeLinecap="round"><path d="M544 59q5-2 9 3 1-6 8-7M564 72q4-1 7 3 2-5 7-5M372 90q6 0 9 5 1-6 8-7"/></g>
    <g fill="#0a3449">{Array.from({length:39},(_,i)=>{
      const x=467+i*4.8, y=321-(x-467)*.49+Math.sin(i)*6, scale=.52+(i%7)*.105;
      return <use key={i} href="#k3pine" transform={'translate('+x+' '+(y-scale*32)+') scale('+scale+')'}/>;
    })}<path d="M640 218l-55 40-45 8-27 21-39 14-84 59h250Z"/></g>
    <g fill="#082c40">{[1.6,1,1.3,2.1,1.6,2.6].map((s,i)=><use key={i} href="#k3pine" transform={'translate('+(529+i*22)+' '+(343-i*9-32*s)+') scale('+s+')'}/>)}
    <path d="M478 360l162-84v84Z"/></g>
    <path fill="url(#k3fade)" d="M0 0h640v360H0z"/>
  </svg>;
}
