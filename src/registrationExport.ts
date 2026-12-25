type Cell = string | number

const columns = ['রেজিস্ট্রেশন আইডি', 'নাম', 'মোবাইল', 'ব্যাচ', 'রেজিস্ট্রেশনের তারিখ', 'অতিথি', 'সর্বমোট (টাকা)', 'পেমেন্ট স্ট্যাটাস']

function csvCell(value: Cell) {
  if (typeof value === 'number') return String(value)
  // Spreadsheet apps can interpret CSV text as formulas even inside quotes.
  const safe = /^[\s\uFEFF]*[=+\-@＝＋－＠]|^[\t\r\n]/u.test(value) ? `'${value}` : value
  return `"${safe.replaceAll('"', '""')}"`
}

export async function registrationExportBlob(format: 'csv' | 'xlsx', rows: Cell[][], headings = columns) {
  if (format === 'csv') {
    const contents = [headings, ...rows].map(row => row.map(csvCell).join(',')).join('\r\n')
    return new Blob(['\uFEFF', contents, '\r\n'], { type: 'text/csv;charset=utf-8' })
  }
  const { default: writeXlsxFile } = await import('write-excel-file/universal-single-thread')
  const table = [
    headings.map(value => ({ value, type: String, fontWeight: 'bold' as const })),
    ...rows.map(row => row.map(value =>
      typeof value === 'number' ? { value, type: Number } : { value, type: String })),
  ]
  return writeXlsxFile(table).toBlob()
}

export async function exportRegistrationRows(format: 'csv' | 'xlsx', rows: Cell[][], headings = columns, prefix = 'cfhs-registrations') {
  const blob = await registrationExportBlob(format, rows, headings)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${prefix}-${new Date().toISOString().slice(0, 10)}.${format}`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
