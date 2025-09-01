#!/bin/bash

# Comprehensive Feature Check Script
echo "🔍 Savvy Service - Complete Feature Check"
echo "========================================"

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Counters
TOTAL_TESTS=0
PASSED_TESTS=0
FAILED_TESTS=0

# Function to check if file exists
check_file() {
    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    if [ -f "$1" ]; then
        echo -e "${GREEN}✅ $1${NC}"
        PASSED_TESTS=$((PASSED_TESTS + 1))
    else
        echo -e "${RED}❌ $1 - Missing${NC}"
        FAILED_TESTS=$((FAILED_TESTS + 1))
    fi
}

# Function to check if directory exists
check_dir() {
    TOTAL_TESTS=$((TOTAL_TESTS + 1))
    if [ -d "$1" ]; then
        echo -e "${GREEN}✅ $1/${NC}"
        PASSED_TESTS=$((PASSED_TESTS + 1))
    else
        echo -e "${RED}❌ $1/ - Missing${NC}"
        FAILED_TESTS=$((FAILED_TESTS + 1))
    fi
}

echo ""
echo -e "${BLUE}📁 Checking Project Structure...${NC}"
echo "================================="

# Check main directories
check_dir "api"
check_dir "lib"
check_dir "lib/controllers"
check_dir "lib/services"
check_dir "lib/utils"
check_dir "sql"

echo ""
echo -e "${BLUE}🔌 Checking API Endpoints...${NC}"
echo "============================="

# Check API files
check_file "api/auth.js"
check_file "api/users.js"
check_file "api/accounts.js"
check_file "api/categories.js"
check_file "api/transactions.js"
check_file "api/budgets.js"
check_file "api/dashboard.js"
check_file "api/insights.js"
check_file "api/savings-goals.js"

echo ""
echo -e "${BLUE}🎮 Checking Controllers...${NC}"
echo "=========================="

# Check controller files
check_file "lib/controllers/authController.js"
check_file "lib/controllers/userController.js"
check_file "lib/controllers/accountController.js"
check_file "lib/controllers/categoryController.js"
check_file "lib/controllers/transactionController.js"
check_file "lib/controllers/budgetController.js"
check_file "lib/controllers/dashboardController.js"
check_file "lib/controllers/insightController.js"
check_file "lib/controllers/savingsGoalController.js"
check_file "lib/controllers/recurringTransactionController.js"

echo ""
echo -e "${BLUE}⚙️ Checking Services...${NC}"
echo "======================"

# Check service files
check_file "lib/services/authService.js"
check_file "lib/services/userService.js"
check_file "lib/services/accountService.js"
check_file "lib/services/categoryService.js"
check_file "lib/services/transactionService.js"
check_file "lib/services/budgetService.js"
check_file "lib/services/dashboardService.js"
check_file "lib/services/insightService.js"
check_file "lib/services/savingsGoalService.js"
check_file "lib/services/recurringTransactionService.js"

echo ""
echo -e "${BLUE}🔧 Checking Utilities...${NC}"
echo "======================="

# Check utility files
check_file "lib/utils/auth.js"
check_file "lib/utils/validation.js"
check_file "lib/db.js"

echo ""
echo -e "${BLUE}🗄️ Checking Database Files...${NC}"
echo "============================"

# Check database files
check_file "sql/schema.sql"
check_file "sql/default_categories.sql"

echo ""
echo -e "${BLUE}📋 Checking Configuration Files...${NC}"
echo "================================="

# Check config files
check_file "package.json"
check_file "vercel.json"
check_file ".env"
check_file ".gitignore"
check_file "README.md"

echo ""
echo -e "${BLUE}🧪 Checking Test Files...${NC}"
echo "========================"

# Check test files
check_file "test-advanced-features.sh"

echo ""
echo -e "${BLUE}📊 Feature Completeness Check...${NC}"
echo "==============================="

# MVP Features Check
echo ""
echo -e "${YELLOW}MVP Features:${NC}"

# Transaction Management
if [ -f "lib/controllers/transactionController.js" ] && [ -f "lib/services/transactionService.js" ]; then
    echo -e "${GREEN}✅ Transaction Management (CRUD)${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${RED}❌ Transaction Management${NC}"
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi
TOTAL_TESTS=$((TOTAL_TESTS + 1))

# Dashboard
if [ -f "lib/controllers/dashboardController.js" ] && [ -f "lib/services/dashboardService.js" ]; then
    echo -e "${GREEN}✅ Dashboard Summary${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${RED}❌ Dashboard Summary${NC}"
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi
TOTAL_TESTS=$((TOTAL_TESTS + 1))

# Authentication
if [ -f "lib/controllers/authController.js" ] && [ -f "lib/services/authService.js" ]; then
    echo -e "${GREEN}✅ User Authentication${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${RED}❌ User Authentication${NC}"
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi
TOTAL_TESTS=$((TOTAL_TESTS + 1))

echo ""
echo -e "${YELLOW}Good-to-Have Features:${NC}"

# Advanced Transaction Management
if grep -q "search" lib/controllers/transactionController.js && grep -q "pie-chart" api/transactions.js; then
    echo -e "${GREEN}✅ Advanced Transaction Features (Search, Charts)${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${RED}❌ Advanced Transaction Features${NC}"
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi
TOTAL_TESTS=$((TOTAL_TESTS + 1))

# Category Management
if [ -f "lib/controllers/categoryController.js" ] && grep -q "archive" lib/controllers/categoryController.js; then
    echo -e "${GREEN}✅ Advanced Category Management${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${RED}❌ Advanced Category Management${NC}"
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi
TOTAL_TESTS=$((TOTAL_TESTS + 1))

# Data Visualization
if grep -q "getPieChartData\|getBarChartData" lib/controllers/transactionController.js; then
    echo -e "${GREEN}✅ Data Visualization (Pie Chart, Bar Chart)${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${RED}❌ Data Visualization${NC}"
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi
TOTAL_TESTS=$((TOTAL_TESTS + 1))

echo ""
echo -e "${YELLOW}Advanced Features:${NC}"

# Budget Management
if [ -f "lib/controllers/budgetController.js" ] && [ -f "lib/services/budgetService.js" ]; then
    echo -e "${GREEN}✅ Budget Management${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${RED}❌ Budget Management${NC}"
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi
TOTAL_TESTS=$((TOTAL_TESTS + 1))

# Recurring Transactions
if [ -f "lib/controllers/recurringTransactionController.js" ] && [ -f "lib/services/recurringTransactionService.js" ]; then
    echo -e "${GREEN}✅ Recurring Transactions${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${RED}❌ Recurring Transactions${NC}"
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi
TOTAL_TESTS=$((TOTAL_TESTS + 1))

# Smart Savings Goals
if [ -f "lib/controllers/savingsGoalController.js" ] && [ -f "lib/services/savingsGoalService.js" ]; then
    echo -e "${GREEN}✅ Smart Savings Goals${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${RED}❌ Smart Savings Goals${NC}"
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi
TOTAL_TESTS=$((TOTAL_TESTS + 1))

# AI Insights
if [ -f "lib/controllers/insightController.js" ] && [ -f "lib/services/insightService.js" ]; then
    echo -e "${GREEN}✅ AI Insights & Analysis${NC}"
    PASSED_TESTS=$((PASSED_TESTS + 1))
else
    echo -e "${RED}❌ AI Insights & Analysis${NC}"
    FAILED_TESTS=$((FAILED_TESTS + 1))
fi
TOTAL_TESTS=$((TOTAL_TESTS + 1))

echo ""
echo "========================================"
echo -e "${BLUE}📈 Final Results${NC}"
echo "========================================"

echo -e "Total Tests: ${BLUE}$TOTAL_TESTS${NC}"
echo -e "Passed: ${GREEN}$PASSED_TESTS${NC}"
echo -e "Failed: ${RED}$FAILED_TESTS${NC}"

PERCENTAGE=$((PASSED_TESTS * 100 / TOTAL_TESTS))
echo -e "Success Rate: ${BLUE}$PERCENTAGE%${NC}"

echo ""
if [ $PERCENTAGE -ge 90 ]; then
    echo -e "${GREEN}🎉 Excellent! Almost all features are implemented!${NC}"
elif [ $PERCENTAGE -ge 75 ]; then
    echo -e "${YELLOW}👍 Good! Most features are ready, minor fixes needed.${NC}"
elif [ $PERCENTAGE -ge 50 ]; then
    echo -e "${YELLOW}⚠️ Fair. Several features need attention.${NC}"
else
    echo -e "${RED}❌ Major issues detected. Many features are missing.${NC}"
fi

echo ""
echo -e "${BLUE}💡 Next Steps:${NC}"
echo "1. Fix any missing files or features"
echo "2. Run 'npm install' to install dependencies"
echo "3. Set up environment variables in .env"
echo "4. Run database migration: psql -d your_db < sql/schema.sql"
echo "5. Insert default categories: psql -d your_db < sql/default_categories.sql"
echo "6. Test API endpoints with test-advanced-features.sh"
echo "7. Deploy to Vercel: vercel"

echo ""
echo "🚀 Ready for production? Check all tests pass and deploy!"
