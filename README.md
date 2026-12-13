# DigiFlow Inventory Management System

**Brand:** DigiFlow Solutions  
**Tagline:** Smart Inventory. Better Business Control.  
**Notice:** `PORTFOLIO DEMO – SAMPLE DATA ONLY`

A full-featured, bilingual (**English & தமிழ்**) Inventory, Stock Ledger, Purchasing, Sales Billing, Expense, and Financial Reporting web application built for retail shops, wholesale distributors, and SMEs.

## Key Capabilities

- **Executive Dashboard:** 9 live KPIs, 5 interactive Recharts visualizations (Sales vs Purchases, Monthly Sales, Monthly Purchases, Stock Value by Category, Top Selling Products), Low Stock & Out of Stock alerts, and recent stock movements.
- **Product & Category Management:** 50 seeded Sri Lankan FMCG/wholesale products across 8 categories, SKU uniqueness checks, auto-generated product codes, non-negative stock enforcement, and category reassignment protection before deletion.
- **Suppliers & Customers:** 10 suppliers and 20 customers (Retail, Wholesale, Regular Customer), purchase/sales history views, and walk-in customer billing.
- **Purchase & Sales Engines:** Multi-line orders, draft/received/finalized/cancelled workflows, idempotent stock updates (never doubles stock on edit/reopen), differential quantity reconciliation, insufficient-stock blocking, and A4 printable Sales & Purchase Invoices.
- **Weighted Average Cost (WAC) Valuation & Stock Ledger:** Auditable stock movement ledger (`Opening Stock`, `Purchase Receipt`, `Sale Issue`, `Stock Adjustment`, reversals) and Stock Adjustments (Increase, Decrease, Damaged, Expired, Opening Stock, Correction).
- **13 Business Reports & CSV Export:** Daily/Monthly Sales, Purchases, Stock Summary & Valuation, Low/Out of Stock, Product/Category Sales, Supplier Purchases, Stock Movements, Expenses, and Business Performance Summary using recorded COGS (`Gross Profit = Sales Revenue − Recorded COGS`).
- **Dual Persistence Architecture:** Runs immediately in `LocalStorage` demo mode with zero setup, and automatically supports Supabase when `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are configured.

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Netlify Deployment

This repository includes `netlify.toml` and `public/_redirects`:

- **Build Command:** `npm run build`
- **Publish Directory:** `dist`
- **SPA Redirect:** `/* -> /index.html (200)`

### Optional Supabase Cloud Setup

1. Create a Supabase project and run `supabase/schema.sql` in the SQL Editor (enables Row Level Security).
2. Add the following public environment variables in Netlify (Site Settings → Environment Variables):
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. **Security:** Never place your Supabase `service_role` key in frontend environment variables or source code.
