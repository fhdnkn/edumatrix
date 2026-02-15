import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import { fetchSetting } from '../../lib/api/settings';
import Footer from '../../components/common/Footer';
import { getAssetPath } from '../../lib/electron';
import {
    Users,
    Calendar,
    FileText,
    BarChart3,
    CheckCircle,
    Award,
    ShieldCheck,
    LayoutDashboard,
    PieChart,
    Settings,
    Menu,
    X,
    ChevronLeft,
    ChevronDown,
    BookOpen,
    ClipboardList,
    Building2
} from 'lucide-react';

// --- Custom Components ---

// Custom Logo Component to match the uploaded image
const EduMatrixLogo = ({ className = "h-8", logoUrl }) => (
    <img src={logoUrl || getAssetPath("/edumatrix_logo.png")} alt="Edumatrix" className={className} style={{ objectFit: 'contain' }} />
);

const FAQItem = ({ question, answer }) => {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden hover:shadow-lg transition-shadow">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="w-full px-6 py-4 flex justify-between items-center text-right hover:bg-gray-50 transition-colors"
                dir="rtl"
            >
                <h3 className="text-lg font-bold text-gray-800 flex-1">{question}</h3>
                <motion.div
                    animate={{ rotate: isOpen ? 180 : 0 }}
                    transition={{ duration: 0.2 }}
                    className="text-indigo-600"
                >
                    <ChevronDown size={24} />
                </motion.div>
            </button>
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                        className="overflow-hidden"
                    >
                        <div className="px-6 pb-4 text-gray-600 leading-relaxed" dir="rtl">
                            {answer}
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};

const Navbar = ({ scrolled, visibleSections = { home: true, features: true, pricing: true, modules: true, faq: true }, logoUrl }) => {
    const [isOpen, setIsOpen] = useState(false);
    const [activeSection, setActiveSection] = useState('home');
    const navigate = useNavigate();

    useEffect(() => {
        const handleScroll = () => {
            const sections = ['home', 'features', 'pricing', 'modules', 'faq'];
            const scrollPosition = window.scrollY + 100;

            for (const section of sections) {
                // Skip if section is hidden or element doesn't exist
                if (!visibleSections[section]) continue;

                const element = document.getElementById(section);
                if (element) {
                    const offsetTop = element.offsetTop;
                    const offsetHeight = element.offsetHeight;

                    if (scrollPosition >= offsetTop && scrollPosition < offsetTop + offsetHeight) {
                        setActiveSection(section);
                        break;
                    }
                }
            }
        };

        window.addEventListener('scroll', handleScroll);
        return () => window.removeEventListener('scroll', handleScroll);
    }, [visibleSections]);

    const allNavLinks = [
        { id: 'home', label: 'الرئيسية' },
        { id: 'features', label: 'المميزات' },
        { id: 'pricing', label: 'باقات الأسعار' },
        { id: 'modules', label: 'الوحدات' },
        { id: 'partners', label: 'شركاؤنا' },
        { id: 'faq', label: 'الأسئلة الشائعة' },
    ];

    const navLinks = allNavLinks.filter(link => visibleSections[link.id]);

    return (
        <nav className={`fixed w-full z-50 transition-all duration-300 ${scrolled ? 'bg-white/90 backdrop-blur-md shadow-md py-3' : 'bg-transparent py-5'}`}>
            <div className="container mx-auto px-6 flex justify-between items-center" dir="rtl">

                {/* Right Side: Logo + Links */}
                <div className="flex items-center gap-12">
                    <div className="flex items-center">
                        <EduMatrixLogo className="h-10 md:h-12 w-auto" logoUrl={logoUrl} />
                    </div>

                    {/* Desktop Menu Links */}
                    <div className="hidden md:flex items-center gap-8 font-medium text-gray-700">
                        {navLinks.map((link) => (
                            <a
                                key={link.id}
                                href={`#${link.id}`}
                                className={`relative transition-colors hover:text-indigo-600 ${activeSection === link.id ? 'text-indigo-600 font-bold' : ''}`}
                            >
                                {link.label}
                                {activeSection === link.id && (
                                    <motion.div
                                        layoutId="activeTab"
                                        className="absolute -bottom-2 left-0 right-0 h-0.5 bg-indigo-600 rounded-full"
                                    />
                                )}
                            </a>
                        ))}
                    </div>
                </div>

                {/* Left Side: Actions */}
                <div className="flex items-center gap-4">
                    <button
                        onClick={() => navigate('/login')}
                        className="hidden md:block bg-indigo-600 text-white px-6 py-2 rounded-full hover:bg-indigo-700 transition-all shadow-lg hover:shadow-indigo-500/30"
                    >
                        تسجيل الدخول
                    </button>

                    {/* Mobile Menu Button */}
                    <button onClick={() => setIsOpen(!isOpen)} className="md:hidden text-gray-700">
                        {isOpen ? <X /> : <Menu />}
                    </button>
                </div>
            </div>

            {/* Mobile Menu */}
            <AnimatePresence>
                {isOpen && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="md:hidden bg-white border-t overflow-hidden"
                    >
                        <div className="flex flex-col p-6 gap-4 font-medium text-center" dir="rtl">
                            {navLinks.map((link) => (
                                <a
                                    key={link.id}
                                    href={`#${link.id}`}
                                    onClick={() => setIsOpen(false)}
                                    className={`${activeSection === link.id ? 'text-indigo-600 font-bold' : ''}`}
                                >
                                    {link.label}
                                </a>
                            ))}
                            <button onClick={() => navigate('/login')} className="bg-indigo-600 text-white px-6 py-2 rounded-full w-full">تسجيل الدخول</button>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </nav>
    );
};

const FeatureCard = ({ icon: Icon, title, desc, color, imageUrl }) => (
    <motion.div
        whileHover={{ y: -5 }}
        className="bg-white p-6 rounded-2xl shadow-lg border border-gray-100 hover:shadow-xl transition-all text-right"
    >
        {imageUrl ? (
            <div className="w-full h-40 rounded-2xl overflow-hidden mb-4">
                <img src={imageUrl} alt={title} className="w-full h-full object-cover" />
            </div>
        ) : (
            <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-4 ${color} text-white shadow-lg`}>
                <Icon size={28} />
            </div>
        )}
        <h3 className="text-xl font-bold text-gray-800 mb-2">{title}</h3>
        <p className="text-gray-600 leading-relaxed text-sm">{desc}</p>
    </motion.div>
);

const PricingCard = ({ title, price, originalPrice, period, features, popular, color = 'indigo' }) => (
    <motion.div
        whileHover={{ y: -10 }}
        className={`relative bg-white rounded-3xl shadow-xl border-2 ${popular ? `border-${color}-500` : 'border-gray-100'
            } p-8 transition-all hover:shadow-2xl`}
    >
        {popular && (
            <div className={`absolute -top-4 left-1/2 -translate-x-1/2 bg-${color}-500 text-white px-6 py-1.5 rounded-full text-sm font-bold shadow-lg`}>
                الأكثر شعبية
            </div>
        )}
        <div className="text-center mb-6">
            <h3 className="text-2xl font-bold text-gray-800 mb-2">{title}</h3>
            {originalPrice && (
                <div className="text-red-500 line-through text-lg font-bold">
                    {originalPrice} <span className="text-sm font-normal">جنيه</span>
                </div>
            )}
            <div className="flex items-baseline justify-center gap-2">
                <span className={`text-5xl font-bold text-${color}-600`}>{price}</span>
                <span className="text-gray-500">جنيه</span>
            </div>
            <p className="text-gray-500 text-sm mt-1">{period}</p>
        </div>
        <ul className="space-y-4 mb-8">
            {features.map((feature, idx) => (
                <li key={idx} className="flex items-start gap-3 text-right">
                    <CheckCircle className={`text-${color}-500 flex-shrink-0 mt-0.5`} size={20} />
                    <span className="text-gray-700">{feature}</span>
                </li>
            ))}
        </ul>
        <button className={`w-full py-3 rounded-xl font-bold transition-all ${popular
            ? `bg-${color}-600 text-white hover:bg-${color}-700 shadow-lg hover:shadow-${color}-500/50`
            : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
            }`}>
            اختر الباقة
        </button>
    </motion.div>
);

const DashboardPreview = ({ logoUrl, dashboardImages = {} }) => {
    const [activePage, setActivePage] = useState('overview');

    // Mockup of the sidebar from the user's image + additional features
    const sidebarItems = [
        { id: 'overview', icon: LayoutDashboard, label: "نظرة عامة" },
        { id: 'users', icon: Users, label: "المستخدمين" },
        { id: 'attendance', icon: CheckCircle, label: "حضور وغياب" },
        { id: 'analytics', icon: BarChart3, label: "التحليلات" },
        { id: 'course', icon: BookOpen, label: "ملف المقرر" },
        { id: 'surveys', icon: PieChart, label: "تحليل الاستبيانات" },
        { id: 'schedule', icon: Calendar, label: "إنشاء الجداول" },
        { id: 'control', icon: ShieldCheck, label: "أعمال الكنترول" },
        { id: 'quality', icon: Award, label: "الجودة والاعتماد" },
    ];

    // Different content for each page
    const renderContent = () => {
        // If there's an image for this tab, show it
        if (dashboardImages[activePage]) {
            return (
                <div className="h-full flex items-center justify-center">
                    <img
                        src={dashboardImages[activePage]}
                        alt={sidebarItems.find(item => item.id === activePage)?.label}
                        className="w-full h-full object-contain rounded-lg"
                    />
                </div>
            );
        }

        // Otherwise, show the HTML mockup
        switch (activePage) {
            case 'overview':
                return (
                    <div className="h-full flex items-center justify-center">
                        <img
                            src={getAssetPath("/dashboard_overview.png")}
                            alt="نظرة عامة"
                            className="w-full h-full object-contain rounded-lg"
                        />
                    </div>
                );
            case 'users':
                return (
                    <div>
                        <div className="flex justify-between items-center mb-6" dir="rtl">
                            <h3 className="text-2xl font-bold text-gray-800">إدارة المستخدمين</h3>
                            <button className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm">+ إضافة مستخدم</button>
                        </div>
                        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
                            <table className="w-full">
                                <thead className="bg-slate-50">
                                    <tr className="text-right" dir="rtl">
                                        <th className="px-4 py-3 text-sm font-bold text-gray-700">الاسم</th>
                                        <th className="px-4 py-3 text-sm font-bold text-gray-700">الدور</th>
                                        <th className="px-4 py-3 text-sm font-bold text-gray-700">الحالة</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {[
                                        { name: 'أحمد محمد', role: 'مدرس', status: 'نشط' },
                                        { name: 'سارة علي', role: 'معيد', status: 'نشط' },
                                        { name: 'محمود حسن', role: 'طالب', status: 'نشط' },
                                        { name: 'ليلى إبراهيم', role: 'Admin', status: 'نشط' },
                                    ].map((user, idx) => (
                                        <tr key={idx} className="border-t text-right" dir="rtl">
                                            <td className="px-4 py-3 flex items-center gap-2">
                                                <div className="w-8 h-8 rounded-full bg-indigo-100"></div>
                                                <span className="text-sm">{user.name}</span>
                                            </td>
                                            <td className="px-4 py-3 text-sm text-gray-600">{user.role}</td>
                                            <td className="px-4 py-3"><span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded-full">{user.status}</span></td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                );
            case 'attendance':
                return (
                    <div>
                        <h3 className="text-2xl font-bold text-gray-800 mb-6" dir="rtl">حضور وغياب الطلاب</h3>
                        <div className="grid grid-cols-2 gap-4 mb-6">
                            <div className="bg-green-50 p-4 rounded-xl border border-green-200" dir="rtl">
                                <div className="text-green-600 text-sm mb-1">حاضرون</div>
                                <div className="text-3xl font-bold text-green-700">320</div>
                            </div>
                            <div className="bg-red-50 p-4 rounded-xl border border-red-200" dir="rtl">
                                <div className="text-red-600 text-sm mb-1">غائبون</div>
                                <div className="text-3xl font-bold text-red-700">45</div>
                            </div>
                        </div>
                        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                            <div className="space-y-3">
                                {['محاضرة الرياضيات', 'قسم البرمجة', 'معمل الفيزياء'].map((item, idx) => (
                                    <div key={idx} className="flex justify-between items-center p-3 bg-slate-50 rounded-lg" dir="rtl">
                                        <span className="text-sm font-medium">{item}</span>
                                        <span className="text-sm text-green-600">87.5%</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                );
            case 'analytics':
                return (
                    <div>
                        <h3 className="text-2xl font-bold text-gray-800 mb-6" dir="rtl">التحليلات والإحصائيات</h3>
                        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
                            <div className="h-64 flex items-center justify-center relative">
                                <div className="absolute inset-0 flex items-end justify-around px-6">
                                    <div className="w-12 bg-blue-500 rounded-t-lg" style={{ height: '70%' }}></div>
                                    <div className="w-12 bg-purple-500 rounded-t-lg" style={{ height: '55%' }}></div>
                                    <div className="w-12 bg-indigo-500 rounded-t-lg" style={{ height: '85%' }}></div>
                                    <div className="w-12 bg-pink-500 rounded-t-lg" style={{ height: '40%' }}></div>
                                    <div className="w-12 bg-cyan-500 rounded-t-lg" style={{ height: '65%' }}></div>
                                </div>
                            </div>
                        </div>
                        <div className="grid grid-cols-3 gap-4 mt-4">
                            <div className="bg-blue-50 p-3 rounded-lg text-center" dir="rtl">
                                <div className="text-blue-600 text-xs">ممتاز</div>
                                <div className="text-xl font-bold text-blue-700">45%</div>
                            </div>
                            <div className="bg-purple-50 p-3 rounded-lg text-center" dir="rtl">
                                <div className="text-purple-600 text-xs">جيد</div>
                                <div className="text-xl font-bold text-purple-700">35%</div>
                            </div>
                            <div className="bg-orange-50 p-3 rounded-lg text-center" dir="rtl">
                                <div className="text-orange-600 text-xs">مقبول</div>
                                <div className="text-xl font-bold text-orange-700">20%</div>
                            </div>
                        </div>
                    </div>
                );
            default:
                return (
                    <div className="flex items-center justify-center h-full">
                        <div className="text-center" dir="rtl">
                            <div className="text-gray-400 mb-2">
                                {sidebarItems.find(item => item.id === activePage)?.icon &&
                                    React.createElement(sidebarItems.find(item => item.id === activePage).icon, { size: 48, className: "mx-auto mb-3" })}
                            </div>
                            <h3 className="text-xl font-bold text-gray-800">{sidebarItems.find(item => item.id === activePage)?.label}</h3>
                            <p className="text-gray-500 text-sm mt-2">محتوى تفصيلي قريباً...</p>
                        </div>
                    </div>
                );
        }
    };

    return (
        <div className="bg-white rounded-3xl shadow-2xl border border-gray-200 overflow-hidden flex h-[500px] md:h-[600px] relative">
            {/* Sidebar Simulation */}
            <div className="w-64 bg-slate-50 border-l border-gray-200 hidden md:flex flex-col py-6" dir="rtl">
                <div className="px-6 mb-8 flex items-center justify-center">
                    <EduMatrixLogo className="h-10 w-auto" logoUrl={logoUrl} />
                </div>
                <div className="flex-1 overflow-y-auto space-y-1">
                    {sidebarItems.map((item, idx) => (
                        <div
                            key={idx}
                            onClick={() => setActivePage(item.id)}
                            className={`flex items-center gap-3 px-6 py-3 cursor-pointer transition-all ${activePage === item.id
                                ? 'bg-indigo-50 text-indigo-600 border-r-4 border-indigo-600'
                                : 'text-gray-500 hover:bg-gray-100 hover:text-gray-700'
                                }`}
                        >
                            <item.icon size={20} />
                            <span className="font-medium text-sm">{item.label}</span>
                        </div>
                    ))}
                </div>
            </div>

            {/* Main Content - Dynamic based on active page */}
            <div className="flex-1 bg-gray-50/50 p-6 md:p-8 overflow-hidden relative">
                <motion.div
                    key={activePage}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3 }}
                    className="h-full overflow-auto"
                >
                    {renderContent()}
                </motion.div>
            </div>
        </div>
    );
};

export default function LandingPage() {
    const [scrolled, setScrolled] = useState(false);
    const [visibleSections, setVisibleSections] = useState({
        home: true,
        features: true,
        pricing: true,
        modules: true,
        partners: true,
        faq: true
    });
    const [siteIdentity, setSiteIdentity] = useState({
        systemName: 'Evamatrix',
        primaryColor: '#4f46e5', // default indigo-600
        logoUrl: ''
    });
    const [heroContent, setHeroContent] = useState({
        title: 'الحل المتكامل لإدارة الجامعات والمعاهد بذكاء',
        description: 'منصة واحدة تجمع بين الشؤون الأكاديمية، أعمال الكنترول، معايير الجودة، وإدارة الموارد البشرية. صُممت لتسهيل العملية التعليمية بدقة وكفاءة عالية.',
        badgeText: 'نظام إدارة المؤسسات التعليمية V 2.0',
        heroImage: ''
    });
    const [featuresImages, setFeaturesImages] = useState({});
    const [featuresLabels, setFeaturesLabels] = useState({});
    const [featuresDescriptions, setFeaturesDescriptions] = useState({});
    const [controlSection, setControlSection] = useState({});
    const [pricingPlans, setPricingPlans] = useState([]);
    const [partners, setPartners] = useState([]);
    const [faqList, setFaqList] = useState([]);
    const [dashboardImages, setDashboardImages] = useState({});
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const handleScroll = () => setScrolled(window.scrollY > 50);
        window.addEventListener('scroll', handleScroll);

        // Fetch landing page configuration
        const loadSettings = async () => {
            const config = await fetchSetting('landing_page_config');
            if (config) setVisibleSections(prev => ({ ...prev, ...config }));

            const identity = await fetchSetting('site_identity');
            if (identity) setSiteIdentity(prev => ({ ...prev, ...identity }));

            const hero = await fetchSetting('hero_content');
            if (hero) setHeroContent(prev => ({ ...prev, ...hero }));

            const featImg = await fetchSetting('features_images');
            if (featImg) setFeaturesImages(featImg);

            const featLabels = await fetchSetting('features_labels');
            if (featLabels) setFeaturesLabels(featLabels);

            const featDescs = await fetchSetting('features_descriptions');
            if (featDescs) setFeaturesDescriptions(featDescs);

            const ctrlSection = await fetchSetting('control_section');
            if (ctrlSection) setControlSection(ctrlSection);

            const pricing = await fetchSetting('pricing_plans');
            if (pricing) setPricingPlans(pricing);

            const partnersList = await fetchSetting('partners');
            if (partnersList) setPartners(partnersList);

            const faqs = await fetchSetting('faq_list');
            if (faqs) setFaqList(faqs);

            const dashImg = await fetchSetting('dashboard_preview_images');
            if (dashImg) setDashboardImages(dashImg);

            setLoading(false);
        };
        loadSettings();

        return () => window.removeEventListener('scroll', handleScroll);
    }, []);

    if (loading) {
        return <div className="min-h-screen bg-white flex items-center justify-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
        </div>;
    }

    return (
        <div className="min-h-screen bg-white text-gray-900" style={{ fontFamily: '"Tajawal", sans-serif' }}>
            {/* Import Tajawal Font & Dynamic Theme Styles */}
            <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@200;300;400;500;700;800&display=swap');
        html { scroll-behavior: smooth; }
        
        /* Dynamic Theme Overrides */
        :root {
            --primary-color: ${siteIdentity.primaryColor};
        }
        
        /* Override Tailwind utilities for main brand color */
        .text-indigo-600 { color: var(--primary-color) !important; }
        .bg-indigo-600 { background-color: var(--primary-color) !important; }
        .border-indigo-600 { border-color: var(--primary-color) !important; }
        
        /* Hover states (darker) */
        .hover\\:bg-indigo-700:hover { background-color: color-mix(in srgb, var(--primary-color), black 10%) !important; }
        
        /* Lighter shades */
        .bg-indigo-50 { background-color: color-mix(in srgb, var(--primary-color), white 90%) !important; }
        .text-indigo-700 { color: color-mix(in srgb, var(--primary-color), black 20%) !important; }
        .border-indigo-100 { border-color: color-mix(in srgb, var(--primary-color), white 80%) !important; }
        .bg-indigo-100 { background-color: color-mix(in srgb, var(--primary-color), white 80%) !important; }

        /* Gradients (approximation) */
        .from-indigo-50 { --tw-gradient-from: color-mix(in srgb, var(--primary-color), white 90%) !important; }
        .to-indigo-50 { --tw-gradient-to: color-mix(in srgb, var(--primary-color), white 90%) !important; }
      `}</style>

            <Navbar scrolled={scrolled} visibleSections={visibleSections} logoUrl={siteIdentity.logoUrl} />

            {/* Hero Section - Always Visible (or controlled by 'home' key if desired, usually Home is mandatory) */}
            {visibleSections.home && (
                <section id="home" className="pt-32 pb-20 relative overflow-hidden bg-gradient-to-b from-indigo-50 to-white">
                    <div className="absolute top-0 left-0 w-full h-full overflow-hidden opacity-10 pointer-events-none">
                        <div className="absolute top-[-10%] right-[-5%] w-[500px] h-[500px] bg-indigo-400 rounded-full blur-[100px]"></div>
                        <div className="absolute bottom-[-10%] left-[-5%] w-[500px] h-[500px] bg-purple-400 rounded-full blur-[100px]"></div>
                    </div>

                    <div className="container mx-auto px-6 grid lg:grid-cols-2 gap-12 items-center relative z-10">
                        <div className="text-right order-2 lg:order-1" dir="rtl">
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ duration: 0.6 }}
                            >
                                <span className="bg-indigo-100 text-indigo-700 px-4 py-1.5 rounded-full text-sm font-bold inline-block mb-4">
                                    {heroContent.badgeText}
                                </span>
                                <h1 className="text-4xl md:text-6xl font-bold leading-tight text-gray-900 mb-6">
                                    {heroContent.title}
                                </h1>
                                <p className="text-lg text-gray-600 mb-8 leading-relaxed max-w-2xl ml-auto">
                                    {heroContent.description}
                                </p>
                                <div className="flex flex-col sm:flex-row gap-4 justify-end">
                                    <button className="bg-indigo-600 text-white px-8 py-4 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg hover:shadow-indigo-500/40 flex items-center justify-center gap-2">
                                        <span>تواصل معنا الآن</span>
                                        <ChevronLeft size={18} />
                                    </button>
                                    <button className="bg-white text-gray-700 border border-gray-200 px-8 py-4 rounded-xl font-bold hover:bg-gray-50 transition-all flex items-center justify-center gap-2">
                                        <span>مشاهدة المميزات</span>
                                    </button>
                                </div>
                            </motion.div>
                        </div>

                        <div className="order-1 lg:order-2 relative">
                            <div className="absolute inset-0 bg-indigo-600 rounded-3xl rotate-3 opacity-10 transform scale-105"></div>
                            {heroContent.heroImage ? (
                                <div className="rounded-3xl shadow-2xl border border-gray-200 overflow-hidden h-[500px] md:h-[600px]">
                                    <img src={heroContent.heroImage} alt={heroContent.title} className="w-full h-full object-cover" />
                                </div>
                            ) : (
                                <DashboardPreview logoUrl={siteIdentity.logoUrl} dashboardImages={dashboardImages} />
                            )}
                        </div>
                    </div>
                </section>
            )}

            {/* Core Features Grid */}
            {visibleSections.features && (
                <section id="features" className="py-20 bg-white">
                    <div className="container mx-auto px-6" dir="rtl">
                        <div className="text-center mb-16">
                            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">كل ما تحتاجه في مكان واحد</h2>
                            <p className="text-gray-500 max-w-2xl mx-auto">
                                نظام شامل يغطي كافة الجوانب الإدارية والأكاديمية، مصمم خصيصاً لتلبية احتياجات المعاهد العليا والجامعات.
                            </p>
                        </div>

                        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-8">
                            <FeatureCard
                                icon={ShieldCheck}
                                title={featuresLabels.reports || "نظام الكنترول المتطور"}
                                desc={featuresDescriptions.reports || "إدارة كاملة للامتحانات، رصد الدرجات، طباعة الشيتات، وحساب التقديرات بدقة متناهية مع دعم لقواعد الرأفة والرفع التلقائي."}
                                color="bg-red-500"
                                imageUrl={featuresImages.reports}
                            />
                            <FeatureCard
                                icon={Award}
                                title={featuresLabels.quality || "الجودة والاعتماد"}
                                desc={featuresDescriptions.quality || "وحدة مخصصة لإدارة ملفات الجودة متابعة مؤشرات الأداء (KPIs)، وإعداد تقارير الاعتماد الأكاديمي وفقاً للمعايير القياسية."}
                                color="bg-yellow-500"
                                imageUrl={featuresImages.quality}
                            />
                            <FeatureCard
                                icon={Calendar}
                                title={featuresLabels.schedules || "الجداول الدراسية الذكية"}
                                desc={featuresDescriptions.schedules || "إنشاء الجداول الدراسية وتوزيع القاعات والمحاضرين تلقائياً مع مراعاة عدم التعارض، وإتاحتها للطلاب والمحاضرين."}
                                color="bg-indigo-500"
                                imageUrl={featuresImages.schedules}
                            />
                            <FeatureCard
                                icon={Users}
                                title={featuresLabels.administration || "شؤون الطلاب والعاملين"}
                                desc={featuresDescriptions.administration || "قاعدة بيانات شاملة للطلاب، أعضاء هيئة التدريس، والموظفين، مع ملفات إلكترونية وأرشيف كامل للمستندات."}
                                color="bg-green-500"
                                imageUrl={featuresImages.administration}
                            />
                            <FeatureCard
                                icon={BookOpen}
                                title={featuresLabels.courseFiles || "ملف المقرر الإلكتروني"}
                                desc={featuresDescriptions.courseFiles || "إدارة توصيف المقررات، المحتوى العلمي، وربطها بنواتج التعلم المستهدفة (ILOs) لتحقيق متطلبات الجودة."}
                                color="bg-purple-500"
                                imageUrl={featuresImages.courseFiles}
                            />
                            <FeatureCard
                                icon={PieChart}
                                title={featuresLabels.attendance || "الاستبيانات والتحليل"}
                                desc={featuresDescriptions.attendance || "نظام متكامل لإنشاء استبيانات تقييم الأداء والمقررات، مع تحليل فوري للنتائج وعرضها في رسوم بيانية تفاعلية."}
                                color="bg-indigo-500"
                                imageUrl={featuresImages.attendance}
                            />
                        </div>
                    </div>
                </section>
            )}

            {/* Pricing Section */}
            {visibleSections.pricing && (
                <section id="pricing" className="py-20 bg-gradient-to-b from-white to-indigo-50">
                    <div className="container mx-auto px-6" dir="rtl">
                        <div className="text-center mb-16">
                            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">باقات الأسعار</h2>
                            <p className="text-gray-500 max-w-2xl mx-auto">
                                اختر الباقة المناسبة لاحتياجات مؤسستك التعليمية
                            </p>
                        </div>

                        <div className="grid md:grid-cols-3 gap-8 max-w-6xl mx-auto">
                            {(pricingPlans.length > 0 ? pricingPlans : [
                                {
                                    title: "الباقة الأساسية",
                                    price: "9,999",
                                    period: "سنوياً",
                                    color: "gray",
                                    features: ['إدارة الطلاب والمستخدمين', 'نظام الحضور والغياب', 'إنشاء الجداول الدراسية', 'تقارير أساسية', 'دعم فني عبر البريد']
                                },
                                {
                                    title: "الباقة الاحترافية",
                                    price: "19,999",
                                    period: "سنوياً",
                                    color: "indigo",
                                    popular: true,
                                    features: ['جميع مميزات الباقة الأساسية', 'نظام الكنترول المتقدم', 'الاستبيانات والتحليلات', 'ملف المقرر الإلكتروني', 'تقارير متقدمة', 'دعم فني على مدار الساعة']
                                },
                                {
                                    title: "الباقة الشاملة",
                                    price: "34,999",
                                    period: "سنوياً",
                                    color: "purple",
                                    features: ['جميع مميزات الباقة الاحترافية', 'الجودة والاعتماد الأكاديمي', 'تفعيل الأجهزة المتعددة', 'التخصيص الكامل للنظام', 'تدريب شامل للفريق', 'مدير حساب مخصص']
                                }
                            ]).map((plan, index) => (
                                <PricingCard
                                    key={index}
                                    {...plan}
                                />
                            ))}
                        </div>

                        <div className="text-center mt-12">
                            <p className="text-gray-600 mb-4">هل تحتاج باقة مخصصة؟</p>
                            <button className="bg-white text-indigo-600 border-2 border-indigo-600 px-8 py-3 rounded-xl font-bold hover:bg-indigo-600 hover:text-white transition-all">
                                تواصل معنا للحصول على عرض خاص
                            </button>
                        </div>
                    </div>
                </section>
            )}

            {/* Detailed Modules Section */}
            {visibleSections.modules && (
                <section id="modules" className="py-20 bg-slate-50">
                    <div className="container mx-auto px-6" dir="rtl">
                        <div className="grid lg:grid-cols-2 gap-16 items-center">

                            <div>
                                <h2 className="text-3xl font-bold mb-6 text-gray-900">
                                    {controlSection.title || 'حلول متخصصة لأعمال الكنترول والجودة'}
                                </h2>
                                <p className="text-gray-600 mb-8 leading-relaxed">
                                    {controlSection.description || 'ندرك أن الكنترول هو العصب الرئيسي لأي مؤسسة تعليمية، لذلك قمنا بتطوير وحدة خاصة تضمن السرية التامة والدقة في رصد الدرجات وإخراج النتائج.'}
                                </p>

                                <div className="space-y-6">
                                    {(controlSection.points || [
                                        { title: "سريّة وأمان البيانات", desc: "نظام صلاحيات دقيق يضمن وصول الأشخاص المصرح لهم فقط لبيانات الكنترول." },
                                        { title: "تقارير الجودة التلقائية", desc: "استخراج تقارير احصائية عن نسب النجاح والرسوب وتوزيع التقديرات بضغطة زر." },
                                        { title: "التوافق مع المعايير", desc: "النظام مبني ليتوافق تماماً مع متطلبات الهيئة القومية لضمان جودة التعليم والاعتماد." }
                                    ]).map((item, i) => (
                                        <div key={i} className="flex gap-4">
                                            <div className="mt-1 bg-indigo-100 p-2 rounded-lg text-indigo-600 h-fit">
                                                <CheckCircle size={20} />
                                            </div>
                                            <div>
                                                <h4 className="font-bold text-gray-800 mb-1">{item.title}</h4>
                                                <p className="text-gray-500 text-sm">{item.desc}</p>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="relative">
                                {/* Abstract visual for Control System */}
                                <div className="bg-white p-8 rounded-3xl shadow-xl border border-gray-200 relative z-10">
                                    <div className="flex justify-between items-center border-b pb-4 mb-4">
                                        <h3 className="font-bold text-lg flex items-center gap-2">
                                            <ClipboardList className="text-indigo-600" />
                                            نتيجة الفصل الدراسي الأول
                                        </h3>
                                        <span className="bg-green-100 text-green-700 text-xs px-2 py-1 rounded">معتمد</span>
                                    </div>
                                    <div className="space-y-3">
                                        <div className="h-2 bg-gray-100 rounded overflow-hidden">
                                            <div className="h-full bg-indigo-500 w-[75%]"></div>
                                        </div>
                                        <div className="flex justify-between text-sm text-gray-500">
                                            <span>نسبة النجاح العامة</span>
                                            <span>75%</span>
                                        </div>
                                        <div className="grid grid-cols-4 gap-2 mt-4">
                                            <div className="bg-slate-50 p-2 rounded text-center border">
                                                <div className="text-xs text-gray-400">ممتاز</div>
                                                <div className="font-bold text-indigo-600">120</div>
                                            </div>
                                            <div className="bg-slate-50 p-2 rounded text-center border">
                                                <div className="text-xs text-gray-400">جيد جداً</div>
                                                <div className="font-bold text-indigo-600">350</div>
                                            </div>
                                            <div className="bg-slate-50 p-2 rounded text-center border">
                                                <div className="text-xs text-gray-400">جيد</div>
                                                <div className="font-bold text-indigo-600">410</div>
                                            </div>
                                            <div className="bg-slate-50 p-2 rounded text-center border">
                                                <div className="text-xs text-gray-400">راسب</div>
                                                <div className="font-bold text-red-500">45</div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Decorative dots */}
                                <div className="absolute -bottom-6 -left-6 w-24 h-24 grid grid-cols-3 gap-2 opacity-20">
                                    {[...Array(9)].map((_, i) => <div key={i} className="bg-indigo-600 rounded-full w-2 h-2"></div>)}
                                </div>
                            </div>
                        </div>
                    </div>
                </section>
            )}

            {/* Partners Section */}
            {visibleSections.partners && (
                <section id="partners" className="py-20 bg-slate-50">
                    <div className="container mx-auto px-6" dir="rtl">
                        <div className="text-center mb-16">
                            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">شركاؤنا</h2>
                            <p className="text-gray-500 max-w-2xl mx-auto">
                                نفخر بشراكتنا مع مؤسسات تعليمية رائدة
                            </p>
                        </div>

                        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-4 gap-8">
                            {partners.length > 0 ? (
                                partners.map((url, index) => (
                                    <div key={index} className="bg-white p-8 rounded-2xl shadow-sm hover:shadow-lg transition-all flex items-center justify-center group h-40 border border-gray-100">
                                        <img
                                            src={url}
                                            alt={`Partner ${index + 1}`}
                                            className="max-w-full max-h-full opacity-60 group-hover:opacity-100 transition-opacity grayscale group-hover:grayscale-0"
                                        />
                                    </div>
                                ))
                            ) : (
                                // Placeholders
                                [1, 2, 3, 4, 5, 6, 7, 8].map((item) => (
                                    <div key={item} className="bg-white p-8 rounded-2xl shadow-sm hover:shadow-lg transition-all flex items-center justify-center group h-40 border border-gray-100">
                                        <Building2 className="w-12 h-12 text-gray-300 group-hover:text-indigo-600 transition-colors" />
                                    </div>
                                ))
                            )}
                        </div>
                    </div>
                </section>
            )}

            {/* FAQ Section */}
            {visibleSections.faq && (
                <section id="faq" className="py-20 bg-white">
                    <div className="container mx-auto px-6" dir="rtl">
                        <div className="text-center mb-16">
                            <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-4">الأسئلة الشائعة</h2>
                            <p className="text-gray-500 max-w-2xl mx-auto">
                                إجابات لأكثر الأسئلة شيوعاً حول النظام وكيفية استخدامه
                            </p>
                        </div>

                        <div className="max-w-4xl mx-auto space-y-4">
                            <div className="max-w-4xl mx-auto space-y-4">
                                {(faqList.length > 0 ? faqList : [
                                    {
                                        q: 'ما هي المتطلبات التقنية لتشغيل النظام؟',
                                        a: 'النظام يعمل عبر المتصفح مباشرة ولا يحتاج إلى تنزيل أي برامج. يحتاج فقط إلى اتصال بالإنترنت ومتصفح حديث مثل Chrome أو Firefox أو Safari.'
                                    },
                                    {
                                        q: 'هل يمكن تخصيص النظام ليتناسب مع احتياجات مؤسستنا؟',
                                        a: 'نعم بالتأكيد! النظام قابل للتخصيص بالكامل من حيث الشعارات والألوان والحقول والصلاحيات وفقاً لمتطلبات كل مؤسسة تعليمية.'
                                    },
                                    {
                                        q: 'كم يستغرق الوقت لتفعيل النظام في مؤسستنا؟',
                                        a: 'عادة يتم تفعيل النظام خلال 2-4 أسابيع من تاريخ التعاقد، يشمل ذلك الإعداد والتدريب ونقل البيانات.'
                                    },
                                    {
                                        q: 'هل النظام يدعم عدة لغات؟',
                                        a: 'النظام حالياً متوفر باللغة العربية بشكل كامل، ويمكن إضافة دعم للغات إضافية حسب الطلب.'
                                    },
                                    {
                                        q: 'ما مدى أمان البيانات في النظام؟',
                                        a: 'نستخدم أحدث معايير الأمان والتشفير لحماية البيانات. كما يتم عمل نسخ احتياطية دورية ونظام صلاحيات دقيق لضمان السرية التامة.'
                                    },
                                    {
                                        q: 'هل يوفر النظام تطبيقات للهواتف الذكية؟',
                                        a: 'النظام متجاوب بالكامل مع الهواتف والأجهزة اللوحية عبر المتصفح. كما نعمل على تطوير تطبيقات مخصصة لأنظمة iOS وAndroid قريباً.'
                                    },
                                ]).map((faq, idx) => (
                                    <FAQItem key={idx} question={faq.q} answer={faq.a} />
                                ))}
                            </div>
                        </div>

                        <div className="text-center mt-12">
                            <p className="text-gray-600 mb-4">لديك سؤال آخر؟</p>
                            <button className="bg-indigo-600 text-white px-8 py-3 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg hover:shadow-indigo-500/40">
                                تواصل معنا
                            </button>
                        </div>
                    </div>
                </section>
            )}

            {/* Footer */}
            {/* Footer */}
            <footer className="bg-indigo-900 text-white pt-8 pb-4 border-t border-indigo-800">
                <Footer
                    textColor="text-slate-300"
                    subTextColor="text-slate-400"
                    socialBg="bg-indigo-800"
                    socialIconColor="text-indigo-200"
                />
            </footer>
        </div>
    );
}
