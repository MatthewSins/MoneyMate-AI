CREATE TABLE IF NOT EXISTS public.scanned_purchases (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
    invoice_number TEXT,
    date TIMESTAMP WITH TIME ZONE,
    vendor_name TEXT,
    vendor_gstin TEXT,
    customer_name TEXT,
    customer_gstin TEXT,
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    total_cgst NUMERIC DEFAULT 0,
    total_sgst NUMERIC DEFAULT 0,
    total_igst NUMERIC DEFAULT 0,
    total_amount NUMERIC DEFAULT 0,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

ALTER TABLE public.scanned_purchases ENABLE ROW LEVEL SECURITY;
GRANT ALL ON TABLE public.scanned_purchases TO anon, authenticated, service_role;

DROP POLICY IF EXISTS "Users can view their own scanned_purchases" ON public.scanned_purchases;
CREATE POLICY "Users can view their own scanned_purchases"
ON public.scanned_purchases FOR SELECT
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can insert their own scanned_purchases" ON public.scanned_purchases;
CREATE POLICY "Users can insert their own scanned_purchases"
ON public.scanned_purchases FOR INSERT
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own scanned_purchases" ON public.scanned_purchases;
CREATE POLICY "Users can update their own scanned_purchases"
ON public.scanned_purchases FOR UPDATE
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own scanned_purchases" ON public.scanned_purchases;
CREATE POLICY "Users can delete their own scanned_purchases"
ON public.scanned_purchases FOR DELETE
USING (auth.uid() = user_id);

-- Reload PostgREST schema cache
NOTIFY pgrst, 'reload schema';
