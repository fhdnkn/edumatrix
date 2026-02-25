import React, { createContext, useContext, useEffect, useState } from 'react';
import pb from '../lib/pocketbase';

const AuthContext = createContext({});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
    const [user, setUser] = useState(pb.authStore.record);
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [impersonatedUser, setImpersonatedUser] = useState(null);
    const [initialCheckDone, setInitialCheckDone] = useState(false);

    useEffect(() => {
        // Check if this is a new browser session (not remembered)
        const checkSessionPersistence = () => {
            const rememberMe = localStorage.getItem('rememberMe') === 'true';
            const hadTempSession = sessionStorage.getItem('tempSession') === 'true';

            if (!rememberMe && !hadTempSession) {
                const hasStoredAuth = localStorage.getItem('pocketbase_auth');
                if (hasStoredAuth && !rememberMe) {
                    console.log('Clearing session - user did not choose to be remembered');
                    pb.authStore.clear();
                    return;
                }
            }
        };

        checkSessionPersistence();

        // Check current auth state
        const currentUser = pb.authStore.record;
        setUser(currentUser);
        setInitialCheckDone(true);

        if (!currentUser) {
            setLoading(false);
        }

        // Listen for auth changes
        const unsubscribe = pb.authStore.onChange((token, record) => {
            const newUser = record || null;

            if (newUser?.id !== user?.id) {
                setUser(newUser);
                setProfile(null);
                setImpersonatedUser(null);

                if (!newUser) {
                    setLoading(false);
                } else {
                    setLoading(true);
                }
            }
        });

        return () => unsubscribe();
    }, []);

    const fetchProfile = async () => {
        if (user) {
            try {
                // Check for impersonation
                const impersonatedUserStr = localStorage.getItem('impersonatedUser');
                let targetUserId = user.id;

                if (impersonatedUserStr) {
                    try {
                        const impUser = JSON.parse(impersonatedUserStr);
                        setImpersonatedUser(impUser);
                        targetUserId = impUser.id;
                    } catch (e) {
                        console.error('Error parsing impersonated user', e);
                        setImpersonatedUser(null);
                    }
                } else {
                    setImpersonatedUser(null);
                }

                try {
                    // Search by user relation field (not by ID)
                    const profileData = await pb.collection('profiles').getFirstListItem(`user="${targetUserId}"`);
                    setProfile(profileData);
                } catch (error) {
                    // Profile not found - create one
                    if (error.status === 404) {
                        try {
                            const profileData = await pb.collection('profiles').create({
                                user: targetUserId,
                                email: user.email,
                                full_name: user.name || user.email,
                                role: 'instructor',
                                permissions: { overview_view: true, attendance_access: true }
                            });
                            setProfile(profileData);
                        } catch (createError) {
                            console.error('Error creating profile:', createError);
                            setProfile({ permissions: { overview_view: true } });
                        }
                    } else {
                        console.error('Error fetching profile:', error);
                        setProfile({ permissions: { overview_view: true } });
                    }
                }
            } catch (error) {
                console.error('Profile fetch error:', error);
                setProfile({ permissions: { overview_view: true } });
            } finally {
                setLoading(false);
            }
        } else {
            setProfile(null);
            setImpersonatedUser(null);
            if (initialCheckDone) {
                setLoading(false);
            }
        }
    };

    // Fetch profile separately when user changes or initial check completes
    useEffect(() => {
        fetchProfile();
    }, [user, initialCheckDone]);

    const signIn = async (email, password) => {
        const authData = await pb.collection('users').authWithPassword(email, password);
        return authData;
    };

    const signOut = async () => {
        pb.authStore.clear();
        localStorage.removeItem('isQuickLogin');
        localStorage.removeItem('rememberMe');
        sessionStorage.removeItem('tempSession');
        setProfile(null);
        setImpersonatedUser(null);
    };

    const value = {
        user,
        profile,
        impersonatedUser,
        permissions: profile?.permissions || { overview_view: true },
        signIn,
        signOut,
        loading,
        refreshProfile: fetchProfile,
    };

    return (
        <AuthContext.Provider value={value}>
            {!initialCheckDone ? (
                <div className="flex items-center justify-center min-h-screen bg-slate-50">
                    <div className="w-8 h-8 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin"></div>
                </div>
            ) : (
                children
            )}
        </AuthContext.Provider>
    );
};
