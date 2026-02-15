/**
 * Separator PDF Generator
 * Creates a single PDF with all course files, with divider pages for each folder
 */

import { jsPDF } from 'jspdf';
import { PDFDocument, rgb } from 'pdf-lib';
import html2canvas from 'html2canvas';

/**
 * Wait for images to load
 */
const waitForImages = async (element) => {
    const images = Array.from(element.querySelectorAll('img'));
    const promises = images.map(img => {
        if (img.complete) return Promise.resolve();
        return new Promise(resolve => {
            img.onload = resolve;
            img.onerror = resolve;
        });
    });
    await Promise.all(promises);
};

/**
 * Create a divider page for a folder using HTML rendering
 * @param {string} folderName - The folder name to display
 * @param {number} folderIndex - The folder index (1-17)
 * @param {string} courseCode - The course code
 * @param {Object} pdfSettings - PDF settings (university name, logo, etc.)
 * @returns {Blob} - PDF blob of the divider page
 */
const createDividerPage = async (folderName, folderIndex, courseCode, pdfSettings = {}) => {
    // Extract settings with proper fallbacks
    const universityName = pdfSettings.universityName || pdfSettings.university_name_en || 'Egyptian Russian University';
    const facultyName = pdfSettings.facultyName || pdfSettings.faculty_name_en || 'Faculty of Management, Economics and Business Technology';
    const logoUrl = pdfSettings.logoUrl || pdfSettings.logo_url || '/ERU_Logo_Final.png';
    const stripColorEnd = pdfSettings.stripColorEnd || pdfSettings.strip_color_end || '#fecaca';

    // Clean folder name - with better fallback
    let cleanName = folderName.replace(/^\d+\.\s*[A-Z0-9]+\s*/i, '').trim();
    if (!cleanName || cleanName.length < 3) {
        cleanName = folderName.replace(/^\d+\.\s*/, '').trim();
    }
    if (!cleanName) {
        cleanName = folderName; // Use original if all else fails
    }

    const displayNumber = folderIndex < 10 ? `0${folderIndex}` : String(folderIndex);

    // Debug log
    console.log('Creating divider page:', { folderIndex, displayNumber, cleanName, folderName, logoUrl });

    // Create HTML container - completely isolated from page
    const container = document.createElement('div');
    container.style.cssText = `
        width: 210mm;
        height: 297mm;
        position: fixed;
        left: -9999px;
        top: -9999px;
        background-color: #ffffff;
        font-family: 'Tajawal', Arial, sans-serif;
        direction: ltr;
        box-sizing: border-box;
        overflow: hidden;
        visibility: hidden;
        pointer-events: none;
        z-index: -9999;
    `;

    // Split university name for styling (like checklist)
    const nameParts = universityName.split(' ');
    const firstPart = nameParts.slice(0, 2).join(' ');
    const secondPart = nameParts.slice(2).join(' ');

    container.innerHTML = `
        <style>
            @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap');
            .red-strip { position: absolute; top: 0; bottom: 0; width: 5mm; background-color: ${stripColorEnd}; z-index: 10; }
            .red-strip-left { left: 0; }
            .red-strip-right { right: 0; }
        </style>
        
        <!-- Red Side Strips -->
        <div class="red-strip red-strip-left"></div>
        <div class="red-strip red-strip-right"></div>
        
        <!-- Header - Same as Checklist PDF -->
        <div style="padding: 1cm 2cm 0 2cm;">
            <div style="position: relative; margin-bottom: 20px; padding: 0; height: 90px; direction: ltr;">
                <div style="position: absolute; left: 0; top: 0;">
                    <img src="${logoUrl}" alt="Logo" style="height: 90px; width: auto;" crossorigin="anonymous" />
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
        </div>

        <!-- Title -->
        <div style="text-align: center; padding: 10px 2cm;">
            <h1 style="font-size: 24px; font-weight: 800; color: #111827; margin: 0;">Course File Divider</h1>
            <p style="font-size: 14px; color: #6b7280; margin: 5px 0 0 0;">${courseCode}</p>
        </div>

        <!-- Main Content - Section Number -->
        <div style="display: flex; justify-content: center; padding: 40px 2cm;">
            <div style="background-color: #4f46e5; border-radius: 20px; padding: 40px 60px; text-align: center; min-width: 280px;">
                <div style="color: #c7d2fe; font-size: 14px; text-transform: uppercase; letter-spacing: 3px; margin-bottom: 15px;">SECTION</div>
                <div style="color: #ffffff; font-size: 80px; font-weight: 800; line-height: 1;">${displayNumber}</div>
            </div>
        </div>

        <!-- Folder Name -->
        <div style="display: flex; justify-content: center; padding: 20px 2cm;">
            <div style="background-color: #f3f4f6; border-radius: 12px; padding: 20px 40px; text-align: center;">
                <h2 style="font-size: 20px; font-weight: 700; color: #1f2937; margin: 0; line-height: 1.4;">${cleanName}</h2>
            </div>
        </div>

        <!-- Decorative Line -->
        <div style="padding: 30px 2cm;">
            <div style="height: 2px; background-color: #e5e7eb;"></div>
        </div>

        <!-- Footer - Same as Checklist PDF -->
        <div style="position: absolute; bottom: 8mm; left: 0; right: 0; width: 100%; display: flex; justify-content: space-between; align-items: center; padding: 0 2cm; box-sizing: border-box; direction: ltr;">
            <div style="display: flex; align-items: center;">
                <img src="/edumatrix_footer_logo.png" alt="Edumatrix" style="height: 20px; width: auto;" crossorigin="anonymous" />
            </div>
            <div style="color: #6b7280; font-size: 10pt;">
                Section ${folderIndex}
            </div>
        </div>
    `;

    document.body.appendChild(container);

    try {
        await document.fonts.ready;

        // Temporarily make visible for capture (but still off-screen)
        container.style.visibility = 'visible';
        container.style.left = '-9999px';
        container.style.top = '0';

        await waitForImages(container);
        await new Promise(resolve => setTimeout(resolve, 50)); // Small delay for rendering

        const canvas = await html2canvas(container, {
            scale: 2,
            backgroundColor: '#ffffff',
            useCORS: true,
            logging: false,
            width: 794, // A4 at 96dpi
            height: 1123,
            windowWidth: 794,
            windowHeight: 1123
        });

        // Immediately remove after capture
        document.body.removeChild(container);

        // Create PDF from canvas
        const pdf = new jsPDF({
            orientation: 'portrait',
            unit: 'mm',
            format: 'a4'
        });

        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();

        const imgData = canvas.toDataURL('image/png');
        pdf.addImage(imgData, 'PNG', 0, 0, pageWidth, pageHeight);

        return pdf.output('blob');

    } catch (error) {
        console.error('Error creating divider page:', error);
        if (document.body.contains(container)) {
            document.body.removeChild(container);
        }

        // Fallback to simple PDF
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();

        pdf.setFontSize(48);
        pdf.setTextColor(79, 70, 229);
        pdf.text(displayNumber, pageWidth / 2, pageHeight / 2, { align: 'center' });
        pdf.setFontSize(18);
        pdf.setTextColor(0, 0, 0);
        pdf.text(cleanName, pageWidth / 2, pageHeight / 2 + 30, { align: 'center' });

        return pdf.output('blob');
    }
};

/**
 * Convert an image blob to PDF pages
 * @param {Blob} imageBlob - The image blob
 * @param {string} fileName - The file name
 * @returns {Blob} - PDF blob
 */
const convertImageToPdf = async (imageBlob, fileName) => {
    const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();

    try {
        // Convert blob to base64
        const base64 = await new Promise((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(reader.result);
            reader.readAsDataURL(imageBlob);
        });

        // Determine image type
        const imageType = imageBlob.type.includes('png') ? 'PNG' : 'JPEG';

        // Add image to PDF (centered, scaled to fit)
        const img = new Image();
        await new Promise((resolve, reject) => {
            img.onload = resolve;
            img.onerror = reject;
            img.src = base64;
        });

        // Calculate dimensions to fit A4 while maintaining aspect ratio
        const maxWidth = pageWidth - 20;
        const maxHeight = pageHeight - 40;

        let width = img.width;
        let height = img.height;

        // Scale down if needed
        if (width > maxWidth) {
            const ratio = maxWidth / width;
            width = maxWidth;
            height = height * ratio;
        }
        if (height > maxHeight) {
            const ratio = maxHeight / height;
            height = maxHeight;
            width = width * ratio;
        }

        // Convert to mm (assuming 96 DPI)
        const widthMm = width * 0.264583;
        const heightMm = height * 0.264583;

        // Center the image
        const x = (pageWidth - widthMm) / 2;
        const y = (pageHeight - heightMm) / 2;

        pdf.addImage(base64, imageType, x, y, widthMm, heightMm);

        // Add file name at bottom
        pdf.setFontSize(8);
        pdf.setTextColor(150, 150, 150);
        pdf.text(fileName, pageWidth / 2, pageHeight - 10, { align: 'center' });

    } catch (error) {
        console.error('Error converting image to PDF:', error);
        // Add error page
        pdf.setFontSize(14);
        pdf.setTextColor(200, 0, 0);
        pdf.text(`Error loading: ${fileName}`, pageWidth / 2, pageHeight / 2, { align: 'center' });
    }

    return pdf.output('blob');
};

/**
 * Wrap a PDF with a frame using the SAME header/footer design as divider pages
 * @param {Blob} pdfBlob - Original PDF blob
 * @param {string} sectionNumber - Section number to display (e.g., "01")
 * @param {object} pdfSettings - PDF settings with logo, colors, etc.
 * @returns {Blob} - PDF with frame
 */
const wrapPdfWithFrame = async (pdfBlob, sectionNumber = '', pdfSettings = {}) => {
    try {
        console.log('wrapPdfWithFrame: Starting...', pdfBlob.size, 'bytes');

        const arrayBuffer = await pdfBlob.arrayBuffer();
        const originalPdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });

        const pages = originalPdf.getPages();
        console.log('wrapPdfWithFrame: Processing', pages.length, 'pages');

        // Extract settings
        const universityName = pdfSettings.universityName || 'Egyptian Russian University';
        const facultyName = pdfSettings.facultyName || 'Faculty of Management, Economics and Business Technology';
        const logoUrl = pdfSettings.logoUrl || '/ERU_Logo_Final.png';
        const stripColorEnd = pdfSettings.stripColorEnd || '#fecaca';

        // Split university name for styling (like divider)
        const nameParts = universityName.split(' ');
        const firstPart = nameParts.slice(0, 2).join(' ');
        const secondPart = nameParts.slice(2).join(' ');

        const allWrappedPages = [];

        for (let i = 0; i < pages.length; i++) {
            // Create wrapper HTML - SAME DESIGN AS DIVIDER PAGE
            const container = document.createElement('div');
            container.style.cssText = `
                width: 210mm;
                height: 297mm;
                position: fixed;
                left: -9999px;
                top: -9999px;
                background-color: #ffffff;
                font-family: 'Tajawal', Arial, sans-serif;
                direction: ltr;
                box-sizing: border-box;
                overflow: hidden;
                visibility: hidden;
                pointer-events: none;
                z-index: -9999;
            `;

            container.innerHTML = `
                <style>
                    @import url('https://fonts.googleapis.com/css2?family=Tajawal:wght@400;500;700;800&display=swap');
                    .red-strip { position: absolute; top: 0; bottom: 0; width: 5mm; background-color: ${stripColorEnd}; z-index: 10; }
                    .red-strip-left { left: 0; }
                    .red-strip-right { right: 0; }
                </style>
                
                <!-- Red Side Strips - SAME AS DIVIDER -->
                <div class="red-strip red-strip-left"></div>
                <div class="red-strip red-strip-right"></div>
                
                <!-- Header - SAME AS DIVIDER -->
                <div style="padding: 1cm 2cm 0 2cm;">
                    <div style="position: relative; margin-bottom: 10px; padding: 0; height: 70px; direction: ltr;">
                        <div style="position: absolute; left: 0; top: 0;">
                            <img src="${logoUrl}" alt="Logo" style="height: 70px; width: auto;" crossorigin="anonymous" />
                        </div>
                        <div style="text-align: center; padding-top: 10px;">
                            <h2 style="font-size: 14pt; font-weight: bold; color: #374151; margin: 0;">
                                <span style="position: relative; display: inline-block; margin: 0 5px;">
                                    <span style="position: absolute; top: 6px; left: -5px; right: -5px; height: 100%; background-color: ${stripColorEnd}; z-index: -1; opacity: 0.5;"></span>
                                    <span style="position: relative; z-index: 1;">${firstPart}</span>
                                </span>
                                ${secondPart}
                            </h2>
                            <h3 style="font-size: 9pt; color: #6b7280; margin: -3px 0 0 0;">${facultyName}</h3>
                        </div>
                    </div>
                </div>

                <!-- Content Area - Black frame at 75% size -->
                <div style="
                    position: absolute;
                    top: 90px;
                    left: 8mm;
                    right: 8mm;
                    bottom: 35px;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                ">
                    <div style="
                        width: 75%;
                        height: 75%;
                        border: 1.5px solid #1e293b;
                        background-color: #fafafa;
                        display: flex;
                        align-items: center;
                        justify-content: center;
                    ">
                        <div style="color: #94a3b8; font-size: 12px;">[Document Content]</div>
                    </div>
                </div>

                <!-- Footer - SAME AS DIVIDER -->
                <div style="position: absolute; bottom: 8mm; left: 0; right: 0; width: 100%; display: flex; justify-content: space-between; align-items: center; padding: 0 2cm; box-sizing: border-box; direction: ltr;">
                    <div style="display: flex; align-items: center;">
                        <img src="/edumatrix_footer_logo.png" alt="Edumatrix" style="height: 20px; width: auto;" crossorigin="anonymous" />
                    </div>
                    <div style="color: #6b7280; font-size: 10pt;">
                        ${i + 1}
                    </div>
                </div>
            `;

            document.body.appendChild(container);

            try {
                await document.fonts.ready;
                container.style.visibility = 'visible';
                await waitForImages(container);

                const canvas = await html2canvas(container, {
                    scale: 2,
                    useCORS: true,
                    allowTaint: true,
                    letterRendering: true,
                    logging: false,
                    backgroundColor: '#ffffff'
                });

                document.body.removeChild(container);

                // Create PDF page from canvas
                const wrapperPdf = new jsPDF('p', 'mm', 'a4');
                const pageWidth = wrapperPdf.internal.pageSize.getWidth();
                const pageHeight = wrapperPdf.internal.pageSize.getHeight();

                const wrapperImgData = canvas.toDataURL('image/jpeg', 0.95);
                wrapperPdf.addImage(wrapperImgData, 'JPEG', 0, 0, pageWidth, pageHeight);

                const wrapperBlob = wrapperPdf.output('blob');
                allWrappedPages.push(wrapperBlob);

            } catch (renderError) {
                console.error('Error rendering wrapper page:', renderError);
                if (container.parentNode) {
                    document.body.removeChild(container);
                }
                throw renderError;
            }
        }

        // Merge wrapper pages with embedded PDF content
        const framedPdf = await PDFDocument.create();

        for (let i = 0; i < pages.length; i++) {
            // Load wrapper page
            const wrapperBytes = await allWrappedPages[i].arrayBuffer();
            const wrapperDoc = await PDFDocument.load(wrapperBytes);
            const [wrapperPage] = await framedPdf.copyPages(wrapperDoc, [0]);
            framedPdf.addPage(wrapperPage);

            // Get the page we just added
            const newPage = framedPdf.getPages()[framedPdf.getPageCount() - 1];

            // Embed original PDF page
            const [embeddedPage] = await framedPdf.embedPdf(originalPdf, [i]);

            // Content area dimensions (matching the HTML placeholder)
            // The available area, then the frame is 75% of that
            const A4_WIDTH = 595.28;  // points
            const A4_HEIGHT = 841.89; // points

            const AREA_LEFT = 8 * 2.835;      // 8mm
            const AREA_RIGHT = 8 * 2.835;     // 8mm
            const AREA_TOP = 32 * 2.835;      // ~32mm from top
            const AREA_BOTTOM = 12 * 2.835;   // ~12mm from bottom

            const AREA_WIDTH = A4_WIDTH - AREA_LEFT - AREA_RIGHT;
            const AREA_HEIGHT = A4_HEIGHT - AREA_TOP - AREA_BOTTOM;

            // Frame is 75% of available area, centered
            const FRAME_WIDTH = AREA_WIDTH * 0.75;
            const FRAME_HEIGHT = AREA_HEIGHT * 0.75;
            const FRAME_LEFT = AREA_LEFT + (AREA_WIDTH - FRAME_WIDTH) / 2;
            const FRAME_BOTTOM = AREA_BOTTOM + (AREA_HEIGHT - FRAME_HEIGHT) / 2;

            // Get original dimensions
            const origWidth = pages[i].getWidth();
            const origHeight = pages[i].getHeight();

            // Calculate scale to fill the frame (with small padding)
            const padding = 5;
            const scaleX = (FRAME_WIDTH - padding * 2) / origWidth;
            const scaleY = (FRAME_HEIGHT - padding * 2) / origHeight;
            const scale = Math.min(scaleX, scaleY);

            const contentWidth = origWidth * scale;
            const contentHeight = origHeight * scale;

            // Center in frame
            const xOffset = FRAME_LEFT + padding + (FRAME_WIDTH - padding * 2 - contentWidth) / 2;
            const yOffset = FRAME_BOTTOM + padding + (FRAME_HEIGHT - padding * 2 - contentHeight) / 2;

            // Draw the embedded page
            newPage.drawPage(embeddedPage, {
                x: xOffset,
                y: yOffset,
                width: contentWidth,
                height: contentHeight,
            });
        }

        const framedPdfBytes = await framedPdf.save();
        console.log('wrapPdfWithFrame: Success! Output size:', framedPdfBytes.length, 'bytes');
        return new Blob([framedPdfBytes], { type: 'application/pdf' });

    } catch (error) {
        console.error('wrapPdfWithFrame: FAILED!', error);
        // Return original if framing fails
        return pdfBlob;
    }
};

/**
 * Merge multiple PDF blobs into one
 * @param {Blob[]} pdfBlobs - Array of PDF blobs
 * @returns {Blob} - Merged PDF blob
 */
const mergePdfs = async (pdfBlobs) => {
    const mergedPdf = await PDFDocument.create();

    for (const blob of pdfBlobs) {
        try {
            const arrayBuffer = await blob.arrayBuffer();
            const pdf = await PDFDocument.load(arrayBuffer, { ignoreEncryption: true });
            const pages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
            pages.forEach(page => mergedPdf.addPage(page));
        } catch (error) {
            console.error('Error merging PDF:', error);
            // Skip problematic PDFs
        }
    }

    const mergedPdfBytes = await mergedPdf.save();
    return new Blob([mergedPdfBytes], { type: 'application/pdf' });
};

/**
 * Generate the separator PDF
 * @param {Object} courseFileData - The course file data with mainFolder info
 * @param {Object} googleDriveApi - The Google Drive API module
 * @param {Function} onProgress - Progress callback (percent, message)
 * @returns {void}
 */
export const generateSeparatorPdf = async (courseFileData, googleDriveApi, onProgress = () => { }) => {
    if (!courseFileData?.mainFolder?.id) {
        throw new Error('No course file data provided');
    }

    const courseCode = courseFileData.mainFolder.name.split(' - ')[0] || 'Course';
    const allPdfBlobs = [];

    try {
        onProgress(5, 'جاري جلب الفولدرات...');

        let foldersWithFiles = [];

        // Check if we already have subfolders in courseFileData
        if (courseFileData.subfolders && courseFileData.subfolders.length > 0) {
            // Use existing subfolders data
            console.log('Using existing subfolders from courseFileData:', courseFileData.subfolders.length);

            for (const subfolder of courseFileData.subfolders) {
                try {
                    // Get files from each subfolder
                    const files = await googleDriveApi.listFilesInFolder(subfolder.id);
                    const filesOnly = files.filter(f => f.mimeType !== 'application/vnd.google-apps.folder');

                    foldersWithFiles.push({
                        folder: {
                            id: subfolder.id,
                            name: subfolder.name
                        },
                        files: filesOnly.sort((a, b) => a.name.localeCompare(b.name))
                    });
                } catch (err) {
                    console.error(`Error fetching files for folder ${subfolder.name}:`, err);
                }
            }
        } else {
            // Fetch from Google Drive API
            console.log('Fetching folders from Google Drive API...');
            foldersWithFiles = await googleDriveApi.getAllFoldersWithFiles(courseFileData.mainFolder.id);
        }

        console.log('Total folders found:', foldersWithFiles.length);

        if (foldersWithFiles.length === 0) {
            throw new Error('لا توجد فولدرات في ملف المقرر');
        }

        const totalFolders = foldersWithFiles.length;
        let processedFolders = 0;

        for (const { folder, files } of foldersWithFiles) {
            const folderProgress = 10 + (processedFolders / totalFolders) * 80;
            onProgress(folderProgress, `معالجة: ${folder.name}`);

            // Extract folder index from name (e.g., "1. BUA305 Course Specification" -> 1)
            const indexMatch = folder.name.match(/^(\d+)\./);
            const folderIndex = indexMatch ? parseInt(indexMatch[1]) : processedFolders + 1;

            // Get PDF settings from course data
            const pdfSettings = {
                universityName: courseFileData.pdf_settings?.university_name_en || courseFileData.pdf_settings?.universityName || 'Egyptian Russian University',
                facultyName: courseFileData.pdf_settings?.faculty_name_en || courseFileData.pdf_settings?.facultyName || 'Faculty of Management, Economics and Business Technology',
                logoUrl: courseFileData.pdf_settings?.logo_url || courseFileData.pdf_settings?.logoUrl || '/ERU_Logo_Final.png',
                stripColorEnd: courseFileData.pdf_settings?.strip_color_end || courseFileData.pdf_settings?.stripColorEnd || '#fecaca'
            };

            // Create divider page for this folder
            const dividerBlob = await createDividerPage(folder.name, folderIndex, courseCode, pdfSettings);
            allPdfBlobs.push(dividerBlob);

            // Process each file in the folder
            for (const file of files) {
                try {
                    onProgress(folderProgress, `تحميل: ${file.name}`);

                    const mimeType = file.mimeType;

                    // Skip folders and unsupported types
                    if (mimeType === 'application/vnd.google-apps.folder') continue;
                    if (mimeType === 'application/vnd.google-apps.form') continue;
                    if (mimeType === 'application/vnd.google-apps.map') continue;

                    // Get file as PDF or convert it
                    let pdfBlob;

                    if (mimeType === 'application/pdf') {
                        // Already a PDF
                        pdfBlob = await googleDriveApi.downloadFileAsBlob(file.id);
                    } else if (mimeType.startsWith('application/vnd.google-apps.')) {
                        // Google Docs/Sheets/Slides - export as PDF
                        pdfBlob = await googleDriveApi.exportGoogleDocAsPdf(file.id, mimeType);
                    } else if (mimeType.startsWith('image/')) {
                        // Image - convert to PDF
                        const imageBlob = await googleDriveApi.downloadFileAsBlob(file.id);
                        pdfBlob = await convertImageToPdf(imageBlob, file.name);
                    } else if (
                        mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
                        mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
                        mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
                        mimeType === 'application/msword' ||
                        mimeType === 'application/vnd.ms-excel' ||
                        mimeType === 'application/vnd.ms-powerpoint'
                    ) {
                        // Office files - we can't convert these directly in browser
                        // Create a placeholder page
                        const pdf = new jsPDF('p', 'mm', 'a4');
                        const pageWidth = pdf.internal.pageSize.getWidth();
                        const pageHeight = pdf.internal.pageSize.getHeight();

                        pdf.setFillColor(255, 248, 230);
                        pdf.rect(0, 0, pageWidth, pageHeight, 'F');

                        pdf.setFontSize(14);
                        pdf.setTextColor(100, 100, 100);
                        pdf.text('ملف Office - يجب تحويله يدوياً', pageWidth / 2, pageHeight / 2 - 10, { align: 'center' });
                        pdf.text(file.name, pageWidth / 2, pageHeight / 2 + 10, { align: 'center' });

                        pdfBlob = pdf.output('blob');
                    } else {
                        // Unsupported type - skip
                        console.log(`Skipping unsupported file type: ${mimeType}`);
                        continue;
                    }

                    if (pdfBlob) {
                        // Wrap the PDF with frame, header and footer (same style as divider)
                        const sectionNum = String(folderIndex).padStart(2, '0');
                        const framedPdf = await wrapPdfWithFrame(pdfBlob, sectionNum, pdfSettings);
                        allPdfBlobs.push(framedPdf);
                    }

                } catch (fileError) {
                    console.error(`Error processing file ${file.name}:`, fileError);
                    // Continue with other files
                }
            }

            processedFolders++;
        }

        onProgress(90, 'جاري دمج الملفات...');

        // Merge all PDFs
        if (allPdfBlobs.length === 0) {
            throw new Error('لا توجد ملفات للدمج');
        }

        const finalPdf = await mergePdfs(allPdfBlobs);

        onProgress(95, 'جاري التحميل...');

        // Download the file
        const url = URL.createObjectURL(finalPdf);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${courseCode}_ملف_الفواصل.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);

        onProgress(100, 'تم بنجاح!');

    } catch (error) {
        console.error('Error generating separator PDF:', error);
        throw error;
    }
};

export default {
    generateSeparatorPdf,
    createDividerPage
};
