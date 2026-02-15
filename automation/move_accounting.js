const fs = require('fs');
const path = require('path');

// المسارات
const sourceDir = 'E:\\Fall 2025';
const targetDir = path.join(sourceDir, 'قســم المحــاسبة');

// الأكواد المطلوبة (تم تنظيفها لتطابق أسماء الملفات)
const codesToMove = [
    "ACC101",
    "ACC203",
    "ACC305",  // كان ACC 305
    "ACC306",  // كان ACC 306
    "ACC412",  // كان ACC 412
    "ACC413",  // كان ACC 413
    "ACC414",  // كان ACC 414
    "ACC415",  // كان ACC 415
    "ACC416",  // كان ACC 416
    "HM009"    // كان HM.009
];

function moveFiles() {
    // 1. إنشاء المجلد الجديد إذا لم يكن موجوداً
    if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
        console.log(`📁 تم إنشاء المجلد: ${targetDir}`);
    }

    console.log('📦 جاري نقل الملفات...\n');
    let movedCount = 0;
    let notFoundCount = 0;

    // 2. البحث والنقل
    codesToMove.forEach(code => {
        // البحث عن ملفات تبدأ بهذا الكود (سواء xls أو xlsx)
        const files = fs.readdirSync(sourceDir);
        const targetFiles = files.filter(f => f.toUpperCase().startsWith(code.toUpperCase() + '.'));

        if (targetFiles.length > 0) {
            targetFiles.forEach(file => {
                const oldPath = path.join(sourceDir, file);
                const newPath = path.join(targetDir, file);

                try {
                    fs.renameSync(oldPath, newPath);
                    console.log(`✅ تم نقل: ${file}`);
                    movedCount++;
                } catch (err) {
                    console.error(`❌ خطأ في نقل ${file}: ${err.message}`);
                }
            });
        } else {
            console.log(`⚠️ غير موجود: ${code}`);
            notFoundCount++;
        }
    });

    console.log('\n--------------------------------------------------');
    console.log(`📊 الملخص:`);
    console.log(`   ✅ تم نقل: ${movedCount} ملف`);
    console.log(`   ⚠️ لم يتم العثور على: ${notFoundCount} كود`);
    console.log('--------------------------------------------------');
}

moveFiles();
