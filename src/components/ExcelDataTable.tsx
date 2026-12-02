import React, { useMemo, useState } from "react";
import {
  Search,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  FileSpreadsheet,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  X,
} from "lucide-react";
import { exportToXlsx, type XlsxColumn } from "@/lib/exportXlsx";

export interface ExcelColumnDef<T> {
  id: string;
  header: string;
  align?: "left" | "right" | "center";
  sortValue?: (row: T) => string | number;
  exportValue: (row: T, index: number) => string | number | boolean | null | undefined;
  exportWidth?: number;
  excludeFromExport?: boolean;
  render: (row: T, rowIndex: number) => React.ReactNode;
  headerClassName?: string;
  cellClassName?: string;
}

export interface ExcelFilterDef<T> {
  id: string;
  label: string;
  options: { value: string; label: string }[];
  predicate: (row: T, selectedValue: string) => boolean;
}

interface ExcelDataTableProps<T> {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  rows: T[];
  getRowKey: (row: T) => string;
  columns: ExcelColumnDef<T>[];
  getSearchText: (row: T) => string;
  searchPlaceholder?: string;
  filters?: ExcelFilterDef<T>[];
  exportFilename: string;
  exportSheetName?: string;
  defaultPageSize?: number;
  pageSizeOptions?: number[];
  headerActions?: React.ReactNode;
  emptyMessage?: string;
  className?: string;
  maxBodyHeightClass?: string;
}

type SortDirection = "asc" | "desc" | null;

export default function ExcelDataTable<T>({
  title,
  subtitle,
  rows,
  getRowKey,
  columns,
  getSearchText,
  searchPlaceholder = "Cari data di tabel...",
  filters = [],
  exportFilename,
  exportSheetName = "Data",
  defaultPageSize = 5,
  pageSizeOptions = [5, 10, 25, 0],
  headerActions,
  emptyMessage = "Tidak ada data yang cocok dengan filter atau pencarian.",
  className = "",
  maxBodyHeightClass = "",
}: ExcelDataTableProps<T>) {
  const [searchQuery, setSearchQuery] = useState("");
  const [filterValues, setFilterValues] = useState<Record<string, string>>({});
  const [sortColId, setSortColId] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<SortDirection>(null);
  const [pageSize, setPageSize] = useState<number>(defaultPageSize);
  const [currentPage, setCurrentPage] = useState<number>(1);

  const hasActiveControls =
    searchQuery.trim() !== "" ||
    Object.values(filterValues).some((v) => v && v !== "ALL") ||
    sortColId !== null;

  const filteredAndSortedRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = rows.filter((row) => {
      if (q && !getSearchText(row).toLowerCase().includes(q)) {
        return false;
      }
      for (const f of filters) {
        const selected = filterValues[f.id] || "ALL";
        if (selected !== "ALL" && !f.predicate(row, selected)) {
          return false;
        }
      }
      return true;
    });

    if (!sortColId || !sortDir) return filtered;
    const col = columns.find((c) => c.id === sortColId);
    if (!col?.sortValue) return filtered;

    const getVal = col.sortValue;
    return [...filtered].sort((a, b) => {
      const va = getVal(a);
      const vb = getVal(b);
      let cmp = 0;
      if (typeof va === "number" && typeof vb === "number") {
        cmp = va - vb;
      } else {
        cmp = String(va).localeCompare(String(vb), "id", { numeric: true, sensitivity: "base" });
      }
      return sortDir === "asc" ? cmp : -cmp;
    });
  }, [rows, searchQuery, filterValues, filters, sortColId, sortDir, columns, getSearchText]);

  const effectivePageSize = pageSize === 0 ? Math.max(1, filteredAndSortedRows.length) : pageSize;
  const totalPages = Math.max(1, Math.ceil(filteredAndSortedRows.length / effectivePageSize));
  const safePage = Math.min(currentPage, totalPages);

  const paginatedRows = useMemo(() => {
    if (pageSize === 0) return filteredAndSortedRows;
    const start = (safePage - 1) * effectivePageSize;
    return filteredAndSortedRows.slice(start, start + effectivePageSize);
  }, [filteredAndSortedRows, pageSize, safePage, effectivePageSize]);

  const handleToggleSort = (colId: string) => {
    setCurrentPage(1);
    if (sortColId !== colId) {
      setSortColId(colId);
      setSortDir("asc");
      return;
    }
    if (sortDir === "asc") {
      setSortDir("desc");
    } else {
      setSortColId(null);
      setSortDir(null);
    }
  };

  const handleResetControls = () => {
    setSearchQuery("");
    setFilterValues({});
    setSortColId(null);
    setSortDir(null);
    setCurrentPage(1);
  };

  const handleExportXlsx = () => {
    const exportCols: XlsxColumn<T>[] = [
      {
        header: "No",
        value: (_row, idx) => idx + 1,
        width: 9,
        align: "center",
      },
      ...columns
        .filter((c) => !c.excludeFromExport)
        .map((c) => ({
          header: c.header,
          value: c.exportValue,
          width: c.exportWidth,
          align: "center" as const,
        })),
    ];

    exportToXlsx({
      filename: exportFilename,
      sheetName: exportSheetName,
      columns: exportCols,
      rows: filteredAndSortedRows,
    });
  };

  const startItem = filteredAndSortedRows.length === 0 ? 0 : (safePage - 1) * effectivePageSize + 1;
  const endItem =
    pageSize === 0
      ? filteredAndSortedRows.length
      : Math.min(safePage * effectivePageSize, filteredAndSortedRows.length);

  return (
    <div className={`bg-white border border-slate-200/80 rounded-xl p-5 shadow-xs space-y-3.5 ${className}`}>
      {/* Header Judul + Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-3 border-b border-slate-100">
        <div>
          <h3 className="text-xs font-semibold text-slate-900 tracking-tight">{title}</h3>
          {subtitle && <p className="text-[11px] text-slate-500 mt-0.5">{subtitle}</p>}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {headerActions}
          <button
            type="button"
            onClick={handleExportXlsx}
            disabled={filteredAndSortedRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#104f38] hover:bg-[#0c3c2a] text-white text-[11px] font-semibold shadow-2xs transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
            title={`Export ${filteredAndSortedRows.length} baris ke Microsoft Excel (.xlsx)`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export .xlsx
          </button>
        </div>
      </div>

      {/* Database Toolbar: Search + Filter + Reset + Page Size */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[190px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              placeholder={searchPlaceholder}
              className="w-full pl-8 pr-7 py-1.5 rounded-lg border border-slate-200 bg-slate-50/70 text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-emerald-600 focus:bg-white transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery("");
                  setCurrentPage(1);
                }}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                aria-label="Bersihkan pencarian"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {filters.map((f) => (
            <select
              key={f.id}
              value={filterValues[f.id] || "ALL"}
              onChange={(e) => {
                setFilterValues((prev) => ({ ...prev, [f.id]: e.target.value }));
                setCurrentPage(1);
              }}
              aria-label={f.label}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 focus:outline-none focus:border-emerald-600 cursor-pointer"
            >
              <option value="ALL">{f.label}: Semua</option>
              {f.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          ))}

          {hasActiveControls && (
            <button
              type="button"
              onClick={handleResetControls}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-medium text-slate-600 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              Reset
            </button>
          )}
        </div>

        {/* Rows per page selector */}
        <div className="flex items-center gap-2 text-[11px] text-slate-500 shrink-0">
          <span>Baris:</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            aria-label="Jumlah baris per halaman"
            className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-xs text-slate-700 font-medium focus:outline-none focus:border-emerald-600 cursor-pointer"
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 0 ? "Semua" : opt}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Excel-Style Spreadsheet Grid */}
      <div className={`border border-slate-300/80 rounded-lg overflow-auto bg-white ${maxBodyHeightClass}`}>
        <table className="w-full text-left text-xs border-collapse">
          <thead className="sticky top-0 z-10 bg-slate-100/95 backdrop-blur-xs border-b border-slate-300/90 text-slate-600 select-none">
            <tr>
              <th className="w-10 px-2.5 py-2 text-center font-mono text-[11px] font-semibold text-slate-500 border-r border-slate-200 bg-slate-100">
                #
              </th>
              {columns.map((col, idx) => {
                const isSortable = Boolean(col.sortValue);
                const isSorted = sortColId === col.id;
                const alignClass =
                  col.align === "right"
                    ? "justify-end text-right"
                    : col.align === "center"
                    ? "justify-center text-center"
                    : "justify-between text-left";

                return (
                  <th
                    key={col.id}
                    className={`px-3 py-2 font-semibold text-[11px] uppercase tracking-wider text-slate-600 whitespace-nowrap ${
                      idx < columns.length - 1 ? "border-r border-slate-200" : ""
                    } ${col.headerClassName ?? ""}`}
                  >
                    {isSortable ? (
                      <button
                        type="button"
                        onClick={() => handleToggleSort(col.id)}
                        className={`w-full inline-flex items-center gap-1.5 hover:text-slate-900 cursor-pointer transition-colors ${alignClass}`}
                        title={`Urutkan berdasarkan ${col.header}`}
                      >
                        <span>{col.header}</span>
                        {isSorted && sortDir === "asc" ? (
                          <ArrowUp className="w-3.5 h-3.5 text-[#104f38] shrink-0" />
                        ) : isSorted && sortDir === "desc" ? (
                          <ArrowDown className="w-3.5 h-3.5 text-[#104f38] shrink-0" />
                        ) : (
                          <ArrowUpDown className="w-3 h-3 text-slate-400 shrink-0" />
                        )}
                      </button>
                    ) : (
                      <div className={`flex items-center ${alignClass}`}>{col.header}</div>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200/80">
            {paginatedRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length + 1} className="py-10 px-4 text-center text-xs text-slate-400">
                  {emptyMessage}
                </td>
              </tr>
            ) : (
              paginatedRows.map((row, idx) => {
                const absoluteIndex = (safePage - 1) * (pageSize === 0 ? 0 : effectivePageSize) + idx;
                return (
                  <tr
                    key={getRowKey(row)}
                    className="even:bg-slate-50/55 hover:bg-emerald-50/40 transition-colors"
                  >
                    <td className="px-2.5 py-2 text-center font-mono text-[11px] text-slate-400 border-r border-slate-200 bg-slate-50/60 tabular-nums">
                      {absoluteIndex + 1}
                    </td>
                    {columns.map((col, cIdx) => (
                      <td
                        key={col.id}
                        className={`px-3 py-2 align-middle ${
                          cIdx < columns.length - 1 ? "border-r border-slate-200/80" : ""
                        } ${
                          col.align === "right"
                            ? "text-right"
                            : col.align === "center"
                            ? "text-center"
                            : "text-left"
                        } ${col.cellClassName ?? ""}`}
                      >
                        {col.render(row, absoluteIndex)}
                      </td>
                    ))}
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Database Footer & Pagination */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pt-1 text-[11px] text-slate-500">
        <div className="tabular-nums">
          Menampilkan <strong className="font-semibold text-slate-800">{startItem}–{endItem}</strong> dari{" "}
          <strong className="font-semibold text-slate-800">{filteredAndSortedRows.length}</strong> rekaman
          {filteredAndSortedRows.length !== rows.length && (
            <span className="text-slate-400"> (disaring dari {rows.length} total)</span>
          )}
        </div>

        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="px-2.5 py-1 font-mono text-[11px] text-slate-700 tabular-nums">
              Hal {safePage} / {totalPages}
            </span>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-600 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
