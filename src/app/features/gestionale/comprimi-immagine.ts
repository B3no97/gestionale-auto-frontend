/**
 * Riduce una foto prima del caricamento: lato lungo massimo 1600 px, JPEG.
 * Se la riduzione non è possibile o non fa risparmiare spazio, restituisce il file originale.
 */
export async function comprimiImmagine(file: File, latoMassimo = 1600, qualita = 0.82): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scala = Math.min(1, latoMassimo / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scala);
    canvas.height = Math.round(bitmap.height * scala);

    const ctx = canvas.getContext('2d');
    if (!ctx) return file;
    ctx.fillStyle = '#fff'; // il JPEG non ha trasparenza
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    const blob = await new Promise<Blob | null>(ok => canvas.toBlob(ok, 'image/jpeg', qualita));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.[^.]*$/, '') + '.jpg', { type: 'image/jpeg' });
  } catch {
    return file;
  }
}
