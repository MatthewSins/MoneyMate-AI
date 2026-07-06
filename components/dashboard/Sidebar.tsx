import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { buttonVariants } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { 
  LayoutDashboard, 
  TrendingDown,
  FileText,
  Camera,
  MessageSquare,
  Lightbulb,
  FileSpreadsheet,
  Home,
  Sparkles
} from 'lucide-react';

const sidebarItems = [
  { name: 'AI Home', icon: Home, path: '/home' },
  { name: 'Dashboard', icon: LayoutDashboard, path: '/dashboard' },
  { name: 'Track Expense', icon: TrendingDown, path: '/tracker' },
  { name: 'Create Sales Invoice', icon: FileText, path: '/invoice' },
  { name: 'Scan Purchase Invoice', icon: Camera, path: '/scanner' },
  { name: 'GST & Reports', icon: FileSpreadsheet, path: '/reports' },
  { name: 'AI Assistant', icon: MessageSquare, path: '/coach' },
];

export function Sidebar({ className }: { className?: string }) {
  const location = useLocation();

  return (
    <div className={cn("pb-12 h-full flex flex-col border-r bg-card", className)}>
      <div className="space-y-4 py-4 h-full flex flex-col">
        <div className="px-6 py-2">
          <Link to="/home" className="flex items-center gap-2 font-bold text-xl tracking-tight">
            <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center">
              <Sparkles className="h-4 w-4 text-primary-foreground" />
            </div>
            <span>MoneyMate AI</span>
          </Link>
        </div>
        
        <ScrollArea className="flex-1 px-3">
          <div className="space-y-1 p-2">
            {sidebarItems.map((item) => (
              <Link
                key={item.name}
                to={item.path}
                className={cn(
                  buttonVariants({ variant: location.pathname === item.path ? "secondary" : "ghost" }),
                  "w-full justify-start font-medium",
                  location.pathname === item.path ? "bg-secondary" : "hover:bg-muted"
                )}
              >
                <item.icon className="mr-3 h-5 w-5" />
                {item.name}
              </Link>
            ))}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
