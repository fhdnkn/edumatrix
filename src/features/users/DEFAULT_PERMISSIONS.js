// Default permissions structure for new users
export const DEFAULT_PERMISSIONS = {
    // Tab-level permissions
    overview_view: true,
    users_manage: false,
    students_manage: false,
    attendance_access: false,
    surveys_access: false,
    schedules_access: false,

    // New tab permissions
    analytics_access: false,
    course_file_access: false,
    academic_guidance_access: false,
    control_work_access: false,
    device_management_access: false,
    quality_accreditation_access: false,
    interactive_link_access: false,
    quick_login_access: false,
    separator_file_access: false,

    // Attendance sub-permissions
    attendance_create_course: false,
    attendance_mark: false,
    attendance_qr_generate: false,
    attendance_reports_view: false,
    attendance_export: false,

    // Surveys sub-permissions
    survey_course_evaluation_view: false,
    survey_student_satisfaction_view: false,
    survey_analyze: false,
    survey_export: false,

    // Schedules sub-permissions
    schedule_lectures_create: false,
    schedule_midterm_create: false,
    schedule_final_create: false,
    schedule_edit: false,
    schedule_delete: false
};

// Admin permissions - all true
export const ADMIN_PERMISSIONS = {
    overview_view: true,
    users_manage: true,
    students_manage: true,
    attendance_access: true,
    surveys_access: true,
    schedules_access: true,

    // New tab permissions
    analytics_access: true,
    course_file_access: true,
    academic_guidance_access: true,
    control_work_access: true,
    device_management_access: true,
    quality_accreditation_access: true,
    interactive_link_access: true,
    quick_login_access: true,
    separator_file_access: true,

    attendance_create_course: true,
    attendance_mark: true,
    attendance_qr_generate: true,
    attendance_reports_view: true,
    attendance_export: true,
    survey_course_evaluation_view: true,
    survey_student_satisfaction_view: true,
    survey_analyze: true,
    survey_export: true,
    schedule_lectures_create: true,
    schedule_midterm_create: true,
    schedule_final_create: true,
    schedule_edit: true,
    schedule_delete: true
};

// Permission categories for UI organization
export const PERMISSION_CATEGORIES = {
    'التبويبات الرئيسية': {
        overview_view: 'نظرة عامة',
        users_manage: 'إدارة المستخدمين',
        students_manage: 'إدارة الطلاب',
        attendance_access: 'حضور وغياب',
        analytics_access: 'التحليلات',
        course_file_access: 'ملف المقرر',
        surveys_access: 'تحليل الاستبيانات',
        schedules_access: 'إنشاء الجداول',
        academic_guidance_access: 'الارشاد الاكاديمي',
        control_work_access: 'اعمال الكنترول',
        device_management_access: 'تفعيل أجهزة',
        quality_accreditation_access: 'الجودة والاعتماد',
        interactive_link_access: 'الرابط التفاعلي',
        quick_login_access: 'الدخول السريع',
        separator_file_access: 'ملف الفواصل'
    },
    'الحضور والغياب': {
        attendance_create_course: 'إنشاء مقرر',
        attendance_mark: 'تسجيل حضور',
        attendance_qr_generate: 'إنشاء رابط QR',
        attendance_reports_view: 'عرض التقارير',
        attendance_export: 'تصدير بيانات'
    },
    'الاستبيانات': {
        survey_course_evaluation_view: 'تقييم المقرر',
        survey_student_satisfaction_view: 'قياس رضا الطلاب',
        survey_analyze: 'تحليل البيانات',
        survey_export: 'تصدير التقارير'
    },
    'الجداول': {
        schedule_lectures_create: 'جداول المحاضرات',
        schedule_midterm_create: 'جداول الميدتيرم',
        schedule_final_create: 'جداول الفاينل',
        schedule_edit: 'تعديل الجداول',
        schedule_delete: 'حذف الجداول'
    }
};
