import React, { useState, useEffect } from 'react';
import { Save, Loader2, Check, Smartphone, Download, Star, Shield, ArrowUpRight, Plus, Trash2 } from 'lucide-react';
import { fetchSetting, updateSetting, uploadAsset } from '../../lib/api/settings';

// Helper component for section headers
const SectionHeader = ({ title, description }) => (
    <div className="mb-6 pb-2 border-b border-slate-100">
        <h3 className="text-lg font-bold text-slate-800">{title}</h3>
        {description && <p className="text-sm text-slate-500 mt-1">{description}</p>}
    </div>
);

const StoreSettings = ({ showToast }) => {
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);

    // Default Settings Structure
    const defaultSettings = {
        // App Info
        appName: 'Edumatrix',
        developerName: 'Evamatrix Solutions',
        shortDescription: 'رفيقك الجامعي الذكي والمتكامل',
        fullDescription: 'تطبيق Edumatrix يجمع لك كل ما تحتاجه في رحلتك التعليمية. حضور، درجات، جداول، وتقارير فورية في مكان واحد.',

        // Stats
        rating: '4.8',
        downloads: '10K+',
        version: '1.2.0',
        lastUpdate: '2025-10-26',

        // Download Links (can be empty to disable button or show 'Processing')
        androidUrl: '',
        iosUrl: '',
        huaweiUrl: '',

        // Features List (New line separated)
        featuresList: [
            "نظام الحضور الذكي (QR Code)",
            "التقارير الأكاديمية والدرجات",
            "الجداول الدراسية الفورية",
            "الإشعارات والتنبيهات الهامة",
            "تواصل مباشر مع المحاضرين"
        ].join('\n'),

        // Visibility Toggles
        showRating: true,
        showDownloads: true,
        showScreenshots: true,
        screenshots: []
    };

    const [settings, setSettings] = useState(defaultSettings);

    // Load settings on mount
    useEffect(() => {
        const load = async () => {
            setLoading(true);
            try {
                const data = await fetchSetting('store_page_config');
                if (data) {
                    // Merge with defaults to ensure all keys exist
                    setSettings(prev => ({ ...prev, ...data }));
                }
            } catch (error) {
                console.error('Failed to load store settings:', error);
                if (showToast) showToast('فشل تحميل إعدادات المتجر', 'error');
            } finally {
                setLoading(false);
            }
        };
        load();
    }, []);

    const handleChange = (key, value) => {
        setSettings(prev => ({ ...prev, [key]: value }));
    };

    const handleSave = async () => {
        setSaving(true);
        try {
            await updateSetting('store_page_config', settings);
            if (showToast) showToast('تم حفظ إعدادات المتجر بنجاح', 'success');
        } catch (error) {
            console.error('Failed to save store settings:', error);
            if (showToast) showToast('فشل حفظ الإعدادات', 'error');
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center py-20">
                <Loader2 className="w-8 h-8 animate-spin text-indigo-600" />
            </div>
        );
    }

    return (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h2 className="text-xl font-bold text-slate-800">إدارة متجر التطبيقات</h2>
                    <p className="text-slate-500 text-sm">تحكم في محتوى ورابط صفحة تحميل التطبيق</p>
                </div>

                {/* Quick Link to Store Page */}
                <a
                    href="/download"
                    target="_blank"
                    className="flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-700 font-medium px-4 py-2 bg-indigo-50 rounded-lg border border-indigo-100 transition-colors"
                >
                    مسعاينة الصفحة
                    <ArrowUpRight className="w-4 h-4" />
                </a>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Main Info Column */}
                <div className="lg:col-span-2 space-y-8">

                    {/* Basic Information */}
                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                        <SectionHeader title="المعلومات الأساسية" description="اسم التطبيق والوصف الذي يظهر للزوار" />

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">اسم التطبيق</label>
                                <input
                                    type="text"
                                    value={settings.appName}
                                    onChange={(e) => handleChange('appName', e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">اسم المطور</label>
                                <input
                                    type="text"
                                    value={settings.developerName}
                                    onChange={(e) => handleChange('developerName', e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>
                        </div>

                        <div className="mb-4">
                            <label className="block text-sm font-medium text-slate-700 mb-2">الوصف المختصر (Tagline)</label>
                            <input
                                type="text"
                                value={settings.shortDescription}
                                onChange={(e) => handleChange('shortDescription', e.target.value)}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                            />
                        </div>

                        <div>
                            <label className="block text-sm font-medium text-slate-700 mb-2">الوصف الكامل</label>
                            <textarea
                                value={settings.fullDescription}
                                onChange={(e) => handleChange('fullDescription', e.target.value)}
                                rows={4}
                                className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 resize-none"
                            />
                        </div>
                    </div>

                    {/* Features List */}
                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                        <SectionHeader title="مميزات التطبيق" description="قائمة المميزات التي تظهر في الصفحة (كل ميزة في سطر)" />

                        <textarea
                            value={settings.featuresList}
                            onChange={(e) => handleChange('featuresList', e.target.value)}
                            rows={6}
                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 font-mono text-sm"
                            placeholder="اكتب كل ميزة في سطر منفصل..."
                        />
                    </div>

                    {/* Screenshots Management */}
                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                        <SectionHeader title="صور التطبيق (Screenshots)" description="روابط صور شاشة التطبيق التي تظهر في المقر" />

                        <div className="space-y-4">
                            {(settings.screenshots || []).map((url, index) => (
                                <div key={index} className="flex gap-2">
                                    <div className="flex-1">
                                        <input
                                            type="url"
                                            value={url}
                                            onChange={(e) => {
                                                const newScreenshots = [...(settings.screenshots || [])];
                                                newScreenshots[index] = e.target.value;
                                                handleChange('screenshots', newScreenshots);
                                            }}
                                            placeholder={`رابط الصورة ${index + 1}`}
                                            className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 dir-ltr"
                                        />
                                    </div>
                                    <button
                                        onClick={() => {
                                            const newScreenshots = settings.screenshots.filter((_, i) => i !== index);
                                            handleChange('screenshots', newScreenshots);
                                        }}
                                        className="p-2 text-red-600 hover:bg-red-50 rounded-lg transition-colors border border-red-100"
                                        title="حذف الرابط"
                                    >
                                        <Trash2 className="w-5 h-5" />
                                    </button>
                                </div>
                            ))}

                            <button
                                onClick={() => handleChange('screenshots', [...(settings.screenshots || []), ''])}
                                className="flex items-center gap-2 text-sm text-indigo-600 hover:text-indigo-700 font-medium px-4 py-2 bg-indigo-50 rounded-lg border border-indigo-100 transition-colors w-full justify-center border-dashed"
                            >
                                <Plus className="w-4 h-4" />
                                إضافة رابط صورة جديد
                            </button>
                        </div>
                    </div>

                    {/* Download Links */}
                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                        <SectionHeader title="روابط التحميل" description="روابط المتاجر المختلفة (اتركه فارغاً لإخفاء الزر)" />

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                                    <Smartphone className="w-4 h-4 text-green-600" />
                                    رابط Google Play (Android)
                                </label>
                                <input
                                    type="url"
                                    value={settings.androidUrl}
                                    onChange={(e) => handleChange('androidUrl', e.target.value)}
                                    placeholder="https://play.google.com/store/apps/..."
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 dir-ltr"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                                    <Smartphone className="w-4 h-4 text-slate-800" />
                                    رابط App Store (iOS)
                                </label>
                                <input
                                    type="url"
                                    value={settings.iosUrl}
                                    onChange={(e) => handleChange('iosUrl', e.target.value)}
                                    placeholder="https://apps.apple.com/..."
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 dir-ltr"
                                />
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2 flex items-center gap-2">
                                    <Smartphone className="w-4 h-4 text-red-600" />
                                    رابط AppGallery (Huawei)
                                </label>
                                <input
                                    type="url"
                                    value={settings.huaweiUrl}
                                    onChange={(e) => handleChange('huaweiUrl', e.target.value)}
                                    placeholder="https://appgallery.huawei.com/..."
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 dir-ltr"
                                />
                            </div>
                        </div>
                    </div>
                </div>

                {/* Sidebar Column */}
                <div className="space-y-8">
                    {/* Version & Stats */}
                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                        <SectionHeader title="معلومات الإصدار" />

                        <div className="space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">رقم الإصدار</label>
                                <input
                                    type="text"
                                    value={settings.version}
                                    onChange={(e) => handleChange('version', e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 dir-ltr text-right"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">تاريخ التحديث</label>
                                <input
                                    type="date"
                                    value={settings.lastUpdate}
                                    onChange={(e) => handleChange('lastUpdate', e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">عدد التحميلات (نص)</label>
                                <input
                                    type="text"
                                    value={settings.downloads}
                                    onChange={(e) => handleChange('downloads', e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 dir-ltr text-right"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">التقييم (من 5)</label>
                                <input
                                    type="number"
                                    step="0.1"
                                    max="5"
                                    value={settings.rating}
                                    onChange={(e) => handleChange('rating', e.target.value)}
                                    className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-indigo-500 dir-ltr text-right"
                                />
                            </div>
                        </div>
                    </div>

                    {/* Display Options */}
                    <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm">
                        <SectionHeader title="خيارات العرض" />

                        <div className="space-y-3">
                            <label className="flex items-center gap-2 cursor-pointer p-2 hover:bg-slate-50 rounded-lg transition-colors">
                                <input
                                    type="checkbox"
                                    checked={settings.showRating}
                                    onChange={(e) => handleChange('showRating', e.target.checked)}
                                    className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                                />
                                <span className="text-sm font-medium text-slate-700">إظهار التقييم والنجوم</span>
                            </label>

                            <label className="flex items-center gap-2 cursor-pointer p-2 hover:bg-slate-50 rounded-lg transition-colors">
                                <input
                                    type="checkbox"
                                    checked={settings.showDownloads}
                                    onChange={(e) => handleChange('showDownloads', e.target.checked)}
                                    className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                                />
                                <span className="text-sm font-medium text-slate-700">إظهار عدد التحميلات</span>
                            </label>

                            <label className="flex items-center gap-2 cursor-pointer p-2 hover:bg-slate-50 rounded-lg transition-colors">
                                <input
                                    type="checkbox"
                                    checked={settings.showScreenshots}
                                    onChange={(e) => handleChange('showScreenshots', e.target.checked)}
                                    className="w-4 h-4 text-indigo-600 rounded border-gray-300 focus:ring-indigo-500"
                                />
                                <span className="text-sm font-medium text-slate-700">إظهار صور التطبيق</span>
                            </label>
                        </div>
                    </div>

                    {/* Submit Button (Sticky/Floating or Just at bottom) */}
                    <div className="pt-4">
                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="w-full bg-indigo-600 text-white py-3 px-4 rounded-xl font-bold shadow-lg shadow-indigo-200 hover:bg-indigo-700 transition-all active:scale-95 disabled:opacity-70 flex items-center justify-center gap-2"
                        >
                            {saving ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    جاري الحفظ...
                                </>
                            ) : (
                                <>
                                    <Save className="w-5 h-5" />
                                    حفظ التغييرات
                                </>
                            )}
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default StoreSettings;
