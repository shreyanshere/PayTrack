/**
 * UI Rendering & Formatting Module
 */
window.ExpenseUI = (() => {
  function fmt(amount) {
    const sym = window.APP_CONFIG?.CURRENCY_SYMBOL || '₹';
    const abs = Math.abs(Number(amount || 0));
    const formatted = abs.toLocaleString('en-IN', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
    return (Number(amount) < 0 ? '-' : '') + sym + formatted;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function toast(msg, type = 'info') {
    const container = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3400);
  }

  function getMonthKey(year, monthIndex) {
    return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
  }

  function isSameMonth(dateStr, year, monthIndex) {
    const d = new Date(dateStr);
    return d.getFullYear() === year && d.getMonth() === monthIndex;
  }

  function buildInsights(transactions, budgets, year, monthIndex) {
    const insights = [];
    const monthTx = transactions.filter(t => isSameMonth(t.dateTime, year, monthIndex));
    const income = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const expense = monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);

    if (income > 0) {
      const ratio = Math.round((expense / income) * 100);
      if (ratio <= 50) {
        insights.push({ type: 'success', icon: '🎯', text: `Great discipline! You've spent only ${ratio}% of your monthly income.` });
      } else if (ratio <= 80) {
        insights.push({ type: 'info', icon: '💡', text: `You've spent ${ratio}% of your monthly income. Aim to keep ${100 - ratio}% in savings.` });
      } else {
        insights.push({ type: 'warning', icon: '⚠️', text: `High spend alert: ${ratio}% of this month's income has been spent.` });
      }
    }

    const monthKey = getMonthKey(year, monthIndex);
    const monthBudgets = budgets.filter(b => b.monthKey === monthKey);
    const catSpend = {};
    monthTx.filter(t => t.type === 'expense').forEach(t => {
      catSpend[t.category] = (catSpend[t.category] || 0) + t.amount;
    });

    monthBudgets.forEach(b => {
      const used = b.category === '__OVERALL__' ? expense : (catSpend[b.category] || 0);
      const pct = Math.round((used / b.limit) * 100);
      const label = b.category === '__OVERALL__' ? 'Monthly Overall' : b.category;
      if (pct >= 100) {
        insights.push({ type: 'danger', icon: '🚨', text: `${label} budget exceeded (${pct}% used: ${fmt(used)} / ${fmt(b.limit)}).` });
      } else if (pct >= 80) {
        insights.push({ type: 'warning', icon: '🔔', text: `${label} budget is at ${pct}% (${fmt(b.limit - used)} remaining).` });
      }
    });

    const topCat = Object.entries(catSpend).sort((a, b) => b[1] - a[1])[0];
    if (topCat && expense > 0) {
      const share = Math.round((topCat[1] / expense) * 100);
      insights.push({ type: 'info', icon: '📊', text: `Top expense category is ${topCat[0]} at ${fmt(topCat[1])} (${share}% of spending).` });
    }

    if (!insights.length) {
      insights.push({ type: 'info', icon: '✨', text: 'Add transactions and set budgets to unlock personalized spending insights.' });
    }
    return insights;
  }

  function renderDashboard(state, year, monthIndex) {
    const txs = state.transactions;
    const allIncome = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const allExpense = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const totalBalance = allIncome - allExpense;

    const monthTx = txs.filter(t => isSameMonth(t.dateTime, year, monthIndex));
    const mIncome = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const mExpense = monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const mSavings = mIncome - mExpense;

    const expPct = mIncome > 0 ? Math.min(999, Math.round((mExpense / mIncome) * 100)) : (mExpense > 0 ? 100 : 0);
    const savRate = mIncome > 0 ? Math.max(-100, Math.round((mSavings / mIncome) * 100)) : 0;

    document.getElementById('kpiTotalBalance').textContent = fmt(totalBalance);
    document.getElementById('kpiTotalIncome').textContent = fmt(mIncome);
    document.getElementById('kpiTotalExpense').textContent = fmt(mExpense);
    document.getElementById('kpiMonthlySavings').textContent = fmt(mSavings);
    document.getElementById('kpiMonthlySavings').className = `kpi-value ${mSavings >= 0 ? 'text-income' : 'text-expense'}`;
    document.getElementById('kpiExpenseRatioSub').textContent = mIncome > 0 ? `${expPct}% of income spent` : 'No income logged this month';
    document.getElementById('kpiSavingsRate').textContent = `${savRate}% saved`;
    document.getElementById('expenseRatioBar').style.width = `${Math.min(100, Math.max(0, expPct))}%`;

    const insights = buildInsights(txs, state.budgets, year, monthIndex);
    document.getElementById('dashboardInsights').innerHTML = insights.slice(0, 3).map(ins => `
      <div class="insight-pill ${ins.type}">
        <span>${ins.icon}</span>
        <span>${escapeHtml(ins.text)}</span>
      </div>
    `).join('');

    renderTxList('recentTxList', txs.slice(0, 6), true);

    window.ExpenseCharts.renderMonthlyExpenseChart(txs, year, monthIndex);
    window.ExpenseCharts.renderCategoryPieChart(txs, year, monthIndex);
    window.ExpenseCharts.renderIncomeVsExpenseChart(txs, year, monthIndex);
  }

  function renderTxList(containerId, list, compact = false) {
    const el = document.getElementById(containerId);
    if (!el) return;
    if (!list.length) {
      el.innerHTML = `<div class="empty-state">No transactions found for this selection.</div>`;
      return;
    }

    el.innerHTML = list.map(tx => {
      const cat = window.ExpenseStore.getCategoryMeta(tx.category);
      const appMeta = window.ExpenseStore.getSourceAppMeta(tx.sourceApp);
      const dt = new Date(tx.dateTime);
      const dateStr = dt.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: compact ? undefined : 'numeric' });
      const timeStr = dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      const sign = tx.type === 'income' ? '+' : '-';
      const amtClass = tx.type === 'income' ? 'text-income' : 'text-expense';

      return `
        <div class="tx-item">
          <div class="tx-left">
            <div class="tx-cat-icon" style="background: ${cat.color}20; color: ${cat.color}">${cat.emoji}</div>
            <div class="tx-meta">
              <div class="tx-title">${escapeHtml(tx.description)}</div>
              <div class="tx-sub">
                <span>${escapeHtml(tx.category)}</span>
                <span>•</span>
                <span>${dateStr}, ${timeStr}</span>
                <span class="method-badge">${escapeHtml(tx.paymentMethod)}</span>
                <span class="app-badge" style="background: ${appMeta.color}18; color: ${appMeta.color}">${appMeta.emoji} ${escapeHtml(appMeta.name)}</span>
              </div>
            </div>
          </div>
          <div class="tx-right">
            <span class="tx-amount ${amtClass}">${sign}${fmt(tx.amount)}</span>
            <div class="tx-actions">
              <button class="tx-action-btn edit" data-edit-tx="${tx.id}" title="Edit" aria-label="Edit">✎</button>
              <button class="tx-action-btn delete" data-delete-tx="${tx.id}" title="Delete" aria-label="Delete">✕</button>
            </div>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderBudgets(state, year, monthIndex) {
    const monthKey = getMonthKey(year, monthIndex);
    const monthTx = state.transactions.filter(t => t.type === 'expense' && isSameMonth(t.dateTime, year, monthIndex));
    const totalSpent = monthTx.reduce((s, t) => s + t.amount, 0);

    const catSpend = {};
    monthTx.forEach(t => { catSpend[t.category] = (catSpend[t.category] || 0) + t.amount; });

    const monthBudgets = state.budgets.filter(b => b.monthKey === monthKey);
    const overall = monthBudgets.find(b => b.category === '__OVERALL__');
    const overallEl = document.getElementById('overallBudgetCard');

    if (overall) {
      const pct = Math.round((totalSpent / overall.limit) * 100);
      const cls = pct >= 100 ? 'exceeded' : (pct >= 80 ? 'warning' : '');
      overallEl.innerHTML = `
        <div class="budget-top">
          <div class="budget-title"><span>🛡️</span><span>Overall Monthly Budget</span></div>
          <div>
            <strong>${fmt(totalSpent)}</strong> / ${fmt(overall.limit)} (${pct}%)
            <button class="tx-action-btn delete" style="display:inline-grid;margin-left:8px" data-delete-budget="${overall.id}" title="Remove budget">✕</button>
          </div>
        </div>
        <div class="budget-bar"><div class="budget-bar-fill ${cls}" style="width:${Math.min(100, pct)}%"></div></div>
        ${pct >= 100 ? `<div class="budget-alert exceeded">Budget exceeded by ${fmt(totalSpent - overall.limit)}!</div>` :
          pct >= 80 ? `<div class="budget-alert warning">Approaching limit — ${fmt(overall.limit - totalSpent)} remaining.</div>` :
          `<div class="card-sub">${fmt(overall.limit - totalSpent)} remaining for this month.</div>`}
      `;
    } else {
      overallEl.innerHTML = `
        <div class="budget-top">
          <div>
            <h3>No Overall Monthly Budget Set</h3>
            <p class="card-sub">Current spending this month: <strong>${fmt(totalSpent)}</strong></p>
          </div>
          <button class="btn btn-primary btn-sm" id="quickSetOverallBudgetBtn">Set Monthly Limit</button>
        </div>
      `;
    }

    const catBudgets = monthBudgets.filter(b => b.category !== '__OVERALL__');
    const grid = document.getElementById('categoryBudgetGrid');
    if (!catBudgets.length) {
      grid.innerHTML = `<div class="card empty-state" style="grid-column:1/-1">No category budgets set for this month. Click "+ Set Budget" to create one.</div>`;
      return;
    }

    grid.innerHTML = catBudgets.map(b => {
      const meta = window.ExpenseStore.getCategoryMeta(b.category);
      const used = catSpend[b.category] || 0;
      const pct = Math.round((used / b.limit) * 100);
      const cls = pct >= 100 ? 'exceeded' : (pct >= 80 ? 'warning' : '');
      return `
        <div class="budget-item-card">
          <div class="budget-top">
            <div class="budget-title"><span>${meta.emoji}</span><span>${escapeHtml(b.category)}</span></div>
            <button class="tx-action-btn delete" data-delete-budget="${b.id}" title="Delete budget">✕</button>
          </div>
          <div class="card-sub"><strong>${fmt(used)}</strong> of ${fmt(b.limit)} (${pct}%)</div>
          <div class="budget-bar"><div class="budget-bar-fill ${cls}" style="width:${Math.min(100, pct)}%"></div></div>
          ${pct >= 100 ? `<div class="budget-alert exceeded">Exceeded by ${fmt(used - b.limit)}</div>` :
            pct >= 80 ? `<div class="budget-alert warning">Near limit: ${fmt(b.limit - used)} left</div>` :
            `<div class="card-sub">${fmt(b.limit - used)} remaining</div>`}
        </div>
      `;
    }).join('');
  }

  function renderAnalytics(state, year, monthIndex) {
    const txs = state.transactions;
    const monthExp = txs.filter(t => t.type === 'expense' && isSameMonth(t.dateTime, year, monthIndex));
    const totalMonthExp = monthExp.reduce((s, t) => s + t.amount, 0);

    const catTotals = {};
    monthExp.forEach(t => { catTotals[t.category] = (catTotals[t.category] || 0) + t.amount; });
    const top = Object.entries(catTotals).sort((a, b) => b[1] - a[1])[0];

    document.getElementById('anaTopCategory').textContent = top ? top[0] : '—';
    document.getElementById('anaTopCategorySub').textContent = top ? `${fmt(top[1])} (${Math.round((top[1] / totalMonthExp) * 100)}%)` : 'No expenses this month';

    const now = new Date();
    const isCurrentMonth = now.getFullYear() === year && now.getMonth() === monthIndex;
    const daysElapsed = isCurrentMonth ? now.getDate() : new Date(year, monthIndex + 1, 0).getDate();
    document.getElementById('anaAvgDaily').textContent = fmt(totalMonthExp / Math.max(1, daysElapsed));
    document.getElementById('anaAvgDailySub').textContent = `Across ${daysElapsed} days`;

    const yearlyExp = txs
      .filter(t => t.type === 'expense' && new Date(t.dateTime).getFullYear() === year)
      .reduce((s, t) => s + t.amount, 0);
    document.getElementById('anaYearlyExpense').textContent = fmt(yearlyExp);
    document.getElementById('anaYearlySub').textContent = `Total in ${year}`;

    const prevDate = new Date(year, monthIndex - 1, 1);
    const prevExp = txs
      .filter(t => t.type === 'expense' && isSameMonth(t.dateTime, prevDate.getFullYear(), prevDate.getMonth()))
      .reduce((s, t) => s + t.amount, 0);

    const momEl = document.getElementById('anaMoM');
    if (prevExp > 0) {
      const diffPct = Math.round(((totalMonthExp - prevExp) / prevExp) * 100);
      momEl.textContent = `${diffPct > 0 ? '+' : ''}${diffPct}%`;
      momEl.className = `kpi-value sm ${diffPct > 0 ? 'text-expense' : 'text-income'}`;
      document.getElementById('anaMoMSub').textContent = `vs ${fmt(prevExp)} last month`;
    } else {
      momEl.textContent = '—';
      momEl.className = 'kpi-value sm';
      document.getElementById('anaMoMSub').textContent = 'No prior month data';
    }

    const insights = buildInsights(txs, state.budgets, year, monthIndex);
    document.getElementById('analyticsInsightsList').innerHTML = insights.map(ins => `
      <div class="insight-pill ${ins.type}">
        <span>${ins.icon}</span>
        <span>${escapeHtml(ins.text)}</span>
      </div>
    `).join('');

    window.ExpenseCharts.renderAnalyticsCharts(txs, year, monthIndex);
  }

  function renderRecurring(state) {
    const grid = document.getElementById('recurringGrid');
    if (!state.recurring.length) {
      grid.innerHTML = `<div class="card empty-state" style="grid-column:1/-1">No subscriptions or SIPs configured yet. Click "+ Add Recurring" to automate them.</div>`;
      return;
    }

    grid.innerHTML = state.recurring.map(r => {
      const meta = window.ExpenseStore.getCategoryMeta(r.category);
      const amtClass = r.type === 'income' ? 'text-income' : 'text-expense';
      return `
        <div class="recurring-card">
          <div class="rec-top">
            <div class="budget-title"><span>${meta.emoji}</span><span>${escapeHtml(r.description)}</span></div>
            <span class="freq-badge">${escapeHtml(r.frequency)}</span>
          </div>
          <div class="kpi-value sm ${amtClass}">${r.type === 'income' ? '+' : '-'}${fmt(r.amount)}</div>
          <div class="card-sub">${escapeHtml(r.category)} • ${escapeHtml(r.paymentMethod)}</div>
          <div class="card-sub">Next due: <strong>${r.nextDueDate}</strong> • Status: <strong>${r.active ? 'Active' : 'Paused'}</strong></div>
          <div class="header-actions" style="margin-top:6px">
            <button class="btn btn-outline btn-sm" data-run-rec="${r.id}">Log Now</button>
            <button class="btn btn-ghost btn-sm" data-toggle-rec="${r.id}">${r.active ? 'Pause' : 'Resume'}</button>
            <button class="btn btn-ghost btn-sm text-expense" data-delete-rec="${r.id}">Delete</button>
          </div>
        </div>
      `;
    }).join('');
  }

  function renderCalendar(state, year, monthIndex, selectedDateStr) {
    const grid = document.getElementById('calendarGrid');
    const firstDay = new Date(year, monthIndex, 1).getDay();
    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const todayStr = new Date().toISOString().slice(0, 10);

    const byDay = {};
    state.transactions.forEach(t => {
      if (!isSameMonth(t.dateTime, year, monthIndex)) return;
      const dayKey = t.dateTime.slice(0, 10);
      if (!byDay[dayKey]) byDay[dayKey] = { income: 0, expense: 0, list: [] };
      if (t.type === 'income') byDay[dayKey].income += t.amount;
      else byDay[dayKey].expense += t.amount;
      byDay[dayKey].list.push(t);
    });

    let html = '';
    for (let i = 0; i < firstDay; i++) {
      html += `<div class="cal-cell empty"></div>`;
    }

    for (let day = 1; day <= daysInMonth; day++) {
      const dateStr = `${year}-${String(monthIndex + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
      const info = byDay[dateStr];
      const classes = ['cal-cell'];
      if (dateStr === todayStr) classes.push('today');
      if (dateStr === selectedDateStr) classes.push('selected');

      html += `
        <div class="${classes.join(' ')}" data-cal-date="${dateStr}">
          <span class="cal-day">${day}</span>
          <div class="cal-amounts">
            ${info && info.income > 0 ? `<span class="text-income">+${fmt(info.income)}</span>` : ''}
            ${info && info.expense > 0 ? `<span class="text-expense">-${fmt(info.expense)}</span>` : ''}
          </div>
        </div>
      `;
    }
    grid.innerHTML = html;

    const titleEl = document.getElementById('calendarSelectedDateTitle');
    if (selectedDateStr) {
      titleEl.textContent = `Transactions on ${selectedDateStr}`;
      renderTxList('calendarDayTxList', byDay[selectedDateStr]?.list || []);
    } else {
      titleEl.textContent = 'Select a day on the calendar';
      renderTxList('calendarDayTxList', []);
    }
  }

  function renderStatement(state, year, monthIndex, selectedApps, catFilter = 'all') {
    const apps = window.ExpenseStore.getSourceApps();
    const selectorEl = document.getElementById('statementAppSelector');
    selectorEl.innerHTML = apps.map(a => {
      const active = selectedApps.has(a.id);
      return `<button type="button" class="app-chip ${active ? 'active' : ''}" data-stmt-app="${escapeHtml(a.id)}">${a.emoji} ${escapeHtml(a.name)}</button>`;
    }).join('');

    const monthTx = state.transactions.filter(t => {
      if (!isSameMonth(t.dateTime, year, monthIndex)) return false;
      const appId = t.sourceApp || 'Manual';
      if (!selectedApps.has(appId)) return false;
      if (catFilter !== 'all' && t.category !== catFilter) return false;
      return true;
    });

    const inflow = monthTx.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const outflow = monthTx.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const net = inflow - outflow;

    document.getElementById('stmtTotalInflow').textContent = fmt(inflow);
    document.getElementById('stmtTotalOutflow').textContent = fmt(outflow);
    const netEl = document.getElementById('stmtNetFlow');
    netEl.textContent = fmt(net);
    netEl.className = `kpi-value sm ${net >= 0 ? 'text-income' : 'text-expense'}`;
    document.getElementById('stmtTxCountSub').textContent = `${monthTx.length} entries across ${selectedApps.size} app(s)`;

    const appStats = {};
    monthTx.forEach(t => {
      const appId = t.sourceApp || 'Manual';
      if (!appStats[appId]) appStats[appId] = { inflow: 0, outflow: 0, count: 0 };
      if (t.type === 'income') appStats[appId].inflow += t.amount;
      else appStats[appId].outflow += t.amount;
      appStats[appId].count++;
    });

    const sortedApps = Object.entries(appStats).sort((a, b) => (b[1].outflow + b[1].inflow) - (a[1].outflow + a[1].inflow));
    const topApp = sortedApps[0];
    document.getElementById('stmtTopApp').textContent = topApp ? topApp[0] : '—';
    document.getElementById('stmtTopAppSub').textContent = topApp ? `${topApp[1].count} tx • ${fmt(topApp[1].outflow)} spent` : 'No data';

    const breakdownEl = document.getElementById('statementAppBreakdown');
    if (!sortedApps.length) {
      breakdownEl.innerHTML = `<div class="empty-state" style="grid-column:1/-1">No payments for the selected apps in this month.</div>`;
    } else {
      breakdownEl.innerHTML = sortedApps.map(([appId, st]) => {
        const meta = window.ExpenseStore.getSourceAppMeta(appId);
        return `
          <div class="app-stat-card">
            <div class="app-stat-top">
              <span>${meta.emoji} ${escapeHtml(meta.name)}</span>
              <span class="card-sub">${st.count} tx</span>
            </div>
            <div class="card-sub">Out: <strong class="text-expense">${fmt(st.outflow)}</strong></div>
            <div class="card-sub">In: <strong class="text-income">${fmt(st.inflow)}</strong></div>
          </div>
        `;
      }).join('');
    }

    renderTxList('statementTxList', monthTx);
  }

  return {
    fmt,
    toast,
    getMonthKey,
    renderDashboard,
    renderTxList,
    renderStatement,
    renderBudgets,
    renderAnalytics,
    renderRecurring,
    renderCalendar
  };
})();
