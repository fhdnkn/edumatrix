import * as XLSX from 'xlsx';

/**
 * Generate and download an Excel file from data
 * @param {string} filename - The name of the file to download (should include .xlsx extension)
 * @param {Array<Object>} data - Array of objects containing the data to export
 * @param {string} sheetName - Optional name for the worksheet
 */
export const generateExcel = (filename, data, sheetName = 'Sheet1') => {
    try {
        // Create a new workbook
        const wb = XLSX.utils.book_new();

        // Convert data to worksheet
        const ws = XLSX.utils.json_to_sheet(data);

        // Add worksheet to workbook
        XLSX.utils.book_append_sheet(wb, ws, sheetName);

        // Generate Excel file and trigger download
        XLSX.writeFile(wb, filename);

        return true;
    } catch (error) {
        console.error('Error generating Excel file:', error);
        throw error;
    }
};
