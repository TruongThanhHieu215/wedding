function download(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const csvCell = (v: unknown) => {
  const s = v == null ? '' : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function exportCsv<T>(filename: string, rows: T[], columns: { header: string; value: (row: T) => unknown }[]) {
  const lines = [columns.map((c) => csvCell(c.header)).join(','), ...rows.map((r) => columns.map((c) => csvCell(c.value(r))).join(','))];
  // BOM so Excel opens UTF-8 Vietnamese correctly.
  download(filename, '﻿' + lines.join('\n'), 'text/csv;charset=utf-8');
}

export function exportJson(filename: string, data: unknown) {
  download(filename, JSON.stringify(data, null, 2), 'application/json');
}

export const stamp = () => new Date().toISOString().slice(0, 10);
