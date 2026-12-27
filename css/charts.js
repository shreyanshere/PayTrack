/**
 * Interactive Charts Module (Chart.js)
 * Renders Dashboard & Analytics charts with theme-aware colors.
 */
window.ExpenseCharts = (() => {
  const instances = {};

  function getThemeColors() {
    const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      text: isDark ? '#94a3b8' : '#64748b',
      grid: isDark ? 'rgba(148, 163, 184, 0.1)' : 'rgba(15, 23, 42, 0.06)',
      surface: isDark ? '#111827' : '#ffffff'
    };
  }

  function destroy(key) {
    if (instances[key]) {
      instances[key].destroy();
      delete instances[key];
    }
  }

  function formatINR(val) {
    return '₹' + Number(val || 0).toLocaleString('en-IN', { maximumFractionDigits: 0 });
  }

  function renderMonthlyExpenseChart(transactions, year, monthIndex) {
    const canvas = document.getElementById('monthlyExpenseChart');
    if (!canvas || !window.Chart) return;
    destroy('monthly');

    const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
    const daily = new Array(daysInMonth).fill(0);
    transactions.forEach(t => {
      if (t.type !== 'expense') return;
      const d = new Date(t.dateTime);
      if (d.getFullYear() === year && d.getMonth() === monthIndex) {
        daily[d.getDate() - 1] += t.amount;
      }
    });

    const labels = daily.map((_, i) => `${i + 1}`);
    const tc = getThemeColors();
    const ctx = canvas.getContext('2d');
    const grad = ctx.createLinearGradient(0, 0, 0, 240);
    grad.addColorStop(0, 'rgba(79, 70, 229, 0.32)');
    grad.addColorStop(1, 'rgba(79, 70, 229, 0.0)');

    instances.monthly = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Daily Expense',
          data: daily,
          borderColor: '#4f46e5',
          backgroundColor: grad,
          borderWidth: 2.5,
          fill: true,
          tension: 0.35,
          pointRadius: 2.5,
          pointHoverRadius: 5
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: { label: c => `Spent: ${formatINR(c.parsed.y)}` }
          }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: tc.text, maxTicksLimit: 10 } },
          y: { grid: { color: tc.grid }, ticks: { color: tc.text, callback: v => formatINR(v) }, beginAtZero: true }
        }
      }
    });
  }

  function renderCategoryPieChart(transactions, year, monthIndex) {
    const canvas = document.getElementById('categoryPieChart');
    if (!canvas || !window.Chart) return;
    destroy('category');

    const map = {};
    transactions.forEach(t => {
      if (t.type !== 'expense') return;
      const d = new Date(t.dateTime);
      if (d.getFullYear() === year && d.getMonth() === monthIndex) {
        map[t.category] = (map[t.category] || 0) + t.amount;
      }
    });

    const entries = Object.entries(map).sort((a, b) => b[1] - a[1]);
    const labels = entries.length ? entries.map(e => e[0]) : ['No Expenses'];
    const data = entries.length ? entries.map(e => e[1]) : [1];
    const colors = entries.length
      ? entries.map(e => window.ExpenseStore.getCategoryMeta(e[0]).color)
      : ['#cbd5e1'];

    const tc = getThemeColors();
    instances.category = new Chart(canvas.getContext('2d'), {
      type: 'doughnut',
      data: {
        labels,
        datasets: [{
          data,
          backgroundColor: colors,
          borderColor: tc.surface,
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: '65%',
        plugins: {
          legend: {
            position: 'bottom',
            labels: { color: tc.text, boxWidth: 12, padding: 12, font: { size: 11 } }
          },
          tooltip: {
            callbacks: {
              label: c => entries.length ? `${c.label}: ${formatINR(c.parsed)}` : 'No expenses this month'
            }
          }
        }
      }
    });
  }

  function getLastNMonthsSeries(transactions, year, monthIndex, count = 6) {
    const months = [];
    for (let i = count - 1; i >= 0; i--) {
      const d = new Date(year, monthIndex - i, 1);
      const y = d.getFullYear();
      const m = d.getMonth();
      const label = d.toLocaleDateString('en-US', { month: 'short', year: '2-digit' });
      let income = 0;
      let expense = 0;
      transactions.forEach(t => {
        const td = new Date(t.dateTime);
        if (td.getFullYear() === y && td.getMonth() === m) {
          if (t.type === 'income') income += t.amount;
          else expense += t.amount;
        }
      });
      months.push({ label, income, expense, savings: income - expense });
    }
    return months;
  }

  function renderIncomeVsExpenseChart(transactions, year, monthIndex) {
    const canvas = document.getElementById('incomeVsExpenseChart');
    if (!canvas || !window.Chart) return;
    destroy('incExp');

    const series = getLastNMonthsSeries(transactions, year, monthIndex, 6);
    const tc = getThemeColors();

    instances.incExp = new Chart(canvas.getContext('2d'), {
      type: 'bar',
      data: {
        labels: series.map(s => s.label),
        datasets: [
          { label: 'Income', data: series.map(s => s.income), backgroundColor: '#10b981', borderRadius: 6 },
          { label: 'Expense', data: series.map(s => s.expense), backgroundColor: '#ef4444', borderRadius: 6 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { position: 'top', labels: { color: tc.text, boxWidth: 12 } },
          tooltip: { callbacks: { label: c => `${c.dataset.label}: ${formatINR(c.parsed.y)}` } }
        },
        scales: {
          x: { grid: { display: false }, ticks: { color: tc.text } },
          y: { grid: { color: tc.grid }, ticks: { color: tc.text, callback: v => formatINR(v) }, beginAtZero: true }
        }
      }
    });
  }

  function renderAnalyticsCharts(transactions, year, monthIndex) {
    const series = getLastNMonthsSeries(transactions, year, monthIndex, 6);
    const tc = getThemeColors();

    const savCanvas = document.getElementById('savingsTrendChart');
    if (savCanvas && window.Chart) {
      destroy('savings');
      instances.savings = new Chart(savCanvas.getContext('2d'), {
        type: 'line',
        data: {
          labels: series.map(s => s.label),
          datasets: [{
            label: 'Net Savings',
            data: series.map(s => s.savings),
            borderColor: '#7c3aed',
            backgroundColor: 'rgba(124, 58, 237, 0.16)',
            fill: true,
            tension: 0.35,
            borderWidth: 2.5
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: c => `Savings: ${formatINR(c.parsed.y)}` } }
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: tc.text } },
            y: { grid: { color: tc.grid }, ticks: { color: tc.text, callback: v => formatINR(v) } }
          }
        }
      });
    }

    const compCanvas = document.getElementById('monthComparisonChart');
    if (compCanvas && window.Chart) {
      destroy('comp');
      instances.comp = new Chart(compCanvas.getContext('2d'), {
        type: 'bar',
        data: {
          labels: series.map(s => s.label),
          datasets: [{
            label: 'Total Expenses',
            data: series.map(s => s.expense),
            backgroundColor: series.map((_, idx) => idx === series.length - 1 ? '#4f46e5' : 'rgba(99, 102, 241, 0.45)'),
            borderRadius: 8
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: c => `Expenses: ${formatINR(c.parsed.y)}` } }
          },
          scales: {
            x: { grid: { display: false }, ticks: { color: tc.text } },
            y: { grid: { color: tc.grid }, ticks: { color: tc.text, callback: v => formatINR(v) }, beginAtZero: true }
          }
        }
      });
    }
  }

  return {
    renderMonthlyExpenseChart,
    renderCategoryPieChart,
    renderIncomeVsExpenseChart,
    renderAnalyticsCharts
  };
})();
