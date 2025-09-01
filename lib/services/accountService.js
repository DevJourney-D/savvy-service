const { v4: uuidv4 } = require('uuid');
const db = require('../db');

class AccountService {
  async createAccount(userId, accountData) {
    const { name, type, initial_balance = 0 } = accountData;
    
    const result = await db.query(
      `INSERT INTO accounts (id, user_id, name, type, initial_balance)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [uuidv4(), userId, name, type, initial_balance]
    );
    
    return result.rows[0];
  }

  async getUserAccounts(userId) {
    const result = await db.query(
      `SELECT a.*, 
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
       GROUP BY a.id, a.name, a.type, a.initial_balance, a.created_at, a.updated_at
       ORDER BY a.created_at DESC`,
      [userId]
    );
    
    return result.rows;
  }

  async getAccountById(userId, accountId) {
    const result = await db.query(
      `SELECT a.*, 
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
       WHERE a.user_id = $1 AND a.id = $2
       GROUP BY a.id, a.name, a.type, a.initial_balance, a.created_at, a.updated_at`,
      [userId, accountId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Account not found');
    }
    
    return result.rows[0];
  }

  async updateAccount(userId, accountId, updateData) {
    const { name, type, initial_balance } = updateData;
    
    const result = await db.query(
      `UPDATE accounts 
       SET name = COALESCE($3, name),
           type = COALESCE($4, type),
           initial_balance = COALESCE($5, initial_balance),
           updated_at = NOW()
       WHERE user_id = $1 AND id = $2
       RETURNING *`,
      [userId, accountId, name, type, initial_balance]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Account not found');
    }
    
    return result.rows[0];
  }

  async deleteAccount(userId, accountId) {
    // Check if account has transactions
    const transactionCheck = await db.query(
      'SELECT COUNT(*) as count FROM transactions WHERE account_id = $1',
      [accountId]
    );
    
    if (parseInt(transactionCheck.rows[0].count) > 0) {
      throw new Error('Cannot delete account with existing transactions');
    }
    
    const result = await db.query(
      'DELETE FROM accounts WHERE user_id = $1 AND id = $2 RETURNING id',
      [userId, accountId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Account not found');
    }
    
    return { message: 'Account deleted successfully' };
  }

  async getAccountTransactions(userId, accountId, limit = 50, offset = 0) {
    const result = await db.query(
      `SELECT t.*, c.name as category_name, c.icon_name, c.color_hex
       FROM transactions t
       JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1 AND t.account_id = $2
       ORDER BY t.transaction_date DESC, t.created_at DESC
       LIMIT $3 OFFSET $4`,
      [userId, accountId, limit, offset]
    );
    
    return result.rows;
  }
}

module.exports = new AccountService();
