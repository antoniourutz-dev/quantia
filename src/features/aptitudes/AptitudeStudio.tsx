import type { Family } from './model';
import { useProgress } from './progress';
import AptitudeCore from './AptitudeCore';

export default function AptitudeStudio(props:{user:string;onBack:()=>void;initialFamily?:Family}){
  const progress=useProgress(props.user);
  return <AptitudeCore {...props} progress={progress}/>;
}
