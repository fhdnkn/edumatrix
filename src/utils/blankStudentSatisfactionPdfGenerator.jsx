
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';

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

export const generateBlankStudentSatisfactionPDF = async (formConfig, logoBase64 = null) => {
    console.log('Starting Blank PDF Generation...');

    // Preload font first
    await preloadFont();
    console.log('Font preloaded.');

    const container = document.createElement('div');
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    container.style.top = '0';
    document.body.appendChild(container);

    try {
        let currentPage = 1;
        const questions = formConfig.sections[0].questions;

        // Page 1: Cover Page
        console.log('Rendering Page 1...');
        await renderCoverPage(container, formConfig, logoBase64, currentPage++);

        // Split questions into pages
        // Estimate ~15 questions per page depending on length
        const questionsPerPage = 16;
        let currentQuestions = [];
        let pageIndex = 0;

        for (let i = 0; i < questions.length; i++) {
            const q = questions[i];

            // Force page break before "تاسعاً", "سادساً", or "الرابع عشر"
            if (q.type === 'header' && (q.title.includes('تاسعاً') || q.title.includes('سادساً') || q.title.includes('الرابع عشر')) && currentQuestions.length > 0) {
                console.log(`Forcing page break before ${q.title}...`);
                await renderQuestionsPage(container, currentQuestions, logoBase64, currentPage++);
                currentQuestions = [];
                pageIndex++;
            }

            currentQuestions.push(q);

            // Check if page is full or it's the last question
            if (currentQuestions.length === questionsPerPage || i === questions.length - 1) {
                console.log(`Rendering Questions Page ${pageIndex + 1}...`);
                await renderQuestionsPage(container, currentQuestions, logoBase64, currentPage++);
                currentQuestions = [];
                pageIndex++;
            }
        }

        // Get all pages
        const pages = container.querySelectorAll('.report-page-container');
        console.log(`Total pages rendered: ${pages.length}`);

        const pdf = new jsPDF('p', 'mm', 'a4');

        // Render each page
        for (let i = 0; i < pages.length; i++) {
            if (i > 0) {
                pdf.addPage();
            }

            const canvas = await html2canvas(pages[i], {
                scale: 2,
                useCORS: true,
                logging: false,
                allowTaint: true,
                backgroundColor: '#ffffff',
                windowWidth: 794, // A4 Portrait width in pixels at 96 DPI
                windowHeight: 1123
            });

            const imgData = canvas.toDataURL('image/jpeg', 0.95);
            pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297);
        }

        console.log('Saving PDF...');
        const filename = formConfig.title ? `${formConfig.title}.pdf` : 'Student_Satisfaction_Survey_Form.pdf';
        pdf.save(filename);
    } catch (error) {
        console.error('Error generating PDF:', error);
        throw error;
    } finally {
        document.body.removeChild(container);
    }
};

const getCommonStyles = () => `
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

    .red-strip-left { left: 0; }
    .red-strip-right { right: 0; }
    
    table { width: 100%; border-collapse: collapse; }
    th, td { border: 1px solid #000; padding: 3px 8px 13px 8px; text-align: center; font-size: 10pt; }
    th { background-color: #f3f4f6; font-weight: bold; }
    .text-right { text-align: right; }
`;

const getHeader = (logoBase64) => {
    const imgSource = logoBase64 || '/ERU_Logo_Final.png';
    return `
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
};

const getFooter = (pageNumber) => `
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
`;

async function renderCoverPage(container, formConfig, logoBase64, pageNumber) {
    const style = document.createElement('style');
    style.innerHTML = getCommonStyles();
    container.appendChild(style);

    const pageHTML = `
        <div class="report-page-container">
            <div class="red-strip red-strip-left"></div>
            <div class="red-strip red-strip-right"></div>
            
            <div style="padding: 1cm 2cm 0 2cm;">
                ${getHeader(logoBase64)}
                
                <div style="margin-top: 2cm; margin-bottom: 1cm; text-align: center;">
                    <div style="display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 15px;">
                        <svg style="transform: translateY(6px);" xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#1f2937" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                            <polyline points="14 2 14 8 20 8"></polyline>
                            <line x1="16" y1="13" x2="8" y2="13"></line>
                            <line x1="16" y1="17" x2="8" y2="17"></line>
                            <polyline points="10 9 9 9 8 9"></polyline>
                        </svg>
                        <h1 style="font-size: 24pt; font-weight: bold; color: #1f2937; margin: 0;">${formConfig.title}</h1>
                    </div>
                    <div style="width: 100px; height: 4px; background: #dc2626; margin: 0 auto;"></div>
                </div>

                <div style="margin-bottom: 1.5cm; padding: 20px; background-color: #f9fafb; border: 1px solid #e5e7eb; border-radius: 8px;">
                    <p style="font-size: 12pt; line-height: 1.8; color: #374151; text-align: justify; white-space: pre-wrap;">${formConfig.description}</p>
                </div>

                <div style="margin-bottom: 1cm;">
                    <div style="display: flex; align-items: center; gap: 10px; margin-bottom: 15px; border-bottom: 1px solid #e5e7eb; padding-bottom: 10px;">
                        <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#dc2626" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                            <polyline points="14 2 14 8 20 8"></polyline>
                            <line x1="16" y1="13" x2="8" y2="13"></line>
                            <line x1="16" y1="17" x2="8" y2="17"></line>
                            <polyline points="10 9 9 9 8 9"></polyline>
                        </svg>
                        <h3 style="font-size: 14pt; font-weight: bold; color: #dc2626; margin: 0; transform: translateY(-10px);">البيانات الاساسية</h3>
                    </div>
                    <table style="width: 100%; margin-bottom: 20px;">
                        <tr>
                            <td style="width: 20%; background-color: #f3f4f6; font-weight: bold;">الاسم (اختياري)</td>
                            <td style="width: 80%;"></td>
                        </tr>
                        <tr>
                            <td style="background-color: #f3f4f6; font-weight: bold;">القسم العلمي</td>
                            <td></td>
                        </tr>
                        <tr>
                            <td style="background-color: #f3f4f6; font-weight: bold;">التخصص</td>
                            <td></td>
                        </tr>
                        <tr>
                            <td style="background-color: #f3f4f6; font-weight: bold;">المستوى الدراسي</td>
                            <td></td>
                        </tr>
                        <tr>
                            <td style="background-color: #f3f4f6; font-weight: bold;">تاريخ التعبئة</td>
                            <td>       /       / 202</td>
                        </tr>
                    </table>
                </div>

                <div style="margin-top: 2cm;">
                    <p style="font-size: 11pt; color: #6b7280; text-align: center;">
                        يرجى الانتقال للصفحة التالية للإجابة على عبارات الاستبيان
                    </p>
                </div>
            </div>
            
            ${getFooter(pageNumber)}
        </div>
    `;

    container.insertAdjacentHTML('beforeend', pageHTML);
}

async function renderQuestionsPage(container, questions, logoBase64, pageNumber) {
    const pageHTML = `
        <div class="report-page-container">
            <div class="red-strip red-strip-left"></div>
            <div class="red-strip red-strip-right"></div>
            
            <div style="padding: 1cm 2cm 0 2cm;">
                ${getHeader(logoBase64)}
                
                <div style="margin-top: 0.5cm;">
                    <table>
                        <thead>
                            <tr>
                                <th style="width: 50%;">العبارة</th>
                                <th style="width: 10%;">لا اوافق بشدة<br>(1)</th>
                                <th style="width: 10%;">لا اوافق<br>(2)</th>
                                <th style="width: 10%;">محايد<br>(3)</th>
                                <th style="width: 10%;">اوافق<br>(4)</th>
                                <th style="width: 10%;">اوافق بشدة<br>(5)</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${questions.map(q => {
        if (q.type === 'header') {
            return `
                                        <tr>
                                            <td colspan="6" style="background-color: #fee2e2; font-weight: bold; text-align: right; padding: 10px;">
                                                <span style="display: inline-block; transform: translateY(-5px);">${q.title}</span>
                                            </td>
                                        </tr>
                                    `;
        } else if (q.type === 'level') {
            return '';
        } else if (q.title.includes('أية مقترحات أخرى') || q.title.includes('اية مقترحات اخرى')) {
            return `
                <tr>
                    <td colspan="6" style="text-align: right; padding: 15px;">
                        <div style="font-weight: bold; margin-bottom: 10px;">${q.title}</div>
                        <div style="height: 100px; border: 1px dashed #ccc; width: 100%;"></div>
                    </td>
                </tr>
            `;
        } else {
            return `
                                        <tr>
                                            <td style="text-align: right;">${q.title}</td>
                                            <td><div style="width: 15px; height: 15px; border: 1px solid #000; margin: 0 auto;"></div></td>
                                            <td><div style="width: 15px; height: 15px; border: 1px solid #000; margin: 0 auto;"></div></td>
                                            <td><div style="width: 15px; height: 15px; border: 1px solid #000; margin: 0 auto;"></div></td>
                                            <td><div style="width: 15px; height: 15px; border: 1px solid #000; margin: 0 auto;"></div></td>
                                            <td><div style="width: 15px; height: 15px; border: 1px solid #000; margin: 0 auto;"></div></td>
                                        </tr>
                                    `;
        }
    }).join('')}
                        </tbody>
                    </table>
                </div>
            </div>
            
            ${getFooter(pageNumber)}
        </div>
    `;

    container.insertAdjacentHTML('beforeend', pageHTML);
}
