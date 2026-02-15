import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const XLSX = require('xlsx');
import path from 'path';
import fs from 'fs';

const inputPath = path.join('d:\\Evamatrix', 'Template.xls');
const outputPath = path.join('d:\\Evamatrix\\public', 'Course_Evaluation_Template.xlsx');

try {
    if (!fs.existsSync(inputPath)) {
        console.error(`File not found: ${inputPath}`);
        process.exit(1);
    }

    // Read the file
    const workbook = XLSX.readFile(inputPath);
    const sheetName = workbook.SheetNames[0];
    const worksheet = workbook.Sheets[sheetName];

    // Get range
    const range = XLSX.utils.decode_range(worksheet['!ref']);

    // Helper to set cell value
    const setCell = (r, c, val) => {
        const cellAddress = XLSX.utils.encode_cell({ r, c });
        if (!worksheet[cellAddress]) worksheet[cellAddress] = { t: 's', v: '' };
        worksheet[cellAddress].v = val;
        if (typeof val === 'number') worksheet[cellAddress].t = 'n';
        else worksheet[cellAddress].t = 's';
    };

    // Helper to clear cell
    const clearCell = (r, c) => {
        const cellAddress = XLSX.utils.encode_cell({ r, c });
        if (worksheet[cellAddress]) {
            worksheet[cellAddress].v = '';
            worksheet[cellAddress].t = 's';
        }
    };

    // 1. Add Department and Instructor (Required by code)
    // A7: Label, A8: Input
    setCell(6, 0, 'القسم العلمي:'); // A7
    setCell(7, 0, ''); // A8 (Empty for user input)

    // E10: Label, F10: Input
    setCell(9, 4, 'أستاذ المقرر:'); // E10
    setCell(9, 5, ''); // F10 (Empty for user input)

    // 2. Clear Data Columns for Rows 29-88 (Indices 28-87)
    const dataStartRow = 28; // Row 29
    const colsToClear = [14, 17, 24, 28, 31, 33, 35, 36, 37, 38, 39];

    for (let r = dataStartRow; r <= range.e.r; r++) {
        const cellG = worksheet[XLSX.utils.encode_cell({ r, c: 6 })];
        if (cellG && cellG.v) {
            colsToClear.forEach(c => clearCell(r, c));
        }
    }

    // 3. Clear Basic Data Values
    setCell(22, 3, 'Course Name (Code)');
    clearCell(24, 5);
    clearCell(24, 11);

    // 4. Add Instructions
    setCell(0, 5, 'INSTRUCTIONS: Fill in the Department (A8), Instructor (F10), Course Name (D24), and the Counts in the table below.');

    // Save to new file
    XLSX.writeFile(workbook, outputPath);
    console.log(`Template created at: ${outputPath}`);

} catch (err) {
    console.error('Error processing file:', err);
}
