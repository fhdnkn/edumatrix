import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { appConfig } from '../config/appConfig';

export const generatePDF = async (jsonData, capturedHeaderData, logoBase64, finalData, page5Data, page6Data, page7Data, page8Data, page9Data, page10Data, page11Data, page12Data, noAssistant = false, noLab = false, reviewerName = '', returnBlob = false) => {
    const container = document.createElement('div');
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    container.style.top = '0';
    document.body.appendChild(container);

    try {
        // Process Data (Mirroring excelProcessor.js logic)
        const columnsToCopy = [6, 14, 17, 24, 28, 31, 32, 33, 35, 36, 37, 38, 39];

        let processedRows = jsonData.slice(27).map(row => {
            return columnsToCopy.map(colIdx => {
                const val = row[colIdx];
                return (val !== undefined && val !== null) ? val : "";
            });
        });

        // Sort
        processedRows.sort((a, b) => {
            const valA = a[0] ? a[0].toString() : "";
            const valB = b[0] ? b[0].toString() : "";
            return valA.localeCompare(valB, 'ar', { numeric: true });
        });

        // Filter
        processedRows = processedRows.filter(row => {
            const firstCell = row[0] ? row[0].toString().trim() : "";
            return firstCell !== "" && !firstCell.includes("بنود الاستبيان");
        });

        // Format Percentages & Calculate Trend
        const percentageIndices = [2, 4, 6, 8, 10, 12];
        processedRows.forEach(row => {
            // Format Percentages
            percentageIndices.forEach(idx => {
                let val = row[idx];
                if (val !== undefined && val !== null && val !== "") {
                    // If it's a number, format it
                    if (typeof val === 'number') {
                        row[idx] = (val * 100).toFixed(2) + "%";
                    } else if (!val.toString().includes('%')) {
                        const num = parseFloat(val);
                        if (!isNaN(num)) row[idx] = (num * 100).toFixed(2) + "%";
                    }
                }
            });

            // Calculate Trend
            let trend = "";
            let percentStr = row[12] ? row[12].toString() : "0";
            percentStr = percentStr.replace('%', '');
            const mVal = parseFloat(percentStr) / 100;

            if (!isNaN(mVal)) {
                if (mVal >= 0.2 && mVal <= 0.36) trend = "عدم الموافقة تماماَ";
                else if (mVal >= 0.362 && mVal <= 0.52) trend = "عدم الموافقة";
                else if (mVal >= 0.522 && mVal <= 0.68) trend = "محــايدة";
                else if (mVal >= 0.682 && mVal <= 0.84) trend = "المـوافقـة";
                else if (mVal > 0.84) trend = "الموافقة تماماَ";
            }

            row[13] = trend;
        });

        // 1. Render the HTML content
        await renderMultiPageReport(container, jsonData, capturedHeaderData, logoBase64, processedRows, finalData, page5Data, page6Data, page7Data, page8Data, page9Data, page10Data, page11Data, page12Data, noAssistant, noLab, reviewerName);

        // 2. Generate PDF from the rendered HTML
        const pages = container.querySelectorAll('.report-page-container');
        const pdf = new jsPDF('p', 'mm', 'a4'); // Default portrait

        for (let i = 0; i < pages.length; i++) {
            const page = pages[i];
            const isLandscape = page.classList.contains('page-landscape');

            if (i > 0) {
                pdf.addPage('a4', isLandscape ? 'l' : 'p');
            } else {
                // First page is already added, just set orientation if needed
                if (isLandscape) pdf.deletePage(1).addPage('a4', 'l');
            }

            // Use html2canvas to capture the DOM element
            // Reduced scale to 1.5 for better performance (memory usage) while maintaining good quality
            const canvas = await html2canvas(page, {
                scale: 1.5,
                useCORS: true,
                logging: false,
                allowTaint: true,
                backgroundColor: '#ffffff'
            });

            const imgData = canvas.toDataURL('image/jpeg', 0.90); // Slightly reduced quality to 0.90
            const imgWidth = isLandscape ? 297 : 210;
            const imgHeight = isLandscape ? 210 : 297;

            pdf.addImage(imgData, 'JPEG', 0, 0, imgWidth, imgHeight);

            // Cleanup to help Garbage Collector
            canvas.width = 0;
            canvas.height = 0;

            // Yield to main thread to prevent UI freeze
            await new Promise(resolve => setTimeout(resolve, 50));
        }

        // Generate Filename from Course Code
        let filename = 'Course_Evaluation_Report.pdf';
        if (capturedHeaderData && capturedHeaderData.D10) {
            let courseCode = capturedHeaderData.D10;
            // Try to extract code inside parentheses if present
            const codeMatch = courseCode.match(/\(([^)]+)\)/);
            if (codeMatch && codeMatch[1]) {
                courseCode = codeMatch[1];
            }
            // Sanitize filename (allow Arabic, English, numbers, dashes, underscores)
            courseCode = courseCode.replace(/[^a-zA-Z0-9\u0600-\u06FF\s\-_]/g, '').trim();
            if (courseCode) {
                filename = `${courseCode}.pdf`;
            }
        }

        // Return blob for batch processing or save file
        if (returnBlob) {
            return pdf.output('blob');
        } else {
            pdf.save(filename);
        }

    } catch (error) {
        console.error("Error generating PDF:", error);
        if (!returnBlob) {
            alert("حدث خطأ أثناء إنشاء ملف PDF: " + error.message);
        }
        throw error;
    } finally {
        // Cleanup
        document.body.removeChild(container);
    }
};

async function renderMultiPageReport(container, jsonData, capturedHeaderData, logoBase64, processedRows, finalData, page5Data, page6Data, page7Data, page8Data, page9Data, page10Data, page11Data, page12Data, noAssistant = false, noLab = false, reviewerName = '') {
    console.log('renderMultiPageReport - noAssistant:', noAssistant);
    console.log('renderMultiPageReport - noLab:', noLab);
    container.innerHTML = '';
    if (!jsonData || jsonData.length === 0) {
        return;
    }

    // Embed the original CSS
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
        }
        .page-portrait { width: 210mm; height: 297mm; padding: 15mm 20mm; }
        .page-landscape { width: 297mm; height: 210mm; padding: 15mm 20mm; }
        .red-strip { position: absolute; top: 0; bottom: 0; width: 5mm; background-color: #fecaca; z-index: 10; }
        .red-strip-left { left: 0; }
        .red-strip-right { right: 0; }
        .report-table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 9pt; }
        .report-table th, .report-table td { border: 1px solid #cbd5e1; padding: 6px; text-align: right; }
        .report-table th { background-color: #f1f5f9; font-weight: bold; color: #1e293b; }
        .page-number { position: absolute; bottom: 8mm; left: 50%; transform: translateX(-50%); font-size: 9pt; color: #94a3b8; }
        
        /* Axis Table Styles */
        .axis-table { width: 100%; border-collapse: collapse; font-size: 7pt; direction: rtl; }
        .axis-table th, .axis-table td { border: 0.5px solid #cbd5e1; padding: 2px 5px 12px 5px; text-align: center; vertical-align: middle; }
        .axis-table th.bg-header { background-color: #fecaca; color: #000; font-weight: bold; }
        .axis-table td.statement-cell { text-align: right; padding-right: 8px; font-weight: 600; background-color: #fee2e2; white-space: nowrap; }
        
        /* Tailwind Utilities Simulation for PDF */
        .text-center { text-align: center; }
        .text-3xl { font-size: 1.875rem; line-height: 2.25rem; }
        .font-bold { font-weight: 700; }
        .text-gray-600 { color: #4b5563; }
        .mb-1 { margin-bottom: 0.25rem; }
        .text-gray-500 { color: #6b7280; }
        .text-lg { font-size: 1.125rem; line-height: 1.75rem; }
        .text-4xl { font-size: 2.25rem; line-height: 2.5rem; }
        .text-gray-700 { color: #374151; }
        .mb-2 { margin-bottom: 0.5rem; }
        .text-2xl { font-size: 1.5rem; line-height: 2rem; }
        .text-gray-800 { color: #1f2937; }
        .border-r-4 { border-right-width: 4px; }
        .border-indigo-500 { border-color: #6366f1; }
        .pr-2 { padding-right: 0.5rem; }
        .mb-3 { margin-bottom: 0.75rem; }
        .mt-4 { margin-top: 1rem; }
        .mb-4 { margin-bottom: 1rem; }
        .border-b { border-bottom-width: 1px; }
        .pb-2 { padding-bottom: 0.5rem; }
        .text-gray-400 { color: #9ca3af; }
    `;
    container.appendChild(style);

    const headerRow = jsonData[0];
    let pageCount = 1;

    // --- Page 1 (Cover) ---
    const page1HTML = createPageHTML(headerRow, [], pageCount, true, 'portrait', false, false, capturedHeaderData, logoBase64, jsonData, finalData, null, { renderTable: false, renderChart: false }, null, false, false, reviewerName);
    container.insertAdjacentHTML('beforeend', page1HTML);

    // --- Page 2 (Vision/Mission) ---
    pageCount++;
    const page2HTML = createPageHTML(null, [], pageCount, false, 'portrait', false, true, capturedHeaderData, logoBase64, jsonData, finalData);
    container.insertAdjacentHTML('beforeend', page2HTML);

    // --- Page 3 (Analysis) ---
    pageCount++;
    const page3HTML = createPageHTML(null, [], pageCount, false, 'portrait', false, false, capturedHeaderData, logoBase64, jsonData, finalData);
    container.insertAdjacentHTML('beforeend', page3HTML);

    // --- Page 4 (Mean Calculation) ---
    pageCount++;
    const summaries = [
        calculateAxisSummary(page5Data),
        calculateAxisSummary(page6Data),
        calculateAxisSummary(page7Data),
        calculateAxisSummary(page8Data),
        calculateAxisSummary(page9Data),
        calculateAxisSummary(page10Data),
        calculateAxisSummary(page11Data),
        calculateAxisSummary(page12Data)
    ];
    const page4HTML = createPageHTML(null, [], pageCount, false, 'portrait', false, false, capturedHeaderData, logoBase64, jsonData, finalData, summaries, { renderTable: true, renderChart: true }, null, noAssistant, noLab);
    container.insertAdjacentHTML('beforeend', page4HTML);

    // --- Helper for Smart Pagination ---
    const addPageContent = (data, axis) => {
        const threshold = 8;
        if (data && data.length > threshold) {
            // Render Table Page
            pageCount++;
            // We use pageNum=5 to trigger the generic layout logic in createPageHTML, but pass specific axisData
            const html1 = createPageHTML(headerRow, [], pageCount, false, 'landscape', false, false, capturedHeaderData, logoBase64, jsonData, finalData, data, { renderTable: true, renderChart: false }, axis);
            container.insertAdjacentHTML('beforeend', html1);

            // Render Chart Page
            pageCount++;
            const html2 = createPageHTML(headerRow, [], pageCount, false, 'landscape', false, false, capturedHeaderData, logoBase64, jsonData, finalData, data, { renderTable: false, renderChart: true }, axis);
            container.insertAdjacentHTML('beforeend', html2);
        } else {
            pageCount++;
            const html = createPageHTML(headerRow, [], pageCount, false, 'landscape', false, false, capturedHeaderData, logoBase64, jsonData, finalData, data, { renderTable: true, renderChart: true }, axis);
            container.insertAdjacentHTML('beforeend', html);
        }
    };

    // --- Page 5 (مخرجات التعلم المستهدفة) ---
    addPageContent(page5Data, { title: "مخرجات التعلم المستهدفة", icon: `<path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10zM12 16a4 4 0 100-8 4 4 0 000 8zM12 14a2 2 0 100-4 2 2 0 000 4z" />` });

    // --- Page 6: المحاضرات ---
    addPageContent(page6Data, { title: "المحاضـــرات", icon: `<path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />` });

    // --- Page 7: المحاضر ---
    addPageContent(page7Data, { title: "المحــاضر", icon: `<path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />` });

    // --- Page 8: عضو الهيئة المعاونة ---
    // --- Page 8: عضو الهيئة المعاونة ---
    if (!noAssistant) {
        addPageContent(page8Data, { title: "عضو الهيئة المعاونة", icon: `<path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />` });
    }

    // --- Page 9: نظام التقويم ---
    addPageContent(page9Data, { title: "نظام التقويم", icon: `<path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />` });

    // --- Page 10: المدرجات وقاعات التدريس ---
    addPageContent(page10Data, { title: "المدرجات وقاعات التدريس", icon: `<path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />` });

    // --- Page 11: المعامل / الورش ---
    // --- Page 11: المعامل / الورش ---
    if (!noLab) {
        addPageContent(page11Data, { title: "المعامل / الورش", icon: `<path d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />` });
    }

    // --- Page 12: آراء عامة ---
    addPageContent(page12Data, { title: "آراء عامة حول المقرر الدراسي", icon: `<path d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />` });

    // --- Page 13+: التوصيات ---
    pageCount++;
    const recommendationsAxis = { title: "التوصيـــات", icon: `<path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />` };
    const page13HTML = createPageHTML(headerRow, [], pageCount, false, 'portrait', false, false, capturedHeaderData, logoBase64, jsonData, finalData, null, { renderTable: false, renderChart: false }, recommendationsAxis);
    container.insertAdjacentHTML('beforeend', page13HTML);
}

function createPageHTML(headerRow, rows, pageNum, isFirstPage, orientation, isDataStart, isBlank, capturedHeaderData, logoBase64, jsonData, finalData, dataOrSummaries, renderOptions = { renderTable: true, renderChart: true }, axisData = null, noAssistant = false, noLab = false, reviewerName = '') {
    const pageClass = orientation === 'landscape' ? 'page-landscape' : 'page-portrait';
    const strips = `<div class="red-strip red-strip-left"></div><div class="red-strip red-strip-right"></div>`;

    const imgSource = logoBase64 || appConfig.university.logo;

    const universityHeader = `
        <div style="position: relative; margin-bottom: 20px; padding: 0 20px; height: 90px; direction: ltr; top: -6px;">
            <div style="position: absolute; left: 0px; top: 0;">
                <img src="${imgSource}" alt="Logo" style="height: 90px; width: auto;" />
            </div>
            <div style="text-align: center; padding-top: 15px;">
                <h2 style="font-size: 18pt; font-weight: bold; color: #374151; margin: 0;">
                    <span style="position: relative; display: inline-block; margin: 0 5px;">
                        <span style="position: absolute; top: 8px; left: -5px; right: -5px; height: 100%; background-color: #fecaca; z-index: -1;"></span>
                        <span style="position: relative; z-index: 1;">${appConfig.university.nameEn.split(' ').slice(0, 2).join(' ')}</span>
                    </span>
                    ${appConfig.university.nameEn.split(' ').slice(2).join(' ')}
                </h2>
                <h3 style="font-size: 10pt; color: #6b7280; margin: -5px 0 0 0;">${appConfig.university.facultyEn}</h3>
            </div>
        </div>
    `;

    let headerSection = '';

    if (isBlank) {
        // Page 2: Vision and Mission
        headerSection = universityHeader;
        headerSection += `
            <div style="margin-top: 0.5cm; text-align: center; margin-bottom: 1cm;">
                <div style="display: inline-flex; align-items: center; justify-content: center; gap: 10px; border-bottom: 2px solid #dc2626; padding-bottom: 10px; padding-left: 20px; padding-right: 20px;">
                    <svg style="transform: translateY(1px);" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"></path>
                    </svg>
                    <h2 style="font-size: 1.6rem; font-weight: 800; color: #1f2937; transform: translateY(-6px);">رؤيـــة ورســــالة وحــدة ضمـــان الجـــودة</h2>
                </div>
            </div>
            <div style="margin-bottom: 1.5cm; padding-right: 10px;">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
                    <svg style="transform: translateY(1px);" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
                        <circle cx="12" cy="12" r="3"></circle>
                    </svg>
                    <h3 style="font-size: 1.3rem; font-weight: 700; color: #dc2626; transform: translateY(-10px);">رؤيــــة الوحـــدة:</h3>
                </div>
                <p style="font-size: 12pt; line-height: 1.6; color: #374151; text-align: justify; padding-left: 20px; font-weight: 500;">
                    أن تكون وحدة ضمان الجودة بكلية الإدارة والاقتصاد وتكنولوجيا الأعمال بالجامعة المصرية الروسية وحدة متميزة
                    فى نظام إدارة الجودة الداخلية بما يؤهل الكلية للحصول على الإعتماد المؤسسي لها والأكاديمي
                    لبرامجها فى ضوء معايير الجودة بما يعمل على وضع الكلية فى مصاف الكليات الرائدة
                    والمتميزة على المستوى الوطنى و الدولي، وبما يلبي احتياجات سوق العمل وكسب ثقة
                    المجتمع في خريجي الكلية.
                </p>
            </div>
            <div style="margin-bottom: 1.5cm; padding-right: 10px;">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
                    <svg style="transform: translateY(1px);" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                        <polyline points="22 4 12 14.01 9 11.01"></polyline>
                    </svg>
                    <h3 style="font-size: 1.3rem; font-weight: 700; color: #dc2626; transform: translateY(-10px);">رســـــــالة الوحـــدة:</h3>
                </div>
                <p style="font-size: 12pt; line-height: 1.6; color: #374151; text-align: justify; padding-left: 20px; font-weight: 500;">
                    تسعى وحدة ضمان
                    الجودة بكلية الإدارة والاقتصاد وتكنولوجيا الأعمال بالجامعة المصرية الروسية فى
                    مصر لنشر وتعميق فكر جودة التعليم الجامعى من خلال تنفيذ وتفعيل أنشطة معايير جودة
                    التعليم العالى والمراجعة الداخلية والخارجية الدورية مع العمل على التطوير
                    والتحسين المستمر للأرتقاء بالعملية التعليمية والبحثية والخدمة المجتمعية بما
                    يحقق رسالة الكلية ، ويتسق مع رسالة الجامعة لكسب ثقة المجتمع وتحقيق التنمية
                    المستدامة ويؤهل الكلية للحصول علي الإعتماد المؤسسي والأكاديمي .
                </p>
            </div>
            <div style="position: absolute; bottom: 35mm; left: 20mm; text-align: left; direction: ltr; font-family: sans-serif;">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 5px; color: #4b5563; font-weight: 600; font-size: 0.95rem;">
                    <svg style="transform: translateY(0px);" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                        <polyline points="22,6 12,13 2,6"></polyline>
                    </svg>
                    <span style="transform: translateY(-9px);">qa-mebt@eru.edu.eg</span>
                </div>
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 5px; color: #4b5563; font-weight: 600; font-size: 0.95rem;">
                    <svg style="transform: translateY(0px);" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"></path>
                        <polyline points="22,6 12,13 2,6"></polyline>
                    </svg>
                    <span style="transform: translateY(-9px);">meb-maec@eru.edu.eg</span>
                </div>
                <div style="display: flex; align-items: center; gap: 10px; color: #4b5563; font-weight: 600; font-size: 0.95rem;">
                    <svg style="transform: translateY(0px);" xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <circle cx="12" cy="12" r="10"></circle>
                        <line x1="2" y1="12" x2="22" y2="12"></line>
                        <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
                    </svg>
                    <span style="transform: translateY(-9px);">www.eru.edu.eg</span>
                </div>
            </div>`;
    } else if (pageNum === 3) {
        // Page 3: Analysis
        headerSection = universityHeader;
        headerSection += `
            <div style="margin-top: 0.5cm; text-align: center; margin-bottom: 0.1cm;">
                <div style="display: inline-flex; align-items: center; justify-content: center; gap: 10px; border-bottom: 2px solid #dc2626; padding-bottom: 10px; padding-left: 20px; padding-right: 20px;">
                    <svg style="transform: translateY(1px);" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="18" y1="20" x2="18" y2="10"></line>
                        <line x1="12" y1="20" x2="12" y2="4"></line>
                        <line x1="6" y1="20" x2="6" y2="14"></line>
                    </svg>
                    <h2 style="font-size: 1.6rem; font-weight: 800; color: #1f2937; transform: translateY(-6px);">نتـــائــج تحــلــيل استـــبيان تقــــويم المقـــــرر</h2>
                </div>
            </div>
            <div style="padding: 0 20px; margin-top: 0cm;">
                <p style="font-size: 10pt; line-height: 1.6; color: #374151; text-align: justify; font-weight: 500;">
                    يتم إجراء التحليل الإحصائي لتقييم
                    المقررات الدراسية وفقاً لعدد من الخطوات، تبدأ بقيام الطالب بتعبئة الاستبيان
                    المخصص لكل مقرر من خلال البريد الإلكتروني الخاص بالجامعة. حيث يقوم كل طالب
                    بتسجيل الدخول باستخدام البريد الإلكتروني الجامعي المعتمد، ومن ثم تعبئة
                    الاستبيانات المرتبطة بالمقررات التي قام بدراستها.
                    <br><br>
                    بعد أن يقوم الطلاب بتعبئة الاستبيانات،
                    يتم تحميل البيانات، ومن ثم تُجرى عملية التحليل الإحصائي باستخدام برنامج Excel، حيث يتم تحليل إجابات الطلاب وفقاً لمجموعة
                    من المعايير والمؤشرات، وذلك بهدف تقييم جودة المقررات الدراسية وتحديد نقاط القوة
                    والجوانب التي تتطلب التحسين أو التطوير.
                </p>
            </div>
            <div style="margin-top: 1cm; padding-right: 20px;">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
                    <svg style="transform: translateY(1px);" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                        <polyline points="14 2 14 8 20 8"></polyline>
                        <line x1="16" y1="13" x2="8" y2="13"></line>
                        <line x1="16" y1="17" x2="8" y2="17"></line>
                        <polyline points="10 9 9 9 8 9"></polyline>
                    </svg>
                    <h3 style="font-size: 1.3rem; font-weight: 700; color: #dc2626; transform: translateY(-4px);">متغيرات الاستبيان</h3>
                </div>
                <p style="font-size: 10pt; line-height: 1.6; color: #374151; text-align: justify; padding-left: 10px; font-weight: 500;">
                    تتكوّن متغيرات الاستبيان من مجموعة
                    من العبارات المصممة بعناية لقياس آراء الطلاب وتقييماتهم بشأن المقرر الدراسي، وتُوزّع
                    هذه العبارات ضمن محاور محددة تمثل الجوانب الأساسية للعملية التعليمية
                </p>
            </div>
            <div style="margin-top: 1cm; padding-right: 20px;">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
                    <svg style="transform: translateY(1px);" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <line x1="18" y1="20" x2="18" y2="10"></line>
                        <line x1="12" y1="20" x2="12" y2="4"></line>
                        <line x1="6" y1="20" x2="6" y2="14"></line>
                    </svg>
                    <h3 style="font-size: 1.3rem; font-weight: 700; color: #dc2626; transform: translateY(-4px);">المعالجة الاحصائية المستخدمة</h3>
                </div>
                <p style="font-size: 10pt; line-height: 1.6; color: #374151; text-align: justify; padding-left: 10px; font-weight: 500;">
                    تتم عملية المعالجة الإحصائية لبيانات
                    الاستبيان باستخدام مجموعة من الأدوات والأساليب الكمية، حيث يتم حساب النسب المئوية
                    والأعداد والمتوسطات لتحليل توزيع استجابات الطلاب بدقة، ثم تُعرض النتائج النهائية
                    من خلال رسوم بيانية توضيحية تسهّل قراءة البيانات وتفسيرها.
                </p>
            </div>
            <div style="margin-top: 0.2cm; padding-right: 40px;">
                <h4 style="font-size: 1.1rem; font-weight: 800; color: #4b5563; margin-bottom: 5px;">1- حساب النسبة المئوية لكل فئة استجابة</h4>
                <p style="font-size: 10pt; line-height: 1.6; color: #374151; margin-bottom: 5px; font-weight: 500;">
                    يتم حساب النسبة المئوية لكل فئة من فئات مقياس ليكرت الخماسي، باستخدام القانون التالي:
                </p>
                <div style="display: flex; justify-content: center; margin: 5px 0;">
                    <div style="direction: ltr; font-family: 'Times New Roman', serif; font-size: 1rem; font-weight: bold; color: #000; display: flex; align-items: center; gap: 4px;">
                        <span><i>p</i><sub><i>i</i></sub></span>
                        <span>=</span>
                        <span>(</span>
                        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; margin: 0 2px;">
                            <span style="border-bottom: 1.5px solid #000; padding: 0 4px 12px 4px; line-height: 1.1;"><i>f</i><sub><i>i</i></sub></span>
                            <span style="padding-top: 2px; line-height: 1.1; position: relative; top: -5px;"><i>N</i></span>
                        </div>
                        <span>)</span>
                        <span>×</span>
                        <span>100</span>
                    </div>
                </div>
                <div style="margin-top: 5px; font-size: 10pt; color: #374151; font-weight: 500;">
                    <div style="display: flex; flex-wrap: wrap; gap: 20px; justify-content: flex-start; padding-right: 10px;">
                        <div style="display: flex; align-items: center; direction: rtl;">
                            <span style="font-family: 'Times New Roman', serif; font-weight: bold; font-style: italic; margin-left: 5px;">p<sub>i</sub></span>
                            <span>: النسبة المئوية لكل فئة</span>
                        </div>
                        <div style="display: flex; align-items: center; direction: rtl;">
                            <span style="font-family: 'Times New Roman', serif; font-weight: bold; font-style: italic; margin-left: 5px;">f<sub>i</sub></span>
                            <span>: عدد الاستجابات لكل فئة</span>
                        </div>
                        <div style="display: flex; align-items: center; direction: rtl;">
                            <span style="font-family: 'Times New Roman', serif; font-weight: bold; font-style: italic; margin-left: 5px;">N</span>
                            <span>: إجمالي عدد الاستجابات</span>
                        </div>
                    </div>
                </div>
            </div>
            <div style="margin-top: 0.5cm; padding-right: 40px;">
                <h4 style="font-size: 1.1rem; font-weight: 800; color: #4b5563; margin-bottom: 5px;">2- حساب المتوسط المرجح النسبي لكل عبارة (مقياس ليكرت):</h4>
                <p style="font-size: 10pt; line-height: 1.6; color: #374151; margin-bottom: 5px; font-weight: 500;">
                    يتم حساب المتوسط المرجح النسبي لكل عبارة باستخدام القانون التالي :
                </p>
                <div style="display: flex; justify-content: center; margin: 10px 0;">
                    <div style="direction: ltr; font-family: 'Times New Roman', serif; font-size: 1.1rem; font-weight: bold; color: #000; display: flex; align-items: center; gap: 6px;">
                        <span><i>S</i></span>
                        <span>=</span>
                        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; margin: 0 2px;">
                            <div style="border-bottom: 1.5px solid #000; padding: 0 4px 15px 4px; line-height: 1; display: flex; align-items: center; gap: 2px;">
                                <div style="display: flex; flex-direction: column; align-items: center; font-size: 0.7em; margin-right: 2px;">
                                    <span style="margin-bottom: -4px;">5</span>
                                    <span style="font-size: 1.6em; font-weight: normal;">&sum;</span>
                                    <span style="margin-top: -4px; position: relative; top: 10px;"><i>i</i>=1</span>
                                </div>
                                <span><i>p</i><sub><i>i</i></sub><i>w</i><sub><i>i</i></sub></span>
                            </div>
                            <span style="padding-top: 2px; line-height: 1.1; position: relative; top: -10px;"><i>w</i><sub><i>max</i></sub></span>
                        </div>
                    </div>
                </div>
                <div style="margin-top: 5px; font-size: 10pt; color: #374151; font-weight: 500;">
                    <div style="display: flex; flex-wrap: wrap; gap: 15px; justify-content: flex-start; padding-right: 10px;">
                        <div style="display: flex; align-items: center; direction: rtl;">
                            <span style="font-family: 'Times New Roman', serif; font-weight: bold; font-style: italic; margin-left: 5px;">S</span>
                            <span>: النسبة النهائية للعبارة</span>
                        </div>
                        <div style="display: flex; align-items: center; direction: rtl;">
                            <span style="font-family: 'Times New Roman', serif; font-weight: bold; font-style: italic; margin-left: 5px;">p<sub>i</sub></span>
                            <span>: النسبة المئوية لكل فئة</span>
                        </div>
                        <div style="display: flex; align-items: center; direction: rtl;">
                            <span style="font-family: 'Times New Roman', serif; font-weight: bold; font-style: italic; margin-left: 5px;">w<sub>i</sub></span>
                            <span>: الوزن الرقمي للفئة (من 1 الي 5)</span>
                        </div>
                        <div style="display: flex; align-items: center; direction: rtl;">
                            <span style="font-family: 'Times New Roman', serif; font-weight: bold; font-style: italic; margin-left: 5px;">w<sub>max</sub></span>
                            <span>: أكبر وزن في المقياس (5)</span>
                        </div>
                    </div>
                </div>
            </div>
        `;

    } else if (pageNum === 4) {
        // Page 4: Mean Calculation
        headerSection = universityHeader;
        headerSection += `
            <!-- 3- حساب الوسط الحسابي -->
            <div style="margin-top: -17px; padding-right: 40px;">
                <h4 style="font-size: 1.1rem; font-weight: 800; color: #4b5563; margin-bottom: 2px;">3- حساب الوسط الحسابي:</h4>
                <p style="font-size: 10pt; line-height: 1.6; color: #374151; margin-bottom: 2px; font-weight: 500;">
                    يتم حساب الوسط الحسابي للمحور باستخدام القانون التالي :
                </p>
                <div style="display: flex; justify-content: center; margin: 5px 0;">
                    <div style="direction: ltr; font-family: 'Times New Roman', serif; font-size: 1.1rem; font-weight: bold; color: #000; display: flex; align-items: center; gap: 6px;">
                        <span style="position: relative; display: inline-block;">
                            <span style="position: absolute; top: 13px; left: 2px; right: 0px; border-top: 1.5px solid #000;"></span>
                            <i>x</i>
                        </span>
                        <span>=</span>
                        <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; margin: 0 2px;">
                            <div style="border-bottom: 1.5px solid #000; padding: 0 4px 9px 4px; line-height: 1; display: flex; align-items: center; gap: 2px;">
                                <div style="display: flex; flex-direction: column; align-items: center; font-size: 0.7em; margin-right: 2px;">
                                    <span style="margin-bottom: -4px;">5</span>
                                    <span style="font-size: 1.6em; font-weight: normal;">&sum;</span>
                                    <span style="margin-top: -4px; position: relative; top: 6px;"><i>i</i>=1</span>
                                </div>
                                <span><i>x</i><sub><i>i</i></sub></span>
                            </div>
                            <span style="padding-top: 2px; line-height: 1.1; position: relative; top: -6px;"><i>n</i></span>
                        </div>
                    </div>
                </div>
                <div style="margin-top: 2px; font-size: 10pt; color: #374151; font-weight: 500;">
                    <div style="display: flex; flex-wrap: wrap; gap: 20px; justify-content: flex-start; padding-right: 10px;">
                        <div style="display: flex; align-items: center; direction: rtl;">
                            <div style="display: flex; align-items: center; gap: 5px;">
                                <span style="font-family: 'Times New Roman', serif; font-weight: bold; font-style: italic; position: relative; display: inline-block;">
                                    <span style="position: absolute; top: 13px; left: 1px; right: 1px; border-top: 1.5px solid #000;"></span>
                                    x
                                </span>
                                <span>: الوسط الحسابي للمحور</span>
                            </div>
                        </div>
                        <div style="display: flex; align-items: center; direction: rtl;">
                            <span style="font-family: 'Times New Roman', serif; font-weight: bold; font-style: italic; margin-left: 5px;">x<sub>i</sub></span>
                            <span>: درجة كل عبارة</span>
                        </div>
                        <div style="display: flex; align-items: center; direction: rtl;">
                            <span style="font-family: 'Times New Roman', serif; font-weight: bold; font-style: italic; margin-left: 5px;">n</span>
                            <span>: عدد العبارات الخاصة بالمحور</span>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 4- التمثيل البياني للنتائج -->
            <div style="margin-top: 10px; padding-right: 40px;">
                <h4 style="font-size: 1.1rem; font-weight: 800; color: #4b5563; margin-bottom: 2px;">4- التمثيل البياني للنتائج:</h4>
                <p style="font-size: 10pt; line-height: 1.6; color: #374151; margin-bottom: 5px; font-weight: 500;">
                    تُعرض النتائج النهائية باستخدام الرسوم
                    البيانية التوضيحية، بهدف تسهيل تفسير البيانات واستخلاص المؤشرات الرئيسية المتعلقة
                    بجودة المقرر، ورضا الطلاب، والجوانب التي تتطلب تحسينًا.
                </p>
            </div>

            <!-- ملخص النتائج -->
            <div style="margin-top: 15px; padding-right: 20px;">
                <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 10px;">
                    <svg style="transform: translateY(1px);" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                        <polyline points="14 2 14 8 20 8"></polyline>
                        <line x1="16" y1="13" x2="8" y2="13"></line>
                        <line x1="16" y1="17" x2="8" y2="17"></line>
                        <polyline points="10 9 9 9 8 9"></polyline>
                    </svg>
                    <h3 style="font-size: 1.3rem; font-weight: 700; color: #dc2626; transform: translateY(-4px);">ملخـــص النتائج</h3>
                </div>
                
        `;

        // --- Calculate Summaries for Table ---
        let summaries = dataOrSummaries || [];
        let axisNames = [
            "مخرجات التعلم المستهدفة",
            "المحاضرات",
            "المحاضر",
            "عضو الهيئة المعاونة",
            "نظام التقويم",
            "المدرجات وقاعات التدريس",
            "المعامل / الورش",
            "اراء عامة حول المقرر الدراسي"
        ];

        if (noAssistant) {
            summaries = summaries.filter((_, i) => i !== 3);
            axisNames = axisNames.filter((_, i) => i !== 3);
        }

        if (noLab) {
            // Remove Lab index (6 if assistant exists, 5 if not)
            const labIndex = noAssistant ? 5 : 6;
            summaries = summaries.filter((_, i) => i !== labIndex);
            axisNames = axisNames.filter((_, i) => i !== labIndex);
        }

        let tableRowsHTML = "";
        summaries.forEach((summary, index) => {
            tableRowsHTML += `
                <tr>
                    <td style="border: 0.5px solid #e2e8f0; padding: 2px 5px; color: #000;"><div style="transform: translateY(-6px);">${axisNames[index]}</div></td>
                    <td style="border: 0.5px solid #e2e8f0; padding: 2px; text-align: center;"><div style="transform: translateY(-6px);">${summary.avgCount}</div></td>
                    <td style="border: 0.5px solid #e2e8f0; padding: 2px; text-align: center;"><div style="transform: translateY(-6px);">${summary.avgPercent.toFixed(2)}%</div></td>
                    <td style="border: 0.5px solid #e2e8f0; padding: 2px; text-align: center;"><div style="transform: translateY(-6px);">${summary.avgTrend}</div></td>
                </tr>
            `;
        });

        headerSection += `
                <p style="font-size: 10pt; line-height: 1.6; color: #374151; text-align: justify; padding-left: 10px; font-weight: 500; margin-bottom: 20px;">
                    الجدول التالي ملخصًا لأداء المحاور الرئيسية التي تناولها استبيان تقييم المقررات
                    الدراسية، حيث تم احتساب النسبة النهائية لكل محور باستخدام المتوسط المرجح
                    لمجموعة العبارات التابعة له، كما تم تحديد الاتجاه العام لكل محور وفقًا لقيمة
                    الدرجة، وذلك على النحو التالي:
                </p>

                <!-- جدول ملخص النتائج -->
                <table style="width: 100%; border-collapse: collapse; font-size: 10pt; margin-top: 10px;">
                    <thead>
                        <tr style="background-color: #fee2e2;">
                            <th style="border: 0.5px solid #e2e8f0; padding: 2px 5px; width: 45%; text-align: right; color: #000; font-weight: normal;"><div style="transform: translateY(-6px);">المحــــــاور</div></th>
                            <th style="border: 0.5px solid #e2e8f0; padding: 2px 5px; width: 15%; text-align: center; color: #000; font-weight: normal;"><div style="transform: translateY(-6px);">العدد</div></th>
                            <th style="border: 0.5px solid #e2e8f0; padding: 2px 5px; width: 15%; text-align: center; color: #000; font-weight: normal;"><div style="transform: translateY(-6px);">النسبة</div></th>
                            <th style="border: 0.5px solid #e2e8f0; padding: 2px 5px; width: 25%; text-align: center; color: #000; font-weight: normal;"><div style="transform: translateY(-6px);">الاتجاه العام</div></th>
                        </tr>
                    </thead>
                    <tbody>
                        ${tableRowsHTML}
                    </tbody>
                </table>

                <!-- الرسم البياني للأعمدة -->
                <div style="margin-top: 10px; width: 100%;">
                    <h4 style="font-size: 1rem; font-weight: 600; color: #4b5563; margin-bottom: 15px; text-align: center;">التمثيل البياني لنسب تحقق المحاور</h4>
                    <div style="display: flex; align-items: flex-end; justify-content: space-around; height: 200px; width: 100%; border-bottom: 1px solid #cbd5e1; border-right: 1px solid #cbd5e1; padding-bottom: 5px; padding-right: 5px; position: relative;">
                        <div style="position: absolute; top: 0; left: 0; right: 0; height: 100%; display: flex; flex-direction: column; justify-content: space-between; z-index: 0; pointer-events: none;">
                            <div style="border-top: 1px dashed #f1f5f9; width: 100%; height: 0;"></div>
                            <div style="border-top: 1px dashed #f1f5f9; width: 100%; height: 0;"></div>
                            <div style="border-top: 1px dashed #f1f5f9; width: 100%; height: 0;"></div>
                            <div style="border-top: 1px dashed #f1f5f9; width: 100%; height: 0;"></div>
                        </div>
                        ${summaries.map((summary, index) => {
            const height = summary.avgPercent; // 0-100
            const chartColors = [
                ['#4f46e5', '#818cf8'], // Indigo
                ['#06b6d4', '#67e8f9'], // Cyan
                ['#8b5cf6', '#c4b5fd'], // Violet
                ['#ec4899', '#f9a8d4'], // Pink
                ['#10b981', '#6ee7b7'], // Emerald
                ['#f59e0b', '#fcd34d'], // Amber
                ['#3b82f6', '#93c5fd'], // Blue
                ['#ef4444', '#fca5a5']  // Red
            ];
            let shortAxisNames = ["المخرجات", "المحاضرات", "المحاضر", "الهيئة المعاونة", "التقويم", "المدرجات", "المعامل", "آراء عامة"];
            if (noAssistant) {
                shortAxisNames = shortAxisNames.filter((_, i) => i !== 3);
            }
            if (noLab) {
                const labIndex = noAssistant ? 5 : 6;
                shortAxisNames = shortAxisNames.filter((_, i) => i !== labIndex);
            }
            const [color1, color2] = chartColors[index];
            const name = shortAxisNames[index];

            return `
                                    <div style="z-index: 1; display: flex; flex-direction: column; align-items: center; width: 10%; group;">
                                        <span style="font-size: 8pt; color: ${color1}; margin-bottom: 4px; font-weight: bold;">${height.toFixed(1)}%</span>
                                        <div style="width: 70%; height: ${height * 1.5}px; background: linear-gradient(to top, ${color1}, ${color2}); border-radius: 4px 4px 0 0; transition: height 0.5s;"></div>
                                        <span style="font-size: 7pt; margin-top: 8px; text-align: center; color: #374151; height: 30px; overflow: hidden; line-height: 1.1;">${name}</span>
                                    </div>
                                `;
        }).join('')
            }
                    </div>
                </div>
            </div>
        `;

    } else if (axisData) {
        // --- الصفحة الخامسة (عنوان المحور الأول) ---
        let currentAxis = { title: "مخرجات التعلم المستهدفة", icon: `<path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10zM12 16a4 4 0 100-8 4 4 0 000 8zM12 14a2 2 0 100-4 2 2 0 000 4z" />` };
        if (axisData) currentAxis = axisData;

        headerSection = universityHeader;
        headerSection += `
            <div style="margin-top: 10px; margin-bottom: 1cm; display: flex; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 12px; padding-bottom: 8px; border-bottom: 2px solid #dc2626;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5">
                        ${currentAxis.icon}
                    </svg>
                    <h1 style="font-size: 1.6rem; font-weight: 800; color: #1e293b; margin: 0; line-height: 1; transform: translateY(-14px);">
                        ${currentAxis.title}
                    </h1>
                </div>
            </div>
        `;

        if (currentAxis.title.includes("التوصي")) {
            // Filter data for Recommendations (Percentage < 70%)
            const recommendations = [];
            if (finalData && finalData.length > 6) {
                // Skip first 6 rows (headers/empty)
                for (let i = 6; i < finalData.length; i++) {
                    const row = finalData[i];
                    if (!row) continue;

                    // Column M is index 12 (Percentage)
                    // Column A is index 0 (Statement)
                    // Column N is index 13 (General Trend)

                    let percentVal = 0;
                    let percentStr = "";
                    const rawPercent = row[12];

                    if (rawPercent && typeof rawPercent === 'object' && rawPercent.v !== undefined) {
                        percentVal = rawPercent.v; // Assuming 0-1
                        percentStr = (percentVal * 100).toFixed(2) + "%";
                    } else if (typeof rawPercent === 'number') {
                        percentVal = rawPercent; // Assuming 0-1 if small, or 0-100? Usually excelProcessor uses 0-1 for numbers
                        // Safety check: if > 1, assume 0-100
                        if (percentVal > 1) percentVal = percentVal / 100;
                        percentStr = (percentVal * 100).toFixed(2) + "%";
                    } else if (typeof rawPercent === 'string') {
                        const cleanStr = rawPercent.replace('%', '').trim();
                        const parsed = parseFloat(cleanStr);
                        if (!isNaN(parsed)) {
                            percentVal = parsed / 100;
                            percentStr = rawPercent;
                        }
                    }

                    // Check condition: Less than 70% (0.7)
                    if (percentVal < 0.7 && percentVal > 0) { // Ensure it's not 0 or empty unless intended
                        const statement = row[0] || "";
                        // Skip if statement is empty or just "بنود الاستبيان" (though filter should handle it, safe to check)
                        if (!statement || statement.includes("بنود الاستبيان")) continue;

                        let trend = "";
                        const rawTrend = row[13];
                        if (rawTrend && typeof rawTrend === 'object' && rawTrend.v !== undefined) {
                            trend = rawTrend.v;
                        } else {
                            trend = rawTrend || "";
                        }

                        recommendations.push({ statement, percentStr, trend });
                    }
                }
            }

            if (recommendations.length > 0) {
                // Render Custom 3-Column Table for Recommendations
                headerSection += `
                <div style="margin-top: 20px; padding: 0 15px; direction: rtl;">
                    <table style="width: 100%; border-collapse: collapse; font-size: 10pt; text-align: center; direction: rtl;">
                        <thead>
                            <tr style="background-color: #fee2e2; font-weight: bold; color: #1e293b;">
                                <td style="border: 1px solid #94a3b8; padding: 8px; width: 60%;">العبــارات</td>
                                <td style="border: 1px solid #94a3b8; padding: 8px; width: 20%;">النسبــة</td>
                                <td style="border: 1px solid #94a3b8; padding: 8px; width: 20%;">الاتجــاه العام</td>
                            </tr>
                        </thead>
                        <tbody>
                `;

                recommendations.forEach(rec => {
                    headerSection += `
                        <tr>
                            <td style="border: 1px solid #94a3b8; padding: 6px; text-align: right;"><div style="transform: translateY(-5px);">${rec.statement}</div></td>
                            <td style="border: 1px solid #94a3b8; padding: 6px;"><div style="transform: translateY(-5px);">${rec.percentStr}</div></td>
                            <td style="border: 1px solid #94a3b8; padding: 6px;"><div style="transform: translateY(-5px);">${rec.trend}</div></td>
                        </tr>
                    `;
                });

                headerSection += `
                        </tbody>
                    </table>
                </div>
                `;
            } else {
                headerSection += `
                    <div style="margin-top: 50px; text-align: center; width: 100%;">
                        <h2 style="font-size: 1.5rem; font-weight: bold; color: #dc2626;">
                            لا يوجد تــوصيـــات لهـــذا المقرر
                        </h2>
                    </div>
                `;
            }

            // Add Signatures Section
            headerSection += `
                <div style="margin-top: 80px; display: flex; justify-content: space-between; padding: 0 40px; direction: rtl; font-family: 'Tajawal', sans-serif; color: #000;">
                    <div style="text-align: center;">
                        <div style="font-weight: bold; margin-bottom: 5px; font-size: 1.1rem; color: #000;">د / رويدا علي عبدالباري</div>
                        <div style="font-size: 1rem; color: #6b7280; margin-bottom: 15px; font-weight: bold;">رئيس لجنة القياس والتقويم</div>
                        <div style="font-weight: bold; color: #374151;">التوقيع : ........................</div>
                    </div>
                    <div style="text-align: center;">
                        <div style="font-weight: bold; margin-bottom: 5px; font-size: 1.1rem; color: #000;">د/ هند محمد الجميل</div>
                        <div style="font-size: 1rem; color: #6b7280; margin-bottom: 15px; font-weight: bold;">مدير وحدة الجودة</div>
                        <div style="font-weight: bold; color: #374151;">التوقيع : ........................</div>
                    </div>
                </div>
            `;
        } else {
            headerSection = appendTableAndChart(headerSection, dataOrSummaries, currentAxis.title, renderOptions);
        }

    } else if (pageNum === 6) {
        // --- صفحة 6: المحاضرات ---
        const currentAxis = { title: "المحاضـــرات", icon: `<path d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />` };

        headerSection = universityHeader;
        headerSection += `
            <div style="margin-top: 10px; margin-bottom: 1cm; display: flex; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 12px; padding-bottom: 8px; border-bottom: 2px solid #dc2626;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5">
                        ${currentAxis.icon}
                    </svg>
                    <h1 style="font-size: 1.6rem; font-weight: 800; color: #1e293b; margin: 0; line-height: 1; transform: translateY(-14px);">
                        ${currentAxis.title}
                    </h1>
                </div>
            </div>
        `;
        headerSection = appendTableAndChart(headerSection, dataOrSummaries, currentAxis.title, renderOptions);

    } else if (pageNum === 7) {
        // --- صفحة 7: المحاضر ---
        const currentAxis = { title: "المحــاضر", icon: `<path d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />` };

        headerSection = universityHeader;
        headerSection += `
            <div style="margin-top: 10px; margin-bottom: 1cm; display: flex; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 12px; padding-bottom: 8px; border-bottom: 2px solid #dc2626;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        ${currentAxis.icon}
                    </svg>
                    <h1 style="font-size: 1.6rem; font-weight: 800; color: #1e293b; margin: 0; line-height: 1; transform: translateY(-14px);">
                        ${currentAxis.title}
                    </h1>
                </div>
            </div>
        `;
        headerSection = appendTableAndChart(headerSection, dataOrSummaries, currentAxis.title, renderOptions);

    } else if (pageNum === 8) {
        // --- صفحة 8: عضو الهيئة المعاونة ---
        const currentAxis = { title: "عضو الهيئة المعاونة", icon: `<path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />` };

        headerSection = universityHeader;
        headerSection += `
            <div style="margin-top: 10px; margin-bottom: 1cm; display: flex; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 12px; padding-bottom: 8px; border-bottom: 2px solid #dc2626;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        ${currentAxis.icon}
                    </svg>
                    <h1 style="font-size: 1.6rem; font-weight: 800; color: #1e293b; margin: 0; line-height: 1; transform: translateY(-14px);">
                        ${currentAxis.title}
                    </h1>
                </div>
            </div>
        `;
        headerSection = appendTableAndChart(headerSection, dataOrSummaries, currentAxis.title, renderOptions);

    } else if (pageNum === 9) {
        // --- صفحة 9: نظام التقويم ---
        const currentAxis = { title: "نظام التقويم", icon: `<path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />` };

        headerSection = universityHeader;
        headerSection += `
            <div style="margin-top: 10px; margin-bottom: 1cm; display: flex; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 12px; padding-bottom: 8px; border-bottom: 2px solid #dc2626;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        ${currentAxis.icon}
                    </svg>
                    <h1 style="font-size: 1.6rem; font-weight: 800; color: #1e293b; margin: 0; line-height: 1; transform: translateY(-14px);">
                        ${currentAxis.title}
                    </h1>
                </div>
            </div>
        `;
        headerSection = appendTableAndChart(headerSection, dataOrSummaries, currentAxis.title, renderOptions);

    } else if (pageNum === 10) {
        // --- صفحة 10: المدرجات وقاعات التدريس ---
        const currentAxis = { title: "المدرجات وقاعات التدريس", icon: `<path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />` };

        headerSection = universityHeader;
        headerSection += `
            <div style="margin-top: 10px; margin-bottom: 1cm; display: flex; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 12px; padding-bottom: 8px; border-bottom: 2px solid #dc2626;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        ${currentAxis.icon}
                    </svg>
                    <h1 style="font-size: 1.6rem; font-weight: 800; color: #1e293b; margin: 0; line-height: 1; transform: translateY(-14px);">
                        ${currentAxis.title}
                    </h1>
                </div>
            </div>
        `;
        headerSection = appendTableAndChart(headerSection, dataOrSummaries, currentAxis.title, renderOptions);

    } else if (pageNum === 12) {
        // --- صفحة 12: آراء عامة حول المقرر الدراسي ---
        const currentAxis = { title: "آراء عامة حول المقرر الدراسي", icon: `<path d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />` };

        headerSection = universityHeader;
        headerSection += `
            <div style="margin-top: 10px; margin-bottom: 1cm; display: flex; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 12px; padding-bottom: 8px; border-bottom: 2px solid #dc2626;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        ${currentAxis.icon}
                    </svg>
                    <h1 style="font-size: 1.6rem; font-weight: 800; color: #1e293b; margin: 0; line-height: 1; transform: translateY(-14px);">
                        ${currentAxis.title}
                    </h1>
                </div>
            </div>
        `;
        headerSection = appendTableAndChart(headerSection, dataOrSummaries, currentAxis.title, renderOptions);

    } else if (isFirstPage) {
        // --- الصفحة الأولى: الغلاف ---
        const filledCount = capturedHeaderData.F26 || "0";
        const currentAxis = { title: "", icon: "" }; // Fix: Define currentAxis to prevent error on first page
        const registeredCount = capturedHeaderData.L26 || "0";
        const academicYear = capturedHeaderData.J18 || "";
        const semester = capturedHeaderData.J20 || "";
        const assistant = capturedHeaderData.Assistant || "";

        let percentage = "0%";
        const filledNum = parseFloat(filledCount);
        const registeredNum = parseFloat(registeredCount);
        if (registeredNum > 0 && !isNaN(filledNum)) {
            percentage = Math.round((filledNum / registeredNum) * 100) + "%";
        }

        // Extract Course Code from D10 (get text inside parentheses)
        let courseCode = capturedHeaderData.D10 || '-';
        const codeMatch = courseCode.match(/\(([^)]+)\)/);
        if (codeMatch && codeMatch[1]) {
            courseCode = codeMatch[1];
        }

        headerSection = `
            ${universityHeader}
            <div style="margin-top: 2cm; margin-bottom: 2cm; position: relative; text-align: right;">
                <div style="position: absolute; top: 15px; right: 0; bottom: -15px; width: 160px; background-color: #fca5a5; opacity: 0.4; z-index: 0;"></div>
                <div style="position: relative; z-index: 1; padding-right: 20px;">
                    <h1 class="text-4xl font-bold text-gray-700 mb-2">استبيان لتقويم مقرر دراسي</h1>
                    <h2 class="text-2xl text-gray-500 mb-2">تقرير نتائج الاستبيانات : استبيان رأي الطالب</h2>
                    <h3 class="text-3xl font-bold text-gray-600">لجنة القياس والتقويم</h3>
                </div>
            </div>
            <div style="display: flex; align-items: flex-start; gap: 10px; margin-bottom: 15px; padding-right: 5px;">
                <svg style="transform: translateY(5px);" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                    <polyline points="14 2 14 8 20 8"></polyline>
                    <line x1="16" y1="13" x2="8" y2="13"></line>
                    <line x1="16" y1="17" x2="8" y2="17"></line>
                    <polyline points="10 9 9 9 8 9"></polyline>
                </svg>
                <h3 style="font-size: 1.25rem; font-weight: 800; color: #1f2937; margin: 0;">البيانات الأساسية</h3>
            </div>
            <div style="margin-top: 0.5cm; margin-bottom: 1cm;">
                <table style="width: 100%; border-collapse: collapse; font-size: 10pt; font-weight: bold;">
                    <colgroup><col style="width: 40%;"><col style="width: 60%;"></colgroup>
                    <tr><td style="padding: 0px 6px 12px 6px; text-align: right; background-color: #fff; white-space: nowrap;">اسم المقرر :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">${capturedHeaderData.B10 || '-'}</td></tr>
                    <tr style="background-color: #fee2e2;"><td style="padding: 0px 6px 12px 6px; text-align: right; white-space: nowrap;">رمز المقرر :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">${courseCode}</td></tr>
                    <tr><td style="padding: 0px 6px 12px 6px; text-align: right; background-color: #fff; white-space: nowrap;">القسم العلمي :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">${capturedHeaderData.A8 || '-'}</td></tr>
                    <tr style="background-color: #fee2e2;"><td style="padding: 0px 6px 12px 6px; text-align: right; white-space: nowrap;">أستاذ المقرر :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">${capturedHeaderData.F10 || '-'}</td></tr>
                    <tr><td style="padding: 0px 6px 12px 6px; text-align: right; background-color: #fff; white-space: nowrap;">عضو الهيئة المعاونة :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">${assistant}</td></tr>
                    <tr style="background-color: #fee2e2;"><td style="padding: 0px 6px 12px 6px; text-align: right; white-space: nowrap;">عدد الطلاب الذين قاموا بملء الاستبيان :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">${filledCount}</td></tr>
                    <tr><td style="padding: 0px 6px 12px 6px; text-align: right; background-color: #fff; white-space: nowrap;">عدد الطلاب المسجلين للمادة :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">${registeredCount}</td></tr>
                    <tr style="background-color: #fee2e2;"><td style="padding: 0px 6px 12px 6px; text-align: right; white-space: nowrap;">نسبة المشاركين في الاستبيان :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">${percentage}</td></tr>
                    <tr><td style="padding: 0px 6px 12px 6px; text-align: right; background-color: #fff; white-space: nowrap;">العام الدراسي :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">${academicYear}</td></tr>
                    <tr style="background-color: #fee2e2;"><td style="padding: 0px 6px 12px 6px; text-align: right; white-space: nowrap;">الفصل الدراسي :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">${semester}</td></tr>
                    <tr><td style="padding: 0px 6px 12px 6px; text-align: right; background-color: #fff; white-space: nowrap;">موجه الى :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">مدير وحدة الجودة بالكلية</td></tr>
                </table>
            </div>
            <div style="display: flex; align-items: flex-start; gap: 10px; margin-bottom: 25px; padding-right: 5px;">
                <svg style="transform: translateY(5px);" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                    <circle cx="12" cy="7" r="4"></circle>
                </svg>
                <h3 style="font-size: 1.25rem; font-weight: 800; color: #1f2937; margin: 0;">القائم بالتقييم</h3>
            </div>
            <div style="display: flex; justify-content: space-between; margin-bottom: 1cm; padding: 0 10px; font-size: 0.9rem; font-weight: bold; color: #374151; text-align: center;">
                <div style="display: flex; flex-direction: column; gap: 5px;">
                    <div style="color: #000;">د / رويدا علي</div>
                    <div style="font-size: 0.8rem; color: #6b7280;">رئيس لجنة القياس والتقويم</div>
                    <div style="margin-top: 5px;">التوقيع : .....................</div>
                </div>
                <div style="display: flex; flex-direction: column; gap: 5px;">
                    <div style="color: #000;">احمد ابراهيم</div>
                    <div style="font-size: 0.8rem; color: #6b7280;">عضو لجنة القياس والتقويم</div>
                    <div style="margin-top: 5px;">التوقيع : .....................</div>
                </div>
                <div style="display: flex; flex-direction: column; gap: 5px;">
                    <div style="color: #000;">${reviewerName || '.....................'}</div>
                    <div style="font-size: 0.8rem; color: #6b7280;">القائم بالمراجعة</div>
                    <div style="margin-top: 5px;">التوقيع : .....................</div>
                </div>
            </div>
        `;

    } else if (pageNum === 8) {
        // --- صفحة 8: عضو الهيئة المعاونة ---
        const currentAxis = { title: "عضو الهيئة المعاونة", icon: `<path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />` };

        headerSection = universityHeader;
        headerSection += `
            <div style="margin-top: 10px; margin-bottom: 1cm; display: flex; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 12px; padding-bottom: 8px; border-bottom: 2px solid #dc2626;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        ${currentAxis.icon}
                    </svg>
                    <h1 style="font-size: 1.6rem; font-weight: 800; color: #1e293b; margin: 0; line-height: 1; transform: translateY(-14px);">
                        ${currentAxis.title}
                    </h1>
                </div>
            </div>
        `;

    } else if (pageNum === 9) {
        // --- صفحة 9: نظام التقويم ---
        const currentAxis = { title: "نظام التقويم", icon: `<path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4" />` };

        headerSection = universityHeader;
        headerSection += `
            <div style="margin-top: 10px; margin-bottom: 1cm; display: flex; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 12px; padding-bottom: 8px; border-bottom: 2px solid #dc2626;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        ${currentAxis.icon}
                    </svg>
                    <h1 style="font-size: 1.6rem; font-weight: 800; color: #1e293b; margin: 0; line-height: 1; transform: translateY(-14px);">
                        ${currentAxis.title}
                    </h1>
                </div>
            </div>
        `;

    } else if (pageNum === 10) {
        // --- صفحة 10: المدرجات وقاعات التدريس ---
        const currentAxis = { title: "المدرجات وقاعات التدريس", icon: `<path d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" />` };

        headerSection = universityHeader;
        headerSection += `
            <div style="margin-top: 10px; margin-bottom: 1cm; display: flex; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 12px; padding-bottom: 8px; border-bottom: 2px solid #dc2626;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        ${currentAxis.icon}
                    </svg>
                    <h1 style="font-size: 1.6rem; font-weight: 800; color: #1e293b; margin: 0; line-height: 1; transform: translateY(-14px);">
                        ${currentAxis.title}
                    </h1>
                </div>
            </div>
        `;

    } else if (pageNum === 11) {
        // --- صفحة 11: المعامل / الورش ---
        const currentAxis = { title: "المعامل / الورش", icon: `<path d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />` };

        headerSection = universityHeader;
        headerSection += `
            <div style="margin-top: 10px; margin-bottom: 1cm; display: flex; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 12px; padding-bottom: 8px; border-bottom: 2px solid #dc2626;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        ${currentAxis.icon}
                    </svg>
                    <h1 style="font-size: 1.6rem; font-weight: 800; color: #1e293b; margin: 0; line-height: 1; transform: translateY(-14px);">
                        ${currentAxis.title}
                    </h1>
                </div>
            </div>
        `;

    } else if (pageNum === 12) {
        // --- صفحة 12: آراء عامة حول المقرر الدراسي ---
        const currentAxis = { title: "آراء عامة حول المقرر الدراسي", icon: `<path d="M7 8h10M7 12h4m1 8l-4-4H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-3l-4 4z" />` };

        headerSection = universityHeader;
        headerSection += `
            <div style="margin-top: 10px; margin-bottom: 1cm; display: flex; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 12px; padding-bottom: 8px; border-bottom: 2px solid #dc2626;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        ${currentAxis.icon}
                    </svg>
                    <h1 style="font-size: 1.6rem; font-weight: 800; color: #1e293b; margin: 0; line-height: 1; transform: translateY(-14px);">
                        ${currentAxis.title}
                    </h1>
                </div>
            </div>
        `;

    } else if (pageNum === 13) {
        // --- صفحة 13: التوصيات ---
        const currentAxis = { title: "التوصيات", icon: `<path d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />` };

        headerSection = universityHeader;
        headerSection += `
            <div style="margin-top: 10px; margin-bottom: 1cm; display: flex; justify-content: center;">
                <div style="display: inline-flex; align-items: center; gap: 12px; padding-bottom: 8px; border-bottom: 2px solid #dc2626;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                        ${currentAxis.icon}
                    </svg>
                    <h1 style="font-size: 1.6rem; font-weight: 800; color: #1e293b; margin: 0; line-height: 1; transform: translateY(-14px);">
                        ${currentAxis.title}
                    </h1>
                </div>
            </div>
        `;

    } else if (isFirstPage) {
        // --- الصفحة الأولى: الغلاف ---
        const filledCount = capturedHeaderData.F26 || "0";
        const registeredCount = capturedHeaderData.L26 || "0";
        const academicYear = capturedHeaderData.J18 || "";
        const semester = capturedHeaderData.J20 || "";
        const assistant = capturedHeaderData.Assistant || "";

        let percentage = "0%";
        const filledNum = parseFloat(filledCount);
        const registeredNum = parseFloat(registeredCount);
        if (registeredNum > 0 && !isNaN(filledNum)) {
            percentage = Math.round((filledNum / registeredNum) * 100) + "%";
        }

        // Extract Course Code from D10 (get text inside parentheses)
        let courseCode = capturedHeaderData.D10 || '-';
        const codeMatch = courseCode.match(/\(([^)]+)\)/);
        if (codeMatch && codeMatch[1]) {
            courseCode = codeMatch[1];
        }

        headerSection = universityHeader;
        headerSection += `
            <div style="position: absolute; top: 50%; left: 50%; transform: translate(-50%, -50%); text-align: center; width: 100%;">
                <h1 style="font-size: 36pt; font-weight: 800; color: #1e293b; margin-bottom: 20px;">تقرير تقييم المقرر</h1>
                <h2 style="font-size: 24pt; font-weight: 600; color: #4b5563; margin-bottom: 40px;">${courseCode} - ${formData.courseName || 'اسم المقرر'}</h2>
                
                <div style="display: inline-block; text-align: right; background-color: #f8fafc; padding: 30px; border-radius: 12px; border: 1px solid #e2e8f0;">
                    <p style="font-size: 16pt; margin-bottom: 15px; color: #374151;"><strong>العام الجامعي:</strong> ${academicYear}</p>
                    <p style="font-size: 16pt; margin-bottom: 15px; color: #374151;"><strong>الفصل الدراسي:</strong> ${semester}</p>
                    <p style="font-size: 16pt; margin-bottom: 15px; color: #374151;"><strong>عدد الطلاب المسجلين:</strong> ${registeredCount}</p>
                    <p style="font-size: 16pt; margin-bottom: 15px; color: #374151;"><strong>عدد الطلاب المشاركين:</strong> ${filledCount}</p>
                    <p style="font-size: 16pt; margin-bottom: 0; color: #374151;"><strong>نسبة المشاركة:</strong> <span style="color: #dc2626; font-weight: bold;">${percentage}</span></p>
                </div>
            </div>
        `;
    }

    if (typeof tableHTML === 'undefined') { var tableHTML = ''; }

    return `<div class="report-page-container ${pageClass}">
                ${strips}
                ${headerSection}
                ${tableHTML}
                ${pageNum > 1 ? `<div class="page-number" style="z-index: 9999; position: absolute; bottom: 8mm; left: 50%; transform: translateX(-50%);">صفحة ${pageNum - 1}</div>` : ''}
                <div style="position: absolute; bottom: 8mm; left: 20mm; font-size: 9pt; color: #6366f1; font-family: sans-serif; z-index: 9999; display: flex; align-items: center; gap: 6px;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transform: translateY(3px);">
                        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                        <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                        <line x1="12" y1="22.08" x2="12" y2="12"></line>
                    </svg>
                    <span style="font-weight: 600; font-size: 11pt;">Edumatrix</span>
                </div>
                <div style="position: absolute; bottom: 8mm; right: 20mm; font-size: 9pt; color: #94a3b8; font-family: sans-serif; z-index: 9999;">
                    © Ahmed Ibrahim
                </div>
            </div>`;
}

function appendTableAndChart(headerSection, rows, titleToRemove, renderOptions = { renderTable: true, renderChart: true }) {
    if (rows && rows.length > 0) {
        // Check if headers exist, if not prepend them
        const firstCell = rows[0][0] ? rows[0][0].toString().trim() : "";
        if (firstCell !== "العبــارات") {
            const standardHeaders = [
                ["العبــارات", "موافق تماماَ", "", "موافق", "", "الي حد ما", "", "غير موافق", "", "غير موافق تماماَ", "", "الاجمــالي", "", "الاتجــاه العام"],
                ["", "العدد", "النسبــة", "العدد", "النسبــة", "العدد", "النسبــة", "العدد", "النسبــة", "العدد", "النسبــة", "العدد", "النسبــة", ""]
            ];
            rows = [...standardHeaders, ...rows];
        }

        if (renderOptions.renderTable) {
            headerSection += `
                <div style="margin-top: 20px; padding: 0 15px; direction: rtl;">
                    <table style="width: 100%; border-collapse: collapse; font-size: 8pt; text-align: center; direction: rtl;">
                        <tbody>
            `;

            rows.forEach((row, rowIndex) => {
                headerSection += `<tr>`;

                // Ensure we always render exactly 14 columns (0-13)
                for (let i = 0; i < 14; i++) {
                    // --- Header Merging Logic ---
                    if (rowIndex === 0) {
                        if (i !== 0 && i !== 13 && i % 2 === 0) {
                            continue;
                        }
                    } else if (rowIndex === 1) {
                        if (i === 0 || i === 13) {
                            continue;
                        }
                    }

                    let cell = row[i];
                    let cellContent = (cell !== undefined && cell !== null) ? cell : "";

                    // Remove Title if present
                    // Remove Title if present
                    if (typeof cellContent === 'string' && titleToRemove) {
                        // Create a clean version of the title (remove all Tatweels)
                        const cleanTitle = titleToRemove.replace(/ـ/g, "");

                        // Escape special regex characters
                        let escapedTitle = cleanTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

                        // Normalize Arabic characters for regex matching
                        escapedTitle = escapedTitle
                            .replace(/[اأإآ]/g, "[اأإآ]")
                            .replace(/[ةه]/g, "[ةه]")
                            .replace(/[يى]/g, "[يى]");

                        // The regex matches: start of string, optional spaces, the title (allowing for optional Tatweels between chars), optional spaces/punctuation
                        const regex = new RegExp(`^\\s*${escapedTitle.split('').join('ـ*')}\\s*[:\\-]?\\s*`, 'i');

                        cellContent = cellContent.replace(regex, "").trim();

                        // Fallback: also try removing the exact titleToRemove just in case
                        cellContent = cellContent.replace(titleToRemove, "").trim();
                    }

                    // Styling
                    let cellStyle = "border: 1px solid #94a3b8; padding: 4px 2px; vertical-align: middle;";
                    let cellAttributes = "";

                    // Header Rows (First 2 rows)
                    if (rowIndex < 2) {
                        cellStyle += " background-color: #fee2e2; font-weight: bold; color: #1e293b;";

                        if (rowIndex === 0) {
                            if (i === 0 || i === 13) {
                                cellAttributes = 'rowspan="2"';
                            } else {
                                cellAttributes = 'colspan="2"';
                            }
                        }
                    }
                    // Alternate row colors for data
                    else if (rowIndex % 2 === 0) {
                        cellStyle += " background-color: #f8fafc;";
                    }

                    // Specific column widths (optional)
                    if (i === 0) {
                        cellStyle += " width: 15%; white-space: nowrap;"; // First column (Label) - Single line
                    }

                    // Raise text by 5px using a wrapper div
                    headerSection += `<td ${cellAttributes} style="${cellStyle}"><div style="transform: translateY(-5px);">${cellContent}</div></td>`;
                }
                headerSection += `</tr>`;
            });

            // --- Calculate Averages for Summary Row ---
            let totalCountSum = 0;
            let totalPercentSum = 0;
            let dataRowCount = 0;

            // Start from index 2 to skip headers
            for (let r = 2; r < rows.length; r++) {
                const row = rows[r];
                if (row) {
                    // Column 11: Count
                    const countVal = parseFloat(row[11]);
                    if (!isNaN(countVal)) {
                        totalCountSum += countVal;
                    }

                    // Column 12: Percentage (remove % if present)
                    let percentStr = row[12] ? row[12].toString() : "0";
                    percentStr = percentStr.replace('%', '');
                    const percentVal = parseFloat(percentStr);
                    if (!isNaN(percentVal)) {
                        totalPercentSum += percentVal;
                    }

                    dataRowCount++;
                }
            }

            let avgCount = 0;
            let avgPercent = 0;
            let avgTrend = "";

            if (dataRowCount > 0) {
                avgCount = Math.round(totalCountSum / dataRowCount);
                avgPercent = totalPercentSum / dataRowCount; // Keep decimal for trend calc

                // Determine Trend based on Average Percentage (0-100 scale)
                const mVal = avgPercent / 100; // Convert to 0-1 scale for comparison
                if (mVal >= 0.2 && mVal <= 0.36) avgTrend = "عدم الموافقة تماماَ";
                else if (mVal >= 0.362 && mVal <= 0.52) avgTrend = "عدم الموافقة";
                else if (mVal >= 0.522 && mVal <= 0.68) avgTrend = "محــايدة";
                else if (mVal >= 0.682 && mVal <= 0.84) avgTrend = "المـوافقـة";
                else if (mVal > 0.84) avgTrend = "الموافقة تماماَ";
            }

            // --- Render Summary Row ---
            headerSection += `
                <tr style="background-color: #fee2e2; font-weight: bold; color: #1e293b;">
                    <td style="border: 1px solid #94a3b8; padding: 4px 2px; vertical-align: middle;"><div style="transform: translateY(-5px);">اجمالي درجات العنصر</div></td>
                    <td colspan="10" style="border: 1px solid #94a3b8; padding: 4px 2px; vertical-align: middle;"></td>
                    <td style="border: 1px solid #94a3b8; padding: 4px 2px; vertical-align: middle;"><div style="transform: translateY(-5px);">${avgCount}</div></td>
                    <td style="border: 1px solid #94a3b8; padding: 4px 2px; vertical-align: middle;"><div style="transform: translateY(-5px);">${avgPercent.toFixed(2)}%</div></td>
                    <td style="border: 1px solid #94a3b8; padding: 4px 2px; vertical-align: middle;"><div style="transform: translateY(-5px);">${avgTrend}</div></td>
                </tr>
            `;

            headerSection += `
                        </tbody>
                    </table>
                </div>
            `;
        }

        if (renderOptions.renderChart) {
            // --- Create Bar Chart Visualization ---
            headerSection += `
                <div style="margin-top: 30px; padding: 20px; border: 1px solid #e2e8f0; border-radius: 12px; page-break-inside: avoid; background-color: #fff;">
                    <div style="direction: rtl;">
            `;

            // Loop through data rows (skip headers - rows 0 and 1)
            for (let r = 2; r < rows.length; r++) {
                const row = rows[r];
                if (!row) continue;

                // Get statement name (column 0)
                let statement = row[0] ? row[0].toString() : `العبارة ${r - 1}`;

                if (titleToRemove) {
                    // Create a clean version of the title (remove all Tatweels)
                    const cleanTitle = titleToRemove.replace(/ـ/g, "");

                    // Escape special regex characters
                    let escapedTitle = cleanTitle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

                    // Normalize Arabic characters for regex matching
                    escapedTitle = escapedTitle
                        .replace(/[اأإآ]/g, "[اأإآ]")
                        .replace(/[ةه]/g, "[ةه]")
                        .replace(/[يى]/g, "[يى]");

                    // The regex matches: start of string, optional spaces, the title (allowing for optional Tatweels between chars), optional spaces/punctuation
                    const regex = new RegExp(`^\\s*${escapedTitle.split('').join('ـ*')}\\s*[:\\-]?\\s*`, 'i');

                    statement = statement.replace(regex, "").trim();

                    // Fallback: also try removing the exact titleToRemove just in case
                    statement = statement.replace(titleToRemove, "").trim();
                }

                // Get Total Percentage (column 12)
                let percentStr = row[12] ? row[12].toString() : "0";
                percentStr = percentStr.replace('%', '').trim();
                const percentage = parseFloat(percentStr) || 0;

                // Color palette - Vibrant and clean
                const colors = [
                    '#ef4444', // Red
                    '#f59e0b', // Amber
                    '#84cc16', // Lime
                    '#06b6d4', // Cyan
                    '#6366f1', // Indigo
                    '#d946ef', // Fuchsia
                ];
                const barColor = colors[(r - 2) % colors.length];

                headerSection += `
                    <div style="margin-bottom: 18px; display: flex; align-items: center; gap: 15px; direction: rtl;">
                        <div style="width: 45%; font-size: 10pt; font-weight: 600; color: #374151; text-align: right; line-height: 1.4; transform: translateY(-6px);">
                            ${statement}
                        </div>
                        <div style="flex: 1; position: relative; height: 24px; background-color: #f1f5f9; border-radius: 9999px; overflow: hidden;">
                            <div style="position: absolute; right: 0; top: 0; height: 100%; width: ${percentage}%; background-color: ${barColor}; border-radius: 9999px; transition: width 0.3s ease;"></div>
                            <div style="position: absolute; right: 0; top: 0; width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; font-size: 9pt; font-weight: bold; color: ${percentage > 50 ? 'white' : '#1e293b'}; z-index: 1; transform: translateY(-6px);">
                                ${percentage.toFixed(1)}%
                            </div>
                        </div>
                    </div>
                `;
            }

            headerSection += `
                    </div>
                </div>
            `;
        }
    }
    return headerSection;
}

function calculateAxisSummary(rows) {
    let totalCountSum = 0;
    let totalPercentSum = 0;
    let dataRowCount = 0;

    if (rows && rows.length > 0) {
        // Check if first row is header (if so, skip first 2 rows)
        let startIndex = 0;
        const firstCell = rows[0][0] ? rows[0][0].toString().trim() : "";
        if (firstCell === "العبــارات") {
            startIndex = 2;
        }

        for (let r = startIndex; r < rows.length; r++) {
            const row = rows[r];
            if (row) {
                // Column 11: Count
                const countVal = parseFloat(row[11]);
                if (!isNaN(countVal)) {
                    totalCountSum += countVal;
                }

                // Column 12: Percentage
                let percentStr = row[12] ? row[12].toString() : "0";
                percentStr = percentStr.replace('%', '');
                const percentVal = parseFloat(percentStr);
                if (!isNaN(percentVal)) {
                    totalPercentSum += percentVal;
                }

                dataRowCount++;
            }
        }
    }

    let avgCount = 0;
    let avgPercent = 0;
    let avgTrend = "";

    if (dataRowCount > 0) {
        avgCount = Math.round(totalCountSum / dataRowCount);
        avgPercent = totalPercentSum / dataRowCount;

        const mVal = avgPercent / 100;
        if (mVal >= 0.2 && mVal <= 0.36) avgTrend = "عدم الموافقة تماماَ";
        else if (mVal >= 0.362 && mVal <= 0.52) avgTrend = "عدم الموافقة";
        else if (mVal >= 0.522 && mVal <= 0.68) avgTrend = "محــايدة";
        else if (mVal >= 0.682 && mVal <= 0.84) avgTrend = "المـوافقـة";
        else if (mVal > 0.84) avgTrend = "الموافقة تماماَ";
    }

    return { avgCount, avgPercent, avgTrend };
}
