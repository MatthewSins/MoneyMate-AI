import React from 'react';
import { motion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { 
  Camera, 
  FileText, 
  TrendingDown, 
  BarChart3, 
  Upload, 
  MessageSquare,
  Sparkles,
  Lightbulb,
  FileSpreadsheet
} from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import { useAuth } from '@/contexts/AuthContext';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { 
  DropdownMenu, 
  DropdownMenuContent, 
  DropdownMenuItem, 
  DropdownMenuLabel, 
  DropdownMenuSeparator, 
  DropdownMenuTrigger 
} from '@/components/ui/dropdown-menu';
import { supabase } from '@/lib/supabase';

const actions = [
  {
    title: 'Dashboard',
    icon: BarChart3,
    color: 'text-violet-500',
    bgColor: 'bg-violet-500/10',
    path: '/dashboard',
  },
  {
    title: 'Track Expense',
    icon: TrendingDown,
    color: 'text-rose-500',
    bgColor: 'bg-rose-500/10',
    path: '/tracker',
  },
  {
    title: 'Scan Purchase Invoice',
    icon: Camera,
    color: 'text-blue-500',
    bgColor: 'bg-blue-500/10',
    path: '/scanner',
  },
  {
    title: 'Create Sales Invoice',
    icon: FileText,
    color: 'text-emerald-500',
    bgColor: 'bg-emerald-500/10',
    path: '/invoice',
  },
  {
    title: 'GST & Reports',
    icon: FileSpreadsheet,
    color: 'text-cyan-500',
    bgColor: 'bg-cyan-500/10',
    path: '/reports',
  },
  {
    title: 'AI Assistant',
    icon: MessageSquare,
    color: 'text-primary',
    bgColor: 'bg-primary/10',
    path: '/coach',
  }
];

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.1
    }
  }
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  show: { opacity: 1, y: 0, transition: { type: 'spring' as const, stiffness: 300, damping: 24 } }
};

export default function AIHome() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    navigate('/login');
  };

  return (
    <div className="min-h-screen bg-background relative overflow-hidden flex flex-col">
      {/* Background decorations */}
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
        <div className="absolute -top-[20%] -left-[10%] w-[50%] h-[50%] rounded-full bg-primary/5 blur-[120px]" />
        <div className="absolute top-[60%] -right-[10%] w-[40%] h-[60%] rounded-full bg-blue-500/5 blur-[120px]" />
      </div>

      {/* Header */}
      <header className="flex items-center justify-between p-6">
        <div className="flex items-center gap-2">
          <div className="h-8 w-8 rounded-full bg-primary flex items-center justify-center">
            <Sparkles className="h-4 w-4 text-primary-foreground" />
          </div>
          <span className="font-bold text-xl tracking-tight">MoneyMate AI</span>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <DropdownMenu>
            <DropdownMenuTrigger className={cn(buttonVariants({ variant: "ghost", size: "icon" }), "rounded-full h-10 w-10 border shadow-sm")}>
              <Avatar className="h-10 w-10">
                <AvatarImage src={`https://api.dicebear.com/7.x/notionists/svg?seed=${user?.email || 'User'}`} alt="Avatar" />
                <AvatarFallback>{user?.user_metadata?.full_name?.charAt(0) || 'U'}</AvatarFallback>
              </Avatar>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="font-normal">
                <div className="flex flex-col space-y-1">
                  <p className="text-sm font-medium leading-none">{user?.user_metadata?.full_name || 'User'}</p>
                  <p className="text-xs leading-none text-muted-foreground">
                    {user?.email || 'user@example.com'}
                  </p>
                </div>
              </DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate('/profile')}>
                Profile
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/dashboard')}>
                Dashboard
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={handleSignOut} className="text-red-600 focus:bg-red-50 focus:text-red-600 dark:focus:bg-red-950">
                Log out
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 lg:px-8 pb-20">
        <div className="w-full max-w-4xl flex flex-col items-center text-center space-y-12">
          
          {/* Greeting */}
          <motion.div 
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
            className="space-y-4"
          >
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-primary/10 text-primary mb-2 text-sm font-medium">
              <Sparkles className="h-4 w-4" />
              <span>AI Assistant Ready</span>
            </div>
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight">
              Hi, I'm <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary to-blue-600">MoneyMate AI.</span>
            </h1>
            <p className="text-xl md:text-2xl text-muted-foreground font-medium">
              What would you like to do today?
            </p>
          </motion.div>

          {/* Action Grid */}
          <motion.div 
            variants={containerVariants}
            initial="hidden"
            animate="show"
            className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6 w-full"
          >
            {actions.map((action, index) => (
              <motion.div key={index} variants={itemVariants}>
                <Card 
                  className="group relative overflow-hidden border-muted/60 bg-background/50 backdrop-blur-sm hover:border-primary/30 hover:shadow-lg transition-all duration-300 cursor-pointer h-full"
                  onClick={() => navigate(action.path)}
                >
                  <CardContent className="p-6 md:p-8 flex flex-col items-center justify-center text-center space-y-4 h-full">
                    <div className={`p-4 rounded-2xl ${action.bgColor} group-hover:scale-110 transition-transform duration-300`}>
                      <action.icon className={`h-8 w-8 ${action.color}`} />
                    </div>
                    <span className="font-semibold text-base md:text-lg tracking-tight">
                      {action.title}
                    </span>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </motion.div>
          
        </div>
      </main>
    </div>
  );
}
