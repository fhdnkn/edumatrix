import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

export const generateCourseFilePDF = async (courseData, checklistItems, checkedItems, logoBase64) => {
    const container = document.createElement('div');
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    container.style.top = '0';
    document.body.appendChild(container);

    try {
        // Render the HTML content
        await renderCourseFileReport(container, courseData, checklistItems, checkedItems, logoBase64);

        // Generate PDF from the rendered HTML
        const pages = container.querySelectorAll('.report-page-container');
        const pdf = new jsPDF('p', 'mm', 'a4');

        for (let i = 0; i < pages.length; i++) {
            const page = pages[i];

            if (i > 0) {
                pdf.addPage('a4', 'p');
            }

            // Use html2canvas to capture the DOM element
            const canvas = await html2canvas(page, {
                scale: 2,
                useCORS: true,
                logging: false,
                allowTaint: true,
                backgroundColor: '#ffffff'
            });

            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            const imgWidth = 210;
            const imgHeight = 297;

            pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, imgHeight);
        }

        // Generate filename: CourseCode_Semester_Check_List.pdf
        let filename = 'Check_List.pdf';
        if (courseData) {
            const code = (courseData.code || '').replace(/[^a-zA-Z0-9\u0600-\u06FF\s\-_]/g, '').trim();
            const semester = (courseData.semester || '').replace(/[^a-zA-Z0-9\u0600-\u06FF\s\-_]/g, '').trim().replace(/\s+/g, '_');

            if (code && semester) {
                filename = `${code}_${semester}_Check_List.pdf`;
            } else if (code) {
                filename = `${code}_Check_List.pdf`;
            }
        }

        pdf.save(filename);

    } catch (error) {
        console.error("Error generating PDF:", error);
        alert("حدث خطأ أثناء إنشاء ملف PDF: " + error.message);
    } finally {
        document.body.removeChild(container);
    }
};

async function renderCourseFileReport(container, courseData, checklistItems, checkedItems, logoBase64) {
    container.innerHTML = '';

    // Embed CSS
    const style = document.createElement('style');
    style.innerHTML = `
        @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap');
        .report-page-container {
            font-family: 'Tajawal', sans-serif;
            background: white;
            position: relative;
            box-sizing: border-box;
            overflow: hidden;
            direction: rtl;
            width: 210mm;
            height: 297mm;
            padding: 15mm 20mm;
        }
        .red-strip { position: absolute; top: 0; bottom: 0; width: 5mm; background-color: #fecaca; z-index: 10; }
        .red-strip-left { left: 0; }
        .red-strip-right { right: 0; }
        .page-footer { position: absolute; bottom: 8mm; left: 20mm; right: 20mm; display: flex; justify-content: space-between; align-items: center; font-size: 9pt; color: #6b7280; direction: ltr; }
        .footer-left { display: flex; align-items: center; gap: 6px; font-weight: 600; color: #6366f1; }
        .footer-center { color: #94a3b8; }
        .footer-right { color: #6b7280; }
        .page-number { position: absolute; bottom: 8mm; left: 50%; transform: translateX(-50%); font-size: 9pt; color: #94a3b8; }
        .report-table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 9pt; }
        .report-table th, .report-table td { border: 1px solid #cbd5e1; padding: 0 6px 9px 6px; text-align: right; vertical-align: top; }
        .report-table th { background-color: #f1f5f9; font-weight: bold; color: #1e293b; }
        
        /* Checklist Table */
        .checklist-table { width: 100%; border-collapse: collapse; font-size: 9pt; margin-top: 15px; }
        .checklist-table th, .checklist-table td { border: 1.5px solid #1e293b; padding: 3px 2px; text-align: center; vertical-align: middle; }
        .checklist-table th { background-color: #f1f5f9; font-weight: bold; color: #1e293b; }
        .checklist-table td.item-cell { text-align: left; font-weight: 500; padding-left: 6px; }
        .checklist-table td.sub-item-cell { text-align: left; padding-left: 20px; }
        .checklist-table th span, .checklist-table td span { transform: translateY(-9px); display: inline-block; }
        
        /* Stats Cards */
        .stats-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin-bottom: 20px; }
        .stat-card { border: 2px solid; border-radius: 8px; padding: 15px; text-align: center; }
        .stat-value { font-size: 28pt; font-weight: bold; margin-bottom: 5px; }
        .stat-label { font-size: 9pt; font-weight: 600; }
        
        /* Chart Container */
        .chart-container { border: 2px solid #cbd5e1; border-radius: 8px; padding: 15px; background-color: #f8fafc; }
        .chart-title { font-size: 10pt; font-weight: bold; color: #1e293b; text-align: center; margin-bottom: 10px; }
        .bar-chart { display: flex; align-items: flex-end; justify-content: center; gap: 30px; height: 150px; margin-top: 15px; }
        .bar { display: flex; flex-direction: column; align-items: center; }
        .bar-column { width: 60px; border-radius: 6px 6px 0 0; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 5px; }
        .bar-label { margin-top: 8px; font-size: 8pt; font-weight: bold; text-align: center; }
        .bar-value { color: white; font-weight: bold; font-size: 10pt; }
    `;
    container.appendChild(style);

    const imgSource = logoBase64 || '/ERU_Logo_Final.png';

    // Page 1: Checklist
    const page1HTML = createChecklistPage(courseData, checklistItems, checkedItems, imgSource, 1);
    container.insertAdjacentHTML('beforeend', page1HTML);

    // Page 2: Course File Contents
    const page2HTML = createContentsPage(courseData, checklistItems, checkedItems, imgSource, 2);
    container.insertAdjacentHTML('beforeend', page2HTML);
}

function createUniversityHeader(imgSource, courseData) {
    const stripColorEnd = courseData?.pdf_settings?.stripColorEnd || '#ffcccc';
    const universityName = courseData?.pdf_settings?.universityName || 'Egyptian Russian University';
    const facultyName = courseData?.pdf_settings?.facultyName || 'Faculty of Management, Economics and Business Technology';

    // Split university name for styling
    const nameParts = universityName.split(' ');
    const firstPart = nameParts.slice(0, 2).join(' ');
    const secondPart = nameParts.slice(2).join(' ');

    return `
        <div style="position: relative; margin-bottom: 20px; padding: 0; height: 90px; direction: ltr;">
            <div style="position: absolute; left: 0; top: 0;">
                <img src="${imgSource}" alt="Logo" style="height: 90px; width: auto;" />
            </div>
            <div style="text-align: center; padding-top: 15px;">
                <h2 style="font-size: 18pt; font-weight: bold; color: #374151; margin: 0;">
                    <span style="position: relative; display: inline-block; margin: 0 5px;">
                        <span style="position: absolute; top: 8px; left: -5px; right: -5px; height: 100%; background-color: ${stripColorEnd}; z-index: -1; opacity: 0.5;"></span>
                        <span style="position: relative; z-index: 1;">${firstPart}</span>
                    </span>
                    ${secondPart}
                </h2>
                <h3 style="font-size: 10pt; color: #6b7280; margin: -5px 0 0 0;">${facultyName}</h3>
            </div>
        </div>
    `;
}

function createFooter(pageNum, totalPages = 2) {
    return `
        <div style="position: absolute; bottom: 8mm; left: 0; right: 0; width: 100%; display: flex; justify-content: space-between; align-items: center; padding: 0 2cm; box-sizing: border-box; direction: ltr;">
            <div style="display: flex; align-items: center;">
                <img src="/edumatrix_footer_logo.png" alt="Edumatrix" style="height: 20px; width: auto;" />
            </div>
            <div style="color: #6b7280; font-size: 10pt;">
                ${pageNum} / ${totalPages}
            </div>
        </div>
    `;
}

function createChecklistPage(courseData, checklistItems, checkedItems, imgSource, pageNum) {
    const header = createUniversityHeader(imgSource, courseData);

    // Get all items including sub-items with checked status
    let checklistRows = '';
    let index = 1;

    checklistItems.forEach((item) => {
        const passChecked = checkedItems[`${item.id}-pass`];
        const failChecked = checkedItems[`${item.id}-fail`];
        const naChecked = checkedItems[`${item.id}-na`];

        checklistRows += `
        <tr>
            <td style="font-weight: 600;"><span>${index}</span></td>
            <td class="item-cell"><span>${item.label}</span></td>
            <td><span>${passChecked ? '✓' : ''}</span></td>
            <td><span>${failChecked ? '✗' : ''}</span></td>
            <td style="background-color: #f1f5f9;"><span>${naChecked ? '─' : ''}</span></td>
        </tr>
        `;

        if (item.subItems) {
            item.subItems.forEach((subItem) => {
                const subPassChecked = checkedItems[`${subItem.id}-pass`];
                const subFailChecked = checkedItems[`${subItem.id}-fail`];
                const subNaChecked = checkedItems[`${subItem.id}-na`];

                checklistRows += `
                    <tr>
                        <td><span></span></td>
                        <td class="sub-item-cell"><span>${subItem.label}</span></td>
                        <td><span>${subPassChecked ? '✓' : ''}</span></td>
                        <td><span>${subFailChecked ? '✗' : ''}</span></td>
                        <td style="background-color: #f1f5f9;"><span>${subNaChecked ? '─' : ''}</span></td>
                    </tr>
                `;
            });
        }

        index++;
    });

    return `
        <div class="report-page-container">
            <div class="red-strip red-strip-left"></div>
            <div class="red-strip red-strip-right"></div>
            
            ${header}
            
            <div style="margin-bottom: 20px; border: 2px solid #1e293b; padding: 15px; direction: ltr;">
                <table style="width: 100%; border-collapse: collapse; border: none;">
                    <tr>
                        <td style="border: none; padding: 5px 0; font-weight: bold; width: 50%;">Semester: ${courseData?.semester || courseData?.pdf_settings?.semester || '................................'}</td>
                        <td style="border: none; padding: 5px 0; font-weight: bold; width: 50%;">Academic year: ${courseData?.academic_year || courseData?.pdf_settings?.academicYear || '................................'}</td>
                    </tr>
                    <tr>
                        <td style="border: none; padding: 5px 0; font-weight: bold;">Course Code: ${courseData?.code || '................................'}</td>
                        <td style="border: none; padding: 5px 0; font-weight: bold;">Course Name: ${courseData?.name || '................................'}</td>
                    </tr>
                    <tr>
                        <td style="border: none; padding: 5px 0; font-weight: bold;">Level: ${courseData?.level || courseData?.pdf_settings?.level || '................................'}</td>
                        <td style="border: none; padding: 5px 0; font-weight: bold;">Department: ${courseData?.department || courseData?.pdf_settings?.department || 'Business Technology'}</td>
                    </tr>
                </table>
            </div>

            <div style="text-align: center; margin-bottom: 10px;">
                <h2 style="font-size: 14pt; font-weight: 800; color: #1e293b; border-bottom: 2px solid #dc2626; display: inline-block; padding-bottom: 4px;">
                    Check list of Course File
                </h2>
            </div>
            
            <table class="checklist-table" dir="ltr">
                <thead>
                    <tr>
                        <th style="width: 5%;"><span>#</span></th>
                        <th style="width: 55%; text-align: left; padding-left: 10px;"><span>Item</span></th>
                        <th style="width: 10%;"><span>✓</span></th>
                        <th style="width: 10%;"><span>✗</span></th>
                        <th style="width: 10%;"><span>N/A</span></th>
                    </tr>
                </thead>
                <tbody>
                    ${checklistRows}
                </tbody>
            </table>
            
            ${createFooter(pageNum)}
        </div>
            `;
}

function createContentsPage(courseData, checklistItems, checkedItems, imgSource, pageNum) {
    const header = createUniversityHeader(imgSource, courseData);

    // Separate lecturer and assistant items
    const lecturerItems = [];
    const assistantItems = [];

    let index = 1;
    checklistItems.forEach((item) => {
        const failChecked = checkedItems[`${item.id}-fail`];
        const naChecked = checkedItems[`${item.id}-na`];

        if (failChecked && !naChecked) {
            if (item.role === 'lecturer') {
                lecturerItems.push({ index, label: item.label });
            } else if (item.role === 'assistant') {
                assistantItems.push({ index, label: item.label });
            }
        }

        if (item.subItems) {
            item.subItems.forEach((subItem) => {
                const subFailChecked = checkedItems[`${subItem.id}-fail`];
                const subNaChecked = checkedItems[`${subItem.id}-na`];

                if (subFailChecked && !subNaChecked) {
                    if (subItem.role === 'lecturer') {
                        lecturerItems.push({ index: null, label: subItem.label });
                    } else if (subItem.role === 'assistant') {
                        assistantItems.push({ index: null, label: subItem.label });
                    }
                }
            });
        }

        index++;
    });

    let lecturerRows = '';
    if (lecturerItems.length > 0) {
        lecturerRows = `
            <div style="margin-bottom: 20px;">
                <div style="background-color: #e0e7ff; border-left: 4px solid #4f46e5; padding: 2px 12px 8px 12px; margin-bottom: 10px; direction: ltr; text-align: left;">
                    <h4 style="font-size: 11pt; font-weight: bold; color: #3730a3; margin: 0;">
                        Lecturer Required (${lecturerItems.length})
                    </h4>
                </div>
                <table class="report-table" style="font-size: 9pt; direction: ltr;">
                    <thead>
                        <tr style="height: 20px;">
                            <th style="width: 10%; text-align: center; vertical-align: top; padding-top: 0;">#</th>
                            <th style="text-align: left; vertical-align: top; padding-top: 0;">Item</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${lecturerItems.map(item => `
                            <tr style="height: 20px;">
                                <td style="text-align: center; vertical-align: top; padding-top: 0;">${item.index || ''}</td>
                                <td style="vertical-align: top; padding-top: 0; padding-left: ${!item.index ? '25px' : '8px'};">${item.label}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
            `;
    }

    let assistantRows = '';
    if (assistantItems.length > 0) {
        assistantRows = `
            <div>
                <div style="background-color: #d1fae5; border-left: 4px solid #10b981; padding: 2px 12px 8px 12px; margin-bottom: 10px; direction: ltr; text-align: left;">
                    <h4 style="font-size: 11pt; font-weight: bold; color: #047857; margin: 0;">
                        Teaching Assistant Required (${assistantItems.length})
                    </h4>
                </div>
                <table class="report-table" style="font-size: 9pt; direction: ltr;">
                    <thead>
                        <tr style="height: 20px;">
                            <th style="width: 10%; text-align: center; vertical-align: top; padding-top: 0;">#</th>
                            <th style="text-align: left; vertical-align: top; padding-top: 0;">Item</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${assistantItems.map(item => `
                            <tr style="height: 20px;">
                                <td style="text-align: center; vertical-align: top; padding-top: 0;">${item.index || ''}</td>
                                <td style="vertical-align: top; padding-top: 0; padding-left: ${!item.index ? '25px' : '8px'};">${item.label}</td>
                            </tr>
                        `).join('')}
                    </tbody>
                </table>
            </div>
            `;
    }

    const noFailedItems = lecturerItems.length === 0 && assistantItems.length === 0;

    return `
        <div class="report-page-container">
            <div class="red-strip red-strip-left"></div>
            <div class="red-strip red-strip-right"></div>
            
            ${header}

    <div style="text-align: center; margin-bottom: 15px; margin-top: 10px;">
        <h2 style="font-size: 16pt; font-weight: 800; color: #1f2937; border-bottom: 2px solid #dc2626; display: inline-block; padding-bottom: 8px;">
            العناصر التي لم يتم تسليمها
        </h2>
    </div>
            
            ${noFailedItems ? `
                <div style="text-align: center; margin-top: 80px; padding: 40px; background-color: #d1fae5; border: 2px solid #10b981; border-radius: 8px;">
                    <div style="font-size: 48pt; color: #10b981; margin-bottom: 10px;">✓</div>
                    <h3 style="font-size: 14pt; font-weight: bold; color: #047857; margin: 0;">
                        تم تسليم جميع العناصر المطلوبة
                    </h3>
                </div>
            ` : `
                ${lecturerRows}
                ${assistantRows}
            `}

            <!-- Signatures Section -->
            <div style="display: flex; justify-content: space-between; margin-top: 60px; padding: 0 40px; direction: ltr;">
                <div style="text-align: center;">
                    <div style="font-size: 12pt; font-weight: bold; color: #374151; margin-bottom: 5px;">Instructor</div>
                    <div style="font-size: 10pt; color: #6b7280;">........................</div>
                </div>
                <div style="text-align: center;">
                    <div style="font-size: 12pt; font-weight: bold; color: #374151; margin-bottom: 5px;">Teaching Assistant</div>
                    <div style="font-size: 10pt; color: #6b7280;">........................</div>
                </div>
            </div>

    ${createFooter(pageNum)}
        </div>
        `;
}

function createStatsPage(courseData, checklistItems, checkedItems, imgSource, pageNum) {
    const header = createUniversityHeader(imgSource);

    // Calculate statistics
    const totalItems = checklistItems.reduce((acc, item) => acc + 1 + (item.subItems?.length || 0), 0);
    const passCount = Object.keys(checkedItems).filter(key => key.endsWith('-pass') && checkedItems[key]).length;
    const failCount = Object.keys(checkedItems).filter(key => key.endsWith('-fail') && checkedItems[key]).length;
    const naCount = Object.keys(checkedItems).filter(key => key.endsWith('-na') && checkedItems[key]).length;

    // Calculate bar heights
    const maxCount = Math.max(passCount, failCount, 1);
    const maxHeight = 110;
    const passHeight = passCount > 0 ? Math.max((passCount / maxCount) * maxHeight, 30) : 30;
    const failHeight = failCount > 0 ? Math.max((failCount / maxCount) * maxHeight, 30) : 30;

    return `
        <div class="report-page-container">
            <div class="red-strip red-strip-left"></div>
            <div class="red-strip red-strip-right"></div>
            
            ${header}
            
            <div style="text-align: center; margin-bottom: 15px; margin-top: 10px;">
                <h2 style="font-size: 16pt; font-weight: 800; color: #1f2937; border-bottom: 2px solid #dc2626; display: inline-block; padding-bottom: 8px;">
                    التقرير الإحصائي للملف
                </h2>
            </div>
            
            <div class="stats-grid">
                <div class="stat-card" style="border-color: #60a5fa; background-color: #eff6ff;">
                    <div class="stat-value" style="color: #2563eb;">${totalItems}</div>
                    <div class="stat-label" style="color: #1e40af;">إجمالي العناصر</div>
                </div>
                
                <div class="stat-card" style="border-color: #4ade80; background-color: #f0fdf4;">
                    <div class="stat-value" style="color: #16a34a;">${passCount}</div>
                    <div class="stat-label" style="color: #15803d;">تم التسليم ✓</div>
                </div>
                
                <div class="stat-card" style="border-color: #f87171; background-color: #fef2f2;">
                    <div class="stat-value" style="color: #dc2626;">${failCount}</div>
                    <div class="stat-label" style="color: #b91c1c;">لم يتم التسليم ✗</div>
                </div>
                
                <div class="stat-card" style="border-color: #94a3b8; background-color: #f8fafc;">
                    <div class="stat-value" style="color: #475569;">${naCount}</div>
                    <div class="stat-label" style="color: #334155;">غير مطلوبة ─</div>
                </div>
            </div>
            
            <div class="chart-container">
                <div class="chart-title">التمثيل البياني</div>
                <div class="bar-chart">
                    <div class="bar">
                        <div class="bar-column" style="height: ${passHeight}px; background: linear-gradient(to top, #16a34a, #4ade80);">
                            <div class="bar-value">${passCount}</div>
                        </div>
                        <div class="bar-label" style="color: #15803d;">تم التسليم ✓</div>
                    </div>
                    
                    <div class="bar">
                        <div class="bar-column" style="height: ${failHeight}px; background: linear-gradient(to top, #dc2626, #f87171);">
                            <div class="bar-value">${failCount}</div>
                        </div>
                        <div class="bar-label" style="color: #b91c1c;">لم يتم ✗</div>
                    </div>
                </div>
            </div>
            
            ${createFooter(pageNum)}
        </div>
        `;
}
