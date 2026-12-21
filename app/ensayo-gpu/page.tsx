import Link from "next/link"
import { notFound } from "next/navigation"

export const dynamic = "force-dynamic"
export const metadata = { title: "Ensayo de concierto | AJNLIQ128", robots: { index: false, follow: false } }

const desktop = "https://escritorio.ajnliq128.com"
const storage = "https://bodega.ajnliq128.com"
type Service = "desktop" | "storage"
type Check = { label: string; note: string }

function classify(service: Service, response: Response, url: string): Check {
  if ([301, 302, 303, 307, 308].includes(response.status)) {
    const location = response.headers.get("location")
    const destination = location ? new URL(location, url) : null
    if (destination?.protocol === "https:" && destination.hostname.endsWith(".cloudflareaccess.com")) {
      return { label: "Cloudflare solicita iniciar sesión", note: "La protección está activa. La respuesta del servidor de origen aún no se pudo comprobar." }
    }
    return { label: "Redirección recibida", note: "No se confirmó el acceso privado ni se siguió la redirección." }
  }
  if (response.status === 401 || response.status === 403) {
    return { label: "Acceso privado requerido", note: "La sesión del ensayo no está autorizada para esta comprobación." }
  }
  if (service === "desktop" && response.status === 204 && response.headers.get("x-ajn-desktop-gateway") === "ready") {
    return { label: "Puerta del escritorio habilitada", note: "Esto no certifica una máquina GPU, video remoto ni una grabación de OBS." }
  }
  if (service === "desktop" && response.status === 503) {
    return { label: "Escritorio no disponible (HTTP 503)", note: "Antes de alquilar, comprueba en Oracle si el servicio sigue en espera." }
  }
  if (response.ok) {
    return { label: "El servicio respondió", note: service === "desktop" ? "No se confirmó que la puerta del escritorio esté lista." : "No se ha probado escribir o recuperar una grabación." }
  }
  return { label: `El servicio respondió HTTP ${response.status}`, note: "No se verificó una sesión de trabajo." }
}

async function inspect(service: Service, url: string): Promise<Check> {
  try {
    const response = await fetch(url, {
      method: "HEAD",
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    })
    return classify(service, response, url)
  } catch {
    return { label: "No se pudo comprobar la conexión", note: "La comprobación agotó el tiempo o recibió una respuesta inesperada." }
  }
}

export default async function ConcertRehearsalPreview() {
  if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "codex/ajnl-concert-preview") notFound()
  const [desktopStatus, storageStatus] = await Promise.all([
    inspect("desktop", `${desktop}/desktop/healthz`),
    inspect("storage", `${storage}/`),
  ])
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-6 py-10">
      <h1 className="text-3xl font-bold">Ensayo de concierto</h1>
      <p>Vista previa de diagnóstico. No inicia máquinas, no alquila GPU y no sube archivos.</p>
      <section aria-labelledby="desktop-status">
        <h2 id="desktop-status" className="text-xl font-semibold">Escritorio del concierto</h2>
        <p>{desktopStatus.label}</p>
        <p>{desktopStatus.note}</p>
      </section>
      <section aria-labelledby="storage-status">
        <h2 id="storage-status" className="text-xl font-semibold">Bodega privada</h2>
        <p>{storageStatus.label}</p>
        <p>{storageStatus.note}</p>
        <a className="underline" href={storage} target="_blank" rel="noreferrer">Abrir la Bodega</a>
      </section>
      <section aria-labelledby="pilot-status">
        <h2 id="pilot-status" className="text-xl font-semibold">Prueba real pendiente</h2>
        <p>Para dar listo el ensayo faltan un escritorio GPU autorizado, OBS con video y audio vertical, una grabación recuperable de la Bodega y la confirmación de que la máquina se destruyó.</p>
      </section>
      <Link className="underline" href="/">Volver a AJNLIQ128</Link>
    </main>
  )
}
