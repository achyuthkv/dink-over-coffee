// Podium photos for the Wall of Fame (bucket made in migration 0012).

export const FAME_BUCKET = 'fame-photos'

// Public link for a stored photo. Built by hand (not via the client) so it
// can be used anywhere without a Supabase import.
export function famePhotoUrl(path) {
  if (!path) return null
  const base = import.meta.env.VITE_SUPABASE_URL
  return `${base}/storage/v1/object/public/${FAME_BUCKET}/${path.split('/').map(encodeURIComponent).join('/')}`
}

// Shrinks a phone photo to at most `max` px on its long edge and re-encodes
// it as JPEG. Drawing through a canvas also drops EXIF (location included).
// Browsers apply the EXIF rotation when they decode, so the result is upright.
export function shrinkPhoto(file, max = 1600, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight))
      const w = Math.round(img.naturalWidth * s)
      const h = Math.round(img.naturalHeight * s)
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      canvas.getContext('2d').drawImage(img, 0, 0, w, h)
      URL.revokeObjectURL(url)
      canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not read that photo.'))), 'image/jpeg', quality)
    }
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read that photo. Try a JPEG or PNG.')) }
    img.src = url
  })
}
