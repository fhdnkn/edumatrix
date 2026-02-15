const fs = require('fs');
const path = require('path');

const downloadPath = 'E:\\Fall 2025';

// قائمة المواد (Copied from bot.js)
const courses = [
    { code: "ACC203", name: "Intermediate Accounting 1" },
    { code: "MGT423", name: "Graduation Project (dissertation)" },
    { code: "MGT418", name: "Public Relations" },
    { code: "POL101", name: "Political Science 1" },
    { code: "COS101", name: "Introduction to Computer Science" },
    { code: "MKT406", name: "Brand Management" },
    { code: "IST103", name: "fundamentals of information system" },
    { code: "STA207", name: "Statistics for Business 2" },
    { code: "MTH103", name: "Mathematics" },
    { code: "ECO414", name: "Econometrics for time series" },
    { code: "MGT-417", name: "Business Feasibility Study" },
    { code: "ECO416", name: "Energy Economics" },
    { code: "DBF403", name: "Graduation project 1" },
    { code: "POL203", name: "Principles of International Relations" },
    { code: "MGT-306", name: "Production and operation management" },
    { code: "FIN302", name: "Corporate finance" },
    { code: "ECO307", name: "Mathematical Economics" },
    { code: "MIS301", name: "Digital marketing and social media" },
    { code: "ECO417", name: "Economics of Egypt and Africa" },
    { code: "MGT309", name: "Supply Chain Management" },
    { code: "MGT306", name: "Entrepreneurship & Small Enterprises Management" },
    { code: "ACC416", name: "Computerized Accounting 1" },
    { code: "MKT401", name: "Marketing Research" },
    { code: "ACC306", name: "Governmental and Not For-Profit Accounting" },
    { code: "COS203", name: "Object-oriented programming" },
    { code: "IST202", name: "Information System /Technology 2" },
    { code: "ACC305", name: "Cost Accounting 1" },
    { code: "ECO306", name: "Microeconomic Theory" },
    { code: "MTH102", name: "Financial Mathematics" },
    { code: "DAS305", name: "Data Warehousing" },
    { code: "MGT428", name: "Consumer Behavior" },
    { code: "MKT402", name: "Consumer behavior" },
    { code: "ECO415", name: "International Monetary and Financial Systems" },
    { code: "IST-205", name: "database systems 1" },
    { code: "MGT102", name: "Organizational Behavior" },
    { code: "BIT406", name: "Data security" },
    { code: "ECO419", name: "Economic Policy and Analysis" },
    { code: "BA304", name: "Predictive analytics" },
    { code: "ECO-313", name: "Energy Economics" },
    { code: "MKI401", name: "Graduation Project 1" },
    { code: "POL421", name: "International Contemporary Issues" },
    { code: "IST310", name: "Systems Analysis & design 2" },
    { code: "BA422", name: "Graduation Project 1" },
    { code: "CS204", name: "Object oriented programming" },
    { code: "HM001", name: "Russian Language 1" },
    { code: "MIS409", name: "Project Management" },
    { code: "HM009", name: "Scientific Research Methodology" },
    { code: "POL-202", name: "Principles of Public Policies" },
    { code: "ACC-412", name: "Managerial Accounting" },
    { code: "COS421", name: "Cryptography fundamentals" },
    { code: "IST204", name: "Database Systems 1" },
    { code: "STA201", name: "Introduction To Statistics" },
    { code: "MGT419", name: "Business Feasibility Study" },
    { code: "MGT307", name: "Production & Operations Management" },
    { code: "STA309", name: "Statistical Computing" },
    { code: "MGT429", name: "Integrated Marketing Communications" },
    { code: "MKI301", name: "Introduction to Marketing Intelligence" },
    { code: "BUA422", name: "مشروع التخرج 1" },
    { code: "ACC412", name: "Cost & Managerial Accounting" },
    { code: "MKT404", name: "E-Marketing" },
    { code: "FIN408", name: "International finance" },
    { code: "IT406", name: "Data Security" },
    { code: "ACC101", name: "Financial Accounting 1" },
    { code: "MGT-203", name: "Introduction to Human Resources Management" },
    { code: "FIN407", name: "Big data and business analytics" },
    { code: "ECO422", name: "contemporary economic issues" },
    { code: "POL429", name: "Public Diplomacy Information Systems" },
    { code: "BUA305", name: "علم التحليل التوجيهي" },
    { code: "MGT-415", name: "Graduation Project (dissertation)" },
    { code: "MIS304", name: "Financial Information systems" },
    { code: "POL-422", name: "Arab Israeli Conflict" },
    { code: "MIS422", name: "Graduation Project 1" },
    { code: "ACC414", name: "Operation Research in Accounting" },
    { code: "MGT305", name: "Managerial finance & Investment" },
    { code: "MIS302", name: "Fundamentals of E-commerce" },
    { code: "FIN406", name: "Investment Analysis" },
    { code: "MGT430", name: "E-Marketing" },
    { code: "ACC308", name: "Auditing 1" },
    { code: "MGT413", name: "Public Relations" },
    { code: "MGT304", name: "Organization behavior" },
    { code: "POL101-2", name: "Principles of Political Science" },
    { code: "ECO101", name: "Introduction To Microeconomics" },
    { code: "MGT434", name: "Marketing Strategy" },
    { code: "HM003", name: "English Language1" },
    { code: "ECO305", name: "Economics of Public finance" },
    { code: "COS305", name: "Operating systems" },
    { code: "IST206", name: "Systems Analysis & design 2" },
    { code: "ECO427", name: "international finance and banking" },
    { code: "MTH101", name: "Introduction to Mathematics for Economics & Business" },
    { code: "HM006", name: "Human Rights & Anti corruption" },
    { code: "POL203-2", name: "International Relations" },
    { code: "MGT-305", name: "Entrepreneurship & Small Business Management" },
    { code: "FIN409", name: "Banking Management" },
    { code: "MKT403", name: "Integrated Marketing" },
    { code: "STA305", name: "Statistical Computing" },
    { code: "ECO-416", name: "Economic Policy and Analysis" },
    { code: "COS304", name: "Data structures" },
    { code: "DAS409", name: "التنقيب عن البيانات" },
    { code: "ACC413", name: "Accounting for Financial Institutions" },
    { code: "STA302", name: "Applied Statistics" },
    { code: "MGT204", name: "Introduction to Human Resources Management" },
    { code: "IST414", name: "Mobile Applications" },
    { code: "MGT421", name: "Strategic Management" },
    { code: "STA204", name: "Probability & statistics 2" },
    { code: "IST303", name: "advanced topics in information system" },
    { code: "ARI413", name: "تعلم الاله" },
    { code: "BUA308", name: "Data analysis for business applications" },
    { code: "ECO203", name: "Money and Banking" },
    { code: "ACC415", name: "Advanced Auditing" },
    { code: "MGT433", name: "Contemporary Issues in Marketing Management" },
    { code: "MGT427", name: "Marketing Research" },
    { code: "COS307", name: "Operating Systems" },
    { code: "ECO-421", name: "Contemporary Economic Issues" },
    { code: "MGT101", name: "Introduction To Management" }
];

function checkMissing() {
    console.log('🔍 جاري فحص الملفات...\n');

    // قراءة الملفات في المجلد
    let files = [];
    try {
        files = fs.readdirSync(downloadPath);
    } catch (e) {
        console.error(`❌ لا يمكن قراءة المجلد: ${downloadPath}`);
        return;
    }

    let missingCount = 0;
    let foundCount = 0;

    console.log(`📂 عدد الملفات في المجلد: ${files.length}`);
    console.log('--------------------------------------------------');

    // فحص كل مادة
    courses.forEach((course) => {
        // البحث عن ملف يبدأ بكود المادة
        // نتجاهل حالة الأحرف ونبحث عن exact code match في بداية اسم الملف
        const found = files.find(f => {
            const fileName = f.toUpperCase();
            const code = course.code.toUpperCase();
            return fileName.startsWith(code + '.XLS') || fileName.startsWith(code + '.XLSX') || fileName === code + '.XLS' || fileName === code + '.XLSX';
        });

        if (found) {
            foundCount++;
        } else {
            missingCount++;
            console.log(`❌ ناقص: ${course.code} - ${course.name}`);
        }
    });

    console.log('--------------------------------------------------');
    console.log(`📊 ملخص الفحص:`);
    console.log(`   ✅ موجود: ${foundCount}`);
    console.log(`   ❌ ناقص: ${missingCount}`);
    console.log('--------------------------------------------------');
}

checkMissing();
