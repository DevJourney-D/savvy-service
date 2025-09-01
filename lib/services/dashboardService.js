const db = require('../db');

class DashboardService {
  async getDashboardSummary(userId, month = null, year = null) {
    // Use current month/year if not provided
    const now = new Date();
    const targetMonth = month || (now.getMonth() + 1);
    const targetYear = year || now.getFullYear();
    
    // Get monthly summary
    const monthlyResult = await db.query(
      `SELECT 
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as total_income,
         COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as total_expenses,
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END), 0) as net_amount,
         COUNT(*) as total_transactions
       FROM transactions 
       WHERE user_id = $1 
         AND EXTRACT(MONTH FROM transaction_date) = $2 
         AND EXTRACT(YEAR FROM transaction_date) = $3`,
      [userId, targetMonth, targetYear]
    );

    // Get recent transactions (last 10)
    const recentTransactions = await db.query(
      `SELECT t.*, 
             c.name as category_name, c.icon_name, c.color_hex,
             a.name as account_name
       FROM transactions t
       JOIN categories c ON t.category_id = c.id
       JOIN accounts a ON t.account_id = a.id
       WHERE t.user_id = $1
       ORDER BY t.transaction_date DESC, t.created_at DESC
       LIMIT 10`,
      [userId]
    );

    // Get category breakdown for current month
    const categoryBreakdown = await db.query(
      `SELECT 
         c.id,
         c.name,
         c.icon_name,
         c.color_hex,
         t.type,
         COUNT(t.id) as transaction_count,
         SUM(t.amount) as total_amount,
         ROUND((SUM(t.amount) * 100.0 / SUM(SUM(t.amount)) OVER (PARTITION BY t.type)), 2) as percentage
       FROM transactions t
       JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1 
         AND EXTRACT(MONTH FROM t.transaction_date) = $2 
         AND EXTRACT(YEAR FROM t.transaction_date) = $3
       GROUP BY c.id, c.name, c.icon_name, c.color_hex, t.type
       HAVING SUM(t.amount) > 0
       ORDER BY t.type, total_amount DESC`,
      [userId, targetMonth, targetYear]
    );

    // Get account balances
    const accountBalances = await db.query(
      `SELECT a.id, a.name, a.type,
             COALESCE(
               a.initial_balance + COALESCE(SUM(
                 CASE 
                   WHEN t.type = 'income' THEN t.amount 
                   WHEN t.type = 'expense' THEN -t.amount 
                   ELSE 0 
                 END
               ), 0), 
               a.initial_balance
             ) as current_balance
       FROM accounts a
       LEFT JOIN transactions t ON a.id = t.account_id
       WHERE a.user_id = $1
       GROUP BY a.id, a.name, a.type, a.initial_balance
       ORDER BY current_balance DESC`,
      [userId]
    );

    return {
      period: {
        month: targetMonth,
        year: targetYear,
        month_name: new Date(targetYear, targetMonth - 1).toLocaleString('th-TH', { month: 'long' })
      },
      summary: monthlyResult.rows[0],
      recent_transactions: recentTransactions.rows,
      category_breakdown: categoryBreakdown.rows,
      account_balances: accountBalances.rows
    };
  }

  async getMonthlyTrend(userId, months = 6) {
    const result = await db.query(
      `SELECT 
         EXTRACT(YEAR FROM transaction_date) as year,
         EXTRACT(MONTH FROM transaction_date) as month,
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as income,
         COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as expenses,
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE -amount END), 0) as net
       FROM transactions 
       WHERE user_id = $1 
         AND transaction_date >= CURRENT_DATE - INTERVAL '${months} months'
       GROUP BY EXTRACT(YEAR FROM transaction_date), EXTRACT(MONTH FROM transaction_date)
       ORDER BY year DESC, month DESC`,
      [userId]
    );

    return result.rows;
  }

  async getQuickStats(userId) {
    // Get overall stats
    const overallStats = await db.query(
      `SELECT 
         COUNT(DISTINCT a.id) as total_accounts,
         COUNT(t.id) as total_transactions,
         COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0) as total_income,
         COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0) as total_expenses,
         MIN(t.transaction_date) as first_transaction_date,
         MAX(t.transaction_date) as last_transaction_date
       FROM accounts a
       LEFT JOIN transactions t ON a.id = t.account_id AND t.user_id = $1
       WHERE a.user_id = $1`,
      [userId]
    );

    // Get this month vs last month comparison
    const now = new Date();
    const thisMonth = now.getMonth() + 1;
    const thisYear = now.getFullYear();
    const lastMonth = thisMonth === 1 ? 12 : thisMonth - 1;
    const lastMonthYear = thisMonth === 1 ? thisYear - 1 : thisYear;

    const monthComparison = await db.query(
      `SELECT 
         'this_month' as period,
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as income,
         COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as expenses
       FROM transactions 
       WHERE user_id = $1 
         AND EXTRACT(MONTH FROM transaction_date) = $2 
         AND EXTRACT(YEAR FROM transaction_date) = $3
       UNION ALL
       SELECT 
         'last_month' as period,
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as income,
         COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as expenses
       FROM transactions 
       WHERE user_id = $1 
         AND EXTRACT(MONTH FROM transaction_date) = $4 
         AND EXTRACT(YEAR FROM transaction_date) = $5`,
      [userId, thisMonth, thisYear, lastMonth, lastMonthYear]
    );

    return {
      overall: overallStats.rows[0],
      month_comparison: monthComparison.rows
    };
  }

  async getTopCategories(userId, type = 'expense', limit = 5, period = 'current_month') {
    let dateFilter = '';
    const params = [userId, type];

    if (period === 'current_month') {
      dateFilter = `AND EXTRACT(MONTH FROM t.transaction_date) = EXTRACT(MONTH FROM CURRENT_DATE)
                    AND EXTRACT(YEAR FROM t.transaction_date) = EXTRACT(YEAR FROM CURRENT_DATE)`;
    } else if (period === 'last_30_days') {
      dateFilter = `AND t.transaction_date >= CURRENT_DATE - INTERVAL '30 days'`;
    }

    const result = await db.query(
      `SELECT 
         c.id,
         c.name,
         c.icon_name,
         c.color_hex,
         COUNT(t.id) as transaction_count,
         SUM(t.amount) as total_amount,
         AVG(t.amount) as average_amount
       FROM categories c
       JOIN transactions t ON c.id = t.category_id
       WHERE t.user_id = $1 AND t.type = $2 ${dateFilter}
       GROUP BY c.id, c.name, c.icon_name, c.color_hex
       ORDER BY total_amount DESC
       LIMIT ${limit}`,
      params
    );

    return result.rows;
  }
}

module.exports = new DashboardService();
