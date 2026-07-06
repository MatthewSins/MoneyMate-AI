export type TaskType = 
  | 'vision' 
  | 'financialCoach' 
  | 'budgetPlanning' 
  | 'expenseAnalysis' 
  | 'businessReports' 
  | 'gstExplanations' 
  | 'invoiceJson' 
  | 'financialSummaries' 
  | 'aiSuggestions';

export const AI_CONFIG = {
  providers: {
    gemini: {
      id: 'google-gemini',
      name: 'Google Gemini',
      visionModel: 'gemini-2.5-flash',
      textModel: 'gemini-2.5-flash',
    },
    openrouter: {
      id: 'openrouter',
      name: 'OpenRouter',
      models: {
        financialCoach: 'openrouter/free',
        budgetPlanning: 'openrouter/free', 
        expenseAnalysis: 'openrouter/free',
        businessReports: 'openrouter/free',
        gstExplanations: 'openrouter/free',
        invoiceJson: 'openrouter/free',
        financialSummaries: 'openrouter/free',
        aiSuggestions: 'openrouter/free',
      },
      fallbackModels: []
    }
  }
};
