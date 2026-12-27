import { entryAvatar, entryPassFields, entryPassTitle, isEntryPortrait } from './entryPass'
import type { EntryPass } from './entryPass'

type ShirtSize = 'S' | 'M' | 'L' | 'XL' | 'XXL' | 'XXXL'

export interface RegistrationCard {
  id: string
  fullName: string
  maskedMobile: string
  email: string
  category: string
  batch?: string
  shirt?: ShirtSize
  guests: { name: string; relationship: string; shirt?: ShirtSize; verificationReference?: string }[]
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

const downloadDate = new Intl.DateTimeFormat('bn-BD', {
  dateStyle: 'long', timeStyle: 'medium', timeZone: 'Asia/Dhaka',
})

export function formatCardDownloadTime(value: Date) {
  return downloadDate.format(value)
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
  card: EntryPass,
  qr: readonly (readonly boolean[])[],
  downloadedAt?: Date,
): Promise<Blob> {
  const sample = 'চর ফকিরা উচ্চ বিদ্যালয় রজতজয়ন্তী রেজিস্ট্রেশন'
  const portrait = new Image()
  portrait.src = isEntryPortrait(card.portrait) ? card.portrait : entryAvatar
  const logo = new Image()
  logo.src = '/jubilee-logo.png'
  const [fonts] = await Promise.all([
    Promise.all([document.fonts.load(font(34), sample), document.fonts.load(font(34, 700), sample)]),
    logo.decode(),
    portrait.decode().catch(async () => { portrait.src = entryAvatar; await portrait.decode() }),
  ])
  if (fonts.some(faces => faces.length === 0)) throw new Error('Bengali card font unavailable')

  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')
  const fields = entryPassFields(card)
  if (downloadedAt) fields.push(['ডাউনলোডের সময়', formatCardDownloadTime(downloadedAt)])
  ctx.font = font(32)
  const valueX = 402
  const rows = fields.map(([label, value]) => ({ label, lines: wrap(ctx, value, width - inset - valueX) }))
  const rowsHeight = rows.reduce((height, row) => height + row.lines.length * 44 + 22, 0)
  const contact = wrap(ctx, 'প্রবেশের সময় QR কোডটি দেখান।', width - inset * 2)
  canvas.width = width
  canvas.height = 1200 + rowsHeight + contact.length * 44
  ctx.textBaseline = 'top'
  ctx.fillStyle = '#f8f6f8'
  ctx.fillRect(0, 0, width, canvas.height)
  const header = ctx.createLinearGradient(0, 0, width, 272)
  header.addColorStop(0, card.guestNumber ? '#0d3d31' : '#2e0e2a')
  header.addColorStop(1, card.guestNumber ? '#186653' : '#693060')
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
  ctx.fillText(entryPassTitle(card), inset, 192)

  const portraitRadius = 82
  const portraitY = 383
  ctx.save()
  ctx.beginPath()
  ctx.arc(width / 2, portraitY, portraitRadius, 0, 2 * Math.PI)
  ctx.clip()
  ctx.drawImage(portrait, width / 2 - portraitRadius, portraitY - portraitRadius, portraitRadius * 2, portraitRadius * 2)
  ctx.restore()
  ctx.beginPath()
  ctx.arc(width / 2, portraitY, portraitRadius + 3, 0, 2 * Math.PI)
  ctx.strokeStyle = '#ad84a6'
  ctx.stroke()
  let y = 521
  for (const [index, { label, lines }] of rows.entries()) {
    const rowHeight = lines.length * 44 + 22
    if (index === 0 || index % 2 === 0) {
      ctx.fillStyle = index === 0 ? '#eee1ed' : '#ffffff'
      ctx.beginPath()
      ctx.roundRect(inset - 15, y - 6, width - 2 * inset + 30, rowHeight, 8)
      ctx.fill()
    }
    ctx.fillStyle = '#46143f'
    ctx.font = font(30, 700)
    ctx.fillText(label, inset, y)
    ctx.fillStyle = '#291e29'
    ctx.font = font(32)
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
  if (blob.type !== 'image/jpeg' || !/^CFHS-SJ27-\d{6,}(?:-guest-\d{1,2})?$/.test(id)) {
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
