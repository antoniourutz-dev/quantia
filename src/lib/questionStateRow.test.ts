import {describe,it,expect} from 'vitest';
import {fromQuestionStateRow,toQuestionStateRow} from '../../supabase/functions/_shared/learning-engine/questionStateRow';
import {updateQuestionState} from '../../supabase/functions/_shared/learning-engine/updateQuestionState';
import type {AttemptInput} from '../../supabase/functions/_shared/learning-engine/types';
const first:AttemptInput={userId:'student',curriculum:'gv_adm_c1_2026',questionId:'q',questionNumber:7,statement:'Question',category:'law',explanation:'Explanation',answeredAt:'2026-12-01T10:00:00Z',responseTimeMs:12000,timeToFirstSelectionMs:1000,selectedOption:'b',correctOption:'b',isCorrect:true,errorTypeInferred:null,changedAnswer:true,globalDifficulty:1};
describe('learning state persistence',()=>{
  it('round-trips every state field without losing values',()=>{
    const initial=updateQuestionState({previousState:null,attempt:first}).nextState;
    const row=toQuestionStateRow(initial);
    expect(row.correct_attempts).toBe(1);
    expect(fromQuestionStateRow(row)).toEqual(initial);
  });
  it('preserves prior correct attempts, successes and change counts across sessions',()=>{
    const firstState=updateQuestionState({previousState:null,attempt:first}).nextState;
    const loaded=fromQuestionStateRow(toQuestionStateRow(firstState));
    const next=updateQuestionState({previousState:loaded,attempt:{...first,answeredAt:'2026-12-02T10:00:00Z',selectedOption:'a',isCorrect:false,changedAnswer:false}}).nextState;
    expect(next).toMatchObject({attempts:2,correctAttempts:1,incorrectAttempts:1,distinctSuccessfulDays:1,timesChangedAnswer:1,lastCorrectAt:firstState.lastCorrectAt});
  });
});
