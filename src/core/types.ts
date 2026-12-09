export interface FollowUpSuggestion {
  id: string;
  text: string;
}

export interface FollowUpTurnRecord {
  sessionId: string;
  turn: number;
  seq: number;
  suggestions: FollowUpSuggestion[];
  generatedAt: number;
  model: string;
}

export interface FollowUpContext {
  userText?: string;
  assistantText?: string;
  earlierContext?: readonly { role: 'user' | 'assistant'; text: string }[];
}

export const SUGGESTION_COUNT = 3;
export const MAX_SUGGESTION_LENGTH = 140;
