const { v4: uuidv4 } = require('uuid');
const db = require('../db');

class RecurringTransactionService {
  async createRecurringTransaction(userId, transactionData) {
    const { 
      category_id, 
      account_id, 
      amount, 
      type, 
      description, 
      frequency, 
      start_date, 
      end_date,
      day_of_month,
      day_of_week 
    } = transactionData;
    
    // Verify that category and account belong to user
    const [categoryCheck, accountCheck] = await Promise.all([
      db.query(
        'SELECT id FROM categories WHERE id = $1 AND (user_id = $2 OR user_id IS NULL)',
        [category_id, userId]
      ),
      db.query(
        'SELECT id FROM accounts WHERE id = $1 AND user_id = $2',
        [account_id, userId]
      )
    ]);
    
    if (categoryCheck.rows.length === 0) {
      throw new Error('Category not found');
    }
    
    if (accountCheck.rows.length === 0) {
      throw new Error('Account not found');
    }
    
    // Calculate next execution date
    const nextDate = this.calculateNextExecutionDate(start_date, frequency, day_of_month, day_of_week);
    
    const result = await db.query(
      `INSERT INTO recurring_transactions 
       (id, user_id, category_id, account_id, amount, type, description, frequency, 
        start_date, end_date, day_of_month, day_of_week, next_execution_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
       RETURNING *`,
      [uuidv4(), userId, category_id, account_id, amount, type, description, 
       frequency, start_date, end_date, day_of_month, day_of_week, nextDate]
    );
    
    return result.rows[0];
  }

  async getUserRecurringTransactions(userId, filters = {}) {
    let query = `
      SELECT rt.*, 
             c.name as category_name, c.icon_name, c.color_hex,
             a.name as account_name,
             (CASE 
               WHEN rt.end_date IS NOT NULL AND rt.end_date < CURRENT_DATE THEN 'expired'
               WHEN rt.is_active = false THEN 'inactive'
               ELSE 'active'
             END) as status
      FROM recurring_transactions rt
      JOIN categories c ON rt.category_id = c.id
      JOIN accounts a ON rt.account_id = a.id
      WHERE rt.user_id = $1
    `;
    
    const params = [userId];
    let paramCount = 1;
    
    if (filters.is_active !== undefined) {
      query += ` AND rt.is_active = $${++paramCount}`;
      params.push(filters.is_active === 'true');
    }
    
    if (filters.frequency) {
      query += ` AND rt.frequency = $${++paramCount}`;
      params.push(filters.frequency);
    }
    
    if (filters.type) {
      query += ` AND rt.type = $${++paramCount}`;
      params.push(filters.type);
    }
    
    query += ` ORDER BY rt.next_execution_date ASC, rt.created_at DESC`;
    
    const result = await db.query(query, params);
    return result.rows.map(row => ({
      ...row,
      amount: parseFloat(row.amount)
    }));
  }

  async getRecurringTransactionById(userId, transactionId) {
    const result = await db.query(
      `SELECT rt.*, 
             c.name as category_name, c.icon_name, c.color_hex,
             a.name as account_name
       FROM recurring_transactions rt
       JOIN categories c ON rt.category_id = c.id
       JOIN accounts a ON rt.account_id = a.id
       WHERE rt.id = $1 AND rt.user_id = $2`,
      [transactionId, userId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Recurring transaction not found');
    }
    
    const transaction = result.rows[0];
    return {
      ...transaction,
      amount: parseFloat(transaction.amount)
    };
  }

  async updateRecurringTransaction(userId, transactionId, updateData) {
    const { 
      category_id, 
      account_id, 
      amount, 
      description, 
      frequency, 
      end_date,
      day_of_month,
      day_of_week,
      is_active 
    } = updateData;
    
    // If frequency or timing changed, recalculate next execution date
    let nextExecutionUpdate = '';
    let nextDate = null;
    
    if (frequency || day_of_month !== undefined || day_of_week !== undefined) {
      const currentTransaction = await this.getRecurringTransactionById(userId, transactionId);
      nextDate = this.calculateNextExecutionDate(
        new Date(),
        frequency || currentTransaction.frequency,
        day_of_month !== undefined ? day_of_month : currentTransaction.day_of_month,
        day_of_week !== undefined ? day_of_week : currentTransaction.day_of_week
      );
      nextExecutionUpdate = ', next_execution_date = $' + (Object.keys(updateData).length + 3);
    }
    
    const result = await db.query(
      `UPDATE recurring_transactions 
       SET category_id = COALESCE($3, category_id),
           account_id = COALESCE($4, account_id),
           amount = COALESCE($5, amount),
           description = COALESCE($6, description),
           frequency = COALESCE($7, frequency),
           end_date = COALESCE($8, end_date),
           day_of_month = COALESCE($9, day_of_month),
           day_of_week = COALESCE($10, day_of_week),
           is_active = COALESCE($11, is_active),
           updated_at = CURRENT_TIMESTAMP
           ${nextExecutionUpdate}
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      nextDate 
        ? [transactionId, userId, category_id, account_id, amount, description, frequency, end_date, day_of_month, day_of_week, is_active, nextDate]
        : [transactionId, userId, category_id, account_id, amount, description, frequency, end_date, day_of_month, day_of_week, is_active]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Recurring transaction not found');
    }
    
    return result.rows[0];
  }

  async deleteRecurringTransaction(userId, transactionId) {
    const result = await db.query(
      `DELETE FROM recurring_transactions 
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [transactionId, userId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Recurring transaction not found');
    }
    
    return { message: 'Recurring transaction deleted successfully' };
  }

  async toggleActiveStatus(userId, transactionId) {
    const result = await db.query(
      `UPDATE recurring_transactions 
       SET is_active = NOT is_active, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [transactionId, userId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Recurring transaction not found');
    }
    
    return result.rows[0];
  }

  async getExecutionHistory(userId, transactionId, limit = 50, offset = 0) {
    // ตรวจสอบว่า recurring transaction เป็นของ user
    const recurringCheck = await db.query(
      'SELECT id FROM recurring_transactions WHERE id = $1 AND user_id = $2',
      [transactionId, userId]
    );
    
    if (recurringCheck.rows.length === 0) {
      throw new Error('Recurring transaction not found');
    }
    
    // ดึงประวัติการทำงาน (transactions ที่สร้างจาก recurring transaction)
    const result = await db.query(
      `SELECT t.*, c.name as category_name, a.name as account_name
       FROM transactions t
       JOIN categories c ON t.category_id = c.id
       JOIN accounts a ON t.account_id = a.id
       WHERE t.recurring_transaction_id = $1
       ORDER BY t.transaction_date DESC, t.created_at DESC
       LIMIT $2 OFFSET $3`,
      [transactionId, limit, offset]
    );
    
    // Get total count
    const countResult = await db.query(
      'SELECT COUNT(*) as total FROM transactions WHERE recurring_transaction_id = $1',
      [transactionId]
    );
    
    return {
      executions: result.rows.map(row => ({
        ...row,
        amount: parseFloat(row.amount)
      })),
      pagination: {
        total: parseInt(countResult.rows[0].total),
        limit,
        offset,
        hasMore: offset + limit < parseInt(countResult.rows[0].total)
      }
    };
  }

  async getUpcomingTransactions(userId, daysAhead = 30) {
    const result = await db.query(
      `SELECT rt.*, 
             c.name as category_name, c.icon_name, c.color_hex,
             a.name as account_name
       FROM recurring_transactions rt
       JOIN categories c ON rt.category_id = c.id
       JOIN accounts a ON rt.account_id = a.id
       WHERE rt.user_id = $1 
             AND rt.is_active = true
             AND rt.next_execution_date BETWEEN CURRENT_DATE AND CURRENT_DATE + INTERVAL '$2 days'
             AND (rt.end_date IS NULL OR rt.end_date >= rt.next_execution_date)
       ORDER BY rt.next_execution_date ASC`,
      [userId, daysAhead]
    );
    
    return result.rows.map(row => ({
      ...row,
      amount: parseFloat(row.amount),
      days_until_execution: Math.ceil((new Date(row.next_execution_date) - new Date()) / (1000 * 60 * 60 * 24))
    }));
  }

  async executeScheduledTransactions() {
    // ดึง recurring transactions ที่ถึงเวลาทำงาน
    const dueTransactions = await db.query(
      `SELECT rt.*, c.name as category_name, a.name as account_name
       FROM recurring_transactions rt
       JOIN categories c ON rt.category_id = c.id
       JOIN accounts a ON rt.account_id = a.id
       WHERE rt.is_active = true
             AND rt.next_execution_date <= CURRENT_DATE
             AND (rt.end_date IS NULL OR rt.end_date >= rt.next_execution_date)`
    );
    
    const results = [];
    
    for (const rt of dueTransactions.rows) {
      try {
        // สร้าง transaction ใหม่
        const transactionResult = await db.query(
          `INSERT INTO transactions (id, user_id, category_id, account_id, amount, type, note, transaction_date, recurring_transaction_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
           RETURNING *`,
          [
            uuidv4(),
            rt.user_id,
            rt.category_id,
            rt.account_id,
            rt.amount,
            rt.type,
            rt.description + ' (อัตโนมัติ)',
            rt.next_execution_date,
            rt.id
          ]
        );
        
        // คำนวณวันทำงานครั้งต่อไป
        const nextDate = this.calculateNextExecutionDate(
          rt.next_execution_date,
          rt.frequency,
          rt.day_of_month,
          rt.day_of_week
        );
        
        // อัปเดตวันทำงานครั้งต่อไป
        await db.query(
          `UPDATE recurring_transactions 
           SET next_execution_date = $1, last_execution_date = $2
           WHERE id = $3`,
          [nextDate, rt.next_execution_date, rt.id]
        );
        
        results.push({
          recurring_transaction_id: rt.id,
          transaction_id: transactionResult.rows[0].id,
          amount: parseFloat(rt.amount),
          type: rt.type,
          description: rt.description,
          executed_at: rt.next_execution_date,
          next_execution: nextDate
        });
        
      } catch (error) {
        console.error(`Error executing recurring transaction ${rt.id}:`, error);
        results.push({
          recurring_transaction_id: rt.id,
          error: error.message,
          status: 'failed'
        });
      }
    }
    
    return results;
  }

  calculateNextExecutionDate(fromDate, frequency, dayOfMonth, dayOfWeek) {
    const date = new Date(fromDate);
    
    switch (frequency) {
      case 'daily':
        date.setDate(date.getDate() + 1);
        break;
        
      case 'weekly':
        const targetDay = dayOfWeek || 1; // Default to Monday
        const currentDay = date.getDay();
        const daysUntilTarget = (targetDay - currentDay + 7) % 7;
        date.setDate(date.getDate() + (daysUntilTarget || 7));
        break;
        
      case 'monthly':
        const targetDayOfMonth = dayOfMonth || 1;
        date.setMonth(date.getMonth() + 1);
        
        // Handle end of month scenarios
        const lastDayOfMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
        date.setDate(Math.min(targetDayOfMonth, lastDayOfMonth));
        break;
        
      case 'yearly':
        date.setFullYear(date.getFullYear() + 1);
        break;
        
      default:
        throw new Error('Invalid frequency');
    }
    
    return date;
  }
}

module.exports = new RecurringTransactionService();
