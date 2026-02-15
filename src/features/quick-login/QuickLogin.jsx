import React, { useState, useEffect } from 'react';
import { Smartphone, Timer, AlertCircle, Copy, Check, Shield, Zap, Clock, Info } from 'lucide-react';
import { generateQuickLoginCode } from '../../lib/quickLogin';

const QuickLogin = () => {
    const [code, setCode] = useState(null);
    const [timeLeft, setTimeLeft] = useState(0);
    const [generating, setGenerating] = useState(false);
    const [error, setError] = useState(null);
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (timeLeft > 0) {
            const timer = setTimeout(() => setTimeLeft(timeLeft - 1), 1000);
            return () => clearTimeout(timer);
        } else {
            setCode(null);
        }
    }, [timeLeft]);

    const handleGenerate = async () => {
        setGenerating(true);
        setError(null);
        setCopied(false);
        try {
            const { code: newCode, error: genError } = await generateQuickLoginCode();

            if (genError) {
                setError('فشل توليدالكود. الرجاء المحاولة مرة أخرى.');
            } else if (newCode) {
                setCode(newCode);
                setTimeLeft(60);
            }
        } catch (err) {
            console.error(err);
            setError('حدث خطأ غير متوقع.');
        } finally {
            setGenerating(false);
        }
    };

    const handleCopy = () => {
        if (code) {
            navigator.clipboard.writeText(code);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        }
    };

    return (
        <div className="min-h-[calc(100vh-6rem)] bg-gradient-to-br from-slate-50 to-indigo-50/30 p-6">
            <div className="w-full">
                {/* Page Header */}
                <div className="mb-8">
                    <h1 className="text-3xl font-bold text-slate-800 mb-2">الدخول السريع</h1>
                </div>

                <div className="grid lg:grid-cols-2 gap-8 items-stretch">
                    {/* Main Content */}
                    <div className="h-full">
                        {code ? (
                            <div className="flex flex-col items-center gap-6 animate-fade-in">
                                {/* Code Display */}
                                <div className="relative group w-full">
                                    <div className="bg-gradient-to-br from-slate-50 to-indigo-50 border-2 border-indigo-200 rounded-xl py-8 text-center shadow-inner relative overflow-hidden">
                                        {/* Background Pulse Effect */}
                                        <div className="absolute inset-0 bg-indigo-100/30 animate-pulse" />

                                        <span className="text-5xl font-mono font-bold text-slate-800 tracking-[0.3em] relative z-10 select-all">
                                            {code}
                                        </span>
                                    </div>
                                    <button
                                        onClick={handleCopy}
                                        className="absolute top-3 left-3 p-2.5 text-slate-400 hover:text-indigo-600 transition-colors bg-white rounded-lg shadow-sm hover:shadow-md"
                                        title="نسخ الكود"
                                    >
                                        {copied ? <Check className="w-5 h-5 text-green-500" /> : <Copy className="w-5 h-5" />}
                                    </button>
                                </div>

                                {/* Timer */}
                                <div className="w-full">
                                    <div className="flex items-center justify-between text-sm text-slate-600 mb-2">
                                        <div className="flex items-center gap-1.5">
                                            <Timer className="w-4 h-4 text-orange-500" />
                                            <span className="font-medium">صلاحية الكود</span>
                                        </div>
                                        <span className="font-mono font-bold text-orange-600">{timeLeft} ثانية</span>
                                    </div>
                                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                                        <div
                                            className="h-full bg-gradient-to-r from-orange-500 to-red-500 transition-all duration-1000 ease-linear"
                                            style={{ width: `${(timeLeft / 60) * 100}%` }}
                                        />
                                    </div>
                                </div>

                                <div className="bg-indigo-50 border border-indigo-100 rounded-lg p-4 w-full">
                                    <p className="text-sm text-slate-700 leading-relaxed text-center">
                                        <strong className="text-indigo-700">تعليمات الاستخدام:</strong>
                                        <br />
                                        أدخل هذا الكود في شاشة الدخول بالجهاز الآخر. الكود صالح لمرة واحدة فقط.
                                    </p>
                                </div>
                            </div>
                        ) : (
                            <div className="bg-white rounded-3xl shadow-xl shadow-indigo-100/50 border border-slate-100 p-10 text-center h-full flex flex-col justify-center items-center">
                                <div className="mb-10 relative">
                                    <div className="absolute inset-0 bg-indigo-500 blur-2xl opacity-20 rounded-full animate-pulse"></div>
                                    <div className="relative w-24 h-24 bg-gradient-to-br from-indigo-50 to-white border-4 border-indigo-50 rounded-full flex items-center justify-center mx-auto shadow-inner">
                                        <Smartphone className="w-10 h-10 text-indigo-600" />
                                    </div>
                                    <div className="absolute -bottom-2 -right-2 bg-green-500 w-8 h-8 rounded-full border-4 border-white flex items-center justify-center">
                                        <Zap className="w-4 h-4 text-white" />
                                    </div>
                                </div>

                                <div className="mb-8 max-w-md">
                                    <h3 className="text-xl font-bold text-slate-800 mb-3">تسجيل دخول جديد</h3>
                                    <p className="text-slate-500 text-sm leading-relaxed">
                                        هل ترغب في تسجيل الدخول على جهاز آخر؟
                                        <br />
                                        قم بتوليد كود مؤقت للدخول بأمان دون الحاجة لكتابة كلمة المرور.
                                    </p>
                                </div>

                                {error && (
                                    <div className="mb-6 p-4 w-full bg-red-50 border border-red-100 text-red-600 rounded-xl flex items-center justify-center gap-2">
                                        <AlertCircle className="w-5 h-5" />
                                        <span>{error}</span>
                                    </div>
                                )}

                                <button
                                    onClick={handleGenerate}
                                    disabled={generating}
                                    className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-4 px-8 rounded-2xl font-bold shadow-lg shadow-indigo-200 transform hover:-translate-y-1 transition-all flex items-center justify-center gap-3 disabled:opacity-70 disabled:hover:translate-y-0 text-lg group"
                                >
                                    {generating ? (
                                        <>
                                            <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin" />
                                            <span>جاري التوليد...</span>
                                        </>
                                    ) : (
                                        <>
                                            <Smartphone className="w-6 h-6 transition-transform group-hover:rotate-12" />
                                            <span>توليد كود جديد</span>
                                        </>
                                    )}
                                </button>
                            </div>
                        )}
                    </div>

                    {/* Sidebar Info Cards */}
                    <div className="space-y-6">
                        {/* Security Info */}
                        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                                    <Shield className="w-5 h-5 text-green-600" />
                                </div>
                                <h3 className="font-bold text-slate-800">الأمان والخصوصية</h3>
                            </div>
                            <ul className="space-y-2 text-sm text-slate-600">
                                <li className="flex items-start gap-2">
                                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full mt-1.5 flex-shrink-0" />
                                    <span>الكود يعمل لمرة واحدة فقط</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full mt-1.5 flex-shrink-0" />
                                    <span>صلاحية محدودة لـ 60 ثانية</span>
                                </li>
                                <li className="flex items-start gap-2">
                                    <div className="w-1.5 h-1.5 bg-green-500 rounded-full mt-1.5 flex-shrink-0" />
                                    <span>بديل آمن لكلمة المرور</span>
                                </li>
                            </ul>
                        </div>

                        {/* How it Works */}
                        <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-5">
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                                    <Info className="w-5 h-5 text-blue-600" />
                                </div>
                                <h3 className="font-bold text-slate-800">كيف يعمل؟</h3>
                            </div>
                            <ol className="space-y-3 text-sm text-slate-600">
                                <li className="flex gap-3">
                                    <span className="flex-shrink-0 w-6 h-6 bg-indigo-100 text-indigo-700 rounded-full flex items-center justify-center text-xs font-bold">
                                        1
                                    </span>
                                    <span>اضغط على "توليد كود جديد"</span>
                                </li>
                                <li className="flex gap-3">
                                    <span className="flex-shrink-0 w-6 h-6 bg-indigo-100 text-indigo-700 rounded-full flex items-center justify-center text-xs font-bold">
                                        2
                                    </span>
                                    <span>انسخ الكود المُولّد</span>
                                </li>
                                <li className="flex gap-3">
                                    <span className="flex-shrink-0 w-6 h-6 bg-indigo-100 text-indigo-700 rounded-full flex items-center justify-center text-xs font-bold">
                                        3
                                    </span>
                                    <span>أدخله في صفحة الدخول</span>
                                </li>
                            </ol>
                        </div>

                        {/* Features */}
                        <div className="bg-gradient-to-br from-indigo-600 to-indigo-700 rounded-xl shadow-lg p-5 text-white">
                            <div className="flex items-center gap-3 mb-4">
                                <div className="w-10 h-10 bg-white/20 rounded-lg flex items-center justify-center">
                                    <Zap className="w-5 h-5" />
                                </div>
                                <h3 className="font-bold">مميزات الدخول السريع</h3>
                            </div>
                            <ul className="space-y-2 text-sm text-indigo-100">
                                <li className="flex items-center gap-2">
                                    <Clock className="w-4 h-4 flex-shrink-0" />
                                    <span>سريع وسهل الاستخدام</span>
                                </li>
                                <li className="flex items-center gap-2">
                                    <Shield className="w-4 h-4 flex-shrink-0" />
                                    <span>آمن بنسبة 100%</span>
                                </li>
                                <li className="flex items-center gap-2">
                                    <Smartphone className="w-4 h-4 flex-shrink-0" />
                                    <span>يعمل على جميع الأجهزة</span>
                                </li>
                            </ul>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default QuickLogin;
