import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogIn, Mail, Lock, AlertCircle, Smartphone } from 'lucide-react';
import { pb } from '../../lib/pocketbase';
import { useAuth } from '../../contexts/AuthContext';
import { redeemQuickLoginCode } from '../../lib/quickLogin';
import Footer from '../../components/common/Footer';
import { getAssetPath } from '../../lib/electron';

const Login = () => {
    const navigate = useNavigate();
    const { user, profile, loading: authLoading } = useAuth();
    const [loginMode, setLoginMode] = useState('standard'); // 'standard' or 'quick'
    const [formData, setFormData] = useState({
        email: '',
        password: ''
    });
    const [rememberMe, setRememberMe] = useState(() => {
        // Check if user previously chose to be remembered
        return localStorage.getItem('rememberMe') === 'true';
    });
    const [quickCode, setQuickCode] = useState(['', '', '', '']);
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    useEffect(() => {
        if (user && profile) {
            if (profile.role === 'admin') {
                navigate('/users');
            } else {
                navigate('/attendance');
            }
        }
    }, [user, profile, navigate]);

    // Show spinner if authenticated or loading auth state
    if (authLoading || user) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
            </div>
        );
    }

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');

        if (!formData.email || !formData.password) {
            setError('الرجاء إدخال البريد الإلكتروني وكلمة المرور');
            return;
        }

        setLoading(true);

        try {
            // Clear any previous quick login flags
            localStorage.removeItem('isQuickLogin');

            // Save remember me preference
            if (rememberMe) {
                localStorage.setItem('rememberMe', 'true');
            } else {
                localStorage.removeItem('rememberMe');
                // Mark session as temporary (will be cleared on browser close)
                sessionStorage.setItem('tempSession', 'true');
            }

            // Sign in using PocketBase
            const authData = await pb.collection('users').authWithPassword(
                formData.email,
                formData.password
            );

            if (authData.token) {
                // Check if user must change password
                let profileData = null;
                try {
                    profileData = await pb.collection('profiles').getFirstListItem(`user="${authData.record.id}"`);
                } catch (e) {
                    // Profile may not exist yet
                }

                // If must change password, redirect
                if (profileData?.must_change_password) {
                    navigate('/change-password');
                    return;
                }

                if (profileData?.role === 'admin') {
                    navigate('/users');
                } else {
                    navigate('/attendance');
                }
            }
        } catch (err) {
            console.error('Auth error:', err);
            setError('البريد الإلكتروني أو كلمة المرور غير صحيحة');
        } finally {
            setLoading(false);
        }
    };

    const handleQuickLogin = async (e) => {
        e.preventDefault();
        const code = quickCode.join('');
        if (code.length !== 4) {
            setError('الرجاء إدخال الكود كاملاً (4 أرقام)');
            return;
        }

        setError('');
        setLoading(true);

        try {
            const { data, error } = await redeemQuickLoginCode(code);

            if (error) {
                throw error;
            }

            if (data) {
                // Save the auth token and record from the quick login
                if (data.token && data.record) {
                    pb.authStore.save(data.token, data.record);
                }

                // Mark as quick login for auto-logout feature
                localStorage.setItem('isQuickLogin', 'true');

                // Navigation will happen automatically via useAuth/useEffect hook
            }
        } catch (err) {
            console.error('Quick Login Error:', err);
            setError(err.message || 'فشل الدخول السريع. الكود قد يكون منتهي الصلاحية.');
        } finally {
            setLoading(false);
        }
    };

    const handleCodeChange = (index, value) => {
        if (value.length > 1) value = value.slice(-1); // Only allow 1 digit
        if (!/^\d*$/.test(value)) return; // Only numbers

        const newCode = [...quickCode];
        newCode[index] = value;
        setQuickCode(newCode);

        // Auto focus next input
        if (value && index < 3) {
            const nextInput = document.getElementById(`code-${index + 1}`);
            if (nextInput) nextInput.focus();
        }
    };

    const handlePaste = (e) => {
        e.preventDefault();
        const pastedData = e.clipboardData.getData('text').slice(0, 4);
        if (/^\d{4}$/.test(pastedData)) {
            setQuickCode(pastedData.split(''));
        }
    };

    return (
        <div className="min-h-screen bg-gradient-to-br from-indigo-50 via-white to-purple-50 flex items-center justify-center p-4">
            <div className="w-full max-w-md">
                {/* Login Card */}
                <div className="bg-white rounded-2xl shadow-xl p-8 animate-fade-in-up">
                    {/* Logo Section */}
                    <div className="text-center mb-6">
                        <div className="flex items-center justify-center mb-6">
                            <img src={getAssetPath("/edumatrix_logo.png")} alt="Edumatrix" className="h-16 w-auto object-contain" />
                        </div>
                        <p className="text-gray-600 text-lg">تسجيل الدخول</p>
                        <p className="text-xs text-gray-500 mt-1">للمدرسين والمسؤولين فقط</p>
                    </div>

                    {/* Mode Toggle */}
                    <div className="flex p-1 bg-gray-100 rounded-lg mb-6">
                        <button
                            type="button"
                            onClick={() => { setLoginMode('standard'); setError(''); }}
                            className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${loginMode === 'standard'
                                ? 'bg-white text-indigo-600 shadow-sm'
                                : 'text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            البريد الإلكتروني
                        </button>
                        <button
                            type="button"
                            onClick={() => { setLoginMode('quick'); setError(''); }}
                            className={`flex-1 py-2 text-sm font-medium rounded-md transition-all ${loginMode === 'quick'
                                ? 'bg-white text-indigo-600 shadow-sm'
                                : 'text-gray-500 hover:text-gray-700'
                                }`}
                        >
                            الدخول السريع
                        </button>
                    </div>

                    {error && (
                        <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg flex items-center gap-2 text-red-700 text-sm">
                            <AlertCircle className="w-4 h-4 flex-shrink-0" />
                            <span>{error}</span>
                        </div>
                    )}

                    {loginMode === 'standard' ? (
                        <form onSubmit={handleSubmit} className="space-y-5" autoComplete="off" noValidate>
                            {/* Email Field */}
                            <div>
                                <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-2">
                                    البريد الإلكتروني
                                </label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                                        <Mail className="h-5 w-5 text-gray-400" />
                                    </div>
                                    <input
                                        id="email"
                                        type="email"
                                        autoComplete="off"
                                        value={formData.email}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                        className="block w-full pr-10 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                                        placeholder="email@example.com"
                                    />
                                </div>
                            </div>

                            {/* Password Field */}
                            <div>
                                <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-2">
                                    كلمة المرور
                                </label>
                                <div className="relative">
                                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                                        <Lock className="h-5 w-5 text-gray-400" />
                                    </div>
                                    <input
                                        id="password"
                                        type="password"
                                        autoComplete="off"
                                        value={formData.password}
                                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                        className="block w-full pr-10 px-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
                                        placeholder="••••••••"
                                    />
                                </div>
                            </div>

                            {/* Remember Me Checkbox */}
                            <div className="flex items-center">
                                <input
                                    id="remember-me"
                                    type="checkbox"
                                    checked={rememberMe}
                                    onChange={(e) => setRememberMe(e.target.checked)}
                                    className="h-4 w-4 text-indigo-600 focus:ring-indigo-500 border-gray-300 rounded cursor-pointer"
                                />
                                <label htmlFor="remember-me" className="mr-2 block text-sm text-gray-700 cursor-pointer">
                                    تذكرني
                                </label>
                            </div>

                            {/* Submit Button */}
                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-3 px-4 rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-all font-semibold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                            >
                                {loading ? (
                                    <>
                                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                        <span>جاري تسجيل الدخول...</span>
                                    </>
                                ) : (
                                    <>
                                        <LogIn className="w-5 h-5" />
                                        <span>تسجيل الدخول</span>
                                    </>
                                )}
                            </button>
                        </form>
                    ) : (
                        <form onSubmit={handleQuickLogin} className="space-y-6">
                            <div className="text-center mb-4">
                                <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-full flex items-center justify-center mx-auto mb-3">
                                    <Smartphone className="w-6 h-6" />
                                </div>
                                <h3 className="text-gray-900 font-medium">أدخل كود الدخول السريع</h3>
                                <p className="text-sm text-gray-500 mt-1">قم بتوليد الكود من تطبيقك المسجل للدخول</p>
                            </div>

                            <div className="flex justify-center gap-3 dir-ltr" dir="ltr" onPaste={handlePaste}>
                                {quickCode.map((digit, index) => (
                                    <input
                                        key={index}
                                        id={`code-${index}`}
                                        type="text"
                                        maxLength="1"
                                        value={digit}
                                        onChange={(e) => handleCodeChange(index, e.target.value)}
                                        onKeyDown={(e) => {
                                            if (e.key === 'Backspace' && !digit && index > 0) {
                                                document.getElementById(`code-${index - 1}`).focus();
                                            }
                                        }}
                                        className="w-12 h-14 border-2 border-gray-300 rounded-xl text-center text-2xl font-bold focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 outline-none transition-all"
                                    />
                                ))}
                            </div>

                            <button
                                type="submit"
                                disabled={loading}
                                className="w-full flex items-center justify-center gap-2 bg-indigo-600 text-white py-3 px-4 rounded-lg hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2 transition-all font-semibold shadow-lg hover:shadow-xl transform hover:-translate-y-0.5 disabled:opacity-50 disabled:cursor-not-allowed disabled:transform-none"
                            >
                                {loading ? (
                                    <>
                                        <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                        <span>جاري التحقق...</span>
                                    </>
                                ) : (
                                    <>
                                        <LogIn className="w-5 h-5" />
                                        <span>دخول بالكود</span>
                                    </>
                                )}
                            </button>
                        </form>
                    )}
                </div>

                {/* Footer */}
                <div className="mt-2">
                    <Footer />
                </div>
            </div>
        </div>
    );
};

export default Login;
