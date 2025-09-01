const { v4: uuidv4 } = require('uuid');
const db = require('../db');

class UserService {
  async getUserById(userId) {
    const result = await db.query(
      `SELECT id, email, display_name, currency_preference, is_active, 
              last_login_at, created_at, updated_at
       FROM users WHERE id = $1`,
      [userId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('User not found');
    }
    
    return result.rows[0];
  }

  async updateProfile(userId, updateData) {
    const { display_name, currency_preference } = updateData;
    
    const result = await db.query(
      `UPDATE users 
       SET display_name = COALESCE($2, display_name),
           currency_preference = COALESCE($3, currency_preference),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, email, display_name, currency_preference, updated_at`,
      [userId, display_name, currency_preference]
    );
    
    if (result.rows.length === 0) {
      throw new Error('User not found');
    }
    
    return result.rows[0];
  }

  async deactivateAccount(userId) {
    const result = await db.query(
      `UPDATE users 
       SET is_active = false, updated_at = NOW()
       WHERE id = $1
       RETURNING id`,
      [userId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('User not found');
    }
    
    return { message: 'Account deactivated successfully' };
  }

  async getUserStats(userId) {
    const stats = await db.query(`
      SELECT 
        (SELECT COUNT(*) FROM accounts WHERE user_id = $1) as total_accounts,
        (SELECT COUNT(*) FROM transactions WHERE user_id = $1) as total_transactions,
        (SELECT COUNT(*) FROM budgets WHERE user_id = $1 AND is_active = true) as active_budgets,
        (SELECT COUNT(*) FROM savings_goals WHERE user_id = $1 AND status = 'active') as active_goals,
        (SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE user_id = $1 AND type = 'income') as total_income,
        (SELECT COALESCE(SUM(amount), 0) FROM transactions WHERE user_id = $1 AND type = 'expense') as total_expenses
    `, [userId]);
    
    return stats.rows[0];
  }
}

module.exports = new UserService();
