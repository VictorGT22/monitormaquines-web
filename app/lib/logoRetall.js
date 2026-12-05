// Els logos porten marges molt diferents (blanc o transparent): es retallen perquè, dins d'una mateixa
// caixa, tots es vegin de la mateixa mida.

const ALFA_MINIM = 10;
const BLANC_MINIM = 245;

/**
 * Requadre del dibuix en uns píxels RGBA. El fons és el transparent i, si la cantonada és blanca opaca,
 * també el blanc (un logo blanc sobre transparent no es retalla per error).
 * @returns {{x:number,y:number,w:number,h:number}|null}  null si no hi ha res a dibuixar
 */
export function limitsDibuix(pixels, ample, alt) {
  const esBlanc = (i) => pixels[i] >= BLANC_MINIM && pixels[i + 1] >= BLANC_MINIM && pixels[i + 2] >= BLANC_MINIM;
  const fonsBlanc = pixels[3] >= ALFA_MINIM && esBlanc(0);
  let x0 = ample; let y0 = alt; let x1 = -1; let y1 = -1;
  for (let y = 0; y < alt; y += 1) {
    for (let x = 0; x < ample; x += 1) {
      const i = (y * ample + x) * 4;
      if (pixels[i + 3] < ALFA_MINIM || (fonsBlanc && esBlanc(i))) continue;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
  }
  return x1 < 0 ? null : { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Data URL sense marges. Si no es pot processar, torna l'original (el logo es veu igualment). */
export async function retallaLogo(dataUrl) {
  try {
    const imatge = new Image();
    imatge.src = dataUrl;
    await imatge.decode();
    const llenc = document.createElement('canvas');
    llenc.width = imatge.naturalWidth;
    llenc.height = imatge.naturalHeight;
    const ctx = llenc.getContext('2d');
    ctx.drawImage(imatge, 0, 0);
    const r = limitsDibuix(ctx.getImageData(0, 0, llenc.width, llenc.height).data, llenc.width, llenc.height);
    if (!r || (r.w === llenc.width && r.h === llenc.height)) return dataUrl;
    const retall = document.createElement('canvas');
    retall.width = r.w;
    retall.height = r.h;
    retall.getContext('2d').drawImage(llenc, r.x, r.y, r.w, r.h, 0, 0, r.w, r.h);
    return retall.toDataURL('image/png');
  } catch (e) {
    return dataUrl;
  }
}
