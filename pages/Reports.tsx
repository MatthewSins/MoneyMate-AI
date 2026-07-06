import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, FileText, Printer, FileSpreadsheet, Calendar as CalendarIcon, Filter, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/lib/supabase';
import { format, parseISO, startOfMonth, endOfMonth, isWithinInterval, subMonths, startOfYear } from 'date-fns';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { toast } from 'sonner';

type ReportType = 'monthly' | 'expense' | 'income' | 'invoice' | 'gst' | 'health' | 'savings';
type DateFilter = 'all' | 'this_month' | 'last_month' | 'this_year';

export default function Reports() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [reportType, setReportType] = useState<ReportType>('monthly');
  const [dateFilter, setDateFilter] = useState<DateFilter>('all');
  const [transactions, setTransactions] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [scannedPurchases, setScannedPurchases] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const printRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user]);

  const fetchData = async () => {
    setIsLoading(true);
    try {
      const { data: txData } = await supabase
        .from('transactions')
        .select('*')
        .eq('user_id', user?.id)
        .order('date', { ascending: false });

      const { data: invData } = await supabase
        .from('invoices')
        .select('*')
        .eq('user_id', user?.id)
        .order('date', { ascending: false });

      const { data: purchaseData } = await supabase
        .from('scanned_purchases')
        .select('*')
        .eq('user_id', user?.id)
        .order('date', { ascending: false });

      setTransactions(txData || []);
      setInvoices(invData || []);
      setScannedPurchases(purchaseData || []);
    } catch (error) {
      console.error('Error fetching data:', error);
      toast.error('Failed to load report data');
    } finally {
      setIsLoading(false);
    }
  };

  const filterByDate = (dateStr: string) => {
    if (dateFilter === 'all') return true;
    const date = parseISO(dateStr);
    const now = new Date();
    
    if (dateFilter === 'this_month') {
      return isWithinInterval(date, { start: startOfMonth(now), end: endOfMonth(now) });
    }
    if (dateFilter === 'last_month') {
      const lastMonth = subMonths(now, 1);
      return isWithinInterval(date, { start: startOfMonth(lastMonth), end: endOfMonth(lastMonth) });
    }
    if (dateFilter === 'this_year') {
      return isWithinInterval(date, { start: startOfYear(now), end: now });
    }
    return true;
  };

  const generateReportData = () => {
    const filteredTx = transactions.filter(t => filterByDate(t.date));
    const filteredInv = invoices.filter(i => filterByDate(i.date || i.created_at));

    switch (reportType) {
      case 'monthly': {
        const monthsMap: Record<string, { income: number; expense: number }> = {};
        filteredTx.forEach(t => {
          const month = format(parseISO(t.date), 'MMM yyyy');
          if (!monthsMap[month]) monthsMap[month] = { income: 0, expense: 0 };
          if (t.type === 'income') monthsMap[month].income += Number(t.amount);
          if (t.type === 'expense') monthsMap[month].expense += Number(t.amount);
        });
        return {
          headers: ['Month', 'Income', 'Expenses', 'Profit'],
          rows: Object.entries(monthsMap).map(([month, data]) => [
            month,
            `₹${data.income.toFixed(2)}`,
            `₹${data.expense.toFixed(2)}`,
            `₹${(data.income - data.expense).toFixed(2)}`
          ])
        };
      }
      case 'expense': {
        const expenses = filteredTx.filter(t => t.type === 'expense');
        return {
          headers: ['Date', 'Title', 'Category', 'Amount'],
          rows: expenses.map(t => [
            format(parseISO(t.date), 'MMM dd, yyyy'),
            t.title,
            t.category,
            `₹${Number(t.amount).toFixed(2)}`
          ])
        };
      }
      case 'income': {
        const incomes = filteredTx.filter(t => t.type === 'income');
        return {
          headers: ['Date', 'Title', 'Source/Category', 'Amount'],
          rows: incomes.map(t => [
            format(parseISO(t.date), 'MMM dd, yyyy'),
            t.title,
            t.category,
            `₹${Number(t.amount).toFixed(2)}`
          ])
        };
      }
      case 'invoice': {
        return {
          headers: ['Date', 'Invoice #', 'Customer/Vendor', 'Status', 'Total'],
          rows: filteredInv.map(i => [
            format(parseISO(i.date || i.created_at), 'MMM dd, yyyy'),
            i.invoice_number || '-',
            i.client_name || '-',
            i.status,
            `₹${Number(i.total_amount).toFixed(2)}`
          ])
        };
      }
      case 'gst': {
        const monthsMap: Record<string, { collected: number; paid: number }> = {};
        
        const filteredPurchases = scannedPurchases.filter(p => filterByDate(p.date || p.created_at));

        filteredInv.forEach(i => {
          if (i.status === 'draft') return;
          const month = format(parseISO(i.date || i.created_at), 'MMM yyyy');
          if (!monthsMap[month]) monthsMap[month] = { collected: 0, paid: 0 };
          const gst = Number(i.total_cgst || 0) + Number(i.total_sgst || 0) + Number(i.total_igst || 0);
          monthsMap[month].collected += gst;
        });

        filteredPurchases.forEach(p => {
          const month = format(parseISO(p.date || p.created_at), 'MMM yyyy');
          if (!monthsMap[month]) monthsMap[month] = { collected: 0, paid: 0 };
          const gst = Number(p.total_cgst || 0) + Number(p.total_sgst || 0) + Number(p.total_igst || 0);
          monthsMap[month].paid += gst;
        });

        return {
          headers: ['Period', 'GST Collected', 'GST Paid', 'Net GST Payable'],
          rows: Object.entries(monthsMap).map(([month, data]) => [
            month,
            `₹${data.collected.toFixed(2)}`,
            `₹${data.paid.toFixed(2)}`,
            `₹${(data.collected - data.paid).toFixed(2)}`
          ])
        };
      }
      case 'health': {
        let totalIncome = 0;
        let totalExpense = 0;
        filteredTx.forEach(t => {
          if (t.type === 'income') totalIncome += Number(t.amount);
          if (t.type === 'expense') totalExpense += Number(t.amount);
        });
        const profit = totalIncome - totalExpense;
        const profitMargin = totalIncome > 0 ? (profit / totalIncome) * 100 : 0;
        const operatingRatio = totalIncome > 0 ? (totalExpense / totalIncome) * 100 : 0;
        
        return {
          headers: ['Metric', 'Value', 'Status'],
          rows: [
            ['Total Revenue', `₹${totalIncome.toFixed(2)}`, totalIncome > 0 ? 'Good' : 'Needs Attention'],
            ['Total Expenses', `₹${totalExpense.toFixed(2)}`, '-'],
            ['Net Profit', `₹${profit.toFixed(2)}`, profit > 0 ? 'Profitable' : 'Loss'],
            ['Profit Margin', `${profitMargin.toFixed(1)}%`, profitMargin > 15 ? 'Healthy' : 'Low'],
            ['Operating Ratio', `${operatingRatio.toFixed(1)}%`, operatingRatio < 80 ? 'Efficient' : 'High Expenses']
          ]
        };
      }
      case 'savings': {
        const monthsMap: Record<string, { income: number; expense: number }> = {};
        filteredTx.forEach(t => {
          const month = format(parseISO(t.date), 'MMM yyyy');
          if (!monthsMap[month]) monthsMap[month] = { income: 0, expense: 0 };
          if (t.type === 'income') monthsMap[month].income += Number(t.amount);
          if (t.type === 'expense') monthsMap[month].expense += Number(t.amount);
        });
        return {
          headers: ['Month', 'Income', 'Saved Amount', 'Savings Rate'],
          rows: Object.entries(monthsMap).map(([month, data]) => {
            const saved = data.income - data.expense;
            const rate = data.income > 0 ? (saved / data.income) * 100 : 0;
            return [
              month,
              `₹${data.income.toFixed(2)}`,
              `₹${saved.toFixed(2)}`,
              `${rate.toFixed(1)}%`
            ];
          })
        };
      }
      default:
        return { headers: [], rows: [] };
    }
  };

  const handleExportExcel = () => {
    const data = generateReportData();
    if (data.rows.length === 0) {
      toast.error('No data to export');
      return;
    }
    const ws = XLSX.utils.aoa_to_sheet([data.headers, ...data.rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Report');
    XLSX.writeFile(wb, `${reportType}-report.xlsx`);
    toast.success('Excel downloaded');
  };

  const handleExportPDF = () => {
    const data = generateReportData();
    if (data.rows.length === 0) {
      toast.error('No data to export');
      return;
    }
    const doc = new jsPDF();
    doc.text(`${reportType.toUpperCase()} REPORT`, 14, 15);
    doc.setFontSize(10);
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 22);
    
    autoTable(doc, {
      head: [data.headers],
      body: data.rows,
      startY: 30,
      styles: { fontSize: 9 },
      headStyles: { fillColor: [15, 23, 42] }
    });
    
    doc.save(`${reportType}-report.pdf`);
    toast.success('PDF downloaded');
  };

  const handleExportGSTJSON = () => {
    const filteredPurchases = scannedPurchases.filter(p => filterByDate(p.date || p.created_at));
    const filteredSales = invoices.filter(i => filterByDate(i.date || i.created_at) && i.status !== 'draft');

    const gstData = {
      gstin: "USER_GSTIN", // In a real app this would come from user profile
      fp: dateFilter === 'this_month' ? format(new Date(), 'MMyyyy') : "", 
      gt: 0,
      cur_gt: 0,
      b2b: filteredSales.map(sale => ({
        ctin: sale.customer_gstin || "UNKNOWN",
        inv: [{
          inum: sale.invoice_number,
          idt: sale.date ? format(parseISO(sale.date), 'dd-MM-yyyy') : "",
          val: sale.total_amount,
          pos: "29", 
          rchrg: "N",
          inv_typ: "R",
          itms: sale.items?.map((item: any) => ({
            num: 1,
            itm_det: {
              txval: item.amount,
              rt: 18, 
              camt: (item.amount * 0.09) || 0,
              samt: (item.amount * 0.09) || 0,
              iamt: 0,
              csamt: 0
            }
          })) || []
        }]
      })),
      inward_supplies: filteredPurchases.map(purchase => ({
        ctin: purchase.vendor_gstin || "UNKNOWN",
        inv: [{
          inum: purchase.invoice_number,
          idt: purchase.date ? format(parseISO(purchase.date), 'dd-MM-yyyy') : "",
          val: purchase.total_amount,
          pos: "29",
          rchrg: "N",
          inv_typ: "R",
          itms: purchase.items?.map((item: any) => ({
            num: 1,
            itm_det: {
              txval: item.amount || 0,
              rt: 18,
              camt: (item.amount * 0.09) || 0,
              samt: (item.amount * 0.09) || 0,
              iamt: 0,
              csamt: 0
            }
          })) || []
        }]
      }))
    };

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(gstData, null, 2));
    const downloadAnchorNode = document.createElement('a');
    downloadAnchorNode.setAttribute("href", dataStr);
    downloadAnchorNode.setAttribute("download", `GST_Return_${dateFilter}.json`);
    document.body.appendChild(downloadAnchorNode);
    downloadAnchorNode.click();
    downloadAnchorNode.remove();
    toast.success('GST JSON exported successfully!');
  };

  const handlePrint = () => {
    window.print();
  };

  const reportData = generateReportData();

  return (
    <div className="min-h-screen bg-muted/20 pb-20 print:bg-white print:pb-0">
      <header className="bg-background border-b px-4 py-3 flex items-center justify-between sticky top-0 z-20 print:hidden">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" onClick={() => navigate('/home')}>
            <ArrowLeft className="h-5 w-5" />
          </Button>
          <div className="flex items-center gap-2">
            <div className="bg-blue-500/10 p-1.5 rounded-full">
              <FileText className="h-5 w-5 text-blue-500" />
            </div>
            <h1 className="font-semibold text-lg">Reports & Exports</h1>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 md:p-6 print:p-0 print:max-w-none">
        <div className="flex flex-col md:flex-row gap-4 items-start md:items-center justify-between mb-8 print:hidden">
          <div className="flex flex-col md:flex-row gap-4 w-full md:w-auto">
            <div className="flex items-center gap-2 bg-background border rounded-md p-1">
              <Filter className="h-4 w-4 ml-2 text-muted-foreground" />
              <Select value={reportType} onValueChange={(v: ReportType) => setReportType(v)}>
                <SelectTrigger className="border-0 shadow-none focus:ring-0 bg-transparent w-[180px]">
                  <SelectValue placeholder="Select Report Type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly Summary</SelectItem>
                  <SelectItem value="expense">Expense Report</SelectItem>
                  <SelectItem value="income">Income Report</SelectItem>
                  <SelectItem value="invoice">Invoice Report</SelectItem>
                  <SelectItem value="gst">GST Summary</SelectItem>
                  <SelectItem value="health">Business Health</SelectItem>
                  <SelectItem value="savings">Savings Report</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center gap-2 bg-background border rounded-md p-1">
              <CalendarIcon className="h-4 w-4 ml-2 text-muted-foreground" />
              <Select value={dateFilter} onValueChange={(v: DateFilter) => setDateFilter(v)}>
                <SelectTrigger className="border-0 shadow-none focus:ring-0 bg-transparent w-[140px]">
                  <SelectValue placeholder="Date Range" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Time</SelectItem>
                  <SelectItem value="this_month">This Month</SelectItem>
                  <SelectItem value="last_month">Last Month</SelectItem>
                  <SelectItem value="this_year">This Year</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="flex items-center gap-2 w-full md:w-auto justify-end">
            <Button variant="outline" size="sm" onClick={handlePrint} className="flex-1 md:flex-none">
              <Printer className="mr-2 h-4 w-4" /> Print
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportPDF} className="flex-1 md:flex-none">
              <Download className="mr-2 h-4 w-4" /> PDF
            </Button>
            <Button variant="default" size="sm" onClick={handleExportExcel} className="flex-1 md:flex-none bg-emerald-600 hover:bg-emerald-700">
              <FileSpreadsheet className="mr-2 h-4 w-4" /> Excel
            </Button>
            {reportType === 'gst' && (
              <Button variant="default" size="sm" onClick={handleExportGSTJSON} className="flex-1 md:flex-none bg-blue-600 hover:bg-blue-700">
                <Download className="mr-2 h-4 w-4" /> Govt JSON
              </Button>
            )}
          </div>
        </div>

        <Card className="print:shadow-none print:border-none" ref={printRef}>
          <CardHeader className="border-b bg-muted/30 print:bg-white print:border-b-2">
            <CardTitle className="text-xl capitalize flex items-center justify-between">
              <span>{reportType.replace('_', ' ')} Report</span>
              <span className="text-sm font-normal text-muted-foreground hidden print:inline">
                Generated: {new Date().toLocaleDateString()}
              </span>
            </CardTitle>
            <CardDescription>
              {dateFilter === 'all' ? 'Showing all available data' : `Filtered by: ${dateFilter.replace('_', ' ')}`}
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {isLoading ? (
              <div className="p-12 flex justify-center">
                <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
              </div>
            ) : reportData.rows.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                <FileText className="h-10 w-10 mx-auto mb-3 opacity-20" />
                <p>No data found for the selected criteria.</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-muted-foreground uppercase bg-muted/50 print:bg-white border-b">
                    <tr>
                      {reportData.headers.map((header, i) => (
                        <th key={i} className="px-6 py-4 font-semibold">{header}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {reportData.rows.map((row, i) => (
                      <tr key={i} className="bg-white border-b print:border-b last:border-0 hover:bg-muted/20">
                        {row.map((cell, j) => (
                          <td key={j} className="px-6 py-4 font-medium text-foreground">
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </CardContent>
        </Card>
      </main>
    </div>
  );
}
