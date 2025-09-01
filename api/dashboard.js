const express = require('express');
const dashboardController = require('../lib/controllers/dashboardController');
const { authenticateToken } = require('../lib/utils/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticateToken);

// Main dashboard endpoint
router.get('/', dashboardController.getDashboard.bind(dashboardController));

// Additional dashboard endpoints
router.get('/trend', dashboardController.getMonthlyTrend.bind(dashboardController));
router.get('/stats', dashboardController.getQuickStats.bind(dashboardController));
router.get('/top-categories', dashboardController.getTopCategories.bind(dashboardController));

module.exports = router;

// Get dashboard overview
router.get('/overview', asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { period = '30' } = req.query; // Default to 30 days
  
  const daysAgo = parseInt(period);
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - daysAgo);

  // Get account balances
  const accountsResult = await Database.query(`
    SELECT 
      a.id,
      a.name,
      a.type,
      a.initial_balance,
      COALESCE(SUM(
        CASE 
          WHEN t.type = 'income' THEN t.amount 
          WHEN t.type = 'expense' THEN -t.amount 
          ELSE 0 
        END
      ), 0) + a.initial_balance as current_balance
    FROM accounts a
    LEFT JOIN transactions t ON a.id = t.account_id
    WHERE a.user_id = $1
    GROUP BY a.id, a.name, a.type, a.initial_balance
    ORDER BY current_balance DESC
  `, [userId]);

  // Get recent transactions
  const recentTransactionsResult = await Database.query(`
    SELECT 
      t.*,
      c.name as category_name,
      c.icon_name as category_icon,
      c.color_hex as category_color,
      a.name as account_name
    FROM transactions t
    JOIN categories c ON t.category_id = c.id
    JOIN accounts a ON t.account_id = a.id
    WHERE t.user_id = $1
    ORDER BY t.transaction_date DESC, t.created_at DESC
    LIMIT 10
  `, [userId]);

  // Get period summary
  const periodSummaryResult = await Database.query(`
    SELECT 
      COUNT(*) as total_transactions,
      SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as total_income,
      SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as total_expenses
    FROM transactions 
    WHERE user_id = $1 AND transaction_date >= $2
  `, [userId, startDate.toISOString().split('T')[0]]);

  // Get top spending categories
  const topCategoriesResult = await Database.query(`
    SELECT 
      c.id,
      c.name,
      c.icon_name,
      c.color_hex,
      SUM(t.amount) as total_amount,
      COUNT(t.id) as transaction_count
    FROM transactions t
    JOIN categories c ON t.category_id = c.id
    WHERE t.user_id = $1 AND t.type = 'expense' AND t.transaction_date >= $2
    GROUP BY c.id, c.name, c.icon_name, c.color_hex
    ORDER BY total_amount DESC
    LIMIT 5
  `, [userId, startDate.toISOString().split('T')[0]]);

  // Get active budgets status
  const budgetsResult = await Database.query(`
    SELECT 
      b.id,
      b.amount as budget_amount,
      b.period,
      c.name as category_name,
      c.id as category_id,
      COALESCE(SUM(t.amount), 0) as spent_amount
    FROM budgets b
    JOIN categories c ON b.category_id = c.id
    LEFT JOIN transactions t ON c.id = t.category_id 
      AND t.user_id = b.user_id 
      AND t.type = 'expense'
      AND (
        (b.period = 'monthly' AND t.transaction_date >= DATE_TRUNC('month', CURRENT_DATE))
        OR (b.period = 'yearly' AND t.transaction_date >= DATE_TRUNC('year', CURRENT_DATE))
      )
    WHERE b.user_id = $1 AND b.is_active = true
    GROUP BY b.id, b.amount, b.period, c.name, c.id
  `, [userId]);

  // Get savings goals progress
  const savingsGoalsResult = await Database.query(`
    SELECT 
      sg.id,
      sg.name,
      sg.target_amount,
      sg.target_date,
      sg.status,
      COALESCE(SUM(gd.amount), 0) as current_amount
    FROM savings_goals sg
    LEFT JOIN goal_deposits gd ON sg.id = gd.goal_id
    WHERE sg.user_id = $1 AND sg.status = 'active'
    GROUP BY sg.id, sg.name, sg.target_amount, sg.target_date, sg.status
  `, [userId]);

  const accounts = accountsResult.rows.map(account => ({
    ...account,
    initialBalance: parseFloat(account.initial_balance),
    currentBalance: parseFloat(account.current_balance)
  }));

  const recentTransactions = recentTransactionsResult.rows.map(transaction => ({
    ...transaction,
    amount: parseFloat(transaction.amount)
  }));

  const periodSummary = {
    totalTransactions: parseInt(periodSummaryResult.rows[0].total_transactions),
    totalIncome: parseFloat(periodSummaryResult.rows[0].total_income) || 0,
    totalExpenses: parseFloat(periodSummaryResult.rows[0].total_expenses) || 0
  };
  periodSummary.netAmount = periodSummary.totalIncome - periodSummary.totalExpenses;

  const topCategories = topCategoriesResult.rows.map(category => ({
    ...category,
    totalAmount: parseFloat(category.total_amount),
    transactionCount: parseInt(category.transaction_count)
  }));

  const budgets = budgetsResult.rows.map(budget => ({
    ...budget,
    budgetAmount: parseFloat(budget.budget_amount),
    spentAmount: parseFloat(budget.spent_amount),
    remainingAmount: parseFloat(budget.budget_amount) - parseFloat(budget.spent_amount),
    percentageUsed: ((parseFloat(budget.spent_amount) / parseFloat(budget.budget_amount)) * 100).toFixed(2)
  }));

  const savingsGoals = savingsGoalsResult.rows.map(goal => ({
    ...goal,
    targetAmount: parseFloat(goal.target_amount),
    currentAmount: parseFloat(goal.current_amount),
    remainingAmount: parseFloat(goal.target_amount) - parseFloat(goal.current_amount),
    progressPercentage: ((parseFloat(goal.current_amount) / parseFloat(goal.target_amount)) * 100).toFixed(2)
  }));

  const totalBalance = accounts.reduce((sum, account) => sum + account.currentBalance, 0);

  const dashboard = {
    accounts,
    totalBalance,
    recentTransactions,
    periodSummary: {
      ...periodSummary,
      period: `${period} days`
    },
    topSpendingCategories: topCategories,
    budgets,
    savingsGoals
  };

  res.json(success(dashboard, 'Dashboard data retrieved successfully'));
}));

// Get spending trends
router.get('/trends', asyncHandler(async (req, res) => {
  const userId = req.user.id;
  const { period = 'month', limit = 12 } = req.query;

  let groupBy, dateFormat;
  switch (period) {
    case 'day':
      groupBy = "DATE_TRUNC('day', transaction_date)";
      dateFormat = 'YYYY-MM-DD';
      break;
    case 'week':
      groupBy = "DATE_TRUNC('week', transaction_date)";
      dateFormat = 'YYYY-"W"WW';
      break;
    case 'year':
      groupBy = "DATE_TRUNC('year', transaction_date)";
      dateFormat = 'YYYY';
      break;
    default: // month
      groupBy = "DATE_TRUNC('month', transaction_date)";
      dateFormat = 'YYYY-MM';
  }

  const trendsResult = await Database.query(`
    SELECT 
      ${groupBy} as period,
      TO_CHAR(${groupBy}, '${dateFormat}') as period_label,
      SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END) as income,
      SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as expenses,
      COUNT(*) as transaction_count
    FROM transactions 
    WHERE user_id = $1 
    GROUP BY ${groupBy}
    ORDER BY period DESC
    LIMIT $2
  `, [userId, limit]);

  const trends = trendsResult.rows.map(trend => ({
    period: trend.period,
    periodLabel: trend.period_label,
    income: parseFloat(trend.income) || 0,
    expenses: parseFloat(trend.expenses) || 0,
    netAmount: (parseFloat(trend.income) || 0) - (parseFloat(trend.expenses) || 0),
    transactionCount: parseInt(trend.transaction_count)
  })).reverse(); // Reverse to show oldest first

  res.json(success(trends, 'Spending trends retrieved successfully'));
}));

// Get financial insights
router.get('/insights', asyncHandler(async (req, res) => {
  const userId = req.user.id;

  // Get recent insights
  const insightsResult = await Database.query(`
    SELECT * FROM insights 
    WHERE user_id = $1 
    ORDER BY created_at DESC 
    LIMIT 10
  `, [userId]);

  // Get budget alerts (budgets over 80% used)
  const budgetAlertsResult = await Database.query(`
    SELECT 
      b.id,
      b.amount as budget_amount,
      c.name as category_name,
      COALESCE(SUM(t.amount), 0) as spent_amount
    FROM budgets b
    JOIN categories c ON b.category_id = c.id
    LEFT JOIN transactions t ON c.id = t.category_id 
      AND t.user_id = b.user_id 
      AND t.type = 'expense'
      AND (
        (b.period = 'monthly' AND t.transaction_date >= DATE_TRUNC('month', CURRENT_DATE))
        OR (b.period = 'yearly' AND t.transaction_date >= DATE_TRUNC('year', CURRENT_DATE))
      )
    WHERE b.user_id = $1 AND b.is_active = true
    GROUP BY b.id, b.amount, c.name
    HAVING COALESCE(SUM(t.amount), 0) > (b.amount * 0.8)
  `, [userId]);

  const insights = insightsResult.rows;
  const budgetAlerts = budgetAlertsResult.rows.map(alert => ({
    ...alert,
    budgetAmount: parseFloat(alert.budget_amount),
    spentAmount: parseFloat(alert.spent_amount),
    percentageUsed: ((parseFloat(alert.spent_amount) / parseFloat(alert.budget_amount)) * 100).toFixed(2)
  }));

  res.json(success({ insights, budgetAlerts }, 'Financial insights retrieved successfully'));
}));

module.exports = router;
