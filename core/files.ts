import type { Kind, Person } from './model'

// All strings in the PDF are ASCII, so offsets equal encoded byte lengths.
function pdf(p: Person, purpose: string) {
  const content =
    'BT /F1 24 Tf 60 720 Td (Fablefill - TEST ONLY - ' +
    purpose +
    ') Tj 0 -45 Td /F1 14 Tf (' +
    p.name.replace(/[^a-zA-Z -]/g, '') +
    ') Tj 0 -30 Td (Synthetic upload for QA only) Tj 0 -24 Td (Sample ' +
    crypto.randomUUID() +
    ') Tj ET\n'
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream',
  ]
  let data = '%PDF-1.4\n',
    xref = 'xref\n0 6\n0000000000 65535 f \n'
  objects.forEach((body, i) => {
    xref += String(data.length).padStart(10, '0') + ' 00000 n \n'
    data += i + 1 + ' 0 obj\n' + body + '\nendobj\n'
  })
  return new File(
    [data + xref + 'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + data.length + '\n%%EOF\n'],
    purpose + '.pdf',
    { type: 'application/pdf' },
  )
}
export async function sampleFile(input: HTMLInputElement, kind: Kind, p: Person, size: number) {
  const descriptor = (input.name + ' ' + input.labels?.[0]?.textContent).toLowerCase()
  const purpose = /firm|employer/.test(descriptor)
    ? 'employer-letter'
    : /address|residence/.test(descriptor)
      ? 'address-sample'
      : 'sample'
  const side = /back|reverse/.test(descriptor) ? 'back' : /front/.test(descriptor) ? 'front' : ''
  const types = input.accept
    .toLowerCase()
    .split(',')
    .map((t) => t.trim())
  const any = types.includes('') || types.includes('*/*')
  if (kind === 'pdf')
    return any || types.some((t) => ['application/pdf', '.pdf'].includes(t)) ? pdf(p, purpose) : null
  const png = any || types.some((t) => ['.png', 'image/png', 'image/*'].includes(t))
  if (!png && !types.some((t) => ['image/jpeg', '.jpg', '.jpeg'].includes(t))) return null
  const canvas = new OffscreenCanvas(size, size)
  const ctx = canvas.getContext('2d')!
  const hue = parseInt(p.id.slice(0, 3), 16) % 360
  ctx.fillStyle = 'hsl(' + hue + ' 60% 38%)'
  ctx.fillRect(0, 0, size, size)
  ctx.fillStyle = 'white'
  ctx.font = 'bold ' + size * 0.38 + 'px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(p.first[0] + p.last[0], size / 2, size * 0.52)
  if (side) {
    ctx.font = 'bold ' + size * 0.062 + 'px sans-serif'
    ctx.fillText('SAMPLE ONLY · ' + side.toUpperCase(), size / 2, size * 0.84)
  }
  const type = png ? 'image/png' : 'image/jpeg'
  const blob = await canvas.convertToBlob({ type, quality: 0.86 })
  return new File([blob], (side ? 'sample-' + side : 'avatar') + (png ? '.png' : '.jpg'), { type })
}
