import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { appConfig } from '../config/appConfig';

/**
 * Creates a gradient strip image data URL.
 */
const createStripImage = (colorStart, colorEnd, heightMm) => {
    const canvas = document.createElement('canvas');
    canvas.width = 20;
    canvas.height = Math.ceil(heightMm * 4);
    const ctx = canvas.getContext('2d');
    const gradient = ctx.createLinearGradient(0, 0, 0, canvas.height);
    gradient.addColorStop(0, colorStart);
    gradient.addColorStop(1, colorEnd);
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
};

/**
 * Helper to wait for all images in a container to load.
 */
const waitForImages = async (element) => {
    const images = Array.from(element.querySelectorAll('img'));
    const promises = images.map(img => {
        if (img.complete) return Promise.resolve();
        return new Promise(resolve => {
            img.onload = resolve;
            img.onerror = resolve; // Resolve even on error to avoid hanging
        });
    });
    await Promise.all(promises);
};

/**
 * Creates the footer image data URL.
 * Includes Logo, User Text, and the word "Page" (captured as image).
 */
const createFooterImage = async (footerLogo, footerText, stripColorEnd) => {
    const container = document.createElement('div');
    container.style.width = '210mm';
    container.style.height = '20mm';
    container.style.backgroundColor = '#ffffff';
    container.style.display = 'flex';
    container.style.alignItems = 'center';
    container.style.justifyContent = 'space-between';
    container.style.padding = '0 2cm';
    container.style.boxSizing = 'border-box';
    container.style.position = 'absolute';
    container.style.top = '0';
    container.style.left = '-9999px';
    container.style.fontFamily = "'Tajawal', sans-serif";
    container.style.direction = 'ltr';

    const leftContent = `<img src="/edumatrix_footer_logo.png" style="height: 20px; width: auto;" />`;

    // Right side content (User uploaded logo) is removed as per request to delete the settings UI.
    const rightContent = ``;

    // "Page" word placeholder - we will capture this entire bar
    const centerContent = `<span style="font-size: 10pt; color: #6b7280; margin: 0 10px;">صفحة</span>`;

    container.innerHTML = `
        <div style="display:flex; align-items:center;">${leftContent}</div>
        <div style="display:flex; align-items:center; opacity: 0;">${centerContent}</div> <!-- Invisible center/placeholder -->
        <div style="display:flex; align-items:center;">${rightContent}</div>
    `;

    document.body.appendChild(container);

    // Also capture "صفحة" word separately
    const pageWordDiv = document.createElement('div');
    pageWordDiv.innerText = "صفحة";
    pageWordDiv.style.fontFamily = "'Tajawal', sans-serif";
    pageWordDiv.style.fontWeight = "normal";
    pageWordDiv.style.fontSize = "12pt"; // Slightly larger to avoid clip
    pageWordDiv.style.lineHeight = "1.5";
    pageWordDiv.style.color = "#6b7280"; // Gray-500
    pageWordDiv.style.display = 'inline-block';
    pageWordDiv.style.padding = '5px 10px'; // Padding to prevent clipping
    pageWordDiv.style.position = 'absolute';
    pageWordDiv.style.left = '-9999px';
    document.body.appendChild(pageWordDiv);

    await document.fonts.ready;
    await waitForImages(container);

    // Enable CORS to capture external logo images
    const footerCanvas = await html2canvas(container, { scale: 2, backgroundColor: null, useCORS: true });
    const pageWordCanvas = await html2canvas(pageWordDiv, { scale: 2, backgroundColor: null });

    document.body.removeChild(container);
    document.body.removeChild(pageWordDiv);

    return {
        footerImg: footerCanvas.toDataURL('image/png'),
        pageWordImg: pageWordCanvas.toDataURL('image/png'),
        pageWordWidthReal: pageWordCanvas.width / 2, // Logical px width
        pageWordHeightReal: pageWordCanvas.height / 2 // Logical px height
    };
};

// Helper function to truncate names to 3 parts
const truncateNameTo3Parts = (fullName) => {
    if (!fullName) return fullName;
    const parts = fullName.trim().split(/\s+/);
    return parts.slice(0, 3).join(' ');
};

export const generateSimplePDF = async (title, columns, data, filename, subtitle = '', options = {}) => {
    // Truncate names in data
    const processedData = data.map(row => {
        const newRow = { ...row };
        if (newRow.name) {
            newRow.name = truncateNameTo3Parts(newRow.name);
        }
        return newRow;
    });

    // Filter out null/undefined values from options so defaults can apply
    const cleanOptions = Object.fromEntries(
        Object.entries(options || {}).filter(([_, v]) => v != null)
    );

    const {
        universityName = appConfig.university.nameEn,
        facultyName = appConfig.university.facultyEn,
        stripColorStart = "#ffd6d6",
        stripColorEnd = "#ffcccc",
        logoUrl = appConfig.university.logo,
        footerText = "© Ahmed Ibrahim",
        footerLogo = null,
        pageNumberStyle = "page_x_of_y"
    } = cleanOptions;

    // 1. Setup Measurement Arena (Full Width A4) - Hidden from view
    // Save original body overflow
    const originalBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden'; // Prevent scrollbars during PDF generation

    const arena = document.createElement('div');
    arena.style.cssText = `
        width: 210mm;
        position: absolute;
        left: -99999px;
        top: 0;
        z-index: -99999;
        overflow: hidden;
        pointer-events: none;
        background-color: #ffffff;
        font-family: 'Tajawal', sans-serif;
        direction: rtl;
    `;
    document.body.appendChild(arena);

    // CSS
    const style = document.createElement('style');
    style.innerHTML = `
        @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap');
        .pdf-content-wrapper { padding: 1cm 2cm; }
        .pdf-title { font-size: 24px; font-weight: 800; color: #111827; margin-bottom: 10px; text-align: center; }
        .pdf-subtitle { font-size: 16px; color: #6b7280; text-align: center; margin-bottom: 20px; }
        .pdf-table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 12px; }
        .pdf-table th, .pdf-table td { border: 1px solid #d1d5db; padding: 2px 12px 14px 12px; text-align: center; white-space: nowrap; }
        .pdf-table th { background-color: #f3f4f6; font-weight: 700; color: #374151; }
        .pdf-table tr:nth-child(even) { background-color: #f9fafb; }
    `;
    arena.appendChild(style);

    // Header HTML Generator
    const getHeaderHTML = () => {
        const nameParts = universityName.split(' ');
        const firstPart = nameParts.slice(0, 2).join(' ');
        const secondPart = nameParts.slice(2).join(' '); // Fix for 2 args
        return `
            <div style="position: relative; margin-bottom: 20px; padding: 0; height: 90px; direction: ltr;">
                <div style="position: absolute; left: 0; top: 0;">
                    <img src="${logoUrl}" alt="Logo" style="height: 90px; width: auto;" />
                </div>
                <div style="text-align: center; padding-top: 15px;">
                    <h2 style="font-size: 18pt; font-weight: bold; color: #374151; margin: 0;">
                        <span style="position: relative; display: inline-block; margin: 0 5px;">
                            <span style="position: relative; absolute; top: 8px; left: -5px; right: -5px; height: 100%; background-color: ${stripColorEnd}; z-index: -1; opacity: 0.5;"></span>
                            <span style="position: relative; z-index: 1;">${firstPart}</span>
                        </span>
                        ${secondPart}
                    </h2>
                    <h3 style="font-size: 10pt; color: #6b7280; margin: -5px 0 0 0;">${facultyName}</h3>
                </div>
            </div>
            <div class="pdf-title">${title}</div>
            ${subtitle ? `<div class="pdf-subtitle">${subtitle}</div>` : ''}
        `;
    };

    // Table Header HTML
    const tableHeaderHTML = `
        <thead>
            <tr>${columns.map(col => `<th>${typeof col === 'object' ? col.header : col}</th>`).join('')}</tr>
        </thead>
    `;

    // Signatures HTML
    const signaturesHTML = `
        <div style="display: flex; justify-content: space-between; margin-top: 40px; font-family: 'Tajawal', sans-serif; font-size: 12pt; font-weight: bold; padding: 0 20px;">
            <div style="text-align: center;">
                <div style="margin-bottom: 5px;">Teaching Assistant</div>
                <div style="font-weight: normal;">${options.taName || ''}</div>
            </div>
            <div style="text-align: center;">
                <div style="margin-bottom: 5px;">Instructor</div>
                <div style="font-weight: normal;">${options.instructorName || ''}</div>
            </div>
        </div>
    `;

    try {
        await document.fonts.ready;

        // Prepare Assets
        const stripImgData = createStripImage(stripColorStart, stripColorEnd, 297);
        const { footerImg, pageWordImg, pageWordWidthReal, pageWordHeightReal } = await createFooterImage(footerLogo, footerText, stripColorEnd);

        // Constants
        const A4_HEIGHT_PX = 1122; // approx at 96dpi (297mm)
        const FOOTER_HEIGHT_PX = 90; // ~24mm
        const MARGIN_BOTTOM_PX = 40; // Gap
        const MAX_CONTENT_HEIGHT = A4_HEIGHT_PX - FOOTER_HEIGHT_PX - MARGIN_BOTTOM_PX;

        const capturedPages = [];

        // --- PAGE BUILDER LOOP ---
        let currentContainer = document.createElement('div');
        currentContainer.className = 'pdf-content-wrapper';
        currentContainer.innerHTML = getHeaderHTML();

        let currentTable = document.createElement('table');
        currentTable.className = 'pdf-table';
        currentTable.innerHTML = tableHeaderHTML;
        let currentTbody = document.createElement('tbody');
        currentTable.appendChild(currentTbody);
        currentContainer.appendChild(currentTable);

        arena.appendChild(currentContainer);

        // Helper: Capture current page and start new one
        const finalizePage = async () => {
            await waitForImages(arena); // Wait for header logo
            const canvas = await html2canvas(arena, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
            capturedPages.push(canvas.toDataURL('image/jpeg', 0.95));

            // Reset
            arena.innerHTML = ''; // Clear arena
            arena.appendChild(style); // Restore style

            // New Page Container
            currentContainer = document.createElement('div');
            currentContainer.className = 'pdf-content-wrapper';
            currentContainer.innerHTML = getHeaderHTML(); // Repeat Header

            currentTable = document.createElement('table');
            currentTable.className = 'pdf-table';
            currentTable.innerHTML = tableHeaderHTML; // Repeat Table Header
            currentTbody = document.createElement('tbody');
            currentTable.appendChild(currentTbody);
            currentContainer.appendChild(currentTable);

            arena.appendChild(currentContainer);
        };

        // Loop Data
        for (const row of processedData) {
            const tr = document.createElement('tr');

            // Check if any cell contains "غياب" (absent)
            const hasAbsent = Object.values(row).some(value =>
                value && value.toString().includes('غياب')
            );

            // Apply light red background if absent
            if (hasAbsent) {
                tr.style.backgroundColor = '#fee2e2';
            }

            tr.innerHTML = columns.map(col => {
                const key = typeof col === 'object' ? col.key : col;
                const cell = row[key];
                return `<td>${cell !== undefined && cell !== null ? cell : ''}</td>`;
            }).join('');

            currentTbody.appendChild(tr);

            // Check Height overflow
            if (arena.offsetHeight > MAX_CONTENT_HEIGHT) {
                // Remove row that caused overflow
                currentTbody.removeChild(tr);

                // Capture Page
                await finalizePage();

                // Add row to new page
                currentTbody.appendChild(tr);
            }
        }

        // Add Signatures
        const sigDiv = document.createElement('div');
        sigDiv.innerHTML = signaturesHTML;
        currentContainer.appendChild(sigDiv);

        // Check overflow for signatures
        if (arena.offsetHeight > MAX_CONTENT_HEIGHT) {
            currentContainer.removeChild(sigDiv);
            await finalizePage();
            currentContainer.appendChild(sigDiv);
        }

        // Capture Last Page
        await waitForImages(arena); // Wait for header logo
        const lastCanvas = await html2canvas(arena, { scale: 2, backgroundColor: '#ffffff', useCORS: true });
        capturedPages.push(lastCanvas.toDataURL('image/jpeg', 0.95));


        // --- PDF COMPOSITION ---
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pdfWidth = 210;
        const pdfHeight = 297;
        const footerHeightMm = 20;

        capturedPages.forEach((pageImg, index) => {
            if (index > 0) pdf.addPage();

            // 1. Add Content
            const props = pdf.getImageProperties(pageImg);
            const pHeight = (props.height * pdfWidth) / props.width;
            pdf.addImage(pageImg, 'JPEG', 0, 0, pdfWidth, pHeight);

            // 2. Add Footer
            pdf.addImage(footerImg, 'PNG', 0, pdfHeight - footerHeightMm, pdfWidth, footerHeightMm);

            // 3. Add Page Number + "Page" Label
            if (pageNumberStyle !== 'hidden') {
                const pageNum = index + 1;
                const total = capturedPages.length;

                pdf.setTextColor(107, 114, 128); // Gray 500
                pdf.setFontSize(10);

                const numText = pageNumberStyle === 'page_x' ? `${pageNum}` : `${pageNum} / ${total}`;

                // Align to Right
                // Page width = 210mm. Right margin approx 10-15mm.
                // Text alignment 'right' or manual x calculation.
                // Let's use manual X at approx 195mm.

                pdf.setTextColor(107, 114, 128); // Gray 500
                pdf.setFontSize(10);
                pdf.text(numText, 195, pdfHeight - 8.5, { align: 'right' });

                // Image Removed as per request "Number Only"
                // const wordW_mm = pageWordWidthReal * pxToMm * 0.9;
                // const wordH_mm = pageWordHeightReal * pxToMm * 0.9;
                // ... pdf.addImage ...
            }

            // 4. Add Strips LAST (On top of everything)
            pdf.addImage(stripImgData, 'PNG', 0, 0, 5, pdfHeight);
            pdf.addImage(stripImgData, 'PNG', pdfWidth - 5, 0, 5, pdfHeight);
        });

        pdf.save(filename);

    } catch (error) {
        console.error("Error generating PDF:", error);
        alert("حدث خطأ أثناء إنشاء ملف PDF: " + error.message);
    } finally {
        if (document.body.contains(arena)) document.body.removeChild(arena);
        document.body.style.overflow = originalBodyOverflow; // Restore original overflow
    }
};
