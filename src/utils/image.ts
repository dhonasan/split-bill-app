const JPEG_QUALITY = 0.8

export const resizeImage = (file: File, maxWidth: number = 1500): Promise<Blob> => {
  return new Promise((resolve) => {
    const img = new Image()
    const url = URL.createObjectURL(file)

    img.onload = () => {
      URL.revokeObjectURL(url)

      let { width, height } = img

      if (width > maxWidth || height > maxWidth) {
        if (width > height) {
          height = Math.round((height * maxWidth) / width)
          width = maxWidth
        } else {
          width = Math.round((width * maxWidth) / height)
          height = maxWidth
        }
      }

      const canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height

      const ctx = canvas.getContext('2d')
      if (!ctx) {
        resolve(file)
        return
      }

      ctx.drawImage(img, 0, 0, width, height)

      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob)
          } else {
            resolve(file)
          }
        },
        'image/jpeg',
        JPEG_QUALITY
      )
    }

    img.onerror = () => {
      URL.revokeObjectURL(url)
      resolve(file)
    }

    img.src = url
  })
}


export const blobToBase64 = (blob: Blob): Promise<{ base64: string; mimeType: string }> => {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()

    reader.onload = () => {
      if (typeof reader.result !== 'string') {
        reject(new Error('Failed to read image data as a base64 string.'))
        return
      }

      const commaIndex = reader.result.indexOf(',')
      if (commaIndex === -1) {
        reject(new Error('Invalid data URL returned while reading image.'))
        return
      }

      const header = reader.result.slice(0, commaIndex)
      const mimeMatch = header.match(/^data:([^;]+);base64$/i)
      const mimeType = mimeMatch?.[1] || blob.type || 'image/jpeg'
      const base64 = reader.result.slice(commaIndex + 1)

      resolve({ base64, mimeType })
    }

    reader.onerror = () => {
      reject(new Error('Failed to read image file.'))
    }

    reader.readAsDataURL(blob)
  })
}
