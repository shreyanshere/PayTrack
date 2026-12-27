# PayTrack — Unified Multi-App Payment, Stocks & Loan Tracker

**Live Demo:** https://shreyanshere.github.io/PayTrack/

A modern, responsive personal finance web app with a **Liquid Glass** UI (Light & Dark mode) that brings fragmented payments across **YONO SBI, Paytm, PhonePe, GPay, WhatsApp Pay, FamPay, CRED, and Stock/SIP apps** into one concise monthly statement.

## Key Features
- **Unified Monthly Statement**:
  - View **Total Spent**, **Total Received**, and **Net Monthly Flow** in one place.
  - **One-App-at-a-Time Filter**: Switch between `All Apps` or inspect any individual app (`YONO SBI`, `Paytm`, `PhonePe`, `GPay`, `WhatsApp Pay`, `FamPay`, `Stocks / SIP`, `CRED`, `Manual`) + filter by category and export CSV.
  - **Smart Importer (`+ Add / Import`)**: Manual entry, **Paste Bank/UPI SMS or Email alerts**, and **Bank Statement CSV** upload with automatic header detection, word-boundary app/category detection, and smart deduplication.
  - **Monthly Payment Reminders**: Track recurring bills like Rent or Wi-Fi with due countdowns and one-click **Mark Paid** (auto-logged into Statement, and automatically undone if the logged payment is deleted).
  - **Color-Coded Spend Calendar (`📅`)**: Monthly heatmap (Green / Amber / Red) showing daily spend and all transactions for any selected date.
- **Stocks & SIPs**:
  - Track **Total Invested**, **Current Value**, and **Total Gain / Loss**.
  - **Investing Apps ON/OFF Switches** (`Zerodha`, `Groww`, `AngelOne`, `YONO SBI`, plus **+ Add Investing App**) with per-app P&L.
- **Loans & Debt + Money Lent**:
  - Separate tabs for money **you borrowed** and money **you lent**, with **Weekly Reminders**, a **`Record`** modal for partial repayments (`- ₹`) or additions (`+ ₹`) with overpayment protection, running **Case History**, and automatic case closure at `₹0`.
- **Settings & Privacy**:
  - **Data Sources ON/OFF** toggles (`SMS`, `Emails`, `Bank CSV`, `Manual Entries`).
  - **4-Digit Security PIN** (SHA-256 hashed in `localStorage`) protecting **Restore Demo** and **Clear All Data**.
  - **Dark Mode** + low-end/no-GPU performance optimizations.

## Tech Stack
- **Frontend**: HTML5, CSS3 (Liquid Glass + GPU-composited animations), Vanilla JavaScript
- **Storage**: Browser `localStorage` (offline-ready, zero backend setup required; optional PostgreSQL schema included in `supabase/schema.sql`)
- **Zero Build Step**: Serve locally or deploy directly to GitHub Pages / Netlify / Vercel.
