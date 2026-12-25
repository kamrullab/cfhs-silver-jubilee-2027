type ShirtSize = 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'XXXL'

export interface RegistrationCard {
  id: string
  fullName: string
  maskedMobile: string
  email: string
  category: string
  batch?: string
  shirt?: ShirtSize
  guests: { name: string; relationship: string; shirt?: ShirtSize }[]
  registrationFee: number
  guestFee: number
  shirtFee: number
  contributions: number
  total: number
  paymentMethod: string
  paymentStatus: 'submitted' | 'unverified' | 'verified' | 'rejected'
  registeredAt: Date
  committeeContact: string
}

const currency = new Intl.NumberFormat('bn-BD', { style: 'currency', currency: 'BDT' })
const date = new Intl.DateTimeFormat('bn-BD', {
  dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Dhaka',
})
const status = {
  submitted: 'পেমেন্টের তথ্য জমা হয়েছে',
  unverified: 'লেনদেন যাচাই বাকি',
  verified: 'পেমেন্ট যাচাই হয়েছে',
  rejected: 'পেমেন্টে সমস্যা পাওয়া গেছে',
}
const width = 1080
const inset = 86
const font = (size: number, weight = 400) => `${weight} ${size}px "Hind Siliguri", sans-serif`

function wrap(ctx: CanvasRenderingContext2D, value: string, limit: number): string[] {
  const segments = new Intl.Segmenter('bn', { granularity: 'grapheme' })
  const lines: string[] = []
  for (const paragraph of value.split(/\r?\n/)) {
    let line = ''
    for (const word of paragraph.trim().split(/\s+/)) {
      const combined = line ? `${line} ${word}` : word
      if (ctx.measureText(combined).width <= limit) {
        line = combined
        continue
      }
      if (line) lines.push(line)
      line = ''
      for (const { segment } of segments.segment(word)) {
        if (line && ctx.measureText(line + segment).width > limit) {
          lines.push(line)
          line = ''
        }
        line += segment
      }
    }
    lines.push(line)
  }
  return lines
}

function drawQr(ctx: CanvasRenderingContext2D, matrix: readonly (readonly boolean[])[], y: number) {
  const modules = matrix.length
  if (modules < 21 || modules > 177 || (modules - 21) % 4 !== 0
    || matrix.some(row => row.length !== modules)) throw new Error('Invalid QR matrix')
  const quiet = 4
  const scale = Math.floor(352 / (modules + quiet * 2))
  const side = (modules + quiet * 2) * scale
  const x = Math.floor((width - side) / 2)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(x, y, side, side)
  ctx.fillStyle = '#111111'
  matrix.forEach((row, rowIndex) => row.forEach((dark, columnIndex) => {
    if (dark) ctx.fillRect(x + (columnIndex + quiet) * scale, y + (rowIndex + quiet) * scale, scale, scale)
  }))
  return side
}

export async function renderRegistrationCard(
  card: RegistrationCard,
  qr: readonly (readonly boolean[])[],
): Promise<Blob> {
  const sample = 'চর ফকিরা উচ্চ বিদ্যালয় রজতজয়ন্তী রেজিস্ট্রেশন'
  const fonts = await Promise.all([document.fonts.load(font(34), sample), document.fonts.load(font(34, 700), sample)])
  if (fonts.some(faces => faces.length === 0)) throw new Error('Bengali card font unavailable')

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  const money = (minor: number) => currency.format(minor / 100)
  const fields: [string, string][] = [
    ['রেজিস্ট্রেশন আইডি', card.id],
    ['নাম', card.fullName],
    ['মোবাইল', card.maskedMobile],
    ['ইমেইল', card.email],
    ['রেজিস্ট্রেশনের ধরন', card.category],
    ...(card.batch ? [['ব্যাচ', card.batch] as [string, string]] : []),
    ['নিজের টি-শার্ট', card.shirt ?? 'নেই'],
    ['অতিথি সংখ্যা', card.guests.length.toLocaleString('bn-BD')],
    ...card.guests.map((guest, index): [string, string] => [
      `অতিথি ${(index + 1).toLocaleString('bn-BD')}`,
      `${guest.name} · ${guest.relationship} · টি-শার্ট: ${guest.shirt ?? 'নেই'}`,
    ]),
    ['নিজের রেজিস্ট্রেশন ফি', money(card.registrationFee)],
    ['অতিথি ফি', money(card.guestFee)],
    ['টি-শার্ট ফি', money(card.shirtFee)],
    ['অতিরিক্ত অবদান', money(card.contributions)],
    ['সর্বমোট', money(card.total)],
    ['পেমেন্ট মাধ্যম', card.paymentMethod],
    ['পেমেন্ট স্ট্যাটাস', status[card.paymentStatus]],
    ['রেজিস্ট্রেশনের তারিখ', date.format(card.registeredAt)],
  ]

  ctx.font = font(32)
  const valueX = 402
  const rows = fields.map(([label, value]) => ({ label, lines: wrap(ctx, value, width - inset - valueX) }))
  const rowsHeight = rows.reduce((height, row) => height + row.lines.length * 44 + 22, 0)
  const contact = wrap(ctx, card.committeeContact, width - inset * 2)
  canvas.width = width
  canvas.height = 920 + rowsHeight + contact.length * 44
  ctx.textBaseline = 'top'
  ctx.fillStyle = '#faf7ee'
  ctx.fillRect(0, 0, width, canvas.height)
  ctx.fillStyle = '#10362a'
  ctx.fillRect(0, 0, width, 346)
  ctx.strokeStyle = '#bb944a'
  ctx.lineWidth = 3
  ctx.strokeRect(27, 27, width - 54, canvas.height - 54)

  ctx.fillStyle = '#f2d898'
  ctx.font = font(36, 700)
  ctx.fillText('চর ফকিরা উচ্চ বিদ্যালয়', inset, 79)
  ctx.fillStyle = '#fff9e9'
  ctx.font = font(63, 700)
  ctx.fillText('রজতজয়ন্তী ২০২৭', inset, 137)
  ctx.font = font(34)
  ctx.fillText('রেজিস্ট্রেশন কার্ড', inset, 245)

  let y = 389
  for (const { label, lines } of rows) {
    ctx.fillStyle = '#16382c'
    ctx.font = font(30, 700)
    ctx.fillText(label, inset, y)
    ctx.font = font(32)
    lines.forEach((line, index) => ctx.fillText(line, valueX, y + index * 44))
    y += lines.length * 44 + 22
  }

  y += 12
  y += drawQr(ctx, qr, y) + 22
  ctx.fillStyle = '#16382c'
  ctx.textAlign = 'center'
  ctx.font = font(32, 700)
  ctx.fillText('২৫ বছরের স্মৃতি, একসাথে আগামীর পথে।', width / 2, y)
  y += 52
  ctx.font = font(32)
  contact.forEach((line, index) => ctx.fillText(line, width / 2, y + index * 44))

  return new Promise((resolve, reject) => {
    canvas.toBlob(blob => {
      if (blob?.type === 'image/jpeg') resolve(blob)
      else reject(new Error('JPEG export failed'))
    }, 'image/jpeg', .94)
  })
}

export function downloadRegistrationCard(blob: Blob, id: string) {
  if (blob.type !== 'image/jpeg' || !/^CFHS-SJ27-\d{6,}$/.test(id)) {
    throw new Error('Invalid registration card')
  }
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${id}.jpg`
  document.body.append(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
}
