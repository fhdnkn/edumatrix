import React from 'react';
import { Mail, Phone, MessageCircle, HelpCircle, ArrowRight, Clock, Shield, Users } from 'lucide-react';

const Support = () => {
    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 via-white to-indigo-50" dir="rtl">
            {/* Header */}
            <header className="bg-white/80 backdrop-blur-md border-b border-slate-200 sticky top-0 z-50">
                <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-gradient-to-br from-indigo-600 to-indigo-700 rounded-xl flex items-center justify-center shadow-lg shadow-indigo-200">
                            <span className="text-white font-bold text-lg">E</span>
                        </div>
                        <span className="text-xl font-bold text-slate-800">EduMatrix</span>
                    </div>
                    <a href="/" className="text-indigo-600 hover:text-indigo-700 font-medium flex items-center gap-2">
                        الصفحة الرئيسية
                        <ArrowRight className="w-4 h-4 rotate-180" />
                    </a>
                </div>
            </header>

            {/* Hero Section */}
            <section className="py-16 px-6">
                <div className="max-w-4xl mx-auto text-center">
                    <div className="inline-flex items-center justify-center w-20 h-20 bg-gradient-to-br from-indigo-500 to-indigo-600 rounded-2xl mb-6 shadow-xl shadow-indigo-200">
                        <HelpCircle className="w-10 h-10 text-white" />
                    </div>
                    <h1 className="text-4xl md:text-5xl font-bold text-slate-800 mb-4">
                        مركز الدعم الفني
                    </h1>
                    <p className="text-xl text-slate-600 max-w-2xl mx-auto">
                        نحن هنا لمساعدتك! تواصل معنا في أي وقت وسنرد عليك في أقرب فرصة.
                    </p>
                </div>
            </section>

            {/* Contact Cards */}
            <section className="py-12 px-6">
                <div className="max-w-4xl mx-auto grid md:grid-cols-2 gap-6">

                    {/* Email Card */}
                    <div className="bg-white rounded-2xl p-8 shadow-lg shadow-slate-200/50 border border-slate-100 hover:shadow-xl transition-shadow">
                        <div className="w-14 h-14 bg-indigo-100 rounded-xl flex items-center justify-center mb-6">
                            <Mail className="w-7 h-7 text-indigo-600" />
                        </div>
                        <h3 className="text-xl font-bold text-slate-800 mb-2">البريد الإلكتروني</h3>
                        <p className="text-slate-600 mb-4">أرسل لنا استفسارك وسنرد خلال 24 ساعة</p>
                        <a
                            href="mailto:info@edumatrix.org"
                            className="text-indigo-600 font-semibold text-lg hover:text-indigo-700 transition-colors"
                            dir="ltr"
                        >
                            info@edumatrix.org
                        </a>
                    </div>

                    {/* Phone Card */}
                    <div className="bg-white rounded-2xl p-8 shadow-lg shadow-slate-200/50 border border-slate-100 hover:shadow-xl transition-shadow">
                        <div className="w-14 h-14 bg-green-100 rounded-xl flex items-center justify-center mb-6">
                            <Phone className="w-7 h-7 text-green-600" />
                        </div>
                        <h3 className="text-xl font-bold text-slate-800 mb-2">الهاتف / واتساب</h3>
                        <p className="text-slate-600 mb-4">تواصل معنا مباشرة للدعم السريع</p>
                        <a
                            href="https://wa.me/201000566931"
                            className="text-green-600 font-semibold text-lg hover:text-green-700 transition-colors"
                            dir="ltr"
                        >
                            +20 100 056 6931
                        </a>
                    </div>

                </div>
            </section>

            {/* FAQ Section */}
            <section className="py-12 px-6 bg-white/50">
                <div className="max-w-4xl mx-auto">
                    <h2 className="text-2xl font-bold text-slate-800 mb-8 text-center">الأسئلة الشائعة</h2>

                    <div className="space-y-4">
                        <div className="bg-white rounded-xl p-6 border border-slate-200">
                            <h4 className="font-bold text-slate-800 mb-2">كيف أسجل حضوري كطالب؟</h4>
                            <p className="text-slate-600">افتح التطبيق واستخدم الكاميرا لمسح رمز QR الذي يعرضه المحاضر. سيتم تسجيل حضورك تلقائياً.</p>
                        </div>

                        <div className="bg-white rounded-xl p-6 border border-slate-200">
                            <h4 className="font-bold text-slate-800 mb-2">نسيت كلمة المرور، ماذا أفعل؟</h4>
                            <p className="text-slate-600">اضغط على "نسيت كلمة المرور" في صفحة تسجيل الدخول وسيصلك رابط لإعادة تعيينها على بريدك الإلكتروني.</p>
                        </div>

                        <div className="bg-white rounded-xl p-6 border border-slate-200">
                            <h4 className="font-bold text-slate-800 mb-2">كيف أضيف مقرر جديد؟</h4>
                            <p className="text-slate-600">من لوحة التحكم، اضغط على "إضافة مقرر" وأدخل بيانات المقرر (الاسم، الكود، القسم) ثم اضغط حفظ.</p>
                        </div>

                        <div className="bg-white rounded-xl p-6 border border-slate-200">
                            <h4 className="font-bold text-slate-800 mb-2">هل بياناتي آمنة؟</h4>
                            <p className="text-slate-600">نعم، جميع البيانات مشفرة ومحمية. نستخدم أحدث تقنيات الأمان لحماية خصوصيتك.</p>
                        </div>
                    </div>
                </div>
            </section>

            {/* Features */}
            <section className="py-12 px-6">
                <div className="max-w-4xl mx-auto grid md:grid-cols-3 gap-6 text-center">
                    <div className="p-6">
                        <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                            <Clock className="w-6 h-6 text-blue-600" />
                        </div>
                        <h4 className="font-bold text-slate-800 mb-2">رد سريع</h4>
                        <p className="text-slate-600 text-sm">نرد على جميع الاستفسارات خلال 24 ساعة</p>
                    </div>
                    <div className="p-6">
                        <div className="w-12 h-12 bg-purple-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                            <Users className="w-6 h-6 text-purple-600" />
                        </div>
                        <h4 className="font-bold text-slate-800 mb-2">فريق متخصص</h4>
                        <p className="text-slate-600 text-sm">فريق دعم فني متخصص لحل مشاكلك</p>
                    </div>
                    <div className="p-6">
                        <div className="w-12 h-12 bg-green-100 rounded-xl flex items-center justify-center mx-auto mb-4">
                            <Shield className="w-6 h-6 text-green-600" />
                        </div>
                        <h4 className="font-bold text-slate-800 mb-2">خصوصية تامة</h4>
                        <p className="text-slate-600 text-sm">بياناتك محمية ومشفرة بالكامل</p>
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="py-8 px-6 border-t border-slate-200 bg-white/50">
                <div className="max-w-4xl mx-auto text-center">
                    <p className="text-slate-600">
                        © 2024 EduMatrix. جميع الحقوق محفوظة.
                    </p>
                    <div className="mt-4 flex items-center justify-center gap-6 text-sm">
                        <a href="/privacy" className="text-slate-500 hover:text-indigo-600 transition-colors">سياسة الخصوصية</a>
                        <a href="/terms" className="text-slate-500 hover:text-indigo-600 transition-colors">الشروط والأحكام</a>
                    </div>
                </div>
            </footer>
        </div>
    );
};

export default Support;
