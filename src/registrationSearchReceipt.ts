export async function downloadRegistrationSearchReceipt(reference: string, phone: string) {
  const logo = new Image()
  logo.src = '/jubilee-logo.png'
  await Promise.all([logo.decode(), document.fonts.ready])

  const canvas = document.createElement('canvas')
  canvas.width = 900
  canvas.height = 510
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas unavailable')

  ctx.fillStyle = '#f8f6f8'
  ctx.fillRect(0, 0, 900, 510)
  ctx.fillStyle = '#46143f'
  ctx.fillRect(0, 0, 900, 179)
  ctx.drawImage(logo, 732, 31, 112, 112)
  ctx.fillStyle = '#fff'
  ctx.font = '700 40px "Hind Siliguri", sans-serif'
  ctx.fillText('রেজিস্ট্রেশন অনুসন্ধানের সারাংশ', 50, 81)
  ctx.font = '400 27px "Hind Siliguri", sans-serif'
  ctx.fillText('চর ফকিরা উচ্চ বিদ্যালয় · রজতজয়ন্তী ২০২৭', 50, 130)

  ctx.fillStyle = '#46143f'
  ctx.font = '700 28px "Hind Siliguri", sans-serif'
  ctx.fillText('রেজিস্ট্রেশন রেফারেন্স', 50, 239)
  ctx.fillText('মোবাইল নম্বর', 50, 349)
  ctx.fillStyle = '#0d5835'
  ctx.font = '700 39px "Hind Siliguri", sans-serif'
  ctx.fillText(reference, 50, 293)
  ctx.fillText(phone, 50, 404)
  ctx.fillStyle = '#62405b'
  ctx.font = '400 23px "Hind Siliguri", sans-serif'
  ctx.fillText('প্রবেশের জন্য ব্যক্তিগত QR কার্ড ব্যবহার করুন।', 50, 468)

  const link = document.createElement('a')
  link.href = canvas.toDataURL('image/jpeg', .94)
  link.download = 'jubilee-registration-summary.jpg'
  document.body.append(link)
  link.click()
  link.remove()
}
