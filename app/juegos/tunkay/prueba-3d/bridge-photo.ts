import * as T from "three"

export function sourceImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = reject
    image.src = url
  })
}

function canvasTexture(w: number, h: number, paint: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement("canvas")
  c.width = w
  c.height = h
  const g = c.getContext("2d")
  if (!g) return null
  g.imageSmoothingQuality = "high"
  paint(g)
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

/** The original atlas is 1160×653. These rects intentionally omit ropes from wood and sky. */
export function deckPhoto(image: HTMLImageElement) {
  return canvasTexture(64, 128, g => {
    // Rectify the source plank's corner quad into a straight strip of real grain.
    for (let y = 0; y < 128; y++) {
      const t = (y + .5) / 128
      const left = 462 + (447 - 462) * t
      const right = 473 + (464 - 473) * t
      g.drawImage(image, left, 375 + 37*t, right-left, 1, 0, y, 64, 1)
    }
  })
}

export function postPhoto(image: HTMLImageElement) {
  return canvasTexture(64, 128, g => {
    g.drawImage(image, 174, 266, 17, 31, 0, 0, 64, 128)
  })
}

export function ropePhoto(image: HTMLImageElement, masked: boolean) {
  return canvasTexture(128, 32, g => {
    // Horizontal thread from the middle rail, not the translucent edge matte.
    g.fillStyle = "#8d795b"
    g.fillRect(0, 0, 128, 32)
    g.drawImage(image, 576, masked ? 363 : 364, 54, 3, 0, 0, 66, 32)
    g.save()
    g.translate(128, 0)
    g.scale(-1, 1)
    g.drawImage(image, 576, masked ? 363 : 364, 54, 3, 0, 0, 66, 32)
    g.restore()
  })
}

export function cliffPhoto(image: HTMLImageElement) {
  return canvasTexture(128, 128, g => {
    g.drawImage(image, 1047, 417, 55, 116, 0, 0, 128, 128)
  })
}

export function ravinePhoto(image: HTMLImageElement, high: boolean, realMountains?:HTMLImageElement|null) {
  return canvasTexture(1024, 384, g => {
    if (high) {
      // The untouched upper crop retains the original moon, cloud and mountains; no photographed bridges.
      g.drawImage(image, 245, 0, 710, 240, 0, 0, 1024, 384)
      if(realMountains){
        const m=document.createElement("canvas")
        m.width=740;m.height=180
        const p=m.getContext("2d")
        if(p){
          const w=realMountains.naturalWidth,h=realMountains.naturalHeight
          p.filter="saturate(.48) brightness(.70)"
          p.drawImage(realMountains,w*.05,h*.545,w*.90,h*.40,0,0,m.width,m.height)
          p.filter="none"
          p.globalCompositeOperation="destination-in"
          const v=p.createLinearGradient(0,0,0,m.height)
          v.addColorStop(0,"transparent");v.addColorStop(.19,"white");v.addColorStop(.69,"white");v.addColorStop(1,"transparent")
          p.fillStyle=v;p.fillRect(0,0,m.width,m.height)
          const u=p.createLinearGradient(0,0,m.width,0)
          u.addColorStop(0,"transparent");u.addColorStop(.14,"white");u.addColorStop(.87,"white");u.addColorStop(1,"transparent")
          p.fillStyle=u;p.fillRect(0,0,m.width,m.height)
          g.save();g.globalAlpha=.68;g.drawImage(m,110,109);g.restore()
        }
      }
    } else {
      // Omits the photographed deck completely. Replace the small baked waterfall with adjacent
      // forest in a soft patch; the animated mesh will supply the independent falling water.
      g.drawImage(image, 315, 449, 544, 204, 0, 0, 1024, 384)
      const patch = document.createElement("canvas")
      patch.width = 116
      patch.height = 240
      const p = patch.getContext("2d")
      if (p) {
        p.drawImage(image, 462, 451, 63, 128, 0, 0, patch.width, patch.height)
        p.globalCompositeOperation = "destination-in"
        const edge = p.createRadialGradient(56, 104, 12, 56, 106, 60)
        edge.addColorStop(0, "white")
        edge.addColorStop(.63, "white")
        edge.addColorStop(1, "transparent")
        p.save()
        p.translate(0, -109)
        p.scale(1, 2.05)
        p.fillStyle = edge
        p.fillRect(0, 0, 116, 240)
        p.restore()
        g.drawImage(patch, 175, 6)
      }
    }
    g.globalCompositeOperation = "destination-in"
    const blend = g.createLinearGradient(0, 0, 0, 384)
    blend.addColorStop(0, high ? "white" : "transparent")
    if (!high) blend.addColorStop(.22, "white")
    blend.addColorStop(high ? .64 : .90, "white")
    blend.addColorStop(1, "transparent")
    g.fillStyle = blend
    g.fillRect(0, 0, 1024, 384)
    const sides = g.createLinearGradient(0, 0, 1024, 0)
    sides.addColorStop(0, "transparent")
    sides.addColorStop(.052, "white")
    sides.addColorStop(.948, "white")
    sides.addColorStop(1, "transparent")
    g.fillStyle = sides
    g.fillRect(0, 0, 1024, 384)
  })
}
