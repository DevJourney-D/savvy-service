const { v4: uuidv4 } = require('uuid');
const db = require('../db');

class BudgetService {
  async createBudget(userId, budgetData) {
    const { category_id, amount, period, start_date, end_date } = budgetData;
    
    // Verify category belongs to user
    const categoryCheck = await db.query(
      'SELECT id FROM categories WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)',
      [category_id, userId]
    );
    
    if (categoryCheck.rows.length === 0) {
      throw new Error('Category not found');
    }
    
    const result = await db.query(
      `INSERT INTO budgets (id, user_id, category_id, amount, period, start_date, end_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [uuidv4(), userId, category_id, amount, period, start_date, end_date]
    );
    
    return result.rows[0];
  }

  async getUserBudgets(userId, isActive = null) {
    let query = `
      SELECT b.*, c.name as category_name, c.icon_name, c.color_hex,
             COALESCE(SUM(t.amount), 0) as spent_amount,
             (b.amount - COALESCE(SUM(t.amount), 0)) as remaining_amount,
             CASE 
               WHEN b.amount > 0 THEN (COALESCE(SUM(t.amount), 0) / b.amount * 100)
               ELSE 0 
             END as usage_percentage
      FROM budgets b
      JOIN categories c ON b.category_id = c.id
      LEFT JOIN transactions t ON (
        t.category_id = b.category_id 
        AND t.user_id = b.user_id 
        AND t.type = 'expense'
        AND t.transaction_date >= b.start_date 
        AND (b.end_date IS NULL OR t.transaction_date <= b.end_date)
      )
      WHERE b.user_id = $1
    `;
    
    const params = [userId];
    
    if (isActive !== null) {
      query += ` AND b.is_active = $2`;
      params.push(isActive);
    }
    
    query += `
      GROUP BY b.id, b.user_id, b.category_id, b.amount, b.period, 
               b.start_date, b.end_date, b.is_active, b.created_at, b.updated_at,
               c.name, c.icon_name, c.color_hex
      ORDER BY b.created_at DESC
    `;
    
    const result = await db.query(query, params);
    return result.rows;
  }

  async getBudgetById(userId, budgetId) {
    const result = await db.query(
      `SELECT b.*, c.name as category_name, c.icon_name, c.color_hex,
             COALESCE(SUM(t.amount), 0) as spent_amount,
             (b.amount - COALESCE(SUM(t.amount), 0)) as remaining_amount,
             CASE 
               WHEN b.amount > 0 THEN (COALESCE(SUM(t.amount), 0) / b.amount * 100)
               ELSE 0 
             END as usage_percentage
       FROM budgets b
       JOIN categories c ON b.category_id = c.id
       LEFT JOIN transactions t ON (
         t.category_id = b.category_id 
         AND t.user_id = b.user_id 
         AND t.type = 'expense'
         AND t.transaction_date >= b.start_date 
         AND (b.end_date IS NULL OR t.transaction_date <= b.end_date)
       )
       WHERE b.user_id = $1 AND b.id = $2
       GROUP BY b.id, b.user_id, b.category_id, b.amount, b.period, 
                b.start_date, b.end_date, b.is_active, b.created_at, b.updated_at,
                c.name, c.icon_name, c.color_hex`,
      [userId, budgetId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Budget not found');
    }
    
    return result.rows[0];
  }

  async updateBudget(userId, budgetId, updateData) {
    const { amount, period, start_date, end_date, is_active } = updateData;
    
    const result = await db.query(
      `UPDATE budgets 
       SET amount = COALESCE($3, amount),
           period = COALESCE($4, period),
           start_date = COALESCE($5, start_date),
           end_date = COALESCE($6, end_date),
           is_active = COALESCE($7, is_active),
           updated_at = NOW()
       WHERE user_id = $1 AND id = $2
       RETURNING *`,
      [userId, budgetId, amount, period, start_date, end_date, is_active]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Budget not found');
    }
    
    return result.rows[0];
  }

  async deleteBudget(userId, budgetId) {
    const result = await db.query(
      'DELETE FROM budgets WHERE user_id = $1 AND id = $2 RETURNING id',
      [userId, budgetId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Budget not found');
    }
    
    return { message: 'Budget deleted successfully' };
  }

  async getBudgetOverview(userId) {
    const result = await db.query(
      `SELECT 
         COUNT(*) as total_budgets,
         COUNT(CASE WHEN is_active = true THEN 1 END) as active_budgets,
         COALESCE(SUM(amount), 0) as total_budget_amount,
         COALESCE(SUM(
           CASE WHEN is_active = true THEN amount ELSE 0 END
         ), 0) as active_budget_amount
       FROM budgets 
       WHERE user_id = $1`,
      [userId]
    );
    
    return result.rows[0];
  }
}

module.exports = new BudgetService();
