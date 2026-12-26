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
  paymentAutoApproved?: boolean
  registeredAt: Date
  committeeContact: string
}

const currency = new Intl.NumberFormat('bn-BD', { style: 'currency', currency: 'BDT', minimumFractionDigits: 0 })
const date = new Intl.DateTimeFormat('bn-BD', {
  dateStyle: 'long', timeStyle: 'short', timeZone: 'Asia/Dhaka',
})
const downloadDate = new Intl.DateTimeFormat('bn-BD', {
  dateStyle: 'long', timeStyle: 'medium', timeZone: 'Asia/Dhaka',
})

export function formatCardDownloadTime(value: Date) {
  return downloadDate.format(value)
}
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
  const scale = Math.floor(500 / (modules + quiet * 2))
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
  downloadedAt?: Date,
): Promise<Blob> {
  const sample = 'চর ফকিরা উচ্চ বিদ্যালয় রজতজয়ন্তী রেজিস্ট্রেশন'
  const logo = new Image()
  logo.src = '/jubilee-logo.png'
  const [fonts] = await Promise.all([
    Promise.all([document.fonts.load(font(34), sample), document.fonts.load(font(34, 700), sample)]),
    logo.decode(),
  ])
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
      [guest.name, guest.relationship, `টি-শার্ট: ${guest.shirt ?? 'নেই'}`].filter(Boolean).join(' · '),
    ]),
    ['নিজের রেজিস্ট্রেশন ফি', money(card.registrationFee)],
    ...(card.guestFee ? [['অতিথি ফি', money(card.guestFee)] as [string, string]] : []),
    ...(card.shirtFee ? [['টি-শার্ট ফি', money(card.shirtFee)] as [string, string]] : []),
    ...(card.contributions ? [['অতিরিক্ত অবদান', money(card.contributions)] as [string, string]] : []),
    ['সর্বমোট', money(card.total)],
    ['পেমেন্ট মাধ্যম', card.paymentMethod],
    ['পেমেন্ট স্ট্যাটাস', card.paymentAutoApproved ? 'স্বয়ংক্রিয়ভাবে অনুমোদিত' : status[card.paymentStatus]],
    ['রেজিস্ট্রেশনের সময়', date.format(card.registeredAt)],
    ...(downloadedAt ? [['ডাউনলোডের সময়', formatCardDownloadTime(downloadedAt)] as [string, string]] : []),
  ]

  ctx.font = font(32)
  const valueX = 402
  const rows = fields.map(([label, value]) => ({ label, lines: wrap(ctx, value, width - inset - valueX) }))
  const rowsHeight = rows.reduce((height, row) => height + row.lines.length * 44 + 22, 0)
  const contact = wrap(ctx, card.committeeContact, width - inset * 2)
  canvas.width = width
  canvas.height = 994 + rowsHeight + contact.length * 44
  ctx.textBaseline = 'top'
  ctx.fillStyle = '#f8f6f8'
  ctx.fillRect(0, 0, width, canvas.height)
  const header = ctx.createLinearGradient(0, 0, width, 272)
  header.addColorStop(0, '#2e0e2a')
  header.addColorStop(1, '#693060')
  ctx.fillStyle = header
  ctx.fillRect(0, 0, width, 272)
  ctx.fillStyle = '#b32635'
  ctx.fillRect(0, 272, width, 6)
  ctx.strokeStyle = '#ad84a6'
  ctx.lineWidth = 3
  ctx.strokeRect(27, 27, width - 54, canvas.height - 54)

  const logoWidth = 150
  const logoHeight = logoWidth * logo.naturalHeight / logo.naturalWidth
  const logoX = width - inset - logoWidth
  const logoY = (272 - logoHeight) / 2
  ctx.drawImage(logo, logoX, logoY, logoWidth, logoHeight)

  ctx.fillStyle = '#eed6ec'
  ctx.font = font(36, 700)
  ctx.fillText('চর ফকিরা উচ্চ বিদ্যালয়', inset, 49)
  ctx.fillStyle = '#ffffff'
  ctx.font = font(63, 700)
  ctx.fillText('রজতজয়ন্তী ২০২৭', inset, 100)
  ctx.font = font(34)
  ctx.fillText('রেজিস্ট্রেশন কার্ড', inset, 192)

  let y = 315
  for (const [index, { label, lines }] of rows.entries()) {
    const rowHeight = lines.length * 44 + 22
    if (label === 'সর্বমোট' || index === 0 || index % 2 === 0) {
      ctx.fillStyle = label === 'সর্বমোট' ? '#e3f1e7' : index === 0 ? '#eee1ed' : '#ffffff'
      ctx.beginPath()
      ctx.roundRect(inset - 15, y - 6, width - 2 * inset + 30, rowHeight, 8)
      ctx.fill()
    }
    ctx.fillStyle = '#46143f'
    ctx.font = font(30, 700)
    ctx.fillText(label, inset, y)
    ctx.fillStyle = label === 'সর্বমোট' ? '#0d5835' : '#291e29'
    ctx.font = font(32, label === 'সর্বমোট' ? 700 : 400)
    lines.forEach((line, index) => ctx.fillText(line, valueX, y + index * 44))
    y += rowHeight
  }

  y += 12
  y += drawQr(ctx, qr, y) + 22
  ctx.fillStyle = '#46143f'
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
