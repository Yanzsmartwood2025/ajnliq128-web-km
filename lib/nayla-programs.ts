/** Nayla's editorial catalogue. Add only approved, locally verified artwork. */
export type NaylaImage = {
  src: string
  alt: string
}

export type NaylaProgram = {
  slug: string
  title: string
  format: string
  schedule: string
  description: string
  /** A new, individually designed program identity (transparent PNG). */
  logo?: NaylaImage
  /** Portrait-format (9:16) artwork with the existing Nayla wordmark and program logo; private draft pending creative review. */
  cover?: NaylaImage
  /** Optional, approved catalogue photographs shown at their native aspect ratio. */
  gallery?: readonly NaylaImage[]
}

/**
 * Artwork naming convention:
 * /assets/characters/nayla/cards/<slug>-cover-v3.webp
 * /assets/characters/nayla/logos/<slug>-logo-v1.png
 * /assets/characters/nayla/gallery/<slug>/<photo-name>.webp
 * Leave cover/gallery unset until the approved files exist.
 */
export const NAYLA_PROGRAMS: readonly NaylaProgram[] = [
  {
    slug: 'naylas-echo',
    logo: { src: '/assets/characters/nayla/logos/naylas-echo-logo-v1.png', alt: 'Nayla\'s Echo' },
    cover: { src: '/assets/characters/nayla/cards/naylas-echo-cover-v3.webp', alt: 'Nayla, con cabello blanco y pupilentes blancos, escribe una carta junto a una ventana bajo la lluvia.' },
    title: "Nayla's Echo",
    format: 'Reflexión',
    schedule: 'Lunes, miércoles y jueves',
    description: 'Historias cotidianas sobre la dignidad, las decisiones, el amor y la esperanza.',
  },
  {
    slug: 'behind-the-melody',
    logo: { src: '/assets/characters/nayla/logos/behind-the-melody-logo-v1.png', alt: 'Behind the Melody' },
    cover: { src: '/assets/characters/nayla/cards/behind-the-melody-cover-v3.webp', alt: 'Nayla, con cabello blanco y pupilentes blancos, trabaja con una consola de sonido y partituras en el estudio.' },
    title: 'Behind the Melody',
    format: 'Análisis musical',
    schedule: 'Martes y viernes',
    description: 'Las emociones de una canción y el papel de la voz, la guitarra y la batería.',
  },
  {
    slug: 'silver-notes',
    logo: { src: '/assets/characters/nayla/logos/silver-notes-logo-v1.png', alt: 'Silver Notes' },
    cover: { src: '/assets/characters/nayla/cards/silver-notes-cover-v3.webp', alt: 'Nayla, con cabello blanco y pupilentes blancos, canta frente a un micrófono con un chaleco negro.' },
    title: 'Silver Notes',
    format: 'Música',
    schedule: 'Todos los días',
    description: 'Un espacio para escuchar y descubrir las composiciones de Nayla.',
  },
  {
    slug: 'white-iris-diary',
    logo: { src: '/assets/characters/nayla/logos/white-iris-diary-logo-v1.png', alt: 'White Iris Diary' },
    gallery: [{ src: '/assets/characters/nayla/gallery/white-iris-diary/quiet-reading.webp', alt: 'Nayla, con cabello platino y la mirada hacia abajo, lee un libro bajo una luz cálida.' }],
    cover: { src: '/assets/characters/nayla/cards/white-iris-diary-cover-v3.webp', alt: 'Nayla, con cabello blanco y pupilentes blancos, contempla fotografías colgadas en un archivo de recuerdos.' },
    title: 'White Iris Diary',
    format: 'Poesía y fotografía',
    schedule: 'Todos los días',
    description: 'Poesía original y fotografías que acompañan las emociones de cada día.',
  },
  {
    slug: 'behind-the-beat',
    logo: { src: '/assets/characters/nayla/logos/behind-the-beat-logo-v1.png', alt: 'Behind the Beat' },
    gallery: [{ src: '/assets/characters/nayla/gallery/behind-the-beat/stage-rehearsal.webp', alt: 'Nayla, con pupilentes blancos y cabello platino, sonríe con baquetas frente a una batería blanca.' }],
    cover: { src: '/assets/characters/nayla/cards/behind-the-beat-cover-v3.webp', alt: 'Nayla, con cabello blanco y pupilentes blancos, toca una batería blanca durante un ensayo.' },
    title: 'Behind the Beat',
    format: 'Especial musical',
    schedule: 'Sábado',
    description: 'Canciones en desarrollo, ensayos y batería desde la perspectiva de Nayla.',
  },
  {
    slug: 'beyond-the-silence',
    logo: { src: '/assets/characters/nayla/logos/beyond-the-silence-logo-v1.png', alt: 'Beyond the Silence' },
    gallery: [{ src: '/assets/characters/nayla/gallery/beyond-the-silence/flowers-after-rain.webp', alt: 'Nayla lleva un ramo de flores en un pasaje iluminado por el día, con pupilentes blancos y cabello platino.' }],
    cover: { src: '/assets/characters/nayla/cards/beyond-the-silence-cover-v3.webp', alt: 'Nayla, con cabello blanco y pupilentes blancos, comparte un té junto a una ventana en una biblioteca.' },
    title: 'Beyond the Silence',
    format: 'Especial de reflexión',
    schedule: 'Domingo',
    description: 'Historias humanas y momentos de gratitud, compañía y esperanza.',
  },
]
