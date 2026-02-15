import React from 'react';
import { ArrowRight, ShieldCheck, Lock, Eye, FileText, Mail, User, Phone } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

const PrivacyPolicy = () => {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen bg-slate-50 font-sans" dir="rtl">
            {/* Header */}
            <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
                <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center">
                            <ShieldCheck className="w-5 h-5 text-white" />
                        </div>
                        <h1 className="text-xl font-bold text-slate-900">EduMatrix Privacy</h1>
                    </div>
                    <button
                        onClick={() => navigate(-1)}
                        className="flex items-center gap-2 text-slate-600 hover:text-indigo-600 transition-colors"
                    >
                        <span>عودة</span>
                        <ArrowRight className="w-5 h-5" />
                    </button>
                </div>
            </header>

            <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">

                {/* Introduction */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 mb-8">
                    <div className="flex items-center justify-between mb-6">
                        <h2 className="text-2xl font-bold text-slate-900">سياسة الخصوصية</h2>
                        <span className="text-sm text-slate-500 bg-slate-100 px-3 py-1 rounded-full">آخر تحديث: ديسمبر 2024</span>
                    </div>
                    <p className="text-slate-600 leading-relaxed mb-6">
                        مرحباً بك في منصة EduMatrix. نحن نقدر ثقتك بنا ونلتزم بحماية خصوصيتك.
                        توضح سياسة الخصوصية هذه كيفية جمع معلوماتك الشخصية واستخدامها وحمايتها عند استخدام منصتنا وتطبيقاتنا.
                    </p>
                </div>

                {/* Data Collection */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 mb-8">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 bg-indigo-50 rounded-lg">
                            <FileText className="w-6 h-6 text-indigo-600" />
                        </div>
                        <h3 className="text-xl font-bold text-slate-900">البيانات التي نجمعها</h3>
                    </div>
                    <ul className="space-y-4 text-slate-600">
                        <li className="flex items-start gap-3">
                            <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full mt-2.5 flex-shrink-0"></span>
                            <span><strong className="text-slate-900">معلومات الحساب:</strong> الاسم، البريد الإلكتروني، الرقم الجامعي، والصورة الشخصية.</span>
                        </li>
                        <li className="flex items-start gap-3">
                            <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full mt-2.5 flex-shrink-0"></span>
                            <span><strong className="text-slate-900">بيانات الحضور:</strong> سجلات الحضور والغياب، أوقات التسجيل، والموقع الجغرافي (عند التحقق).</span>
                        </li>
                        <li className="flex items-start gap-3">
                            <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full mt-2.5 flex-shrink-0"></span>
                            <span><strong className="text-slate-900">بيانات الجهاز:</strong> معلومات الجهاز المستخدم لتسجيل الدخول والتحقق من الهوية.</span>
                        </li>
                        <li className="flex items-start gap-3">
                            <span className="w-1.5 h-1.5 bg-indigo-600 rounded-full mt-2.5 flex-shrink-0"></span>
                            <span><strong className="text-slate-900">البيانات الأكاديمية:</strong> المقررات المسجلة، الدرجات، والتقييمات.</span>
                        </li>
                    </ul>
                </div>

                {/* Data Usage */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 mb-8">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 bg-emerald-50 rounded-lg">
                            <Eye className="w-6 h-6 text-emerald-600" />
                        </div>
                        <h3 className="text-xl font-bold text-slate-900">كيف نستخدم بياناتك</h3>
                    </div>
                    <p className="text-slate-600 mb-4">نستخدم البيانات المجمعة للأغراض التالية:</p>
                    <div className="grid md:grid-cols-2 gap-4">
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <p className="text-slate-700 font-medium">إدارة العملية التعليمية</p>
                            <p className="text-slate-500 text-sm mt-1">تسجيل الحضور، رصد الدرجات، وإدارة المقررات.</p>
                        </div>
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <p className="text-slate-700 font-medium">التحليلات والتقارير</p>
                            <p className="text-slate-500 text-sm mt-1">إنشاء تقارير أكاديمية ومؤشرات أداء للطلاب والأساتذة.</p>
                        </div>
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <p className="text-slate-700 font-medium">الأمان والتحقق</p>
                            <p className="text-slate-500 text-sm mt-1">منع التلاعب في الحضور وحماية حسابات المستخدمين.</p>
                        </div>
                        <div className="p-4 bg-slate-50 rounded-xl border border-slate-100">
                            <p className="text-slate-700 font-medium">التواصل</p>
                            <p className="text-slate-500 text-sm mt-1">إرسال إشعارات وتنبيهات هامة حول المقررات والحساب.</p>
                        </div>
                    </div>
                </div>

                {/* Data Protection */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 mb-8">
                    <div className="flex items-center gap-3 mb-6">
                        <div className="p-2 bg-rose-50 rounded-lg">
                            <Lock className="w-6 h-6 text-rose-600" />
                        </div>
                        <h3 className="text-xl font-bold text-slate-900">حماية ومشاركة البيانات</h3>
                    </div>
                    <div className="space-y-4 text-slate-600 leading-relaxed">
                        <p>
                            نحن نطبق معايير أمان صارمة لحماية بياناتك. يتم تشفير جميع البيانات الحساسة وتخزينها على خوادم آمنة.
                        </p>
                        <p>
                            <strong className="text-slate-900">مشاركة البيانات:</strong> لا نقوم بمشاركة بياناتك الشخصية مع أي أطراف تجارية. يتم مشاركة البيانات فقط داخل المنظومة التعليمية (الجامعة، الكلية، الأساتذة) وللأغراض التعليمية والإدارية فقط.
                        </p>
                    </div>
                </div>

                {/* User Rights */}
                <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 mb-8">
                    <h3 className="text-xl font-bold text-slate-900 mb-4">حقوقك كمستخدم</h3>
                    <ul className="space-y-3 text-slate-600 list-disc list-inside">
                        <li>الحق في الوصول إلى بياناتك الشخصية وتعديلها.</li>
                        <li>الحق في معرفة كيفية استخدام بياناتك.</li>
                        <li>الحق في طلب حذف حسابك (يخضع لسياسات الجامعة للاحتفاظ بالسجلات).</li>
                        <li>الحق في تقديم شكوى في حال انتهاك الخصوصية.</li>
                    </ul>
                </div>

                {/* Contact */}
                <div className="bg-indigo-50 rounded-2xl border border-indigo-100 p-8 text-center">
                    <h3 className="text-xl font-bold text-indigo-900 mb-2">لديك استفسارات؟</h3>
                    <p className="text-indigo-700 mb-6">فريق الدعم الفني جاهز للإجابة على جميع أسئلتك حول الخصوصية.</p>
                    <div className="flex flex-col items-center gap-4">
                        <a href="mailto:info@edumatrix.org" className="flex items-center gap-3 text-indigo-900 bg-white px-6 py-3 rounded-xl border border-indigo-100 w-full max-w-md justify-center shadow-sm hover:shadow-md transition-shadow">
                            <Mail className="w-5 h-5 text-indigo-600" />
                            <span className="font-bold">info@edumatrix.org</span>
                        </a>
                        <div className="flex items-center gap-3 text-indigo-900 bg-white px-6 py-3 rounded-xl border border-indigo-100 w-full max-w-md justify-center shadow-sm hover:shadow-md transition-shadow">
                            <User className="w-5 h-5 text-indigo-600" />
                            <span className="font-bold">Ahmed Ibrahim Abdelfattah</span>
                        </div>
                        <a href="tel:+201000566931" className="flex items-center gap-3 text-indigo-900 bg-white px-6 py-3 rounded-xl border border-indigo-100 w-full max-w-md justify-center shadow-sm hover:shadow-md transition-shadow">
                            <Phone className="w-5 h-5 text-indigo-600" />
                            <span className="font-bold" dir="ltr">+20 100 056 6931</span>
                        </a>
                    </div>
                </div>

            </main>

            <footer className="bg-white border-t border-slate-200 py-8 text-center">
                <p className="text-slate-500 text-sm">© {new Date().getFullYear()} EduMatrix. جميع الحقوق محفوظة.</p>
            </footer>
        </div>
    );
};

export default PrivacyPolicy;
