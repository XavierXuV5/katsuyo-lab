import type { Lang } from '../types';

export type AiPageContext = 'learn' | 'gojuon' | 'practice' | 'chart' | 'challenge';

export interface AiChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface AiExtraContext {
  questionPrompt?: string;
  userAnswer?: string;
  correctAnswer?: string;
  kanaCoord?: string;
  kanaRole?: string;
}

export interface AiChatRequestBody {
  page: AiPageContext;
  lessonSlug?: string;
  stepIndex?: number;
  verbId?: string;
  lang: Lang;
  model?: string;
  extraContext?: AiExtraContext;
  messages: AiChatMessage[];
}

export interface AiConfigResponse {
  enabled: boolean;
  requiresAccessCode: boolean;
  defaultModel: string;
  models: string[];
}
