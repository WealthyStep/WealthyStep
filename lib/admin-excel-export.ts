"use client";

import type { Row } from "@cj-tech-master/excelts";

export interface ExcelSection {
  title: string;
  fields: Array<{ label: string; value: unknown }>;
}

export interface ExcelTableSheet {
  sheetName: string;
  headers: string[];
  rows: Array<Array<unknown>>;
}

export interface ExportRecordExcelOptions {
  fileNamePrefix: string;
  clientName: string;
  reportTitle: string;
  sections: ExcelSection[];
  extraSheets?: ExcelTableSheet[];
  rawRecord?: Record<string, unknown>;
  coveredKeys?: string[];
}

function neutralizeFormulaString(str: string): string {
  if (/^[=+\-@\t\r]/.test(str) && str !== "—") {
    return `'${str}`;
  }
  return str;
}

function formatCellValue(value: unknown): string {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) {
    if (value.length === 0) return "None";
    return neutralizeFormulaString(
      value
        .map((item) => (typeof item === "object" && item !== null ? JSON.stringify(item) : String(item)))
        .join(", ")
    );
  }
  if (typeof value === "object") {
    return neutralizeFormulaString(JSON.stringify(value));
  }
  return neutralizeFormulaString(String(value));
}

function sanitizeFilePart(input: string): string {
  return (input || "Client")
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 50) || "Client";
}

function formatKeyLabel(key: string): string {
  return key
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function styleHeaderRow(row: Row) {
  row.height = 24;
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 11 };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF180D45" },
    };
    cell.alignment = { vertical: "middle", horizontal: "left", wrapText: true };
    cell.border = {
      top: { style: "thin", color: { argb: "FF180D45" } },
      bottom: { style: "thin", color: { argb: "FF180D45" } },
    };
  });
}

let isExportingExcel = false;

/**
 * Generates and downloads a formatted .xlsx Excel workbook containing every field
 * of a single admin record (including nested tables like members, nominees, files, and notes).
 */
export async function exportRecordToExcel({
  fileNamePrefix,
  clientName,
  reportTitle,
  sections,
  extraSheets = [],
  rawRecord,
  coveredKeys = [],
}: ExportRecordExcelOptions): Promise<void> {
  if (isExportingExcel) return;
  isExportingExcel = true;
  try {
  const { Workbook } = await import("@cj-tech-master/excelts");
  const workbook = new Workbook();
  workbook.creator = "Wealthy Step Admin";
  workbook.created = new Date();

  const mainSheet = workbook.addWorksheet("Client Details", {
    views: [{ state: "frozen", ySplit: 3 }],
  });

  // Title Banner
  mainSheet.mergeCells("A1:C1");
  const titleCell = mainSheet.getCell("A1");
  titleCell.value = `${reportTitle} — ${clientName || "Client"}`;
  titleCell.font = { bold: true, size: 14, color: { argb: "FF180D45" } };
  titleCell.alignment = { vertical: "middle", horizontal: "left" };
  mainSheet.getRow(1).height = 28;

  mainSheet.mergeCells("A2:C2");
  const metaCell = mainSheet.getCell("A2");
  metaCell.value = `Exported on ${new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })} IST`;
  metaCell.font = { italic: true, size: 10, color: { argb: "FF6B7280" } };
  mainSheet.getRow(2).height = 18;

  const headerRow = mainSheet.addRow(["Section", "Field", "Value"]);
  styleHeaderRow(headerRow);

  for (const section of sections) {
    const secRow = mainSheet.addRow([section.title, "", ""]);
    mainSheet.mergeCells(secRow.number, 1, secRow.number, 3);
    secRow.height = 22;
    secRow.getCell(1).font = { bold: true, size: 11, color: { argb: "FF3C6415" } };
    secRow.getCell(1).fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FFF3F7EB" },
    };
    secRow.getCell(1).alignment = { vertical: "middle", horizontal: "left" };

    for (const field of section.fields) {
      const dataRow = mainSheet.addRow(["", field.label, formatCellValue(field.value)]);
      dataRow.getCell(2).font = { bold: true, size: 10, color: { argb: "FF374151" } };
      dataRow.getCell(3).font = { size: 10, color: { argb: "FF111827" } };
      // Force text format so Aadhaar, mobile, and bank account numbers never become scientific notation
      dataRow.getCell(3).numFmt = "@";
      dataRow.eachCell((cell) => {
        cell.alignment = { vertical: "top", horizontal: "left", wrapText: true };
        cell.border = {
          bottom: { style: "thin", color: { argb: "FFE5E7EB" } },
        };
      });
    }
  }

  // Safety net: append any unmapped rawRecord keys so literally zero fields are ever missed
  if (rawRecord) {
    const normalizeKey = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const coveredSet = new Set(coveredKeys.map(normalizeKey));
    for (const sec of sections) {
      for (const f of sec.fields) {
        coveredSet.add(normalizeKey(f.label));
      }
    }
    const extraEntries = Object.entries(rawRecord).filter(([k]) => !coveredSet.has(normalizeKey(k)));
    if (extraEntries.length > 0) {
      const extraSecRow = mainSheet.addRow(["Additional Recorded Fields", "", ""]);
      mainSheet.mergeCells(extraSecRow.number, 1, extraSecRow.number, 3);
      extraSecRow.height = 22;
      extraSecRow.getCell(1).font = { bold: true, size: 11, color: { argb: "FF3C6415" } };
      extraSecRow.getCell(1).fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFF3F7EB" },
      };

      for (const [k, v] of extraEntries) {
        const dataRow = mainSheet.addRow(["", formatKeyLabel(k), formatCellValue(v)]);
        dataRow.getCell(2).font = { bold: true, size: 10, color: { argb: "FF374151" } };
        dataRow.getCell(3).numFmt = "@";
        dataRow.eachCell((cell) => {
          cell.alignment = { vertical: "top", horizontal: "left", wrapText: true };
          cell.border = { bottom: { style: "thin", color: { argb: "FFE5E7EB" } } };
        });
      }
    }
  }

  mainSheet.getColumn(1).width = 24;
  mainSheet.getColumn(2).width = 34;
  mainSheet.getColumn(3).width = 60;

  // Additional structured sheets (Members, Nominees, Documents, Follow-up Notes)
  for (const extra of extraSheets) {
    if (!extra.rows || extra.rows.length === 0) continue;
    const safeName = extra.sheetName.slice(0, 31);
    const sheet = workbook.addWorksheet(safeName, {
      views: [{ state: "frozen", ySplit: 1 }],
    });
    const hRow = sheet.addRow(extra.headers);
    styleHeaderRow(hRow);

    for (const r of extra.rows) {
      const row = sheet.addRow(r.map((val) => formatCellValue(val)));
      row.eachCell((cell) => {
        cell.numFmt = "@";
        cell.font = { size: 10 };
        cell.alignment = { vertical: "top", horizontal: "left", wrapText: true };
        cell.border = { bottom: { style: "thin", color: { argb: "FFE5E7EB" } } };
      });
    }

    extra.headers.forEach((h, idx) => {
      const col = sheet.getColumn(idx + 1);
      col.width = Math.max(18, Math.min(48, h.length + 12));
    });
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([new Uint8Array(buffer)], {
    type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const dateTag = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `${sanitizeFilePart(fileNamePrefix)}_${sanitizeFilePart(clientName)}_${dateTag}.xlsx`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally {
    isExportingExcel = false;
  }
}

export interface ExportListExcelOptions {
  fileNamePrefix: string;
  sheetName: string;
  headers: string[];
  rows: Array<Array<unknown>>;
}

/**
 * Generates and downloads a formatted .xlsx Excel workbook for a list of filtered records.
 */
export async function exportListToExcel({
  fileNamePrefix,
  sheetName,
  headers,
  rows,
}: ExportListExcelOptions): Promise<void> {
  if (isExportingExcel) return;
  isExportingExcel = true;
  try {
    const { Workbook } = await import("@cj-tech-master/excelts");
    const workbook = new Workbook();
    workbook.creator = "Wealthy Step Admin";
    workbook.created = new Date();

    const sheet = workbook.addWorksheet(sheetName.slice(0, 31), {
      views: [{ state: "frozen", ySplit: 1 }],
    });

    const headerRow = sheet.addRow(headers);
    styleHeaderRow(headerRow);

    for (const r of rows) {
      const row = sheet.addRow(r.map((val) => formatCellValue(val)));
      row.eachCell((cell) => {
        cell.numFmt = "@";
        cell.font = { size: 10 };
        cell.alignment = { vertical: "top", horizontal: "left", wrapText: true };
        cell.border = { bottom: { style: "thin", color: { argb: "FFE5E7EB" } } };
      });
    }

    headers.forEach((h, idx) => {
      const col = sheet.getColumn(idx + 1);
      col.width = Math.max(16, Math.min(44, h.length + 10));
    });

    const buffer = await workbook.xlsx.writeBuffer();
    const blob = new Blob([new Uint8Array(buffer)], {
      type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const dateTag = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `${sanitizeFilePart(fileNamePrefix)}_${dateTag}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  } finally {
    isExportingExcel = false;
  }
}
