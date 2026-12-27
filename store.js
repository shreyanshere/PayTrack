/**
 * PayTrack Persistent Store
 * Manages Unified Statement transactions, Data Sources (ON/OFF),
 * Investing Apps (ON/OFF + custom brokers), Stock/SIP holdings, and Loans/Debts.
 */
window.PayTrackStore = (() => {
  const STORAGE_KEY = 'paytrack_data_v1';

  const PAYMENT_APPS = [
    { id: 'YONO SBI', name: 'YONO SBI', emoji: '🏦', color: '#1d4ed8' },
    { id: 'Paytm', name: 'Paytm', emoji: '💙', color: '#00baf2' },
    { id: 'PhonePe', name: 'PhonePe', emoji: '💜', color: '#5f259f' },
    { id: 'GPay', name: 'GPay', emoji: '🔵', color: '#4285f4' },
    { id: 'WhatsApp Pay', name: 'WhatsApp Pay', emoji: '💬', color: '#16a34a' },
    { id: 'FamPay', name: 'FamPay', emoji: '⚡', color: '#d97706' },
    { id: 'Zerodha / Groww', name: 'Stocks / SIP', emoji: '📈', color: '#059669' },
    { id: 'Manual', name: 'Manual', emoji: '📝', color: '#64748b' }
  ];

  const CATEGORIES = [
    'Food & Dining', 'Shopping', 'Transportation', 'Bills & Utilities',
    'Entertainment', 'Health', 'Education', 'Travel', 'Investments & SIP',
    'Salary', 'Freelance', 'Other'
  ];

  let state = {
    transactions: [],
    investments: [],
    investingApps: [],
    loans: [],
    lends: [],
    reminders: [],
    dataSources: { sms: true, email: true, csv: true, manual: true }
  };

  function uid() {
    if (crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'id-' + Date.now() + '-' + Math.random().toString(16).slice(2);
  }

  function save() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }

  function buildSeedData() {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    const pad = n => String(n).padStart(2, '0');
    const mkDate = (day, h = 11, min = 30) => {
      const d = new Date(y, m, Math.min(day, 28), h, min);
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(h)}:${pad(min)}`;
    };
    const daysAgo = n => {
      const d = new Date(now);
      d.setDate(d.getDate() - n);
      return d.toISOString().slice(0, 10);
    };

    return {
      dataSources: { sms: true, email: true, csv: true, manual: true },
      investingApps: [
        { id: 'Zerodha', name: 'Zerodha', enabled: true },
        { id: 'Groww', name: 'Groww', enabled: true },
        { id: 'AngelOne', name: 'AngelOne', enabled: true },
        { id: 'YONO SBI', name: 'YONO SBI', enabled: false }
      ],
      transactions: [
        { id: uid(), type: 'income', amount: 85000, category: 'Salary', description: 'Monthly Tech Salary', dateTime: mkDate(1, 9, 30), paymentMethod: 'Bank', sourceApp: 'YONO SBI', sourceChannel: 'CSV', referenceId: 'SBI900101' },
        { id: uid(), type: 'expense', amount: 5000, category: 'Investments & SIP', description: 'Nifty 50 Index SIP', dateTime: mkDate(3, 10, 0), paymentMethod: 'Bank', sourceApp: 'Zerodha / Groww', sourceChannel: 'Email', referenceId: 'SIP300101' },
        { id: uid(), type: 'expense', amount: 899, category: 'Shopping', description: 'Amazon Essentials', dateTime: mkDate(6, 15, 20), paymentMethod: 'UPI', sourceApp: 'Paytm', sourceChannel: 'Email', referenceId: 'PTM400102' },
        { id: uid(), type: 'expense', amount: 320, category: 'Food & Dining', description: 'Zomato Lunch Order', dateTime: mkDate(9, 13, 15), paymentMethod: 'UPI', sourceApp: 'WhatsApp Pay', sourceChannel: 'SMS', referenceId: 'WA800103' },
        { id: uid(), type: 'expense', amount: 150, category: 'Transportation', description: 'Metro Card Top-up', dateTime: mkDate(12, 8, 50), paymentMethod: 'Wallet', sourceApp: 'FamPay', sourceChannel: 'SMS', referenceId: 'FAM120105' },
        { id: uid(), type: 'expense', amount: 1450, category: 'Bills & Utilities', description: 'Electricity & Fiber Wi-Fi', dateTime: mkDate(15, 19, 10), paymentMethod: 'UPI', sourceApp: 'PhonePe', sourceChannel: 'SMS', referenceId: 'PPE150109' },
        { id: uid(), type: 'income', amount: 14500, category: 'Freelance', description: 'UI Design Sprint', dateTime: mkDate(18, 17, 0), paymentMethod: 'UPI', sourceApp: 'GPay', sourceChannel: 'SMS', referenceId: 'GPY180201' },
        { id: uid(), type: 'expense', amount: 450, category: 'Health', description: 'Pharmacy Medicines', dateTime: mkDate(20, 11, 15), paymentMethod: 'Cash', sourceApp: 'Manual', sourceChannel: 'Manual', referenceId: null }
      ],
      investments: [
        { id: uid(), name: 'Nifty 50 Index SIP', broker: 'Zerodha', investedAmount: 50000, currentValue: 58400, sourceChannel: 'Email' },
        { id: uid(), name: 'TCS Ltd', broker: 'Groww', investedAmount: 35000, currentValue: 41200, sourceChannel: 'Email' },
        { id: uid(), name: 'HDFC Bank', broker: 'Zerodha', investedAmount: 25000, currentValue: 23150, sourceChannel: 'Email' },
        { id: uid(), name: 'Reliance Industries', broker: 'Groww', investedAmount: 15000, currentValue: 20100, sourceChannel: 'Manual' },
        { id: uid(), name: 'Tata Motors', broker: 'AngelOne', investedAmount: 12000, currentValue: 10800, sourceChannel: 'Email' },
        { id: uid(), name: 'SBI Bluechip Fund', broker: 'YONO SBI', investedAmount: 20000, currentValue: 22900, sourceChannel: 'CSV' }
      ],
      loans: [
        { id: uid(), personName: 'Rahul Sharma', amount: 2500, note: 'Bike repair', takenDate: daysAgo(9), settled: false },
        { id: uid(), personName: 'Amit Verma', amount: 850, note: 'Dinner split', takenDate: daysAgo(3), settled: false }
      ],
      lends: [
        { id: uid(), borrowerName: 'Karan Mehta', amount: 3000, note: 'Concert tickets', givenDate: daysAgo(10), settled: false },
        { id: uid(), borrowerName: 'Neha Singh', amount: 1200, note: 'Cab fare', givenDate: daysAgo(2), settled: false }
      ],
      reminders: [
        { id: uid(), title: 'Rent to Landlord', amount: 15000, dueDay: 5, category: 'Bills & Utilities', sourceApp: 'YONO SBI', paidMonths: [] },
        { id: uid(), title: 'Home Fiber Wi-Fi', amount: 799, dueDay: 28, category: 'Bills & Utilities', sourceApp: 'Paytm', paidMonths: [] }
      ]
    };
  }

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        state = buildSeedData();
        save();
      } else {
        const parsed = JSON.parse(raw);
        const seed = buildSeedData();
        state = {
          transactions: parsed.transactions || [],
          investments: parsed.investments || [],
          investingApps: parsed.investingApps || seed.investingApps,
          loans: parsed.loans || [],
          lends: parsed.lends || seed.lends,
          reminders: parsed.reminders || seed.reminders,
          dataSources: parsed.dataSources || seed.dataSources
        };
      }
    } catch {
      state = buildSeedData();
    }
  }

  function addTransaction(tx) {
    const item = { id: uid(), sourceApp: 'Manual', sourceChannel: 'Manual', referenceId: null, ...tx, amount: Number(tx.amount) };
    state.transactions.unshift(item);
    state.transactions.sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime));
    save();
    return item;
  }

  function deleteTransaction(id) {
    state.transactions = state.transactions.filter(t => t.id !== id);
    save();
  }

  function bulkImport(items, channel) {
    let added = 0;
    let skipped = 0;
    for (const raw of items) {
      const dup = state.transactions.some(ex => {
        if (raw.referenceId && ex.referenceId && raw.referenceId === ex.referenceId) return true;
        return ex.dateTime.slice(0, 10) === raw.dateTime.slice(0, 10) &&
          Math.abs(ex.amount - Number(raw.amount)) < 0.01 &&
          ex.description.toLowerCase() === raw.description.toLowerCase();
      });
      if (dup) { skipped++; continue; }
      state.transactions.push({ id: uid(), ...raw, sourceChannel: channel, amount: Number(raw.amount) });
      added++;
    }
    if (added > 0) {
      state.transactions.sort((a, b) => new Date(b.dateTime) - new Date(a.dateTime));
      save();
    }
    return { added, skipped };
  }

  function toggleDataSource(key) {
    state.dataSources[key] = !state.dataSources[key];
    save();
  }

  function toggleInvestingApp(id) {
    const app = state.investingApps.find(a => a.id === id);
    if (app) {
      app.enabled = !app.enabled;
      save();
    }
  }

  function addInvestingApp(name) {
    const clean = name.trim();
    if (!clean) throw new Error('App name is required');
    if (state.investingApps.some(a => a.name.toLowerCase() === clean.toLowerCase())) {
      throw new Error('Investing app already exists');
    }
    const app = { id: clean, name: clean, enabled: true };
    state.investingApps.push(app);
    save();
    return app;
  }

  function addInvestment(inv) {
    const item = {
      id: uid(),
      name: inv.name.trim(),
      broker: inv.broker,
      investedAmount: Number(inv.investedAmount),
      currentValue: Number(inv.currentValue),
      sourceChannel: inv.sourceChannel || 'Manual'
    };
    state.investments.unshift(item);
    save();
    return item;
  }

  function deleteInvestment(id) {
    state.investments = state.investments.filter(i => i.id !== id);
    save();
  }

  function addLoan(loan) {
    const item = {
      id: uid(),
      personName: loan.personName.trim(),
      amount: Number(loan.amount),
      note: loan.note.trim(),
      takenDate: loan.takenDate,
      settled: false
    };
    state.loans.unshift(item);
    save();
    return item;
  }

  function toggleLoanSettled(id) {
    const l = state.loans.find(x => x.id === id);
    if (l) {
      l.settled = !l.settled;
      save();
    }
  }

  function deleteLoan(id) {
    state.loans = state.loans.filter(x => x.id !== id);
    save();
  }

  function addLend(lend) {
    const item = {
      id: uid(),
      borrowerName: lend.borrowerName.trim(),
      amount: Number(lend.amount),
      note: lend.note.trim(),
      givenDate: lend.givenDate,
      settled: false
    };
    state.lends.unshift(item);
    save();
    return item;
  }

  function toggleLendSettled(id) {
    const l = state.lends.find(x => x.id === id);
    if (l) {
      l.settled = !l.settled;
      save();
    }
  }

  function deleteLend(id) {
    state.lends = state.lends.filter(x => x.id !== id);
    save();
  }

  function recordCaseUpdate(kind, id, action, amount, note = '') {
    const list = kind === 'loan' ? state.loans : state.lends;
    const item = list.find(x => x.id === id);
    if (!item) return null;

    const amt = Number(amount);
    if (!amt || amt <= 0) throw new Error('Enter a valid amount greater than 0');
    if (!Array.isArray(item.history)) item.history = [];

    if (action === 'repay') {
      item.amount = Math.max(0, Number((item.amount - amt).toFixed(2)));
      if (item.amount === 0) item.settled = true;
    } else {
      item.amount = Number((item.amount + amt).toFixed(2));
      item.settled = false;
    }

    item.history.unshift({
      date: new Date().toISOString().slice(0, 10),
      action,
      amount: amt,
      note: note.trim(),
      balanceAfter: item.amount
    });

    save();
    return item;
  }

  function resetDemo() {
    state = buildSeedData();
    save();
  }

  function clearAllData() {
    state.transactions = [];
    state.investments = [];
    state.loans = [];
    state.lends = [];
    state.reminders = [];
    save();
  }

  function addReminder(rem) {
    const item = {
      id: uid(),
      title: rem.title.trim(),
      amount: Number(rem.amount),
      dueDay: Math.min(31, Math.max(1, Number(rem.dueDay) || 1)),
      category: rem.category || 'Bills & Utilities',
      sourceApp: rem.sourceApp || 'YONO SBI',
      paidMonths: []
    };
    state.reminders.unshift(item);
    save();
    return item;
  }

  function markReminderPaid(id, monthKey) {
    const rem = state.reminders.find(r => r.id === id);
    if (!rem) return null;
    if (!Array.isArray(rem.paidMonths)) rem.paidMonths = [];
    if (!rem.paidMonths.includes(monthKey)) {
      rem.paidMonths.push(monthKey);
      const now = new Date();
      const pad = n => String(n).padStart(2, '0');
      const dateStr = `${monthKey}-${pad(Math.min(28, rem.dueDay))}`;
      addTransaction({
        type: 'expense',
        amount: rem.amount,
        category: rem.category,
        description: `${rem.title} (Monthly)`,
        dateTime: `${dateStr}T${pad(now.getHours())}:${pad(now.getMinutes())}`,
        paymentMethod: 'UPI',
        sourceApp: rem.sourceApp,
        sourceChannel: 'Manual'
      });
      save();
    }
    return rem;
  }

  function deleteReminder(id) {
    state.reminders = state.reminders.filter(r => r.id !== id);
    save();
  }

  const PIN_KEY = 'paytrack_pin_v1';
  function hasPin() {
    return Boolean(localStorage.getItem(PIN_KEY));
  }
  function setPin(pin) {
    const clean = String(pin || '').trim();
    if (!/^\d{4}$/.test(clean)) throw new Error('PIN must be exactly 4 digits');
    localStorage.setItem(PIN_KEY, clean);
  }
  function verifyPin(pin) {
    return localStorage.getItem(PIN_KEY) === String(pin || '').trim();
  }

  return {
    load,
    getState: () => state,
    getPaymentApps: () => PAYMENT_APPS,
    getCategories: () => CATEGORIES,
    addTransaction,
    deleteTransaction,
    bulkImport,
    toggleDataSource,
    toggleInvestingApp,
    addInvestingApp,
    addInvestment,
    deleteInvestment,
    addLoan,
    toggleLoanSettled,
    deleteLoan,
    addLend,
    toggleLendSettled,
    deleteLend,
    recordCaseUpdate,
    resetDemo,
    clearAllData,
    addReminder,
    markReminderPaid,
    deleteReminder,
    hasPin,
    setPin,
    verifyPin
  };
})();
