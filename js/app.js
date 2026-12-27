/**
 * PayTrack Main Controller
 */
(() => {
  let activeTab = 'statement';
  let activeYear = new Date().getFullYear();
  let activeMonth = new Date().getMonth();
  let selectedPaymentApps = new Set();
  let pendingSmsItems = [];
  let pendingCsvItems = [];
  let recordTarget = { kind: 'loan', id: null, action: 'repay' };
  let pinModalState = { mode: 'set', onVerified: null };
  let selectedCalDate = '';
  const FX_KEY = 'paytrack_fx_v1';
  let fxSettings = { transition: 'slide', speed: '1', orbs: true, spotlight: true };

  const VALID_FX = new Set(['slide', 'flip', 'curtain', 'crt', 'iris', 'none']);

  const PALETTE_KEY = 'paytrack_palette_v1';
  const PALETTES = [
    { id: 'ocean-cyan', name: 'Ocean Cyan', primary: '#008c9e', rgb: '0, 140, 158', accent2: '#00dffc', colors: ['#005f6b', '#008c9e', '#00b4cc', '#00dffc', '#343838'] },
    { id: 'deep-emerald', name: 'Deep Emerald', primary: '#036564', rgb: '3, 101, 100', accent2: '#cdb380', colors: ['#031634', '#033649', '#036564', '#cdb380', '#e8ddcb'] },
    { id: 'mint-coral', name: 'Mint & Coral', primary: '#0d9488', rgb: '13, 148, 136', accent2: '#ff6b6b', colors: ['#556270', '#4ecdc4', '#c7f464', '#ff6b6b', '#c44d58'] },
    { id: 'sunset-sky', name: 'Sunset Sky', primary: '#f38630', rgb: '243, 134, 48', accent2: '#69d2e7', colors: ['#69d2e7', '#a7dbd8', '#e0e4cc', '#f38630', '#fa6900'] },
    { id: 'rose-sage', name: 'Rose & Sage', primary: '#fe4365', rgb: '254, 67, 101', accent2: '#83af9b', colors: ['#fe4365', '#fc9d9a', '#f9cdad', '#c8c8a9', '#83af9b'] },
    { id: 'indigo-glass', name: 'Indigo Glass', primary: '#4f46e5', rgb: '79, 70, 229', accent2: '#38bdf8', colors: ['#4f46e5', '#818cf8', '#c084fc', '#38bdf8', '#34d399'] }
  ];
  let activePaletteId = 'ocean-cyan';

  function hexToRgba(hex, alpha) {
    const clean = hex.replace('#', '');
    const n = parseInt(clean, 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }

  function applyPalette(id) {
    const p = PALETTES.find(x => x.id === id) || PALETTES[0];
    activePaletteId = p.id;
    const root = document.documentElement.style;
    root.setProperty('--primary', p.primary);
    root.setProperty('--primary-rgb', p.rgb);
    root.setProperty('--accent-2', p.accent2);
    root.setProperty('--orb-1', hexToRgba(p.colors[1], 0.5));
    root.setProperty('--orb-2', hexToRgba(p.colors[3], 0.45));
    root.setProperty('--orb-3', hexToRgba(p.colors[0], 0.36));
    localStorage.setItem(PALETTE_KEY, p.id);
  }

  function loadFxSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(FX_KEY) || '{}');
      fxSettings = {
        transition: VALID_FX.has(saved.transition) ? saved.transition : 'slide',
        speed: saved.speed || '1',
        orbs: saved.orbs !== undefined ? saved.orbs : true,
        spotlight: saved.spotlight !== undefined ? saved.spotlight : true
      };
    } catch {
      fxSettings = { transition: 'slide', speed: '1', orbs: true, spotlight: true };
    }
    applyFxSettings();
  }

  function applyFxSettings() {
    document.documentElement.style.setProperty('--fx-speed', fxSettings.speed);
    document.body.classList.toggle('no-orbs', !fxSettings.orbs);
    document.body.classList.toggle('no-spotlight', !fxSettings.spotlight);
    localStorage.setItem(FX_KEY, JSON.stringify(fxSettings));
  }

  const DATA_SOURCE_META = [
    { key: 'sms', title: 'SMS / Payment Messages', sub: 'Auto-capture UPI & Bank SMS alerts' },
    { key: 'email', title: 'Emails (SIPs & Receipts)', sub: 'Zerodha, Groww, Amazon, SBI alerts' },
    { key: 'csv', title: 'Bank Statement CSV', sub: 'YONO SBI / HDFC / ICICI statement imports' },
    { key: 'manual', title: 'Manual Entries', sub: 'Cash & manually added payments' }
  ];

  function fmt(val) {
    const num = Number(val || 0);
    const abs = Math.abs(num).toLocaleString('en-IN', { maximumFractionDigits: 2 });
    return (num < 0 ? '-' : '') + '₹' + abs;
  }

  function esc(str) {
    return String(str || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function toast(msg) {
    const wrap = document.getElementById('toastWrap');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    wrap.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('closing');
    el.classList.add('open');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    if (el.classList.contains('open')) {
      el.classList.add('closing');
      setTimeout(() => el.classList.remove('open', 'closing'), 280);
    }
  }

  function isChannelEnabled(channel) {
    const ds = window.PayTrackStore.getState().dataSources;
    const key = String(channel || 'Manual').toLowerCase();
    if (key === 'sms') return ds.sms;
    if (key === 'email') return ds.email;
    if (key === 'csv') return ds.csv;
    return ds.manual;
  }

  const TAB_ORDER = ['statement', 'stocks', 'loans', 'lent', 'settings'];

  function animateValue(el, target, prefix = '', suffix = '') {
    if (!el) return;
    if (fxSettings.transition === 'none') {
      el.textContent = prefix + fmt(target) + suffix;
      return;
    }
    const startVal = Number(el.dataset.val || 0);
    el.dataset.val = target;
    if (Math.abs(target - startVal) < 0.01) {
      el.textContent = prefix + fmt(target) + suffix;
      return;
    }
    const dur = Math.round(420 * Number(fxSettings.speed || 1));
    const t0 = performance.now();
    function step(now) {
      const p = Math.min(1, (now - t0) / dur);
      const ease = 1 - Math.pow(1 - p, 3);
      const cur = startVal + (target - startVal) * ease;
      el.textContent = prefix + fmt(p < 1 ? Math.round(cur) : target) + suffix;
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function positionGlider() {
    const glider = document.getElementById('navGlider');
    const activeBtn = document.querySelector('.nav-tab.active');
    if (!glider || !activeBtn) return;
    glider.style.width = `${activeBtn.offsetWidth}px`;
    glider.style.transform = `translate3d(${activeBtn.offsetLeft - 5}px, 0, 0)`;
  }

  function switchTab(tab) {
    const prevIdx = TAB_ORDER.indexOf(activeTab);
    const nextIdx = TAB_ORDER.indexOf(tab);
    const dirClass = nextIdx < prevIdx ? 'slide-left' : 'slide-right';

    activeTab = tab;
    document.querySelectorAll('.nav-tab').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
    requestAnimationFrame(positionGlider);
    document.querySelectorAll('.tab-panel').forEach(p => {
      const isMatch = p.id === `tab-${tab}`;
      p.classList.remove('active', 'slide-left', 'slide-right', 'fx-slide', 'fx-flip', 'fx-curtain', 'fx-crt', 'fx-iris', 'fx-swing', 'fx-inset', 'fx-depth', 'fx-none');
      if (isMatch) {
        void p.offsetWidth; // restart fluid animation cleanly
        p.classList.add('active', `fx-${fxSettings.transition}`, dirClass);
      }
    });

    const primaryBtn = document.getElementById('topPrimaryBtn');
    const monthWrap = document.getElementById('monthSwitcherWrap');
    if (tab === 'statement') {
      primaryBtn.textContent = '+ Add / Import';
      primaryBtn.classList.remove('hidden');
      monthWrap.classList.remove('hidden');
    } else if (tab === 'stocks') {
      primaryBtn.textContent = '+ Add Stock / SIP';
      primaryBtn.classList.remove('hidden');
      monthWrap.classList.add('hidden');
    } else if (tab === 'loans') {
      primaryBtn.textContent = '+ Add Loan';
      primaryBtn.classList.remove('hidden');
      monthWrap.classList.add('hidden');
    } else if (tab === 'lent') {
      primaryBtn.textContent = '+ Add Money Lent';
      primaryBtn.classList.remove('hidden');
      monthWrap.classList.add('hidden');
    } else {
      primaryBtn.classList.add('hidden');
      monthWrap.classList.add('hidden');
    }
    render();
  }

  function renderStatement() {
    const state = window.PayTrackStore.getState();
    const label = new Date(activeYear, activeMonth, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    document.getElementById('activeMonthLabel').textContent = new Date(activeYear, activeMonth, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    document.getElementById('stmtHeading').textContent = `${label} Statement by Category`;

    renderReminders();

    // App Pills (empty Set = All Apps active)
    const apps = window.PayTrackStore.getPaymentApps();
    const isAll = selectedPaymentApps.size === 0;
    document.getElementById('paymentAppPills').innerHTML =
      `<button type="button" class="app-pill ${isAll ? 'active' : ''}" data-pay-app="__ALL__">✨ All Apps</button>` +
      apps.map(a => `
        <button type="button" class="app-pill ${selectedPaymentApps.has(a.id) ? 'active' : ''}" data-pay-app="${esc(a.id)}">
          ${a.emoji} ${esc(a.name)}
        </button>
      `).join('');

    const catFilter = document.getElementById('stmtCategoryFilter').value || 'all';
    const rows = state.transactions.filter(t => {
      const d = new Date(t.dateTime);
      if (d.getFullYear() !== activeYear || d.getMonth() !== activeMonth) return false;
      if (selectedPaymentApps.size > 0 && !selectedPaymentApps.has(t.sourceApp || 'Manual')) return false;
      if (!isChannelEnabled(t.sourceChannel)) return false;
      if (catFilter !== 'all' && t.category !== catFilter) return false;
      return true;
    });

    const spent = rows.filter(r => r.type === 'expense').reduce((s, r) => s + r.amount, 0);
    const received = rows.filter(r => r.type === 'income').reduce((s, r) => s + r.amount, 0);
    const net = received - spent;

    animateValue(document.getElementById('stmtSpent'), spent);
    animateValue(document.getElementById('stmtReceived'), received);
    const netEl = document.getElementById('stmtNet');
    animateValue(netEl, net, net > 0 ? '+' : '');
    netEl.className = `kpi-value ${net >= 0 ? 'text-income' : 'text-expense'}`;
    document.getElementById('stmtCountSub').textContent = `${rows.length} payment(s) shown`;

    const spendPct = received > 0 ? Math.min(100, Math.round((spent / received) * 100)) : (spent > 0 ? 100 : 0);
    document.getElementById('stmtCashflowFill').style.width = `${spendPct}%`;
    document.getElementById('stmtSpendPct').textContent = received > 0 ? `${spendPct}% of income spent` : `${rows.length} entries`;

    // Visual Category Breakdown Bars (Expenses)
    const catTotals = {};
    rows.filter(r => r.type === 'expense').forEach(r => {
      catTotals[r.category] = (catTotals[r.category] || 0) + r.amount;
    });
    const sortedCats = Object.entries(catTotals).sort((a, b) => b[1] - a[1]);
    const catBarsEl = document.getElementById('catBreakdownBars');
    if (!sortedCats.length) {
      catBarsEl.innerHTML = `<div class="sub">No expenses for this selection.</div>`;
    } else {
      catBarsEl.innerHTML = sortedCats.slice(0, 6).map(([cat, amt]) => {
        const pct = spent > 0 ? Math.round((amt / spent) * 100) : 0;
        return `
          <div class="cat-bar-item">
            <div class="cat-bar-top">
              <span>${esc(cat)}</span>
              <span>${fmt(amt)} (${pct}%)</span>
            </div>
            <div class="cat-bar-track"><div class="cat-bar-fill" style="width:${pct}%"></div></div>
          </div>
        `;
      }).join('');
    }

    const listEl = document.getElementById('statementList');
    if (!rows.length) {
      listEl.innerHTML = `<div class="empty">No payments match your selected apps and active data sources for this month.</div>`;
      return;
    }

    listEl.innerHTML = rows.map(r => {
      const dt = new Date(r.dateTime).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' });
      const sign = r.type === 'income' ? '+' : '-';
      const cls = r.type === 'income' ? 'text-income' : 'text-expense';
      return `
        <div class="list-row">
          <div class="row-main">
            <div class="row-title">${esc(r.description)}</div>
            <div class="row-tags">
              <span class="tag">${esc(r.category)}</span>
              <span class="tag">${esc(r.sourceApp)}</span>
              <span class="tag">Via ${esc(r.sourceChannel || 'Manual')}</span>
              <span class="tag">${dt}</span>
            </div>
          </div>
          <div class="row-right">
            <span class="row-amount ${cls}">${sign}${fmt(r.amount)}</span>
            <button class="icon-btn-sm" data-del-tx="${r.id}" title="Delete">&times;</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderReminders() {
    const reminders = window.PayTrackStore.getState().reminders || [];
    const monthKey = `${activeYear}-${String(activeMonth + 1).padStart(2, '0')}`;
    const grid = document.getElementById('remindersGrid');
    if (!reminders.length) {
      grid.innerHTML = `<div class="sub">No monthly reminders yet. Click "+ Add Reminder" (e.g. Rent to Landlord).</div>`;
      return;
    }

    const today = new Date();
    const isCurrentMonth = today.getFullYear() === activeYear && today.getMonth() === activeMonth;
    const todayDay = today.getDate();

    grid.innerHTML = reminders.map(r => {
      const isPaid = (r.paidMonths || []).includes(monthKey);
      let dueText = `Due ${r.dueDay}th of month`;
      if (isPaid) {
        dueText = 'Paid for this month';
      } else if (isCurrentMonth) {
        const diff = r.dueDay - todayDay;
        if (diff === 0) dueText = 'Due Today';
        else if (diff > 0) dueText = `Due in ${diff} day(s)`;
        else dueText = `Overdue by ${Math.abs(diff)} day(s)`;
      }

      return `
        <div class="rem-card ${isPaid ? 'paid' : ''}">
          <div>
            <div class="rem-title">${esc(r.title)}</div>
            <div class="rem-meta">${esc(r.sourceApp)} • ${dueText}</div>
            <div class="rem-amt ${isPaid ? 'text-income' : 'text-expense'}">${fmt(r.amount)}</div>
          </div>
          <div class="row-right" style="gap:6px">
            ${isPaid
              ? `<span class="tag text-income">Paid ✓</span>`
              : `<button class="btn btn-sm btn-success" data-pay-rem="${r.id}">Mark Paid</button>`}
            <button class="icon-btn-sm" data-del-rem="${r.id}" title="Delete">&times;</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderCalendarModal() {
    const label = new Date(activeYear, activeMonth, 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
    document.getElementById('calModalTitle').textContent = `Spend Calendar — ${label}`;

    const txs = window.PayTrackStore.getState().transactions;
    const byDay = {};
    txs.forEach(t => {
      const d = new Date(t.dateTime);
      if (d.getFullYear() !== activeYear || d.getMonth() !== activeMonth) return;
      const key = t.dateTime.slice(0, 10);
      if (!byDay[key]) byDay[key] = { spent: 0, list: [] };
      if (t.type === 'expense') byDay[key].spent += t.amount;
      byDay[key].list.push(t);
    });

    const firstDay = new Date(activeYear, activeMonth, 1).getDay();
    const daysInMonth = new Date(activeYear, activeMonth + 1, 0).getDate();
    let html = '';
    for (let i = 0; i < firstDay; i++) html += `<div class="cal-day empty"></div>`;

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${activeYear}-${String(activeMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const info = byDay[dateStr];
      const spent = info ? info.spent : 0;
      let cls = '';
      if (spent > 2500) cls = 'spend-high';
      else if (spent > 500) cls = 'spend-med';
      else if (spent > 0) cls = 'spend-low';
      if (dateStr === selectedCalDate) cls += ' selected';

      html += `
        <div class="cal-day ${cls}" data-cal-day="${dateStr}">
          <span class="cal-num">${day}</span>
          ${spent > 0 ? `<span class="cal-val">${fmt(spent)}</span>` : ''}
        </div>
      `;
    }
    document.getElementById('calGrid').innerHTML = html;

    const dayInfo = byDay[selectedCalDate];
    document.getElementById('calSelectedTitle').textContent = `Transactions on ${selectedCalDate}`;
    const listEl = document.getElementById('calDayTxList');
    if (!dayInfo || !dayInfo.list.length) {
      listEl.innerHTML = `<div class="sub">No transactions on this date.</div>`;
    } else {
      listEl.innerHTML = dayInfo.list.map(r => {
        const sign = r.type === 'income' ? '+' : '-';
        const c = r.type === 'income' ? 'text-income' : 'text-expense';
        return `
          <div class="list-row">
            <div class="row-main">
              <div class="row-title">${esc(r.description)}</div>
              <div class="row-tags">
                <span class="tag">${esc(r.category)}</span>
                <span class="tag">${esc(r.sourceApp)}</span>
              </div>
            </div>
            <span class="row-amount ${c}">${sign}${fmt(r.amount)}</span>
          </div>
        `;
      }).join('');
    }
  }

  function renderStocks() {
    const state = window.PayTrackStore.getState();
    const enabledSet = new Set(state.investingApps.filter(a => a.enabled).map(a => a.name));

    // Always populate broker select in Add Stock modal before any early return
    document.getElementById('stkBrokerInput').innerHTML = state.investingApps
      .map(a => `<option value="${esc(a.name)}">${esc(a.name)}</option>`).join('');

    // Per-app P&L cards with ON/OFF switches
    document.getElementById('investingAppsGrid').innerHTML = state.investingApps.map(app => {
      const appHoldings = state.investments.filter(h => h.broker === app.name);
      const inv = appHoldings.reduce((s, h) => s + h.investedAmount, 0);
      const cur = appHoldings.reduce((s, h) => s + h.currentValue, 0);
      const pnl = cur - inv;
      const pnlText = app.enabled
        ? `${pnl >= 0 ? '+' : ''}${fmt(pnl)} ${pnl >= 0 ? 'Gain' : 'Loss'}`
        : 'Hidden';
      const pnlCls = !app.enabled ? 'sub' : (pnl >= 0 ? 'text-income' : 'text-expense');

      return `
        <div class="broker-card ${app.enabled ? '' : 'off'}">
          <div>
            <div class="broker-name">${esc(app.name)}</div>
            <div class="broker-pnl ${pnlCls}">${pnlText}</div>
          </div>
          <label class="switch" title="Toggle ${esc(app.name)}">
            <input type="checkbox" data-toggle-broker="${esc(app.id)}" ${app.enabled ? 'checked' : ''} />
            <span class="slider"></span>
          </label>
        </div>
      `;
    }).join('');

    const visibleHoldings = state.investments.filter(h => enabledSet.has(h.broker));
    const totalInv = visibleHoldings.reduce((s, h) => s + h.investedAmount, 0);
    const totalCur = visibleHoldings.reduce((s, h) => s + h.currentValue, 0);
    const diff = totalCur - totalInv;
    const pct = totalInv > 0 ? ((diff / totalInv) * 100).toFixed(2) : '0.00';

    document.getElementById('stkInvested').textContent = fmt(totalInv);
    document.getElementById('stkCurrent').textContent = fmt(totalCur);
    const glEl = document.getElementById('stkGainLoss');
    glEl.textContent = `${diff >= 0 ? '+' : ''}${fmt(diff)} (${diff >= 0 ? '+' : ''}${pct}%)`;
    glEl.className = `kpi-value ${diff >= 0 ? 'text-income' : 'text-expense'}`;
    document.getElementById('stkCountSub').textContent = `${visibleHoldings.length} active investment(s)`;

    const listEl = document.getElementById('holdingsList');
    if (!visibleHoldings.length) {
      listEl.innerHTML = `<div class="empty">No investments shown. Turn ON an investing app above or add a Stock / SIP.</div>`;
      return;
    }

    listEl.innerHTML = visibleHoldings.map(h => {
      const g = h.currentValue - h.investedAmount;
      const gPct = h.investedAmount > 0 ? ((g / h.investedAmount) * 100).toFixed(1) : '0.0';
      const cls = g >= 0 ? 'text-income' : 'text-expense';
      return `
        <div class="list-row">
          <div class="row-main">
            <div class="row-title">${esc(h.name)}</div>
            <div class="row-tags">
              <span class="tag">${esc(h.broker)} • Via ${esc(h.sourceChannel || 'Manual')}</span>
            </div>
          </div>
          <div class="row-mid">
            <div><span>Invested</span><strong>${fmt(h.investedAmount)}</strong></div>
            <div><span>Current</span><strong>${fmt(h.currentValue)}</strong></div>
          </div>
          <div class="row-right">
            <span class="row-amount ${cls}">${g >= 0 ? '+' : ''}${fmt(g)} (${g >= 0 ? '+' : ''}${gPct}%)</span>
            <button class="icon-btn-sm" data-del-inv="${h.id}" title="Delete">&times;</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderLoans() {
    const loans = window.PayTrackStore.getState().loans;
    const unpaid = loans.filter(l => !l.settled);
    const settled = loans.filter(l => l.settled);
    const totalOwed = unpaid.reduce((s, l) => s + l.amount, 0);

    document.getElementById('loanTotalOwed').textContent = fmt(totalOwed);
    document.getElementById('loanActiveCount').textContent = unpaid.length;
    document.getElementById('loanSettledCount').textContent = settled.length;

    const now = new Date();
    const dueWeekly = unpaid.filter(l => {
      const days = Math.floor((now - new Date(l.takenDate)) / 86400000);
      return days >= 7;
    });

    const banner = document.getElementById('weeklyReminderBanner');
    if (unpaid.length > 0) {
      banner.classList.remove('hidden');
      document.getElementById('weeklyReminderText').textContent = dueWeekly.length
        ? `Weekly Reminder: ${dueWeekly.length} loan(s) over 7 days old (${dueWeekly.map(d => d.personName).join(', ')}) — total ${fmt(totalOwed)} to pay back.`
        : `Weekly Reminder Active: ${unpaid.length} unpaid loan(s) totaling ${fmt(totalOwed)}.`;
    } else {
      banner.classList.add('hidden');
    }

    const listEl = document.getElementById('loansList');
    if (!loans.length) {
      listEl.innerHTML = `<div class="empty">No borrowed money recorded. Click "+ Add Loan" to log one.</div>`;
      return;
    }

    listEl.innerHTML = loans.map(l => {
      const days = Math.max(0, Math.floor((now - new Date(l.takenDate)) / 86400000));
      return `
        <div class="list-row">
          <div class="row-main">
            <div class="row-title">${esc(l.personName)}</div>
            <div class="row-tags">
              <span class="tag">Taken ${l.takenDate} (${days}d ago)</span>
              ${l.note ? `<span class="tag">${esc(l.note)}</span>` : ''}
              ${l.settled
                ? `<span class="tag text-income">Paid Back</span>`
                : `<span class="tag reminder">Weekly Reminder ON</span>`}
            </div>
          </div>
          <div class="row-right">
            <span class="row-amount ${l.settled ? 'sub' : 'text-expense'}">${fmt(l.amount)}</span>
            <button class="btn btn-sm btn-outline" data-record-loan="${l.id}">Record</button>
            <button class="btn btn-sm ${l.settled ? 'btn-outline' : 'btn-success'}" data-toggle-loan="${l.id}">
              ${l.settled ? 'Reopen' : 'Mark Paid'}
            </button>
            <button class="icon-btn-sm" data-del-loan="${l.id}" title="Delete">&times;</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderLent() {
    const lends = window.PayTrackStore.getState().lends || [];
    const unpaid = lends.filter(l => !l.settled);
    const settled = lends.filter(l => l.settled);
    const totalReceivable = unpaid.reduce((s, l) => s + l.amount, 0);

    document.getElementById('lentTotalReceivable').textContent = fmt(totalReceivable);
    document.getElementById('lentActiveCount').textContent = unpaid.length;
    document.getElementById('lentSettledCount').textContent = settled.length;

    const now = new Date();
    const dueWeekly = unpaid.filter(l => Math.floor((now - new Date(l.givenDate)) / 86400000) >= 7);
    const banner = document.getElementById('lentReminderBanner');
    if (unpaid.length > 0) {
      banner.classList.remove('hidden');
      document.getElementById('lentReminderText').textContent = dueWeekly.length
        ? `Weekly Reminder: ${dueWeekly.length} borrower(s) over 7 days (${dueWeekly.map(d => d.borrowerName).join(', ')}) — total ${fmt(totalReceivable)} to collect.`
        : `Weekly Reminder Active: ${unpaid.length} pending collection(s) totaling ${fmt(totalReceivable)}.`;
    } else {
      banner.classList.add('hidden');
    }

    const listEl = document.getElementById('lendsList');
    if (!lends.length) {
      listEl.innerHTML = `<div class="empty">No money lent recorded. Click "+ Add Money Lent" to log one.</div>`;
      return;
    }

    listEl.innerHTML = lends.map(l => {
      const days = Math.max(0, Math.floor((now - new Date(l.givenDate)) / 86400000));
      return `
        <div class="list-row">
          <div class="row-main">
            <div class="row-title">${esc(l.borrowerName)}</div>
            <div class="row-tags">
              <span class="tag">Given ${l.givenDate} (${days}d ago)</span>
              ${l.note ? `<span class="tag">${esc(l.note)}</span>` : ''}
              ${l.settled
                ? `<span class="tag text-income">Received Back</span>`
                : `<span class="tag reminder">Weekly Reminder ON</span>`}
            </div>
          </div>
          <div class="row-right">
            <span class="row-amount ${l.settled ? 'sub' : 'text-income'}">${fmt(l.amount)}</span>
            <button class="btn btn-sm btn-outline" data-record-lend="${l.id}">Record</button>
            <button class="btn btn-sm ${l.settled ? 'btn-outline' : 'btn-success'}" data-toggle-lend="${l.id}">
              ${l.settled ? 'Reopen' : 'Mark Received'}
            </button>
            <button class="icon-btn-sm" data-del-lend="${l.id}" title="Delete">&times;</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderSettings() {
    const ds = window.PayTrackStore.getState().dataSources;
    document.getElementById('dataSourcesList').innerHTML = DATA_SOURCE_META.map(item => `
      <div class="setting-row">
        <div>
          <div class="setting-title">${item.title}</div>
          <div class="sub">${item.sub}</div>
        </div>
        <label class="switch">
          <input type="checkbox" data-toggle-ds="${item.key}" ${ds[item.key] ? 'checked' : ''} />
          <span class="slider"></span>
        </label>
      </div>
    `).join('');

    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    document.getElementById('darkModeSwitch').checked = isDark;

    const hasPin = window.PayTrackStore.hasPin();
    document.getElementById('pinStatusLabel').textContent = hasPin ? 'PIN Protected (••••)' : 'Not set (protects Reset & Clear Data)';
    document.getElementById('openSetPinBtn').textContent = hasPin ? 'Change PIN' : 'Set PIN';

    document.getElementById('fxTransitionSelect').value = fxSettings.transition;
    document.getElementById('fxSpeedSelect').value = fxSettings.speed;
    document.getElementById('fxOrbsSwitch').checked = fxSettings.orbs;
    document.getElementById('fxSpotlightSwitch').checked = fxSettings.spotlight;

    document.getElementById('paletteGrid').innerHTML = PALETTES.map(p => `
      <button type="button" class="palette-card ${p.id === activePaletteId ? 'active' : ''}" data-pick-palette="${p.id}">
        <div class="palette-head">
          <span>${p.name}</span>
          ${p.id === activePaletteId ? '<span class="tag">Active</span>' : ''}
        </div>
        <div class="palette-swatches">
          ${p.colors.map(c => `<span class="swatch-dot" style="background:${c}" title="${c}"></span>`).join('')}
        </div>
      </button>
    `).join('');
  }

  function populateStaticDropdowns() {
    const cats = window.PayTrackStore.getCategories();
    document.getElementById('stmtCategoryFilter').innerHTML = '<option value="all">All Categories</option>' +
      cats.map(c => `<option value="${c}">${c}</option>`).join('');
    document.getElementById('txCategory').innerHTML = cats.map(c => `<option value="${c}">${c}</option>`).join('');
    document.getElementById('remCategoryInput').innerHTML = cats.map(c => `<option value="${c}">${c}</option>`).join('');

    const apps = window.PayTrackStore.getPaymentApps();
    document.getElementById('txApp').innerHTML = apps.map(a => `<option value="${a.id}">${a.name}</option>`).join('');
    document.getElementById('remAppInput').innerHTML = apps.map(a => `<option value="${a.id}">${a.name}</option>`).join('');
  }

  function render() {
    if (activeTab === 'statement') renderStatement();
    if (activeTab === 'stocks') renderStocks();
    if (activeTab === 'loans') renderLoans();
    if (activeTab === 'lent') renderLent();
    if (activeTab === 'settings') renderSettings();
  }

  function openPaymentModal(mode = 'manual') {
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    document.getElementById('txDate').value = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
    setPaymentMode(mode);
    openModal('paymentModal');
  }

  function setPaymentMode(mode) {
    document.getElementById('modeManualBtn').classList.toggle('active', mode === 'manual');
    document.getElementById('modeSmsBtn').classList.toggle('active', mode === 'sms');
    document.getElementById('modeCsvBtn').classList.toggle('active', mode === 'csv');
    document.getElementById('manualTxForm').classList.toggle('hidden', mode !== 'manual');
    document.getElementById('smsImportPane').classList.toggle('hidden', mode !== 'sms');
    document.getElementById('csvImportPane').classList.toggle('hidden', mode !== 'csv');
  }

  function bindEvents() {
    document.querySelectorAll('.nav-tab').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    document.getElementById('prevMonthBtn').addEventListener('click', () => {
      activeMonth--;
      if (activeMonth < 0) { activeMonth = 11; activeYear--; }
      render();
    });
    document.getElementById('nextMonthBtn').addEventListener('click', () => {
      activeMonth++;
      if (activeMonth > 11) { activeMonth = 0; activeYear++; }
      render();
    });

    document.getElementById('topPrimaryBtn').addEventListener('click', () => {
      if (activeTab === 'statement') openPaymentModal('manual');
      else if (activeTab === 'stocks') openModal('stockModal');
      else if (activeTab === 'loans') {
        document.getElementById('loanDateInput').value = window.PayTrackStore.localDateStr();
        openModal('loanModal');
      } else if (activeTab === 'lent') {
        document.getElementById('lentDateInput').value = window.PayTrackStore.localDateStr();
        openModal('lentModal');
      }
    });

    document.getElementById('stmtImportBtn').addEventListener('click', () => openPaymentModal('sms'));
    document.getElementById('openAddLoanBtn').addEventListener('click', () => {
      document.getElementById('loanDateInput').value = window.PayTrackStore.localDateStr();
      openModal('loanModal');
    });
    document.getElementById('openAddLentBtn').addEventListener('click', () => {
      document.getElementById('lentDateInput').value = window.PayTrackStore.localDateStr();
      openModal('lentModal');
    });
    document.getElementById('openAddBrokerBtn').addEventListener('click', () => openModal('brokerModal'));
    document.getElementById('openAddReminderBtn').addEventListener('click', () => openModal('reminderModal'));
    document.getElementById('openCalendarBtn').addEventListener('click', () => {
      renderCalendarModal();
      openModal('calendarModal');
    });

    document.querySelectorAll('[data-close]').forEach(b => {
      b.addEventListener('click', () => closeModal(b.dataset.close));
    });
    document.querySelectorAll('.modal-backdrop').forEach(bd => {
      bd.addEventListener('click', e => { if (e.target === bd) closeModal(bd.id); });
    });

    // Payment modal tabs
    document.getElementById('modeManualBtn').addEventListener('click', () => setPaymentMode('manual'));
    document.getElementById('modeSmsBtn').addEventListener('click', () => setPaymentMode('sms'));
    document.getElementById('modeCsvBtn').addEventListener('click', () => setPaymentMode('csv'));

    // Manual payment submit
    document.getElementById('manualTxForm').addEventListener('submit', e => {
      e.preventDefault();
      window.PayTrackStore.addTransaction({
        type: document.getElementById('txType').value,
        amount: document.getElementById('txAmount').value,
        description: document.getElementById('txDesc').value.trim(),
        sourceApp: document.getElementById('txApp').value,
        category: document.getElementById('txCategory').value,
        dateTime: document.getElementById('txDate').value,
        paymentMethod: document.getElementById('txMethod').value,
        sourceChannel: 'Manual'
      });
      e.target.reset();
      closeModal('paymentModal');
      toast('Payment saved');
      render();
    });

    // SMS / Email import
    document.getElementById('loadSampleSmsBtn').addEventListener('click', () => {
      document.getElementById('smsTextInput').value = [
        'Rs.420.00 debited from A/c **1234 via UPI/WhatsApp to Swiggy Ref 987654321',
        'INR 3000.00 debited for Groww SIP via Bank Ref 112233445',
        'Rs 190.00 paid via FamPay to Metro Card Ref 556677889'
      ].join('\n');
    });

    document.getElementById('previewSmsBtn').addEventListener('click', () => {
      pendingSmsItems = window.StatementImporter.parseSMSText(document.getElementById('smsTextInput').value);
      const list = document.getElementById('importPreviewList');
      const btn = document.getElementById('confirmImportBtn');
      btn.textContent = `Import (${pendingSmsItems.length})`;
      btn.disabled = !pendingSmsItems.length;
      list.innerHTML = pendingSmsItems.map(it => `
        <div class="preview-item">
          <span><strong>${esc(it.description)}</strong> (${esc(it.sourceApp)} • ${esc(it.category)})</span>
          <strong class="${it.type === 'income' ? 'text-income' : 'text-expense'}">${it.type === 'income' ? '+' : '-'}${fmt(it.amount)}</strong>
        </div>
      `).join('');
    });

    document.getElementById('confirmImportBtn').addEventListener('click', () => {
      const ch = document.getElementById('smsChannelSelect').value;
      const res = window.PayTrackStore.bulkImport(pendingSmsItems, ch);
      closeModal('paymentModal');
      toast(`Imported ${res.added} payment(s) via ${ch}`);
      render();
    });

    // CSV import
    document.getElementById('csvFileInput').addEventListener('change', e => {
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        pendingCsvItems = window.StatementImporter.parseCSV(reader.result);
        const btn = document.getElementById('confirmCsvImportBtn');
        btn.textContent = `Import CSV (${pendingCsvItems.length})`;
        btn.disabled = !pendingCsvItems.length;
        document.getElementById('csvPreviewList').innerHTML = pendingCsvItems.slice(0, 8).map(it => `
          <div class="preview-item">
            <span>${esc(it.description)} (${esc(it.sourceApp)})</span>
            <strong>${fmt(it.amount)}</strong>
          </div>
        `).join('');
      };
      reader.readAsText(file);
    });

    document.getElementById('confirmCsvImportBtn').addEventListener('click', () => {
      const res = window.PayTrackStore.bulkImport(pendingCsvItems, 'CSV');
      closeModal('paymentModal');
      toast(`Imported ${res.added} CSV row(s)`);
      render();
    });

    // Statement filters & CSV export
    document.getElementById('stmtCategoryFilter').addEventListener('change', renderStatement);
    document.getElementById('stmtToggleAllAppsBtn').addEventListener('click', () => {
      selectedPaymentApps.clear();
      renderStatement();
    });

    document.getElementById('exportCsvBtn').addEventListener('click', () => {
      const rows = window.PayTrackStore.getState().transactions;
      const csv = ['Date,Type,App,Source,Category,Description,Amount']
        .concat(rows.map(r => `${r.dateTime},${r.type},${r.sourceApp},${r.sourceChannel},${r.category},"${r.description.replace(/"/g, '""')}",${r.amount}`))
        .join('\n');
      const blob = new Blob([csv], { type: 'text/csv' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'paytrack-statement.csv';
      a.click();
      toast('Statement CSV exported');
    });

    // Stock, Broker & Loan forms
    document.getElementById('stockForm').addEventListener('submit', e => {
      e.preventDefault();
      window.PayTrackStore.addInvestment({
        name: document.getElementById('stkNameInput').value,
        broker: document.getElementById('stkBrokerInput').value,
        sourceChannel: document.getElementById('stkChannelInput').value,
        investedAmount: document.getElementById('stkInvInput').value,
        currentValue: document.getElementById('stkCurInput').value
      });
      e.target.reset();
      closeModal('stockModal');
      toast('Stock / SIP added');
      render();
    });

    document.getElementById('brokerForm').addEventListener('submit', e => {
      e.preventDefault();
      try {
        window.PayTrackStore.addInvestingApp(document.getElementById('brokerNameInput').value);
        e.target.reset();
        closeModal('brokerModal');
        toast('Investing app added');
        render();
      } catch (err) {
        toast(err.message);
      }
    });

    document.getElementById('loanForm').addEventListener('submit', e => {
      e.preventDefault();
      window.PayTrackStore.addLoan({
        personName: document.getElementById('loanPersonInput').value,
        amount: document.getElementById('loanAmountInput').value,
        takenDate: document.getElementById('loanDateInput').value,
        note: document.getElementById('loanNoteInput').value
      });
      e.target.reset();
      closeModal('loanModal');
      toast('Loan added with weekly reminder');
      render();
    });

    document.getElementById('lentForm').addEventListener('submit', e => {
      e.preventDefault();
      window.PayTrackStore.addLend({
        borrowerName: document.getElementById('lentBorrowerInput').value,
        amount: document.getElementById('lentAmountInput').value,
        givenDate: document.getElementById('lentDateInput').value,
        note: document.getElementById('lentNoteInput').value
      });
      e.target.reset();
      closeModal('lentModal');
      toast('Money lent entry saved');
      render();
    });

    document.getElementById('reminderForm').addEventListener('submit', e => {
      e.preventDefault();
      window.PayTrackStore.addReminder({
        title: document.getElementById('remTitleInput').value,
        amount: document.getElementById('remAmountInput').value,
        dueDay: document.getElementById('remDueDayInput').value,
        category: document.getElementById('remCategoryInput').value,
        sourceApp: document.getElementById('remAppInput').value
      });
      e.target.reset();
      closeModal('reminderModal');
      toast('Monthly reminder added');
      render();
    });

    function openRecordModal(kind, id) {
      const state = window.PayTrackStore.getState();
      const list = kind === 'loan' ? state.loans : state.lends;
      const item = list.find(x => x.id === id);
      if (!item) return;

      recordTarget = { kind, id, action: 'repay' };
      const name = kind === 'loan' ? item.personName : item.borrowerName;
      document.getElementById('recordCaseTitle').textContent = `Record — ${name}`;
      document.getElementById('recordCaseSub').textContent = `Current Balance: ${fmt(item.amount)} ${item.settled ? '(Closed)' : ''}`;
      document.getElementById('recActionRepayBtn').textContent = kind === 'loan' ? 'Paid Back (- ₹)' : 'Received Back (- ₹)';
      document.getElementById('recActionAddBtn').textContent = kind === 'loan' ? 'Took More (+ ₹)' : 'Gave More (+ ₹)';
      document.getElementById('recActionRepayBtn').classList.add('active');
      document.getElementById('recActionAddBtn').classList.remove('active');
      document.getElementById('recCaseAmountInput').value = '';
      document.getElementById('recCaseNoteInput').value = '';

      const histEl = document.getElementById('recordCaseHistory');
      const hist = item.history || [];
      histEl.innerHTML = hist.length
        ? hist.map(h => `
            <div class="preview-item">
              <span>${h.date} • ${h.action === 'repay' ? 'Returned' : 'Added'}${h.note ? ` (${esc(h.note)})` : ''}</span>
              <strong class="${h.action === 'repay' ? 'text-income' : 'text-expense'}">${h.action === 'repay' ? '-' : '+'}${fmt(h.amount)} → ${fmt(h.balanceAfter)}</strong>
            </div>
          `).join('')
        : `<div class="sub">No partial updates recorded yet.</div>`;

      openModal('recordCaseModal');
    }

    document.getElementById('recActionRepayBtn').addEventListener('click', () => {
      recordTarget.action = 'repay';
      document.getElementById('recActionRepayBtn').classList.add('active');
      document.getElementById('recActionAddBtn').classList.remove('active');
    });
    document.getElementById('recActionAddBtn').addEventListener('click', () => {
      recordTarget.action = 'add';
      document.getElementById('recActionAddBtn').classList.add('active');
      document.getElementById('recActionRepayBtn').classList.remove('active');
    });

    document.getElementById('recordCaseForm').addEventListener('submit', e => {
      e.preventDefault();
      try {
        const updated = window.PayTrackStore.recordCaseUpdate(
          recordTarget.kind,
          recordTarget.id,
          recordTarget.action,
          document.getElementById('recCaseAmountInput').value,
          document.getElementById('recCaseNoteInput').value
        );
        closeModal('recordCaseModal');
        toast(updated.settled ? 'Balance cleared — case marked completed!' : `Updated balance: ${fmt(updated.amount)}`);
        render();
      } catch (err) {
        toast(err.message);
      }
    });

    // Settings
    function triggerUnderlineGrow(id) {
      const line = document.getElementById(id);
      if (!line) return;
      line.classList.remove('grow');
      void line.offsetWidth;
      line.classList.add('grow');
    }

    document.getElementById('darkModeSwitch').addEventListener('change', e => {
      document.body.classList.add('palette-morph');
      const theme = e.target.checked ? 'dark' : 'light';
      document.documentElement.setAttribute('data-theme', theme);
      localStorage.setItem('paytrack_theme', theme);
      triggerUnderlineGrow('themeHeaderUnderline');
      setTimeout(() => document.body.classList.remove('palette-morph'), 600);
    });

    document.getElementById('fxTransitionSelect').addEventListener('change', e => {
      fxSettings.transition = e.target.value;
      applyFxSettings();
      switchTab('settings');
      toast(`Transition set to ${e.target.options[e.target.selectedIndex].text}`);
    });
    document.getElementById('fxSpeedSelect').addEventListener('change', e => {
      fxSettings.speed = e.target.value;
      applyFxSettings();
      toast('Animation speed updated');
    });
    document.getElementById('fxOrbsSwitch').addEventListener('change', e => {
      fxSettings.orbs = e.target.checked;
      applyFxSettings();
    });
    document.getElementById('fxSpotlightSwitch').addEventListener('change', e => {
      fxSettings.spotlight = e.target.checked;
      applyFxSettings();
    });

    function openPinModal(mode, title, onVerified = null) {
      pinModalState = { mode, onVerified };
      const hasPin = window.PayTrackStore.hasPin();
      document.getElementById('pinModalTitle').textContent = title;
      document.getElementById('pinCurrentGroup').classList.toggle('hidden', !(mode === 'set' && hasPin));
      document.getElementById('pinValueLabel').textContent = mode === 'set' ? 'New 4-Digit PIN' : 'Enter 4-Digit PIN to Unlock';
      document.getElementById('pinCurrentInput').value = '';
      document.getElementById('pinValueInput').value = '';
      openModal('pinModal');
    }

    function runWithPin(title, actionFn) {
      if (window.PayTrackStore.hasPin()) {
        openPinModal('verify', title, actionFn);
      } else {
        actionFn();
      }
    }

    document.getElementById('openSetPinBtn').addEventListener('click', () => {
      const hasPin = window.PayTrackStore.hasPin();
      openPinModal('set', hasPin ? 'Change Security PIN' : 'Set 4-Digit Security PIN');
    });

    document.getElementById('pinForm').addEventListener('submit', async e => {
      e.preventDefault();
      const val = document.getElementById('pinValueInput').value.trim();
      if (pinModalState.mode === 'set') {
        if (window.PayTrackStore.hasPin()) {
          const cur = document.getElementById('pinCurrentInput').value.trim();
          if (!(await window.PayTrackStore.verifyPin(cur))) {
            toast('Current PIN is incorrect');
            return;
          }
        }
        try {
          await window.PayTrackStore.setPin(val);
          closeModal('pinModal');
          toast('Security PIN saved');
          renderSettings();
        } catch (err) {
          toast(err.message);
        }
      } else {
        if (!(await window.PayTrackStore.verifyPin(val))) {
          toast('Incorrect Security PIN');
          return;
        }
        closeModal('pinModal');
        if (typeof pinModalState.onVerified === 'function') pinModalState.onVerified();
      }
    });

    document.getElementById('resetDemoBtn').addEventListener('click', () => {
      runWithPin('Enter PIN to Restore Demo', () => {
        window.PayTrackStore.resetDemo();
        toast('Demo data restored');
        render();
      });
    });

    document.getElementById('clearAllDataBtn').addEventListener('click', () => {
      runWithPin('Enter PIN to Clear All Data', () => {
        window.PayTrackStore.clearAllData();
        toast('All data cleared — starting fresh from ₹0');
        render();
      });
    });

    // Delegated clicks & toggles
    document.addEventListener('click', e => {
      const payApp = e.target.closest('[data-pay-app]');
      if (payApp) {
        const id = payApp.dataset.payApp;
        if (id === '__ALL__' || selectedPaymentApps.has(id)) {
          selectedPaymentApps.clear();
        } else {
          selectedPaymentApps.clear();
          selectedPaymentApps.add(id);
        }
        renderStatement();
        return;
      }
      const delTx = e.target.closest('[data-del-tx]');
      if (delTx) {
        if (confirm('Delete this payment?')) { window.PayTrackStore.deleteTransaction(delTx.dataset.delTx); render(); }
        return;
      }

      const delInv = e.target.closest('[data-del-inv]');
      if (delInv) {
        if (confirm('Delete this investment?')) { window.PayTrackStore.deleteInvestment(delInv.dataset.delInv); render(); }
        return;
      }

      const togLoan = e.target.closest('[data-toggle-loan]');
      if (togLoan) {
        try { window.PayTrackStore.toggleLoanSettled(togLoan.dataset.toggleLoan); render(); }
        catch (err) { toast(err.message); }
        return;
      }

      const delLoan = e.target.closest('[data-del-loan]');
      if (delLoan) {
        if (confirm('Delete this loan entry?')) { window.PayTrackStore.deleteLoan(delLoan.dataset.delLoan); render(); }
        return;
      }

      const togLend = e.target.closest('[data-toggle-lend]');
      if (togLend) {
        try { window.PayTrackStore.toggleLendSettled(togLend.dataset.toggleLend); render(); }
        catch (err) { toast(err.message); }
        return;
      }

      const delLend = e.target.closest('[data-del-lend]');
      if (delLend) {
        if (confirm('Delete this money lent entry?')) { window.PayTrackStore.deleteLend(delLend.dataset.delLend); render(); }
        return;
      }

      const recLoan = e.target.closest('[data-record-loan]');
      if (recLoan) { openRecordModal('loan', recLoan.dataset.recordLoan); return; }

      const recLend = e.target.closest('[data-record-lend]');
      if (recLend) { openRecordModal('lend', recLend.dataset.recordLend); return; }

      const payRem = e.target.closest('[data-pay-rem]');
      if (payRem) {
        const monthKey = `${activeYear}-${String(activeMonth + 1).padStart(2, '0')}`;
        window.PayTrackStore.markReminderPaid(payRem.dataset.payRem, monthKey);
        toast('Reminder marked paid & logged to Statement');
        render();
        return;
      }

      const delRem = e.target.closest('[data-del-rem]');
      if (delRem) {
        if (confirm('Delete this reminder?')) { window.PayTrackStore.deleteReminder(delRem.dataset.delRem); render(); }
        return;
      }

      const calDay = e.target.closest('[data-cal-day]');
      if (calDay) {
        selectedCalDate = calDay.dataset.calDay;
        renderCalendarModal();
        return;
      }

      const palBtn = e.target.closest('[data-pick-palette]');
      if (palBtn) {
        const rect = palBtn.getBoundingClientRect();
        const wx = `${Math.round(rect.left + rect.width / 2)}px`;
        const wy = `${Math.round(rect.top + rect.height / 2)}px`;
        document.body.classList.add('palette-morph');
        applyPalette(palBtn.dataset.pickPalette);
        const pal = PALETTES.find(x => x.id === activePaletteId);
        const wave = document.getElementById('paletteWave');
        if (wave && pal) {
          wave.style.setProperty('--wx', wx);
          wave.style.setProperty('--wy', wy);
          wave.style.setProperty('--wave-color', hexToRgba(pal.primary, 0.36));
          wave.classList.remove('burst');
          void wave.offsetWidth;
          wave.classList.add('burst');
        }
        renderSettings();
        const line = document.getElementById('paletteHeaderUnderline');
        if (line) {
          line.classList.remove('grow');
          void line.offsetWidth;
          line.classList.add('grow');
        }
        setTimeout(() => document.body.classList.remove('palette-morph'), 600);
        toast('Color palette applied');
      }
    });

    document.addEventListener('change', e => {
      const ds = e.target.closest('[data-toggle-ds]');
      if (ds) {
        window.PayTrackStore.toggleDataSource(ds.dataset.toggleDs);
        toast('Data source updated');
        return;
      }
      const brk = e.target.closest('[data-toggle-broker]');
      if (brk) {
        window.PayTrackStore.toggleInvestingApp(brk.dataset.toggleBroker);
        renderStocks();
      }
    });
  }

  function init() {
    const theme = localStorage.getItem('paytrack_theme') || 'light';
    document.documentElement.setAttribute('data-theme', theme);
    applyPalette(localStorage.getItem(PALETTE_KEY) || 'ocean-cyan');
    loadFxSettings();
    window.PayTrackStore.load();
    selectedCalDate = window.PayTrackStore.localDateStr();
    populateStaticDropdowns();
    bindEvents();
    initCursorReactivity();
    window.addEventListener('resize', positionGlider);
    switchTab('statement');
  }

  function initCursorReactivity() {
    if (!window.matchMedia || !window.matchMedia('(hover: hover)').matches) return;
    const bg = document.querySelector('.liquid-bg');
    let rafId = null;
    document.addEventListener('pointermove', e => {
      if (rafId) return;
      rafId = requestAnimationFrame(() => {
        rafId = null;
        if (bg) {
          const px = ((e.clientX / window.innerWidth) - 0.5) * -28;
          const py = ((e.clientY / window.innerHeight) - 0.5) * -28;
          bg.style.setProperty('--px', `${px.toFixed(1)}px`);
          bg.style.setProperty('--py', `${py.toFixed(1)}px`);
        }
        const target = e.target.closest('.list-row, .kpi-card, .card, .broker-card, .rem-card');
        if (target) {
          const rect = target.getBoundingClientRect();
          target.style.setProperty('--mx', `${(e.clientX - rect.left).toFixed(0)}px`);
          target.style.setProperty('--my', `${(e.clientY - rect.top).toFixed(0)}px`);
        }
      });
    }, { passive: true });
  }

  document.addEventListener('DOMContentLoaded', init);
})();
