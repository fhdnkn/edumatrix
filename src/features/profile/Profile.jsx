import React, { useState, useEffect } from 'react';
import { User, Mail, Briefcase, Building2, Save, Loader2, CheckCircle, Lock, Shield } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { pb } from '../../lib/pocketbase';

const Profile = () => {
    const { user } = useAuth();
    const [activeTab, setActiveTab] = useState('info'); // 'info' or 'password'
    const [profile, setProfile] = useState({
        full_name: '',
        department: '',
        position: ''
    });
    const [passwordData, setPasswordData] = useState({
        currentPassword: '',
        newPassword: '',
        confirmPassword: ''
    });
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    useEffect(() => {
        if (user) {
            fetchProfile();
        }
    }, [user]);

    const fetchProfile = async () => {
        try {
            const record = await pb.collection('profiles').getOne(user.id);
            if (record) {
                setProfile({
                    full_name: record.full_name || '',
                    department: record.department || '',
                    position: record.position || ''
                });
            }
        } catch (error) {
            // 404 means no profile yet, not an error
            if (error?.status !== 404) {
                console.error('Error fetching profile:', error);
                setMessage({ type: 'error', text: 'فشل تحميل البيانات' });
            }
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setSaving(true);
        setMessage({ type: '', text: '' });

        try {
            // Try update first, if 404 then create
            try {
                await pb.collection('profiles').update(user.id, {
                    full_name: profile.full_name,
                    department: profile.department,
                    position: profile.position,
                });
            } catch (updateError) {
                if (updateError?.status === 404) {
                    await pb.collection('profiles').create({
                        id: user.id,
                        full_name: profile.full_name,
                        department: profile.department,
                        position: profile.position,
                    });
                } else {
                    throw updateError;
                }
            }

            setMessage({ type: 'success', text: 'تم حفظ البيانات بنجاح!' });
            setTimeout(() => setMessage({ type: '', text: '' }), 3000);
        } catch (error) {
            console.error('Error updating profile:', error);
            setMessage({ type: 'error', text: 'فشل حفظ البيانات' });
        } finally {
            setSaving(false);
        }
    };

    const handlePasswordChange = async (e) => {
        e.preventDefault();
        setSaving(true);
        setMessage({ type: '', text: '' });

        // Validation
        if (passwordData.newPassword !== passwordData.confirmPassword) {
            setMessage({ type: 'error', text: 'كلمتا المرور الجديدة غير متطابقتين' });
            setSaving(false);
            return;
        }

        if (passwordData.newPassword.length < 6) {
            setMessage({ type: 'error', text: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' });
            setSaving(false);
            return;
        }

        try {
            // Verify current password by trying to sign in
            try {
                await pb.collection('users').authWithPassword(user.email, passwordData.currentPassword);
            } catch (signInError) {
                setMessage({ type: 'error', text: 'كلمة المرور الحالية غير صحيحة' });
                setSaving(false);
                return;
            }

            // Change password using PocketBase update
            await pb.collection('users').update(user.id, {
                password: passwordData.newPassword,
                passwordConfirm: passwordData.newPassword,
                oldPassword: passwordData.currentPassword
            });

            setMessage({ type: 'success', text: 'تم تغيير كلمة المرور بنجاح!' });
            setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
            setTimeout(() => setMessage({ type: '', text: '' }), 3000);
        } catch (error) {
            console.error('Error changing password:', error);
            setMessage({ type: 'error', text: 'حدث خطأ أثناء تغيير كلمة المرور' });
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 className="w-8 h-8 text-indigo-600 animate-spin" />
            </div>
        );
    }

    return (
        <div className="max-w-3xl mx-auto">
            <div className="bg-white rounded-lg shadow-sm p-6 mb-6">
                <div className="flex items-center gap-4 mb-6">
                    <div className="w-20 h-20 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-full flex items-center justify-center text-white text-2xl font-bold">
                        {profile.full_name ? profile.full_name.charAt(0).toUpperCase() : user.email.charAt(0).toUpperCase()}
                    </div>
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">{profile.full_name || 'المستخدم'}</h1>
                        <p className="text-gray-600">{user.email}</p>
                    </div>
                </div>

                {/* Tabs */}
                <div className="flex border-b border-gray-200 mb-6">
                    <button
                        type="button"
                        onClick={() => { setActiveTab('info'); setMessage({ type: '', text: '' }); }}
                        className={`flex items-center gap-2 px-6 py-3 font-medium transition-colors border-b-2 ${activeTab === 'info'
                            ? 'border-indigo-600 text-indigo-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                            }`}
                    >
                        <User className="w-4 h-4" />
                        <span>معلوماتي</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => { setActiveTab('password'); setMessage({ type: '', text: '' }); }}
                        className={`flex items-center gap-2 px-6 py-3 font-medium transition-colors border-b-2 ${activeTab === 'password'
                            ? 'border-indigo-600 text-indigo-600'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                            }`}
                    >
                        <Lock className="w-4 h-4" />
                        <span>تغيير كلمة المرور</span>
                    </button>
                </div>

                {message.text && (
                    <div className={`mb-6 p-4 rounded-lg flex items-center gap-2 ${message.type === 'success'
                        ? 'bg-green-50 border border-green-200 text-green-700'
                        : 'bg-red-50 border border-red-200 text-red-700'
                        }`}>
                        {message.type === 'success' ? (
                            <CheckCircle className="w-5 h-5" />
                        ) : (
                            <Shield className="w-5 h-5" />
                        )}
                        <span>{message.text}</span>
                    </div>
                )}

                {activeTab === 'info' ? (
                    <form onSubmit={handleSubmit} className="space-y-6">
                        {/* Full Name */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                <div className="flex items-center gap-2">
                                    <User className="w-4 h-4" />
                                    الاسم الكامل
                                </div>
                            </label>
                            <input
                                type="text"
                                value={profile.full_name}
                                onChange={(e) => setProfile({ ...profile, full_name: e.target.value })}
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                                placeholder="أدخل اسمك الكامل"
                            />
                        </div>

                        {/* Email (Read-only) */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                <div className="flex items-center gap-2">
                                    <Mail className="w-4 h-4" />
                                    البريد الإلكتروني
                                </div>
                            </label>
                            <input
                                type="email"
                                value={user.email}
                                disabled
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg bg-gray-50 text-gray-500 cursor-not-allowed"
                            />
                        </div>

                        {/* Department */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                <div className="flex items-center gap-2">
                                    <Building2 className="w-4 h-4" />
                                    القسم
                                </div>
                            </label>
                            <input
                                type="text"
                                value={profile.department}
                                onChange={(e) => setProfile({ ...profile, department: e.target.value })}
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                                placeholder="مثال: قسم علوم الحاسب"
                            />
                        </div>

                        {/* Position */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                <div className="flex items-center gap-2">
                                    <Briefcase className="w-4 h-4" />
                                    الوظيفة
                                </div>
                            </label>
                            <input
                                type="text"
                                value={profile.position}
                                onChange={(e) => setProfile({ ...profile, position: e.target.value })}
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                                placeholder="مثال: أستاذ مساعد"
                            />
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={saving}
                            className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-3 px-4 rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-all font-semibold shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {saving ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    <span>جاري الحفظ...</span>
                                </>
                            ) : (
                                <>
                                    <Save className="w-5 h-5" />
                                    <span>حفظ التغييرات</span>
                                </>
                            )}
                        </button>
                    </form>
                ) : (
                    <form onSubmit={handlePasswordChange} className="space-y-6">
                        {/* Current Password */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                <div className="flex items-center gap-2">
                                    <Lock className="w-4 h-4" />
                                    كلمة المرور الحالية
                                </div>
                            </label>
                            <input
                                type="password"
                                required
                                value={passwordData.currentPassword}
                                onChange={(e) => setPasswordData({ ...passwordData, currentPassword: e.target.value })}
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                                placeholder="••••••••"
                            />
                        </div>

                        {/* New Password */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                <div className="flex items-center gap-2">
                                    <Shield className="w-4 h-4" />
                                    كلمة المرور الجديدة
                                </div>
                            </label>
                            <input
                                type="password"
                                required
                                minLength={6}
                                value={passwordData.newPassword}
                                onChange={(e) => setPasswordData({ ...passwordData, newPassword: e.target.value })}
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                                placeholder="••••••••"
                            />
                            <p className="text-xs text-gray-500 mt-1">6 أحرف على الأقل</p>
                        </div>

                        {/* Confirm Password */}
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-2">
                                <div className="flex items-center gap-2">
                                    <Shield className="w-4 h-4" />
                                    تأكيد كلمة المرور الجديدة
                                </div>
                            </label>
                            <input
                                type="password"
                                required
                                minLength={6}
                                value={passwordData.confirmPassword}
                                onChange={(e) => setPasswordData({ ...passwordData, confirmPassword: e.target.value })}
                                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                                placeholder="••••••••"
                            />
                        </div>

                        {/* Submit Button */}
                        <button
                            type="submit"
                            disabled={saving}
                            className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-3 px-4 rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-all font-semibold shadow-lg hover:shadow-xl disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                            {saving ? (
                                <>
                                    <Loader2 className="w-5 h-5 animate-spin" />
                                    <span>جاري الحفظ...</span>
                                </>
                            ) : (
                                <>
                                    <Lock className="w-5 h-5" />
                                    <span>تغيير كلمة المرور</span>
                                </>
                            )}
                        </button>
                    </form>
                )}
            </div>
        </div>
    );
};

export default Profile;
