import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { pb } from '../../lib/pocketbase';

import { User, MoreVertical, Trash2, Shield, X, Check, ChevronLeft, ChevronRight, Eye, ChevronDown, ChevronUp } from 'lucide-react';
import { DEFAULT_PERMISSIONS, ADMIN_PERMISSIONS, PERMISSION_CATEGORIES } from './DEFAULT_PERMISSIONS';
import { saveToCache, loadFromCache, clearCache } from '../../utils/cache';

const Modal = ({ isOpen, onClose, children }) => {
    if (!isOpen) return null;

    return createPortal(
        <div className="fixed inset-0 z-[9999] overflow-y-auto">
            <div className="flex min-h-screen items-center justify-center p-4 text-center sm:p-0">
                <div className="fixed inset-0 bg-black bg-opacity-50 transition-opacity" onClick={onClose} />

                <div className="relative transform rounded-lg bg-white text-right shadow-xl transition-all sm:my-8 sm:w-full sm:max-w-lg">
                    {children}
                </div>
            </div>
        </div>,
        document.body
    );
};

const UsersList = () => {
    const navigate = useNavigate();
    const { refreshProfile } = useAuth();
    const [users, setUsers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [isModalOpen, setIsModalOpen] = useState(false);

    // Action Menu State
    const [activeActionId, setActiveActionId] = useState(null);
    const actionMenuRef = useRef(null);

    // Delete Modal State
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [userToDelete, setUserToDelete] = useState(null);

    // Permissions Modal State
    const [isPermissionsModalOpen, setIsPermissionsModalOpen] = useState(false);
    const [userToEdit, setUserToEdit] = useState(null);
    const [selectedPermissions, setSelectedPermissions] = useState(DEFAULT_PERMISSIONS);

    // Bulk Delete State
    const [selectedUsers, setSelectedUsers] = useState(new Set());
    const [isBulkDeleteModalOpen, setIsBulkDeleteModalOpen] = useState(false);

    // Responsive Table State
    const [expandedRows, setExpandedRows] = useState({});

    const toggleRow = (userId) => {
        setExpandedRows(prev => ({
            ...prev,
            [userId]: !prev[userId]
        }));
    };

    const [newUser, setNewUser] = useState({
        email: '',
        password: '',
        full_name: '',
        department: '',
        position: '',
        permissions: DEFAULT_PERMISSIONS
    });

    // Edit User State
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);
    const [editingUser, setEditingUser] = useState(null);
    const [editFormData, setEditFormData] = useState({
        full_name: '',
        department: '',
        position: '',
        password: '' // Optional new password
    });

    const [impersonationUser, setImpersonationUser] = useState(null);
    const [submitting, setSubmitting] = useState(false);
    const [message, setMessage] = useState({ type: '', text: '' });

    // Pagination State
    const [currentPage, setCurrentPage] = useState(1);
    const ITEMS_PER_PAGE = 10;

    // Calculate Pagination
    const indexOfLastItem = currentPage * ITEMS_PER_PAGE;
    const indexOfFirstItem = indexOfLastItem - ITEMS_PER_PAGE;
    const currentUsers = users.slice(indexOfFirstItem, indexOfLastItem);
    const totalPages = Math.ceil(users.length / ITEMS_PER_PAGE);

    const paginate = (pageNumber) => setCurrentPage(pageNumber);

    useEffect(() => {
        fetchUsers();

        // Close menu when clicking outside
        const handleClickOutside = (event) => {
            if (actionMenuRef.current && !actionMenuRef.current.contains(event.target)) {
                setActiveActionId(null);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const fetchUsers = async () => {
        try {
            const cacheKey = 'users_list_full';

            // 1. Try Cache
            const cachedUsers = loadFromCache(cacheKey);
            if (cachedUsers) {
                setUsers(cachedUsers);
                setLoading(false);
            } else {
                setLoading(true);
            }

            // 2. Fetch Fresh from PocketBase
            const records = await pb.collection('profiles').getFullList({
                sort: '-created'
            });

            // Filter out the main admin user
            const filteredData = (records || []).filter(user => user.email !== 'admin@evamatrix.com');

            // 3. Update State & Cache
            setUsers(filteredData);
            saveToCache(cacheKey, filteredData, 60);

        } catch (error) {
            console.error('Error fetching users:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleAddUser = async (e) => {
        e.preventDefault();
        setSubmitting(true);
        setMessage({ type: '', text: '' });

        try {
            // Create user in PocketBase
            const userData = await pb.collection('users').create({
                email: newUser.email,
                password: newUser.password,
                passwordConfirm: newUser.password,
                name: newUser.full_name
            });

            if (userData) {
                // Create profile with complete data
                try {
                    await pb.collection('profiles').create({
                        id: userData.id,
                        email: newUser.email,
                        full_name: newUser.full_name,
                        department: newUser.department || null,
                        position: newUser.position || null,
                        permissions: newUser.permissions,
                        must_change_password: true,
                        temp_password_set: true
                    });
                } catch (profileError) {
                    console.error('Error creating profile:', profileError);
                    setMessage({ type: 'warning', text: 'تم إنشاء المستخدم ولكن فشل تحديث بعض البيانات.' });
                }

                setMessage({ type: 'success', text: 'تم إنشاء المستخدم بنجاح!' });

                setIsModalOpen(false);
                setNewUser({
                    email: '', password: '', full_name: '', department: '', position: '',
                    permissions: DEFAULT_PERMISSIONS
                });

                // Wait a bit then refresh
                setTimeout(() => fetchUsers(), 1000);
            }
        } catch (error) {
            console.error('Error creating user:', error);
            let errorMsg = 'فشل إنشاء المستخدم';

            if (error.message?.includes('already') || error.data?.email) {
                errorMsg = 'هذا البريد الإلكتروني مسجل بالفعل';
            } else if (error.message?.includes('password') || error.data?.password) {
                errorMsg = 'كلمة المرور يجب أن تكون 6 أحرف على الأقل';
            } else if (error.message) {
                errorMsg = `خطأ: ${error.message}`;
            }

            setMessage({ type: 'error', text: errorMsg });
        } finally {
            setSubmitting(false);
        }
    };

    const confirmDelete = (user) => {
        setUserToDelete(user);
        setIsDeleteModalOpen(true);
        setActiveActionId(null);
    };

    const handleDeleteUser = async () => {
        if (!userToDelete) return;
        setSubmitting(true);
        try {
            // Delete profile first, then user
            try {
                await pb.collection('profiles').delete(userToDelete.id);
            } catch (e) {
                // Profile may not exist, continue
            }
            try {
                await pb.collection('users').delete(userToDelete.id);
            } catch (e) {
                // User auth record deletion
                console.warn('Could not delete auth user:', e);
            }

            setMessage({ type: 'success', text: 'تم حذف المستخدم بنجاح' });
            fetchUsers();
        } catch (error) {
            console.error('Error deleting user:', error);
            setMessage({ type: 'error', text: 'حدث خطأ أثناء حذف المستخدم' });
        } finally {
            setSubmitting(false);
            setIsDeleteModalOpen(false);
            setUserToDelete(null);
        }
    };

    const openPermissionsModal = (user) => {
        setUserToEdit(user);
        // Load existing permissions or defaults
        // Load existing permissions or defaults, merging with current defaults to ensure new keys exist
        setSelectedPermissions({ ...DEFAULT_PERMISSIONS, ...user.permissions });
        setIsPermissionsModalOpen(true);
        setActiveActionId(null);
    };

    const handleUpdatePermissions = async () => {
        if (!userToEdit) return;
        setSubmitting(true);
        console.log('Updating permissions for:', userToEdit.id);
        console.log('New permissions:', selectedPermissions);
        try {
            await pb.collection('profiles').update(userToEdit.id, {
                permissions: selectedPermissions
            });

            console.log('✅ Update successful - permissions saved to database');

            setMessage({ type: 'success', text: 'تم تحديث الصلاحيات بنجاح' });

            console.log('🗑️ Clearing cache...');
            clearCache('users_list');

            console.log('🔄 Fetching updated data...');
            await fetchUsers();
        } catch (error) {
            console.error('Error updating permissions:', error);
            setMessage({ type: 'error', text: 'حدث خطأ أثناء تحديث الصلاحيات' });
        } finally {
            setSubmitting(false);
            setIsPermissionsModalOpen(false);
            setUserToEdit(null);
        }
    };

    const openEditModal = (user) => {
        setEditingUser(user);
        setEditFormData({
            full_name: user.full_name || '',
            department: user.department || '',
            position: user.position || '',
            password: ''
        });
        setIsEditModalOpen(true);
    };

    const handleUpdateUser = async (e) => {
        e.preventDefault();
        if (!editingUser) return;
        setSubmitting(true);
        setMessage({ type: '', text: '' });

        try {
            // 1. Update Profile Data
            await pb.collection('profiles').update(editingUser.id, {
                full_name: editFormData.full_name,
                department: editFormData.department,
                position: editFormData.position
            });

            // 2. Update Password if provided
            if (editFormData.password && editFormData.password.trim() !== '') {
                await pb.collection('users').update(editingUser.id, {
                    password: editFormData.password,
                    passwordConfirm: editFormData.password
                });

                // Force password change on next login
                await pb.collection('profiles').update(editingUser.id, {
                    must_change_password: true,
                    temp_password_set: true
                });
            }

            setMessage({ type: 'success', text: 'تم تحديث بيانات المستخدم بنجاح' });
            setIsEditModalOpen(false);
            setEditingUser(null);
            fetchUsers();

        } catch (error) {
            console.error('Error updating user:', error);
            setMessage({ type: 'error', text: 'حدث خطأ أثناء تحديث البيانات: ' + error.message });
        } finally {
            setSubmitting(false);
        }
    };

    const handleImpersonate = (user) => {
        setImpersonationUser(user);
    };

    const confirmImpersonation = async () => {
        if (impersonationUser) {
            localStorage.setItem('impersonatedUser', JSON.stringify(impersonationUser));
            await refreshProfile();
            navigate('/overview');
        }
    };

    const togglePermission = (key) => {
        setSelectedPermissions(prev => ({
            ...prev,
            [key]: !prev[key]
        }));
    };

    const toggleNewUserPermission = (key) => {
        setNewUser(prev => ({
            ...prev,
            permissions: {
                ...prev.permissions,
                [key]: !prev.permissions[key]
            }
        }));
    };

    const toggleSelectAll = () => {
        if (selectedUsers.size === currentUsers.length) {
            setSelectedUsers(new Set());
        } else {
            setSelectedUsers(new Set(currentUsers.map(u => u.id)));
        }
    };

    const toggleSelectUser = (userId) => {
        const newSelected = new Set(selectedUsers);
        if (newSelected.has(userId)) {
            newSelected.delete(userId);
        } else {
            newSelected.add(userId);
        }
        setSelectedUsers(newSelected);
    };

    const handleBulkDelete = async () => {
        setSubmitting(true);
        try {
            // Delete users using PocketBase
            const deletePromises = Array.from(selectedUsers).map(async (id) => {
                try {
                    await pb.collection('profiles').delete(id);
                } catch (e) { /* profile may not exist */ }
                try {
                    await pb.collection('users').delete(id);
                } catch (e) { /* user may not exist */ }
            });

            await Promise.all(deletePromises);

            setMessage({ type: 'success', text: 'تم حذف المستخدمين المحددين بنجاح' });
            setSelectedUsers(new Set());
            fetchUsers();
        } catch (error) {
            console.error('Error bulk deleting users:', error);
            setMessage({ type: 'error', text: 'حدث خطأ أثناء حذف المستخدمين' });
        } finally {
            setSubmitting(false);
            setIsBulkDeleteModalOpen(false);
        }
    };

    const PermissionCheckbox = ({ label, checked, onChange, description }) => (
        <label className={`flex items-start px-3 py-2 border rounded cursor-pointer transition-colors ${checked ? 'border-indigo-500 bg-indigo-50' : 'border-slate-200 hover:border-indigo-300 hover:bg-slate-50'}`}>
            <div className="flex items-center h-5">
                <input
                    type="checkbox"
                    checked={checked}
                    onChange={onChange}
                    className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                />
            </div>
            <div className="mr-3 text-sm">
                <span className={`block font-medium ${checked ? 'text-indigo-700' : 'text-gray-700'}`}>{label}</span>
                {description && <span className="block text-gray-500 text-xs mt-0.5">{description}</span>}
            </div>
        </label>
    );

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-slate-800">المستخدمين</h1>
                    <p className="text-slate-500 mt-1">إدارة مستخدمي النظام وصلاحياتهم</p>
                </div>
                <div className="flex gap-2">
                    {selectedUsers.size > 0 && (
                        <button
                            onClick={() => setIsBulkDeleteModalOpen(true)}
                            className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2"
                        >
                            <Trash2 className="w-4 h-4" />
                            <span>حذف المحدد ({selectedUsers.size})</span>
                        </button>
                    )}
                    <button
                        onClick={() => setIsModalOpen(true)}
                        className="bg-indigo-600 text-white px-4 py-2 rounded-lg hover:bg-indigo-700 transition-colors flex items-center gap-2"
                    >
                        <User className="w-4 h-4" />
                        <span>إضافة مستخدم</span>
                    </button>
                </div>
            </div>

            {/* Message Alert */}
            {message.text && (
                <div className={`p-4 rounded-lg flex items-center justify-between ${message.type === 'error' ? 'bg-red-50 text-red-700' : 'bg-green-50 text-green-700'}`}>
                    <span>{message.text}</span>
                    <button onClick={() => setMessage({ type: '', text: '' })} className="text-current hover:opacity-70">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            {/* Users Table */}
            <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-visible">
                <div className="overflow-visible">
                    <table className="w-full text-right">
                        <thead className="bg-gray-50 border-b border-gray-200">
                            <tr>
                                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider w-10">
                                    <input
                                        type="checkbox"
                                        checked={currentUsers.length > 0 && selectedUsers.size === currentUsers.length}
                                        onChange={toggleSelectAll}
                                        className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                                    />
                                </th>
                                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">المستخدم</th>
                                <th className="hidden md:table-cell px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">القسم</th>
                                <th className="hidden md:table-cell px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">الوظيفة</th>
                                <th className="hidden md:table-cell px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">الصلاحيات</th>
                                <th className="hidden lg:table-cell px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">تاريخ الانضمام</th>
                                <th className="px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">الإجراءات</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200">
                            {loading ? (
                                <tr>
                                    <td colSpan="7" className="px-6 py-4 text-center text-gray-500">جاري التحميل...</td>
                                </tr>
                            ) : users.length === 0 ? (
                                <tr>
                                    <td colSpan="7" className="px-6 py-4 text-center text-gray-500">لا يوجد مستخدمين</td>
                                </tr>
                            ) : (
                                currentUsers.map((user) => (
                                    <React.Fragment key={user.id}>
                                        <tr className="hover:bg-gray-50 transition-colors relative">
                                            <td className="px-6 py-4 whitespace-nowrap align-top">
                                                <input
                                                    type="checkbox"
                                                    checked={selectedUsers.has(user.id)}
                                                    onChange={() => toggleSelectUser(user.id)}
                                                    className="w-4 h-4 text-indigo-600 border-gray-300 rounded focus:ring-indigo-500"
                                                />
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap">
                                                <div className="flex items-start gap-3">
                                                    {/* Mobile Expand Toggle */}
                                                    <button
                                                        onClick={() => toggleRow(user.id)}
                                                        className="md:hidden mt-1 text-gray-400 hover:text-indigo-600 transition-colors"
                                                    >
                                                        {expandedRows[user.id] ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
                                                    </button>

                                                    <div className="flex items-center">
                                                        <div className="flex-shrink-0 h-10 w-10">
                                                            <div className="h-10 w-10 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-600 font-bold">
                                                                {user.full_name ? user.full_name.charAt(0).toUpperCase() : '?'}
                                                            </div>
                                                        </div>
                                                        <div className="mr-4">
                                                            <div className="text-sm font-medium text-gray-900">{user.full_name || 'مستخدم جديد'}</div>
                                                            <div className="text-sm text-gray-500">{user.email}</div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="hidden md:table-cell px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {user.department || '-'}
                                            </td>
                                            <td className="hidden md:table-cell px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {user.position || '-'}
                                            </td>
                                            <td className="hidden md:table-cell px-6 py-4 whitespace-nowrap text-sm">
                                                <div className="flex flex-wrap gap-1 max-w-xs">
                                                    {user.permissions?.users_manage && <span className="px-2 py-0.5 rounded text-xs bg-purple-100 text-purple-700">إدارة المستخدمين</span>}
                                                    {user.permissions?.students_manage && <span className="px-2 py-0.5 rounded text-xs bg-teal-100 text-teal-700">إدارة الطلاب</span>}
                                                    {user.permissions?.attendance_access && <span className="px-2 py-0.5 rounded text-xs bg-indigo-100 text-indigo-700">حضور وغياب</span>}
                                                    {user.permissions?.surveys_access && <span className="px-2 py-0.5 rounded text-xs bg-blue-100 text-blue-700">تحليل الاستبيانات</span>}
                                                    {user.permissions?.schedules_access && <span className="px-2 py-0.5 rounded text-xs bg-green-100 text-green-700">إنشاء الجداول</span>}

                                                    {!user.permissions?.users_manage &&
                                                        !user.permissions?.attendance_access &&
                                                        !user.permissions?.surveys_access &&
                                                        !user.permissions?.schedules_access &&
                                                        <span className="px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-600">عرض فقط</span>
                                                    }
                                                </div>
                                            </td>
                                            <td className="hidden lg:table-cell px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                {new Date(user.created_at).toLocaleDateString('ar-EG')}
                                            </td>
                                            <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                                                <div className="flex items-center gap-2">
                                                    <button
                                                        onClick={() => handleImpersonate(user)}
                                                        className="p-2 text-indigo-600 hover:bg-indigo-50 rounded-full transition-colors"
                                                        title="المشاهدة كمستخدم"
                                                    >
                                                        <Eye size={18} />
                                                    </button>
                                                    <button
                                                        onClick={() => openEditModal(user)}
                                                        className="p-2 text-green-600 hover:bg-green-50 rounded-full transition-colors"
                                                        title="تعديل البيانات"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-edit"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                                                    </button>
                                                    <button
                                                        onClick={() => openPermissionsModal(user)}
                                                        className="p-2 text-blue-600 hover:bg-blue-50 rounded-full transition-colors"
                                                        title="تعديل الصلاحيات"
                                                    >
                                                        <Shield size={18} />
                                                    </button>
                                                    <button
                                                        onClick={() => confirmDelete(user)}
                                                        className="p-2 text-red-600 hover:bg-red-50 rounded-full transition-colors"
                                                        title="حذف المستخدم"
                                                    >
                                                        <Trash2 size={18} />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                        {/* Expanded Details Row for Mobile */}
                                        {expandedRows[user.id] && (
                                            <tr className="md:hidden bg-gray-50/50">
                                                <td colSpan="7" className="px-6 py-4">
                                                    <div className="grid grid-cols-1 gap-4 text-sm">
                                                        <div className="grid grid-cols-3 gap-2">
                                                            <div className="font-medium text-gray-600">القسم:</div>
                                                            <div className="col-span-2 text-gray-900">{user.department || '-'}</div>
                                                        </div>
                                                        <div className="grid grid-cols-3 gap-2">
                                                            <div className="font-medium text-gray-600">الوظيفة:</div>
                                                            <div className="col-span-2 text-gray-900">{user.position || '-'}</div>
                                                        </div>
                                                        <div className="grid grid-cols-3 gap-2">
                                                            <div className="font-medium text-gray-600">تاريخ الانضمام:</div>
                                                            <div className="col-span-2 text-gray-900">{new Date(user.created_at).toLocaleDateString('ar-EG')}</div>
                                                        </div>
                                                        <div>
                                                            <div className="font-medium text-gray-600 mb-2">الصلاحيات:</div>
                                                            <div className="flex flex-wrap gap-1">
                                                                {user.permissions?.users_manage && <span className="px-2 py-0.5 rounded text-xs bg-purple-100 text-purple-700">إدارة المستخدمين</span>}
                                                                {user.permissions?.students_manage && <span className="px-2 py-0.5 rounded text-xs bg-teal-100 text-teal-700">إدارة الطلاب</span>}
                                                                {user.permissions?.attendance_access && <span className="px-2 py-0.5 rounded text-xs bg-indigo-100 text-indigo-700">حضور وغياب</span>}
                                                                {user.permissions?.surveys_access && <span className="px-2 py-0.5 rounded text-xs bg-blue-100 text-blue-700">تحليل الاستبيانات</span>}
                                                                {user.permissions?.schedules_access && <span className="px-2 py-0.5 rounded text-xs bg-green-100 text-green-700">إنشاء الجداول</span>}

                                                                {!user.permissions?.users_manage &&
                                                                    !user.permissions?.attendance_access &&
                                                                    !user.permissions?.surveys_access &&
                                                                    !user.permissions?.schedules_access &&
                                                                    <span className="px-2 py-0.5 rounded text-xs bg-gray-100 text-gray-600">عرض فقط</span>
                                                                }
                                                            </div>
                                                        </div>
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                    </React.Fragment>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Controls */}
                {users.length > ITEMS_PER_PAGE && (
                    <div className="flex items-center justify-between border-t border-gray-200 bg-white px-4 py-3 sm:px-6 mt-4 rounded-b-lg">
                        <div className="flex flex-1 justify-between sm:hidden">
                            <button
                                onClick={() => paginate(currentPage - 1)}
                                disabled={currentPage === 1}
                                className={`relative inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : ''}`}
                            >
                                السابق
                            </button>
                            <button
                                onClick={() => paginate(currentPage + 1)}
                                disabled={currentPage === totalPages}
                                className={`relative ml-3 inline-flex items-center rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : ''}`}
                            >
                                التالي
                            </button>
                        </div>
                        <div className="hidden sm:flex sm:flex-1 sm:items-center sm:justify-between">
                            <div>
                                <p className="text-sm text-gray-700">
                                    عرض <span className="font-medium">{indexOfFirstItem + 1}</span> إلى <span className="font-medium">{Math.min(indexOfLastItem, users.length)}</span> من <span className="font-medium">{users.length}</span> مستخدم
                                </p>
                            </div>
                            <div>
                                <nav className="isolate inline-flex -space-x-px rounded-md shadow-sm" aria-label="Pagination">
                                    <button
                                        onClick={() => paginate(currentPage - 1)}
                                        disabled={currentPage === 1}
                                        className={`relative inline-flex items-center rounded-r-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 ${currentPage === 1 ? 'opacity-50 cursor-not-allowed' : ''}`}
                                    >
                                        <span className="sr-only">السابق</span>
                                        <ChevronLeft className="h-5 w-5" aria-hidden="true" />
                                    </button>

                                    {[...Array(totalPages)].map((_, index) => (
                                        <button
                                            key={index + 1}
                                            onClick={() => paginate(index + 1)}
                                            aria-current={currentPage === index + 1 ? 'page' : undefined}
                                            className={`relative inline-flex items-center px-4 py-2 text-sm font-semibold ${currentPage === index + 1
                                                ? 'z-10 bg-indigo-600 text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600'
                                                : 'text-gray-900 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0'
                                                }`}
                                        >
                                            {index + 1}
                                        </button>
                                    ))}

                                    <button
                                        onClick={() => paginate(currentPage + 1)}
                                        disabled={currentPage === totalPages}
                                        className={`relative inline-flex items-center rounded-l-md px-2 py-2 text-gray-400 ring-1 ring-inset ring-gray-300 hover:bg-gray-50 focus:z-20 focus:outline-offset-0 ${currentPage === totalPages ? 'opacity-50 cursor-not-allowed' : ''}`}
                                    >
                                        <span className="sr-only">التالي</span>
                                        <ChevronRight className="h-5 w-5" aria-hidden="true" />
                                    </button>
                                </nav>
                            </div>
                        </div>
                    </div>
                )}
            </div>

            {/* Edit User Modal */}
            <Modal isOpen={isEditModalOpen} onClose={() => setIsEditModalOpen(false)}>
                <div className="p-6">
                    <h2 className="text-xl font-bold text-gray-900 mb-4">تعديل بيانات المستخدم</h2>
                    <form onSubmit={handleUpdateUser} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">الاسم الكامل</label>
                            <input
                                type="text"
                                required
                                value={editFormData.full_name}
                                onChange={(e) => setEditFormData({ ...editFormData, full_name: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">القسم</label>
                                <input
                                    type="text"
                                    value={editFormData.department}
                                    onChange={(e) => setEditFormData({ ...editFormData, department: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">الوظيفة</label>
                                <input
                                    type="text"
                                    value={editFormData.position}
                                    onChange={(e) => setEditFormData({ ...editFormData, position: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                />
                            </div>
                        </div>

                        <div className="border-t pt-4 mt-4">
                            <h3 className="text-sm font-bold text-gray-900 mb-2">تغيير كلمة المرور (اختياري)</h3>
                            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3 mb-3">
                                <p className="text-xs text-yellow-800">
                                    تنبيه: عند تغيير كلمة المرور من هنا، سيتم تعيينها كـ "كلمة مرور مؤقتة" وسيُطلب من المستخدم تغييرها عند تسجيل الدخول القادم.
                                </p>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">كلمة المرور الجديدة</label>
                                <input
                                    type="password"
                                    minLength={6}
                                    placeholder="اتركها فارغة إذا لم ترد التغيير"
                                    value={editFormData.password}
                                    onChange={(e) => setEditFormData({ ...editFormData, password: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                />
                            </div>
                        </div>

                        <div className="flex gap-3 mt-6">
                            <button
                                type="button"
                                onClick={() => setIsEditModalOpen(false)}
                                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                            >
                                إلغاء
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="flex-1 px-4 py-2 text-white bg-green-600 hover:bg-green-700 rounded-lg transition-colors disabled:opacity-50"
                            >
                                {submitting ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                            </button>
                        </div>
                    </form>
                </div>
            </Modal>

            {/* Add User Modal */}
            <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)}>
                <div className="p-6">
                    <h2 className="text-xl font-bold text-gray-900 mb-4">إضافة مستخدم جديد</h2>
                    <form onSubmit={handleAddUser} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">الاسم الكامل</label>
                            <input
                                type="text"
                                required
                                value={newUser.full_name}
                                onChange={(e) => setNewUser({ ...newUser, full_name: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">البريد الإلكتروني</label>
                            <input
                                type="email"
                                required
                                value={newUser.email}
                                onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">كلمة المرور</label>
                            <input
                                type="password"
                                required
                                minLength={6}
                                value={newUser.password}
                                onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">القسم</label>
                                <input
                                    type="text"
                                    value={newUser.department}
                                    onChange={(e) => setNewUser({ ...newUser, department: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">الوظيفة</label>
                                <input
                                    type="text"
                                    value={newUser.position}
                                    onChange={(e) => setNewUser({ ...newUser, position: e.target.value })}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500"
                                />
                            </div>
                        </div>

                        <div className="border-t pt-4 mt-4">
                            <label className="block text-sm font-medium text-gray-700 mb-3">الصلاحيات</label>
                            <div className="space-y-4 max-h-96 overflow-y-auto">
                                {Object.entries(PERMISSION_CATEGORIES).map(([category, permissions]) => (
                                    <div key={category} className="border border-slate-200 rounded-lg p-3">
                                        <h4 className="font-medium text-slate-800 mb-2 text-sm">{category}</h4>
                                        <div className="space-y-2">
                                            {Object.entries(permissions).map(([key, label]) => (
                                                <PermissionCheckbox
                                                    key={key}
                                                    label={label}
                                                    checked={newUser.permissions[key] || false}
                                                    onChange={() => toggleNewUserPermission(key)}
                                                />
                                            ))}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="flex gap-3 mt-6">
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                            >
                                إلغاء
                            </button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="flex-1 px-4 py-2 text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors disabled:opacity-50"
                            >
                                {submitting ? 'جاري الإضافة...' : 'إضافة المستخدم'}
                            </button>
                        </div>
                    </form>
                </div>
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal isOpen={isDeleteModalOpen} onClose={() => setIsDeleteModalOpen(false)}>
                <div className="p-6 text-center">
                    <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Trash2 className="w-6 h-6 text-red-600" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">حذف المستخدم</h3>
                    <p className="text-gray-500 mb-6">
                        هل أنت متأكد من رغبتك في حذف المستخدم
                        <span className="font-bold text-gray-800 mx-1">{userToDelete?.full_name}</span>؟
                        لا يمكن التراجع عن هذا الإجراء.
                    </p>
                    <div className="flex gap-3">
                        <button
                            onClick={() => setIsDeleteModalOpen(false)}
                            className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                        >
                            إلغاء
                        </button>
                        <button
                            onClick={handleDeleteUser}
                            disabled={submitting}
                            className="flex-1 px-4 py-2 text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
                        >
                            {submitting ? 'جاري الحذف...' : 'حذف'}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Bulk Delete Confirmation Modal */}
            <Modal isOpen={isBulkDeleteModalOpen} onClose={() => setIsBulkDeleteModalOpen(false)}>
                <div className="p-6 text-center">
                    <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Trash2 className="w-6 h-6 text-red-600" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">حذف المستخدمين المحددين</h3>
                    <p className="text-gray-500 mb-6">
                        هل أنت متأكد من رغبتك في حذف <span className="font-bold text-gray-800 mx-1">{selectedUsers.size}</span> مستخدم؟
                        لا يمكن التراجع عن هذا الإجراء.
                    </p>
                    <div className="flex gap-3">
                        <button
                            onClick={() => setIsBulkDeleteModalOpen(false)}
                            className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                        >
                            إلغاء
                        </button>
                        <button
                            onClick={handleBulkDelete}
                            disabled={submitting}
                            className="flex-1 px-4 py-2 text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors"
                        >
                            {submitting ? 'جاري الحذف...' : 'حذف الكل'}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Permissions Modal */}
            <Modal isOpen={isPermissionsModalOpen} onClose={() => setIsPermissionsModalOpen(false)}>
                <div className="p-6">
                    <div className="flex items-center justify-between mb-6">
                        <h3 className="text-xl font-bold text-gray-900">تعديل الصلاحيات</h3>
                        <button onClick={() => setIsPermissionsModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                            <X className="w-5 h-5" />
                        </button>
                    </div>

                    <div className="mb-6">
                        <p className="text-sm text-gray-500 mb-4">
                            تحديد الصلاحيات للمستخدم: <span className="font-bold text-gray-800">{userToEdit?.full_name}</span>
                        </p>

                        <div className="space-y-4 max-h-[60vh] overflow-y-auto">
                            {Object.entries(PERMISSION_CATEGORIES).map(([category, permissions]) => (
                                <div key={category} className="border border-slate-200 rounded-lg p-3">
                                    <h4 className="font-medium text-slate-800 mb-2 text-sm">{category}</h4>
                                    <div className="space-y-2">
                                        {Object.entries(permissions).map(([key, label]) => (
                                            <PermissionCheckbox
                                                key={key}
                                                label={label}
                                                checked={selectedPermissions[key] || false}
                                                onChange={() => togglePermission(key)}
                                            />
                                        ))}
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="flex gap-3">
                        <button
                            onClick={() => setIsPermissionsModalOpen(false)}
                            className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                        >
                            إلغاء
                        </button>
                        <button
                            onClick={handleUpdatePermissions}
                            disabled={submitting}
                            className="flex-1 px-4 py-2 text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
                        >
                            {submitting ? 'جاري الحفظ...' : 'حفظ التغييرات'}
                        </button>
                    </div>
                </div>
            </Modal>

            {/* Impersonation Confirmation Modal */}
            <Modal isOpen={!!impersonationUser} onClose={() => setImpersonationUser(null)}>
                <div className="p-6 text-center">
                    <div className="w-12 h-12 bg-indigo-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <Eye className="w-6 h-6 text-indigo-600" />
                    </div>
                    <h3 className="text-lg font-bold text-gray-900 mb-2">تأكيد المشاهدة</h3>
                    <p className="text-gray-500 mb-6">
                        هل تريد عرض النظام كما يراه المستخدم
                        <span className="font-bold text-gray-800 mx-1">{impersonationUser?.full_name || impersonationUser?.email}</span>؟
                    </p>
                    <div className="flex gap-3">
                        <button
                            onClick={() => setImpersonationUser(null)}
                            className="flex-1 px-4 py-2 text-gray-700 bg-gray-100 hover:bg-gray-200 rounded-lg transition-colors"
                        >
                            إلغاء
                        </button>
                        <button
                            onClick={confirmImpersonation}
                            className="flex-1 px-4 py-2 text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors"
                        >
                            تأكيد المشاهدة
                        </button>
                    </div>
                </div>
            </Modal>
        </div>
    );
};

export default UsersList;
