import React from 'react';
import { motion } from 'framer-motion';
import { appConfig } from '../../config/appConfig';
import { LogIn, BookOpen, Award, CheckCircle, ShieldCheck, Users } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Footer from '../../components/common/Footer';

const CollegeLandingPage = () => {
    const navigate = useNavigate();

    return (
        <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 font-sans text-right" dir="rtl">
            {/* Header */}
            <header className="bg-white shadow-sm sticky top-0 z-50">
                <div className="container mx-auto px-4 py-3 flex justify-between items-center">
                    <div className="flex items-center gap-3">
                        <img
                            src={appConfig.university.logo}
                            alt={appConfig.university.nameEn}
                            className="h-12 w-auto object-contain"
                        />
                        <div className="hidden md:block">
                            <h1 className="text-lg font-bold text-gray-800 leading-tight">{appConfig.university.nameAr}</h1>
                            <h2 className="text-sm font-medium text-gray-600">{appConfig.university.facultyAr}</h2>
                        </div>
                    </div>
                    <button
                        onClick={() => navigate('/login')}
                        className="bg-indigo-600 text-white px-6 py-2 rounded-full font-bold hover:bg-indigo-700 transition-colors flex items-center gap-2"
                    >
                        <LogIn size={18} />
                        تسجيل الدخول
                    </button>
                </div>
            </header>

            {/* Hero Section */}
            <section className="relative overflow-hidden py-20 lg:py-32">
                <div className="container mx-auto px-4 relative z-10">
                    <div className="max-w-4xl mx-auto text-center">
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ duration: 0.6 }}
                        >
                            <h1 className="text-4xl md:text-6xl font-extrabold text-slate-900 mb-6 leading-tight">
                                نظام إدارة الجودة
                                <span className="block text-indigo-600 mt-2">{appConfig.university.facultyAr}</span>
                            </h1>
                            <p className="text-xl text-gray-600 mb-10 max-w-2xl mx-auto leading-relaxed">
                                منصة رقمية متكاملة لتقييم الأداء والمتابعة الأكاديمية، تهدف إلى تحقيق معايير الجودة والاعتماد المؤسسي.
                            </p>
                            <div className="flex justify-center gap-4">
                                <button
                                    onClick={() => navigate('/login')}
                                    className="bg-indigo-600 text-white px-8 py-4 rounded-xl font-bold text-lg hover:bg-indigo-700 transition-all shadow-lg hover:shadow-indigo-500/30 flex items-center gap-3"
                                >
                                    <LogIn size={20} />
                                    الدخول للنظام
                                </button>
                                <button
                                    onClick={() => document.getElementById('features').scrollIntoView({ behavior: 'smooth' })}
                                    className="bg-white text-gray-700 border border-gray-200 px-8 py-4 rounded-xl font-bold text-lg hover:bg-gray-50 transition-all"
                                >
                                    تعرف على النظام
                                </button>
                            </div>
                        </motion.div>
                    </div>
                </div>

                {/* Background Pattern */}
                <div className="absolute top-0 left-0 w-full h-full overflow-hidden -z-0 opacity-10">
                    <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-indigo-500 rounded-full blur-[100px]"></div>
                    <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-red-400 rounded-full blur-[100px]"></div>
                </div>
            </section>

            {/* Features Info Grid */}
            <section id="features" className="py-20 bg-white">
                <div className="container mx-auto px-4">
                    <div className="text-center mb-16">
                        <h2 className="text-3xl font-bold text-gray-900 mb-4">خدمات النظام الأكاديمي</h2>
                        <div className="w-20 h-1 bg-indigo-600 mx-auto rounded-full"></div>
                    </div>

                    <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
                        <FeatureCard
                            icon={BookOpen}
                            title="ملفات المقررات"
                            desc="إدارة رقمية شاملة لملفات المقررات الدراسية وتوصيفاتها وتقاريرها."
                            color="text-blue-600"
                            bg="bg-blue-50"
                        />
                        <FeatureCard
                            icon={ShieldCheck}
                            title="الجودة والاعتماد"
                            desc="متابعة مؤشرات الأداء والتقييم الذاتي وفق معايير الاعتماد الأكاديمي."
                            color="text-emerald-600"
                            bg="bg-emerald-50"
                        />
                        <FeatureCard
                            icon={Users}
                            title="شؤون الطلاب"
                            desc="قاعدة بيانات متكاملة للطلاب، الحضور والغياب، ومتابعة النتائج."
                            color="text-violet-600"
                            bg="bg-violet-50"
                        />
                    </div>
                </div>
            </section>

            {/* Footer */}
            <footer className="bg-slate-900 text-slate-300 py-6">
                <Footer
                    textColor="text-slate-300"
                    subTextColor="text-slate-400"
                    socialBg="bg-slate-800"
                    socialIconColor="text-indigo-400"
                />
            </footer>
        </div>
    );
};

const FeatureCard = ({ icon: Icon, title, desc, color, bg }) => (
    <div className="bg-slate-50 p-8 rounded-2xl hover:-translate-y-2 transition-transform duration-300 border border-slate-100">
        <div className={`w-14 h-14 ${bg} ${color} rounded-xl flex items-center justify-center mb-6`}>
            <Icon size={28} />
        </div>
        <h3 className="text-xl font-bold text-gray-900 mb-3">{title}</h3>
        <p className="text-gray-600 leading-relaxed">{desc}</p>
    </div>
);

export default CollegeLandingPage;
