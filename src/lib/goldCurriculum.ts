/** Topic coverage does not grant access or make a question eligible for GOLD. */
export const GOLD_TOPIC_COUNT = 34;
export const GOLD_TOPIC_NUMBERS: readonly number[] = Object.freeze(
  Array.from({length: GOLD_TOPIC_COUNT}, (_, index) => index + 1),
);

export function isGoldTopicNumber(topicNumber: number): boolean {
  return Number.isInteger(topicNumber) && topicNumber >= 1 && topicNumber <= GOLD_TOPIC_COUNT;
}
