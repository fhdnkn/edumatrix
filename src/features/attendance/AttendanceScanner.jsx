import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { X, ZoomIn, ZoomOut } from 'lucide-react';

// AttendanceScanner — fixed and hardened
// Key fixes compared to previous version:
// - Ensure Html5Qrcode instance is created exactly once and always exists before calling `start()`
// - Avoid re-initializing camera when zoomLevel changes by separating concerns
// - Use refs for latest callbacks (onScanSuccess/onError) to avoid restarting effect
// - Guard all async camera operations with isMountedRef checks to avoid races
// - Safer MutationObserver setup (only observe if target exists)
// - Improved cleanup: stop -> clear only when instance exists and was started

export default function AttendanceScanner({ onScanSuccess, onClose, onError }) {
    const html5QrCodeRef = useRef(null); // single Html5Qrcode instance
    const isMountedRef = useRef(false);
    const isScanningRef = useRef(false);

    // Keep latest callbacks in refs so we don't need to re-create camera effect when props change
    const onScanSuccessRef = useRef(onScanSuccess);
    const onErrorRef = useRef(onError);
    useEffect(() => { onScanSuccessRef.current = onScanSuccess; }, [onScanSuccess]);
    useEffect(() => { onErrorRef.current = onError; }, [onError]);

    const [zoomLevel, setZoomLevel] = useState(1);

    // Create and start camera once on mount
    useEffect(() => {
        isMountedRef.current = true;
        const scannerId = 'reader';

        // instantiate once
        if (!html5QrCodeRef.current) {
            try {
                html5QrCodeRef.current = new Html5Qrcode(scannerId);
            } catch (err) {
                console.error('Failed to create Html5Qrcode instance', err);
                if (onErrorRef.current) onErrorRef.current('camera_error');
                return; // cannot continue
            }
        }

        const html5QrCode = html5QrCodeRef.current;



        // Helper to start with camera constraints
        const tryStartWithConfig = async (constraints, label) => {
            if (!isMountedRef.current) return false;
            if (!html5QrCode) return false;

            // Prepare configuration for html5-qrcode
            const config = {
                fps: 30, // 30 FPS is standard and stable. Higher values (60) can crash scanning on mid-range devices.
                // Restrict scan to central box to significantly reduce processing load per frame
                qrbox: (viewfinderWidth, viewfinderHeight) => {
                    const minDim = Math.min(viewfinderWidth, viewfinderHeight);
                    const size = Math.min(minDim * 0.85, 300); // 300px scanning box
                    return { width: size, height: size };
                },
                disableFlip: false,
                formatsToSupport: [0], // QR_CODE only
                experimentalFeatures: {
                    useBarCodeDetectorIfSupported: true
                }
            };

            // Determine identifiers (arg 1) vs videoConstraints (arg 2)
            let cameraIdOrConfig = { facingMode: "environment" }; // Default identifier

            if (typeof constraints === 'object' && constraints !== null) {
                // Pass full constraints to config.videoConstraints
                config.videoConstraints = constraints;

                // Extract identifier for arg 1 (must be single key object or string)
                if (constraints.facingMode) {
                    cameraIdOrConfig = { facingMode: constraints.facingMode };
                }
            } else if (typeof constraints === 'string') {
                cameraIdOrConfig = constraints; // Device ID
            }
            // If constraints is boolean/other, stick to default identifier

            try {
                // Double-check instance still present
                if (!html5QrCodeRef.current) return false;

                await html5QrCode.start(
                    cameraIdOrConfig,
                    config,
                    (decodedText, decodedResult) => {
                        // On successful scan: stop scanning to avoid duplicates
                        try {
                            // mark not scanning immediately
                            isScanningRef.current = false;
                            // stop async but don't block the callback
                            html5QrCode.stop().catch(() => { });
                        } catch (e) { }

                        // call latest onScanSuccess
                        if (onScanSuccessRef.current) onScanSuccessRef.current(decodedText, decodedResult);
                    },
                    (err) => {
                        // ignore frame-level parse errors
                    }
                );

                // ensure we didn't unmount between start and now
                if (!isMountedRef.current) {
                    try { await html5QrCode.stop(); } catch (e) { }
                    return false;
                }

                isScanningRef.current = true;
                console.log(`✅ Camera started with: ${label}`);
                return true;
            } catch (err) {
                console.warn(`⚠️ Camera attempt failed (${label}):`, err);
                const name = err && (err.name || err.error || err.message);
                if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
                    // bubble up permission error
                    throw err;
                }
                return false;
            }
        };

        // progressive startup sequence
        (async () => {
            try {
                // Step 0: Check for cameras explicitly
                try {
                    const devices = await Html5Qrcode.getCameras();
                    if (!devices || devices.length === 0) {
                        console.error("No camera devices found.");
                        throw new Error("No camera devices found");
                    }
                    console.log("📸 Available Devices:", devices);
                } catch (deviceErr) {
                    console.error("Error listing devices:", deviceErr);
                    // If we can't list devices, it's likely a permission issue or unsupported browser
                    // preventing us from even asking. We'll proceed to try starting anyway,
                    // as some browsers shield this API.
                }

                // 1 - Full HD (1080p) - Best Quality (Priority for Huawei/Samsung)
                // Removed 'min' and 'advanced' to prevent crashes on OPPO/ColorOS
                const fullHdConstraints = {
                    facingMode: { ideal: 'environment' },
                    width: { ideal: 1920 },
                    height: { ideal: 1080 },
                    frameRate: { ideal: 60 }
                };

                if (!isMountedRef.current) return;
                console.log('📸 Attempting Full HD...');
                if (await tryStartWithConfig(fullHdConstraints, 'Full HD (1080p)')) return;

                // 2 - HD (720p) - Safe Standard High Res
                if (isScanningRef.current) return;
                await new Promise(r => setTimeout(r, 500));
                if (!isMountedRef.current || isScanningRef.current) return;

                const hdConstraints = {
                    facingMode: { ideal: 'environment' },
                    width: { ideal: 1280 },
                    height: { ideal: 720 }
                };
                if (await tryStartWithConfig(hdConstraints, 'HD (720p)')) return;

                // 3 - Standard Fallback (VGA)
                if (isScanningRef.current) return;
                await new Promise(r => setTimeout(r, 800));

                // Removed Forced Resolution to prevent crashes

                // 4 - Last Resort: Any Environment Camera
                if (isScanningRef.current) return;
                if (await tryStartWithConfig({ facingMode: 'environment' }, 'Basic Environment')) return;

                if (isMountedRef.current) {
                    // none started
                    throw new Error('Failed to start camera after all attempts');
                }
            } catch (err) {
                if (!isMountedRef.current) return;
                console.error('❌ Critical Camera Error:', err);
                const name = err && (err.name || err.error || err.message);
                if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
                    if (onErrorRef.current) onErrorRef.current('camera_permission_denied');
                } else {
                    if (onErrorRef.current) onErrorRef.current('camera_error');
                }
            }
        })();

        // Observe the #reader node only if it exists
        let observer = null;
        const target = document.getElementById(scannerId);
        if (target) {
            observer = new MutationObserver(() => {
                const video = document.querySelector('#reader video');
                if (video) {
                    video.style.transition = 'transform 0.25s ease';
                    video.style.transformOrigin = 'center center';
                    video.style.transform = `scale(${zoomLevel})`;
                }
            });
            try {
                observer.observe(target, { childList: true, subtree: true });
            } catch (e) {
                console.warn('Observer failed to attach', e);
            }
        }

        // cleanup on unmount
        return () => {
            isMountedRef.current = false;

            try { if (observer) observer.disconnect(); } catch (e) { }

            // Cleanup scanner safely
            const cleanup = async () => {
                try {
                    const scanner = html5QrCodeRef.current;
                    if (!scanner) return;

                    // Only stop if we started scanning
                    if (isScanningRef.current) {
                        try {
                            await scanner.stop();
                        } catch (stopErr) {
                            // Ignore stop errors during cleanup
                        }
                    }

                    // Clear scanner state
                    try {
                        await scanner.clear();
                    } catch (clearErr) {
                        // Ignore clear errors during cleanup
                    }
                } catch (err) {
                    // Ignore all cleanup errors
                }
            };

            cleanup();
        };
    }, []); // run once on mount

    // Apply zoom to video when zoomLevel changes (separate effect)
    useEffect(() => {
        const video = document.querySelector('#reader video');
        if (video) {
            video.style.transition = 'transform 0.25s ease';
            video.style.transformOrigin = 'center center';
            video.style.transform = `scale(${zoomLevel})`;
            // Force the video to cover the container
            video.style.width = '100%';
            video.style.height = '100%';
            video.style.objectFit = 'cover';
        }
    }, [zoomLevel]);



    return (
        <div className="fixed inset-0 bg-black z-50" dir="rtl">
            <div className="relative w-full h-full">
                <div id="reader" className="w-full h-full bg-black"></div>

                <div className="absolute top-0 left-0 right-0 bg-gradient-to-b from-black/80 via-black/40 to-transparent p-6 pt-safe z-10">
                    <div className="relative flex flex-col items-center justify-center">
                        <h2 className="text-white font-extrabold text-3xl tracking-tight drop-shadow-md font-sans mb-1">
                            EduMatrix <span className="text-indigo-400">Scan</span>
                        </h2>
                        <div className="text-white/60 text-xs font-medium tracking-wide flex items-center gap-1">
                            <span>© Ahmed Ibrahim</span>
                        </div>

                        <button onClick={onClose} className="absolute top-1 right-0 w-10 h-10 bg-white/10 backdrop-blur-md rounded-full flex items-center justify-center text-white hover:bg-white/20 transition-all active:scale-95">
                            <X className="w-6 h-6" />
                        </button>
                    </div>
                </div>

                <div className="absolute inset-0 pointer-events-none z-0 flex items-center justify-center">
                    {/* Increased size: 85% width, max 400px */}
                    <div className="relative w-[85%] max-w-[400px] aspect-square">
                        <div className="absolute top-0 left-0 w-10 h-10 border-t-4 border-l-4 border-white rounded-tl-xl drop-shadow-lg"></div>
                        <div className="absolute top-0 right-0 w-10 h-10 border-t-4 border-r-4 border-white rounded-tr-xl drop-shadow-lg"></div>
                        <div className="absolute bottom-0 left-0 w-10 h-10 border-b-4 border-l-4 border-white rounded-bl-xl drop-shadow-lg"></div>
                        <div className="absolute bottom-0 right-0 w-10 h-10 border-b-4 border-r-4 border-white rounded-br-xl drop-shadow-lg"></div>
                        {/* Improved Scan Line: Gradient + Stronger Glow */}
                        <div className="absolute left-0 right-0 h-1 bg-gradient-to-r from-transparent via-red-500 to-transparent shadow-[0_0_20px_rgba(239,68,68,1)] animate-[scanLine_2s_ease-in-out_infinite] opacity-90 rounded-full"></div>
                    </div>
                </div>

                <div className="absolute bottom-0 left-0 right-0 p-6 pb-8 bg-gradient-to-t from-black/80 via-black/50 to-transparent z-10 flex flex-col gap-4 items-center">
                    <div className="text-white/90 text-sm font-medium bg-black/40 backdrop-blur-md px-4 py-2 rounded-full border border-white/10 shadow-lg">وجه الكاميرا نحو رمز الاستجابة السريع</div>

                    <div className="w-full max-w-xs px-4 flex items-center gap-4">
                        <ZoomOut className="w-5 h-5 text-white/70" />
                        <input
                            type="range"
                            min="1"
                            max="5"
                            step="0.1"
                            value={zoomLevel}
                            onChange={(e) => setZoomLevel(parseFloat(e.target.value))}
                            className="w-full h-2 bg-white/20 rounded-lg appearance-none cursor-pointer accent-white hover:accent-indigo-400 active:accent-indigo-500 transition-all"
                        />
                        <ZoomIn className="w-5 h-5 text-white/70" />
                    </div>

                    <div className="text-white font-mono text-sm font-bold bg-white/10 px-3 py-1 rounded-full border border-white/10 backdrop-blur-sm">
                        {zoomLevel.toFixed(1)}x
                    </div>
                </div>
            </div>

            <style>{`
                @keyframes scanLine { 0% { top: 0%; opacity: 0; } 10% { opacity: 1; } 90% { opacity: 1; } 100% { top: 100%; opacity: 0; } }
                /* Hide html5-qrcode built-in shader overlay and border */
                #reader__scan_region {
                    display: none !important; 
                }
                #reader div {
                   box-shadow: none !important;
                   border: none !important;
                }
                /* Target the specific shaded region div usually added by the library */
                #reader > div:last-child {
                    display: none !important; 
                }

                #reader video { 
                    object-fit: cover !important; 
                    width: 100% !important; 
                    height: 100% !important;
                }
            `}</style>
        </div>
    );
}
