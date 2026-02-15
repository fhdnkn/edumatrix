const puppeteer = require('puppeteer-core');
const XLSX = require('xlsx');
const fs = require('fs');
const path = require('path');
const os = require('os');

// ================= إعدادات =================
// قراءة البارامترات من سطر الأوامر
const args = process.argv.slice(2);
const MODE = args.find(arg => arg.startsWith('--mode='))?.split('=')[1] || 'download_reports'; // download_reports | update_dates
const TARGET_DATE = args.find(arg => arg.startsWith('--date='))?.split('=')[1] || '25/02/2026';

const CONFIG = {
    URL_EVAL: 'https://sis-staff.eru.edu.eg/UI/Services/SV_CourseEval.aspx',
    URL_HOME: 'https://sis-staff.eru.edu.eg/',
    EXCEL_FILE: 'courses.xlsx',
    COLUMN_NAME: 'CourseName'
};
// ===================================================

function findChromePath() {
    const commonPaths = [
        'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
        'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
        path.join(os.homedir(), 'AppData\\Local\\Google\\Chrome\\Application\\chrome.exe')
    ];
    return commonPaths.find(p => fs.existsSync(p));
}

// Handle Graceful Shutdown (عند الضغط على إيقاف)
let browser;
process.on('SIGINT', async () => {
    console.log('\n🛑 تم استلام أمر الإيقاف من المستخدم.');
    try {
        if (browser) {
            console.log('🔌 جاري فصل الاتصال بالمتصفح (لن يتم إغلاقه)...');
            await browser.disconnect();
        }
    } catch (e) {
        console.error('خطأ أثناء الفصل:', e.message);
    }
    process.exit(0);
});

async function runBot() {
    console.log(`🤖 بدء تشغيل بوت الأتمتة... الوضع: ${MODE}`);
    if (MODE === 'update_dates') {
        console.log(`📅 التاريخ المستهدف: ${TARGET_DATE}`);
    }

    const chromePath = findChromePath();

    if (!chromePath) {
        console.error('❌ لم يتم العثور على Google Chrome! تأكد من تثبيته.');
        return;
    }

    try {
        // محاولة الاتصال بمتصفح شغال (لتجنب فتح نوافذ كثيرة)
        try {
            browser = await puppeteer.connect({
                browserURL: 'http://127.0.0.1:9222',
                defaultViewport: null
            });
            console.log('✅ تم الاتصال بمتصفح Chrome مفتوح.');
        } catch (err) {
            console.log('🔄 جاري فتح متصفح جديد...');
            browser = await puppeteer.launch({
                executablePath: chromePath,
                headless: false,
                userDataDir: 'C:\\ChromeAutomationProfile',
                defaultViewport: null,
                args: ['--start-maximized', '--no-sandbox', '--remote-debugging-port=9222']
            });
            console.log('✅ تم فتح المتصفح بنجاح!');
        }

    } catch (e) {
        console.error('❌ فشل تشغيل/الاتصال بالمتصفح: ' + e.message);
        return;
    }

    await new Promise(r => setTimeout(r, 2000));

    // الحصول على الصفحة الحالية
    const pages = await browser.pages();
    const page = pages.find(p => p.url().includes('sis-staff')) || pages[0];

    // 1. التحقق من تسجيل الدخول
    console.log('🌍 التحقق من الصفحة...');
    // نذهب لصفحة التقييم مباشرة لو المود كدا، أو الرئيسية
    if (MODE === 'update_dates' && !page.url().includes(CONFIG.URL_EVAL)) {
        await page.goto(CONFIG.URL_EVAL, { waitUntil: 'domcontentloaded' });
    } else if (!page.url().includes('sis-staff')) {
        await page.goto(CONFIG.URL_HOME, { waitUntil: 'domcontentloaded' });
    }

    if (page.url().includes('login') || page.url().includes('signin') || page.url().includes('microsoftonline')) {
        console.log('⚠️  يرجى تسجيل الدخول يدوياً...');
        try {
            await page.waitForFunction(
                () => window.location.href.includes('sis-staff.eru.edu.eg') && !window.location.href.includes('login'),
                { timeout: 300000 }
            );
            console.log('✅ تم اكتشاف تسجيل الدخول!');
        } catch (e) {
            console.error('❌ انتهى وقت الانتظار. سجل دخولك أولاً.');
            return;
        }
    }

    // تنفيذ المنطق حسب المود
    if (MODE === 'update_dates') {
        await runUpdateDatesMode(page, TARGET_DATE);
    } else {
        await runDownloadReportsMode(page);
    }

    console.log('\n🎉 تم الانتهاء من جميع المهام! المتصفح سيبقى مفتوحاً.');
}

// =================================================================
// 📅 وضع تحديث تواريخ الاستبيان (البحث بالاسم)
// =================================================================
async function runUpdateDatesMode(page, targetDate) {
    console.log(`📅 بدء تحديث تواريخ الاستبيانات إلى: ${targetDate}`);

    // قائمة المواد المطلوب تحديثها
    const courseNames = [
        "Intermediate Accounting 1",
        "Graduation Project (dissertation)",
        "Public Relations",
        "Political Science 1",
        "Introduction to Computer Science",
        "Brand Management",
        "fundamentals of information system",
        "Statistics for Business 2",
        "Mathematics",
        "Econometrics for time series",
        "Business Feasibility Study",
        "Energy Economics",
        "Graduation project 1",
        "Principles of International Relations",
        "Production and operation management",
        "Corporate finance",
        "Mathematical Economics",
        "Digital marketing and social media",
        "Economics of Egypt and Africa",
        "Supply Chain Management",
        "Entrepreneurship & Small Enterprises Management",
        "Computerized Accounting 1",
        "Marketing Research",
        "Governmental and Not For-Profit Accounting",
        "Object-oriented programming",
        "Information System /Technology 2",
        "Cost Accounting 1",
        "Microeconomic Theory",
        "Financial Mathematics",
        "Data Warehousing",
        "Consumer Behavior",
        "International Monetary and Financial Systems",
        "database systems 1",
        "Organizational Behavior",
        "Data security",
        "Economic Policy and Analysis",
        "Predictive analytics"
    ];

    console.log(`📋 عدد المواد في القائمة: ${courseNames.length}`);

    // التعامل مع الـ Dialogs (Alerts)
    page.on('dialog', async dialog => {
        console.log(`💬 رسالة: ${dialog.message()}`);
        await dialog.accept();
    });

    // الذهاب للصفحة
    if (!page.url().includes('SV_CourseEval.aspx')) {
        console.log('🌐 الذهاب لصفحة الاستبيانات...');
        await page.goto(CONFIG.URL_EVAL, { waitUntil: 'networkidle2' });
    }
    await new Promise(r => setTimeout(r, 2000));

    let successCount = 0;
    let failCount = 0;

    // معالجة كل مادة
    for (let i = 0; i < courseNames.length; i++) {
        const courseName = courseNames[i];
        console.log(`\n� [${i + 1}/${courseNames.length}] البحث عن: ${courseName}`);

        try {
            // 1. البحث عن المادة في الجدول
            // أولاً نضغط بحث رئيسي
            await page.click('#ctl00_cntphmaster_btnSearch').catch(() => { });
            await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 30000 }).catch(() => { });

            // اختيار الكل
            await page.select('#ctl00_cntphmaster_ucGrd_drpPagingOptions', '0').catch(() => { });
            await new Promise(r => setTimeout(r, 1000));

            // ضغط بحث الجريد
            await page.click('#ctl00_cntphmaster_ucGrd_btnSubmet').catch(() => { });
            await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 30000 }).catch(() => { });
            await page.waitForSelector('input[id$="BtngrdCourseEvalEditDates"]', { timeout: 30000 }).catch(() => { });
            await new Promise(r => setTimeout(r, 1000));

            // 2. البحث عن الصف الذي يحتوي على اسم المادة
            const btnId = await page.evaluate((name) => {
                const rows = document.querySelectorAll('table[id*="grdCourseEval"] tr');
                for (const row of rows) {
                    if (row.innerText.toLowerCase().includes(name.toLowerCase())) {
                        const btn = row.querySelector('input[id$="BtngrdCourseEvalEditDates"]');
                        if (btn) return btn.id;
                    }
                }
                return null;
            }, courseName);

            if (!btnId) {
                console.log(`   ⚠️ لم يتم العثور على المادة!`);
                failCount++;
                continue;
            }

            // 3. ضغط زر التعديل
            console.log('   🖱️ ضغط زر التعديل...');
            await page.evaluate((id) => {
                document.getElementById(id).click();
            }, btnId);
            await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 30000 }).catch(() => { });
            await new Promise(r => setTimeout(r, 2000));

            // 4. كتابة التاريخ
            console.log(`   ✏️ كتابة التاريخ: ${targetDate}`);
            await page.$eval('#ctl00_cntphmaster_txttodate', (el, val) => {
                el.value = val;
                el.dispatchEvent(new Event('change', { bubbles: true }));
            }, targetDate);

            // 5. ضغط تأكيد التاريخ
            try {
                await page.click('#ctl00_cntphmaster_btnajaxReqToDate');
                await new Promise(r => setTimeout(r, 1500));
            } catch (e) { }

            // 6. حفظ
            console.log('   💾 حفظ...');
            await page.evaluate(() => {
                const btn = document.querySelector('#ctl00_cntphmaster_btnSave');
                if (btn) btn.click();
            });
            await page.waitForNavigation({ waitUntil: 'networkidle0', timeout: 30000 }).catch(() => { });

            console.log(`   ✅ تم التحديث!`);
            successCount++;

            // انتظار الجدول
            await page.waitForSelector('input[id$="BtngrdCourseEvalEditDates"]', { timeout: 10000 }).catch(() => { });
            await new Promise(r => setTimeout(r, 500));

        } catch (err) {
            console.error(`   ❌ خطأ: ${err.message}`);
            failCount++;
            // العودة للصفحة
            await page.goto(CONFIG.URL_EVAL, { waitUntil: 'networkidle2' }).catch(() => { });
            await new Promise(r => setTimeout(r, 2000));
        }
    }

    console.log(`\n🎉 تم الانتهاء!`);
    console.log(`   ✅ نجاح: ${successCount}`);
    console.log(`   ❌ فشل: ${failCount}`);
}

// =================================================================
// 📥 وضع تحميل التقارير (بناءً على التسجيل)
// =================================================================
async function runDownloadReportsMode(page) {
    console.log('📥 بدء وضع تحميل التقارير...');

    // قائمة المواد (المتبقية)
    const courses = [
        { code: "IST310", name: "Systems Analysis" },  // Removed & to try partial match
        { code: "IST206", name: "Systems Analysis" },  // Removed & to try partial match
        { code: "IST303", name: "advanced topics" }     // Shortened to ensure match
    ];

    console.log(`📋 عدد المواد في القائمة (Final Retry): ${courses.length}`);

    // مسارات التحميل
    const downloadPath = 'E:\\Fall 2025';
    const userDownloads = 'C:\\Users\\Ahmed\\Downloads'; // مجلد التحميلات الافتراضي

    // التأكد من وجود مجلد الوجهة
    if (!fs.existsSync(downloadPath)) {
        fs.mkdirSync(downloadPath, { recursive: true });
        console.log(`📁 تم إنشاء المجلد: ${downloadPath}`);
    }

    console.log(`📂 مجلد المصدر: ${userDownloads}`);
    console.log(`📂 مجلد الوجهة: ${downloadPath}`);

    // التعامل مع الـ Dialogs
    page.on('dialog', async dialog => {
        console.log(`💬 رسالة: ${dialog.message()}`);
        await dialog.accept();
    });

    // الذهاب للصفحة
    const RPT_URL = 'https://sis-staff.eru.edu.eg/UI/Services/RPT_CourseEval.aspx';
    console.log('🌐 الذهاب لصفحة التقارير...');
    await page.goto(RPT_URL, { waitUntil: 'networkidle2' });
    await new Promise(r => setTimeout(r, 3000));

    let successCount = 0;
    let failCount = 0;
    let failedCourses = []; // لتتبع المواد التي فشلت

    // معالجة كل مادة - إعادة التشغيل للمواد الناقصة
    for (let i = 0; i < courses.length; i++) {
        const course = courses[i];
        const courseCode = course.code;
        const courseName = course.name;
        console.log(`\n🔹 [${i + 1}/${courses.length}] تحميل تقرير: ${courseCode} - ${courseName}`);

        try {
            // 1. فتح القائمة المنسدلة للمواد
            console.log('   📋 فتح قائمة المواد...');
            await page.click('#ctl00_cntphmaster_TeldrpSubjects_Input');
            await new Promise(r => setTimeout(r, 1500));

            // 2. البحث عن المادة واختيارها
            const selected = await page.evaluate((name) => {
                const dropdown = document.querySelector('#ctl00_cntphmaster_TeldrpSubjects_DropDown');
                if (!dropdown) return false;

                const items = dropdown.querySelectorAll('li');
                for (const item of items) {
                    if (item.innerText.toLowerCase().includes(name.toLowerCase())) {
                        const checkbox = item.querySelector('input[type="checkbox"]');
                        if (checkbox && !checkbox.checked) {
                            checkbox.click();
                            return true;
                        }
                    }
                }
                return false;
            }, courseName);

            if (!selected) {
                console.log(`   ⚠️ لم يتم العثور على المادة!`);
                failCount++;
                failedCourses.push({ code: courseCode, name: courseName, reason: "لم يتم العثور عليها" });
                // إغلاق القائمة
                await page.click('#ctl00_cntphmaster_Panel1').catch(() => { });
                await new Promise(r => setTimeout(r, 500));
                continue;
            }

            // 3. إغلاق القائمة
            await page.click('#ctl00_cntphmaster_Panel1').catch(() => { });
            await new Promise(r => setTimeout(r, 1000));

            // 4. ضغط زر "طباعة"
            console.log('   🖨️ ضغط طباعة...');

            // حفظ عدد الصفحات الحالية
            const pagesBefore = (await browser.pages()).length;
            console.log(`   📊 عدد Tabs قبل: ${pagesBefore}`);

            await page.click('#ctl00_cntphmaster_btnPrint');

            // انتظار أولي لفتح Tab جديد
            // انتظار أولي لفتح Tab جديد
            console.log('   ⏳ انتظار فتح التقرير...');
            await new Promise(r => setTimeout(r, 20000)); // انتظار 20 ثانية للمواد الكبيرة

            let reportPage = page;
            let attempts = 0;
            const maxAttempts = 60; // 60 ثانية إضافية كحد أقصى

            while (attempts < maxAttempts) {
                await new Promise(r => setTimeout(r, 1000));
                const currentPages = await browser.pages();

                if (currentPages.length > pagesBefore) {
                    // Tab جديد فتح!
                    reportPage = currentPages[currentPages.length - 1];
                    console.log(`   📊 عدد Tabs بعد: ${currentPages.length}`);
                    console.log('   📄 تم فتح Tab جديد!');
                    await reportPage.bringToFront();

                    // انتظار تحميل صفحة التقرير (وقت أطول للمواد الكبيرة)
                    console.log('   ⏳ انتظار تحميل التقرير (حتى 3 دقائق)...');
                    await reportPage.waitForSelector('img[src*="Export"]', { timeout: 180000 }).catch(() => { });
                    await new Promise(r => setTimeout(r, 5000));

                    // ضبط مسار التحميل للـ Tab الجديد
                    const reportClient = await reportPage.target().createCDPSession();
                    await reportClient.send('Page.setDownloadBehavior', {
                        behavior: 'allow',
                        downloadPath: downloadPath
                    });
                    console.log('   📂 تم ضبط مسار التحميل');

                    break;
                }
                attempts++;
            }

            if (reportPage === page) {
                console.log('   ⚠️ لم يتم فتح Tab جديد!');
            }

            console.log(`   🌐 URL الحالي: ${reportPage.url()}`);

            // 5. ضغط زر Export - محاولة عدة selectors
            console.log('   📤 البحث عن زر التصدير...');
            try {
                // محاولة 1: الـ ID الأصلي
                let exportBtn = await reportPage.$('#ctl00_cntphmaster_UmisReportViewer_ctl06_ctl04_ctl00_ButtonImg');

                // محاولة 2: البحث بالـ src
                if (!exportBtn) {
                    exportBtn = await reportPage.$('img[src*="Export"]');
                }

                // محاولة 3: البحث في أي img
                if (!exportBtn) {
                    exportBtn = await reportPage.$('img[id*="ButtonImg"]');
                }

                if (exportBtn) {
                    await exportBtn.click();
                    console.log('   ✅ تم الضغط على زر التصدير');
                } else {
                    // طباعة كل الـ images للـ debugging
                    const imgs = await reportPage.$$eval('img', imgs => imgs.map(i => ({ id: i.id, src: i.src })));
                    console.log('   📸 الصور الموجودة:', imgs.slice(0, 5));
                    throw new Error('لم يتم العثور على زر التصدير');
                }
                await new Promise(r => setTimeout(r, 1500));

                // 6. اختيار Excel
                console.log('   📥 تحميل Excel...');

                // طباعة الروابط المتاحة
                const availableLinks = await reportPage.$$eval('a', links =>
                    links.map(a => a.innerText.trim()).filter(t => t.length > 0).slice(0, 10)
                );
                console.log('   📋 الروابط:', availableLinks);

                // استدعاء دالة التصدير مباشرة
                await reportPage.evaluate(() => {
                    try {
                        $find('ctl00_cntphmaster_UmisReportViewer').exportReport('Excel');
                        return 'SUCCESS';
                    } catch (e) {
                        return 'ERROR: ' + e.message;
                    }
                });
                console.log('   🔗 Excel: تم استدعاء exportReport!');

                // انتظار التحميل (15 ثانية)
                console.log('   ⏳ انتظار التحميل...');
                await new Promise(r => setTimeout(r, 15000));

                // فحص محتويات الفولدر
                try {
                    const filesInFolder = fs.readdirSync(downloadPath);
                    console.log(`   📂 محتويات الفولدر (${filesInFolder.length} ملف):`, filesInFolder.slice(-5));
                } catch (e) {
                    console.log(`   ⚠️ لا يمكن قراءة الفولدر: ${e.message}`);
                }

                // 7. إعادة تسمية الملف بالكود
                try {
                    const files = fs.readdirSync(downloadPath);
                    // البحث عن آخر ملف Excel تم إنشاؤه
                    const xlsFiles = files.filter(f => f.endsWith('.xls') || f.endsWith('.xlsx'));
                    if (xlsFiles.length > 0) {
                        // ترتيب حسب تاريخ التعديل
                        const sortedFiles = xlsFiles.map(f => ({
                            name: f,
                            time: fs.statSync(path.join(downloadPath, f)).mtime.getTime()
                        })).sort((a, b) => b.time - a.time);

                        const latestFile = sortedFiles[0].name;
                        const fileAge = Date.now() - sortedFiles[0].time;
                        console.log(`   📄 آخر ملف: ${latestFile} (عمره ${Math.round(fileAge / 1000)} ثانية)`);

                        // التأكد أن الملف جديد (أقل من 5 دقائق) ولم يتم تسميته بالفعل
                        if (fileAge < 300000 && !latestFile.startsWith(courseCode)) {
                            const ext = path.extname(latestFile);
                            const newFileName = `${courseCode}${ext}`;
                            const oldPath = path.join(downloadPath, latestFile);
                            const newPath = path.join(downloadPath, newFileName);

                            // إعادة تسمية الملف
                            if (!fs.existsSync(newPath)) {
                                fs.renameSync(oldPath, newPath);
                                console.log(`   📁 تم تسمية: ${newFileName}`);
                            }
                        }
                    }
                } catch (renameErr) {
                    console.log(`   ⚠️ خطأ: ${renameErr.message}`);
                }

                console.log(`   ✅ تم!`);
                successCount++;

            } catch (err) {
                console.log(`   ⚠️ خطأ في التصدير: ${err.message}`);
                failCount++;
                failedCourses.push({ code: courseCode, name: courseName, reason: `فشل التصدير: ${err.message}` });
            }

            // إغلاق Tab التقرير والعودة للصفحة الأصلية
            if (reportPage !== page) {
                await reportPage.close().catch(() => { });
                await page.bringToFront();
            }

            // 8. إلغاء اختيار المادة (للمادة التالية)
            console.log('   🔄 إلغاء اختيار المادة...');
            await page.click('#ctl00_cntphmaster_TeldrpSubjects_Input').catch(() => { });
            await new Promise(r => setTimeout(r, 1000));

            await page.evaluate((name) => {
                const dropdown = document.querySelector('#ctl00_cntphmaster_TeldrpSubjects_DropDown');
                if (!dropdown) return;

                const items = dropdown.querySelectorAll('li');
                for (const item of items) {
                    if (item.innerText.toLowerCase().includes(name.toLowerCase())) {
                        const checkbox = item.querySelector('input[type="checkbox"]');
                        if (checkbox && checkbox.checked) {
                            checkbox.click();
                        }
                    }
                }
            }, courseName);

            // إغلاق القائمة
            await page.click('#ctl00_cntphmaster_Panel1').catch(() => { });
            await new Promise(r => setTimeout(r, 1000));

        } catch (err) {
            console.error(`   ❌ خطأ: ${err.message}`);
            failCount++;
            failedCourses.push({ code: courseCode, name: courseName, reason: `خطأ غير متوقع/شبكة` });
            // العودة للصفحة
            await page.goto(RPT_URL, { waitUntil: 'networkidle2' }).catch(() => { });
            await new Promise(r => setTimeout(r, 2000));
        }
    }

    console.log(`\n🎉 تم الانتهاء!`);
    console.log(`   ✅ نجاح: ${successCount}`);
    console.log(`   ❌ فشل: ${failCount}`);

    if (failedCourses.length > 0) {
        console.log(`\n⚠️ --- تقرير المواد الفاشلة ---`);
        failedCourses.forEach(c => {
            console.log(`   ❌ ${c.code} - ${c.name}: ${c.reason}`);
        });

        // حفظ التقرير في ملف نصي
        const reportPath = path.join(downloadPath, 'failed_report.txt');
        const reportContent = failedCourses.map(c => `${c.code} - ${c.name}: ${c.reason}`).join('\n');
        fs.writeFileSync(reportPath, reportContent);
        console.log(`   📄 تم حفظ التقرير في: ${reportPath}`);
    }

    console.log(`   📂 الملفات في: ${downloadPath}`);
}

runBot();
