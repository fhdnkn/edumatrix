import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

import { appConfig } from '../config/appConfig';

// Preload Tajawal font
const preloadFont = async () => {
    // Add font link if not exists
    if (!document.querySelector('link[href*="Tajawal"]')) {
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = 'https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap';
        document.head.appendChild(link);
    }

    // Wait for font to load
    try {
        await document.fonts.load('700 16px Tajawal');
        await document.fonts.load('400 16px Tajawal');
        // Additional wait to ensure font is fully ready
        await new Promise(resolve => setTimeout(resolve, 300));
    } catch (e) {
        console.warn('Font loading warning:', e);
    }
};

export const generateStudentSatisfactionPDF = async (processedData, logoBase64 = null, basicData = {}, categoryAverages = [], analysisData = [], suggestions = [], recommendations = [], showSuggestions = true) => {
    console.log('Starting PDF Generation...');

    // Preload font first
    await preloadFont();
    console.log('Font preloaded.');

    console.log('Data received:', {
        processedDataLength: processedData?.length,
        logoBase64: logoBase64 ? 'Present' : 'Missing',
        basicData,
        categoryAveragesLength: categoryAverages?.length,
        analysisDataLength: analysisData?.length,
        suggestionsLength: suggestions?.length,
        recommendationsLength: recommendations?.length
    });

    const container = document.createElement('div');
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    container.style.top = '0';
    document.body.appendChild(container);

    try {
        const dataRows = processedData.slice(1);
        const totalStudents = dataRows.length;

        // Calculate participation percentage
        const totalStudentsNum = parseInt(basicData.totalStudents) || 0;
        const participationPercentage = totalStudentsNum > 0
            ? Math.round((totalStudents / totalStudentsNum) * 100) + '%'
            : '-';

        let currentPage = 1;

        console.log('Rendering Page 1...');
        await renderPage1(container, totalStudents, logoBase64, basicData, participationPercentage, currentPage++);
        console.log('Rendering Page 2...');
        await renderPage2(container, logoBase64, currentPage++);
        console.log('Rendering Page 3...');
        await renderPage3(container, logoBase64, currentPage++);
        console.log('Rendering Page 4...');
        await renderPage4(container, logoBase64, dataRows, categoryAverages, currentPage++);

        // Split analysisData for Page 5, 6, and 7
        // analysisData[0] and [1] are headers, we skip them for rendering as the component handles headers
        const data = analysisData.slice(2);

        // Find index of "تاسعاً" for Page 6 start
        const splitIndexPage6 = data.findIndex(row => row[0] && row[0].includes('تاسعاً'));

        let page5Data = [];
        let remainingData = [];
        let page6Data = [];
        let page7Data = [];

        if (splitIndexPage6 !== -1) {
            page5Data = data.slice(0, splitIndexPage6);
            remainingData = data.slice(splitIndexPage6);
        } else {
            page5Data = data;
        }

        // Find index of "الخامس عشر" for Page 7 start within remainingData
        const splitIndexPage7 = remainingData.findIndex(row => row[0] && row[0].includes('الخامس عشر'));

        if (splitIndexPage7 !== -1) {
            page6Data = remainingData.slice(0, splitIndexPage7);
            page7Data = remainingData.slice(splitIndexPage7);
        } else {
            page6Data = remainingData;
        }

        console.log('Rendering Analysis Pages...');
        await renderAnalysisTablePage(container, logoBase64, page5Data, currentPage++);
        if (page6Data.length > 0) {
            await renderAnalysisTablePage(container, logoBase64, page6Data, currentPage++);
        }
        if (page7Data.length > 0) {
            await renderAnalysisTablePage(container, logoBase64, page7Data, currentPage++);
        }

        // Page 8 (Portrait)
        console.log('Rendering Page 8...');
        await renderPage8(container, logoBase64, suggestions, recommendations, showSuggestions, currentPage++);

        // Get all pages
        const pages = container.querySelectorAll('.report-page-container');
        console.log(`Total pages rendered: ${pages.length}`);

        const pdf = new jsPDF('p', 'mm', 'a4');

        // Render each page
        for (let i = 0; i < pages.length; i++) {
            console.log(`Converting Page ${i + 1} to Image...`);
            // Pages 5, 6, and 7 (indices 4, 5, 6) are landscape
            // Page 8 (index 7) is portrait
            const isLandscape = (i >= 4 && i <= 6);

            if (i > 0) {
                pdf.addPage('a4', isLandscape ? 'l' : 'p');
            }

            const canvas = await html2canvas(pages[i], {
                scale: 2,
                useCORS: true,
                logging: true, // Enable logging for debugging
                allowTaint: true,
                backgroundColor: '#ffffff',
                windowWidth: isLandscape ? 1123 : 794, // A4 at 96 DPI: 297mm ~ 1123px, 210mm ~ 794px
                windowHeight: isLandscape ? 794 : 1123,
                onclone: (clonedDoc) => {
                    console.log(`Page ${i + 1} cloned for rendering. Landscape: ${isLandscape}`);
                    const clonedPage = clonedDoc.querySelector('.report-page-container');
                    if (clonedPage) {
                        // Force dimensions on the cloned element to ensure html2canvas captures it correctly
                        clonedPage.style.width = isLandscape ? '297mm' : '210mm';
                        clonedPage.style.height = isLandscape ? '210mm' : '297mm';
                    }
                }
            });

            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            if (isLandscape) {
                pdf.addImage(imgData, 'JPEG', 0, 0, 297, 210);
            } else {
                pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
            }
        }

        console.log('Saving PDF...');
        pdf.save('Student_Satisfaction_Report.pdf');
        console.log('PDF Saved Successfully');
    } catch (error) {
        console.error('Error generating PDF:', error);
        throw error;
    } finally {
        document.body.removeChild(container);
    }
};

async function renderPage1(container, totalStudents, logoBase64, basicData, participationPercentage, pageNumber) {
    container.innerHTML = '';

    const style = document.createElement('style');
    style.innerHTML = `
        @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap');

        .report-page-container {
            width: 210mm;
            height: 297mm;
            background: white;
            position: relative;
            font-family: 'Tajawal', sans-serif;
            direction: rtl;
            overflow: hidden;
            padding: 0;
            margin: 0;
        }

        .red-strip {
            position: absolute;
            top: 0;
            bottom: 0;
            width: 0.5cm;
            background: linear-gradient(180deg, #ffd6d6 0%, #ffcccc 100%);
            z-index: 10;
        }

        .red-strip-left {
            left: 0;
        }

        .red-strip-right {
            right: 0;
        }

        .text-4xl {
            font-size: 2.25rem;
            line-height: 2.5rem;
        }

        .text-2xl {
            font-size: 1.5rem;
            line-height: 2rem;
        }

        .text-3xl {
            font-size: 1.875rem;
            line-height: 2.25rem;
        }

        .font-bold {
            font-weight: 700;
        }

        .text-gray-700 {
            color: #374151;
        }

        .text-gray-500 {
            color: #6b7280;
        }

        .text-gray-600 {
            color: #4b5563;
        }

        .mb-2 {
            margin-bottom: 0.5rem;
        }
    `;
    container.appendChild(style);

    const imgSource = logoBase64 || '/ERU_Logo_Final.png';
    const department = basicData.department || '';
    const totalStudentsFromForm = basicData.totalStudents || '';
    const academicYear = basicData.academicYear || '';
    const reviewerName = basicData.reviewerName || '';

    const universityHeader = `
        <div style="position: relative; margin-bottom: 20px; padding: 0 2cm; height: 90px; direction: ltr; top: -6px;">
            <div style="position: absolute; left: 0; top: 0;">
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

    const pageHTML = `
        <div class="report-page-container">
            <div class="red-strip red-strip-left"></div>
            <div class="red-strip red-strip-right"></div>
            
            <div style="padding: 1cm 2cm 0 2cm;">
                ${universityHeader}
                
                <div style="margin-top: 2cm; margin-bottom: 2cm; position: relative; text-align: right;">
                    <div style="position: absolute; top: 15px; right: 0; bottom: -15px; width: 160px; background-color: #fca5a5; opacity: 0.4; z-index: 0;"></div>
                    <div style="position: relative; z-index: 1; padding-right: 20px;">
                        <h1 class="text-4xl font-bold text-gray-700 mb-2">استبيان لقياس اراء الطلاب</h1>
                        <h2 class="text-2xl text-gray-500 mb-2">تقرير نتائج الاستبيان</h2>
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
                        <tr><td style="padding: 0px 6px 12px 6px; text-align: right; background-color: #fff; white-space: nowrap;">القســم العلمــي :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">${department}</td></tr>
                        <tr style="background-color: #fee2e2;"><td style="padding: 0px 6px 12px 6px; text-align: right; white-space: nowrap;">عدد الطلاب الذين قاموا بملئ الاستبيان :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">${totalStudents}</td></tr>
                        <tr><td style="padding: 0px 6px 12px 6px; text-align: right; background-color: #fff; white-space: nowrap;">اجمالي عدد الطلاب :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">${totalStudentsFromForm}</td></tr>
                        <tr style="background-color: #fee2e2;"><td style="padding: 0px 6px 12px 6px; text-align: right; white-space: nowrap;">نسبة المشاركة في الاستبيان :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">${participationPercentage}</td></tr>
                        <tr><td style="padding: 0px 6px 12px 6px; text-align: right; background-color: #fff; white-space: nowrap;">العام الدراسي :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">${academicYear}</td></tr>
                        <tr style="background-color: #fee2e2;"><td style="padding: 0px 6px 12px 6px; text-align: right; background-color: #fee2e2; white-space: nowrap;">موجه الى :</td><td style="padding: 0px 6px 12px 6px; text-align: center;">مدير وحدة ضمان الجودة بالكلية</td></tr>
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
                        <div style="color: #000;">${reviewerName || 'القائم بالمراجعة'}</div>
                        <div style="font-size: 0.8rem; color: #6b7280;">عضو لجنة القياس والتقويم</div>
                        <div style="margin-top: 5px;">التوقيع : .....................</div>
                    </div>
                </div>
            </div>
            
            <!-- Footer -->
            <div style="position: absolute; bottom: 8mm; left: 2cm; font-size: 9pt; color: #6366f1; font-family: sans-serif; z-index: 9999; display: flex; align-items: center; gap: 6px;">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transform: translateY(3px);">
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                    <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                    <line x1="12" y1="22.08" x2="12" y2="12"></line>
                </svg>
                <span style="font-weight: 600; font-size: 11pt;">Edumatrix</span>
            </div>
            <div style="position: absolute; bottom: 8mm; right: 2cm; font-size: 9pt; color: #94a3b8; font-family: 'Tajawal', sans-serif; z-index: 9999;">
                © Ahmed Ibrahim
            </div>
            <div style="position: absolute; bottom: 8mm; width: 100%; text-align: center; font-size: 9pt; color: #94a3b8; font-family: 'Tajawal', sans-serif; z-index: 9999;">
                صفحة ${pageNumber}
            </div>
        </div>
    `;

    container.insertAdjacentHTML('beforeend', pageHTML);
}

async function renderPage2(container, logoBase64, pageNumber) {
    const imgSource = logoBase64 || '/ERU_Logo_Final.png';

    const universityHeader = `
        <div style="position: relative; margin-bottom: 20px; padding: 0 2cm; height: 90px; direction: ltr; top: -6px;">
            <div style="position: absolute; left: 0; top: 0;">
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

    const pageHTML = `
        <div class="report-page-container">
            <div class="red-strip red-strip-left"></div>
            <div class="red-strip red-strip-right"></div>
            
            <div style="padding: 1cm 2cm 0 2cm;">
                ${universityHeader}
                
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
                </div>
            </div>
            
            <!--Footer -->
            <div style="position: absolute; bottom: 8mm; left: 2cm; font-size: 9pt; color: #6366f1; font-family: sans-serif; z-index: 9999; display: flex; align-items: center; gap: 6px;">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transform: translateY(3px);">
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                    <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                    <line x1="12" y1="22.08" x2="12" y2="12"></line>
                </svg>
                <span style="font-weight: 600; font-size: 11pt;">Edumatrix</span>
            </div>
            <div style="position: absolute; bottom: 8mm; right: 2cm; font-size: 9pt; color: #94a3b8; font-family: 'Tajawal', sans-serif; z-index: 9999;">
                © Ahmed Ibrahim
            </div>
            <div style="position: absolute; bottom: 8mm; width: 100%; text-align: center; font-size: 9pt; color: #94a3b8; font-family: 'Tajawal', sans-serif; z-index: 9999;">
                صفحة ${pageNumber}
            </div>
        </div>
    `;

    container.insertAdjacentHTML('beforeend', pageHTML);
}

async function renderPage3(container, logoBase64, pageNumber) {
    const imgSource = logoBase64 || '/ERU_Logo_Final.png';

    const universityHeader = `
        <div style="position: relative; margin-bottom: 20px; padding: 0 2cm; height: 90px; direction: ltr; top: -6px;">
            <div style="position: absolute; left: 0; top: 0;">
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

    const pageHTML = `
        <div class="report-page-container">
            <div class="red-strip red-strip-left"></div>
            <div class="red-strip red-strip-right"></div>
            
            <div style="padding: 1cm 2cm 0 2cm;">
                ${universityHeader}
                
                <div style="margin-top: 0.5cm; text-align: center; margin-bottom: 0.1cm;">
                    <div style="display: inline-flex; align-items: center; justify-content: center; gap: 10px; border-bottom: 2px solid #dc2626; padding-bottom: 10px; padding-left: 20px; padding-right: 20px;">
                        <svg style="transform: translateY(1px);" xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <line x1="18" y1="20" x2="18" y2="10"></line>
                            <line x1="12" y1="20" x2="12" y2="4"></line>
                            <line x1="6" y1="20" x2="6" y2="14"></line>
                        </svg>
                        <h2 style="font-size: 1.6rem; font-weight: 800; color: #1f2937; transform: translateY(-6px);">نتـــائــج تحــلــيل استـــبيان قياس رضا الطلاب</h2>
                    </div>
                </div>
                <div style="padding: 0 20px; margin-top: 0cm;">
                    <p style="font-size: 10pt; line-height: 1.6; color: #374151; text-align: justify; font-weight: 500;">
                        يتم إجراء التحليل الإحصائي لقياس رضا الطلاب من خلال مجموعة من الخطوات المنظمة، حيث يبدأ
                        الطلاب بتعبئة الاستبيان المخصص لقياس مستوى رضاهم عن الخدمات والأنشطة والبيئة التعليمية في
                        الجامعة. ويستخدم كل طالب بريده الإلكتروني الجامعي الرسمي لتسجيل الدخول والتأكد من موثوقية
                        الإجابات، ثم يقوم باستكمال الاستبيان الإلكتروني الموجه إليه.
                        <br><br>
                        بعد الانتهاء من جمع استجابات الطلاب، يتم تحميل البيانات والبدء في إجراء التحليل الإحصائي باستخدام
                        برنامج Excel. ويجري تحليل إجابات الطلاب وفق مجموعة من المؤشرات والمعايير التي تقيس مستوى رضاهم
                        عن مختلف الجوانب المقدمة داخل الجامعة، وذلك بهدف التعرف على نقاط القوة، وتحديد المجالات التي تحتاج
                        إلى تحسين أو تطوير بما يضمن رفع مستوى رضا الطلاب وجودة التجربة التعليمية.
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
                        تتكون متغيرات الاستبيان من مجموعة من العبارات المصممة بعناية لقياس آراء الطلاب وتقييماتهم بشأن مدى رضاهم عن الخدمات والأنشطة والبيئة التعليمية داخل الجامعة. وقد تم توزيع هذه العبارات ضمن محاور محددة تمثل الجوانب الأساسية التي تؤثر في تجربة الطالب الجامعية، وذلك لضمان شمولية القياس ودقة النتائج.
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
                        من خلال رسوم بيانية توضيحية تسهل قراءة البيانات وتفسيرها.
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
                </div>
            
            <!-- Footer -->
            <div style="position: absolute; bottom: 8mm; left: 2cm; font-size: 9pt; color: #6366f1; font-family: sans-serif; z-index: 9999; display: flex; align-items: center; gap: 6px;">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transform: translateY(3px);">
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                    <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                    <line x1="12" y1="22.08" x2="12" y2="12"></line>
                </svg>
                <span style="font-weight: 600; font-size: 11pt;">Edumatrix</span>
            </div>
            <div style="position: absolute; bottom: 8mm; right: 2cm; font-size: 9pt; color: #94a3b8; font-family: 'Tajawal', sans-serif; z-index: 9999;">
                © Ahmed Ibrahim
            </div>
            <div style="position: absolute; bottom: 8mm; width: 100%; text-align: center; font-size: 9pt; color: #94a3b8; font-family: 'Tajawal', sans-serif; z-index: 9999;">
                صفحة ${pageNumber}
            </div>
        </div>
    `;

    container.insertAdjacentHTML('beforeend', pageHTML);
}


async function renderPage4(container, logoBase64, dataRows, categoryAverages = [], pageNumber) {
    const imgSource = logoBase64 || '/ERU_Logo_Final.png';

    const axes = [
        "سياسات القبول والتحويل والتوزيع",
        "الإلتزام بمحتوى ومواعيد المحاضرات",
        "طرق التدريس وتكنولوجيا التعليم",
        "اسلوب معاملة أعضاء هيئة التدريس ومعاونيهم",
        "البيئة التعليمية للبرنامج",
        "التدريب الميدانى",
        "المختبرات والمعامل وقاعات التدريس",
        "أساليب التعليم والتعلم وتوجهات وفاعلية التعلم الذاتى",
        "الإرشاد الأكاديمى / الساعات المكتبية",
        "الأعمال الفصلية",
        "الدروس الخصوصية",
        "الكتاب الجامعى",
        "الكثافة العددية",
        "الأساليب المستخدمة في تقويم مخرجات التعليم والتعلم",
        "الأنشطة الطلابية",
        "المنح الدراسية",
        "تشجيع التفوق والتميز",
        "سياسات عدم التتمييز والعدالة",
        "التسهيلات المتاحة بالمكتبة",
        "فاعلية المشاركة فى اللجان والأنشطة الخاصة بالبرنامج",
        "مصداقية إدارة البرنامج",
        "الشكاوى والمقترحات",
        "الخدمات المقدمة للمتعثرين دراسياً"
    ];

    const universityHeader = `
        <div style="position: relative; margin-bottom: 20px; padding: 0 2cm; height: 90px; direction: ltr; top: -6px;">
            <div style="position: absolute; left: 0; top: 0;">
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

    const pageHTML = `
        <div class="report-page-container">
            <div class="red-strip red-strip-left"></div>
            <div class="red-strip red-strip-right"></div>
            
            <div style="padding: 1cm 2cm 0 2cm;">
                ${universityHeader}
                
                <!-- Content continues from page 3 -->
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
                    
                    <p style="font-size: 10pt; line-height: 1.6; color: #374151; margin: 8px 0 12px 0; text-align: justify; font-weight: 500;">
                        يمثل الجدول التالي ملخصًا لمحاور استبيان رضا الطلاب بعد احتساب النسبة النهائية لكل محور باستخدام المتوسط المرجّح. كما يوضح الاتجاه العام لكل محور وفقًا لقيمة الدرجة لتحديد مستوى رضا الطلاب عن مختلف الجوانب.
                    </p>
                    
                    <div style="margin-top: 25px; padding-left: 10px;">
                        <table style="width: 100%; border-collapse: collapse; font-size: 8pt; direction: rtl; line-height: 1;">
                            <thead>
                                <tr style="background-color: #fee2e2; color: #374151; height: 20px;">
                                    <th style="border: 1px solid #e5e7eb; padding: 3px 5px; text-align: right; width: 45%; font-size: 8.5pt;"><span style="position: relative; top: -7px;">المحــــاور</span></th>
                                    <th style="border: 1px solid #e5e7eb; padding: 3px 5px; text-align: center; width: 8%; font-size: 8.5pt;"><span style="position: relative; top: -7px;">العدد</span></th>
                                    <th style="border: 1px solid #e5e7eb; padding: 3px 5px; text-align: center; width: 8%; font-size: 8.5pt;"><span style="position: relative; top: -7px;">النسبة</span></th>
                                    <th style="border: 1px solid #e5e7eb; padding: 3px 5px; text-align: center; width: 14%; font-size: 8.5pt;"><span style="position: relative; top: -7px;">الاتجاه العام</span></th>
                                    <th style="border: 1px solid #e5e7eb; padding: 3px 5px; text-align: center; width: 25%; font-size: 8.5pt;"><span style="position: relative; top: -7px;">الرسم البياني</span></th>
                                </tr>
                            </thead>
                            <tbody>
                                ${axes.map((axis, index) => {
        const categoryData = categoryAverages[index] || { count: '', percentage: '0%' };
        const percentageStr = categoryData.percentage.replace('%', '');
        const percentageVal = parseFloat(percentageStr);
        const percentValue = percentageVal / 100;

        let trend = '';
        if (percentValue >= 0.2 && percentValue <= 0.36) {
            trend = 'عدم الموافقة تماماَ';
        } else if (percentValue >= 0.362 && percentValue <= 0.52) {
            trend = 'عدم الموافقة';
        } else if (percentValue >= 0.522 && percentValue <= 0.68) {
            trend = 'محــايدة';
        } else if (percentValue >= 0.682 && percentValue <= 0.84) {
            trend = 'المـوافقـة';
        } else if (percentValue > 0.84) {
            trend = 'الموافقة تماماَ';
        }

        return `
                                    <tr style="height: 18px;">
                                        <td style="border: 1px solid #e5e7eb; padding: 2px 5px; text-align: right; font-weight: 500; font-size: 8.5pt; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">
                                            <span style="position: relative; top: -7px;">${axis}</span>
                                        </td>
                                        <td style="border: 1px solid #e5e7eb; padding: 2px 5px; text-align: center; font-size: 8.5pt;"><span style="position: relative; top: -7px;">${categoryData.count}</span></td>
                                        <td style="border: 1px solid #e5e7eb; padding: 2px 5px; text-align: center; font-size: 8.5pt;"><span style="position: relative; top: -7px;">${categoryData.percentage}</span></td>
                                        <td style="border: 1px solid #e5e7eb; padding: 2px 5px; text-align: center; font-size: 8.5pt;"><span style="position: relative; top: -7px;">${trend}</span></td>
                                        <td style="border: 1px solid #e5e7eb; padding: 2px 5px;">
                                            <div style="display: flex; align-items: center; gap: 4px;">
                                                <div style="flex: 1; height: 10px; background-color: #f3f4f6; border-radius: 2px; overflow: hidden;">
                                                    <div style="height: 100%; background: linear-gradient(to left, #ef4444, #eab308, #22c55e); width: ${percentageStr}%;"></div>
                                                </div>
                                                <span style="font-size: 8pt; color: #4f46e5; font-weight: bold; min-width: 25px; text-align: left; position: relative; top: -5px;">${percentageStr}%</span>
                                            </div>
                                        </td>
                                    </tr>
                                    `;
    }).join('')}
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>
            
            <!--Footer -->
            <div style="position: absolute; bottom: 8mm; left: 2cm; font-size: 9pt; color: #6366f1; font-family: sans-serif; z-index: 9999; display: flex; align-items: center; gap: 6px;">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transform: translateY(3px);">
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                    <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                    <line x1="12" y1="22.08" x2="12" y2="12"></line>
                </svg>
                <span style="font-weight: 600; font-size: 11pt;">Edumatrix</span>
            </div>
            <div style="position: absolute; bottom: 8mm; right: 2cm; font-size: 9pt; color: #94a3b8; font-family: 'Tajawal', sans-serif; z-index: 9999;">
                © Ahmed Ibrahim
            </div>
            <div style="position: absolute; bottom: 8mm; width: 100%; text-align: center; font-size: 9pt; color: #94a3b8; font-family: 'Tajawal', sans-serif; z-index: 9999;">
                صفحة ${pageNumber}
            </div>
        </div>
        `;

    container.insertAdjacentHTML('beforeend', pageHTML);
}


async function renderAnalysisTablePage(container, logoBase64, dataRows, pageNumber) {
    const imgSource = logoBase64 || '/ERU_Logo_Final.png';

    const universityHeader = `
        <div style="position: relative; margin-bottom: 10px; padding: 0 1cm; height: 80px; direction: ltr;">
            <div style="position: absolute; left: 0; top: 0;">
                <img src="${imgSource}" alt="Logo" style="height: 80px; width: auto;" />
            </div>
            <div style="text-align: center; padding-top: 10px;">
                <h2 style="font-size: 16pt; font-weight: bold; color: #374151; margin: 0;">
                    <span style="position: relative; display: inline-block; margin: 0 5px;">
                        <span style="position: absolute; top: 8px; left: -5px; right: -5px; height: 100%; background-color: #fecaca; z-index: -1;"></span>
                        <span style="position: relative; z-index: 1;">Egyptian Russian</span>
                    </span>
                    University
                </h2>
                <h3 style="font-size: 9pt; color: #6b7280; margin: 0;">Faculty of Management, Economics and Business Technology</h3>
            </div>
        </div>
        `;

    const thStyle = "border: 1px solid #e5e7eb; padding: 2px; font-weight: bold; background-color: #fee2e2;";
    const spanStyle = "position: relative; top: -5px;";

    const pageHTML = `
        <div class="report-page-container" style="width: 297mm; height: 210mm; padding: 0; position: relative;">
            <div style="padding: 10mm; height: 100%; box-sizing: border-box;">
                ${universityHeader}

                <div style="margin-top: 10px; margin-bottom: 10px; direction: rtl; display: flex; justify-content: center;">
                    <div style="display: flex; align-items: center; gap: 10px; border-bottom: 2px solid #dc2626; padding-bottom: 5px;">
                        <svg style="transform: translateY(1px);" xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                            <polyline points="14 2 14 8 20 8"></polyline>
                            <line x1="16" y1="13" x2="8" y2="13"></line>
                            <line x1="16" y1="17" x2="8" y2="17"></line>
                            <polyline points="10 9 9 9 8 9"></polyline>
                        </svg>
                        <h3 style="font-size: 1.3rem; font-weight: 700; color: #000000; margin: 0; position: relative; top: -10px;">عرض النتائج وتحليلها ومناقشتها</h3>
                    </div>
                </div>

                <div style="margin-top: 5px; direction: rtl; overflow: hidden;">
                    <table style="width: 100%; border-collapse: collapse; font-size: 7pt; text-align: center;">
                        <thead>
                            <tr>
                                <th rowspan="2" style="${thStyle}"><span style="${spanStyle}">العبارات</span></th>
                                <th colspan="2" style="${thStyle}"><span style="${spanStyle}">موافق تماما</span></th>
                                <th colspan="2" style="${thStyle}"><span style="${spanStyle}">موافق</span></th>
                                <th colspan="2" style="${thStyle}"><span style="${spanStyle}">إلى حد ما</span></th>
                                <th colspan="2" style="${thStyle}"><span style="${spanStyle}">غير موافق</span></th>
                                <th colspan="2" style="${thStyle}"><span style="${spanStyle}">غير موافق تماما</span></th>
                                <th colspan="2" style="${thStyle}"><span style="${spanStyle}">الاجمالي</span></th>
                                <th rowspan="2" style="${thStyle} width: 10%;"><span style="${spanStyle}">الاتجاه العام</span></th>
                                <th rowspan="2" style="${thStyle} width: 15%;"><span style="${spanStyle}">الرسم البياني</span></th>
                            </tr>
                            <tr>
                                <th style="${thStyle}"><span style="${spanStyle}">العدد</span></th><th style="${thStyle}"><span style="${spanStyle}">النسبة</span></th>
                                <th style="${thStyle}"><span style="${spanStyle}">العدد</span></th><th style="${thStyle}"><span style="${spanStyle}">النسبة</span></th>
                                <th style="${thStyle}"><span style="${spanStyle}">العدد</span></th><th style="${thStyle}"><span style="${spanStyle}">النسبة</span></th>
                                <th style="${thStyle}"><span style="${spanStyle}">العدد</span></th><th style="${thStyle}"><span style="${spanStyle}">النسبة</span></th>
                                <th style="${thStyle}"><span style="${spanStyle}">العدد</span></th><th style="${thStyle}"><span style="${spanStyle}">النسبة</span></th>
                                <th style="${thStyle}"><span style="${spanStyle}">العدد</span></th><th style="${thStyle}"><span style="${spanStyle}">النسبة</span></th>
                            </tr>
                        </thead>
                        <tbody>
                            ${dataRows.map((row, rowIndex) => {
        // Determine if it's a category row (index 1 is empty)
        const isCategory = row[1] === '';

        // Prepare columns to display (0-13)
        let cols = row.slice(0, 14);
        let percentageStr = '';

        if (isCategory) {
            // For category rows, we want to merge cells and show only the title with specific styling
            return `
                <tr style="background-color: #fff1f2; height: 20px;">
                    <td colspan="15" style="border: 1px solid #e5e7eb; padding: 0 10px; text-align: right; font-weight: bold; font-size: 6pt; color: #000000;">
                        <span style="position: relative; top: -3px;">${row[0]}</span>
                    </td>
                </tr>
            `;
        } else {
            // For question rows, percentage is at index 12
            percentageStr = row[12] || '0%';
        }

        const graphPercent = parseFloat(percentageStr.replace('%', '')) || 0;

        return `
                                    <tr>
                                        ${cols.map((cell, cellIndex) => {
            // Special alignment for the first column (phrases)
            if (cellIndex === 0) {
                // Remove numbering like "1- ", "2- ", " 14-" from the start of the text
                // Handles leading spaces and different dash types
                const cleanCell = cell !== undefined && cell !== null ? cell.toString().replace(/^\s*\d+\s*[-–—]\s*/, '') : '';
                return `
                                                <td style="border: 1px solid #e5e7eb; padding: 2px; text-align: right; padding-right: 5px; white-space: normal;">
                                                    <span style="position: relative; top: -5px;">${cleanCell}</span>
                                                </td>
                                                `;
            }
            // For other columns
            return `
                                            <td style="border: 1px solid #e5e7eb; padding: 2px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 50px;">
                                                <span style="position: relative; top: -5px;">${cell !== undefined && cell !== null ? cell : ''}</span>
                                            </td>
                                            `;
        }).join('')}
                                        
                                        <!-- Graph Column -->
                                        <td style="border: 1px solid #e5e7eb; padding: 2px;">
                                             <div style="display: flex; align-items: center; gap: 4px; justify-content: center; padding: 0 5px;">
                                                <div style="flex: 1; height: 10px; background-color: #e5e7eb; border-radius: 2px; overflow: hidden; min-width: 30px;">
                                                    <div style="height: 100%; background: linear-gradient(to left, #ef4444, #eab308, #22c55e); width: ${graphPercent}%;"></div>
                                                </div>
                                                <span style="font-size: 6pt; position: relative; top: -3px;">${percentageStr}</span>
                                            </div>
                                        </td>
                                    </tr>
                                `;
    }).join('')}
                        </tbody>
                    </table>
                </div>

                <!-- Footer -->
                <div style="position: absolute; bottom: 5mm; left: 10mm; font-size: 8pt; color: #6366f1; font-family: sans-serif; display: flex; align-items: center; gap: 6px;">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transform: translateY(3px);">
                        <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                        <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                        <line x1="12" y1="22.08" x2="12" y2="12"></line>
                    </svg>
                    <span style="font-weight: 600;">Edumatrix</span>
                </div>
                <div style="position: absolute; bottom: 8mm; right: 2cm; font-size: 9pt; color: #94a3b8; font-family: 'Tajawal', sans-serif;">
                    © Ahmed Ibrahim
                </div>
                <div style="position: absolute; bottom: 8mm; width: 100%; text-align: center; font-size: 9pt; color: #94a3b8; font-family: 'Tajawal', sans-serif;">
                    صفحة ${pageNumber}
                </div>
            </div>
        </div>
        `;

    container.insertAdjacentHTML('beforeend', pageHTML);
}

async function renderPage8(container, logoBase64, suggestions = [], recommendations = [], showSuggestions = true, pageNumber) {
    const imgSource = logoBase64 || '/ERU_Logo_Final.png';

    const universityHeader = `
        <div style="position: relative; margin-bottom: 20px; padding: 0 2cm; height: 90px; direction: ltr; top: -6px;">
            <div style="position: absolute; left: 0; top: 0;">
                <img src="${imgSource}" alt="Logo" style="height: 90px; width: auto;" />
            </div>
            <div style="text-align: center; padding-top: 15px;">
                <h2 style="font-size: 18pt; font-weight: bold; color: #374151; margin: 0;">
                    <span style="position: relative; display: inline-block; margin: 0 5px;">
                        <span style="position: absolute; top: 8px; left: -5px; right: -5px; height: 100%; background-color: #fecaca; z-index: -1;"></span>
                        <span style="position: relative; z-index: 1;">Egyptian Russian</span>
                    </span>
                    University
                </h2>
                <h3 style="font-size: 10pt; color: #6b7280; margin: -5px 0 0 0;">Faculty of Management, Economics and Business Technology</h3>
            </div>
        </div>
        `;

    const suggestionsHTML = suggestions.length > 0
        ? suggestions.map(suggestion => `
            <div style="display: flex; align-items: flex-start; gap: 8px; margin-bottom: 8px; direction: rtl;">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#22c55e" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink: 0; margin-top: 4px;">
                    <polyline points="20 6 9 17 4 12"></polyline>
                </svg>
                <span style="font-size: 10pt; color: #374151; line-height: 1.5;">${suggestion}</span>
            </div>
        `).join('')
        : '<div style="text-align: center; color: #9ca3af; padding: 20px;">لا توجد مقترحات إضافية</div>';

    const pageHTML = `
        <div class="report-page-container">
            <div class="red-strip red-strip-left"></div>
            <div class="red-strip red-strip-right"></div>
            
            <div style="padding: 1cm 2cm 0 2cm;">
                ${universityHeader}
                
                <!-- 5- مقترحات اضافية -->
                ${showSuggestions ? `
                <div style="margin-top: 30px; padding-right: 20px;">
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 15px; direction: rtl; border-bottom: 2px solid #dc2626; padding-bottom: 5px; width: fit-content;">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M12 20h9"></path>
                            <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"></path>
                        </svg>
                        <h3 style="font-size: 1.3rem; font-weight: 700; color: #000000; margin: 0; position: relative; top: -7px;">مقترحات اضافية</h3>
                    </div>
                    <div style="border: 1px dashed #cbd5e1; min-height: 100px; background-color: #f8fafc; border-radius: 8px; padding: 15px;">
                        ${suggestionsHTML}
                    </div>
                </div>
                ` : ''}

                <!-- 6- التوصيات -->
                <div style="margin-top: 50px; padding-right: 20px;">
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 15px; direction: rtl; border-bottom: 2px solid #dc2626; padding-bottom: 5px; width: fit-content;">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#4f46e5" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"></path>
                        </svg>
                        <h3 style="font-size: 1.3rem; font-weight: 700; color: #000000; margin: 0; position: relative; top: -7px;">التوصيات</h3>
                    </div>
                    
                    ${recommendations.length > 0 ? `
                    <table style="width: 100%; border-collapse: collapse; direction: rtl; margin-top: 10px;">
                        <thead>
                            <tr style="background-color: #fee2e2; color: #374151;">
                                <th style="padding: 8px; border: 1px solid #cbd5e1; text-align: center; font-size: 10pt; width: 50%;">العبارات</th>
                                <th style="padding: 8px; border: 1px solid #cbd5e1; text-align: center; font-size: 10pt; width: 15%;">العدد</th>
                                <th style="padding: 8px; border: 1px solid #cbd5e1; text-align: center; font-size: 10pt; width: 15%;">النسبة</th>
                                <th style="padding: 8px; border: 1px solid #cbd5e1; text-align: center; font-size: 10pt; width: 20%;">الاتجاه العام</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${recommendations.map((rec, index) => {
        let cleanStatement = rec.statement;
        // Remove leading numbering (e.g., "1-", "12.", "-23", "23-")
        cleanStatement = cleanStatement.replace(/^[\s\d.\-–]+/, '');
        // Remove trailing numbering (e.g., " 12")
        cleanStatement = cleanStatement.replace(/[\s\d]+$/, '');
        return `
                                <tr style="${index % 2 === 0 ? 'background-color: #f8fafc;' : ''}">
                                    <td style="padding: 6px 8px; border: 1px solid #cbd5e1; font-size: 8pt; text-align: right; line-height: 1.4; word-wrap: break-word; white-space: normal;"><span style="position: relative; top: -2px;">${cleanStatement}</span></td>
                                    <td style="padding: 6px 4px; border: 1px solid #cbd5e1; text-align: center; font-size: 8pt;"><span style="position: relative; top: -2px;">${rec.count}</span></td>
                                    <td style="padding: 6px 4px; border: 1px solid #cbd5e1; text-align: center; font-size: 8pt;"><span style="position: relative; top: -2px;">${rec.percentage}</span></td>
                                    <td style="padding: 6px 4px; border: 1px solid #cbd5e1; text-align: center; font-size: 8pt;"><span style="position: relative; top: -2px;">${rec.direction}</span></td>
                                </tr>
                            `;
    }).join('')}
                        </tbody>
                    </table>
                    ` : `
                    <div style="text-align: center; margin-top: 30px; margin-bottom: 30px;">
                        <h3 style="font-family: 'Tajawal', sans-serif; color: #dc2626; font-size: 14pt; font-weight: bold; margin: 0;">لا يـــوجد توصيــــات</h3>
                    </div>
                    `}
                </div>

                <!-- Signatures -->
                <div style="margin-top: 50px; display: flex; justify-content: space-between; padding: 0 20px; font-family: 'Tajawal', sans-serif; direction: rtl;">
                    <div style="text-align: center;">
                        <h4 style="font-size: 12pt; font-weight: bold; margin-bottom: 5px; color: #000;">د / رويدا علي عبدالباري</h4>
                        <div style="font-size: 10pt; color: #6b7280; margin-bottom: 15px;">رئيس لجنة القياس والتقويم</div>
                        <div style="font-size: 11pt; font-weight: bold; color: #374151; position: relative; top: -3px;">التوقيع : .....................</div>
                    </div>
                    <div style="text-align: center;">
                        <h4 style="font-size: 12pt; font-weight: bold; margin-bottom: 5px; color: #000;">د/ هند محمد الجميل</h4>
                        <div style="font-size: 10pt; color: #6b7280; margin-bottom: 15px;">مدير وحدة الجودة</div>
                        <div style="font-size: 11pt; font-weight: bold; color: #374151; position: relative; top: -3px;">التوقيع : .....................</div>
                    </div>
                </div>

            </div>
            
            <!--Footer -->
            <div style="position: absolute; bottom: 8mm; left: 2cm; font-size: 9pt; color: #6366f1; font-family: sans-serif; z-index: 9999; display: flex; align-items: center; gap: 6px;">
                <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366f1" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="transform: translateY(3px);">
                    <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
                    <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
                    <line x1="12" y1="22.08" x2="12" y2="12"></line>
                </svg>
                <span style="font-weight: 600; font-size: 11pt;">Edumatrix</span>
            </div>
            <div style="position: absolute; bottom: 8mm; right: 2cm; font-size: 9pt; color: #94a3b8; font-family: 'Tajawal', sans-serif; z-index: 9999;">
                © Ahmed Ibrahim
            </div>
            <div style="position: absolute; bottom: 8mm; width: 100%; text-align: center; font-size: 9pt; color: #94a3b8; font-family: 'Tajawal', sans-serif; z-index: 9999;">
                صفحة ${pageNumber}
            </div>
        </div>
        `;

    container.insertAdjacentHTML('beforeend', pageHTML);
}
