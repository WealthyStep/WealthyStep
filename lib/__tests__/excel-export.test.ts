// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach } from "vitest";
import { Workbook } from "@cj-tech-master/excelts";
import { exportRecordToExcel, exportListToExcel } from "@/lib/admin-excel-export";

describe("Admin Excel Export (ExcelJS) Regression Suite", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    if (typeof URL.createObjectURL !== "function") {
      Object.defineProperty(URL, "createObjectURL", {
        writable: true,
        value: vi.fn(() => "blob:mock-xlsx-url"),
      });
    } else {
      vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:mock-xlsx-url");
    }
    if (typeof URL.revokeObjectURL !== "function") {
      Object.defineProperty(URL, "revokeObjectURL", {
        writable: true,
        value: vi.fn(),
      });
    } else {
      vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
    }
  });

  it("should generate a valid multi-sheet .xlsx buffer for exportRecordToExcel", async () => {
    const createObjectUrlSpy = vi.spyOn(URL, "createObjectURL");
    const clickSpy = vi.fn();
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      const el = origCreateElement(tagName);
      if (tagName === "a") {
        el.click = clickSpy;
      }
      return el;
    });

    await exportRecordToExcel({
      fileNamePrefix: "Life_Proposal",
      clientName: "Test Client",
      reportTitle: "Life Insurance Proposal",
      sections: [
        {
          title: "1. Insured Person Details",
          fields: [
            { label: "Full Name", value: "Test Client" },
            { label: "PAN Number", value: "ABCDE1234F" },
          ],
        },
      ],
      extraSheets: [
        {
          sheetName: "Uploaded Documents",
          headers: ["Category", "File Name"],
          rows: [["PAN", "pan.pdf"]],
        },
      ],
      rawRecord: { id: "rec-1", extra_custom_field: "preserved" },
    });

    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);

    const blob = createObjectUrlSpy.mock.calls[0][0] as Blob;
    expect(blob).toBeInstanceOf(Blob);
    const arrayBuf = await blob.arrayBuffer();
    const bytes = new Uint8Array(arrayBuf);
    // XLSX is a ZIP archive starting with 'PK' (0x50, 0x4B)
    expect(bytes[0]).toBe(0x50);
    expect(bytes[1]).toBe(0x4b);

    // Parse back using ExcelJS to verify structure and preserved fields
    const parsedWorkbook = new Workbook();
    await parsedWorkbook.xlsx.load(arrayBuf);
    const mainSheet = parsedWorkbook.getWorksheet("Client Details");
    const docsSheet = parsedWorkbook.getWorksheet("Uploaded Documents");
    expect(mainSheet).toBeDefined();
    expect(docsSheet).toBeDefined();
    expect(mainSheet?.getCell("A1").value).toContain("Life Insurance Proposal");
    expect(docsSheet?.getRow(2).values).toContain("pan.pdf");
  });

  it("should generate a valid .xlsx buffer for exportListToExcel", async () => {
    const createObjectUrlSpy = vi.spyOn(URL, "createObjectURL");
    const clickSpy = vi.fn();
    const origCreateElement = document.createElement.bind(document);
    vi.spyOn(document, "createElement").mockImplementation((tagName: string) => {
      const el = origCreateElement(tagName);
      if (tagName === "a") {
        el.click = clickSpy;
      }
      return el;
    });

    await exportListToExcel({
      fileNamePrefix: "Proposals_List",
      sheetName: "Proposals",
      headers: ["ID", "Name", "Status", "Notes"],
      rows: [["1", "Investor One", "In Progress", "=CMD|' /C calc'!A0"]],
    });

    expect(createObjectUrlSpy).toHaveBeenCalledTimes(1);
    expect(clickSpy).toHaveBeenCalledTimes(1);
    const blob = createObjectUrlSpy.mock.calls[0][0] as Blob;
    const arrayBuf = await blob.arrayBuffer();
    const parsedWorkbook = new Workbook();
    await parsedWorkbook.xlsx.load(arrayBuf);
    const sheet = parsedWorkbook.getWorksheet("Proposals");
    expect(sheet).toBeDefined();
    expect(sheet?.getRow(2).values).toContain("Investor One");
    expect(sheet?.getRow(2).getCell(4).value).toBe("'=CMD|' /C calc'!A0");
  });
});
