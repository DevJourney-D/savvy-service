const { v4: uuidv4 } = require('uuid');
const db = require('../db');

class SavingsGoalService {
  async createSavingsGoal(userId, goalData) {
    const { title, description, target_amount, target_date, category } = goalData;
    
    const result = await db.query(
      `INSERT INTO savings_goals (id, user_id, title, description, target_amount, target_date, category, current_amount)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [uuidv4(), userId, title, description, target_amount, target_date, category, 0]
    );
    
    return result.rows[0];
  }

  async getUserSavingsGoals(userId, filters = {}) {
    let query = `
      SELECT sg.*, 
             COUNT(gd.id) as deposit_count,
             COALESCE(SUM(gd.amount), 0) as total_deposited,
             CASE 
               WHEN sg.target_amount > 0 THEN (sg.current_amount / sg.target_amount * 100)
               ELSE 0 
             END as progress_percentage,
             CASE
               WHEN sg.current_amount >= sg.target_amount THEN 'completed'
               WHEN sg.target_date < CURRENT_DATE AND sg.current_amount < sg.target_amount THEN 'overdue'
               ELSE 'active'
             END as status
      FROM savings_goals sg
      LEFT JOIN goal_deposits gd ON sg.id = gd.goal_id
      WHERE sg.user_id = $1 AND sg.is_active = true
    `;
    
    const params = [userId];
    let paramCount = 1;
    
    if (filters.status) {
      // สำหรับ status จะต้องใช้ HAVING เพราะเป็น calculated field
      query += ` GROUP BY sg.id HAVING `;
      if (filters.status === 'completed') {
        query += `sg.current_amount >= sg.target_amount`;
      } else if (filters.status === 'overdue') {
        query += `sg.target_date < CURRENT_DATE AND sg.current_amount < sg.target_amount`;
      } else if (filters.status === 'active') {
        query += `sg.target_date >= CURRENT_DATE AND sg.current_amount < sg.target_amount`;
      }
    } else {
      query += ` GROUP BY sg.id`;
    }
    
    if (filters.category) {
      query = query.replace('WHERE sg.user_id = $1 AND sg.is_active = true', 
                           `WHERE sg.user_id = $1 AND sg.is_active = true AND sg.category = $${++paramCount}`);
      params.push(filters.category);
    }
    
    query += ` ORDER BY sg.created_at DESC`;
    
    const result = await db.query(query, params);
    return result.rows.map(row => ({
      ...row,
      deposit_count: parseInt(row.deposit_count),
      total_deposited: parseFloat(row.total_deposited),
      current_amount: parseFloat(row.current_amount),
      target_amount: parseFloat(row.target_amount),
      progress_percentage: parseFloat(row.progress_percentage)
    }));
  }

  async getSavingsGoalById(userId, goalId) {
    const result = await db.query(
      `SELECT sg.*, 
             COUNT(gd.id) as deposit_count,
             COALESCE(SUM(gd.amount), 0) as total_deposited,
             CASE 
               WHEN sg.target_amount > 0 THEN (sg.current_amount / sg.target_amount * 100)
               ELSE 0 
             END as progress_percentage
       FROM savings_goals sg
       LEFT JOIN goal_deposits gd ON sg.id = gd.goal_id
       WHERE sg.id = $1 AND sg.user_id = $2
       GROUP BY sg.id`,
      [goalId, userId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Savings goal not found');
    }
    
    const goal = result.rows[0];
    return {
      ...goal,
      deposit_count: parseInt(goal.deposit_count),
      total_deposited: parseFloat(goal.total_deposited),
      current_amount: parseFloat(goal.current_amount),
      target_amount: parseFloat(goal.target_amount),
      progress_percentage: parseFloat(goal.progress_percentage)
    };
  }

  async updateSavingsGoal(userId, goalId, updateData) {
    const { title, description, target_amount, target_date, category } = updateData;
    
    const result = await db.query(
      `UPDATE savings_goals 
       SET title = COALESCE($3, title),
           description = COALESCE($4, description),
           target_amount = COALESCE($5, target_amount),
           target_date = COALESCE($6, target_date),
           category = COALESCE($7, category),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [goalId, userId, title, description, target_amount, target_date, category]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Savings goal not found');
    }
    
    return result.rows[0];
  }

  async deleteSavingsGoal(userId, goalId) {
    const result = await db.query(
      `UPDATE savings_goals 
       SET is_active = false, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [goalId, userId]
    );
    
    if (result.rows.length === 0) {
      throw new Error('Savings goal not found');
    }
    
    return { message: 'Savings goal deleted successfully' };
  }

  async addGoalDeposit(userId, goalId, depositData) {
    const { amount, note, deposit_date } = depositData;
    
    // ตรวจสอบว่า goal มีอยู่และเป็นของ user
    const goalCheck = await db.query(
      'SELECT id, current_amount FROM savings_goals WHERE id = $1 AND user_id = $2 AND is_active = true',
      [goalId, userId]
    );
    
    if (goalCheck.rows.length === 0) {
      throw new Error('Savings goal not found');
    }
    
    // เพิ่ม deposit
    const depositResult = await db.query(
      `INSERT INTO goal_deposits (id, goal_id, amount, note, deposit_date)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING *`,
      [uuidv4(), goalId, amount, note, deposit_date || new Date()]
    );
    
    // อัปเดต current_amount ใน savings_goal
    await db.query(
      `UPDATE savings_goals 
       SET current_amount = current_amount + $1, updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`,
      [amount, goalId]
    );
    
    return depositResult.rows[0];
  }

  async getSavingsOverview(userId) {
    const result = await db.query(
      `SELECT 
         COUNT(*) as total_goals,
         COUNT(CASE WHEN current_amount >= target_amount THEN 1 END) as completed_goals,
         COUNT(CASE WHEN target_date < CURRENT_DATE AND current_amount < target_amount THEN 1 END) as overdue_goals,
         COALESCE(SUM(target_amount), 0) as total_target,
         COALESCE(SUM(current_amount), 0) as total_saved,
         COALESCE(AVG(CASE WHEN target_amount > 0 THEN (current_amount / target_amount * 100) ELSE 0 END), 0) as avg_progress
       FROM savings_goals 
       WHERE user_id = $1 AND is_active = true`,
      [userId]
    );
    
    const overview = result.rows[0];
    
    // ดึงเป้าหมายที่ใกล้ครบกำหนด
    const upcomingResult = await db.query(
      `SELECT id, title, target_amount, current_amount, target_date,
              (target_amount - current_amount) as remaining_amount,
              target_date - CURRENT_DATE as days_remaining
       FROM savings_goals 
       WHERE user_id = $1 AND is_active = true 
             AND current_amount < target_amount 
             AND target_date >= CURRENT_DATE
       ORDER BY target_date ASC
       LIMIT 5`,
      [userId]
    );
    
    return {
      summary: {
        total_goals: parseInt(overview.total_goals),
        completed_goals: parseInt(overview.completed_goals),
        overdue_goals: parseInt(overview.overdue_goals),
        active_goals: parseInt(overview.total_goals) - parseInt(overview.completed_goals) - parseInt(overview.overdue_goals),
        total_target: parseFloat(overview.total_target),
        total_saved: parseFloat(overview.total_saved),
        avg_progress: parseFloat(overview.avg_progress),
        completion_rate: parseInt(overview.total_goals) > 0 ? (parseInt(overview.completed_goals) / parseInt(overview.total_goals) * 100) : 0
      },
      upcoming_deadlines: upcomingResult.rows.map(row => ({
        ...row,
        target_amount: parseFloat(row.target_amount),
        current_amount: parseFloat(row.current_amount),
        remaining_amount: parseFloat(row.remaining_amount),
        days_remaining: parseInt(row.days_remaining)
      }))
    };
  }

  async getSmartSavingsPlan(userId, goalId) {
    const goal = await this.getSavingsGoalById(userId, goalId);
    
    const remainingAmount = goal.target_amount - goal.current_amount;
    const today = new Date();
    const targetDate = new Date(goal.target_date);
    const daysRemaining = Math.ceil((targetDate - today) / (1000 * 60 * 60 * 24));
    const monthsRemaining = Math.ceil(daysRemaining / 30);
    
    if (daysRemaining <= 0) {
      return {
        status: 'overdue',
        message: 'เป้าหมายนี้เลยกำหนดแล้ว',
        suggestions: ['ควรปรับวันที่เป้าหมายใหม่', 'หรือลดจำนวนเงินเป้าหมาย']
      };
    }
    
    if (remainingAmount <= 0) {
      return {
        status: 'completed',
        message: 'ยินดีด้วย! คุณบรรลุเป้าหมายแล้ว',
        suggestions: ['ตั้งเป้าหมายใหม่', 'นำเงินไปลงทุนต่อ']
      };
    }
    
    const dailySavings = Math.ceil(remainingAmount / daysRemaining);
    const weeklySavings = Math.ceil(remainingAmount / (daysRemaining / 7));
    const monthlySavings = Math.ceil(remainingAmount / monthsRemaining);
    
    // วิเคราะห์รายได้-รายจ่ายเฉลี่ย
    const expenseAnalysis = await db.query(
      `SELECT 
         COALESCE(AVG(CASE WHEN type = 'income' THEN amount END), 0) as avg_income,
         COALESCE(AVG(CASE WHEN type = 'expense' THEN amount END), 0) as avg_expense
       FROM transactions 
       WHERE user_id = $1 AND transaction_date >= CURRENT_DATE - INTERVAL '3 months'`,
      [userId]
    );
    
    const analysis = expenseAnalysis.rows[0];
    const avgMonthlyIncome = parseFloat(analysis.avg_income) * 30; // เป็นรายเดือน
    const avgMonthlyExpense = parseFloat(analysis.avg_expense) * 30;
    const avgMonthlySurplus = avgMonthlyIncome - avgMonthlyExpense;
    
    const plan = {
      goal_info: {
        title: goal.title,
        remaining_amount: remainingAmount,
        days_remaining: daysRemaining,
        months_remaining: monthsRemaining,
        current_progress: goal.progress_percentage
      },
      saving_schedule: {
        daily: dailySavings,
        weekly: weeklySavings,
        monthly: monthlySavings
      },
      financial_analysis: {
        avg_monthly_income: avgMonthlyIncome,
        avg_monthly_expense: avgMonthlyExpense,
        avg_monthly_surplus: avgMonthlySurplus,
        required_monthly_savings: monthlySavings,
        savings_feasibility: avgMonthlySurplus >= monthlySavings ? 'feasible' : 'challenging'
      },
      recommendations: []
    };
    
    // สร้างคำแนะนำ
    if (avgMonthlySurplus >= monthlySavings) {
      plan.recommendations.push('เป้าหมายนี้สามารถทำได้! คุณมีเงินเหลือเพียงพอ');
      plan.recommendations.push(`ตั้งเงินออมอัตโนมัติ ${monthlySavings.toLocaleString()} บาท/เดือน`);
    } else {
      const shortfall = monthlySavings - avgMonthlySurplus;
      plan.recommendations.push(`ต้องลดรายจ่าย ${shortfall.toLocaleString()} บาท/เดือน`);
      plan.recommendations.push('หรือหาเงินเพิ่มจากรายได้พิเศษ');
    }
    
    if (daysRemaining < 30) {
      plan.recommendations.push('เวลาเหลือน้อย ควรเพิ่มการออมหรือปรับเป้าหมาย');
    }
    
    return plan;
  }

  async getExpenseCutSuggestions(userId, goalId) {
    const goal = await this.getSavingsGoalById(userId, goalId);
    const plan = await this.getSmartSavingsPlan(userId, goalId);
    
    if (plan.financial_analysis.savings_feasibility === 'feasible') {
      return {
        message: 'คุณมีเงินเหลือเพียงพอสำหรับเป้าหมายนี้',
        suggestions: []
      };
    }
    
    // วิเคราะห์รายจ่ายแต่ละหมวดหมู่ใน 3 เดือนที่ผ่านมา
    const categoryExpenses = await db.query(
      `SELECT c.name, c.id,
              COUNT(t.id) as transaction_count,
              SUM(t.amount) as total_amount,
              AVG(t.amount) as avg_amount
       FROM transactions t
       JOIN categories c ON t.category_id = c.id
       WHERE t.user_id = $1 
             AND t.type = 'expense'
             AND t.transaction_date >= CURRENT_DATE - INTERVAL '3 months'
       GROUP BY c.id, c.name
       ORDER BY total_amount DESC`,
      [userId]
    );
    
    const suggestions = [];
    const requiredSavings = plan.saving_schedule.monthly;
    let potentialSavings = 0;
    
    categoryExpenses.rows.forEach((category, index) => {
      const monthlyAmount = parseFloat(category.total_amount) / 3; // 3 เดือน
      const suggestion = {
        category: category.name,
        current_monthly: monthlyAmount,
        suggestions: []
      };
      
      // แนะนำการลดรายจ่าย 10-30% ตามลำดับการใช้จ่าย
      let reductionPercentage;
      if (index === 0) reductionPercentage = 0.2; // หมวดหมู่ที่ใช้มากที่สุด ลด 20%
      else if (index <= 2) reductionPercentage = 0.15; // 3 อันดับแรก ลด 15%
      else reductionPercentage = 0.1; // อื่นๆ ลด 10%
      
      const possibleReduction = monthlyAmount * reductionPercentage;
      potentialSavings += possibleReduction;
      
      suggestion.possible_reduction = possibleReduction;
      suggestion.suggestions.push(`ลดรายจ่าย ${(reductionPercentage * 100).toFixed(0)}% จาก ${monthlyAmount.toLocaleString()} เป็น ${(monthlyAmount - possibleReduction).toLocaleString()} บาท/เดือน`);
      
      // แนะนำเฉพาะเจาะจง
      if (category.name.includes('อาหาร') || category.name.includes('กาแฟ')) {
        suggestion.suggestions.push('ลองทำอาหารเองมากขึ้น หรือซื้อกาแฟร้านละแวกบ้าน');
      } else if (category.name.includes('ช้อปปิ้ง') || category.name.includes('เสื้อผ้า')) {
        suggestion.suggestions.push('รอช่วงลดราคา หรือซื้อของที่จำเป็นจริงๆ');
      } else if (category.name.includes('บันเทิง')) {
        suggestion.suggestions.push('ลดการดูหนัง หรือหาบันเทิงฟรีๆ ใกล้บ้าน');
      }
      
      suggestions.push(suggestion);
    });
    
    return {
      goal_info: {
        title: goal.title,
        required_monthly_savings: requiredSavings
      },
      potential_total_savings: potentialSavings,
      feasibility: potentialSavings >= requiredSavings ? 'achievable' : 'need_more_cuts',
      category_suggestions: suggestions.slice(0, 5), // แสดงแค่ 5 หมวดหมู่แรก
      summary: potentialSavings >= requiredSavings 
        ? `หากลดรายจ่ายตามแนะนำ คุณจะประหยัดได้ ${potentialSavings.toLocaleString()} บาท/เดือน ซึ่งเพียงพอสำหรับเป้าหมาย`
        : `การลดรายจ่ายตามแนะนำจะช่วยประหยัดได้ ${potentialSavings.toLocaleString()} บาท/เดือน แต่ยังขาดอีก ${(requiredSavings - potentialSavings).toLocaleString()} บาท`
    };
  }

  async getGoalDepositHistory(userId, goalId, limit = 50, offset = 0) {
    // ตรวจสอบว่า goal เป็นของ user
    const goalCheck = await db.query(
      'SELECT id FROM savings_goals WHERE id = $1 AND user_id = $2',
      [goalId, userId]
    );
    
    if (goalCheck.rows.length === 0) {
      throw new Error('Savings goal not found');
    }
    
    const result = await db.query(
      `SELECT gd.*, sg.title as goal_title
       FROM goal_deposits gd
       JOIN savings_goals sg ON gd.goal_id = sg.id
       WHERE gd.goal_id = $1
       ORDER BY gd.deposit_date DESC, gd.created_at DESC
       LIMIT $2 OFFSET $3`,
      [goalId, limit, offset]
    );
    
    // Get total count
    const countResult = await db.query(
      'SELECT COUNT(*) as total FROM goal_deposits WHERE goal_id = $1',
      [goalId]
    );
    
    return {
      deposits: result.rows.map(row => ({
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
}

module.exports = new SavingsGoalService();
