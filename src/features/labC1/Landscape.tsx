// A continuous route across the four work areas. Decoration, never progress data.
export function Landscape({scene}:{scene:number}){
  const sky=['#80d9cb','#efb887','#79bfd7','#6574ad'][scene];
  const water=['#51afae','#d57c68','#3e9fab','#41577d'][scene];
  return <svg viewBox="0 0 760 194" aria-hidden="true" focusable="false" preserveAspectRatio="xMaxYMid meet">
    <defs>
      <linearGradient id="km-sky" x1=".42" y1="0" x2=".6" y2="1">
        <stop stopColor={scene===3?'#182e56':'#14546e'}/><stop offset=".76" stopColor={sky}/><stop offset="1" stopColor="#fef3ce"/>
      </linearGradient>
      <linearGradient id="km-day" x2=".2" y2="1"><stop stopColor="#fffddd"/><stop offset="1" stopColor="#ffba73"/></linearGradient>
      <linearGradient id="km-fade"><stop offset=".1" stopColor="#102d4b"/><stop offset=".72" stopColor="#102d4b" stopOpacity="0"/></linearGradient>
      <path id="km-pine" d="M0 0l-4 9h2l-5 8h4l-7 12h8v4h4v-4h8L3 17h4L2 9h2Z"/>
    </defs>
    <path d="M0 0H760V194H0Z" fill="url(#km-sky)"/>
    {scene===3&&Array.from({length:51},(_,i)=><circle key={i} cx={280+(i*91)%475} cy={8+(i*37)%85} r={i%4===0?1.3:.7} fill="#e1fff6" opacity=".8"/>)}
    <g transform={'translate('+[527,575,633,486][scene]+' '+[82,80,82,63][scene]+')'}>
      <circle r="77" fill="#ffffcd" opacity=".06"/><circle r="59" fill="#ffffdd" opacity=".11"/><circle r="44" fill={scene===3?'#f0fcf8':'url(#km-day)'}/>
    </g>
    <g fill="#e4ffff" opacity=".37"><path d="M389 61l34-3q15-9 33-1l61 5ZM557 87l58-4q17-12 37 0l70 5ZM458 96l23-4q24-9 44-1l61 4Z"/></g>
    <path fill={water} d="M0 148L276 74 352 115 442 68 473 87 486 82 543 112 621 72 645 76 694 51 760 88V194H0Z"/>
    <path fill="#fffade" opacity=".47" d="M401 89l41-21 31 19 13-5 22 13-23-7-8 7-25-15 2 9-13-15-17 13 3-6ZM645 76l49-25 46 26-38-14 3 6-12-10-12 11 1-7Z"/>
    <path fill="#247889" d="M0 132L295 112 329 90 396 119 458 101 534 132 619 95 633 99 746 68 760 72V194H0Z"/>
    <path fill={water} d="M380 132H760V194H380Z"/>
    <path fill="none" stroke="#fff9cd" opacity=".5" strokeWidth="2" d="M485 137h61m-42 5h66m-87 5h48m79-9h37m-26 7h-29m-65 12h80m-97 5h60m-37 8h46"/>
    {scene===0&&<g>
      <path fill="#185269" d="M221 148l81-40 105 16 70 27-16 43H221ZM605 194l-16-38 83-39 88-15v92Z"/>
      <path fill="#133e53" fillRule="evenodd" d="M356 107h392v66H356Z M400 173v-9a48 48 0 0 1 96 0v9Z M507 173v-9a48 48 0 0 1 96 0v9Z M614 173v-9a48 48 0 0 1 96 0v9Z"/>
      <path fill="#fcda9d" d="M356 106h392v3H356Z"/>
      <g transform="translate(611 68)"><path fill="#dae4c8" d="M0 15h51v23H0Z"/><path fill="#246876" d="M31 15h20v23H31Z"/><path fill="#123d50" d="M-5 16L7 1h32l17 15Z M8 38V23h7v15ZM18 38V23h7v15Z"/>
        <path stroke="#ffd293" strokeWidth="4" d="M37 24v7m8-7v7"/></g>
    </g>}
    {scene===1&&<g>
      <path fill="#10526a" d="M243 194l181-53 77-15 47-27 21 3 43-42 55 38 93 23v73Z"/>
      <path fill="#73b9b1" d="M612 60l55 38 93 23v18l-81-13-41-16-12-24Z"/>
      <path fill="#103953" d="M366 194l80-42 85-25 33-17 41-35-16 31-37 30 88 58Z"/>
      <path d="M430 200Q658 163 544 148T575 114Q622 109 599 91L612 60" fill="none" stroke="#ffdea2" strokeWidth="2.7" strokeDasharray="5 6" strokeLinecap="round"/>
      <path stroke="#fffbd2" strokeWidth="2" d="M612 61V21"/><path fill="#fcb372" d="M613 22l33 9-33 7Z"/>
    </g>}
    {scene===2&&<g>
      <path fill="#18455a" d="M356 194l43-22 98-16 44-26 63-4 97 55 57 13Z"/>
      <path fill="#fff6c4" opacity=".23" d="M565 54L319 76V28Z"/>
      <path fill="#ffefcd" d="M550 132l10-65h17l10 65Z"/>
      <path fill="#e68c65" d="M554 102l2-14h26l2 14Z"/>
      <path fill="#0b5767" opacity=".55" d="M573 67h5l11 65h-12Z"/>
      <path fill="#133e54" d="M553 45l16-12 16 12h-4v18h6v5h-36v-5h6V45Zm12 86v-15h7v15Z"/>
      <path fill="#ffd482" d="M560 48h8v12h-8Zm11 0h6v12h-6Z"/>
      <path fill="#ecf1c7" d="M587 131v-17h24v17Z"/><path fill="#18455a" d="M584 114l14-10 15 10Z"/>
    </g>}
    {scene===3&&<g>
      <path fill="#174259" d="M340 194L475 150 535 128 613 113 760 143V194Z"/>
      <path fill="#194760" d="M568 121V93a37 37 0 0 1 74 0v28Z"/>
      <path fill="#7ecbc2" d="M568 94a37 37 0 0 1 42-38q-27 9-29 38Z"/>
      <path stroke="#11394e" strokeWidth="11" d="M605 75l-43-42"/><path stroke="#a9ede1" strokeWidth="13" d="M565 36l-4-4"/>
      <path fill="#0c2e45" d="M563 92h84v6h-84Z"/><path stroke="#fdd794" strokeWidth="4" d="M580 104v9m12-9v9m12-9v9m12-9v9"/>
      <path fill="none" stroke="#c3fcfd" strokeWidth="1.5" d="M732 20l-75 38 28-14Z"/>
    </g>}
    <path fill="#0e354c" d="M0 193V94l285 7 110 21 74 52 68 20Zm539 1l119-40 53-26 49-13v79Z"/>
    <g fill="#0c3147">{Array.from({length:23},(_,j)=><use key={j} href="#km-pine" transform={'translate('+(660+5*j)+' '+(148-1.6*j-j%4*3)+')scale('+(.75+j%4*.19)+')'}/>)}</g>
    {scene!==3&&<path d="M468 36q7 0 10 5 1-6 10-7m-46 12q5-2 8 3 2-4 8-5m236-18q7 0 10 4 2-6 9-6" fill="none" stroke="#10344d" strokeWidth="2"/>}
    <path d="M0 0H760V194H0Z" fill="url(#km-fade)"/>
  </svg>;
}
