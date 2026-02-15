const fs = require('fs');
const path = require('path');

// المسارات
const sourceDir = 'E:\\Fall 2025';
const targetDir = path.join(sourceDir, 'قسم بيزنس تكنولوجي');

// الأكواد المطلوبة (تم تنظيفها)
const codesToMove = [
    // القائمة المقدمة
    "MTH103",
    "IST103",
    "COS101",
    "MTH101",
    "IST205", "IST-205", // احتمالين
    "STA204",
    "IST206",
    "COS203",
    "IST101",
    "COS304",
    "STA305",
    "COS305",
    "BUA308",
    "DAS305",
    "MIS302",
    "BIT406",
    "STA302",
    "MKI301",
    "DAS409",
    "BUA305",
    "HM009",
    "BA422",
    "MIS422",
    "MKI401",
    "DBE403", "DBF403", // احتمال خطأ مطبعي
    "IST414",
    "MIS304",
    "COS421",
    "ARI413",
    "MIS409",
    "FIN407"
];

function moveFiles() {
    // 1. إنشاء المجلد الجديد
    if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
        console.log(`📁 تم إنشاء المجلد: ${targetDir}`);
    }

    console.log('📦 جاري نقل الملفات...\n');
    let movedCount = 0;

    // قراءة الملفات مرة واحدة لتحسين الأداء
    let files = [];
    try {
        files = fs.readdirSync(sourceDir);
    } catch (e) {
        console.error(`❌ خطأ في قراءة المصدر: ${e.message}`);
        return;
    }

    // 2. البحث والنقل
    codesToMove.forEach(code => {
        const cleanCode = code.toUpperCase();

        // البحث عن ملف يطابق الكود
        const targetFiles = files.filter(f => {
            const upperF = f.toUpperCase();
            // بداية الملف تطابق الكود (مع مراعاة الامتداد مباشرة أو مسافة)
            return upperF === cleanCode + '.XLS' ||
                upperF === cleanCode + '.XLSX' ||
                upperF.startsWith(cleanCode + ' ');
        });

        if (targetFiles.length > 0) {
            targetFiles.forEach(file => {
                const oldPath = path.join(sourceDir, file);
                const newPath = path.join(targetDir, file);

                try {
                    // تجنب نقل الملف إذا كان موجوداً بالفعل في الوجهة
                    if (!fs.existsSync(newPath)) {
                        fs.renameSync(oldPath, newPath);
                        console.log(`✅ تم نقل: ${file}`);
                        movedCount++;
                    } else {
                        console.log(`⚠️ الملف موجود بالفعل: ${file}`);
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
