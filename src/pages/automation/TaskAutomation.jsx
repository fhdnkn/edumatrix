import React, { useState, useCallback } from 'react';
import {
    Cpu,
    Play,
    Pause,
    RefreshCw,
    FileSpreadsheet,
    CheckCircle2,
    AlertCircle,
    Download,
    Settings,
    Shield,
    CalendarDays,
    Square // STOP Icon
} from 'lucide-react';

const TaskAutomation = () => {
    // Initialize state from localStorage if available
    const [status, setStatus] = useState('idle');
    const [mode, setMode] = useState(() => localStorage.getItem('auto_mode') || 'reports');
    const [targetDate, setTargetDate] = useState(() => localStorage.getItem('auto_targetDate') || '25/02/2026');
    const [logs, setLogs] = useState(() => {
        const saved = localStorage.getItem('auto_logs');
        return saved ? JSON.parse(saved) : [{ time: '10:00:01', message: 'النظام جاهز للتشغيل', type: 'info' }];
    });

    // Helper: Add Log (Stable reference)
    const addLog = useCallback((message, type = 'info') => {
        const time = new Date().toLocaleTimeString('en-US', { hour12: false });
        setLogs(prev => [{ time, message, type }, ...prev]);
    }, []);

    // Save state changes to localStorage
    React.useEffect(() => { localStorage.setItem('auto_mode', mode); }, [mode]);
    React.useEffect(() => { localStorage.setItem('auto_targetDate', targetDate); }, [targetDate]);
    React.useEffect(() => { localStorage.setItem('auto_logs', JSON.stringify(logs)); }, [logs]);

    // Polling for bot status
    React.useEffect(() => {
        const checkStatus = async () => {
            try {
                const res = await fetch('http://localhost:3001/bot-status');
                const data = await res.json();

                // معالجة اللوجات القادمة من السيرفر
                if (data.logs && data.logs.length > 0) {
                    // نعكس الترتيب لأننا نعرض الأحدث في الأعلى
                    // data.logs جاية (أقدم -> أحدث)
                    const newLogs = [...data.logs].reverse();
                    setLogs(prev => {
                        // تجنب التكرار إذا لزم الأمر (اختياري، هنا نعتمد على أن السيرفر يفرغ البفر)
                        return [...newLogs, ...prev];
                    });
                }

                if (data.running) {
                    if (status !== 'running') setStatus('running');
                } else {
                    if (status === 'running') {
                        setStatus('idle');
                        addLog('✅ انتهت العملية (أو توقفت).', 'success');
                    }
                }
            } catch (e) { }
        };

        // التحقق فوراً عند فتح الصفحة
        checkStatus();

        // ثم التحقق كل 1 ثانية لتحديث اللوجات أسرع
        const interval = setInterval(checkStatus, 1000);
        return () => clearInterval(interval);
    }, [status, addLog]);

    const handleStart = async () => {
        setStatus('running');
        addLog(`بدء التشغيل في وضع: ${mode === 'reports' ? 'تحميل التقارير' : 'تحديث التواريخ'}...`, 'info');

        try {
            const body = {
                mode: mode === 'reports' ? 'download_reports' : 'update_dates',
                targetDate: targetDate
            };

            console.log('Sending request:', body); // Debug

            const response = await fetch('http://localhost:3001/run-bot', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body)
            });

            if (response.ok) {
                addLog('✅ تم إرسال أمر التشغيل بنجاح.', 'success');
                // Removed setTimeout - status will depend on polling
            } else {
                throw new Error('فشل الاتصال بالسيرفر');
            }
        } catch (error) {
            console.error('Error starting bot:', error);
            setStatus('error');
            addLog('❌ فشل الاتصال بالخادم الداخلي.', 'error');
        }
    };

    const handleStop = async () => {
        try {
            addLog('🛑 جاري إيقاف البوت...', 'warning');
            await fetch('http://localhost:3001/stop-bot', { method: 'POST' });
            setStatus('idle');
            addLog('⛔ تم إيقاف البوت بنجاح.', 'error');
        } catch (error) {
            console.error('Error stopping bot:', error);
            addLog('❌ فشل إرسال أمر الإيقاف.', 'error');
        }
    };

    const openSecureBrowser = async () => {
        try {
            addLog('جاري فتح المتصفح الآمن...', 'info');
            await fetch('http://localhost:3001/open-browser', { method: 'POST' });
            addLog('تم إرسال أمر فتح المتصفح ✅', 'success');
        } catch (e) {
            addLog('❌ فشل فتح المتصفح.', 'error');
        }
    };



    const downloadTemplate = async () => {
        try {
            const response = await fetch('http://localhost:3001/download-template');
            if (!response.ok) throw new Error('فشل التحميل');
            const blob = await response.blob();
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = 'courses_template.xlsx';
            document.body.appendChild(a);
            a.click();
            window.URL.revokeObjectURL(url);
            document.body.removeChild(a);
            addLog('تم تحميل نموذج الإكسل بنجاح 📥', 'success');
        } catch (error) {
            addLog('❌ فشل تحميل النموذج.', 'error');
        }
    };

    return (
        <div className="p-8 max-w-7xl mx-auto space-y-8">
            {/* Header */}
            <div className="flex justify-between items-center">
                <div>
                    <h1 className="text-3xl font-bold text-slate-800 flex items-center gap-3">
                        <Cpu className="text-indigo-600" size={32} />
                        أتمتة المهام الذكية
                    </h1>
                    <p className="text-slate-500 mt-2">نظام الروبوت الآلي للجامعة</p>
                </div>
                <div className="flex gap-3">
                    <button onClick={openSecureBrowser} className="flex items-center gap-2 px-4 py-2 bg-indigo-50 text-indigo-700 rounded-xl hover:bg-indigo-100 transition-colors font-bold">
                        <Shield size={18} />
                        فتح المتصفح الآمن
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Main Control Panel */}
                <div className="lg:col-span-2 space-y-6">
                    {/* Mode Selection */}
                    <div className="grid grid-cols-2 gap-4">
                        <button
                            onClick={() => setMode('reports')}
                            className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${mode === 'reports' ? 'border-indigo-500 bg-indigo-50 text-indigo-700' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'}`}
                        >
                            <FileSpreadsheet className="w-8 h-8" />
                            <span className="font-bold">تحميل تقارير المواد</span>
                        </button>
                        <button
                            onClick={() => setMode('dates')}
                            className={`p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2 ${mode === 'dates' ? 'border-amber-500 bg-amber-50 text-amber-700' : 'border-slate-200 bg-white text-slate-500 hover:border-slate-300'}`}
                        >
                            <CalendarDays className="w-8 h-8" />
                            <span className="font-bold">تحديث تواريخ الاستبيان</span>
                        </button>
                    </div>

                    {/* Report Mode Options */}
                    {mode === 'reports' && (
                        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 animate-in fade-in slide-in-from-top-4">
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="font-bold text-slate-700">تحميل ملف المواد (Excel)</h3>
                                <button onClick={downloadTemplate} className="text-indigo-600 text-sm font-medium hover:underline flex items-center gap-1">
                                    <Download size={14} /> تحميل النموذج
                                </button>
                            </div>

                            <div className="border-2 border-dashed border-slate-200 rounded-xl p-8 text-center hover:border-indigo-400 hover:bg-indigo-50/10 transition-colors cursor-pointer group">
                                <div className="w-12 h-12 bg-indigo-50 text-indigo-500 rounded-xl flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
                                    <FileSpreadsheet size={24} />
                                </div>
                                <p className="text-slate-600 font-medium">تأكد من وجود ملف <span className="font-mono bg-slate-100 px-1 rounded">courses.xlsx</span> في مجلد الأتمتة</p>
                            </div>
                        </div>
                    )}

                    {/* Date Mode Options */}
                    {mode === 'dates' && (
                        <div className="bg-white rounded-2xl shadow-sm border border-slate-100 p-6 animate-in fade-in slide-in-from-top-4">
                            <h3 className="font-bold text-slate-700 mb-4">إعدادات التاريخ الجديد</h3>
                            <div>
                                <label className="block text-sm font-medium text-slate-600 mb-2">تاريخ الانتهاء الجديد</label>
                                <input
                                    type="text"
                                    value={targetDate}
                                    onChange={(e) => setTargetDate(e.target.value)}
                                    placeholder="DD/MM/YYYY"
                                    className="w-full px-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-amber-500 focus:border-amber-500 transition-all font-mono text-lg"
                                />
                                <p className="text-xs text-slate-400 mt-2">صيغة التاريخ: يوم/شهر/سنة (مثال: 25/02/2026)</p>
                            </div>
                        </div>
                    )}

                    {/* Start Action */}
                    {/* Start & Stop Actions */}
                    <div className="flex gap-3">
                        <button
                            onClick={handleStart}
                            disabled={status === 'running'}
                            className={`flex-1 py-4 rounded-xl text-white font-bold text-lg shadow-lg hover:shadow-xl transition-all active:scale-95 flex items-center justify-center gap-3 ${status === 'running' ? 'bg-slate-300 cursor-not-allowed' :
                                mode === 'dates' ? 'bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-500 hover:to-amber-600' :
                                    'bg-gradient-to-r from-indigo-600 to-indigo-500 hover:from-indigo-500 hover:to-indigo-600'
                                }`}
                        >
                            {status === 'running' ? (
                                <>
                                    <RefreshCw className="animate-spin" />
                                    جاري التنفيذ...
                                </>
                            ) : (
                                <>
                                    <Play fill="currentColor" />
                                    {mode === 'dates' ? 'بدء تحديث التواريخ' : 'بدء استخراج التقارير'}
                                </>
                            )}
                        </button>

                        <button
                            onClick={handleStop}
                            disabled={status !== 'running'}
                            className={`px-6 rounded-xl font-bold text-lg transition-all flex items-center justify-center gap-2 shadow-lg ${status === 'running'
                                ? 'bg-rose-500 hover:bg-rose-600 text-white cursor-pointer active:scale-95'
                                : 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                }`}
                            title="إيقاف الطوارئ"
                        >
                            <Square fill="currentColor" size={20} />
                            إيقاف
                        </button>
                    </div>
                </div>

                {/* Sidebar / Logs */}
                <div className="bg-slate-900 rounded-2xl p-6 text-slate-300 flex flex-col h-[600px] shadow-xl">
                    <h3 className="text-white font-bold mb-4 flex items-center gap-2">
                        <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
                        سجل العمليات (Live Logs)
                    </h3>
                    <div className="flex-1 overflow-y-auto space-y-3 font-mono text-sm pr-2 custom-scrollbar">
                        {logs.map((log, index) => (
                            <div key={index} className="flex gap-3 animate-in fade-in slide-in-from-right-4 duration-300">
                                <span className="text-slate-500 shrink-0">[{log.time}]</span>
                                <span className={
                                    log.type === 'error' ? 'text-rose-400' :
                                        log.type === 'success' ? 'text-emerald-400' :
                                            'text-indigo-300'
                                }>
                                    {log.type === 'success' && '✓ '}
                                    {log.type === 'error' && '✗ '}
                                    {log.type === 'info' && '> '}
                                    {log.message}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default TaskAutomation;
