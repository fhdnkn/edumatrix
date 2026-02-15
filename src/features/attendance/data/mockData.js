export const MOCK_COURSES = [
    {
        id: 'c1',
        code: 'CS101',
        name: 'مقدمة في علوم الحاسب',
        department: 'علوم الحاسب',
        semester: 'الخريف 2024',
        instructor_id: 'user1'
    },
    {
        id: 'c2',
        code: 'IS203',
        name: 'نظم المعلومات الإدارية',
        department: 'نظم المعلومات',
        semester: 'الخريف 2024',
        instructor_id: 'user1'
    },
    {
        id: 'c3',
        code: 'IT305',
        name: 'شبكات الحاسب',
        department: 'تكنولوجيا المعلومات',
        semester: 'الخريف 2024',
        instructor_id: 'user1'
    }
];

export const MOCK_STUDENTS = [
    { id: 's1', name: 'أحمد محمد علي', university_id: '2020001', email: 'ahmed@example.com' },
    { id: 's2', name: 'سارة إبراهيم حسن', university_id: '2020002', email: 'sara@example.com' },
    { id: 's3', name: 'محمد محمود السيد', university_id: '2020003', email: 'mohamed@example.com' },
    { id: 's4', name: 'نور علي كمال', university_id: '2020004', email: 'nour@example.com' },
    { id: 's5', name: 'كريم عادل يوسف', university_id: '2020005', email: 'kareem@example.com' },
    { id: 's6', name: 'ياسمين جمال الدين', university_id: '2020006', email: 'yasmin@example.com' },
    { id: 's7', name: 'عمر خالد توفيق', university_id: '2020007', email: 'omar@example.com' },
    { id: 's8', name: 'هبة الله مصطفى', university_id: '2020008', email: 'heba@example.com' },
];

// Enrollments: All students in all courses for simplicity
export const MOCK_ENROLLMENTS = MOCK_COURSES.flatMap(course =>
    MOCK_STUDENTS.map(student => ({
        course_id: course.id,
        student_id: student.id
    }))
);

export const MOCK_ATTENDANCE_LOGS = [
    // Some initial data for testing warnings
    { id: 'a1', course_id: 'c1', student_id: 's1', date: '2024-10-01', type: 'lecture', status: 'absent' },
    { id: 'a2', course_id: 'c1', student_id: 's1', date: '2024-10-08', type: 'lecture', status: 'absent' },
    { id: 'a3', course_id: 'c1', student_id: 's1', date: '2024-10-15', type: 'lecture', status: 'absent' }, // 3 absences -> Warning?
    { id: 'a4', course_id: 'c1', student_id: 's2', date: '2024-10-01', type: 'lecture', status: 'present' },
];

export const MOCK_GRADE_ITEMS = [
    { id: 'g1', course_id: 'c1', name: 'كويز 1', max_score: 5 },
    { id: 'g2', course_id: 'c1', name: 'ميدتيرم', max_score: 15 },
    { id: 'g3', course_id: 'c1', name: 'تكليف 1', max_score: 5 },
    { id: 'g4', course_id: 'c1', name: 'المشاركة', max_score: 5 },
];

export const MOCK_STUDENT_GRADES = [
    { id: 'sg1', grade_item_id: 'g1', student_id: 's1', score: 4 },
    { id: 'sg2', grade_item_id: 'g2', student_id: 's1', score: 12 },
];
