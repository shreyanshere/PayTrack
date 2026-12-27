/**
 * Supabase Client Wrapper
 * Handles dynamic initialization from config.js or localStorage,
 * authentication, and table CRUD operations.
 */
window.SupabaseService = (() => {
  const CFG_KEY = 'finflow_sb_config';
  let client = null;

  function getConfig() {
    try {
      const saved = JSON.parse(localStorage.getItem(CFG_KEY) || '{}');
      return {
        url: saved.url || window.APP_CONFIG.SUPABASE_URL || '',
        anonKey: saved.anonKey || window.APP_CONFIG.SUPABASE_ANON_KEY || ''
      };
    } catch {
      return { url: '', anonKey: '' };
    }
  }

  function saveConfig(url, anonKey) {
    localStorage.setItem(CFG_KEY, JSON.stringify({ url: url.trim(), anonKey: anonKey.trim() }));
    client = null;
    return init();
  }

  function init() {
    const { url, anonKey } = getConfig();
    if (!url || !anonKey || !window.supabase) {
      client = null;
      return false;
    }
    try {
      client = window.supabase.createClient(url, anonKey);
      return true;
    } catch (err) {
      console.error('Supabase init failed:', err);
      client = null;
      return false;
    }
  }

  function isConfigured() {
    return Boolean(client);
  }

  async function getUser() {
    if (!client) return null;
    const { data } = await client.auth.getUser();
    return data?.user || null;
  }

  async function signIn(email, password) {
    if (!client) throw new Error('Supabase is not configured');
    const { data, error } = await client.auth.signInWithPassword({ email, password });
    if (error) throw error;
    return data.user;
  }

  async function signUp(email, password) {
    if (!client) throw new Error('Supabase is not configured');
    const { data, error } = await client.auth.signUp({ email, password });
    if (error) throw error;
    return data.user;
  }

  async function signOut() {
    if (!client) return;
    await client.auth.signOut();
  }

  async function fetchAll(userId) {
    if (!client || !userId) return null;
    const [txRes, catRes, budRes, recRes] = await Promise.all([
      client.from('transactions').select('*').eq('user_id', userId).order('date_time', { ascending: false }),
      client.from('categories').select('*').eq('user_id', userId),
      client.from('budgets').select('*').eq('user_id', userId),
      client.from('recurring_transactions').select('*').eq('user_id', userId)
    ]);
    if (txRes.error) throw txRes.error;
    return {
      transactions: (txRes.data || []).map(r => ({
        id: r.id,
        type: r.type,
        amount: Number(r.amount),
        category: r.category,
        description: r.description,
        dateTime: r.date_time,
        paymentMethod: r.payment_method,
        sourceApp: r.source_app || 'Manual',
        referenceId: r.reference_id || null,
        recurringId: r.recurring_id || null
      })),
      customCategories: (catRes.data || []).map(r => ({
        id: r.id,
        name: r.name,
        type: r.type,
        emoji: r.icon || '🏷️',
        color: r.color || '#6366f1'
      })),
      budgets: (budRes.data || []).map(r => ({
        id: r.id,
        monthKey: r.month_key,
        category: r.category,
        limit: Number(r.limit_amount)
      })),
      recurring: (recRes.data || []).map(r => ({
        id: r.id,
        type: r.type,
        amount: Number(r.amount),
        category: r.category,
        description: r.description,
        paymentMethod: r.payment_method,
        frequency: r.frequency,
        nextDueDate: r.next_due_date,
        active: r.active
      }))
    };
  }

  async function upsertTransaction(userId, tx) {
    if (!client || !userId) return;
    const { error } = await client.from('transactions').upsert({
      id: tx.id,
      user_id: userId,
      type: tx.type,
      amount: tx.amount,
      category: tx.category,
      description: tx.description,
      date_time: new Date(tx.dateTime).toISOString(),
      payment_method: tx.paymentMethod,
      source_app: tx.sourceApp || 'Manual',
      reference_id: tx.referenceId || null,
      recurring_id: tx.recurringId || null
    });
    if (error) throw error;
  }

  async function deleteTransaction(userId, id) {
    if (!client || !userId) return;
    const { error } = await client.from('transactions').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
  }

  async function upsertCategory(userId, cat) {
    if (!client || !userId) return;
    const { error } = await client.from('categories').upsert({
      id: cat.id,
      user_id: userId,
      name: cat.name,
      type: cat.type,
      icon: cat.emoji,
      color: cat.color
    });
    if (error) throw error;
  }

  async function upsertBudget(userId, budget) {
    if (!client || !userId) return;
    const { error } = await client.from('budgets').upsert({
      id: budget.id,
      user_id: userId,
      month_key: budget.monthKey,
      category: budget.category,
      limit_amount: budget.limit
    }, { onConflict: 'user_id,month_key,category' });
    if (error) throw error;
  }

  async function deleteBudget(userId, id) {
    if (!client || !userId) return;
    const { error } = await client.from('budgets').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
  }

  async function upsertRecurring(userId, rec) {
    if (!client || !userId) return;
    const { error } = await client.from('recurring_transactions').upsert({
      id: rec.id,
      user_id: userId,
      type: rec.type,
      amount: rec.amount,
      category: rec.category,
      description: rec.description,
      payment_method: rec.paymentMethod,
      frequency: rec.frequency,
      next_due_date: rec.nextDueDate,
      active: rec.active
    });
    if (error) throw error;
  }

  async function deleteRecurring(userId, id) {
    if (!client || !userId) return;
    const { error } = await client.from('recurring_transactions').delete().eq('id', id).eq('user_id', userId);
    if (error) throw error;
  }

  return {
    init,
    getConfig,
    saveConfig,
    isConfigured,
    getUser,
    signIn,
    signUp,
    signOut,
    fetchAll,
    upsertTransaction,
    deleteTransaction,
    upsertCategory,
    upsertBudget,
    deleteBudget,
    upsertRecurring,
    deleteRecurring
  };
})();
