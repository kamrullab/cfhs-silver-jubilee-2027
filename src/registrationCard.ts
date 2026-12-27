import { entryAvatar, entryPassCategory, entryPassPalette, entryPassTitle, isEntryPortrait } from './entryPass'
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
  const colors = entryPassPalette(card)
  const center = width / 2
  const portraitY = 310
  const portraitRadius = 88
  ctx.font = font(58, 700)
  const names = wrap(ctx, card.fullName, width - inset * 2)
  ctx.font = font(33)
  const categories = wrap(ctx, entryPassCategory(card), width - inset * 2)
  const categoryY = 421 + names.length * 68
  const codeY = categoryY + categories.length * 44 + 22
  const qrY = codeY + 135
  const qrSize = 500
  const noteY = qrY + qrSize + 34
  canvas.width = width
  canvas.height = noteY + (downloadedAt ? 155 : 104)
  ctx.textBaseline = 'top'

  ctx.fillStyle = '#fbf9fc'
  ctx.fillRect(0, 0, width, canvas.height)
  const header = ctx.createLinearGradient(0, 0, width, 295)
  header.addColorStop(0, colors.dark)
  header.addColorStop(1, colors.accent)
  ctx.fillStyle = header
  ctx.fillRect(0, 0, width, 295)
  ctx.fillStyle = '#d9b889'
  ctx.fillRect(0, 295, width, 5)
  ctx.strokeStyle = colors.soft
  ctx.lineWidth = 2
  ctx.strokeRect(26, 26, width - 52, canvas.height - 52)

  ctx.drawImage(logo, width - inset - 125, 54, 125, 125 * logo.naturalHeight / logo.naturalWidth)
  ctx.fillStyle = '#efdfec'
  ctx.font = font(32, 700)
  ctx.fillText('চর ফকিরা উচ্চ বিদ্যালয়', inset, 55)
  ctx.fillStyle = '#fff'
  ctx.font = font(61, 700)
  ctx.fillText('রজতজয়ন্তী ২০২৭', inset, 100)
  ctx.font = font(32, 700)
  ctx.fillText(entryPassTitle(card), inset, 180)

  ctx.fillStyle = '#fff'
  ctx.beginPath()
  ctx.arc(center, portraitY, portraitRadius + 8, 0, Math.PI * 2)
  ctx.fill()
  ctx.save()
  ctx.beginPath()
  ctx.arc(center, portraitY, portraitRadius, 0, Math.PI * 2)
  ctx.clip()
  ctx.drawImage(portrait, center - portraitRadius, portraitY - portraitRadius, portraitRadius * 2, portraitRadius * 2)
  ctx.restore()

  ctx.textAlign = 'center'
  ctx.fillStyle = colors.dark
  ctx.font = font(58, 700)
  names.forEach((line, index) => ctx.fillText(line, center, 421 + index * 68))
  ctx.fillStyle = colors.accent
  ctx.font = font(33)
  categories.forEach((line, index) => ctx.fillText(line, center, categoryY + index * 44))

  ctx.font = font(36, 700)
  const codeWidth = ctx.measureText(card.id).width + 86
  ctx.fillStyle = colors.soft
  ctx.beginPath()
  ctx.roundRect(center - codeWidth / 2, codeY, codeWidth, 74, 37)
  ctx.fill()
  ctx.fillStyle = colors.dark
  ctx.fillText(card.id, center, codeY + 15)

  ctx.fillStyle = '#fff'
  ctx.strokeStyle = colors.soft
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.roundRect(center - 275, qrY - 20, 550, qrSize + 36, 30)
  ctx.fill()
  ctx.stroke()
  drawQr(ctx, qr, qrY)
  ctx.fillStyle = colors.dark
  ctx.font = font(32, 700)
  ctx.fillText('প্রবেশের সময় QR কোডটি দেখান', center, noteY)
  if (downloadedAt) {
    ctx.fillStyle = colors.accent
    ctx.font = font(27)
    ctx.fillText('ডাউনলোডের সময় ' + formatCardDownloadTime(downloadedAt), center, noteY + 53)
  }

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
