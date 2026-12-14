/**
 * Safe CSV for downloads. A cell that starts with = + - @ (or a tab or return)
 * could run as a formula when opened in Excel, so it is prefixed with a quote.
 */
export function csvCell(value: string): string {
  const v = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(v) || v !== value ? `"${v.replace(/"/g, '""')}"` : v;
}

/** Save text as a file on the user's device. Nothing leaves the browser. */
export function downloadText(
  fileName: string,
  text: string,
  type = "text/csv;charset=utf-8",
) {
  // A byte-order mark so Excel reads Hindi names correctly.
  const blob = new Blob(["﻿", text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
