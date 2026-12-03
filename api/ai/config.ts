import { handleAiConfig } from '../../server/ai/handler';

export const config = {
  runtime: 'edge',
};

export default async function handler(request: Request): Promise<Response> {
  return handleAiConfig(request);
}
