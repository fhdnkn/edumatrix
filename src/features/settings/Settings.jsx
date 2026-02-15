import React, { useState, useEffect } from 'react';
import { Settings as SettingsIcon, Globe, Lock, Bell, Check, Loader2, Send, Trash2, Calendar, UserCheck, Users, Search, ChevronDown, X, Smartphone, Download, BarChart3, Database } from 'lucide-react';
import { fetchSetting, updateSetting, uploadAsset } from '../../lib/api/settings';
import { createNotification, fetchAllUsers, fetchMyNotifications, deleteNotification } from '../../lib/api/notifications';
import { appConfig } from '../../config/appConfig';
import { Toast } from '../../components/ui/Toast';
import StoreSettings from './StoreSettings';
import { pb } from '../../lib/pocketbase';

const Settings = () => {
    const [activeTab, setActiveTab] = useState('website');

    // Website Settings State
    const [landingPageConfig, setLandingPageConfig] = useState({
        type: appConfig.landingPageType || 'college', // 'product' | 'college'
        home: true,
        features: true,
        pricing: true,
        modules: true,
        partners: true,
        faq: true
    });
    const [siteIdentity, setSiteIdentity] = useState({
        systemName: 'Evamatrix',
        primaryColor: '#4f46e5',
        logoUrl: ''
    });
    const [heroContent, setHeroContent] = useState({
        title: 'الحل المتكامل لإدارة الجامعات والمعاهد بذكاء',
        description: 'منصة واحدة تجمع بين الشؤون الأكاديمية، أعمال الكنترول، معايير الجودة، وإدارة الموارد البشرية. صُممت لتسهيل العملية التعليمية بدقة وكفاءة عالية.',
        badgeText: 'نظام إدارة المؤسسات التعليمية V 2.0',
        heroImage: ''
    });
    const [featuresImages, setFeaturesImages] = useState({
        attendance: '',
        reports: '',
        quality: '',
        schedules: '',
        administration: '',
        courseFiles: ''
    });
    const [dashboardImages, setDashboardImages] = useState({
        overview: '',
        users: '',
        attendance: '',
        analytics: '',
        course: '',
        surveys: '',
        schedule: '',
        control: '',
        quality: ''
    });
    const [featuresLabels, setFeaturesLabels] = useState({
        attendance: 'حضور وغياب متقدم',
        reports: 'تقارير وإحصائيات',
        quality: 'الجودة والاعتماد',
        schedules: 'الجداول الدراسية الذكية',
        administration: 'شؤون الطلاب والعاملين',
        courseFiles: 'ملف المقرر الإلكتروني'
    });
    const [featuresDescriptions, setFeaturesDescriptions] = useState({
        attendance: 'نظام متكامل لإنشاء استبيانات تقييم الأداء والمقررات، مع تحليل فوري للنتائج وعرضها في رسوم بيانية تفاعلية.',
        reports: 'إدارة كاملة للامتحانات، رصد الدرجات، طباعة الشيتات، وحساب التقديرات بدقة متناهية مع دعم لقواعد الرأفة والرفع التلقائي.',
        quality: 'وحدة مخصصة لإدارة ملفات الجودة متابعة مؤشرات الأداء (KPIs)، وإعداد تقارير الاعتماد الأكاديمي وفقاً للمعايير القياسية.',
        schedules: 'إنشاء الجداول الدراسية وتوزيع القاعات والمحاضرين تلقائياً مع مراعاة عدم التعارض، وإتاحتها للطلاب والمحاضرين.',
        administration: 'قاعدة بيانات شاملة للطلاب، أعضاء هيئة التدريس، والموظفين، مع ملفات إلكترونية وأرشيف كامل للمستندات.',
        courseFiles: 'إدارة توصيف المقررات، المحتوى العلمي، وربطها بنواتج التعلم المستهدفة (ILOs) لتحقيق متطلبات الجودة.'
    });
    const [controlSection, setControlSection] = useState({
        title: 'حلول متخصصة لأعمال الكنترول والجودة',
        description: 'ندرك أن الكنترول هو العصب الرئيسي لأي مؤسسة تعليمية، لذلك قمنا بتطوير وحدة خاصة تضمن السرية التامة والدقة في رصد الدرجات وإخراج النتائج.',
        points: [
            { title: 'سرية وأمان البيانات', desc: 'نظام صلاحيات دقيق يضمن وصول الأشخاص المصرح لهم فقط لبيانات الكنترول.' },
            { title: 'تقارير الجودة التلقائية', desc: 'استخراج تقارير احصائية عن نسب النجاح والرسوب وتوزيع التقديرات بضغطة زر.' },
            { title: 'التوافق مع المعايير', desc: 'النظام مبني ليتوافق تماماً مع متطلبات الهيئة القومية لضمان جودة التعليم والاعتماد.' }
        ]
    });

    // App Settings State
    const [appSettings, setAppSettings] = useState({
        phone: '',
        whatsapp: '',
        email: '',
        facebook: '',
        instagram: '',
        linkedin: '',
        icon_name: 'headset'
    });
    const [pricingPlans, setPricingPlans] = useState([
        {
            id: 1,
            title: 'الباقة الأساسية',
            price: '9,999',
            originalPrice: '',
            period: 'سنوياً',
            color: 'gray',
            popular: false,
            features: [
                'إدارة الطلاب والمستخدمين',
                'نظام الحضور والغياب',
                'إنشاء الجداول الدراسية',
                'تقارير أساسية',
                'دعم فني عبر البريد'
            ]
        },
        {
            id: 2,
            title: 'الباقة الاحترافية',
            price: '19,999',
            originalPrice: '',
            period: 'سنوياً',
            color: 'indigo',
            popular: true,
            features: [
                'جميع مميزات الباقة الأساسية',
                'نظام الكنترول المتقدم',
                'الاستبيانات والتحليلات',
                'ملف المقرر الإلكتروني',
                'تقارير متقدمة',
                'دعم فني على مدار الساعة'
            ]
        },
        {
            id: 3,
            title: 'الباقة الشاملة',
            price: '34,999',
            originalPrice: '',
            period: 'سنوياً',
            color: 'purple',
            popular: false,
            features: [
                'جميع مميزات الباقة الاحترافية',
                'الجودة والاعتماد الأكاديمي',
                'تفعيل الأجهزة المتعددة',
                'التخصيص الكامل للنظام',
                'تدريب شامل للفريق',
                'مدير حساب مخصص'
            ]

        }
    ]);
    const [partners, setPartners] = useState([]);
    const [faqList, setFaqList] = useState([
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
        }
    ]);
    const [featureImageFiles, setFeatureImageFiles] = useState({});
    const [uploadingDashboard, setUploadingDashboard] = useState(null);
    const [uploadingPartner, setUploadingPartner] = useState(false);
    const [logoFile, setLogoFile] = useState(null);
    const [heroImageFile, setHeroImageFile] = useState(null);
    const [loadingSettings, setLoadingSettings] = useState(false);
    const [savingSettings, setSavingSettings] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);
    const [uploadingFeature, setUploadingFeature] = useState(null);
    const [footerLinks, setFooterLinks] = useState({
        facebook: 'https://www.facebook.com/ahmed.ibrahim.338813/',
        whatsapp: '',
        linkedin: '',
        instagram: ''
    });

    // Notifications State
    const [notificationType, setNotificationType] = useState('general'); // 'general' | 'personal'
    const [notificationTitle, setNotificationTitle] = useState('');
    const [notificationMessage, setNotificationMessage] = useState('');
    const [selectedUser, setSelectedUser] = useState('');
    const [expirationDate, setExpirationDate] = useState('');
    const [allUsers, setAllUsers] = useState([]);
    const [sentNotifications, setSentNotifications] = useState([]);
    const [sendingNotification, setSendingNotification] = useState(false);
    const [loadingNotifications, setLoadingNotifications] = useState(false);

    // Searchable Dropdown State
    const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
    const [userSearchTerm, setUserSearchTerm] = useState('');
    const [toast, setToast] = useState(null);

    // Usage Stats State
    const [usageStats, setUsageStats] = useState(null);
    const [lecturersStats, setLecturersStats] = useState([]);
    const [loadingUsage, setLoadingUsage] = useState(false);

    const loadUsageStats = async () => {
        setLoadingUsage(true);
        try {
            // Load general stats using PocketBase collections
            const [courses, students, profiles, attendanceRecords] = await Promise.all([
                pb.collection('courses').getFullList({ fields: 'id' }),
                pb.collection('students').getFullList({ fields: 'id' }),
                pb.collection('profiles').getFullList({ fields: 'id' }),
                pb.collection('attendance_records').getFullList({ fields: 'id' })
            ]);

            setUsageStats({
                courses_count: courses.length,
                students_count: students.length,
                lecturers_count: profiles.length,
                attendance_records_count: attendanceRecords.length,
                database_size_mb: 0, // Not available directly from PocketBase
                usage_percentage: 0
            });

            // Load lecturers stats
            const allProfiles = await pb.collection('profiles').getFullList({
                fields: 'id,full_name,email'
            });

            const lecturerStatsData = await Promise.all(
                allProfiles.map(async (profile) => {
                    const userCourses = await pb.collection('courses').getFullList({
                        filter: `user_id = "${profile.id}"`,
                        fields: 'id'
                    });
                    return {
                        lecturer_name: profile.full_name || profile.email,
                        courses_count: userCourses.length
                    };
                })
            );
            setLecturersStats(lecturerStatsData);
        } catch (err) {
            console.error('Failed to load usage stats:', err);
        } finally {
            setLoadingUsage(false);
        }
    };

    // Load usage stats when tab changes to 'usage'
    useEffect(() => {
        if (activeTab === 'usage') {
            loadUsageStats();
        }
    }, [activeTab]);

    const showToast = (message, type = 'success') => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 3000);
    };

    // Fetch settings on mount
    useEffect(() => {
        const loadSettings = async () => {
            setLoadingSettings(true);
            const config = await fetchSetting('landing_page_config');
            if (config) {
                setLandingPageConfig(prev => ({ ...prev, ...config }));
            }

            const identity = await fetchSetting('site_identity');
            if (identity) setSiteIdentity(prev => ({ ...prev, ...identity }));

            const hero = await fetchSetting('hero_content');
            if (hero) setHeroContent(prev => ({ ...prev, ...hero }));

            const featImg = await fetchSetting('features_images');
            if (featImg) setFeaturesImages(prev => ({ ...prev, ...featImg }));

            const featLabels = await fetchSetting('features_labels');
            if (featLabels) setFeaturesLabels(prev => ({ ...prev, ...featLabels }));

            const featDescs = await fetchSetting('features_descriptions');
            if (featDescs) setFeaturesDescriptions(prev => ({ ...prev, ...featDescs }));

            const ctrlSection = await fetchSetting('control_section');
            if (ctrlSection) setControlSection(prev => ({ ...prev, ...ctrlSection }));

            const pricing = await fetchSetting('pricing_plans');
            if (pricing) setPricingPlans(pricing);

            const partnersList = await fetchSetting('partners');
            if (partnersList) setPartners(partnersList);

            const faqs = await fetchSetting('faq_list');
            if (faqs) setFaqList(faqs);

            const dashImg = await fetchSetting('dashboard_preview_images');
            if (dashImg) setDashboardImages(prev => ({ ...prev, ...dashImg }));

            const fLinks = await fetchSetting('footer_links');
            if (fLinks) setFooterLinks(prev => ({ ...prev, ...fLinks }));

            const supportSettings = await fetchSetting('support_settings');
            if (supportSettings) {
                setAppSettings(prev => ({
                    ...prev,
                    ...supportSettings,
                    icon_name: supportSettings.icon_name || 'headset'
                }));
            }

            setLoadingSettings(false);
        };
        loadSettings();
    }, []);

    const handleLandingConfigChange = (key) => {
        setLandingPageConfig(prev => ({
            ...prev,
            [key]: !prev[key]
        }));
    };

    const handlePartnerImageUpload = async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        setUploadingPartner(true);
        try {
            const fileName = `partner_${Date.now()}_${file.name.replace(/[^a-zA-Z0-9.]/g, '')}`;
            const imageUrl = await uploadAsset(file, fileName);
            setPartners(prev => [...prev, imageUrl]);
        } catch (error) {
            console.error('Error uploading partner logo:', error);
            showToast('فشل رفع الشعار', 'error');
        } finally {
            setUploadingPartner(false);
        }
    };

    const handleFeatureImageUpload = async (featureId, file) => {
        if (!file) return;
        setUploadingFeature(featureId);
        try {
            const fileName = `feature_${featureId}_${Date.now()}.${file.name.split('.').pop()}`;
            const imageUrl = await uploadAsset(file, fileName);
            setFeaturesImages(prev => ({ ...prev, [featureId]: imageUrl }));
            setFeatureImageFiles(prev => ({ ...prev, [featureId]: null }));
        } catch (error) {
            console.error('Error uploading feature image:', error);
            showToast('فشل رفع الصورة', 'error');
        } finally {
            setUploadingFeature(null);
        }
    };

    const handleDashboardImageUpload = async (tabId, file) => {
        if (!file) return;
        setUploadingDashboard(tabId);
        try {
            const fileName = `dashboard_${tabId}_${Date.now()}.${file.name.split('.').pop()}`;
            const imageUrl = await uploadAsset(file, fileName);
            setDashboardImages(prev => ({ ...prev, [tabId]: imageUrl }));
        } catch (error) {
            console.error('Error uploading dashboard image:', error);
            showToast('فشل رفع صورة الداشبورد', 'error');
        } finally {
            setUploadingDashboard(null);
        }
    };

    const handleSaveWebsiteSettings = async () => {
        setSavingSettings(true);
        setSaveSuccess(false);
        try {
            // Upload assets if new files are selected
            let newLogoUrl = siteIdentity.logoUrl;
            if (logoFile) {
                const url = await uploadAsset(logoFile, 'site-logo');
                if (url) newLogoUrl = url;
            }

            let newHeroImageUrl = heroContent.heroImage;
            if (heroImageFile) {
                const url = await uploadAsset(heroImageFile, 'hero-image');
                if (url) newHeroImageUrl = url;
            }

            // Update state with new URLs
            const updatedIdentity = { ...siteIdentity, logoUrl: newLogoUrl };
            const updatedHero = { ...heroContent, heroImage: newHeroImageUrl };

            await Promise.all([
                updateSetting('landing_page_config', landingPageConfig),
                updateSetting('site_identity', updatedIdentity),
                updateSetting('hero_content', updatedHero),
                updateSetting('features_images', featuresImages),
                updateSetting('features_labels', featuresLabels),
                updateSetting('features_descriptions', featuresDescriptions),
                updateSetting('control_section', controlSection),
                updateSetting('pricing_plans', pricingPlans),
                updateSetting('partners', partners),
                updateSetting('faq_list', faqList),
                updateSetting('dashboard_preview_images', dashboardImages),
                updateSetting('footer_links', footerLinks),
                updateSetting('support_settings', appSettings)
            ]);

            setSiteIdentity(updatedIdentity);
            setHeroContent(updatedHero);
            setLogoFile(null);
            setHeroImageFile(null);

            setSaveSuccess(true);
            setTimeout(() => setSaveSuccess(false), 3000);
        } catch (error) {
            console.error('Failed to save settings:', error);
            showToast('فشل حفظ الإعدادات', 'error');
        } finally {
            setSavingSettings(false);
        }
    };

    const handleSaveAppSettings = async () => {
        setSavingSettings(true);
        try {
            console.log('Saving App Settings:', appSettings);
            await updateSetting('support_settings', appSettings);
            showToast('تم حفظ إعدادات التطبيق بنجاح', 'success');
        } catch (error) {
            console.error('Failed to save app settings:', error);
            showToast('فشل حفظ إعدادات التطبيق', 'error');
        } finally {
            setSavingSettings(false);
        }
    };

    // Load users and notifications when notifications tab is active
    useEffect(() => {
        if (activeTab === 'notifications') {
            loadNotificationsData();
        }
    }, [activeTab]);

    const loadNotificationsData = async () => {
        setLoadingNotifications(true);
        try {
            const [users, notifications] = await Promise.all([
                fetchAllUsers(),
                fetchMyNotifications()
            ]);
            setAllUsers(users || []);
            setSentNotifications(notifications || []);
        } catch (error) {
            console.error('Failed to load notifications data:', error);
        } finally {
            setLoadingNotifications(false);
        }
    };

    const handleSendNotification = async () => {
        if (!notificationTitle.trim() || !notificationMessage.trim()) {
            showToast('الرجاء إدخال العنوان والرسالة', 'error');
            return;
        }

        if (notificationType === 'personal' && !selectedUser) {
            showToast('الرجاء اختيار المستخدم المستهدف', 'error');
            return;
        }

        setSendingNotification(true);
        try {
            await createNotification({
                title: notificationTitle,
                message: notificationMessage,
                type: notificationType === 'general' ? 'update' : 'personal',
                targetUserId: notificationType === 'personal' ? selectedUser : null,
                expiresAt: expirationDate || null
            });

            setNotificationTitle('');
            setNotificationMessage('');
            setSelectedUser('');
            setExpirationDate('');

            await loadNotificationsData();

            showToast('تم إرسال الإشعار بنجاح!', 'success');
        } catch (error) {
            console.error('Failed to send notification:', error);
            showToast('فشل إرسال الإشعار. حاول مرة أخرى.', 'error');
        } finally {
            setSendingNotification(false);
        }
    };

    const handleDeleteNotification = async (notificationId) => {
        if (!confirm('هل تريد حذف هذا الإشعار؟')) return;

        try {
            await deleteNotification(notificationId);
            await loadNotificationsData();
        } catch (error) {
            console.error('Failed to delete notification:', error);
            alert('فشل حذف الإشعار.');
        }
    };



    const tabs = [
        { id: 'website', label: 'إعداد الموقع', icon: Globe },
        { id: 'app', label: 'إعدادات التطبيق', icon: Smartphone },
        { id: 'store', label: 'إعدادات المتجر', icon: Download },
        { id: 'usage', label: 'إحصائيات الاستخدام', icon: BarChart3 },
        { id: 'security', label: 'إعدادات الأمان', icon: Lock },
        { id: 'notifications', label: 'إرسال إشعار', icon: Bell }
    ];

    return (
        <div className="p-6 max-w-6xl mx-auto">
            {/* Header */}
            <div className="mb-6">
                <h1 className="text-2xl font-bold text-slate-800 flex items-center gap-2">
                    <SettingsIcon className="w-6 h-6 text-indigo-600" />
                    الإعدادات
                </h1>
                <p className="text-slate-500 mt-1">إدارة إعدادات النظام</p>
            </div>

            {/* Tabs Navigation */}
            <div className="border-b border-slate-200 mb-6">
                <div className="flex gap-1">
                    {tabs.map((tab) => {
                        const Icon = tab.icon;
                        return (
                            <button
                                key={tab.id}
                                onClick={() => setActiveTab(tab.id)}
                                className={`
                                    flex items-center gap-2 px-6 py-3 text-sm font-medium transition-colors relative
                                    ${activeTab === tab.id
                                        ? 'text-indigo-600 border-b-2 border-indigo-600'
                                        : 'text-slate-600 hover:text-slate-800'
                                    }
                                `}
                            >
                                <Icon className="w-4 h-4" />
                                {tab.label}
                            </button>
                        );
                    })}
                </div>
            </div>

            {/* Tab Content */}
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 p-6">
                {activeTab === 'courses' && (
                    <div>
                        <h2 className="text-lg font-bold text-slate-800 mb-4">إعداد المقررات</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">
                                    عدد الأسابيع الافتراضي
                                </label>
                                <input
                                    type="number"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                    placeholder="14"
                                    defaultValue="14"
                                />
                                <p className="text-xs text-slate-500 mt-1">عدد الأسابيع الدراسية في الفصل</p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">
                                    نسبة الغياب المسموح بها
                                </label>
                                <input
                                    type="number"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                    placeholder="25"
                                    defaultValue="25"
                                />
                                <p className="text-xs text-slate-500 mt-1">النسبة المئوية للغياب المسموح بها</p>
                            </div>

                            <div>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="w-4 h-4 text-indigo-600 border-gray-300 rounded"
                                        defaultChecked
                                    />
                                    <span className="text-sm font-medium text-slate-700">
                                        السماح بإنشاء مقررات جديدة للمستخدمين
                                    </span>
                                </label>
                            </div>

                            <div>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="w-4 h-4 text-indigo-600 border-gray-300 rounded"
                                        defaultChecked
                                    />
                                    <span className="text-sm font-medium text-slate-700">
                                        تفعيل الإشعارات التلقائية للطلاب المعرضين للخطر
                                    </span>
                                </label>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'app' && (
                    <div className="space-y-8">
                        {/* App Support Settings */}
                        <section className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                            <h2 className="text-xl font-bold text-slate-800 mb-6 flex items-center gap-2">
                                <Smartphone className="w-5 h-5 text-indigo-600" />
                                إعدادات تطبيق الهاتف
                            </h2>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">أيقونة الدعم العائم</label>
                                    <div className="relative">
                                        <select
                                            value={appSettings.icon_name}
                                            onChange={(e) => setAppSettings({ ...appSettings, icon_name: e.target.value })}
                                            className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent appearance-none bg-white text-right"
                                            style={{ direction: 'ltr' }}
                                        >
                                            <option value="headset">Headset (سماعة - افتراضي)</option>
                                            <option value="chatbubbles">Chat Bubbles (محادثة)</option>
                                            <option value="call">Call (هاتف)</option>
                                            <option value="mail">Mail (بريد)</option>
                                            <option value="people">People (أشخاص)</option>
                                            <option value="help-buoy">Life Ring (طوق نجاة)</option>
                                            <option value="information-circle">Information (معلومات)</option>
                                        </select>
                                        <ChevronDown className="absolute left-3 top-3 w-4 h-4 text-slate-400 pointer-events-none" />
                                    </div>
                                    <p className="text-xs text-slate-500 mt-1">اختر الأيقونة التي ستظهر للطلاب والمحاضرين في التطبيق.</p>
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">رقم الهاتف للدعم</label>
                                    <input
                                        type="text"
                                        value={appSettings.phone}
                                        onChange={(e) => setAppSettings({ ...appSettings, phone: e.target.value })}
                                        placeholder="+201xxxxxxxxx"
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-left"
                                        style={{ direction: 'ltr' }}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">رقم الواتساب</label>
                                    <input
                                        type="text"
                                        value={appSettings.whatsapp}
                                        onChange={(e) => setAppSettings({ ...appSettings, whatsapp: e.target.value })}
                                        placeholder="+201xxxxxxxxx"
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-left"
                                        style={{ direction: 'ltr' }}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">البريد الإلكتروني للدعم</label>
                                    <input
                                        type="email"
                                        value={appSettings.email}
                                        onChange={(e) => setAppSettings({ ...appSettings, email: e.target.value })}
                                        placeholder="support@example.com"
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-left"
                                        style={{ direction: 'ltr' }}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">رابط فيسبوك</label>
                                    <input
                                        type="url"
                                        value={appSettings.facebook}
                                        onChange={(e) => setAppSettings({ ...appSettings, facebook: e.target.value })}
                                        placeholder="https://facebook.com/..."
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-left"
                                        style={{ direction: 'ltr' }}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">رابط انستجرام</label>
                                    <input
                                        type="url"
                                        value={appSettings.instagram}
                                        onChange={(e) => setAppSettings({ ...appSettings, instagram: e.target.value })}
                                        placeholder="https://instagram.com/..."
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-left"
                                        style={{ direction: 'ltr' }}
                                    />
                                </div>

                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">رابط لينكد إن</label>
                                    <input
                                        type="url"
                                        value={appSettings.linkedin}
                                        onChange={(e) => setAppSettings({ ...appSettings, linkedin: e.target.value })}
                                        placeholder="https://linkedin.com/in/..."
                                        className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent text-left"
                                        style={{ direction: 'ltr' }}
                                    />
                                </div>
                            </div>
                        </section>

                        {/* Save Action */}
                        <div className="flex justify-end pt-4 border-t border-slate-200">
                            <button
                                onClick={handleSaveAppSettings}
                                disabled={savingSettings}
                                className="flex items-center gap-2 px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 disabled:opacity-50 transition-colors"
                            >
                                {savingSettings ? (
                                    <>
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        جاري الحفظ...
                                    </>
                                ) : (
                                    <>
                                        <Check className="w-4 h-4" />
                                        حفظ التغييرات
                                    </>
                                )}
                            </button>
                        </div>
                    </div>
                )}

                {activeTab === 'store' && (
                    <StoreSettings showToast={showToast} />
                )}

                {activeTab === 'pdf' && (
                    <div>
                        <h2 className="text-lg font-bold text-slate-800 mb-4">إعداد الـ PDF</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">
                                    اسم الجامعة
                                </label>
                                <input
                                    type="text"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                    placeholder="جامعة..."
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">
                                    اسم الكلية
                                </label>
                                <input
                                    type="text"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                    placeholder="كلية..."
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">
                                    شعار الجامعة
                                </label>
                                <input
                                    type="file"
                                    accept="image/*"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                />
                                <p className="text-xs text-slate-500 mt-1">يُستخدم في تقارير PDF</p>
                            </div>

                            <div>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="w-4 h-4 text-indigo-600 border-gray-300 rounded"
                                        defaultChecked
                                    />
                                    <span className="text-sm font-medium text-slate-700">
                                        إضافة ترويسة في التقارير
                                    </span>
                                </label>
                            </div>

                            <div>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="w-4 h-4 text-indigo-600 border-gray-300 rounded"
                                        defaultChecked
                                    />
                                    <span className="text-sm font-medium text-slate-700">
                                        إضافة تذييل في التقارير
                                    </span>
                                </label>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">
                                    حجم الخط
                                </label>
                                <select className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent">
                                    <option value="small">صغير</option>
                                    <option value="medium" selected>متوسط</option>
                                    <option value="large">كبير</option>
                                </select>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'permissions' && (
                    <div>
                        <h2 className="text-lg font-bold text-slate-800 mb-4">إعداد الصلاحيات</h2>
                        <div className="space-y-4">
                            <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                                <p className="text-sm text-blue-800">
                                    <strong>ملاحظة:</strong> يمكنك تعديل الصلاحيات من صفحة المستخدمين.
                                    هذه الصفحة لإعدادات الصلاحيات الافتراضية فقط.
                                </p>
                            </div>

                            <div>
                                <h3 className="text-sm font-bold text-slate-700 mb-3">
                                    الصلاحيات الافتراضية للمدرس
                                </h3>
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="w-4 h-4 text-indigo-600 border-gray-300 rounded"
                                            defaultChecked
                                        />
                                        <span className="text-sm text-slate-700">حضور وغياب</span>
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="w-4 h-4 text-indigo-600 border-gray-300 rounded"
                                            defaultChecked
                                        />
                                        <span className="text-sm text-slate-700">التحليلات</span>
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="w-4 h-4 text-indigo-600 border-gray-300 rounded"
                                            defaultChecked
                                        />
                                        <span className="text-sm text-slate-700">ملف المقرر</span>
                                    </label>
                                </div>
                            </div>

                            <div>
                                <h3 className="text-sm font-bold text-slate-700 mb-3">
                                    الصلاحيات الافتراضية للمعيد
                                </h3>
                                <div className="space-y-2">
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="w-4 h-4 text-indigo-600 border-gray-300 rounded"
                                            defaultChecked
                                        />
                                        <span className="text-sm text-slate-700">حضور وغياب</span>
                                    </label>
                                    <label className="flex items-center gap-2 cursor-pointer">
                                        <input
                                            type="checkbox"
                                            className="w-4 h-4 text-indigo-600 border-gray-300 rounded"
                                            defaultChecked
                                        />
                                        <span className="text-sm text-slate-700">التحليلات</span>
                                    </label>
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'website' && (
                    <div>
                        <h2 className="text-lg font-bold text-slate-800 mb-4">إعداد الموقع</h2>

                        {loadingSettings ? (
                            <div className="flex items-center justify-center p-12 text-slate-500">
                                <Loader2 className="w-8 h-8 animate-spin mb-2" />
                                <span className="mr-3">جاري تحميل الإعدادات...</span>
                            </div>
                        ) : (
                            <div className="space-y-6">
                                {/* Visibility Settings */}
                                <div>
                                    <h3 className="text-md font-bold text-slate-700 mb-3 border-b pb-2">ظهور أقسام الصفحة الرئيسية</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <label className="flex items-center justify-between p-3 border rounded-lg hover:bg-slate-50 cursor-pointer">
                                            <span className="text-sm font-medium text-slate-700">قسم "المميزات"</span>
                                            <input
                                                type="checkbox"
                                                className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500"
                                                checked={landingPageConfig.features}
                                                onChange={() => handleLandingConfigChange('features')}
                                            />
                                        </label>
                                        <label className="flex items-center justify-between p-3 border rounded-lg hover:bg-slate-50 cursor-pointer">
                                            <span className="text-sm font-medium text-slate-700">قسم "باقات الأسعار"</span>
                                            <input
                                                type="checkbox"
                                                className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500"
                                                checked={landingPageConfig.pricing}
                                                onChange={() => handleLandingConfigChange('pricing')}
                                            />
                                        </label>
                                        <label className="flex items-center justify-between p-3 border rounded-lg hover:bg-slate-50 cursor-pointer">
                                            <span className="text-sm font-medium text-slate-700">قسم "الوحدات"</span>
                                            <input
                                                type="checkbox"
                                                className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500"
                                                checked={landingPageConfig.modules}
                                                onChange={() => handleLandingConfigChange('modules')}
                                            />
                                        </label>
                                        <label className="flex items-center justify-between p-3 border rounded-lg hover:bg-slate-50 cursor-pointer">
                                            <span className="text-sm font-medium text-slate-700">قسم "شركاؤنا"</span>
                                            <input
                                                type="checkbox"
                                                className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500"
                                                checked={landingPageConfig.partners}
                                                onChange={() => handleLandingConfigChange('partners')}
                                            />
                                        </label>
                                        <label className="flex items-center justify-between p-3 border rounded-lg hover:bg-slate-50 cursor-pointer">
                                            <span className="text-sm font-medium text-slate-700">قسم "الأسئلة الشائعة"</span>
                                            <input
                                                type="checkbox"
                                                className="w-5 h-5 text-indigo-600 rounded focus:ring-indigo-500"
                                                checked={landingPageConfig.faq}
                                                onChange={() => handleLandingConfigChange('faq')}
                                            />
                                        </label>
                                    </div>
                                </div>

                                {/* Landing Page Type Selection */}
                                <div>
                                    <h3 className="text-md font-bold text-slate-700 mb-3 border-b pb-2">نوع الصفحة الرئيسية</h3>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div
                                            onClick={() => setLandingPageConfig(prev => ({ ...prev, type: 'college' }))}
                                            className={`cursor-pointer border rounded-lg p-4 flex items-center justify-between transition-all ${landingPageConfig.type === 'college' ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-200' : 'hover:bg-slate-50'}`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${landingPageConfig.type === 'college' ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-100 text-slate-500'}`}>
                                                    <Globe size={20} />
                                                </div>
                                                <div>
                                                    <h4 className="font-bold text-slate-800">صفحة الكلية الرسمية</h4>
                                                    <p className="text-xs text-slate-500">تعرض هوية الكلية وزر الدخول المباشر</p>
                                                </div>
                                            </div>
                                            {landingPageConfig.type === 'college' && <Check className="text-indigo-600" size={20} />}
                                        </div>

                                        <div
                                            onClick={() => setLandingPageConfig(prev => ({ ...prev, type: 'product' }))}
                                            className={`cursor-pointer border rounded-lg p-4 flex items-center justify-between transition-all ${landingPageConfig.type === 'product' ? 'bg-indigo-50 border-indigo-500 ring-2 ring-indigo-200' : 'hover:bg-slate-50'}`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={`w-10 h-10 rounded-full flex items-center justify-center ${landingPageConfig.type === 'product' ? 'bg-indigo-100 text-indigo-600' : 'bg-slate-100 text-slate-500'}`}>
                                                    <div className="font-bold text-lg">E</div>
                                                </div>
                                                <div>
                                                    <h4 className="font-bold text-slate-800">صفحة المنتج (Evamatrix)</h4>
                                                    <p className="text-xs text-slate-500">الصفحة التسويقية للنظام ومميزاته</p>
                                                </div>
                                            </div>
                                            {landingPageConfig.type === 'product' && <Check className="text-indigo-600" size={20} />}
                                        </div>
                                    </div>
                                </div>

                                {/* General Settings */}
                                <div>
                                    <h3 className="text-md font-bold text-slate-700 mb-3 border-b pb-2">الهوية والمظهر</h3>
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                                اسم النظام
                                            </label>
                                            <input
                                                type="text"
                                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                                value={siteIdentity.systemName}
                                                onChange={(e) => setSiteIdentity({ ...siteIdentity, systemName: e.target.value })}
                                                placeholder="Evamatrix"
                                            />
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                                شعار النظام
                                            </label>
                                            <div className="flex items-center gap-4">
                                                {/* Preview */}
                                                {(logoFile || siteIdentity.logoUrl) && (
                                                    <div className="w-16 h-16 border rounded-lg overflow-hidden bg-slate-50 flex items-center justify-center p-2">
                                                        <img
                                                            src={logoFile ? URL.createObjectURL(logoFile) : siteIdentity.logoUrl}
                                                            alt="Logo"
                                                            className="max-w-full max-h-full object-contain"
                                                        />
                                                    </div>
                                                )}
                                                <div className="flex-1">
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                                                        onChange={(e) => setLogoFile(e.target.files[0])}
                                                    />
                                                </div>
                                                {(logoFile || siteIdentity.logoUrl) && (
                                                    <button
                                                        onClick={() => {
                                                            setLogoFile(null);
                                                            setSiteIdentity({ ...siteIdentity, logoUrl: '' });
                                                        }}
                                                        className="px-3 py-2 bg-red-500 text-white text-sm font-medium rounded-lg hover:bg-red-600 transition-colors"
                                                        title="حذف الشعار"
                                                    >
                                                        حذف
                                                    </button>
                                                )}
                                            </div>
                                            <p className="text-xs text-slate-500 mt-1">يفضل صورة شفافة PNG</p>
                                        </div>

                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                                اللون الأساسي
                                            </label>
                                            <div className="flex items-center gap-3">
                                                <input
                                                    type="color"
                                                    className="w-16 h-10 rounded cursor-pointer border border-slate-200"
                                                    value={siteIdentity.primaryColor}
                                                    onChange={(e) => setSiteIdentity({ ...siteIdentity, primaryColor: e.target.value })}
                                                />
                                                <span className="text-sm font-mono text-slate-600 bg-slate-100 px-2 py-1 rounded">{siteIdentity.primaryColor}</span>
                                            </div>
                                        </div>

                                        <div>
                                            <label className="flex items-center gap-2 cursor-pointer">
                                                <input
                                                    type="checkbox"
                                                    className="w-4 h-4 text-indigo-600 border-gray-300 rounded"
                                                    defaultChecked
                                                />
                                                <span className="text-sm font-medium text-slate-700">
                                                    وضع الصيانة
                                                </span>
                                            </label>
                                        </div>
                                    </div>
                                </div>

                                {/* Hero Content Settings */}
                                <div>
                                    <h3 className="text-md font-bold text-slate-700 mb-3 border-b pb-2">محتوى الواجهة الرئيسية</h3>
                                    <div className="space-y-4">
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                                نص الشارة (Badge)
                                            </label>
                                            <input
                                                type="text"
                                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                                value={heroContent.badgeText}
                                                onChange={(e) => setHeroContent({ ...heroContent, badgeText: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                                العنوان الرئيسي
                                            </label>
                                            <input
                                                type="text"
                                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                                value={heroContent.title}
                                                onChange={(e) => setHeroContent({ ...heroContent, title: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                                الوصف
                                            </label>
                                            <textarea
                                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                                rows="3"
                                                value={heroContent.description}
                                                onChange={(e) => setHeroContent({ ...heroContent, description: e.target.value })}
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-sm font-medium text-slate-700 mb-2">
                                                صورة الواجهة (Hero Image)
                                            </label>
                                            <div className="flex items-center gap-4">
                                                {(heroImageFile || heroContent.heroImage) && (
                                                    <div className="w-24 h-16 border rounded-lg overflow-hidden bg-slate-50 flex items-center justify-center">
                                                        <img
                                                            src={heroImageFile ? URL.createObjectURL(heroImageFile) : heroContent.heroImage}
                                                            alt="Hero"
                                                            className="w-full h-full object-cover"
                                                        />
                                                    </div>
                                                )}
                                                <div className="flex-1">
                                                    <input
                                                        type="file"
                                                        accept="image/*"
                                                        className="block w-full text-sm text-slate-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                                                        onChange={(e) => setHeroImageFile(e.target.files[0])}
                                                    />
                                                </div>
                                                {(heroImageFile || heroContent.heroImage) && (
                                                    <button
                                                        onClick={() => {
                                                            setHeroImageFile(null);
                                                            setHeroContent({ ...heroContent, heroImage: '' });
                                                        }}
                                                        className="px-3 py-2 bg-red-500 text-white text-sm font-medium rounded-lg hover:bg-red-600 transition-colors"
                                                        title="حذف صورة الواجهة"
                                                    >
                                                        حذف
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                {/* Feature Images */}
                                <div>
                                    <h3 className="text-md font-bold text-slate-700 mb-3 border-b pb-2">صور المميزات</h3>
                                    <p className="text-sm text-slate-600 mb-4">رفع صور مخصصة لكل ميزة في قسم "المميزات" في الصفحة الرئيسية</p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {[
                                            { id: 'attendance', label: 'حضور وغياب متقدم' },
                                            { id: 'reports', label: 'تقارير وإحصائيات' },
                                            { id: 'quality', label: 'الجودة والاعتماد' },
                                            { id: 'schedules', label: 'الجداول الدراسية' },
                                            { id: 'administration', label: 'شؤون الطلاب' },
                                            { id: 'courseFiles', label: 'ملف المقرر' }
                                        ].map(feature => (
                                            <div key={feature.id} className="border rounded-lg p-4">
                                                {/* Label Text Input */}
                                                <div className="mb-3">
                                                    <label className="block text-xs font-medium text-slate-600 mb-1">
                                                        اسم الميزة
                                                    </label>
                                                    <input
                                                        type="text"
                                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                                        value={featuresLabels[feature.id]}
                                                        onChange={(e) => setFeaturesLabels(prev => ({ ...prev, [feature.id]: e.target.value }))}
                                                        placeholder={feature.label}
                                                    />
                                                </div>

                                                {/* Description Textarea */}
                                                <div className="mb-3">
                                                    <label className="block text-xs font-medium text-slate-600 mb-1">
                                                        وصف الميزة
                                                    </label>
                                                    <textarea
                                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
                                                        value={featuresDescriptions[feature.id]}
                                                        onChange={(e) => setFeaturesDescriptions(prev => ({ ...prev, [feature.id]: e.target.value }))}
                                                        placeholder="أدخل وصف الميزة..."
                                                        rows="3"
                                                    />
                                                </div>

                                                {/* Image Upload Section */}
                                                <div>
                                                    <label className="block text-xs font-medium text-slate-600 mb-2">
                                                        صورة الميزة
                                                    </label>
                                                    <div className="flex items-center gap-3">
                                                        {featuresImages[feature.id] && (
                                                            <div className="w-16 h-16 border rounded-lg overflow-hidden bg-slate-50 flex items-center justify-center flex-shrink-0">
                                                                <img
                                                                    src={featuresImages[feature.id]}
                                                                    alt={featuresLabels[feature.id]}
                                                                    className="w-full h-full object-cover"
                                                                />
                                                            </div>
                                                        )}
                                                        <div className="flex-1">
                                                            <input
                                                                type="file"
                                                                accept="image/*"
                                                                className="block w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                                                                onChange={(e) => {
                                                                    const file = e.target.files[0];
                                                                    if (file) handleFeatureImageUpload(feature.id, file);
                                                                }}
                                                                disabled={uploadingFeature === feature.id}
                                                            />
                                                            {uploadingFeature === feature.id && (
                                                                <div className="flex items-center gap-2 mt-1">
                                                                    <Loader2 className="w-3 h-3 animate-spin text-indigo-600" />
                                                                    <span className="text-xs text-indigo-600">جاري الرفع...</span>
                                                                </div>
                                                            )}
                                                        </div>
                                                        {featuresImages[feature.id] && (
                                                            <button
                                                                onClick={() => setFeaturesImages(prev => ({ ...prev, [feature.id]: '' }))}
                                                                className="px-3 py-2 bg-red-500 text-white text-xs font-medium rounded-lg hover:bg-red-600 transition-colors flex-shrink-0"
                                                                title="حذف الصورة"
                                                            >
                                                                حذف
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Dashboard Preview Images */}
                                <div>
                                    <h3 className="text-md font-bold text-slate-700 mb-3 border-b pb-2">صور عرض الداشبورد</h3>
                                    <p className="text-sm text-slate-600 mb-4">رفع صور توضيحية لكل tab في عرض الداشبورد بالصفحة الرئيسية</p>
                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        {[
                                            { id: 'overview', label: 'نظرة عامة' },
                                            { id: 'users', label: 'المستخدمين' },
                                            { id: 'attendance', label: 'حضور وغياب' },
                                            { id: 'analytics', label: 'التحليلات' },
                                            { id: 'course', label: 'ملف المقرر' },
                                            { id: 'surveys', label: 'تحليل الاستبيانات' },
                                            { id: 'schedule', label: 'إنشاء الجداول' },
                                            { id: 'control', label: 'أعمال الكنترول' },
                                            { id: 'quality', label: 'الجودة والاعتماد' }
                                        ].map(tab => (
                                            <div key={tab.id} className="border rounded-lg p-3">
                                                <label className="block text-sm font-medium text-slate-700 mb-2">
                                                    {tab.label}
                                                </label>
                                                <div className="flex items-center gap-3">
                                                    {dashboardImages[tab.id] && (
                                                        <div className="w-20 h-16 border rounded-lg overflow-hidden bg-slate-50 flex items-center justify-center flex-shrink-0">
                                                            <img
                                                                src={dashboardImages[tab.id]}
                                                                alt={tab.label}
                                                                className="w-full h-full object-cover"
                                                            />
                                                        </div>
                                                    )}
                                                    <div className="flex-1">
                                                        <input
                                                            type="file"
                                                            accept="image/*"
                                                            className="block w-full text-xs text-slate-500 file:mr-2 file:py-1.5 file:px-3 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                                                            onChange={(e) => {
                                                                const file = e.target.files[0];
                                                                if (file) handleDashboardImageUpload(tab.id, file);
                                                            }}
                                                            disabled={uploadingDashboard === tab.id}
                                                        />
                                                        {uploadingDashboard === tab.id && (
                                                            <div className="flex items-center gap-2 mt-1">
                                                                <Loader2 className="w-3 h-3 animate-spin text-indigo-600" />
                                                                <span className="text-xs text-indigo-600">جاري الرفع...</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                    {dashboardImages[tab.id] && (
                                                        <button
                                                            onClick={() => setDashboardImages(prev => ({ ...prev, [tab.id]: '' }))}
                                                            className="px-3 py-2 bg-red-500 text-white text-xs font-medium rounded-lg hover:bg-red-600 transition-colors flex-shrink-0"
                                                            title="حذف الصورة"
                                                        >
                                                            حذف
                                                        </button>
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>

                                {/* Control Section Content */}
                                <div>
                                    <h3 className="text-md font-bold text-slate-700 mb-3 border-b pb-2">قسم الكنترول والجودة</h3>
                                    <p className="text-sm text-slate-600 mb-4">تخصيص محتوى القسم الخاص بأعمال الكنترول والجودة</p>

                                    {/* Title */}
                                    <div className="mb-4">
                                        <label className="block text-sm font-medium text-slate-700 mb-2">
                                            العنوان الرئيسي
                                        </label>
                                        <input
                                            type="text"
                                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                            value={controlSection.title}
                                            onChange={(e) => setControlSection({ ...controlSection, title: e.target.value })}
                                        />
                                    </div>

                                    {/* Description */}
                                    <div className="mb-4">
                                        <label className="block text-sm font-medium text-slate-700 mb-2">
                                            الوصف
                                        </label>
                                        <textarea
                                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
                                            value={controlSection.description}
                                            onChange={(e) => setControlSection({ ...controlSection, description: e.target.value })}
                                            rows="3"
                                        />
                                    </div>

                                    {/* 3 Points */}
                                    <div>
                                        <label className="block text-sm font-medium text-slate-700 mb-3">
                                            النقاط الرئيسية (3 نقاط)
                                        </label>
                                        <div className="space-y-4">
                                            {controlSection.points.map((point, index) => (
                                                <div key={index} className="border rounded-lg p-4 bg-slate-50">
                                                    <div className="mb-2">
                                                        <label className="block text-xs font-medium text-slate-600 mb-1">
                                                            عنوان النقطة {index + 1}
                                                        </label>
                                                        <input
                                                            type="text"
                                                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                                            value={point.title}
                                                            onChange={(e) => {
                                                                const newPoints = [...controlSection.points];
                                                                newPoints[index].title = e.target.value;
                                                                setControlSection({ ...controlSection, points: newPoints });
                                                            }}
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-medium text-slate-600 mb-1">
                                                            وصف النقطة {index + 1}
                                                        </label>
                                                        <textarea
                                                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 focus:border-transparent resize-none"
                                                            value={point.desc}
                                                            onChange={(e) => {
                                                                const newPoints = [...controlSection.points];
                                                                newPoints[index].desc = e.target.value;
                                                                setControlSection({ ...controlSection, points: newPoints });
                                                            }}
                                                            rows="2"
                                                        />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                </div>



                                {/* Pricing Plans Section */}
                                <div>
                                    <h3 className="text-md font-bold text-slate-700 mb-3 border-b pb-2">باقات الأسعار</h3>
                                    <p className="text-sm text-slate-600 mb-4">تخصيص باقات الأسعار والمميزات والعروض</p>

                                    <div className="space-y-6">
                                        {pricingPlans.map((plan, index) => (
                                            <div key={plan.id} className="border rounded-lg p-4 bg-slate-50">
                                                <div className="flex justify-between items-center mb-4">
                                                    <h4 className="font-bold text-slate-800">{plan.title || `باقة ${index + 1}`}</h4>
                                                    <div className="flex items-center gap-2">
                                                        <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                                                            <input
                                                                type="checkbox"
                                                                checked={plan.popular}
                                                                onChange={(e) => {
                                                                    const newPlans = [...pricingPlans];
                                                                    newPlans[index].popular = e.target.checked;
                                                                    setPricingPlans(newPlans);
                                                                }}
                                                                className="rounded text-indigo-600 focus:ring-indigo-500"
                                                            />
                                                            الأكثر شعبية
                                                        </label>
                                                    </div>
                                                </div>

                                                <div className="grid grid-cols-2 gap-4 mb-4">
                                                    <div>
                                                        <label className="block text-xs font-medium text-slate-600 mb-1">اسم الباقة</label>
                                                        <input
                                                            type="text"
                                                            value={plan.title}
                                                            onChange={(e) => {
                                                                const newPlans = [...pricingPlans];
                                                                newPlans[index].title = e.target.value;
                                                                setPricingPlans(newPlans);
                                                            }}
                                                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-medium text-slate-600 mb-1">المدة</label>
                                                        <input
                                                            type="text"
                                                            value={plan.period}
                                                            onChange={(e) => {
                                                                const newPlans = [...pricingPlans];
                                                                newPlans[index].period = e.target.value;
                                                                setPricingPlans(newPlans);
                                                            }}
                                                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-medium text-slate-600 mb-1">السعر الحالي</label>
                                                        <input
                                                            type="text"
                                                            value={plan.price}
                                                            onChange={(e) => {
                                                                const newPlans = [...pricingPlans];
                                                                newPlans[index].price = e.target.value;
                                                                setPricingPlans(newPlans);
                                                            }}
                                                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-medium text-slate-600 mb-1">السعر قبل الخصم (اختياري)</label>
                                                        <input
                                                            type="text"
                                                            value={plan.originalPrice || ''}
                                                            placeholder="اتركه فارغاً إذا لا يوجد خصم"
                                                            onChange={(e) => {
                                                                const newPlans = [...pricingPlans];
                                                                newPlans[index].originalPrice = e.target.value;
                                                                setPricingPlans(newPlans);
                                                            }}
                                                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500"
                                                        />
                                                    </div>
                                                    <div>
                                                        <label className="block text-xs font-medium text-slate-600 mb-1">لون الباقة</label>
                                                        <select
                                                            value={plan.color}
                                                            onChange={(e) => {
                                                                const newPlans = [...pricingPlans];
                                                                newPlans[index].color = e.target.value;
                                                                setPricingPlans(newPlans);
                                                            }}
                                                            className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500"
                                                        >
                                                            <option value="gray">رمادي (Gray)</option>
                                                            <option value="indigo">أزرق نيلي (Indigo)</option>
                                                            <option value="purple">بنفسجي (Purple)</option>
                                                            <option value="blue">أزرق (Blue)</option>
                                                            <option value="green">أخضر (Green)</option>
                                                            <option value="red">أحمر (Red)</option>
                                                        </select>
                                                    </div>
                                                </div>

                                                <div>
                                                    <label className="block text-xs font-medium text-slate-600 mb-1">المميزات (كل ميزة في سطر)</label>
                                                    <textarea
                                                        rows="5"
                                                        value={plan.features.join('\n')}
                                                        onChange={(e) => {
                                                            const newPlans = [...pricingPlans];
                                                            newPlans[index].features = e.target.value.split('\n');
                                                            setPricingPlans(newPlans);
                                                        }}
                                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 resize-none font-mono"
                                                        placeholder="ادخل المميزات هنا..."
                                                    />
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>



                                {/* Partners Section */}
                                <div>
                                    <h3 className="text-md font-bold text-slate-700 mb-3 border-b pb-2">شركاء النجاح</h3>
                                    <p className="text-sm text-slate-600 mb-4">إدارة شعارات شركاء النجاح</p>

                                    <div className="border rounded-lg p-4 bg-slate-50">
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
                                            {partners.map((url, index) => (
                                                <div key={index} className="relative group bg-white p-2 rounded-lg border border-slate-200">
                                                    <div className="h-20 flex items-center justify-center overflow-hidden">
                                                        <img src={url} alt={`Partner ${index + 1}`} className="max-h-full max-w-full object-contain" />
                                                    </div>
                                                    <button
                                                        onClick={() => {
                                                            const newPartners = partners.filter((_, i) => i !== index);
                                                            setPartners(newPartners);
                                                        }}
                                                        className="absolute top-1 right-1 bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                                                        title="حذف"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" viewBox="0 0 20 20" fill="currentColor">
                                                            <path fillRule="evenodd" d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z" clipRule="evenodd" />
                                                        </svg>
                                                    </button>
                                                </div>
                                            ))}

                                            <div className="h-24 border-2 border-dashed border-slate-300 rounded-lg flex flex-col items-center justify-center p-4 cursor-pointer hover:bg-slate-100 transition-colors relative">
                                                {uploadingPartner ? (
                                                    <Loader2 className="w-6 h-6 animate-spin text-indigo-600" />
                                                ) : (
                                                    <>
                                                        <span className="text-2xl text-slate-400 mb-1">+</span>
                                                        <span className="text-xs text-slate-500 font-medium">إضافة شريك</span>
                                                        <input
                                                            type="file"
                                                            accept="image/*"
                                                            onChange={handlePartnerImageUpload}
                                                            className="absolute inset-0 opacity-0 cursor-pointer"
                                                        />
                                                    </>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                </div>




                                {/* FAQ Section */}
                                <div>
                                    <h3 className="text-md font-bold text-slate-700 mb-3 border-b pb-2">الأسئلة الشائعة</h3>
                                    <p className="text-sm text-slate-600 mb-4">إضافة وتعديل الأسئلة الشائعة التي تظهر في الصفحة الرئيسية</p>

                                    <div className="space-y-4">
                                        {faqList.map((faq, index) => (
                                            <div key={index} className="border border-slate-200 rounded-lg p-4 bg-slate-50 relative group">
                                                <button
                                                    onClick={() => {
                                                        const newFaqs = faqList.filter((_, i) => i !== index);
                                                        setFaqList(newFaqs);
                                                    }}
                                                    className="absolute top-2 right-2 text-red-400 hover:text-red-600 opacity-0 group-hover:opacity-100 transition-opacity"
                                                    title="حذف السؤال"
                                                >
                                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                                                        <path fillRule="evenodd" d="M9 2a1 1 0 00-.894.553L7.382 4H4a1 1 0 000 2v10a2 2 0 002 2h8a2 2 0 002-2V6a1 1 0 100-2h-3.382l-.724-1.447A1 1 0 0011 2H9zM7 8a1 1 0 012 0v6a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v6a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                                                    </svg>
                                                </button>

                                                <div className="mb-3">
                                                    <label className="block text-xs font-medium text-slate-500 mb-1">السؤال</label>
                                                    <input
                                                        type="text"
                                                        value={faq.q}
                                                        onChange={(e) => {
                                                            const newFaqs = [...faqList];
                                                            newFaqs[index].q = e.target.value;
                                                            setFaqList(newFaqs);
                                                        }}
                                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-medium text-slate-800"
                                                        placeholder="اكتب السؤال هنا..."
                                                    />
                                                </div>

                                                <div>
                                                    <label className="block text-xs font-medium text-slate-500 mb-1">الإجابة</label>
                                                    <textarea
                                                        value={faq.a}
                                                        onChange={(e) => {
                                                            const newFaqs = [...faqList];
                                                            newFaqs[index].a = e.target.value;
                                                            setFaqList(newFaqs);
                                                        }}
                                                        rows={2}
                                                        className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 resize-none text-slate-600"
                                                        placeholder="اكتب الإجابة هنا..."
                                                    />
                                                </div>
                                            </div>
                                        ))}

                                        <button
                                            onClick={() => setFaqList([...faqList, { q: '', a: '' }])}
                                            className="w-full py-3 border-2 border-dashed border-indigo-200 rounded-lg text-indigo-600 font-medium hover:bg-indigo-50 transition-colors flex items-center justify-center gap-2"
                                        >
                                            <span className="text-xl">+</span>
                                            <span>إضافة سؤال جديد</span>
                                        </button>
                                    </div>
                                </div>

                                {/* Footer Links Section */}
                                <div>
                                    <h3 className="text-md font-bold text-slate-700 mb-3 border-b pb-2">روابط التواصل الاجتماعي (الفوتر)</h3>
                                    <p className="text-sm text-slate-600 mb-4">إضافة روابط حسابات التواصل الاجتماعي التي تظهر في تذييل الموقع</p>

                                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                        <div>
                                            <label className="block text-xs font-medium text-slate-600 mb-1">Facebook</label>
                                            <input
                                                type="text"
                                                value={footerLinks.facebook}
                                                onChange={(e) => setFooterLinks({ ...footerLinks, facebook: e.target.value })}
                                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 dir-ltr"
                                                placeholder="https://facebook.com/..."
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-slate-600 mb-1">WhatsApp</label>
                                            <input
                                                type="text"
                                                value={footerLinks.whatsapp}
                                                onChange={(e) => setFooterLinks({ ...footerLinks, whatsapp: e.target.value })}
                                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 dir-ltr"
                                                placeholder="https://wa.me/..."
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-slate-600 mb-1">LinkedIn</label>
                                            <input
                                                type="text"
                                                value={footerLinks.linkedin}
                                                onChange={(e) => setFooterLinks({ ...footerLinks, linkedin: e.target.value })}
                                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 dir-ltr"
                                                placeholder="https://linkedin.com/in/..."
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-xs font-medium text-slate-600 mb-1">Instagram</label>
                                            <input
                                                type="text"
                                                value={footerLinks.instagram}
                                                onChange={(e) => setFooterLinks({ ...footerLinks, instagram: e.target.value })}
                                                className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-indigo-500 dir-ltr"
                                                placeholder="https://instagram.com/..."
                                            />
                                        </div>
                                    </div>
                                </div>

                                {/* Save Actions */}
                                <div className="flex justify-end pt-4 border-t">
                                    <button
                                        onClick={handleSaveWebsiteSettings}
                                        disabled={savingSettings}
                                        className="flex items-center gap-2 px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-all disabled:opacity-70 disabled:cursor-not-allowed"
                                    >
                                        {savingSettings ? (
                                            <>
                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                جاري الحفظ...
                                            </>
                                        ) : saveSuccess ? (
                                            <>
                                                <Check className="w-4 h-4" />
                                                تم الحفظ بنجاح
                                            </>
                                        ) : (
                                            'حفظ التغييرات'
                                        )}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

                {activeTab === 'security' && (
                    <div>
                        <h2 className="text-lg font-bold text-slate-800 mb-4">إعدادات الأمان</h2>
                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">
                                    الحد الأدنى لطول كلمة المرور
                                </label>
                                <input
                                    type="number"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                    placeholder="6"
                                    defaultValue="6"
                                    min="6"
                                />
                                <p className="text-xs text-slate-500 mt-1">الحد الأدنى لعدد الأحرف في كلمة المرور</p>
                            </div>

                            <div>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="w-4 h-4 text-indigo-600 border-gray-300 rounded"
                                        defaultChecked
                                    />
                                    <span className="text-sm font-medium text-slate-700">
                                        إجبار المستخدمين على تغيير كلمة المرور عند أول تسجيل دخول
                                    </span>
                                </label>
                            </div>

                            <div>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="w-4 h-4 text-indigo-600 border-gray-300 rounded"
                                    />
                                    <span className="text-sm font-medium text-slate-700">
                                        المصادقة الثنائية (2FA)
                                    </span>
                                </label>
                                <p className="text-xs text-slate-500 mt-1 mr-6">تفعيل المصادقة الثنائية لجميع المستخدمين</p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">
                                    مدة الجلسة (بالدقائق)
                                </label>
                                <input
                                    type="number"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                    placeholder="60"
                                    defaultValue="60"
                                />
                                <p className="text-xs text-slate-500 mt-1">المدة قبل تسجيل الخروج التلقائي للمستخدم</p>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">
                                    عدد محاولات تسجيل الدخول الفاشلة المسموح بها
                                </label>
                                <input
                                    type="number"
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                    placeholder="5"
                                    defaultValue="5"
                                />
                                <p className="text-xs text-slate-500 mt-1">بعد هذا العدد يتم حظر الحساب مؤقتاً</p>
                            </div>

                            <div>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="w-4 h-4 text-indigo-600 border-gray-300 rounded"
                                        defaultChecked
                                    />
                                    <span className="text-sm font-medium text-slate-700">
                                        تسجيل أنشطة المستخدمين
                                    </span>
                                </label>
                                <p className="text-xs text-slate-500 mt-1 mr-6">حفظ سجل بجميع العمليات المهمة في النظام</p>
                            </div>

                            <div>
                                <label className="flex items-center gap-2 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        className="w-4 h-4 text-indigo-600 border-gray-300 rounded"
                                        defaultChecked
                                    />
                                    <span className="text-sm font-medium text-slate-700">
                                        إرسال تنبيهات عند تسجيل دخول من جهاز جديد
                                    </span>
                                </label>
                            </div>
                        </div>
                    </div>
                )}

                {activeTab === 'notifications' && (
                    <div>
                        <h2 className="text-lg font-bold text-slate-800 mb-6">إرسال إشعار</h2>

                        {/* Notification Form */}
                        <div className="space-y-6">
                            {/* Type Selector */}
                            <div className="bg-slate-50 rounded-lg p-4 border border-slate-200">
                                <label className="block text-sm font-medium text-slate-700 mb-3">
                                    نوع الإشعار
                                </label>
                                <div className="flex gap-4">
                                    <button
                                        onClick={() => setNotificationType('general')}
                                        className={`flex-1 px-4 py-3 rounded-lg border-2 transition-all ${notificationType === 'general'
                                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                                            : 'border-slate-200 hover:border-slate-300'
                                            }`}
                                    >
                                        <Users className="w-5 h-5 mx-auto mb-1" />
                                        <div className="font-medium text-sm">تحديث عام</div>
                                        <div className="text-xs text-slate-500">لجميع المست خدمين</div>
                                    </button>
                                    <button
                                        onClick={() => setNotificationType('personal')}
                                        className={`flex-1 px-4 py-3 rounded-lg border-2 transition-all ${notificationType === 'personal'
                                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                                            : 'border-slate-200 hover:border-slate-300'
                                            }`}
                                    >
                                        <UserCheck className="w-5 h-5 mx-auto mb-1" />
                                        <div className="font-medium text-sm">رسالة شخصية</div>
                                        <div className="text-xs text-slate-500">لمستخدم محدد</div>
                                    </button>
                                </div>
                            </div>

                            {/* User Selector (for personal notifications) */}
                            {notificationType === 'personal' && (
                                <div>
                                    <label className="block text-sm font-medium text-slate-700 mb-2">
                                        المستخدم المستهدف
                                    </label>
                                    <div className="relative">
                                        {/* Dropdown Trigger */}
                                        <div
                                            onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
                                            className="w-full px-4 py-3 bg-white border-2 border-slate-200 rounded-xl cursor-pointer flex items-center justify-between hover:border-indigo-300 transition-all focus:ring-4 focus:ring-indigo-100"
                                        >
                                            <span className={`block truncate ${selectedUser ? 'text-slate-700 font-medium' : 'text-slate-400'}`}>
                                                {selectedUser
                                                    ? (allUsers.find(u => u.id === selectedUser)?.name || allUsers.find(u => u.id === selectedUser)?.email)
                                                    : 'اختر مستخدم من القائمة...'
                                                }
                                            </span>
                                            <ChevronDown className={`w-5 h-5 text-slate-400 transition-transform ${isUserDropdownOpen ? 'rotate-180' : ''}`} />
                                        </div>

                                        {/* Dropdown Menu */}
                                        {isUserDropdownOpen && (
                                            <div className="absolute z-50 w-full mt-2 bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-100">
                                                {/* Search Box */}
                                                <div className="p-3 border-b border-slate-100 bg-slate-50">
                                                    <div className="relative">
                                                        <Search className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                                                        <input
                                                            type="text"
                                                            value={userSearchTerm}
                                                            onChange={(e) => setUserSearchTerm(e.target.value)}
                                                            placeholder="بحث عن مستخدم..."
                                                            className="w-full pl-3 pr-9 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                                                            autoFocus
                                                            onClick={(e) => e.stopPropagation()}
                                                        />
                                                    </div>
                                                </div>

                                                {/* Users List */}
                                                <div className="max-h-60 overflow-y-auto custom-scrollbar">
                                                    {allUsers.filter(user => {
                                                        const search = userSearchTerm.toLowerCase();
                                                        return (
                                                            (user.name && user.name.toLowerCase().includes(search)) ||
                                                            (user.email && user.email.toLowerCase().includes(search))
                                                        );
                                                    }).length > 0 ? (
                                                        allUsers
                                                            .filter(user => {
                                                                const search = userSearchTerm.toLowerCase();
                                                                return (
                                                                    (user.name && user.name.toLowerCase().includes(search)) ||
                                                                    (user.email && user.email.toLowerCase().includes(search))
                                                                );
                                                            })
                                                            .map(user => (
                                                                <div
                                                                    key={user.id}
                                                                    onClick={() => {
                                                                        setSelectedUser(user.id);
                                                                        setIsUserDropdownOpen(false);
                                                                        setUserSearchTerm('');
                                                                    }}
                                                                    className={`px-4 py-3 flex items-center justify-between cursor-pointer transition-colors border-b border-slate-50 last:border-0 ${selectedUser === user.id
                                                                        ? 'bg-indigo-50 text-indigo-700'
                                                                        : 'hover:bg-slate-50 text-slate-700'
                                                                        }`}
                                                                >
                                                                    <div className="flex flex-col">
                                                                        <span className="font-medium text-sm">{user.name || 'مستخدم بدون اسم'}</span>
                                                                        <span className="text-xs text-slate-500">{user.email}</span>
                                                                    </div>
                                                                    {selectedUser === user.id && (
                                                                        <Check className="w-4 h-4 text-indigo-600" />
                                                                    )}
                                                                </div>
                                                            ))
                                                    ) : (
                                                        <div className="px-4 py-8 text-center text-slate-500">
                                                            <div className="flex justify-center mb-2">
                                                                <Search className="w-8 h-8 opacity-20" />
                                                            </div>
                                                            <p className="text-sm">لا يوجد نتائج للبحث</p>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>
                                        )}

                                        {/* Overlay to close when clicking outside */}
                                        {isUserDropdownOpen && (
                                            <div
                                                className="fixed inset-0 z-40"
                                                onClick={() => setIsUserDropdownOpen(false)}
                                            />
                                        )}
                                    </div>
                                </div>
                            )}

                            {/* Title */}
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">
                                    عنوان الإشعار
                                </label>
                                <input
                                    type="text"
                                    value={notificationTitle}
                                    onChange={(e) => setNotificationTitle(e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                    placeholder="مثال: تحديث جديد في النظام"
                                />
                            </div>

                            {/* Message */}
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">
                                    نص الإشعار
                                </label>
                                <textarea
                                    value={notificationMessage}
                                    onChange={(e) => setNotificationMessage(e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                    rows="4"
                                    placeholder="اكتب رسالتك هنا..."
                                />
                            </div>

                            {/* Expiration Date (Optional) */}
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                                    <Calendar className="w-4 h-4" />
                                    تاريخ انتهاء الصلاحية (اختياري)
                                </label>
                                <input
                                    type="datetime-local"
                                    value={expirationDate}
                                    onChange={(e) => setExpirationDate(e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-transparent"
                                />
                                <p className="text-xs text-slate-500 mt-1">اتركه فارغاً للإشعار الدائم</p>
                            </div>

                            {/* Send Button */}
                            <div className="pt-4">
                                <button
                                    onClick={handleSendNotification}
                                    disabled={sendingNotification || !notificationTitle.trim() || !notificationMessage.trim()}
                                    className="w-full px-6 py-3 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors font-medium flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                    {sendingNotification ? (
                                        <>
                                            <Loader2 className="w-5 h-5 animate-spin" />
                                            جاري الإرسال...
                                        </>
                                    ) : (
                                        <>
                                            <Send className="w-5 h-5" />
                                            إرسال الإشعار الآن
                                        </>
                                    )}
                                </button>
                            </div>

                            {/* Warning */}
                            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
                                <p className="text-sm text-yellow-800">
                                    <strong>تنبيه:</strong> سيتم إرسال الإشعار فوراً وسيظهر في Dashboard للمستخدمين المستهدفين.
                                </p>
                            </div>
                        </div>

                        {/* Sent Notifications List */}
                        <div className="mt-8 pt-8 border-t border-slate-200">
                            <h3 className="text-lg font-bold text-slate-800 mb-4">الإشعارات المُرسلة</h3>

                            {loadingNotifications ? (
                                <div className="text-center py-8">
                                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-indigo-600" />
                                </div>
                            ) : sentNotifications.length === 0 ? (
                                <div className="text-center py-8 text-slate-500">
                                    <Bell className="w-12 h-12 mx-auto mb-2 opacity-50" />
                                    <p>لم يتم إرسال أي إشعارات بعد</p>
                                </div>
                            ) : (
                                <div className="space-y-3">
                                    {sentNotifications.map(notif => (
                                        <div key={notif.id} className="bg-white border border-slate-200 rounded-lg p-4 hover:shadow-sm transition-shadow">
                                            <div className="flex items-start justify-between gap-4">
                                                <div className="flex-1">
                                                    <div className="flex items-center gap-2 mb-2">
                                                        <h4 className="font-bold text-slate-800">{notif.title}</h4>
                                                        <span className={`px-2 py-0.5 rounded text-xs font-medium ${notif.type === 'update'
                                                            ? 'bg-green-100 text-green-700'
                                                            : 'bg-blue-100 text-blue-700'
                                                            }`}>
                                                            {notif.type === 'update' ? 'عام' : 'شخصي'}
                                                        </span>
                                                    </div>
                                                    <p className="text-sm text-slate-600 mb-2">{notif.message}</p>
                                                    <div className="flex items-center gap-4 text-xs text-slate-500">
                                                        <span>{new Date(notif.created_at).toLocaleDateString('ar-EG')}</span>
                                                        {notif.target_user && (
                                                            <span>إلى: {notif.target_user.name || notif.target_user.email}</span>
                                                        )}
                                                        {notif.expires_at && (
                                                            <span>ينتهي: {new Date(notif.expires_at).toLocaleDateString('ar-EG')}</span>
                                                        )}
                                                    </div>
                                                </div>
                                                <button
                                                    onClick={() => handleDeleteNotification(notif.id)}
                                                    className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                                                    title="حذف"
                                                >
                                                    <Trash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {/* Usage Statistics Tab */}
                {activeTab === 'usage' && (
                    <div>
                        <div className="flex items-center justify-between mb-6">
                            <div>
                                <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                                    <Database className="w-5 h-5 text-indigo-600" />
                                    إحصائيات الاستخدام
                                </h2>
                                <p className="text-sm text-slate-500 mt-1">مراقبة استخدام قاعدة البيانات والموارد</p>
                            </div>
                            <button
                                onClick={loadUsageStats}
                                disabled={loadingUsage}
                                className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors disabled:opacity-50"
                            >
                                {loadingUsage ? <Loader2 className="w-4 h-4 animate-spin" /> : <BarChart3 className="w-4 h-4" />}
                                تحديث
                            </button>
                        </div>

                        {loadingUsage ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
                            </div>
                        ) : usageStats ? (
                            <div className="space-y-6">
                                {/* Usage Percentage Card */}
                                <div className="bg-gradient-to-r from-indigo-500 to-purple-600 rounded-2xl p-6 text-white">
                                    <div className="flex items-center justify-between mb-4">
                                        <div>
                                            <h3 className="text-lg font-bold opacity-90">استخدام قاعدة البيانات</h3>
                                            <p className="text-2xl font-bold mt-1">
                                                {usageStats.database_size_mb || 0} MB <span className="text-base opacity-75">من</span> {usageStats.free_tier_limit_mb || 500} MB
                                            </p>
                                        </div>
                                        <div className="text-right">
                                            <div className="text-4xl font-bold">{usageStats.usage_percentage}%</div>
                                            <p className="text-sm opacity-75">متبقي: {usageStats.remaining_mb || 0} MB</p>
                                        </div>
                                    </div>
                                    <div className="w-full bg-white/20 rounded-full h-4">
                                        <div
                                            className={`h-4 rounded-full transition-all ${usageStats.usage_percentage > 80 ? 'bg-red-400' : usageStats.usage_percentage > 60 ? 'bg-yellow-400' : 'bg-green-400'}`}
                                            style={{ width: `${Math.min(usageStats.usage_percentage, 100)}%` }}
                                        ></div>
                                    </div>
                                    <div className="flex justify-between text-sm mt-3 opacity-75">
                                        <span>0 MB</span>
                                        <span>250 MB</span>
                                        <span>500 MB</span>
                                    </div>
                                </div>

                                {/* Stats Grid */}
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div className="bg-blue-50 border border-blue-100 rounded-xl p-5">
                                        <div className="flex items-center gap-3 mb-2">
                                            <div className="w-10 h-10 bg-blue-100 rounded-lg flex items-center justify-center">
                                                <Users className="w-5 h-5 text-blue-600" />
                                            </div>
                                            <span className="text-sm text-slate-600">الطلاب</span>
                                        </div>
                                        <p className="text-2xl font-bold text-slate-800">{usageStats.students_count?.toLocaleString() || 0}</p>
                                    </div>

                                    <div className="bg-green-50 border border-green-100 rounded-xl p-5">
                                        <div className="flex items-center gap-3 mb-2">
                                            <div className="w-10 h-10 bg-green-100 rounded-lg flex items-center justify-center">
                                                <Calendar className="w-5 h-5 text-green-600" />
                                            </div>
                                            <span className="text-sm text-slate-600">المقررات</span>
                                        </div>
                                        <p className="text-2xl font-bold text-slate-800">{usageStats.courses_count?.toLocaleString() || 0}</p>
                                    </div>

                                    <div className="bg-purple-50 border border-purple-100 rounded-xl p-5">
                                        <div className="flex items-center gap-3 mb-2">
                                            <div className="w-10 h-10 bg-purple-100 rounded-lg flex items-center justify-center">
                                                <UserCheck className="w-5 h-5 text-purple-600" />
                                            </div>
                                            <span className="text-sm text-slate-600">سجلات الحضور</span>
                                        </div>
                                        <p className="text-2xl font-bold text-slate-800">{usageStats.attendance_records?.toLocaleString() || 0}</p>
                                    </div>

                                    <div className="bg-orange-50 border border-orange-100 rounded-xl p-5">
                                        <div className="flex items-center gap-3 mb-2">
                                            <div className="w-10 h-10 bg-orange-100 rounded-lg flex items-center justify-center">
                                                <UserCheck className="w-5 h-5 text-orange-600" />
                                            </div>
                                            <span className="text-sm text-slate-600">المحاضرين</span>
                                        </div>
                                        <p className="text-2xl font-bold text-slate-800">{usageStats.lecturers_count?.toLocaleString() || 0}</p>
                                    </div>
                                </div>

                                {/* VPS/PocketBase Info */}
                                <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
                                    <div className="flex items-center justify-between mb-4">
                                        <h4 className="font-bold text-slate-800">معلومات الخادم</h4>
                                        <a
                                            href={import.meta.env.VITE_POCKETBASE_URL + '/_/'}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="text-sm text-indigo-600 hover:text-indigo-700 flex items-center gap-1"
                                        >
                                            لوحة تحكم PocketBase
                                            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                                            </svg>
                                        </a>
                                    </div>
                                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
                                        <div className="bg-white p-3 rounded-lg border border-slate-200">
                                            <span className="text-slate-500">قاعدة البيانات</span>
                                            <p className="font-bold text-green-600 text-lg">
                                                PocketBase
                                            </p>
                                            <p className="text-xs text-slate-400 mt-1">خادم VPS خاص</p>
                                        </div>
                                        <div className="bg-white p-3 rounded-lg border border-slate-200">
                                            <span className="text-slate-500">الطلبات</span>
                                            <p className="font-bold text-green-600 text-lg">
                                                غير محدود
                                            </p>
                                            <p className="text-xs text-slate-400 mt-1">خادم VPS خاص</p>
                                        </div>
                                        <div className="bg-white p-3 rounded-lg border border-slate-200">
                                            <span className="text-slate-500">Bandwidth</span>
                                            <p className="font-bold text-green-600 text-lg">
                                                غير محدود
                                            </p>
                                            <p className="text-xs text-slate-400 mt-1">خادم VPS خاص</p>
                                        </div>
                                        <div className="bg-white p-3 rounded-lg border border-slate-200">
                                            <span className="text-slate-500">اتصالات متزامنة</span>
                                            <p className="font-bold text-green-600 text-lg">
                                                غير محدود
                                            </p>
                                            <p className="text-xs text-slate-400 mt-1">خادم VPS خاص</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Lecturers Usage Table */}
                                {lecturersStats && lecturersStats.length > 0 && (
                                    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                                        <div className="bg-slate-50 px-5 py-4 border-b border-slate-200">
                                            <h4 className="font-bold text-slate-800 flex items-center gap-2">
                                                <Users className="w-5 h-5 text-indigo-600" />
                                                ترتيب المحاضرين حسب الاستخدام
                                            </h4>
                                        </div>
                                        <div className="overflow-x-auto">
                                            <table className="w-full">
                                                <thead className="bg-slate-50 text-xs text-slate-500 uppercase">
                                                    <tr>
                                                        <th className="px-5 py-3 text-right">#</th>
                                                        <th className="px-5 py-3 text-right">المحاضر</th>
                                                        <th className="px-5 py-3 text-center">المقررات</th>
                                                        <th className="px-5 py-3 text-center">الطلاب</th>
                                                        <th className="px-5 py-3 text-center">سجلات الحضور</th>
                                                        <th className="px-5 py-3 text-center">الاستخدام (MB)</th>
                                                    </tr>
                                                </thead>
                                                <tbody className="divide-y divide-slate-100">
                                                    {lecturersStats.map((lecturer, index) => (
                                                        <tr key={lecturer.id} className="hover:bg-slate-50">
                                                            <td className="px-5 py-4 text-slate-500 font-medium">{index + 1}</td>
                                                            <td className="px-5 py-4">
                                                                <div>
                                                                    <p className="font-medium text-slate-800">{lecturer.lecturer_name || 'بدون اسم'}</p>
                                                                    <p className="text-xs text-slate-500">{lecturer.email}</p>
                                                                </div>
                                                            </td>
                                                            <td className="px-5 py-4 text-center">
                                                                <span className="bg-blue-100 text-blue-700 px-2 py-1 rounded-full text-sm font-medium">
                                                                    {lecturer.courses_count}
                                                                </span>
                                                            </td>
                                                            <td className="px-5 py-4 text-center">
                                                                <span className="bg-green-100 text-green-700 px-2 py-1 rounded-full text-sm font-medium">
                                                                    {lecturer.students_count}
                                                                </span>
                                                            </td>
                                                            <td className="px-5 py-4 text-center">
                                                                <span className="bg-purple-100 text-purple-700 px-2 py-1 rounded-full text-sm font-medium">
                                                                    {lecturer.total_records?.toLocaleString() || 0}
                                                                </span>
                                                            </td>
                                                            <td className="px-5 py-4 text-center">
                                                                <span className={`px-2 py-1 rounded-full text-sm font-medium ${lecturer.estimated_mb > 1 ? 'bg-orange-100 text-orange-700' : 'bg-slate-100 text-slate-700'
                                                                    }`}>
                                                                    {lecturer.estimated_mb || 0} MB
                                                                </span>
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    </div>
                                )}
                            </div>
                        ) : (
                            <div className="text-center py-20 text-slate-500">
                                <Database className="w-12 h-12 mx-auto mb-4 opacity-50" />
                                <p>اضغط "تحديث" لتحميل الإحصائيات</p>
                            </div>
                        )}
                    </div>
                )}

                {/* Save Button */}
                <div className="flex justify-end gap-3 mt-6 pt-6 border-t border-slate-200">
                    <button className="px-6 py-2 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors">
                        إلغاء
                    </button>
                    <button className="px-6 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors">
                        حفظ التغييرات
                    </button>
                </div>
            </div>

            {/* Toast Notification */}
            {toast && (
                <div className="fixed top-6 left-1/2 transform -translate-x-1/2 z-50 w-full max-w-md pointer-events-none">
                    <div className="pointer-events-auto">
                        <Toast
                            message={toast.message}
                            type={toast.type}
                            onClose={() => setToast(null)}
                        />
                    </div>
                </div>
            )}
        </div >
    );
};

export default Settings;
