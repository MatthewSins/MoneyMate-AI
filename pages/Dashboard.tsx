import React, { useState, useEffect } from 'react';
import { Sidebar } from '@/components/dashboard/Sidebar';
import { Header } from '@/components/dashboard/Header';
import { CommandPalette } from '@/components/dashboard/CommandPalette';
import { 
  Card, 
  CardContent, 
  CardDescription, 
  CardHeader, 
  CardTitle 
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { 
  TrendingDown, Activity,
  IndianRupee,
  Receipt,
  Loader2
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { format } from 'date-fns';
import { motion } from 'motion/react';
import { toast } from 'sonner';

export default function Dashboard() {
  const [commandOpen, setCommandOpen] = useState(false);
  const { user } = useAuth();
  
  const [isLoading, setIsLoading] = useState(true);
  const [stats, setStats] = useState({
    income: 0,
    expenses: 0,
    invoices: 0,
    recentActivity: [] as any[]
  });

  useEffect(() => {
    if (user) {
      fetchDashboardData();
    }
  }, [user]);

  const fetchDashboardData = async () => {
    setIsLoading(true);
    try {
      // Fetch recent transactions
      const { data: transactions, error: txError } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', user?.id)
        .order('date', { ascending: false });
        
      if (txError) throw txError;
        
      // Fetch recent invoices
      const { data: invoices, error: invError } = await supabase
        .from('invoices')
        .select('*')
        .eq('user_id', user?.id)
        .order('date', { ascending: false });

      if (invError) throw invError;

      let income = 0;
      let expenses = 0;
      
      transactions?.forEach(t => {
        if (t.type === 'income') income += Number(t.amount);
        if (t.type === 'expense') expenses += Number(t.amount);
      });
      
      let invoiceTotal = 0;
      invoices?.forEach(i => {
        invoiceTotal += Number(i.total_amount);
      });

      // Mix and sort recent activity
      const activity = [
        ...(transactions || []).map(t => ({ ...t, activityType: 'transaction' })),
        ...(invoices || []).map(i => ({ ...i, activityType: 'invoice' }))
      ].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 5);

      setStats({
        income,
        expenses,
        invoices: invoiceTotal,
        recentActivity: activity
      });
    } catch (error) {
      console.error('Error fetching dashboard data:', error);
      toast.error('Failed to load dashboard data');
    } finally {
      setIsLoading(false);
    }
  };

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1
      }
    }
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: { opacity: 1, y: 0 }
  };

  return (
    <div className="flex min-h-screen w-full flex-col bg-muted/20">
      <div className="flex h-screen overflow-hidden">
        <aside className="hidden md:block w-72 shrink-0 border-r">
          <Sidebar />
        </aside>
        
        <div className="flex flex-1 flex-col overflow-hidden">
          <Header onSearchClick={() => setCommandOpen(true)} />
          
          <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
            <div className="mx-auto max-w-6xl space-y-6">
              
              <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                <div>
                  <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
                  <p className="text-muted-foreground">
                    Here's an overview of your account activity.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline">Download Report</Button>
                  <Button>Create New</Button>
                </div>
              </div>
              
              {isLoading ? (
                <div className="h-64 flex items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
                </div>
              ) : (
                <motion.div 
                  className="space-y-6"
                  variants={containerVariants}
                  initial="hidden"
                  animate="visible"
                >
                  <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    <motion.div variants={itemVariants}>
                      <Card className="overflow-hidden relative group">
                        <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                          <CardTitle className="text-sm font-medium">Total Income</CardTitle>
                          <IndianRupee className="h-4 w-4 text-emerald-500" />
                        </CardHeader>
                        <CardContent>
                          <div className="text-2xl font-bold">₹{stats.income.toFixed(2)}</div>
                          <p className="text-xs text-muted-foreground mt-1">
                            Based on logged transactions
                          </p>
                        </CardContent>
                      </Card>
                    </motion.div>
                    
                    <motion.div variants={itemVariants}>
                      <Card className="overflow-hidden relative group">
                        <div className="absolute inset-0 bg-gradient-to-br from-rose-500/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                          <CardTitle className="text-sm font-medium">Total Expenses</CardTitle>
                          <TrendingDown className="h-4 w-4 text-rose-500" />
                        </CardHeader>
                        <CardContent>
                          <div className="text-2xl font-bold">₹{stats.expenses.toFixed(2)}</div>
                          <p className="text-xs text-muted-foreground mt-1">
                            Based on logged transactions
                          </p>
                        </CardContent>
                      </Card>
                    </motion.div>
                    
                    <motion.div variants={itemVariants}>
                      <Card className="overflow-hidden relative group">
                        <div className="absolute inset-0 bg-gradient-to-br from-blue-500/10 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                          <CardTitle className="text-sm font-medium">Total Invoiced</CardTitle>
                          <Receipt className="h-4 w-4 text-blue-500" />
                        </CardHeader>
                        <CardContent>
                          <div className="text-2xl font-bold">₹{stats.invoices.toFixed(2)}</div>
                          <p className="text-xs text-muted-foreground mt-1">
                            Total from all invoices
                          </p>
                        </CardContent>
                      </Card>
                    </motion.div>
                  </div>

                  <motion.div variants={itemVariants} className="grid gap-4 md:grid-cols-2 lg:grid-cols-7">
                    <Card className="lg:col-span-7">
                      <CardHeader>
                        <CardTitle>Recent Activity</CardTitle>
                        <CardDescription>Your latest transactions and invoices.</CardDescription>
                      </CardHeader>
                      <CardContent>
                        <div className="space-y-4">
                          {stats.recentActivity.length === 0 ? (
                            <div className="text-center py-8 text-muted-foreground text-sm flex flex-col items-center gap-2">
                              <Activity className="h-8 w-8 opacity-20" />
                              <p>No recent activity found. Add some transactions or invoices.</p>
                            </div>
                          ) : (
                            stats.recentActivity.map((item, index) => (
                              <motion.div 
                                initial={{ opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.1 * index }}
                                key={index} 
                                className="flex items-center justify-between py-3 border-b last:border-0 hover:bg-muted/30 -mx-4 px-4 transition-colors rounded-sm"
                              >
                                <div className="flex flex-col">
                                  <span className="text-sm font-medium">
                                    {item.activityType === 'transaction' ? item.description || item.category : `Invoice #${item.invoice_number}`}
                                  </span>
                                  <span className="text-xs text-muted-foreground">
                                    {format(new Date(item.date), 'MMM dd, yyyy')} • {item.activityType === 'transaction' ? item.category : item.customer_name}
                                  </span>
                                </div>
                                <div className={`font-medium ${item.activityType === 'transaction' && item.type === 'expense' ? 'text-rose-500' : 'text-emerald-500'}`}>
                                  {item.activityType === 'transaction' && item.type === 'expense' ? '-' : '+'}₹{Number(item.total_amount || item.amount).toFixed(2)}
                                </div>
                              </motion.div>
                            ))
                          )}
                        </div>
                      </CardContent>
                    </Card>
                  </motion.div>
                </motion.div>
              )}
            </div>
          </main>
        </div>
      </div>
      
      <CommandPalette open={commandOpen} setOpen={setCommandOpen} />
    </div>
  );
}
