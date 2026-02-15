import * as XLSX from 'xlsx';

export const generateFinalSheetData = (jsonData) => {
    const dataSheetRows = [];
    // Rows 1-4 (Indices 0-3) empty
    dataSheetRows.push([], [], [], []);

    // Row 5 (Index 4) with headers
    // Columns: A=0, B=1, C=2, D=3, E=4, F=5, G=6, H=7, I=8, J=9, K=10, L=11, M=12, N=13, O=14, P=15
    const row5 = new Array(16).fill("");
    row5[0] = "العبــارات"; // A5
    row5[1] = "موافق تماماَ"; // B5
    row5[3] = "موافق";       // D5
    row5[5] = "الي حد ما";   // F5
    row5[7] = "غير موافق";   // H5
    row5[9] = "غير موافق تماماَ"; // J5
    row5[11] = "الاجمــالي";  // L5
    row5[13] = "الاتجــاه العام"; // N5
    row5[14] = "إجمالي درجات العنصر"; // O5
    dataSheetRows.push(row5);

    // Row 6 (Index 5) with headers "العدد" and "النسبــة"
    const row6 = new Array(16).fill("");
    const countText = "العدد";
    const percentageText = "النسبــة";

    row6[1] = countText;      // B6
    row6[2] = percentageText; // C6
    row6[3] = countText;      // D6
    row6[4] = percentageText; // E6
    row6[5] = countText;      // F6
    row6[6] = percentageText; // G6
    row6[7] = countText;      // H6
    row6[8] = percentageText; // I6
    row6[9] = countText;      // J6
    row6[10] = percentageText; // K6
    row6[11] = countText;     // L6
    row6[12] = percentageText; // M6
    // N6 is empty because it's merged with N5
    row6[14] = countText;     // O6
    row6[15] = percentageText; // P6

    dataSheetRows.push(row6);

    // Column indices mapping
    const columnsToCopy = [6, 14, 17, 24, 28, 31, 32, 33, 35, 36, 37, 38, 39];

    const rowsToSort = [];
    if (jsonData && jsonData.length > 27) {
        jsonData.slice(27).forEach(row => {
            const newRowData = [];
            columnsToCopy.forEach(colIdx => {
                let cellValue = "";
                if (row && row[colIdx] !== undefined) {
                    cellValue = row[colIdx];
                }
                newRowData.push(cellValue);
            });
            rowsToSort.push(newRowData);
        });
    }

    // Sort Data
    rowsToSort.sort((a, b) => {
        const valA = a[0] !== undefined && a[0] !== null ? a[0].toString() : "";
        const valB = b[0] !== undefined && b[0] !== null ? b[0].toString() : "";
        return valA.localeCompare(valB, 'ar', { numeric: true });
    });

    // Filter out empty rows and the repeated header row
    const cleanedRows = rowsToSort.filter(row => {
        const firstCell = row[0] ? row[0].toString().trim() : "";
        return firstCell !== "" && !firstCell.includes("بنود الاستبيان");
    });

    // Helper function to check if row is a policy/axis header
    const isPolicyRow = (row) => {
        const firstCell = row[0] ? row[0].toString().trim() : "";
        const arabicOrdinals = ['أولاً', 'ثانياً', 'ثالثاً', 'رابعاً', 'خامساً', 'سادساً', 'سابعاً', 'ثامناً', 'تاسعاً', 'عاشراً'];
        return arabicOrdinals.some(ordinal => firstCell.startsWith(ordinal));
    };

    // Format Percentage Columns (C, E, G, I, K, M, P -> Indices 2, 4, 6, 8, 10, 12, 15)
    const percentageIndices = [2, 4, 6, 8, 10, 12, 15];

    cleanedRows.forEach((row, i) => {
        // Ensure row has enough columns (16 for O and P)
        while (row.length < 16) row.push("");

        // Apply Percentage Formatting
        percentageIndices.forEach(idx => {
            if (row[idx] !== undefined && row[idx] !== null && row[idx] !== "") {
                const val = parseFloat(row[idx].toString().replace('%', ''));
                if (!isNaN(val)) {
                    row[idx] = { t: 'n', v: val / 100, z: '0.00%' };
                }
            }
        });

        // Apply General Trend Formula (Column N - Index 13)
        const shift = i >= 50 ? 21 : (i >= 46 ? 18 : (i >= 41 ? 15 : (i >= 33 ? 12 : (i >= 26 ? 9 : (i >= 18 ? 6 : (i >= 8 ? 3 : 0))))));
        const excelRow = 7 + i + shift;

        let valForCalc = 0;
        if (row[12] && typeof row[12] === 'object' && row[12].v !== undefined) {
            valForCalc = row[12].v;
        } else {
            const mValStr = row[12] ? row[12].toString().replace('%', '') : "0";
            valForCalc = parseFloat(mValStr);
            if (mValStr.includes('%')) valForCalc /= 100;
        }

        let trend = "";
        if (valForCalc >= 0.2 && valForCalc <= 0.36) trend = " عدم الموافقة تماماَ ";
        else if (valForCalc > 0.36 && valForCalc <= 0.52) trend = " عدم الموافقة ";
        else if (valForCalc > 0.52 && valForCalc <= 0.68) trend = "محــايدة";
        else if (valForCalc > 0.68 && valForCalc <= 0.84) trend = "المـوافقـة";
        else if (valForCalc > 0.84) trend = " الموافقة تماماَ";

        const formula = `IF(AND(M${excelRow}>=0.2,M${excelRow}<=0.36)," عدم الموافقة تماماَ ",IF(AND(M${excelRow}>=0.362,M${excelRow}<=0.52)," عدم الموافقة ",IF(AND(M${excelRow}>=0.522,M${excelRow}<=0.68),"محــايدة",IF(AND(M${excelRow}>=0.682,M${excelRow}<=0.84),"المـوافقـة",IF(M${excelRow}>0.84," الموافقة تماماَ","")))))`;
        row[13] = { f: formula, v: trend };

        // Calculate averages for policy rows (columns O and P)
        if (isPolicyRow(row)) {
            let nextPolicyIdx = cleanedRows.findIndex((r, idx) => idx > i && isPolicyRow(r));
            if (nextPolicyIdx === -1) nextPolicyIdx = cleanedRows.length;

            const questionRows = cleanedRows.slice(i + 1, nextPolicyIdx);

            if (questionRows.length > 0) {
                // Average for column L -> O
                const countsL = questionRows.map(r => {
                    const val = r[11];
                    if (val && typeof val === 'object' && val.v !== undefined) return val.v;
                    return parseFloat(val) || 0;
                }).filter(v => v > 0);

                if (countsL.length > 0) {
                    row[14] = Math.round(countsL.reduce((sum, v) => sum + v, 0) / countsL.length);
                }

                // Average for column M -> P
                const percentsM = questionRows.map(r => {
                    const val = r[12];
                    if (val && typeof val === 'object' && val.v !== undefined) return val.v;
                    const parsed = parseFloat(String(val).replace('%', ''));
                    return isNaN(parsed) ? 0 : (String(val).includes('%') ? parsed / 100 : parsed);
                }).filter(v => v > 0);

                if (percentsM.length > 0) {
                    const avgM = percentsM.reduce((sum, v) => sum + v, 0) / percentsM.length;
                    row[15] = { t: 'n', v: avgM, z: '0.00%' };
                }
            }
        }
    });

    cleanedRows.forEach(r => dataSheetRows.push(r));

    // Insert Repeated Headers
    if (dataSheetRows.length >= 14) dataSheetRows.splice(14, 0, [], [...row5], [...row6]);
    if (dataSheetRows.length >= 27) dataSheetRows.splice(27, 0, [], [...row5], [...row6]);
    if (dataSheetRows.length >= 38) dataSheetRows.splice(38, 0, [], [...row5], [...row6]);
    if (dataSheetRows.length >= 48) dataSheetRows.splice(48, 0, [], [...row5], [...row6]);
    if (dataSheetRows.length >= 59) dataSheetRows.splice(59, 0, [], [...row5], [...row6]);
    if (dataSheetRows.length >= 67) dataSheetRows.splice(67, 0, [], [...row5], [...row6]);
    if (dataSheetRows.length >= 74) dataSheetRows.splice(74, 0, [], [...row5], [...row6]);

    return dataSheetRows;
};

export const processExcelFile = async (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsArrayBuffer(file);

        reader.onload = (e) => {
            try {
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                let sheetName = workbook.SheetNames[0];
                if (workbook.SheetNames.includes("Data")) {
                    sheetName = "Data";
                }
                let worksheet = workbook.Sheets[sheetName];

                // Step 1: Unmerge cells
                if (worksheet['!merges']) delete worksheet['!merges'];

                const tempJson = XLSX.utils.sheet_to_json(worksheet, { header: 1, defval: "", blankrows: true });

                // Step 2: Extract Basic Data
                const getCell = (r, c) => (tempJson[r] && tempJson[r][c] !== undefined) ? String(tempJson[r][c]).trim() : "";

                const rawA8 = getCell(7, 0);
                const rawD24 = getCell(23, 3);

                let extractedName = rawD24;
                let extractedCode = "";

                const match = rawD24.match(/^(.*?)\s*\(([^)]+)\)\s*$/);
                if (match) {
                    extractedName = match[1].trim();
                    extractedCode = match[2].trim();
                }

                const capturedHeaderData = {
                    A8: rawA8,
                    B10: extractedName,
                    F10: getCell(9, 5),
                    D10: extractedCode,
                    F26: getCell(25, 5),
                    L26: getCell(25, 11),
                    J18: getCell(17, 9),
                    J20: getCell(19, 9)
                };

                // Step 3: Keep data as is for report
                const jsonData = JSON.parse(JSON.stringify(tempJson));
                // Generate Final Data (calculated from Data sheet)
                const finalData = generateFinalSheetData(jsonData);

                // Step 4: Extract specific rows from "Final" sheet for all pages
                let page5Data = [];  // Rows 69-74 (مخرجات التعلم المستهدفة)
                let page6Data = [];  // Rows 29-38 (المحاضرات)
                let page7Data = [];  // Rows 16-27 (المحاضر)
                let page8Data = [];  // Rows 61-67 (عضو الهيئة المعاونة)
                let page9Data = [];  // Rows 76-87 (نظام التقويم)
                let page10Data = []; // Rows 40-48 (المدرجات)
                let page11Data = []; // Rows 50-59 (المعامل)
                let page12Data = []; // Rows 5-14 (آراء عامة)

                const finalSheetName = workbook.SheetNames.find(name => name.trim().toLowerCase() === "final");
                let finalSheetRowCount = 0;
                let usedFallback = false;

                if (finalSheetName) {
                    const finalWorksheet = workbook.Sheets[finalSheetName];
                    // Read all rows up to 100 to ensure we get everything
                    const finalJson = XLSX.utils.sheet_to_json(finalWorksheet, { header: 1, defval: "", blankrows: true, range: "A1:Z100" });
                    finalSheetRowCount = finalJson.length;

                    const extractRows = (startRow, endRow) => {
                        const startIdx = startRow - 1; // Convert 1-based to 0-based
                        const endIdx = endRow; // slice is exclusive at end
                        if (finalJson.length >= endIdx) {
                            return finalJson.slice(startIdx, endIdx).map(row => {
                                return row.map(cell => {
                                    if (cell && typeof cell === 'object') {
                                        return cell.v !== undefined ? cell.v : (cell.w !== undefined ? cell.w : "");
                                    }
                                    return cell;
                                });
                            });
                        }
                        return [];
                    };

                    page5Data = extractRows(69, 74);
                    page6Data = extractRows(29, 38);
                    page7Data = extractRows(16, 27);
                    page8Data = extractRows(61, 67);
                    page9Data = extractRows(76, 87);
                    page10Data = extractRows(40, 48);
                    page11Data = extractRows(50, 59);
                    page12Data = extractRows(5, 14);
                } else {
                    // Fallback: Use calculated finalData
                    usedFallback = true;

                    const sanitize = (cell) => {
                        if (cell && typeof cell === 'object') {
                            if (cell.v !== undefined) {
                                if (cell.z && cell.z.includes('%')) {
                                    return (cell.v * 100).toFixed(2) + "%";
                                }
                                return String(cell.v);
                            }
                            return "";
                        }
                        return cell;
                    };

                    const extractRowsFallback = (startRow, endRow) => {
                        const startIdx = startRow - 1;
                        const endIdx = endRow;
                        if (finalData && finalData.length >= endIdx) {
                            return finalData.slice(startIdx, endIdx).map(row => row.map(sanitize));
                        }
                        return [];
                    };

                    page5Data = extractRowsFallback(69, 74);
                    page6Data = extractRowsFallback(29, 38);
                    page7Data = extractRowsFallback(16, 27);
                    page8Data = extractRowsFallback(61, 67);
                    page9Data = extractRowsFallback(76, 87);
                    page10Data = extractRowsFallback(40, 48);
                    page11Data = extractRowsFallback(50, 59);
                    page12Data = extractRowsFallback(5, 14);
                }

                const debugInfo = {
                    sheetNames: workbook.SheetNames,
                    foundFinalSheet: !!finalSheetName,
                    finalSheetRowCount: finalSheetRowCount,
                    usedFallback: usedFallback
                };

                resolve({
                    jsonData,
                    capturedHeaderData,
                    worksheet,
                    finalData,
                    page5Data,
                    page6Data,
                    page7Data,
                    page8Data,
                    page9Data,
                    page10Data,
                    page11Data,
                    page12Data,
                    debugInfo
                });
            } catch (err) {
                reject(err);
            }
        };

        reader.onerror = (err) => reject(err);
    });
};

export const generateCleanedExcel = (currentWorksheet, jsonData, capturedHeaderData, isRTL = true) => {
    const newWb = XLSX.utils.book_new();

    // Sheet 1: CleanedData
    if (!currentWorksheet['!views']) currentWorksheet['!views'] = [];
    if (!currentWorksheet['!views'][0]) currentWorksheet['!views'][0] = {};
    currentWorksheet['!views'][0].rightToLeft = isRTL;
    newWb.Workbook = { Views: [{ RTL: isRTL }] };
    XLSX.utils.book_append_sheet(newWb, currentWorksheet, "CleanedData");

    // Generate Data Sheet Rows
    const dataSheetRows = generateFinalSheetData(jsonData);

    // Sheet 2: Data
    const dataSheet = XLSX.utils.aoa_to_sheet(dataSheetRows);
    if (!dataSheet['!views']) dataSheet['!views'] = [];
    if (!dataSheet['!views'][0]) dataSheet['!views'][0] = {};
    dataSheet['!views'][0].rightToLeft = isRTL;

    // Define Merges
    if (!dataSheet['!merges']) dataSheet['!merges'] = [];

    const addHeaderMerges = (rowIdx) => {
        dataSheet['!merges'].push(
            { s: { r: rowIdx, c: 0 }, e: { r: rowIdx + 1, c: 0 } }, // A:A (Vertical Merge)
            { s: { r: rowIdx, c: 1 }, e: { r: rowIdx, c: 2 } }, // B:C
            { s: { r: rowIdx, c: 3 }, e: { r: rowIdx, c: 4 } }, // D:E
            { s: { r: rowIdx, c: 5 }, e: { r: rowIdx, c: 6 } }, // F:G
            { s: { r: rowIdx, c: 7 }, e: { r: rowIdx, c: 8 } }, // H:I
            { s: { r: rowIdx, c: 9 }, e: { r: rowIdx, c: 10 } }, // J:K
            { s: { r: rowIdx, c: 11 }, e: { r: rowIdx, c: 12 } }, // L:M
            { s: { r: rowIdx, c: 13 }, e: { r: rowIdx + 1, c: 13 } }  // N:N (Vertical Merge)
        );
    };

    // Original Headers at Row 5 (Index 4)
    addHeaderMerges(4);

    // Insert Repeated Headers
    if (dataSheetRows.length > 15) addHeaderMerges(15);
    if (dataSheetRows.length > 28) addHeaderMerges(28);
    if (dataSheetRows.length > 39) addHeaderMerges(39);
    if (dataSheetRows.length > 49) addHeaderMerges(49);
    if (dataSheetRows.length > 60) addHeaderMerges(60);
    if (dataSheetRows.length > 68) addHeaderMerges(68);
    if (dataSheetRows.length > 75) addHeaderMerges(75);

    XLSX.utils.book_append_sheet(newWb, dataSheet, "Data");

    // Sheet 3: Final (Clone of Data)
    const finalSheet = XLSX.utils.aoa_to_sheet(dataSheetRows);
    if (!finalSheet['!views']) finalSheet['!views'] = [];
    if (!finalSheet['!views'][0]) finalSheet['!views'][0] = {};
    finalSheet['!views'][0].rightToLeft = isRTL;

    // Copy merges to Final sheet - REMOVED as per request
    // if (dataSheet['!merges']) {
    //     finalSheet['!merges'] = JSON.parse(JSON.stringify(dataSheet['!merges']));
    // }

    XLSX.utils.book_append_sheet(newWb, finalSheet, "Final");

    const timestamp = new Date().getTime();
    let filename = `Processed_File_${timestamp}.xlsx`;
    if (capturedHeaderData && capturedHeaderData.B10) {
        const safeName = capturedHeaderData.B10.replace(/[\/\\?%*:|"<>]/g, '-').trim();
        if (safeName) filename = `${safeName}_${timestamp}.xlsx`;
    }

    // Write to base64 string and use Data URI to force filename
    const wbout = XLSX.write(newWb, { bookType: 'xlsx', type: 'base64' });
    const uri = 'data:application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;base64,' + wbout;

    const anchor = document.createElement('a');
    anchor.href = uri;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
};
