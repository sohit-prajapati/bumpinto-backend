import OpenAI from 'openai';
import { NVIDIA_API_KEY } from './env';

// NVIDIA's hosted inference endpoint speaks the OpenAI Chat Completions wire
// format, so the OpenAI SDK works unmodified against it via baseURL override.
export const nvidia = new OpenAI({
  apiKey: NVIDIA_API_KEY,
  baseURL: 'https://integrate.api.nvidia.com/v1',
});

export const NVIDIA_MODEL = 'nvidia/nemotron-3-nano-omni-30b-a3b-reasoning';
