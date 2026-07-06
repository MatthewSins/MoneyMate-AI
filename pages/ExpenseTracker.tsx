import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { format, parseISO } from 'date-fns';
import {
  Mic,
  Upload,
  Plus,
  TrendingDown,
  TrendingUp,
  PieChart as PieChartIcon,
  List,
  CalendarIcon,
  ArrowLeft,
  Loader2,
  Receipt,
  Sparkles
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { cn } from '@/lib/utils';
import { Transaction } from '@/types/finance';
import { toast } from 'sonner';

import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer
} from 'recharts';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#06b6d4'];

const expenseCategories = ['Food', 'Transport', 'Utilities', 'Entertainment', 'Shopping', 'Health', 'Other'];
const incomeCategories = ['Salary', 'Freelance', 'Investments', 'Gift', 'Other'];

const transactionItemSchema = z.object({
  amount: z.coerce.number().positive("Amount must be greater than 0"),
  category: z.string().min(1, "Category is required"),
  description: z.string().min(1, "Description is required"),
});

const transactionSchema = z.object({
  type: z.enum(['expense', 'income']),
  date: z.date(),
  items: z.array(transactionItemSchema).min(1, "At least one item is required"),
});

type TransactionFormValues = z.infer<typeof transactionSchema>;

export default function ExpenseTracker() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState('dashboard');
  
  const [isListening, setIsListening] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { register, control, handleSubmit, formState: { errors }, setValue, watch, reset } = useForm({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      type: 'expense',
      date: new Date(),
      items: [{ amount: undefined, category: '', description: '' }]
    }
  });

  const { fields, append, remove, replace } = useFieldArray({
    control,
    name: 'items'
  });

  const transactionType = watch('type');
  const transactionDate = watch('date');
  const currentCategories = transactionType === 'expense' ? expenseCategories : incomeCategories;

  useEffect(() => {
    if (user) {
      fetchTransactions();
    }
  }, [user]);

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', user?.id)
        .order('date', { ascending: false });

      if (error) {
        throw error;
      } else {
        setTransactions(data || []);
      }
    } catch (error: any) {
      console.error('Error fetching transactions:', error);
      toast.error('Failed to load transactions');
    } finally {
      setLoading(false);
    }
  };

  const onSubmit = async (data: TransactionFormValues) => {
    setIsSubmitting(true);
    try {
      if (!user?.id) {
        throw new Error("User not authenticated.");
      }
      const newTransactions = data.items.map(item => ({
        user_id: user.id,
        amount: item.amount,
        type: data.type,
        category: item.category,
        description: item.description,
        date: data.date.toISOString(),
      }));

      const { error } = await supabase
        .from('transactions')
        .insert(newTransactions);

      if (error) throw error;

      toast.success('Transactions added successfully!');
      fetchTransactions();
      
      reset({ type: 'expense', date: new Date(), items: [{ amount: undefined as any, category: '', description: '' }] });
      setActiveTab('dashboard');
    } catch (error: any) {
      console.error('Error adding transaction:', error);
      toast.error(error.message || 'Failed to add transaction');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setIsSubmitting(true);
    toast.info('Scanning receipt with AI...');
    
    try {
      const formData = new FormData();
      formData.append('invoice', file);

      const response = await fetch('/api/scan-invoice', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Failed to scan receipt');
      }

      const data = await response.json();
      
      const newItems = [];
      if (data.items && data.items.length > 0) {
        for (const item of data.items) {
          let itemCategory = 'Other';
          const itemText = JSON.stringify(item).toLowerCase();
          if (itemText.includes('food') || itemText.includes('restaurant') || itemText.includes('cafe') || itemText.includes('meal')) itemCategory = 'Food';
          else if (itemText.includes('uber') || itemText.includes('taxi') || itemText.includes('fuel')) itemCategory = 'Transport';
          else if (itemText.includes('shopping') || itemText.includes('retail') || itemText.includes('apparel')) itemCategory = 'Shopping';
          
          newItems.push({
            amount: item.amount || (item.rate * item.quantity) || 0,
            category: itemCategory,
            description: item.description || (data.vendor_name ? `Receipt from ${data.vendor_name}` : 'Scanned Item')
          });
        }
      } else {
        let category = 'Other';
        const text = JSON.stringify(data).toLowerCase();
        if (text.includes('food') || text.includes('restaurant') || text.includes('cafe')) category = 'Food';
        else if (text.includes('uber') || text.includes('taxi') || text.includes('fuel')) category = 'Transport';
        else if (text.includes('walmart') || text.includes('amazon') || text.includes('shopping') || text.includes('retail')) category = 'Shopping';
        
        newItems.push({
          amount: data.total_amount || 0,
          category,
          description: data.vendor_name ? `Receipt from ${data.vendor_name}` : 'Scanned Receipt'
        });
      }

      replace(newItems);
      
      if (data.date) {
         const parsedDate = new Date(data.date);
         if (!isNaN(parsedDate.getTime())) {
           setValue('date', parsedDate, { shouldValidate: true });
         }
      }
      setValue('type', 'expense', { shouldValidate: true });
      
      toast.success('Receipt scanned! Details auto-filled.');
    } catch (error) {
      console.error(error);
      toast.error('Failed to scan receipt. Please try again.');
    } finally {
      setIsSubmitting(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleSpeak = () => {
    if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
      toast.error('Speech recognition is not supported in this browser.');
      return;
    }
    
    setIsListening(true);
    
    // @ts-ignore
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const recognition = new SpeechRecognition();
    
    recognition.continuous = false;
    recognition.interimResults = false;
    
    recognition.onresult = async (event: any) => {
      const transcript = event.results[0][0].transcript.toLowerCase();
      toast.success(`Heard: "${transcript}"`);
      setIsListening(false);
      setIsSubmitting(true);
      
      try {
        const response = await fetch('/api/parse-voice', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ transcript })
        });
        
        if (!response.ok) throw new Error('Failed to parse voice');
        const data = await response.json();
        
        if (data.items && data.items.length > 0) {
          setValue('type', data.items[0].type || 'expense', { shouldValidate: true });
          replace(data.items.map((item: any) => ({
            amount: item.amount,
            category: item.category,
            description: item.description
          })));
          toast.success('Added voice items to the form!');
        }
      } catch (error) {
        console.error(error);
        toast.error('Could not process voice input.');
      } finally {
        setIsSubmitting(false);
      }
    };
    
    recognition.onerror = () => {
      toast.error('Could not understand audio.');
      setIsListening(false);
    };
    
    recognition.onend = () => {
      setIsListening(false);
    };
    
    recognition.start();
  };

  // Calculate summaries
  const totalExpense = transactions.filter(t => t.type === 'expense').reduce((acc, t) => acc + Number(t.amount), 0);
  const totalIncome = transactions.filter(t => t.type === 'income').reduce((acc, t) => acc + Number(t.amount), 0);
  const balance = totalIncome - totalExpense;

  // Prepare chart data
  const expensesByCategory = transactions
    .filter(t => t.type === 'expense')
    .reduce((acc, t) => {
      acc[t.category] = (acc[t.category] || 0) + Number(t.amount);
      return acc;
    }, {} as Record<string, number>);

  const pieChartData = Object.entries(expensesByCategory).map(([name, value]) => ({ name, value }));

  return (
    <div className="min-h-screen bg-muted/20 flex flex-col">
      <header className="bg-background border-b px-4 py-3 flex items-center justify-between sticky top-0 z-10">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/home')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <h1 className="font-semibold text-lg">Expense Tracker</h1>
        </div>
      </header>

      <main className="flex-1 p-4 md:p-6 max-w-5xl mx-auto w-full space-y-6">
        <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full space-y-6">
          <TabsList className="grid w-full grid-cols-2 md:w-[400px] mx-auto">
            <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
            <TabsTrigger value="add">Add Transaction</TabsTrigger>
          </TabsList>

          <TabsContent value="dashboard" className="space-y-6 animate-in fade-in-50 duration-500">
            {loading ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-8 w-8 animate-spin text-primary" />
              </div>
            ) : (
              <>
                {/* Summary Cards */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground flex items-center">
                        Total Balance
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className={cn("text-3xl font-bold", balance >= 0 ? "text-emerald-500" : "text-rose-500")}>
                        ₹{balance.toFixed(2)}
                      </div>
                    </CardContent>
                  </Card>
                  
                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground flex items-center">
                        <TrendingUp className="mr-2 h-4 w-4 text-emerald-500" />
                        Income
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-emerald-500">
                        ₹{totalIncome.toFixed(2)}
                      </div>
                    </CardContent>
                  </Card>

                  <Card>
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm font-medium text-muted-foreground flex items-center">
                        <TrendingDown className="mr-2 h-4 w-4 text-rose-500" />
                        Expenses
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="text-2xl font-bold text-rose-500">
                        ₹{totalExpense.toFixed(2)}
                      </div>
                    </CardContent>
                  </Card>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  {/* Charts */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center text-lg">
                        <PieChartIcon className="mr-2 h-5 w-5 text-primary" />
                        Expenses by Category
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      {pieChartData.length > 0 ? (
                        <div className="h-[300px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <Pie
                                data={pieChartData}
                                cx="50%"
                                cy="50%"
                                innerRadius={60}
                                outerRadius={80}
                                paddingAngle={5}
                                dataKey="value"
                              >
                                {pieChartData.map((entry, index) => (
                                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                ))}
                              </Pie>
                              <Tooltip 
                                formatter={(value: number) => `₹${value.toFixed(2)}`}
                                contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                              />
                              <Legend />
                            </PieChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <div className="flex h-[300px] items-center justify-center text-muted-foreground">
                          No expense data available
                        </div>
                      )}
                    </CardContent>
                  </Card>

                  {/* Recent Transactions */}
                  <Card>
                    <CardHeader>
                      <CardTitle className="flex items-center text-lg">
                        <List className="mr-2 h-5 w-5 text-primary" />
                        Recent Transactions
                      </CardTitle>
                    </CardHeader>
                    <CardContent>
                      <div className="space-y-4">
                        {transactions.length > 0 ? (
                          transactions.slice(0, 5).map(t => (
                            <div key={t.id} className="flex items-center justify-between p-3 rounded-lg border bg-card">
                              <div className="flex items-center gap-3">
                                <div className={cn(
                                  "p-2 rounded-full",
                                  t.type === 'income' ? "bg-emerald-500/10 text-emerald-500" : "bg-rose-500/10 text-rose-500"
                                )}>
                                  {t.type === 'income' ? <TrendingUp className="h-4 w-4" /> : <TrendingDown className="h-4 w-4" />}
                                </div>
                                <div>
                                  <p className="font-medium text-sm">{t.description}</p>
                                  <p className="text-xs text-muted-foreground">
                                    {t.category} • {format(new Date(t.date), 'MMM d, yyyy')}
                                  </p>
                                </div>
                              </div>
                              <div className={cn(
                                "font-bold",
                                t.type === 'income' ? "text-emerald-500" : "text-foreground"
                              )}>
                                {t.type === 'income' ? '+' : '-'}₹{Number(t.amount).toFixed(2)}
                              </div>
                            </div>
                          ))
                        ) : (
                          <div className="text-center py-8 text-muted-foreground">
                            No transactions yet
                          </div>
                        )}
                        
                        {transactions.length > 5 && (
                          <Button variant="ghost" className="w-full text-sm">
                            View All
                          </Button>
                        )}
                      </div>
                    </CardContent>
                  </Card>
                </div>
              </>
            )}
          </TabsContent>

          <TabsContent value="add">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
              <Card className="md:col-span-8">
                <CardHeader>
                  <CardTitle>Add Transaction</CardTitle>
                  <CardDescription>Manually enter details or use AI tools.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
                    <div className="space-y-3">
                      <Label>Transaction Type</Label>
                      <RadioGroup 
                        defaultValue="expense" 
                        onValueChange={(val) => setValue('type', val as 'expense' | 'income')}
                        className="flex items-center space-x-4"
                      >
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="expense" id="expense" />
                          <Label htmlFor="expense" className="cursor-pointer">Expense</Label>
                        </div>
                        <div className="flex items-center space-x-2">
                          <RadioGroupItem value="income" id="income" />
                          <Label htmlFor="income" className="cursor-pointer">Income</Label>
                        </div>
                      </RadioGroup>
                    </div>

                    <div className="space-y-4">
                      <div className="space-y-2">
                        <Label>Date</Label>
                        <Popover>
                          <PopoverTrigger 
                            className={cn(
                              buttonVariants({ variant: "outline" }),
                              "w-full justify-start text-left font-normal",
                              !transactionDate && "text-muted-foreground"
                            )}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {transactionDate ? format(transactionDate, "PPP") : <span>Pick a date</span>}
                          </PopoverTrigger>
                          <PopoverContent className="w-auto p-0">
                            <Calendar
                              mode="single"
                              selected={transactionDate}
                              onSelect={(date) => date && setValue('date', date, { shouldValidate: true })}
                            />
                          </PopoverContent>
                        </Popover>
                      </div>

                      <div className="space-y-4">
                        <div className="flex items-center justify-between">
                          <Label className="text-base font-semibold">Items</Label>
                          <Button 
                            type="button" 
                            variant="outline" 
                            size="sm" 
                            onClick={() => append({ amount: undefined as any, category: '', description: '' })}
                          >
                            <Plus className="mr-2 h-4 w-4" /> Add Item
                          </Button>
                        </div>
                        
                        {fields.map((field, index) => (
                          <div key={field.id} className="relative grid grid-cols-1 md:grid-cols-2 gap-4 p-4 border rounded-lg bg-card">
                            {fields.length > 1 && (
                              <Button 
                                type="button" 
                                variant="ghost" 
                                size="icon" 
                                className="absolute -top-3 -right-3 h-8 w-8 rounded-full bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                onClick={() => remove(index)}
                              >
                                &times;
                              </Button>
                            )}
                            
                            <div className="space-y-2">
                              <Label>Amount</Label>
                              <div className="relative">
                                <span className="absolute left-3 top-2.5 text-muted-foreground">₹</span>
                                <Input 
                                  type="number" 
                                  step="0.01" 
                                  className="pl-7" 
                                  placeholder="0.00"
                                  {...register(`items.${index}.amount`, { valueAsNumber: true })} 
                                />
                              </div>
                              {errors.items?.[index]?.amount && <p className="text-xs text-rose-500">{errors.items[index]?.amount?.message}</p>}
                            </div>

                            <div className="space-y-2">
                              <Label>Category</Label>
                              <Select 
                                value={watch(`items.${index}.category`) || ""} 
                                onValueChange={(val) => setValue(`items.${index}.category`, val, { shouldValidate: true })}
                              >
                                <SelectTrigger>
                                  <SelectValue placeholder="Select category" />
                                </SelectTrigger>
                                <SelectContent>
                                  {currentCategories.map(cat => (
                                    <SelectItem key={cat} value={cat}>{cat}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                              {errors.items?.[index]?.category && <p className="text-xs text-rose-500">{errors.items[index]?.category?.message}</p>}
                            </div>

                            <div className="space-y-2 md:col-span-2">
                              <Label>Description</Label>
                              <Input placeholder="e.g. Groceries at Walmart" {...register(`items.${index}.description`)} />
                              {errors.items?.[index]?.description && <p className="text-xs text-rose-500">{errors.items[index]?.description?.message}</p>}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <Button type="submit" className="w-full" disabled={isSubmitting}>
                      {isSubmitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
                      Save Transaction
                    </Button>
                  </form>
                </CardContent>
              </Card>

              <div className="md:col-span-4 space-y-4">
                <Card className="bg-primary/5 border-primary/20">
                  <CardHeader>
                    <CardTitle className="text-primary flex items-center text-lg">
                      <Sparkles className="mr-2 h-5 w-5" />
                      Expense Tracker Guide
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4 text-sm">
                    <div>
                      <h4 className="font-semibold mb-1">What is this for?</h4>
                      <p className="text-muted-foreground">
                        Keep track of your daily cash flow. Use it to record expenses (money out) and income (money in).
                      </p>
                    </div>
                    <div>
                      <h4 className="font-semibold mb-1">What can I scan?</h4>
                      <p className="text-muted-foreground mb-1">
                        Scan printed or handwritten receipts to automatically extract amounts, categories, and descriptions. Works with:
                      </p>
                      <ul className="text-muted-foreground space-y-1 list-disc pl-4">
                        <li>Store & Restaurant receipts</li>
                        <li>Fuel & Transport bills</li>
                        <li>Utility bills & general invoices</li>
                      </ul>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader>
                    <CardTitle className="text-lg">Smart Input</CardTitle>
                    <CardDescription>Let AI do the work for you.</CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <Button 
                      variant="outline" 
                      className={cn("w-full h-auto py-4 flex flex-col items-center gap-2", isListening && "border-primary bg-primary/5")}
                      onClick={handleSpeak}
                    >
                      <div className={cn("p-3 rounded-full", isListening ? "bg-primary text-primary-foreground animate-pulse" : "bg-muted")}>
                        <Mic className="h-6 w-6" />
                      </div>
                      <div className="text-center">
                        <p className="font-semibold">{isListening ? 'Listening...' : 'Speak Expense'}</p>
                        <p className="text-xs text-muted-foreground font-normal">"I spent ₹500 on lunch"</p>
                      </div>
                    </Button>

                    <Button 
                      variant="outline" 
                      className="w-full h-auto py-4 flex flex-col items-center gap-2"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <div className="p-3 rounded-full bg-muted">
                        <Receipt className="h-6 w-6" />
                      </div>
                      <div className="text-center">
                        <p className="font-semibold">Scan Receipt</p>
                        <p className="text-xs text-muted-foreground font-normal">Auto-extract details</p>
                      </div>
                    </Button>
                    <input 
                      type="file" 
                      accept="image/*" 
                      className="hidden" 
                      ref={fileInputRef}
                      onChange={handleFileUpload}
                    />
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
