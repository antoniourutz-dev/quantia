import type {PedagogicalObservation} from './goldPedagogicalEvents.mjs';
export type PedagogicalTestSurface='test'|'mistake-review'|'study';
export type PedagogicalSelection='a'|'b'|'c'|'d';
export interface PedagogicalCaptureContext {userId:string;curriculum:string;sessionId:string}
export interface PedagogicalObservationSink {record(context:PedagogicalCaptureContext,event:PedagogicalObservation):void}
export interface TestPedagogicalCapture {
 expose(questionId:string,surface:PedagogicalTestSurface,restoredSelection?:PedagogicalSelection|null):void;
 hide():void;
 answer(questionId:string,surface:PedagogicalTestSurface,option:PedagogicalSelection,previousSelection?:PedagogicalSelection|null):void;
 clear(questionId:string,surface:PedagogicalTestSurface,previousSelection:PedagogicalSelection|null):void;
 solution(questionId:string,surface:PedagogicalTestSurface):void;
 hint(questionId:string,surface:PedagogicalTestSurface):void;
 reviewStarted():void;
}
export function createTestPedagogicalCapture(options:{sessionId:string;resumed?:boolean;emit:(event:PedagogicalObservation)=>void;uuid?:()=>string;now?:()=>string}):TestPedagogicalCapture;
export function createPedagogicalObservationService(options:{authorize:(context:PedagogicalCaptureContext)=>boolean|Promise<boolean>;send:(context:PedagogicalCaptureContext,events:PedagogicalObservation[])=>void|Promise<void>;maxPending?:number;schedule?:(fn:()=>void)=>void}):PedagogicalObservationSink&{close():void};
