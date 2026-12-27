export async function registrationPortrait(file: File) {
  if (file.size > 5 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('৫ এমবির মধ্যে JPG, PNG বা WebP ছবি বেছে নিন।')
  }
  const image = await createImageBitmap(file)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 320
    const context = canvas.getContext('2d')
    if (!context) throw new Error()
    const size = Math.min(image.width, image.height)
    context.fillStyle = '#fff'
    context.fillRect(0, 0, 320, 320)
    context.drawImage(image, (image.width - size) / 2, (image.height - size) / 2, size, size, 0, 0, 320, 320)
    return canvas.toDataURL('image/jpeg', .8)
  } finally { image.close() }
}
