# PayTrack — Unified Multi-App Payment, Stocks & Loan Tracker

A modern, responsive personal finance web app with a **Liquid Glass** UI (Light & Dark mode) that brings fragmented payments across **YONO SBI, Paytm, PhonePe, GPay, WhatsApp Pay, FamPay, and Stock/SIP apps** into one concise monthly statement.

## Key Features
- **Unified Monthly Statement**:
  - View **Total Spent**, **Total Received**, and **Net Monthly Flow** in one place.
  - **One-Click App Filter**: Switch between `All Apps` or inspect individual apps (`YONO SBI`, `Paytm`, `PhonePe`, `GPay`, `WhatsApp Pay`, `FamPay`, `Stocks / SIP`, `Manual`) + filter by category and export CSV.
  - **Smart Importer (`+ Add / Import`)**: Manual entry, **Paste Bank/UPI SMS or Email alerts**, and **Bank Statement CSV** upload with automatic app detection, categorization, and UTR deduplication.
  - **Monthly Payment Reminders**: Track recurring bills like Rent or Wi-Fi with due countdowns and one-click **Mark Paid** (auto-logged into Statement).
  - **Color-Coded Spend Calendar (`📅`)**: Monthly heatmap (Green / Amber / Red) showing daily spend and all transactions for any selected date.
- **Stocks & SIPs**:
  - Track **Total Invested**, **Current Value**, and **Total Gain / Loss**.
  - **Investing Apps ON/OFF Switches** (`Zerodha`, `Groww`, `AngelOne`, `YONO SBI`, plus **+ Add Investing App**) with per-app P&L.
- **Loans & Debt + Money Lent**:
  - Separate tabs for money **you borrowed** and money **you lent**, with **Weekly Reminders**, a **`Record`** modal for partial repayments (`- ₹`) or additions (`+ ₹`), running **Case History**, and automatic case closure at `₹0`.
- **Settings & Privacy**:
  - **Data Sources ON/OFF** toggles (`SMS`, `Emails`, `Bank CSV`, `Manual Entries`).
  - **4-Digit Security PIN** protecting **Restore Demo** and **Clear All Data**.
  - **Dark Mode** + optional **Supabase** cloud sync (`supabase/schema.sql`).

## Tech Stack
- **Frontend**: HTML5, CSS3 (Liquid Glass + GPU-composited animations, low-end device optimized), Vanilla JavaScript
- **Backend / Sync (Optional)**: Supabase (PostgreSQL + Row-Level Security in `supabase/schema.sql`)
- **Zero Build Step**: Open `index.html` over any static server or deploy directly to Netlify / GitHub Pages / Vercel.

## Quick Setup
1. Clone or download this repository.
2. Serve locally (e.g. VS Code Live Server) or deploy the folder to **Netlify / GitHub Pages**.
3. *(Optional)* Create a project at [supabase.com](https://supabase.com), run `supabase/schema.sql` in the SQL Editor, and add your URL & Anon Key in **Settings → Supabase Cloud Sync** (or `js/config.js`).
