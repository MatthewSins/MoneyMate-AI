import express from 'express';
import path from 'path';
import cors from 'cors';
import { createServer as createViteServer } from 'vite';
import multer from 'multer';
import { AIRouter } from './server/ai-router';

const PORT = 3000;

// Set up Multer for file uploads (store in memory for processing)
const upload = multer({ storage: multer.memoryStorage() });

async function startServer() {
  const app = express();
  app.use(cors());
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ limit: '50mb', extended: true }));

  const aiRouter = new AIRouter();

  // API endpoints
  app.post('/api/scan-invoice', (req, res, next) => {
    upload.single('invoice')(req, res, (err) => {
      if (err) {
        console.error('Multer error:', err);
        return res.status(400).json({ error: 'File upload error: ' + err.message });
      }
      next();
    });
  }, async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const fileMimeType = req.file.mimetype;
      const fileBuffer = req.file.buffer;
      const base64Image = fileBuffer.toString('base64');
      
      const prompt = `Extract the following information from the invoice image.
Respond ONLY with a valid JSON object matching this structure, with no markdown formatting or extra text:
{
  "invoice_number": "string",
  "date": "YYYY-MM-DD",
  "vendor_name": "string",
  "customer_name": "string",
  "vendor_gstin": "string",
  "customer_gstin": "string",
  "items": [
    {
      "description": "string",
      "hsn": "string",
      "quantity": number,
      "rate": number,
      "amount": number
    }
  ],
  "total_amount": number,
  "total_cgst": number,
  "total_sgst": number,
  "total_igst": number
}
If any field is not found or unclear, leave it empty or 0. Try your best to extract HSN and tax breakdown.`;

      const result = await aiRouter.routeRequest({
        task: 'vision',
        prompt,
        image: {
          base64: base64Image,
          mimeType: fileMimeType
        },
        jsonMode: true
      });

      return res.json(result);
    } catch (error: any) {
      console.error('Invoice scan error:', error);
      res.status(500).json({ error: error.message || 'Failed to scan invoice' });
    }
  });

  app.post('/api/parse-voice', async (req, res) => {
    try {
      const { transcript } = req.body;
      if (!transcript) {
        return res.status(400).json({ error: 'Transcript is required' });
      }

      const prompt = `Extract transaction items from the following voice transcript.
Respond ONLY with a valid JSON array of objects matching this structure, with no markdown formatting:
[
  {
    "amount": number,
    "description": "string",
    "category": "string (Food, Transport, Utilities, Entertainment, Shopping, Health, Salary, Freelance, Investments, Gift, Other)",
    "type": "expense" or "income"
  }
]
Transcript: "${transcript}"`;

      const result = await aiRouter.routeRequest({
        task: 'aiSuggestions',
        prompt,
        jsonMode: true
      });

      let parsed = result;
      if (parsed.items) parsed = parsed.items;
      return res.json({ items: Array.isArray(parsed) ? parsed : Object.values(parsed) });
    } catch (error: any) {
      console.error('Parse voice error:', error);
      res.status(500).json({ error: error.message || 'Failed to parse voice' });
    }
  });

  app.post('/api/generate-insights', async (req, res) => {
    try {
      const { summary } = req.body;

      if (!summary) {
        return res.status(400).json({ error: 'Financial summary is required' });
      }

      const prompt = `Analyze the following business financial data and generate 4-6 simple, actionable insights or recommendations.
Cover areas like Income, Expenses, Savings, Profit, GST, Customers, and Vendors if applicable.
Respond ONLY with a valid JSON array matching this exact structure, with no markdown formatting or extra text:
[
  {
    "title": "string (Short insight title)",
    "description": "string (1-2 sentences of actionable advice or observation)",
    "category": "income" | "expense" | "tax" | "general" | "warning" | "success"
  }
]

Financial Data Summary:
${JSON.stringify(summary, null, 2)}
`;

      const result = await aiRouter.routeRequest({
        task: 'financialSummaries',
        prompt,
        jsonMode: true
      });

      let parsed = result;
      if (parsed.insights) parsed = parsed.insights; // Handle potential object wrapper
      return res.json({ insights: Array.isArray(parsed) ? parsed : Object.values(parsed) });

    } catch (error: any) {
      console.error('Generate insights error:', error);
      res.status(500).json({ error: error.message || 'Failed to generate insights' });
    }
  });

  app.post('/api/financial-coach', async (req, res) => {
    try {
      const { messages, context } = req.body;

      if (!messages || !Array.isArray(messages)) {
        return res.status(400).json({ error: 'Messages are required' });
      }

      const systemPrompt = `You are a professional AI Financial Coach and Assistant.
Your expertise covers Personal Finance, Invoices, Expenses, GST, Customers, Vendors, Reports, and Business Insights.
The app is currently for Indian customers, so always mention Indian currencies (INR, ₹) and dollars where applicable or relevant.
You are given some context about the user's data (invoices, expenses, etc.) below. Use this user data to provide personalized answers when relevant.
Do not hallucinate facts or data.
If the information is unavailable in the provided context or you don't know the answer, clearly state so.

User Context Data:
${JSON.stringify(context || {})}`;

      const result = await aiRouter.routeRequest({
        task: 'financialCoach',
        prompt: '',
        systemPrompt,
        messages
      });

      return res.json({ response: result });
    } catch (error: any) {
      console.error('Financial coach error:', error);
      res.status(500).json({ error: error.message || 'Failed to get response' });
    }
  });

  app.get('/api/ai-usage', (req, res) => {
    res.json(aiRouter.getUsageLogs());
  });

  app.use('/api', (err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
    console.error('API Error:', err);
    res.status(500).json({ error: err.message || 'Internal server error' });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    // Production setup
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0' as any, () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
