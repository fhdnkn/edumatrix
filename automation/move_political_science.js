const fs = require('fs');
const path = require('path');

// المسارات
const sourceDir = 'E:\\Fall 2025';
const targetDir = path.join(sourceDir, 'قسم العلوم السياسية');

// الأكواد المطلوبة (تم تنظيفها وإضافة الاحتمالات)
const codesToMove = [
    "POL101",
    "POL202", "POL-202",
    "HM006", "HM.006",
    "POL203", "POL-203",
    "HM009", "HM.009",
    "POL421",
    "POL422", "POL-422",
    "POL429"
];

function moveFiles() {
    // 1. إنشاء المجلد الجديد
    if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
        console.log(`📁 تم إنشاء المجلد: ${targetDir}`);
    }

    console.log('📦 جاري نقل الملفات...\n');
    let movedCount = 0;

    // قراءة الملفات من المصدر
    let files = [];
    try {
        files = fs.readdirSync(sourceDir);
    } catch (e) {
        console.error(`❌ خطأ في قراءة المصدر: ${e.message}`);
        return;
    }

    // 2. البحث والنقل
    codesToMove.forEach(code => {
        // تنظيف الكود للبحث (إزالة النقاط والمسافات الزائدة للمقارنة المرنة)
        const cleanCodeSearch = code.replace(/[.\s]/g, '').toUpperCase();

        // البحث عن الملفات
        const targetFiles = files.filter(f => {
            const upperF = f.toUpperCase();
            // نطابق الكود كما هو أو الكود المنظف
            // مثال: 'POL-422.XLS' يطابق 'POL-422'
            // أو 'POL 429.XLS' يطابق 'POL429' (إذا كنا قد حفظناه بدون مسافات، البوت يحفظ بدون مسافات عادة)

            // البوت كان يحفظ بصيغة CODE.ext (مثلاً POL429.xls)
            // لذا سنبحث عن exact match للجزء الأول

            // الطريقة الأضمن: هل يبدأ الاسم بالكود المطلوب؟
            return upperF.startsWith(code.toUpperCase() + '.') ||
                upperF.startsWith(code.toUpperCase().replace('-', '') + '.') ||
                upperF.startsWith(code.toUpperCase().replace('.', '') + '.');
        });

        if (targetFiles.length > 0) {
            targetFiles.forEach(file => {
                const oldPath = path.join(sourceDir, file);
                const newPath = path.join(targetDir, file);

                try {
                    if (!fs.existsSync(newPath)) {
                        fs.renameSync(oldPath, newPath);
                        console.log(`✅ تم نقل: ${file}`);
                        movedCount++;
                    }
                } catch (err) {
                    console.error(`❌ خطأ في نقل ${file}: ${err.message}`);
                }
            });
        }
    });

    console.log('\n--------------------------------------------------');
    console.log(`📊 تم نقل إجمالي: ${movedCount} ملف`);
    console.log('--------------------------------------------------');
}

moveFiles();
