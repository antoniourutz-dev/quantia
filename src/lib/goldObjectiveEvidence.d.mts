export type ObjectiveOperation='reconocimiento'|'comprension'|'contraste'|'aplicacion';
export type ObjectiveStatus='approved'|'candidate'|'reserved';
export interface ObjectiveDefinition {id:string;sourceVersionId:string;status:ObjectiveStatus}
export interface ObjectiveItem {
 id:string;objectiveId:string;sourceVersionId:string;revisionId:string;independenceKey:string;
 operation:ObjectiveOperation;linkStatus:'approved_primary_full'|'staged'|'partial'|'secondary_full';
 eligible:boolean;reserved:boolean;inCase:boolean;assessment:boolean;
}
export interface ObjectiveActivity {
 questionId:string;sessionId:string;answeredAt:string;isCorrect:boolean;confirmed:boolean;
 sourceVersionId:string;revisionId:string;firstResponse:boolean;
 assistance:'none'|'used'|'unknown';novelty:'verified_unseen'|'seen'|'unknown';
 purpose:'practice'|'transfer'|'retention';gapVerified?:boolean;retentionAnchorAt?:string;
}
export type EvidenceState='not_assessable'|'unobserved'|'practice_only'|'initial_evidence'|'needs_review'|'supported';
export type DimensionEvidence={state:EvidenceState;availableUnits:number;observedUnits:number;independentProofUnits:number;observedSessions:number;unresolvedWrongUnits:number;lastEvidenceAt:number|null;maxVerifiedGapDays:number};
export type ObjectiveEvidence={objectiveId:string;sourceVersionId:string;editorialStatus:ObjectiveStatus;eligibleQuestions:number;reviewRequired:boolean;policyVersion:string;dimensions:Record<'recognition'|'understanding'|'discrimination'|'transfer'|'retention'|'applicationPractice',DimensionEvidence>};
export const OBJECTIVE_EVIDENCE_POLICY:Readonly<{version:string;retentionMinDays:number;retentionStrongDays:number}>;
export function buildObjectiveEvidence(objectives:readonly ObjectiveDefinition[],items:readonly ObjectiveItem[],activity:readonly ObjectiveActivity[],now:number):ObjectiveEvidence[];
