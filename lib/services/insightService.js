const db = require('../db');

class InsightService {
  // แจ้งเตือนการใช้จ่ายผิดปกติ
  async detectSpendingAnomalies(userId, period = 'monthly', sensitivity = 'medium') {
    const sensitivityMultiplier = {
      low: 1.5,
      medium: 1.3,
      high: 1.1
    };
    
    const threshold = sensitivityMultiplier[sensitivity] || 1.3;
    
    let timeFrame, groupBy;
    if (period === 'weekly') {
      timeFrame = '8 weeks';
      groupBy = 'week';
    } else {
      timeFrame = '6 months';
      groupBy = 'month';
    }
    
    // คำนวณค่าเฉลี่ยและตรวจสอบความผิดปกติ
    const result = await db.query(`
      WITH period_spending AS (
        SELECT 
          DATE_TRUNC($1, transaction_date) as period,
          c.name as category_name,
          c.id as category_id,
          SUM(amount) as total_amount
        FROM transactions t
        JOIN categories c ON t.category_id = c.id
        WHERE t.user_id = $2 
          AND t.type = 'expense'
          AND t.transaction_date >= CURRENT_DATE - INTERVAL $3
        GROUP BY DATE_TRUNC($1, transaction_date), c.id, c.name
      ),
      avg_spending AS (
        SELECT 
          category_id,
          category_name,
          AVG(total_amount) as avg_amount,
          STDDEV(total_amount) as stddev_amount,
          COUNT(*) as period_count
        FROM period_spending
        GROUP BY category_id, category_name
        HAVING COUNT(*) >= 3
      ),
      recent_spending AS (
        SELECT 
          c.name as category_name,
          c.id as category_id,
          SUM(t.amount) as recent_amount
        FROM transactions t
        JOIN categories c ON t.category_id = c.id
        WHERE t.user_id = $2 
          AND t.type = 'expense'
          AND t.transaction_date >= CURRENT_DATE - INTERVAL '1 ${groupBy}'
        GROUP BY c.id, c.name
      )
      SELECT 
        a.category_name,
        a.avg_amount,
        r.recent_amount,
        (r.recent_amount - a.avg_amount) as difference,
        ((r.recent_amount - a.avg_amount) / a.avg_amount * 100) as percentage_change,
        CASE 
          WHEN r.recent_amount > (a.avg_amount * $4) THEN 'high'
          WHEN r.recent_amount > (a.avg_amount * 1.1) THEN 'medium'
          ELSE 'normal'
        END as anomaly_level
      FROM avg_spending a
      JOIN recent_spending r ON a.category_id = r.category_id
      WHERE r.recent_amount > (a.avg_amount * 1.1)
      ORDER BY percentage_change DESC
    `, [groupBy, userId, timeFrame, threshold]);
    
    return {
      period: period,
      sensitivity: sensitivity,
      anomalies: result.rows.map(row => ({
        category: row.category_name,
        average_amount: parseFloat(row.avg_amount),
        recent_amount: parseFloat(row.recent_amount),
        difference: parseFloat(row.difference),
        percentage_change: parseFloat(row.percentage_change),
        severity: row.anomaly_level,
        message: this.generateAnomalyMessage(row)
      }))
    };
  }

  generateAnomalyMessage(anomaly) {
    const percentage = Math.round(anomaly.percentage_change);
    const category = anomaly.category_name;
    
    if (percentage > 50) {
      return `การใช้จ่ายในหมวด "${category}" เพิ่มขึ้น ${percentage}% จากค่าเฉลี่ย - ควรตรวจสอบ!`;
    } else if (percentage > 25) {
      return `การใช้จ่ายในหมวด "${category}" สูงกว่าปกติ ${percentage}%`;
    } else {
      return `การใช้จ่ายในหมวด "${category}" เพิ่มขึ้นเล็กน้อย ${percentage}%`;
    }
  }

  // สรุปพฤติกรรมรายสัปดาห์
  async getWeeklyBehaviorSummary(userId, weeksBack = 4) {
    const result = await db.query(`
      SELECT 
        EXTRACT(DOW FROM transaction_date) as day_of_week,
        CASE EXTRACT(DOW FROM transaction_date)
          WHEN 0 THEN 'อาทิตย์'
          WHEN 1 THEN 'จันทร์'
          WHEN 2 THEN 'อังคาร'
          WHEN 3 THEN 'พุธ'
          WHEN 4 THEN 'พฤหัสบดี'
          WHEN 5 THEN 'ศุกร์'
          WHEN 6 THEN 'เสาร์'
        END as day_name,
        c.name as top_category,
        COUNT(t.id) as transaction_count,
        SUM(t.amount) as total_amount,
        AVG(t.amount) as avg_amount
      FROM transactions t
      JOIN categories c ON t.category_id = c.id
      WHERE t.user_id = $1 
        AND t.type = 'expense'
        AND t.transaction_date >= CURRENT_DATE - INTERVAL '$2 weeks'
      GROUP BY EXTRACT(DOW FROM transaction_date), c.id, c.name
      ORDER BY day_of_week, total_amount DESC
    `, [userId, weeksBack]);
    
    // จัดกลุ่มข้อมูลตามวัน
    const weeklyBehavior = {};
    result.rows.forEach(row => {
      const day = row.day_name;
      if (!weeklyBehavior[day]) {
        weeklyBehavior[day] = {
          day: day,
          transaction_count: 0,
          total_amount: 0,
          categories: []
        };
      }
      
      weeklyBehavior[day].transaction_count += parseInt(row.transaction_count);
      weeklyBehavior[day].total_amount += parseFloat(row.total_amount);
      weeklyBehavior[day].categories.push({
        name: row.top_category,
        amount: parseFloat(row.total_amount),
        count: parseInt(row.transaction_count),
        avg_amount: parseFloat(row.avg_amount)
      });
    });
    
    // หาจุดเด่นของแต่ละวัน
    Object.keys(weeklyBehavior).forEach(day => {
      const dayData = weeklyBehavior[day];
      dayData.categories = dayData.categories.slice(0, 3); // แสดงแค่ 3 หมวดหมู่แรก
      
      // สร้างข้อความสรุป
      const topCategory = dayData.categories[0];
      dayData.insight = topCategory 
        ? `วัน${day} คุณใช้จ่ายกับ "${topCategory.name}" มากที่สุด เฉลี่ย ${topCategory.avg_amount.toLocaleString()} บาท/ครั้ง`
        : `วัน${day} ไม่มีการใช้จ่าย`;
    });
    
    return {
      period: `${weeksBack} สัปดาห์ที่ผ่านมา`,
      weekly_pattern: Object.values(weeklyBehavior),
      summary: this.generateWeeklySummary(weeklyBehavior)
    };
  }

  generateWeeklySummary(weeklyBehavior) {
    const days = Object.keys(weeklyBehavior);
    if (days.length === 0) return 'ไม่มีข้อมูลการใช้จ่าย';
    
    // หาวันที่ใช้จ่ายมากที่สุด
    const maxSpendingDay = days.reduce((max, day) => 
      weeklyBehavior[day].total_amount > weeklyBehavior[max].total_amount ? day : max
    );
    
    // หาวันที่ทำธุรกรรมบ่อยที่สุด
    const maxTransactionDay = days.reduce((max, day) => 
      weeklyBehavior[day].transaction_count > weeklyBehavior[max].transaction_count ? day : max
    );
    
    return {
      highest_spending_day: maxSpendingDay,
      highest_spending_amount: weeklyBehavior[maxSpendingDay].total_amount,
      most_active_day: maxTransactionDay,
      most_active_count: weeklyBehavior[maxTransactionDay].transaction_count,
      insight: `คุณมักจะใช้จ่ายมากที่สุดในวัน${maxSpendingDay} และทำธุรกรรมบ่อยที่สุดในวัน${maxTransactionDay}`
    };
  }

  // แนะนำหมวดหมู่อัตโนมัติ
  async suggestCategory(userId, description) {
    const keywords = {
      'อาหารและเครื่องดื่ม': ['กาแฟ', 'ร้านอาหาร', 'อาหาร', 'เครื่องดื่ม', 'starbucks', 'mcdonald', 'kfc', 'pizza'],
      'การเดินทาง': ['แท็กซี่', 'รถไฟ', 'เบิร์ด', 'grab', 'bolt', 'น้ำมัน', 'bts', 'mrt'],
      'ช้อปปิ้ง': ['เสื้อผ้า', 'รองเท้า', 'กระเป๋า', 'เครื่องสำอาง', 'uniqlo', 'h&m'],
      'บันเทิง': ['หนัง', 'คอนเสิร์ต', 'เกม', 'netflix', 'spotify', 'youtube'],
      'สุขภาพ': ['โรงพยาบาล', 'หมอ', 'ยา', 'วิตามิน', 'ฟิตเนส'],
      'การศึกษา': ['หนังสือ', 'คอร์ส', 'เรียน', 'อบรม'],
      'บ้านและที่อยู่': ['ค่าเช่า', 'ไฟฟ้า', 'น้ำ', 'อินเทอร์เน็ต', 'ค่าบ้าน']
    };
    
    const normalizedDescription = description.toLowerCase();
    const suggestions = [];
    
    // ค้นหาตาม keyword
    Object.keys(keywords).forEach(category => {
      const score = keywords[category].reduce((score, keyword) => {
        return normalizedDescription.includes(keyword.toLowerCase()) ? score + 1 : score;
      }, 0);
      
      if (score > 0) {
        suggestions.push({
          category_name: category,
          confidence: score / keywords[category].length,
          matched_keywords: keywords[category].filter(k => 
            normalizedDescription.includes(k.toLowerCase())
          )
        });
      }
    });
    
    // เรียงตามความน่าจะเป็น
    suggestions.sort((a, b) => b.confidence - a.confidence);
    
    // ดึงประวัติการใช้งานของ user
    const historyResult = await db.query(`
      SELECT c.name, COUNT(*) as usage_count
      FROM transactions t
      JOIN categories c ON t.category_id = c.id
      WHERE t.user_id = $1 AND t.note ILIKE $2
      GROUP BY c.id, c.name
      ORDER BY usage_count DESC
      LIMIT 3
    `, [userId, `%${description}%`]);
    
    return {
      description: description,
      ai_suggestions: suggestions.slice(0, 3),
      user_history: historyResult.rows.map(row => ({
        category_name: row.name,
        usage_count: parseInt(row.usage_count),
        confidence: 0.9 // ประวัติการใช้งานมีความน่าเชื่อถือสูง
      })),
      recommendation: suggestions.length > 0 
        ? suggestions[0].category_name 
        : 'อื่นๆ'
    };
  }

  // ข้อมูลเชิงลึกส่วนตัว
  async generatePersonalInsights(userId, period = 'monthly') {
    const insights = [];
    
    // Insight 1: ช่วงเวลาที่ใช้จ่ายมากที่สุด
    const timePatternResult = await db.query(`
      SELECT 
        EXTRACT(HOUR FROM created_at) as hour,
        COUNT(*) as transaction_count,
        SUM(amount) as total_amount
      FROM transactions
      WHERE user_id = $1 AND type = 'expense'
        AND transaction_date >= CURRENT_DATE - INTERVAL '1 month'
      GROUP BY EXTRACT(HOUR FROM created_at)
      ORDER BY total_amount DESC
      LIMIT 1
    `, [userId]);
    
    if (timePatternResult.rows.length > 0) {
      const peak = timePatternResult.rows[0];
      insights.push({
        type: 'time_pattern',
        title: 'ช่วงเวลาที่ใช้จ่ายมากที่สุด',
        message: `คุณมักจะใช้จ่ายมากที่สุดในช่วงเวลา ${peak.hour}:00 น.`,
        value: `${peak.total_amount} บาท (${peak.transaction_count} ครั้ง)`,
        recommendation: peak.hour >= 18 ? 'ลองวางแผนงบสำหรับช่วงเย็น' : 'ควบคุมการใช้จ่ายในช่วงเช้า'
      });
    }
    
    // Insight 2: หมวดหมู่ที่เติบโตเร็วที่สุด
    const growthResult = await db.query(`
      WITH current_month AS (
        SELECT c.name, SUM(t.amount) as current_amount
        FROM transactions t
        JOIN categories c ON t.category_id = c.id
        WHERE t.user_id = $1 AND t.type = 'expense'
          AND t.transaction_date >= DATE_TRUNC('month', CURRENT_DATE)
        GROUP BY c.id, c.name
      ),
      previous_month AS (
        SELECT c.name, SUM(t.amount) as previous_amount
        FROM transactions t
        JOIN categories c ON t.category_id = c.id
        WHERE t.user_id = $1 AND t.type = 'expense'
          AND t.transaction_date >= DATE_TRUNC('month', CURRENT_DATE - INTERVAL '1 month')
          AND t.transaction_date < DATE_TRUNC('month', CURRENT_DATE)
        GROUP BY c.id, c.name
      )
      SELECT 
        cm.name,
        cm.current_amount,
        COALESCE(pm.previous_amount, 0) as previous_amount,
        ((cm.current_amount - COALESCE(pm.previous_amount, 0)) / NULLIF(COALESCE(pm.previous_amount, 0), 0) * 100) as growth_rate
      FROM current_month cm
      LEFT JOIN previous_month pm ON cm.name = pm.name
      WHERE COALESCE(pm.previous_amount, 0) > 0
      ORDER BY growth_rate DESC
      LIMIT 1
    `, [userId]);
    
    if (growthResult.rows.length > 0) {
      const growth = growthResult.rows[0];
      insights.push({
        type: 'category_growth',
        title: 'หมวดหมู่ที่เติบโตเร็วที่สุด',
        message: `การใช้จ่ายในหมวด "${growth.name}" เพิ่มขึ้น ${Math.round(growth.growth_rate)}% จากเดือนที่แล้ว`,
        value: `${growth.current_amount} บาท (จาก ${growth.previous_amount} บาท)`,
        recommendation: growth.growth_rate > 50 ? 'ควรระวังการใช้จ่ายในหมวดหมู่นี้' : 'ติดตามการใช้จ่ายต่อไป'
      });
    }
    
    // Insight 3: ความสม่ำเสมอในการใช้จ่าย
    const consistencyResult = await db.query(`
      SELECT 
        DATE_TRUNC('day', transaction_date) as day,
        SUM(amount) as daily_amount
      FROM transactions
      WHERE user_id = $1 AND type = 'expense'
        AND transaction_date >= CURRENT_DATE - INTERVAL '30 days'
      GROUP BY DATE_TRUNC('day', transaction_date)
    `, [userId]);
    
    if (consistencyResult.rows.length >= 7) {
      const amounts = consistencyResult.rows.map(r => parseFloat(r.daily_amount));
      const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length;
      const variance = amounts.reduce((sum, amount) => sum + Math.pow(amount - avg, 2), 0) / amounts.length;
      const stdDev = Math.sqrt(variance);
      const coefficient = stdDev / avg;
      
      insights.push({
        type: 'spending_consistency',
        title: 'ความสม่ำเสมอในการใช้จ่าย',
        message: coefficient < 0.5 
          ? 'การใช้จ่ายของคุณค่อนข้างสม่ำเสมอ' 
          : 'การใช้จ่ายของคุณผันแปรค่อนข้างมาก',
        value: `ค่าเบี่ยงเบนมาตรฐาน: ${stdDev.toFixed(0)} บาท`,
        recommendation: coefficient < 0.5 
          ? 'ดีมาก! รักษาวินัยการใช้จ่ายต่อไป' 
          : 'ลองวางแผนงบประมาณรายวันให้ชัดเจนขึ้น'
      });
    }
    
    return {
      period: period,
      generated_at: new Date(),
      insights: insights,
      summary: `วิเคราะห์พบข้อมูลเชิงลึก ${insights.length} ประเด็นจากพฤติกรรมการใช้จ่ายของคุณ`
    };
  }

  // คะแนนสุขภาพการเงิน
  async calculateFinancialHealthScore(userId) {
    const scores = {
      savings_rate: 0,      // อัตราการออม (30%)
      expense_control: 0,   // การควบคุมรายจ่าย (25%)
      consistency: 0,       // ความสม่ำเสมอ (20%)
      goal_progress: 0,     // ความก้าวหน้าของเป้าหมาย (15%)
      diversity: 0          // ความหลากหลายของบัญชี (10%)
    };
    
    // 1. อัตราการออม
    const savingsResult = await db.query(`
      SELECT 
        COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) as total_income,
        COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) as total_expense
      FROM transactions
      WHERE user_id = $1 
        AND transaction_date >= CURRENT_DATE - INTERVAL '3 months'
    `, [userId]);
    
    const { total_income, total_expense } = savingsResult.rows[0];
    const savingsRate = total_income > 0 ? ((total_income - total_expense) / total_income) * 100 : 0;
    
    if (savingsRate >= 20) scores.savings_rate = 100;
    else if (savingsRate >= 10) scores.savings_rate = 70;
    else if (savingsRate >= 5) scores.savings_rate = 50;
    else if (savingsRate >= 0) scores.savings_rate = 30;
    else scores.savings_rate = 0;
    
    // 2. การควบคุมรายจ่าย (เทียบกับงบประมาณ)
    const budgetResult = await db.query(`
      SELECT 
        COUNT(*) as total_budgets,
        COUNT(CASE WHEN spent_amount <= amount THEN 1 END) as within_budget
      FROM budgets
      WHERE user_id = $1 AND is_active = true
    `, [userId]);
    
    const budgetData = budgetResult.rows[0];
    if (parseInt(budgetData.total_budgets) > 0) {
      const budgetCompliance = (parseInt(budgetData.within_budget) / parseInt(budgetData.total_budgets)) * 100;
      scores.expense_control = budgetCompliance;
    } else {
      // ถ้าไม่มีงบประมาณ ใช้ความสม่ำเสมอของรายจ่าย
      scores.expense_control = 50;
    }
    
    // 3. ความสม่ำเสมอ
    const consistencyResult = await db.query(`
      SELECT 
        DATE_TRUNC('week', transaction_date) as week,
        SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END) as weekly_expense
      FROM transactions
      WHERE user_id = $1 
        AND transaction_date >= CURRENT_DATE - INTERVAL '8 weeks'
      GROUP BY DATE_TRUNC('week', transaction_date)
    `, [userId]);
    
    if (consistencyResult.rows.length >= 4) {
      const expenses = consistencyResult.rows.map(r => parseFloat(r.weekly_expense));
      const avg = expenses.reduce((a, b) => a + b, 0) / expenses.length;
      const variance = expenses.reduce((sum, expense) => sum + Math.pow(expense - avg, 2), 0) / expenses.length;
      const coefficient = avg > 0 ? Math.sqrt(variance) / avg : 1;
      
      scores.consistency = Math.max(0, 100 - (coefficient * 100));
    }
    
    // 4. ความก้าวหน้าของเป้าหมาย
    const goalsResult = await db.query(`
      SELECT 
        COUNT(*) as total_goals,
        AVG(CASE WHEN target_amount > 0 THEN (current_amount / target_amount * 100) ELSE 0 END) as avg_progress
      FROM savings_goals
      WHERE user_id = $1 AND is_active = true
    `, [userId]);
    
    const goalsData = goalsResult.rows[0];
    if (parseInt(goalsData.total_goals) > 0) {
      scores.goal_progress = Math.min(100, parseFloat(goalsData.avg_progress));
    }
    
    // 5. ความหลากหลายของบัญชี
    const accountsResult = await db.query(`
      SELECT COUNT(DISTINCT type) as account_types
      FROM accounts
      WHERE user_id = $1
    `, [userId]);
    
    const accountTypes = parseInt(accountsResult.rows[0].account_types);
    scores.diversity = Math.min(100, accountTypes * 25); // ทุก type = 25 คะแนน
    
    // คำนวณคะแนนรวม
    const weights = {
      savings_rate: 0.3,
      expense_control: 0.25,
      consistency: 0.2,
      goal_progress: 0.15,
      diversity: 0.1
    };
    
    const totalScore = Object.keys(scores).reduce((total, key) => {
      return total + (scores[key] * weights[key]);
    }, 0);
    
    let grade, message;
    if (totalScore >= 80) {
      grade = 'A';
      message = 'ยอดเยี่ยม! สุขภาพการเงินของคุณอยู่ในเกณฑ์ดีมาก';
    } else if (totalScore >= 60) {
      grade = 'B';
      message = 'ดี! มีการจัดการการเงินที่ดี แต่ยังมีจุดปรับปรุง';
    } else if (totalScore >= 40) {
      grade = 'C';
      message = 'พอใช้ ควรเพิ่มวินัยการเงินและการวางแผน';
    } else {
      grade = 'D';
      message = 'ต้องปรับปรุง! ควรเริ่มวางแผนการเงินอย่างจริงจัง';
    }
    
    return {
      total_score: Math.round(totalScore),
      grade: grade,
      message: message,
      breakdown: {
        savings_rate: {
          score: Math.round(scores.savings_rate),
          weight: '30%',
          description: 'อัตราการออม',
          value: `${savingsRate.toFixed(1)}%`
        },
        expense_control: {
          score: Math.round(scores.expense_control),
          weight: '25%',
          description: 'การควบคุมรายจ่าย',
          value: budgetData.total_budgets > 0 
            ? `${Math.round((budgetData.within_budget / budgetData.total_budgets) * 100)}% งบประมาณ`
            : 'ไม่มีงบประมาณ'
        },
        consistency: {
          score: Math.round(scores.consistency),
          weight: '20%',
          description: 'ความสม่ำเสมอ',
          value: 'วิเคราะห์จากรายจ่ายรายสัปดาห์'
        },
        goal_progress: {
          score: Math.round(scores.goal_progress),
          weight: '15%',
          description: 'ความก้าวหน้าเป้าหมาย',
          value: goalsData.total_goals > 0 
            ? `${parseFloat(goalsData.avg_progress).toFixed(1)}% เฉลี่ย`
            : 'ไม่มีเป้าหมาย'
        },
        diversity: {
          score: Math.round(scores.diversity),
          weight: '10%',
          description: 'ความหลากหลายบัญชี',
          value: `${accountTypes} ประเภท`
        }
      },
      recommendations: this.generateHealthRecommendations(scores, totalScore)
    };
  }

  generateHealthRecommendations(scores, totalScore) {
    const recommendations = [];
    
    if (scores.savings_rate < 50) {
      recommendations.push({
        category: 'การออม',
        message: 'เพิ่มอัตราการออมให้ได้อย่างน้อย 10% ของรายได้',
        priority: 'high'
      });
    }
    
    if (scores.expense_control < 60) {
      recommendations.push({
        category: 'การควบคุมรายจ่าย',
        message: 'ตั้งงบประมาณและติดตามการใช้จ่ายในแต่ละหมวดหมู่',
        priority: 'high'
      });
    }
    
    if (scores.goal_progress < 40) {
      recommendations.push({
        category: 'เป้าหมายการออม',
        message: 'ตั้งเป้าหมายการออมที่ชัดเจนและวางแผนการบรรลุ',
        priority: 'medium'
      });
    }
    
    if (scores.consistency < 50) {
      recommendations.push({
        category: 'ความสม่ำเสมอ',
        message: 'สร้างวินัยการใช้จ่ายและติดตามอย่างสม่ำเสมอ',
        priority: 'medium'
      });
    }
    
    if (scores.diversity < 50) {
      recommendations.push({
        category: 'ความหลากหลาย',
        message: 'พิจารณาแยกบัญชีสำหรับวัตถุประสงค์ต่างๆ',
        priority: 'low'
      });
    }
    
    return recommendations;
  }

  // คำแนะนำเพื่อปรับปรุงการเงิน
  async getImprovementSuggestions(userId) {
    const healthScore = await this.calculateFinancialHealthScore(userId);
    const anomalies = await this.detectSpendingAnomalies(userId);
    
    return {
      health_based: healthScore.recommendations,
      spending_based: anomalies.anomalies.length > 0 
        ? [{
            category: 'การใช้จ่ายผิดปกติ',
            message: `พบการใช้จ่ายผิดปกติ ${anomalies.anomalies.length} หมวดหมู่`,
            priority: 'high',
            details: anomalies.anomalies.slice(0, 3)
          }]
        : [],
      quick_wins: [
        {
          title: 'ตั้งเป้าหมายการออมระยะสั้น',
          description: 'เริ่มด้วยเป้าหมายเล็กๆ ที่บรรลุได้ใน 1-3 เดือน',
          effort: 'ต่ำ',
          impact: 'กลาง'
        },
        {
          title: 'ทบทวนรายจ่ายประจำ',
          description: 'ตรวจสอบ subscription และรายจ่ายที่หักอัตโนมัติ',
          effort: 'ต่ำ',
          impact: 'สูง'
        },
        {
          title: 'ใช้ระบบซอง (Envelope System)',
          description: 'แยกงบประมาณแต่ละหมวดหมู่อย่างชัดเจน',
          effort: 'กลาง',
          impact: 'สูง'
        }
      ]
    };
  }

  // เปรียบเทียบกับเดือนที่แล้ว
  async getMonthComparison(userId, month, year) {
    const currentDate = new Date();
    const targetMonth = month || (currentDate.getMonth() + 1);
    const targetYear = year || currentDate.getFullYear();
    
    // เดือนเป้าหมาย
    const currentResult = await db.query(`
      SELECT 
        type,
        COUNT(*) as transaction_count,
        SUM(amount) as total_amount,
        AVG(amount) as avg_amount
      FROM transactions
      WHERE user_id = $1 
        AND EXTRACT(MONTH FROM transaction_date) = $2
        AND EXTRACT(YEAR FROM transaction_date) = $3
      GROUP BY type
    `, [userId, targetMonth, targetYear]);
    
    // เดือนก่อนหน้า
    let prevMonth = targetMonth - 1;
    let prevYear = targetYear;
    if (prevMonth === 0) {
      prevMonth = 12;
      prevYear = targetYear - 1;
    }
    
    const previousResult = await db.query(`
      SELECT 
        type,
        COUNT(*) as transaction_count,
        SUM(amount) as total_amount,
        AVG(amount) as avg_amount
      FROM transactions
      WHERE user_id = $1 
        AND EXTRACT(MONTH FROM transaction_date) = $2
        AND EXTRACT(YEAR FROM transaction_date) = $3
      GROUP BY type
    `, [userId, prevMonth, prevYear]);
    
    // จัดรูปแบบข้อมูล
    const formatData = (results) => {
      const data = { income: 0, expense: 0, income_count: 0, expense_count: 0 };
      results.forEach(row => {
        data[row.type] = parseFloat(row.total_amount);
        data[`${row.type}_count`] = parseInt(row.transaction_count);
      });
      return data;
    };
    
    const current = formatData(currentResult.rows);
    const previous = formatData(previousResult.rows);
    
    // คำนวณการเปลี่ยนแปลง
    const calculateChange = (current, previous) => {
      if (previous === 0) return current > 0 ? 100 : 0;
      return ((current - previous) / previous) * 100;
    };
    
    return {
      period: {
        current: `${targetMonth}/${targetYear}`,
        previous: `${prevMonth}/${prevYear}`
      },
      comparison: {
        income: {
          current: current.income,
          previous: previous.income,
          change_amount: current.income - previous.income,
          change_percentage: calculateChange(current.income, previous.income),
          transaction_count: {
            current: current.income_count,
            previous: previous.income_count,
            change: current.income_count - previous.income_count
          }
        },
        expense: {
          current: current.expense,
          previous: previous.expense,
          change_amount: current.expense - previous.expense,
          change_percentage: calculateChange(current.expense, previous.expense),
          transaction_count: {
            current: current.expense_count,
            previous: previous.expense_count,
            change: current.expense_count - previous.expense_count
          }
        },
        net: {
          current: current.income - current.expense,
          previous: previous.income - previous.expense,
          change_amount: (current.income - current.expense) - (previous.income - previous.expense)
        }
      },
      insights: this.generateComparisonInsights(current, previous)
    };
  }

  generateComparisonInsights(current, previous) {
    const insights = [];
    
    const incomeChange = previous.income > 0 ? ((current.income - previous.income) / previous.income) * 100 : 0;
    const expenseChange = previous.expense > 0 ? ((current.expense - previous.expense) / previous.expense) * 100 : 0;
    
    if (incomeChange > 10) {
      insights.push({
        type: 'positive',
        message: `รายได้เพิ่มขึ้น ${incomeChange.toFixed(1)}% ดีมาก!`
      });
    } else if (incomeChange < -10) {
      insights.push({
        type: 'warning',
        message: `รายได้ลดลง ${Math.abs(incomeChange).toFixed(1)}% ควรระวัง`
      });
    }
    
    if (expenseChange > 20) {
      insights.push({
        type: 'warning',
        message: `รายจ่ายเพิ่มขึ้น ${expenseChange.toFixed(1)}% ค่อนข้างมาก`
      });
    } else if (expenseChange < -10) {
      insights.push({
        type: 'positive',
        message: `รายจ่ายลดลง ${Math.abs(expenseChange).toFixed(1)}% ดีมาก!`
      });
    }
    
    const currentNet = current.income - current.expense;
    const previousNet = previous.income - previous.expense;
    
    if (currentNet > previousNet) {
      insights.push({
        type: 'positive',
        message: 'เงินเหลือเพิ่มขึ้นจากเดือนที่แล้ว'
      });
    } else if (currentNet < previousNet) {
      insights.push({
        type: 'warning',
        message: 'เงินเหลือลดลงจากเดือนที่แล้ว'
      });
    }
    
    return insights;
  }

  // พยากรณ์การใช้จ่าย
  async generateSpendingForecast(userId, monthsAhead = 3) {
    // ดึงข้อมูลย้อนหลัง 6 เดือน
    const historicalResult = await db.query(`
      SELECT 
        DATE_TRUNC('month', transaction_date) as month,
        c.name as category_name,
        SUM(amount) as total_amount
      FROM transactions t
      JOIN categories c ON t.category_id = c.id
      WHERE t.user_id = $1 
        AND t.type = 'expense'
        AND t.transaction_date >= CURRENT_DATE - INTERVAL '6 months'
      GROUP BY DATE_TRUNC('month', transaction_date), c.id, c.name
      ORDER BY month, category_name
    `, [userId]);
    
    // จัดกลุ่มข้อมูลตามหมวดหมู่
    const categoryData = {};
    historicalResult.rows.forEach(row => {
      if (!categoryData[row.category_name]) {
        categoryData[row.category_name] = [];
      }
      categoryData[row.category_name].push(parseFloat(row.total_amount));
    });
    
    // สร้างการพยากรณ์แบบเรียบง่าย (เฉลี่ยเคลื่อนที่)
    const forecasts = [];
    
    Object.keys(categoryData).forEach(category => {
      const amounts = categoryData[category];
      if (amounts.length >= 3) {
        // คำนวณแนวโน้ม
        const recent3Months = amounts.slice(-3);
        const avg = recent3Months.reduce((a, b) => a + b, 0) / recent3Months.length;
        
        // คำนวณ trend (slope)
        let trend = 0;
        if (amounts.length >= 2) {
          const recent = amounts[amounts.length - 1];
          const previous = amounts[amounts.length - 2];
          trend = (recent - previous) / previous;
        }
        
        forecasts.push({
          category: category,
          historical_average: avg,
          trend_percentage: trend * 100,
          predicted_amounts: Array.from({ length: monthsAhead }, (_, i) => {
            return Math.max(0, avg * (1 + (trend * (i + 1) * 0.5))); // ลดอิทธิพล trend ลง
          })
        });
      }
    });
    
    // คำนวณยอดรวมแต่ละเดือน
    const monthlyTotals = Array.from({ length: monthsAhead }, (_, i) => {
      const total = forecasts.reduce((sum, forecast) => {
        return sum + (forecast.predicted_amounts[i] || 0);
      }, 0);
      
      const currentDate = new Date();
      const forecastDate = new Date(currentDate.getFullYear(), currentDate.getMonth() + i + 1);
      
      return {
        month: `${forecastDate.getMonth() + 1}/${forecastDate.getFullYear()}`,
        predicted_total: total
      };
    });
    
    return {
      forecast_period: `${monthsAhead} เดือนข้างหน้า`,
      methodology: 'เฉลี่ยเคลื่อนที่ + แนวโน้ม',
      accuracy_note: 'การพยากรณ์อิงจากข้อมูลประวัติ อาจมีความคลาดเคลื่อน',
      category_forecasts: forecasts.sort((a, b) => b.historical_average - a.historical_average),
      monthly_totals: monthlyTotals,
      recommendations: this.generateForecastRecommendations(forecasts, monthlyTotals)
    };
  }

  generateForecastRecommendations(forecasts, monthlyTotals) {
    const recommendations = [];
    
    // หาหมวดหมู่ที่มีแนวโน้มเพิ่มขึ้นมาก
    const increasingCategories = forecasts.filter(f => f.trend_percentage > 20);
    if (increasingCategories.length > 0) {
      recommendations.push({
        type: 'warning',
        message: `หมวดหมู่ที่มีแนวโน้มเพิ่มขึ้น: ${increasingCategories.map(c => c.category).join(', ')}`,
        action: 'ควรวางแผนงบประมาณเพิ่มเติม'
      });
    }
    
    // ตรวจสอบการเพิ่มขึ้นของรายจ่ายรวม
    const totalIncrease = monthlyTotals.length >= 2 
      ? ((monthlyTotals[monthlyTotals.length - 1].predicted_total - monthlyTotals[0].predicted_total) / monthlyTotals[0].predicted_total) * 100
      : 0;
    
    if (totalIncrease > 15) {
      recommendations.push({
        type: 'alert',
        message: `รายจ่ายรวมคาดว่าจะเพิ่มขึ้น ${totalIncrease.toFixed(1)}%`,
        action: 'ควรปรับลดรายจ่ายในบางหมวดหมู่'
      });
    }
    
    recommendations.push({
      type: 'tip',
      message: 'การพยากรณ์นี้เป็นเพียงการประมาณ',
      action: 'ควรติดตามผลจริงและปรับแผนตามความเป็นจริง'
    });
    
    return recommendations;
  }
}

module.exports = new InsightService();
