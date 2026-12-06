export let retryCount=0;
export const retryPendingPracticeSessionsInCloud=async()=>{retryCount++;return {synced:1,pending:0};};
