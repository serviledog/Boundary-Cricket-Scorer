import qrcode from "qrcode-generator";
/** Four white modules around every edge provide the scanner's quiet zone. */
export function qrPath(value: string) {
  const qr = qrcode(0, "M");
  qr.addData(value, "Byte");
  qr.make();
  const size = qr.getModuleCount();
  const cells: string[] = [];
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (qr.isDark(y, x)) cells.push(`M${x + 4} ${y + 4}h1v1h-1z`);
  return { size: size + 8, path: cells.join("") };
}
export function parentMatchLink(
  site: string,
  record: { id: string; shortCode?: string },
) {
  const base = site.replace(/\/$/, "");
  return record.shortCode
    ? `${base}/m/${record.shortCode}`
    : `${base}/?match=${encodeURIComponent(record.id)}`;
}
