/**
 * Smart Statement & UPI SMS Importer
 * Parses Bank CSV statements (YONO SBI, HDFC, ICICI, etc.) and pasted UPI/Bank SMS alerts,
 * auto-detecting Source App, Category, Payment Method, and Reference/UTR.
 */
window.StatementImporter = (() => {
  function detectSourceApp(text) {
    const s = String(text || '').toLowerCase();
    if (s.includes('@paytm') || /\bpaytm\b/.test(s)) return 'Paytm';
    if (/\bwhatsapp\b/.test(s) || s.includes('@waicici') || s.includes('@wahdfc') || s.includes('@wasbi')) return 'WhatsApp Pay';
    if (/\bfampay\b/.test(s) || s.includes('@fam') || /\bfamx\b/.test(s)) return 'FamPay';
    if (/\b(zerodha|groww|iccl|mutual fund|sip|upstox|nse)\b/.test(s)) return 'Zerodha / Groww';
    if (/\bphonepe\b/.test(s) || s.includes('@ybl') || s.includes('@ibl') || s.includes('@axl')) return 'PhonePe';
    if (/\bgpay\b/.test(s) || s.includes('google pay') || s.includes('@okaxis') || s.includes('@okicici') || s.includes('@okhdfc') || s.includes('@oksbi')) return 'GPay';
    if (/\b(cred|dreamplug)\b/.test(s)) return 'CRED';
    if (/\b(yono|sbi|neft|imps|rtgs)\b/.test(s)) return 'YONO SBI';
    return 'YONO SBI';
  }

  function detectCategory(text, type) {
    const s = String(text || '').toLowerCase();
    if (type === 'income') {
      if (/\b(salary|payroll)\b/.test(s)) return 'Salary';
      if (/\b(dividend|interest)\b/.test(s)) return 'Dividends & Returns';
      if (/\b(freelance|consulting)\b/.test(s)) return 'Freelance';
      return 'Other';
    }
    if (/\b(swiggy|zomato|blinkit|zepto|cafe|coffee|starbucks|restaurant|food|chai|pizza|burger|dining)\b/.test(s)) return 'Food & Dining';
    if (/\b(sip|zerodha|groww|iccl|mutual fund|nifty|stock|demat|nps)\b/.test(s)) return 'Investments & SIP';
    if (/\b(amazon|flipkart|myntra|ajio|nykaa|shopping|mall|dmart|mart|store)\b/.test(s)) return 'Shopping';
    if (/\b(electricity|jio|airtel|vodafone|broadband|wifi|fiber|gas|water|recharge|bill|rent)\b/.test(s)) return 'Bills & Utilities';
    if (/\b(uber|ola|rapido|metro|petrol|fuel|diesel|parking|toll|fastag)\b/.test(s)) return 'Transportation';
    if (/\b(netflix|spotify|prime|hotstar|bookmyshow|pvr|inox|movie|game)\b/.test(s)) return 'Entertainment';
    if (/\b(pharmacy|apollo|1mg|pharmeasy|hospital|clinic|medical|doctor|lab)\b/.test(s)) return 'Health';
    if (/\b(udemy|coursera|book|tuition|college|school|course|exam)\b/.test(s)) return 'Education';
    if (/\b(makemytrip|goibibo|indigo|airindia|irctc|train|flight|hotel|oyo|travel)\b/.test(s)) return 'Travel';
    return 'Other';
  }

  function detectMethod(text) {
    const s = String(text || '').toLowerCase();
    if (/\bupi\b/.test(s) || s.includes('@')) return 'UPI';
    if (/\b(card|pos|visa|mastercard)\b/.test(s)) return 'Card';
    if (/\b(wallet|fampay)\b/.test(s)) return 'Wallet';
    if (/\b(cash|atm)\b/.test(s)) return 'Cash';
    return 'Bank';
  }

  function normalizeDate(rawDate) {
    const s = String(rawDate || '').trim();
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    const timePart = `${pad(now.getHours())}:${pad(now.getMinutes())}`;

    if (/^\d{4}-\d{2}-\d{2}/.test(s)) {
      return `${s.slice(0, 10)}T${timePart}`;
    }
    const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
    if (dmy) {
      const dd = dmy[1].padStart(2, '0');
      const mm = dmy[2].padStart(2, '0');
      const yyyy = dmy[3].length === 2 ? `20${dmy[3]}` : dmy[3];
      return `${yyyy}-${mm}-${dd}T${timePart}`;
    }
    const parsed = new Date(s);
    if (!isNaN(parsed.getTime())) {
      return `${parsed.getFullYear()}-${pad(parsed.getMonth() + 1)}-${pad(parsed.getDate())}T${timePart}`;
    }
    return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${timePart}`;
  }

  function splitCSVLine(line) {
    const out = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        inQuotes = !inQuotes;
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  }

  function findHeaderIndex(lines) {
    const limit = Math.min(lines.length, 25);
    for (let i = 0; i < limit; i++) {
      const cols = splitCSVLine(lines[i]).map(h => h.toLowerCase());
      const hasDate = cols.some(h => h.includes('date'));
      const hasAmountOrDesc = cols.some(h =>
        h.includes('narration') || h.includes('description') || h.includes('particular') ||
        h.includes('remark') || h.includes('debit') || h.includes('credit') || h === 'amount' || h.includes('amt')
      );
      if (hasDate && hasAmountOrDesc && cols.length >= 3) return i;
    }
    return 0;
  }

  function parseCSV(csvText) {
    const lines = String(csvText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    if (lines.length < 2) return [];

    const headerIdx = findHeaderIndex(lines);
    const headers = splitCSVLine(lines[headerIdx]).map(h => h.toLowerCase());
    const idxDate = headers.findIndex(h => h.includes('date'));
    const idxDesc = headers.findIndex(h => h.includes('narration') || h.includes('description') || h.includes('particular') || h.includes('remark'));
    const idxDebit = headers.findIndex(h => h.includes('debit') || h.includes('withdraw'));
    const idxCredit = headers.findIndex(h => h.includes('credit') || h.includes('deposit'));
    const idxAmount = headers.findIndex(h => h === 'amount' || h.includes('amt'));
    const idxType = headers.findIndex(h => h.includes('type'));
    const idxRef = headers.findIndex(h => h.includes('ref') || h.includes('utr'));

    const results = [];
    for (let i = headerIdx + 1; i < lines.length; i++) {
      const cols = splitCSVLine(lines[i]);
      if (cols.length < 2) continue;

      const rawDesc = (idxDesc >= 0 && cols[idxDesc] !== undefined ? cols[idxDesc] : cols[1]) || 'Bank Transaction';
      const cleanNum = v => Number(String(v || '0').replace(/[^0-9.-]/g, '')) || 0;

      let type = 'expense';
      let amount = 0;
      if (idxDebit >= 0 || idxCredit >= 0) {
        const deb = idxDebit >= 0 ? cleanNum(cols[idxDebit]) : 0;
        const cred = idxCredit >= 0 ? cleanNum(cols[idxCredit]) : 0;
        if (cred > 0) {
          type = 'income';
          amount = cred;
        } else {
          type = 'expense';
          amount = deb;
        }
      } else if (idxAmount >= 0) {
        amount = Math.abs(cleanNum(cols[idxAmount]));
        const rawType = idxType >= 0 ? String(cols[idxType] || '').toLowerCase() : '';
        type = rawType.includes('cr') || rawType.includes('inc') ? 'income' : 'expense';
      }

      if (!amount || amount <= 0) continue;

      const refMatch = rawDesc.match(/\b(\d{9,14})\b/);
      const rawRef = (idxRef >= 0 && cols[idxRef]) ? String(cols[idxRef]).trim() : '';
      const referenceId = rawRef || (refMatch ? refMatch[1] : null);
      const sourceApp = detectSourceApp(rawDesc);

      results.push({
        type,
        amount,
        description: rawDesc.slice(0, 95),
        dateTime: normalizeDate(idxDate >= 0 ? cols[idxDate] : ''),
        paymentMethod: detectMethod(rawDesc),
        sourceApp,
        category: detectCategory(rawDesc, type),
        referenceId
      });
    }
    return results;
  }

  function parseSMSText(rawText) {
    const lines = String(rawText || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean);
    const results = [];

    for (const line of lines) {
      const amtMatch = line.match(/(?:rs\.?|inr|₹)\s*([0-9,]+(?:\.[0-9]{1,2})?)/i);
      if (!amtMatch) continue;
      const amount = Number(amtMatch[1].replace(/,/g, ''));
      if (!amount || amount <= 0) continue;

      const isCredit = /(credited|received|deposited|\bcr\b)/i.test(line) && !/(debited|paid|spent)/i.test(line);
      const type = isCredit ? 'income' : 'expense';

      const refMatch = line.match(/(?:ref(?:\s*no)?|utr)[:\s#-]*([A-Z0-9]{6,18})/i);
      const dateMatch = line.match(/(\d{1,2}[\/\-]\d{1,2}[\/\-]\d{2,4}|\d{4}-\d{2}-\d{2})/);
      const toMatch = line.match(/(?:to|at|for|from)\s+([A-Za-z0-9 &._-]{2,35}?)(?=\s+(?:on|ref|utr|via|using|bal|$))/i);

      const sourceApp = detectSourceApp(line);
      const desc = toMatch ? `${toMatch[1].trim()} (${sourceApp})` : line.slice(0, 75);

      results.push({
        type,
        amount,
        description: desc,
        dateTime: normalizeDate(dateMatch ? dateMatch[1] : ''),
        paymentMethod: detectMethod(line),
        sourceApp,
        category: detectCategory(line, type),
        referenceId: refMatch ? refMatch[1] : null
      });
    }
    return results;
  }

  return {
    detectSourceApp,
    detectCategory,
    parseCSV,
    parseSMSText
  };
})();
