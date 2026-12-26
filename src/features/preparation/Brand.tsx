/** Shared mark from the summit in the daily session. */
export function Brand({side=false}:{side?:boolean}){
  return <>
    <svg viewBox="0 0 36 36" width="34" height="34" className="kp-mark" aria-hidden="true">
      <rect x="1" y="1" width="34" height="34" rx="11" fill={side?'#80e5d0':'#006f65'}/>
      <path d="M7.5 24 16 10.5 23 22M16 24l7-10 5.5 10" fill="none" stroke={side?'#102d44':'white'} strokeWidth="2.7" strokeLinejoin="round" strokeLinecap="round"/>
    </svg>
    <span className={'kp-word'+(side?' q-side-label':'')}>kuantia</span>
  </>;
}
