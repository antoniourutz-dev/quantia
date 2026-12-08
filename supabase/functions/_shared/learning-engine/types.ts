// Reconstructed from the deployed implementation's consumers. Type-only contract.
export type OptionKey = 'a'|'b'|'c'|'d';
export type MasteryLevel = 0|1|2|3|4;
export type RecentPerformanceScore = number;
export type ErrorType = 'concepto'|'literalidad'|'plazo'|'organo_competente'|'procedimiento'|'excepcion'|'negacion'|'distractor_cercano'|'lectura_rapida'|'sobreconfianza'|'confusion_entre_normas'|'memoria_fragil';
export interface AttemptInput {
 userId:string; curriculum:string; questionId:string; questionNumber:number|null; statement:string;
 category:string|null; explanation:string|null; answeredAt:string; responseTimeMs:number|null;
 timeToFirstSelectionMs:number|null; selectedOption:OptionKey|null; correctOption:OptionKey;
 isCorrect:boolean; errorTypeInferred:ErrorType|null; changedAnswer:boolean;
 globalDifficulty:number|null; referenceTimeMs?:number;
}
export interface UserQuestionState {
 userId:string; curriculum:string; questionId:string; questionNumber:number|null; statement:string;
 category:string|null; explanation:string|null; attempts:number; correctAttempts:number; incorrectAttempts:number;
 consecutiveCorrect:number; consecutiveIncorrect:number; distinctSuccessfulDays:number;
 lastResult:'correct'|'incorrect'; lastSelectedOption:OptionKey|null; lastSeenAt:string;
 lastCorrectAt:string|null; nextReviewAt:string|null; masteryLevel:MasteryLevel; stabilityScore:number;
 retrievabilityScore:number; pCorrectEstimated:number; avgResponseTimeMs:number|null;
 medianResponseTimeMs:number|null; lastResponseTimeMs:number|null; fastCorrectCount:number;
 slowCorrectCount:number; lapseCount:number; examRetentionProbability:number;
 reviewsNeededBeforeExam:number; dominantErrorType:ErrorType|null; timesExplanationOpened:number;
 timesChangedAnswer:number;
}
export interface QuestionStateTransition {
 previousState:UserQuestionState|null; nextState:UserQuestionState; latencyFactor:number;
 errorPenalty:number; difficultyFactor:number; examFactor:number; intervalDays:number;
}
export interface ReadinessSnapshot {
 readiness:number; readinessLower:number|null; readinessUpper:number|null;
 overdueCount:number; fragileCount:number; masteredCount:number; projectedReadiness:number|null;
}
