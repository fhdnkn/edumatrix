import React, { useState, useEffect } from 'react';
import { Star, Shield, Smartphone, CheckCircle, Apple, Monitor, ChevronRight, ChevronLeft } from 'lucide-react';
import { fetchSetting } from '../../lib/api/settings';
import { motion, AnimatePresence } from 'framer-motion';

const AppStore = () => {
    const [hoveredPlatform, setHoveredPlatform] = useState(null);
    const [config, setConfig] = useState({
        appName: 'Edumatrix',
        developerName: 'Evamatrix Solutions',
        shortDescription: 'رفيقك الجامعي الذكي والمتكامل',
        fullDescription: 'تطبيق Edumatrix يجمع لك كل ما تحتاجه في رحلتك التعليمية. حضور، درجات، جداول، وتقارير فورية في مكان واحد.',
        rating: '4.8',
        downloads: '10K+',
        version: '1.2.0',
        androidUrl: '',
        iosUrl: '',
        huaweiUrl: '',
        showRating: true,
        showDownloads: true,
        showScreenshots: true
    });

    useEffect(() => {
        const loadConfig = async () => {
            const data = await fetchSetting('store_page_config');
            if (data) {
                setConfig(prev => ({ ...prev, ...data }));
            }
        };
        loadConfig();
    }, []);

    const platforms = [
        {
            id: 'ios',
            name: 'للايفون',
            subtext: 'iOS 14+',
            show: !!config.iosUrl,
            url: config.iosUrl,
            icon: (
                <svg viewBox="0 0 384 512" fill="currentColor" className="w-8 h-8 md:w-10 md:h-10">
                    <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 46.9 104.4 87.3 105 30.8.5 39.6-19.7 75.3-19.7 34.4 0 45.3 18.5 76.4 19.7 43.1 1.7 82.3-64.1 82.3-64.1s-43-26.4-41-86.9zM203.8 81.3c23.2-27 40.5-62.9 33.7-99.2-25.2 3.3-54.6 15.3-73.8 38.3-17.7 21.3-33 55.4-27.4 90.7 26.6 2.3 49.3-9 67.5-29.8z" />
                </svg>
            ),
            color: 'text-slate-900',
            bg: 'bg-white',
            border: 'group-hover:border-slate-400',
            shadow: 'group-hover:shadow-slate-200',
            buttonBg: 'bg-slate-900 hover:bg-slate-800',
            installText: 'تثبيت للايفون'
        },
        {
            id: 'android',
            name: 'للاندرويد',
            subtext: 'Android 8.0+',
            show: !!config.androidUrl,
            url: config.androidUrl,
            icon: (
                <svg viewBox="0 0 512 512" fill="currentColor" className="w-8 h-8 md:w-10 md:h-10">
                    <path d="M325.3 234.3L104.6 13l280.8 161.2-60.1 60.1zM47 0C34 6.8 25.3 19.2 25.3 35.3v441.3c0 16.1 8.7 28.5 21.7 35.3l256.6-256L47 0zm425.2 225.6l-58.9-34.1-65.7 64.5 65.7 64.5 60.1-34.1c18-14.3 18-46.5-1.2-60.8zM104.6 499l280.8-161.2-60.1-60.1L104.6 499z" />
                </svg>
            ),
            color: 'text-green-600',
            bg: 'bg-white',
            border: 'group-hover:border-green-400',
            shadow: 'group-hover:shadow-green-100',
            buttonBg: 'bg-green-600 hover:bg-green-700',
            installText: 'تثبيت الاندرويد'
        },
        {
            id: 'huawei',
            name: 'للهواوي',
            subtext: 'HarmonyOS / Android',
            show: !!config.huaweiUrl,
            url: config.huaweiUrl,
            icon: (
                <div className="flex items-end justify-center gap-1 w-8 h-8 md:w-10 md:h-10 pb-1">
                    <div className="w-1.5 h-3 bg-red-600 rounded-t-full opacity-80"></div>
                    <div className="w-1.5 h-5 bg-red-600 rounded-t-full"></div>
                    <div className="w-1.5 h-7 bg-red-600 rounded-t-full"></div>
                    <div className="w-1.5 h-5 bg-red-600 rounded-t-full"></div>
                    <div className="w-1.5 h-3 bg-red-600 rounded-t-full opacity-80"></div>
                </div>
            ),
            color: 'text-red-600',
            bg: 'bg-white',
            border: 'group-hover:border-red-400',
            shadow: 'group-hover:shadow-red-100',
            buttonBg: 'bg-red-600 hover:bg-red-700',
            installText: 'تثبيت للهواوي'
        }
    ];



    return (
        <div className="min-h-screen bg-[#F8FAFC] font-tajawal text-slate-900" dir="rtl">

            {/* Navbar */}


            <main>
                {/* Hero Section */}
                <section className="relative overflow-hidden pt-12 pb-20 lg:pt-20">
                    <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] bg-indigo-100/50 rounded-full blur-[100px] -z-10" />

                    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
                        <div className="inline-flex items-center gap-2 bg-white/60 backdrop-blur-sm border border-slate-200 rounded-full px-4 py-1.5 mb-8 shadow-sm">
                            <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                            <span className="text-sm font-medium text-slate-600">الإصدار {config.version} متاح الآن</span>
                        </div>

                        <h1 className="text-5xl md:text-7xl font-bold text-slate-900 mb-6 tracking-tight leading-tight">
                            {config.appName} <br />
                            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-violet-600">
                                {config.shortDescription}
                            </span>
                        </h1>

                        <p className="max-w-2xl mx-auto text-lg md:text-xl text-slate-600 mb-12 leading-relaxed">
                            {config.fullDescription}
                        </p>

                        {/* Download Cards Container */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mx-auto px-4">
                            {platforms.map((platform) => platform.show && (
                                <div
                                    key={platform.id}
                                    className={`group relative bg-white rounded-3xl p-6 border-2 border-slate-100 transition-all duration-300 hover:-translate-y-1 ${platform.border} hover:shadow-xl ${platform.shadow}`}
                                    onMouseEnter={() => setHoveredPlatform(platform.id)}
                                    onMouseLeave={() => setHoveredPlatform(null)}
                                >
                                    <div className={`w-16 h-16 mx-auto mb-4 rounded-2xl bg-slate-50 flex items-center justify-center transition-colors group-hover:bg-slate-100 ${platform.color}`}>
                                        {platform.icon}
                                    </div>

                                    <h3 className="text-xl font-bold text-slate-900 mb-1">{platform.name}</h3>
                                    <p className="text-sm text-slate-500 mb-6">{platform.subtext}</p>

                                    <button
                                        onClick={() => window.open(platform.url || '#', '_blank')}
                                        className={`w-full py-3.5 px-4 rounded-xl text-white font-bold text-sm shadow-lg transition-all active:scale-95 flex items-center justify-center gap-2 ${platform.buttonBg}`}
                                    >
                                        <DownloadIcon className="w-4 h-4" />
                                        {platform.installText}
                                    </button>
                                </div>
                            ))}
                        </div>

                        {/* Stats */}
                        <div className="flex items-center justify-center gap-8 mt-16 text-slate-400">
                            {config.showDownloads && (
                                <>
                                    <div className="text-center">
                                        <div className="text-2xl font-bold text-slate-900 mb-1">{config.downloads}</div>
                                        <div className="text-sm">تحميل نشط</div>
                                    </div>
                                    <div className="w-px h-8 bg-slate-200"></div>
                                </>
                            )}

                            {config.showRating && (
                                <>
                                    <div className="text-center">
                                        <div className="text-2xl font-bold text-slate-900 mb-1 flex items-center gap-1">
                                            {config.rating} <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
                                        </div>
                                        <div className="text-sm">تقييم المستخدمين</div>
                                    </div>
                                    <div className="w-px h-8 bg-slate-200"></div>
                                </>
                            )}

                            <div className="text-center">
                                <div className="text-2xl font-bold text-slate-900 mb-1">100%</div>
                                <div className="text-sm">حماية وأمان</div>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Screenshots Section - 3D Carousel */}
                {config.showScreenshots && (
                    <section className="py-20 bg-white relative overflow-hidden">
                        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                            <div className="text-center mb-16">
                                <h2 className="text-3xl font-bold text-slate-900 mb-4">واجهة سهلة، عصرية، وسريعة</h2>
                                <p className="text-slate-500">تم تصميم التطبيق ليوفر لك أفضل تجربة استخدام ممكنة</p>
                            </div>

                            <ScreenshotCarousel screenshots={config.screenshots && config.screenshots.length > 0 ? config.screenshots : [1, 2, 3, 4]} />
                        </div>
                    </section>
                )}

                {/* Footer */}
                <footer className="bg-slate-50 py-12 border-t border-slate-200">
                    <div className="max-w-7xl mx-auto px-4 text-center">
                        <p className="text-slate-500 mb-4 font-medium">© 2025 Edumatrix Solutions. جميع الحقوق محفوظة.</p>
                        <div className="flex justify-center gap-6 text-sm text-slate-400">
                            <a href="#" className="hover:text-slate-600">سياسة الخصوصية</a>
                            <a href="#" className="hover:text-slate-600">شروط الاستخدام</a>
                            <a href="#" className="hover:text-slate-600">مساعدة</a>
                        </div>
                    </div>
                </footer>
            </main>
        </div>
    );
};

// Simple icon component
const DownloadIcon = ({ className }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={className}
    >
        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
        <polyline points="7 10 12 15 17 10"></polyline>
        <line x1="12" y1="15" x2="12" y2="3"></line>
    </svg>
);

const ScreenshotCarousel = ({ screenshots }) => {
    const [activeIndex, setActiveIndex] = useState(0);

    const nextSlide = () => {
        setActiveIndex((prev) => (prev + 1) % screenshots.length);
    };

    const prevSlide = () => {
        setActiveIndex((prev) => (prev - 1 + screenshots.length) % screenshots.length);
    };

    const getSlideStyles = (index) => {
        // Calculate the shortest distance in the circular array
        let diff = (index - activeIndex) % screenshots.length;
        if (diff < -screenshots.length / 2) diff += screenshots.length;
        if (diff > screenshots.length / 2) diff -= screenshots.length;

        const isCenter = diff === 0;
        const absDiff = Math.abs(diff);

        // Items far away are hidden
        const isVisible = absDiff <= 2;

        const zIndex = 10 - absDiff;
        const scale = isCenter ? 1 : 0.85 - (absDiff * 0.1);
        const translateX = diff * 60; // 60% shift per item
        const rotateY = diff * -25; // More pronounced rotation
        const opacity = isVisible ? 1 - (absDiff * 0.3) : 0;

        return {
            zIndex,
            scale,
            x: `${translateX}%`,
            rotateY,
            opacity,
            pointerEvents: isVisible ? 'auto' : 'none'
        };
    };

    return (
        <div className="relative h-[600px] w-full flex items-center justify-center [perspective:1000px] overflow-visible">
            <div className="relative w-full max-w-sm h-[580px] flex items-center justify-center">
                {screenshots.map((item, index) => {
                    const styles = getSlideStyles(index);

                    return (
                        <motion.div
                            key={index}
                            className="absolute w-[280px] h-[580px] bg-slate-900 rounded-[3rem] border-8 border-slate-900 shadow-2xl overflow-hidden cursor-pointer"
                            initial={false}
                            animate={{
                                scale: styles.scale,
                                x: styles.x,
                                rotateY: styles.rotateY,
                                zIndex: styles.zIndex,
                                opacity: styles.opacity
                            }}
                            transition={{
                                type: "spring",
                                stiffness: 300,
                                damping: 30
                            }}
                            onClick={() => setActiveIndex(index)}
                            style={{
                                transformStyle: 'preserve-3d',
                                pointerEvents: styles.pointerEvents
                            }}
                        >
                            {/* Notch */}
                            <div className="absolute top-0 left-1/2 -translate-x-1/2 w-32 h-6 bg-slate-900 rounded-b-2xl z-20"></div>

                            {/* Screen Content */}
                            <div className="w-full h-full bg-slate-100 flex flex-col relative overflow-hidden">
                                {typeof item === 'string' ? (
                                    <img src={item} alt={`Screenshot ${index + 1}`} className="w-full h-full object-cover" />
                                ) : (
                                    /* Placeholder content */
                                    <div className="w-full h-full bg-slate-100 relative">
                                        <div className="h-10 bg-white w-full"></div>
                                        <div className="p-4 bg-white border-b border-slate-100">
                                            <div className="w-8 h-8 rounded-full bg-slate-200 mb-2"></div>
                                            <div className="w-24 h-4 bg-slate-200 rounded"></div>
                                        </div>
                                        <div className="p-4 space-y-4">
                                            <div className="w-full h-32 bg-indigo-50 rounded-2xl border border-indigo-100"></div>
                                            <div className="flex gap-3">
                                                <div className="w-1/2 h-24 bg-white rounded-xl shadow-sm border border-slate-100"></div>
                                                <div className="w-1/2 h-24 bg-white rounded-xl shadow-sm border border-slate-100"></div>
                                            </div>
                                        </div>
                                        <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-white to-transparent pointer-events-none"></div>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    );
                })}
            </div>

            {/* Navigation Arrows */}
            <button
                onClick={prevSlide}
                className="absolute left-4 md:left-20 top-1/2 -translate-y-1/2 w-12 h-12 bg-white/80 backdrop-blur-sm rounded-full flex items-center justify-center text-slate-800 shadow-lg hover:bg-white hover:scale-110 transition-all z-20"
            >
                <ChevronLeft className="w-6 h-6" />
            </button>
            <button
                onClick={nextSlide}
                className="absolute right-4 md:right-20 top-1/2 -translate-y-1/2 w-12 h-12 bg-white/80 backdrop-blur-sm rounded-full flex items-center justify-center text-slate-800 shadow-lg hover:bg-white hover:scale-110 transition-all z-20"
            >
                <ChevronRight className="w-6 h-6" />
            </button>

            {/* Dots */}
            <div className="absolute -bottom-8 left-1/2 -translate-x-1/2 flex items-center gap-2 z-20">
                {screenshots.map((_, idx) => (
                    <button
                        key={idx}
                        onClick={() => setActiveIndex(idx)}
                        className={`w-2.5 h-2.5 rounded-full transition-all ${idx === activeIndex ? 'bg-indigo-600 w-8' : 'bg-slate-300 hover:bg-slate-400'
                            }`}
                    />
                ))}
            </div>
        </div>
    );
};

export default AppStore;
