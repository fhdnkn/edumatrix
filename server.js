const express = require('express');
const cors = require('cors');
const { exec, spawn } = require('child_process');
const path = require('path');
const app = express();
const PORT = 3001; // Port different from your React app (usually 3000 or 5173)

app.use(cors());
app.use(express.json());

// مخزن مؤقت للوجات
let botLogsBuffer = [];
// متغير لتخزين العملية الحالية
let activeBotProcess = null;

// تشغيل البوت
app.post('/run-bot', (req, res) => {
    console.log('🚀 Received request to start bot...');

    // تفريغ اللوجات القديمة
    botLogsBuffer = [];

    // لو فيه عملية شغالة، نوقفها الأول
    if (activeBotProcess) {
        try {
            console.log('⚠️ Stopping previous bot instance...');
            activeBotProcess.kill('SIGINT');
        } catch (e) {
            console.error('Error killing process:', e);
        }
    }

    // مسار البوت
    const botScript = path.join(__dirname, 'automation', 'bot.js');

    // استخراج البارامترات
    const { mode, targetDate } = req.body;

    const args = [botScript];
    if (mode) args.push(`--mode=${mode}`);
    if (targetDate) args.push(`--date=${targetDate}`);

    console.log('Running bot with args:', args);

    res.json({ status: 'started', message: 'Bot started successfully' });

    // تشغيل العملية في الخلفية
    const child = spawn('node', args, { cwd: __dirname });
    activeBotProcess = child;

    child.stdout.on('data', (data) => {
        const msg = data.toString().trim();
        console.log(`[Bot]: ${msg}`);
        // تخزين اللوج لإرساله للواجهة
        if (msg) {
            botLogsBuffer.push({
                time: new Date().toLocaleTimeString('en-US', { hour12: false }),
                message: msg,
                type: msg.includes('❌') ? 'error' : msg.includes('✅') ? 'success' : 'info'
            });
        }
    });

    child.stderr.on('data', (data) => {
        const msg = data.toString().trim();
        console.error(`[Bot Error]: ${msg}`);
        if (msg) {
            botLogsBuffer.push({
                time: new Date().toLocaleTimeString('en-US', { hour12: false }),
                message: msg,
                type: 'error'
            });
        }
    });

    child.on('close', (code) => {
        console.log(`[Bot] Exited with code ${code}`);
        if (activeBotProcess === child) {
            activeBotProcess = null;
        }
    });
});

// إيقاف البوت
app.post('/stop-bot', (req, res) => {
    if (activeBotProcess) {
        // نرسل SIGINT للسماح للبوت بالفصل بأمان دون قتل المتصفح
        activeBotProcess.kill('SIGINT');
        activeBotProcess = null;
        console.log('⛔ Bot stopped by user request (Graceful Shutdown).');
        res.json({ status: 'stopped', message: 'Bot stopped successfully' });
    } else {
        res.json({ status: 'no_process', message: 'No active bot running' });
    }
});

// حالة البوت (ترجع الحالة + اللوجات الجديدة)
app.get('/bot-status', (req, res) => {
    const logsToSend = [...botLogsBuffer];
    botLogsBuffer = []; // تفريغ بعد الإرسال
    res.json({
        running: activeBotProcess !== null,
        logs: logsToSend
    });
});

// فتح المتصفح الآمن
app.post('/open-browser', (req, res) => {
    const batFile = path.join(__dirname, 'automation', 'OpenSecureBrowser.bat');
    exec(`"${batFile}"`, (error) => {
        if (error) {
            console.error('Error opening browser:', error);
            return res.status(500).json({ error: 'Failed to open browser' });
        }
        res.json({ message: 'Browser opened' });
    });
});

// إنشاء وتحميل نموذج الإكسل
app.get('/download-template', (req, res) => {
    try {
        const XLSX = require('xlsx');
        const wb = XLSX.utils.book_new();
        // إضافة بيانات تجريبية
        const ws = XLSX.utils.json_to_sheet([
            { CourseName: 'CS101_Physics' },
            { CourseName: 'MATH202_Calculus' },
            { CourseName: 'ENG101_English' }
        ]);

        // ضبط عرض العمود
        ws['!cols'] = [{ wch: 30 }];

        XLSX.utils.book_append_sheet(wb, ws, 'In');

        const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });

        res.setHeader('Content-Disposition', 'attachment; filename="courses_template.xlsx"');
        res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
        res.send(buffer);
        console.log('✅ Template downloaded successfully');
    } catch (e) {
        console.error('Template Error:', e);
        res.status(500).send('Error generating template');
    }
});

app.listen(PORT, () => {
    console.log(`🤖 Automation Server running on http://localhost:${PORT}`);
});
