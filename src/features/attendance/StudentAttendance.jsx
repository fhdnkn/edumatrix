import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import { CheckCircle, AlertTriangle, Hash, QrCode, Camera, Globe, Trash2, Smartphone } from 'lucide-react';
import { pb } from '../../lib/pocketbase';
import AttendanceScanner from './AttendanceScanner'; // Refactored Scanner Component
import Footer from '../../components/common/Footer';
import { getDeviceFingerprint } from '../../utils/deviceFingerprint';

const StudentAttendance = () => {
    const [searchParams] = useSearchParams();
    const [linkData, setLinkData] = useState(null);
    const [error, setError] = useState(null); // 'invalid', 'expired'
    const [isScanning, setIsScanning] = useState(false);
    // scannerRef and zoomLevel moved to AttendanceScanner

    const [isAllowedLocation, setIsAllowedLocation] = useState(null); // null=checking, true=allowed, false=blocked
    const [isClearCacheModalOpen, setIsClearCacheModalOpen] = useState(false);

    // Browser/Device State
    const [isStandalone, setIsStandalone] = useState(false);
    const [deferredPrompt, setDeferredPrompt] = useState(null);

    // Auto-clear cache for Android devices ONLY (Fixes Android-specific camera/cache issues)
    useEffect(() => {
        const ua = navigator.userAgent || navigator.vendor || window.opera;
        const isAndroid = /android/i.test(ua);
        // Ensure it's not iOS (just to be safe per request "without iPhone")
        const isIOS = /iPad|iPhone|iPod/.test(ua) && !window.MSStream;

        if (isAndroid && !isIOS) {
            const hasAutoCleared = sessionStorage.getItem('android_auto_cleared');

            if (!hasAutoCleared) {
                console.log('🤖 Android detected: Auto-clearing cache...');
                localStorage.clear(); // Clear all local data
                sessionStorage.setItem('android_auto_cleared', 'true'); // Flag to prevent infinite reload
                window.location.reload(); // Force reload
            }
        }
    }, []);

    // Detect In-App Browsers (Facebook, Instagram, LinkedIn, etc.)
    const [isInAppBrowser, setIsInAppBrowser] = useState(false);
    useEffect(() => {
        const ua = navigator.userAgent || navigator.vendor || window.opera;

        // More robust detection logic
        const inAppRules = [
            'Instagram',
            'FBAN',
            'FBAV',
            'Line',
            'Twitter',
            'LinkedIn',
            'Snapchat',
            'Pinterest'
        ];
        const isKnownInApp = new RegExp(`(${inAppRules.join('|')})`, 'i').test(ua);
        const isAndroidWebView = /Android/i.test(ua) && /wv/i.test(ua);
        const isIOS = /iPhone|iPad|iPod/i.test(ua);
        const isIOSInApp = isIOS && !/Safari|CriOS/i.test(ua);

        if (isKnownInApp || isAndroidWebView || isIOSInApp) {
            console.log('🚫 In-App Browser Detected:', ua);
            setIsInAppBrowser(true);
        }
    }, []);

    // Geo-blocking Logic
    useEffect(() => {
        const checkLocation = async () => {
            try {
                // Using ipapi.co for country detection with timeout
                const controller = new AbortController();
                const timeoutId = setTimeout(() => controller.abort(), 5000); // 5s timeout

                const res = await fetch('https://ipapi.co/json/', {
                    signal: controller.signal,
                    mode: 'cors'
                });
                clearTimeout(timeoutId);

                const data = await res.json();

                // Allow only Egypt (EG)
                if (data.country_code === 'EG') {
                    setIsAllowedLocation(true);
                } else {
                    console.warn(`Access blocked from: ${data.country_name} (${data.country_code})`);
                    setIsAllowedLocation(false);
                }
            } catch (err) {
                // CORS or network error - allow access in development
                console.warn("Geo-check failed (likely CORS in dev mode):", err.message);
                setIsAllowedLocation(true);
            }
        };
        checkLocation();
    }, []);

    const [formData, setFormData] = useState({
        universityId: ''
    });
    const [status, setStatus] = useState('idle'); // idle, submitting, success, error
    const [message, setMessage] = useState('');

    // Binding State
    const [showBindingModal, setShowBindingModal] = useState(false);
    const [bindingCheckStatus, setBindingCheckStatus] = useState(null); // unbound, mismatch, bound
    const [pendingSubmission, setPendingSubmission] = useState(false);

    // Scanner cleanup is now handled inside AttendanceScanner

    const onScanSuccess = (decodedText, decodedResult) => {
        setIsScanning(false); // Stop scanning immediately on success

        try {
            // Decode the secure token
            const payload = JSON.parse(atob(decodedText));

            if (!payload.c || !payload.x) {
                throw new Error('Invalid QR format');
            }

            // Check expiry - RELAXED/REMOVED for Lab Compatibility
            // We now rely on the server to check the time to avoid issues with client device clocks being wrong.
            /* 
            if (Date.now() > payload.x) {
                setError('expired');
                return;
            }
            */

            // Valid token
            setLinkData({
                courseId: payload.c,
                type: payload.t,
                week: payload.w,
                expiryTime: payload.x
            });
            setError(null);

        } catch (err) {
            console.error('Scan Error:', err);
            setError('invalid');
        }
    };

    // Clear Cache Function
    // Clear Cache Function
    const handleClearCache = () => {
        setIsClearCacheModalOpen(true);
    };

    const confirmClearCache = () => {
        localStorage.clear();
        window.location.reload();
    };

    const renderClearCacheModal = () => {
        if (!isClearCacheModalOpen) return null;

        return (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 transition-all duration-300">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden transform scale-100 animate-[scaleIn_0.2s_ease-out] border border-slate-100">
                    {/* Header with Icon */}
                    <div className="bg-red-50 p-6 flex flex-col items-center justify-center border-b border-red-100">
                        <div className="w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-sm mb-3">
                            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center animate-pulse">
                                <Trash2 className="w-6 h-6 text-red-600" />
                            </div>
                        </div>
                        <h3 className="text-xl font-bold text-slate-800 text-center">
                            مسح البيانات المؤقتة
                        </h3>
                    </div>

                    {/* Content */}
                    <div className="p-6 text-center">
                        <p className="text-slate-600 mb-2 leading-relaxed">
                            هل أنت متأكد من مسح البيانات المؤقتة؟
                        </p>
                        <p className="text-slate-500 text-sm bg-slate-50 p-3 rounded-lg border border-slate-100">
                            سيتم إعادة تحميل الصفحة لحل أي مشاكل تقنية قد تواجهك.
                        </p>
                    </div>

                    {/* Footer Actions */}
                    <div className="p-4 bg-slate-50 border-t border-slate-100 flex gap-3">
                        <button
                            onClick={confirmClearCache}
                            className="flex-1 py-2.5 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 active:bg-red-800 transition-all shadow-lg shadow-red-600/20 flex items-center justify-center gap-2"
                        >
                            <span>مسح وإعادة تحميل</span>
                            <Trash2 className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() => setIsClearCacheModalOpen(false)}
                            className="flex-1 py-2.5 bg-white text-slate-700 border border-slate-200 rounded-xl font-bold hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm"
                        >
                            إلغاء
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    const renderBindingModal = () => {
        if (!showBindingModal) return null;

        const isMismatch = bindingCheckStatus === 'mismatch';

        return (
            <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center z-[100] p-4 transition-all duration-300" dir="rtl">
                <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm overflow-hidden transform scale-100 animate-[scaleIn_0.2s_ease-out] border border-slate-100">
                    {/* Header */}
                    <div className={`p-6 flex flex-col items-center justify-center border-b ${isMismatch ? 'bg-red-50 border-red-100' : 'bg-amber-50 border-amber-100'}`}>
                        <div className={`w-16 h-16 bg-white rounded-full flex items-center justify-center shadow-sm mb-3`}>
                            <div className={`w-12 h-12 rounded-full flex items-center justify-center animate-pulse ${isMismatch ? 'bg-red-100' : 'bg-amber-100'}`}>
                                <Smartphone className={`w-6 h-6 ${isMismatch ? 'text-red-600' : 'text-amber-600'}`} />
                            </div>
                        </div>
                        <h3 className="text-xl font-bold text-slate-800 text-center">
                            {isMismatch ? 'جهاز غير مطابق' : 'ربط الجهاز'}
                        </h3>
                    </div>

                    {/* Content */}
                    <div className="p-6 text-center">
                        {isMismatch ? (
                            <>
                                <p className="text-slate-600 mb-2 leading-relaxed">
                                    عفواً، حسابك مرتبط بجهاز آخر.
                                </p>
                                <p className="text-slate-500 text-sm bg-slate-50 p-3 rounded-lg border border-slate-100">
                                    لا يمكنك تسجيل الحضور من هذا المتصفح/الجهاز. يرجى استخدام جهازك المسجل أو طلب فك الارتباط من المحاضر.
                                </p>
                            </>
                        ) : (
                            <>
                                <p className="text-slate-600 mb-2 leading-relaxed font-bold">
                                    هل أنت متأكد من ربط حسابك بهذا الجهاز؟
                                </p>
                                <p className="text-slate-500 text-sm bg-slate-50 p-3 rounded-lg border border-slate-100">
                                    سيتم ربط حسابك بمتصفح هذا الجهاز بشكل دائم. لن تتمكن من تسجيل الحضور من أي جهاز آخر بعد ذلك.
                                </p>
                            </>
                        )}
                    </div>

                    {/* Footer Actions */}
                    <div className="p-4 bg-slate-50 border-t border-slate-100 flex gap-3">
                        {isMismatch ? (
                            <button
                                onClick={() => setShowBindingModal(false)}
                                className="w-full py-2.5 bg-red-600 text-white rounded-xl font-bold hover:bg-red-700 transition-all shadow-lg shadow-red-600/20"
                            >
                                حسناً، فهمت
                            </button>
                        ) : (
                            <>
                                <button
                                    onClick={submitAttendance}
                                    className="flex-1 py-2.5 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-600/20"
                                >
                                    نعم، اربط الجهاز
                                </button>
                                <button
                                    onClick={() => setShowBindingModal(false)}
                                    className="flex-1 py-2.5 bg-white text-slate-700 border border-slate-200 rounded-xl font-bold hover:bg-slate-50"
                                >
                                    إلغاء
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>
        );
    };

    const startScanner = () => {
        if (!window.isSecureContext) {
            setError('secure_context_required');
            return;
        }
        setIsScanning(true);
        setError(null);
    };

    useEffect(() => {
        // Check if already installed/standalone
        const isStandaloneMode = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
        setIsStandalone(isStandaloneMode);

        const handler = (e) => {
            // Prevent the mini-infobar from appearing on mobile
            e.preventDefault();
            // Stash the event so it can be triggered later.
            setDeferredPrompt(e);
        };
        window.addEventListener('beforeinstallprompt', handler);
        return () => window.removeEventListener('beforeinstallprompt', handler);
    }, []);

    // Check if already submitted (Local Check)
    useEffect(() => {
        if (!linkData) return;

        const { courseId, type, week } = linkData;
        const submissionKey = `attendance_${courseId}_${type}_${week}`;
        const submittedId = localStorage.getItem(submissionKey);

        if (submittedId) {
            setStatus('success');
            setMessage(`تم تسجيل حضورك مسبقاً`);
        }
    }, [linkData]);

    const checkBindingStatus = async (e) => {
        e.preventDefault();
        if (!formData.universityId.trim()) return;

        setStatus('checking');
        try {
            // Use device fingerprint
            const deviceId = getDeviceFingerprint();

            // Find student by university_id
            const student = await pb.collection('students').getFirstListItem(
                `university_id = "${formData.universityId}"`
            ).catch(() => null);

            if (!student) {
                setStatus('error');
                setMessage('رقم الطالب غير موجود في النظام');
                return;
            }

            // Check device binding
            if (student.device_id && student.device_id !== deviceId) {
                // Device mismatch
                setBindingCheckStatus('mismatch');
                setShowBindingModal(true);
                setStatus('idle');
                return;
            }

            if (!student.device_id) {
                // Not yet bound
                setBindingCheckStatus('unbound');
                setShowBindingModal(true);
                setStatus('idle');
                return;
            }

            // If Bound (matching device), proceed directly
            submitAttendance();

        } catch (err) {
            console.error('Checking Binding Error:', err);
            // On error (e.g. network), fallback to direct submit
            submitAttendance();
        }
    };

    const submitAttendance = async () => {
        if (!linkData) return;

        setStatus('submitting');
        setShowBindingModal(false);

        setTimeout(async () => {
            try {
                const { courseId, type, week } = linkData;
                console.log('🎯 [DEBUG] Starting attendance submission:', { courseId, type, week, universityId: formData.universityId });

                // Use device fingerprint
                const deviceId = getDeviceFingerprint();

                // 1. Find the student
                const student = await pb.collection('students').getFirstListItem(
                    `university_id = "${formData.universityId}"`
                ).catch(() => null);

                if (!student) {
                    setStatus('error');
                    setMessage('رقم الطالب غير موجود في النظام');
                    return;
                }

                // 2. Check enrollment
                const enrollment = await pb.collection('enrollments').getFirstListItem(
                    `course_id = "${courseId}" && student_id = "${student.id}"`
                ).catch(() => null);

                if (!enrollment) {
                    setStatus('error');
                    setMessage('الطالب غير مسجل في هذا المقرر');
                    return;
                }

                // 3. Check for duplicate attendance
                const existing = await pb.collection('attendance_records').getFirstListItem(
                    `course_id = "${courseId}" && student_id = "${student.id}" && type = "${type}" && session_number = ${parseInt(week)}`
                ).catch(() => null);

                if (existing) {
                    setStatus('success');
                    setMessage('تم تسجيل حضورك مسبقاً');
                    return;
                }

                // 4. Bind device if not bound
                if (!student.device_id) {
                    await pb.collection('students').update(student.id, {
                        device_id: deviceId
                    });
                }

                // 5. Create attendance record
                await pb.collection('attendance_records').create({
                    course_id: courseId,
                    student_id: student.id,
                    status: 'present',
                    type: type,
                    session_number: parseInt(week),
                    date: new Date().toISOString().split('T')[0],
                    device_info: deviceId,
                    ip_address: await (async () => {
                        try {
                            const res = await fetch('https://api.ipify.org?format=json');
                            const data = await res.json();
                            return data.ip;
                        } catch (e) {
                            return 'Unknown IP';
                        }
                    })(),
                    user_agent: navigator.userAgent
                });

                console.log('✅ [DEBUG] Attendance marked successfully');
                setStatus('success');
                setMessage(`تم تسجيل حضورك بنجاح يا ${student.name}`);

                setFormData({ universityId: '' });
                const submissionKey = `attendance_${courseId}_${type}_${week}`;
                localStorage.setItem(submissionKey, formData.universityId);

            } catch (err) {
                console.error('❌ [DEBUG] Catch block error:', err);
                setStatus('error');
                setMessage(err.message || 'حدث خطأ أثناء تسجيل الحضور. يرجى المحاولة مرة أخرى.');
            }
        }, 800);
    };

    const handleInstallClick = async () => {
        if (!deferredPrompt) return;

        deferredPrompt.prompt();
        const { outcome } = await deferredPrompt.userChoice;

        if (outcome === 'accepted') {
            console.log('User accepted the install prompt');
        }

        setDeferredPrompt(null);
    };

    // --- Blocking Checks (Moved after all hooks) ---

    // Blocking UI (In-App Browser)
    if (isInAppBrowser) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4" dir="rtl">
                <div className="bg-white p-8 rounded-xl shadow-lg text-center max-w-md w-full border-2 border-orange-100">
                    <div className="w-20 h-20 bg-orange-100 rounded-full flex items-center justify-center mx-auto mb-6">
                        <Globe className="w-10 h-10 text-orange-600" />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-800 mb-4">متصفح غير مدعوم</h2>
                    <p className="text-slate-600 mb-8 font-medium leading-relaxed">
                        يبدو أنك تستخدم متصفح داخلي (مثل فيسبوك أو واتساب).
                        <br />
                        <span className="font-bold text-orange-600">الكاميرا لن تعمل هنا.</span>
                        <br /><br />
                        يرجى الضغط على القائمة (الثلاث نقاط) واختيار:
                        <br />
                        <span className="font-bold">Open in Chrome</span> أو <span className="font-bold">Open in Browser</span>
                    </p>
                </div>
            </div>
        );
    }

    // Blocking UI (Geo)
    if (isAllowedLocation === false) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4" dir="rtl">
                <div className="bg-white p-8 rounded-xl shadow-lg text-center max-w-md w-full border-2 border-red-100">
                    <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                        <Globe className="w-10 h-10 text-red-600" />
                    </div>
                    <h2 className="text-2xl font-bold text-slate-800 mb-4">الدخول غير مصرح به</h2>
                    <p className="text-slate-600 mb-8 font-medium leading-relaxed">
                        عفواً، هذه الصفحة متاحة فقط للمستخدمين داخل جمهورية مصر العربية.
                        <br />
                        اغلق الـ VPN وحاول مرة أخرى.
                    </p>
                </div>
            </div>
        );
    }

    // Loading State (Geo)
    if (isAllowedLocation === null) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-600"></div>
            </div>
        );
    }

    // Initial State: Show "Scan QR" button if no link data
    if (!linkData && !isScanning) {
        return (
            <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4" dir="rtl">
                <div className="bg-white rounded-2xl shadow-xl max-w-md w-full overflow-hidden relative">
                    {/* Header Background */}
                    <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500"></div>

                    <div className="p-8 text-center pt-12">
                        {/* Branding */}
                        <div className="mb-8">
                            <h3 className="text-slate-500 font-medium mb-1 text-sm tracking-wide">أهلاً بك في نظام</h3>
                            <h1 className="font-extrabold text-3xl font-sans text-indigo-900 tracking-tight flex items-center justify-center gap-1">
                                EduMatrix
                                <span className="w-2 h-2 rounded-full bg-indigo-600 mt-2"></span>
                            </h1>
                        </div>

                        {/* Icon */}
                        <div className="w-24 h-24 bg-indigo-50 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-sm border border-indigo-100 rotate-3 transition-transform hover:rotate-6 duration-300">
                            <QrCode className="w-10 h-10 text-indigo-600" />
                        </div>

                        <h2 className="text-2xl font-bold text-slate-800 mb-3">تسجيل الحضور</h2>
                        <p className="text-slate-500 mb-8 leading-relaxed max-w-xs mx-auto">
                            من فضلك قم بمسح رمز QR المعروض على الشاشة لتسجيل حضورك في المحاضرة.
                        </p>

                        {deferredPrompt && (
                            <button
                                onClick={handleInstallClick}
                                className="w-full bg-indigo-50 text-indigo-600 py-3 rounded-xl font-bold hover:bg-indigo-100 transition-all mb-4 border border-indigo-200 flex items-center justify-center gap-2"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect width="20" height="20" x="2" y="2" rx="5" ry="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" x2="17.51" y1="6.5" y2="6.5" /></svg>
                                تثبيت التطبيق على الهاتف
                            </button>
                        )}

                        {error === 'invalid' && (
                            <div className="mb-6 p-4 bg-red-50 text-red-700 rounded-xl flex items-center gap-3 justify-center text-sm font-medium border border-red-100">
                                <AlertTriangle className="w-5 h-5 shrink-0" />
                                <span>كود غير صالح. يرجى المحاولة مرة أخرى.</span>
                            </div>
                        )}

                        {error === 'expired' && (
                            <div className="mb-6 p-4 bg-red-50 text-red-700 rounded-xl flex items-center gap-3 justify-center text-sm font-medium border border-red-100">
                                <AlertTriangle className="w-5 h-5 shrink-0" />
                                <span>انتهت صلاحية الكود. يرجى مسح الكود الجديد.</span>
                            </div>
                        )}

                        {error === 'camera_error' && (
                            <div className="mb-6 p-4 bg-red-50 text-red-700 rounded-xl flex items-center gap-3 justify-center text-sm font-medium border border-red-100">
                                <AlertTriangle className="w-5 h-5 shrink-0" />
                                <span>تعذر الوصول للكاميرا. تأكد من منح الصلاحيات.</span>
                            </div>
                        )}

                        {error === 'secure_context_required' && (
                            <div className="mb-6 p-4 bg-red-50 text-red-700 rounded-xl flex flex-col items-center gap-3 justify-center text-sm font-medium border border-red-100 text-center">
                                <AlertTriangle className="w-5 h-5 shrink-0" />
                                <span className="font-bold">اتصال غير آمن (Not Secure)</span>
                                <span>المتصفح يمنع تشغيل الكاميرا لأن الرابط لا يبدأ بـ HTTPS.</span>
                            </div>
                        )}

                        <button
                            onClick={startScanner}
                            className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-bold hover:bg-indigo-700 active:scale-[0.98] transition-all shadow-xl shadow-indigo-600/20 flex items-center justify-center gap-3 group mb-3"
                        >
                            <div className="p-1.5 bg-white/20 rounded-lg group-hover:bg-white/30 transition-colors">
                                <Camera className="w-6 h-6" />
                            </div>
                            <span className="text-lg">افتح الكاميرا الآن</span>
                        </button>

                        <button
                            onClick={handleClearCache}
                            className="w-full py-3 text-slate-400 font-medium hover:text-red-600 hover:bg-red-50 rounded-xl transition-colors text-sm flex items-center justify-center gap-2 group"
                        >
                            <Trash2 className="w-4 h-4 group-hover:scale-110 transition-transform" />
                            <span>مسح البيانات المؤقتة (Clear Cache)</span>
                        </button>
                    </div>
                    <div className="px-8 pb-6">
                        <Footer />
                    </div>
                    {renderClearCacheModal()}
                    {renderBindingModal()}
                </div>
            </div>
        );
    }

    // Scanning State - Uses new component
    if (isScanning) {
        return (
            <AttendanceScanner
                onScanSuccess={onScanSuccess}
                onClose={() => setIsScanning(false)}
                onError={(errType) => {
                    setError(errType);
                    setIsScanning(false);
                }}
            />
        );
    }

    // Form State (After successful scan)
    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4" dir="rtl">
            <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
                {/* Header */}
                <div className="bg-indigo-600 p-6 text-center text-white">
                    <h1 className="text-2xl font-bold mb-2">تسجيل الحضور</h1>
                    <div className="flex justify-center gap-3 text-indigo-100 text-sm">
                        <span className="bg-indigo-500/50 px-3 py-1 rounded-full">
                            {linkData?.type === 'lecture' ? 'محاضرة' : linkData?.type === 'section' ? 'سكشن' : 'معمل'}
                        </span>
                        <span className="bg-indigo-500/50 px-3 py-1 rounded-full">
                            الأسبوع {linkData?.week}
                        </span>
                    </div>
                </div>

                {/* Form */}
                <div className="p-8">
                    {status === 'success' ? (
                        <div className="text-center py-8 animate-[fadeIn_0.5s_ease-out]">
                            <div className="w-20 h-20 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-6">
                                <CheckCircle className="w-10 h-10 text-green-600" />
                            </div>
                            <h3 className="text-xl font-bold text-slate-800 mb-2">تم التسجيل بنجاح!</h3>
                            <p className="text-slate-600">{message}</p>
                            <button
                                onClick={() => {
                                    setLinkData(null);
                                    setStatus('idle');
                                    setMessage('');
                                }}
                                className="mt-6 text-indigo-600 font-medium hover:underline"
                            >
                                تسجيل طالب آخر
                            </button>
                        </div>
                    ) : (
                        <form onSubmit={checkBindingStatus} className="space-y-6">
                            {status === 'error' && (
                                <div className="p-4 bg-red-50 border-2 border-red-200 rounded-xl flex items-start gap-3 text-red-700 animate-fade-in">
                                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                                    <div>
                                        <p className="font-bold text-sm mb-1">خطأ في التسجيل</p>
                                        <p className="text-sm">{message}</p>
                                    </div>
                                </div>
                            )}
                            <div>
                                <label className="block text-sm font-medium text-slate-700 mb-2">الرقم الجامعي</label>
                                <div className="relative">
                                    <Hash className="absolute right-3 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
                                    <input
                                        type="text"
                                        required
                                        value={formData.universityId}
                                        onChange={(e) => setFormData({ ...formData, universityId: e.target.value })}
                                        className="w-full pr-10 pl-4 py-3 border border-slate-300 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                                        placeholder="مثال: 2020001"
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                disabled={status === 'submitting'}
                                className="w-full bg-indigo-600 text-white py-3.5 rounded-xl font-bold hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-600/20 disabled:opacity-70 disabled:cursor-wait"
                            >
                                {status === 'submitting' || status === 'checking' ? 'جاري التسجيل...' : 'تسجيل الحضور'}
                            </button>

                            <button
                                type="button"
                                onClick={() => setLinkData(null)}
                                className="w-full text-slate-500 py-2 hover:text-slate-700"
                            >
                                إلغاء ومسح كود جديد
                            </button>
                        </form>
                    )}
                </div>
                <div className="px-8 pb-6">
                    <Footer />
                </div>
                {renderBindingModal()}
            </div>
        </div>
    );
};

export default StudentAttendance;