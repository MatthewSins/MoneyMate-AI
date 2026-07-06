import { GoogleGenAI } from '@google/genai';
import OpenAI from 'openai';
import { AI_CONFIG, TaskType } from './ai-config';

// In-memory logging and caching for demonstration purposes
const usageLogs: any[] = [];
const cache = new Map<string, any>();

interface AIRequest {
  task: TaskType;
  prompt: string;
  systemPrompt?: string;
  messages?: any[];
  image?: {
    base64: string;
    mimeType: string;
  };
  jsonMode?: boolean;
}

export class AIRouter {
  private openai: OpenAI | null = null;
  private gemini: GoogleGenAI | null = null;

  constructor() {
    const openRouterKey = process.env.OPENROUTER_API_KEY;
    if (openRouterKey) {
      this.openai = new OpenAI({
        baseURL: "https://openrouter.ai/api/v1",
        apiKey: openRouterKey,
      });
    }

    const geminiKey = process.env.GEMINI_API_KEY;
    if (geminiKey) {
      this.gemini = new GoogleGenAI({ apiKey: geminiKey });
    }
  }

  private logUsage(record: any) {
    usageLogs.push({ ...record, timestamp: new Date() });
    console.log('[AI Router Log]', record);
  }

  private generateCacheKey(request: AIRequest): string {
    return JSON.stringify({
      task: request.task,
      prompt: request.prompt,
      systemPrompt: request.systemPrompt,
      messages: request.messages,
      hasImage: !!request.image
    });
  }

  async routeRequest(request: AIRequest): Promise<any> {
    const startTime = Date.now();
    let retries = 0;
    
    // Check Cache
    const cacheKey = this.generateCacheKey(request);
    if (!request.image && cache.has(cacheKey)) {
      console.log('[AI Router] Cache hit for task:', request.task);
      return cache.get(cacheKey);
    }

    // Vision tasks always go to Gemini
    if (request.task === 'vision' || request.image) {
      if (!this.gemini) {
        throw new Error("Gemini API key is required for vision tasks.");
      }
      
      try {
        const model = AI_CONFIG.providers.gemini.visionModel;
        
        const parts: any[] = [{ text: request.prompt }];
        if (request.image) {
          parts.push({
            inlineData: { data: request.image.base64, mimeType: request.image.mimeType }
          });
        }

        const config: any = {};
        if (request.jsonMode) {
          config.responseMimeType = 'application/json';
        }

        const response = await this.gemini.models.generateContent({
          model,
          contents: [{ role: 'user', parts }],
          config
        });

        let resultText = response.text || (request.jsonMode ? "{}" : "");
        let result = resultText;
        if (request.jsonMode) {
          try {
            result = JSON.parse(resultText);
          } catch(e) {
            result = JSON.parse(resultText.replace(/```json/g, '').replace(/```/g, ''));
          }
        }

        this.logUsage({
          provider: 'google-gemini',
          model,
          feature: request.task,
          responseTime: Date.now() - startTime,
          failureCount: 0,
          retries: 0,
        });

        if (!request.image) cache.set(cacheKey, result);
        return result;

      } catch (error: any) {
        this.logUsage({ provider: 'google-gemini', model: AI_CONFIG.providers.gemini.visionModel, feature: request.task, responseTime: Date.now() - startTime, failureCount: 1, retries: 0, error: error.message });
        throw error;
      }
    }

    // Chat/Reasoning text tasks go to OpenRouter FREE models
    if (!this.openai) {
      throw new Error("OpenRouter API key is required for text and reasoning tasks.");
    }

    const defaultModel = AI_CONFIG.providers.openrouter.models[request.task as keyof typeof AI_CONFIG.providers.openrouter.models] || AI_CONFIG.providers.openrouter.models.financialCoach;
    const modelsToTry = [defaultModel, ...AI_CONFIG.providers.openrouter.fallbackModels];

    let lastError = null;

    for (const model of modelsToTry) {
      try {
        const messages: any[] = [];
        if (request.systemPrompt) {
          messages.push({ role: 'system', content: request.systemPrompt });
        }
        if (request.messages && request.messages.length > 0) {
          messages.push(...request.messages);
        } else if (request.prompt) {
          messages.push({ role: 'user', content: request.prompt });
        }

        const params: any = {
          model: model,
          messages,
        };
        
        // OpenRouter free models might not all support response_format strict json, but we can pass it if needed, or rely on prompt.
        if (request.jsonMode) {
            // Some models on OpenRouter support response_format, some don't. We will rely on prompt engineering as standard fallback, but we can try response_format for known good models.
            // params.response_format = { type: "json_object" };
        }

        const response = await this.openai.chat.completions.create(params);
        let resultText = response.choices[0]?.message?.content || (request.jsonMode ? "{}" : "");
        
        let result = resultText;
        if (request.jsonMode) {
            try {
                result = JSON.parse(resultText);
            } catch(e) {
                // simple cleanup
                result = JSON.parse(resultText.replace(/\`\`\`json/g, '').replace(/\`\`\`/g, ''));
            }
        }

        this.logUsage({
          provider: 'openrouter',
          model,
          feature: request.task,
          responseTime: Date.now() - startTime,
          failureCount: retries,
          retries,
        });

        cache.set(cacheKey, result);
        return result;

      } catch (error: any) {
        lastError = error;
        retries++;
        console.warn(`[AI Router] Model ${model} failed, trying fallback...`, error.message);
      }
    }

    this.logUsage({ provider: 'openrouter', feature: request.task, responseTime: Date.now() - startTime, failureCount: retries, retries, error: lastError?.message });
    throw new Error(`All fallback models failed. Last error: ${lastError?.message}`);
  }

  getUsageLogs() {
    return usageLogs;
  }
}
