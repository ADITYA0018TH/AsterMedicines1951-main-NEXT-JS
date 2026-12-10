import XLSX from "xlsx-js-style";

/**
 * "Party Orders" sheet in the same layout as the Aster Party Orders Google Sheet:
 * one row per product, one quantity column per party, TOTAL, then
 * Stock In Hand (left blank to fill in) and Stock Remaining = TOTAL - Stock In Hand.
 */

export interface MatrixOrder {
    partyName: string;
    status: string;
    items: Array<{ rawName: string; productId?: string; productName?: string; qty: number }>;
}

export interface MatrixProduct {
    id: string;
    name: string;
}

export interface PartyMatrix {
    parties: string[];
    rows: Array<{ name: string; qty: number[]; total: number; unmatched: boolean }>;
}

export function buildPartyMatrix(orders: MatrixOrder[], products: MatrixProduct[]): PartyMatrix {
    const active = orders.filter((o) => o.status !== "Rejected");

    const parties: string[] = [];
    const partyIndex = new Map<string, number>();
    for (const o of active) {
        const key = o.partyName.trim();
        if (!partyIndex.has(key)) {
            partyIndex.set(key, parties.length);
            parties.push(key);
        }
    }

    const rows: PartyMatrix["rows"] = products.map((p) => ({
        name: p.name,
        qty: parties.map(() => 0),
        total: 0,
        unmatched: false,
    }));
    const rowByProduct = new Map(products.map((p, i) => [p.id, i]));
    const rowByRawName = new Map<string, number>();

    for (const o of active) {
        const col = partyIndex.get(o.partyName.trim())!;
        for (const item of o.items) {
            if (!item.qty) continue;
            let r = item.productId !== undefined ? rowByProduct.get(item.productId) : undefined;
            if (r === undefined) {
                // Product not in the list (unmatched or deleted): its own row, grouped by name.
                const name = item.productName || item.rawName;
                const key = name.trim().toLowerCase();
                r = rowByRawName.get(key);
                if (r === undefined) {
                    r = rows.length;
                    rowByRawName.set(key, r);
                    rows.push({ name, qty: parties.map(() => 0), total: 0, unmatched: !item.productId });
                }
            }
            rows[r].qty[col] += item.qty;
            rows[r].total += item.qty;
        }
    }

    return { parties, rows };
}

// Party header colours, cycling like the Google Sheet.
const PARTY_FILLS = ["C00000", "FFFF00", "00B050", "7030A0", "ED7D31", "5B2C6F", "0070C0", "C55A11", "375623", "833C0B"];
const DARK_TEXT_FILLS = new Set(["FFFF00"]);
const HEADER_BLUE = "1F4E79";
const thin = { style: "thin", color: { rgb: "BFBFBF" } };
const border = { top: thin, bottom: thin, left: thin, right: thin };
const NUM_FMT = "#,##0";

type Cell = XLSX.CellObject & { s?: Record<string, unknown> };

export function buildPartyMatrixSheet(matrix: PartyMatrix, dateLabel: string): XLSX.WorkSheet {
    const ws: XLSX.WorkSheet = {};
    const nParty = matrix.parties.length;
    const colTotal = 2 + nParty;
    const colStock = colTotal + 1;
    const colRemaining = colTotal + 2;
    const addr = (r: number, c: number) => XLSX.utils.encode_cell({ r, c });
    const letter = (c: number) => XLSX.utils.encode_col(c);
    const set = (r: number, c: number, cell: Cell) => {
        ws[addr(r, c)] = cell;
    };
    const headerStyle = (fill: string, dark = false) => ({
        font: { bold: true, color: { rgb: dark ? "000000" : "FFFFFF" } },
        fill: { fgColor: { rgb: fill } },
        alignment: { horizontal: "center", vertical: "center", wrapText: true },
        border,
    });

    // Row 1: party names (coloured) and the date over the stock columns.
    set(0, 0, { t: "s", v: "", s: { border } });
    set(0, 1, { t: "s", v: "", s: { border } });
    matrix.parties.forEach((name, i) => {
        const fill = PARTY_FILLS[i % PARTY_FILLS.length];
        set(0, 2 + i, { t: "s", v: `${name} Order`, s: headerStyle(fill, DARK_TEXT_FILLS.has(fill)) });
    });
    set(0, colTotal, { t: "s", v: "", s: { border } });
    set(0, colStock, { t: "s", v: dateLabel, s: headerStyle(HEADER_BLUE) });
    set(0, colRemaining, { t: "s", v: "", s: headerStyle(HEADER_BLUE) });

    // Row 2: column headings.
    const headings = ["S.No.", "Item Description", ...matrix.parties.map((p) => `${p} (Qty)`), "TOTAL", "Stock In Hand", "Stock Remaining"];
    headings.forEach((h, c) => set(1, c, { t: "s", v: h, s: headerStyle(HEADER_BLUE) }));

    // Product rows.
    matrix.rows.forEach((row, i) => {
        const r = 2 + i;
        const excelRow = r + 1;
        const body = { border, alignment: { vertical: "center" } };
        const num = { ...body, numFmt: NUM_FMT, alignment: { horizontal: "center", vertical: "center" } };
        set(r, 0, { t: "n", v: i + 1, s: { ...num } });
        set(r, 1, {
            t: "s",
            v: row.unmatched ? `${row.name} (not in product list)` : row.name,
            s: { ...body, font: { bold: true, color: row.unmatched ? { rgb: "C00000" } : undefined } },
        });
        row.qty.forEach((q, p) => set(r, 2 + p, { t: "n", v: q, s: num }));
        set(r, colTotal, {
            t: "n",
            v: row.total,
            f: nParty > 0 ? `SUM(${letter(2)}${excelRow}:${letter(1 + nParty)}${excelRow})` : undefined,
            s: { ...num, font: { bold: true }, alignment: { horizontal: "right", vertical: "center" } },
        });
        set(r, colStock, { t: "s", v: "", s: { ...num, fill: { fgColor: { rgb: "EAF1FB" } } } });
        set(r, colRemaining, {
            t: "n",
            v: row.total,
            // N() treats the blank Stock In Hand cell as 0 instead of #VALUE!
            f: `${letter(colTotal)}${excelRow}-N(${letter(colStock)}${excelRow})`,
            s: { ...num, alignment: { horizontal: "right", vertical: "center" } },
        });
    });

    ws["!ref"] = XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: 1 + matrix.rows.length, c: colRemaining } });
    ws["!cols"] = [{ wch: 7 }, { wch: 42 }, ...matrix.parties.map((p) => ({ wch: Math.max(20, p.length + 8) })), { wch: 12 }, { wch: 15 }, { wch: 16 }];
    ws["!rows"] = [{ hpt: 32 }, { hpt: 30 }];
    return ws;
}

/**
 * xlsx-js-style can't write frozen panes, so add them to the finished file:
 * freezes columns A-B (S.No., Item Description) and the two header rows of the first sheet.
 */
export function writeWorkbookWithFrozenFirstSheet(wb: XLSX.WorkBook): Uint8Array {
    const data = new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
    const cfb = XLSX.CFB.read(data, { type: "array" });
    const entry = XLSX.CFB.find(cfb, "/xl/worksheets/sheet1.xml");
    if (!entry?.content) return data;
    const xml = new TextDecoder().decode(entry.content as Uint8Array);
    const pane =
        '<sheetView workbookViewId="0"><pane xSplit="2" ySplit="2" topLeftCell="C3" activePane="bottomRight" state="frozen"/>' +
        '<selection pane="topRight"/><selection pane="bottomLeft"/><selection pane="bottomRight" activeCell="C3" sqref="C3"/></sheetView>';
    const patched = xml.replace(/<sheetView workbookViewId="0"\s*\/>/, pane);
    if (patched === xml) return data;
    entry.content = new TextEncoder().encode(patched);
    entry.size = (entry.content as Uint8Array).length;
    return new Uint8Array(XLSX.CFB.write(cfb, { fileType: "zip", type: "array" }) as ArrayBuffer);
}
