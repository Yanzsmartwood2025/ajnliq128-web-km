import Link from "next/link"
import { notFound } from "next/navigation"

export const dynamic = "force-dynamic"
export const metadata = { title: "Ensayo de concierto | AJNLIQ128", robots: { index: false, follow: false } }

const desktop = "https://escritorio.ajnliq128.com"
const storage = "https://bodega.ajnliq128.com"

async function inspect(url: string) {
  try {
    const response = await fetch(url, {
      method: "HEAD",
      redirect: "manual",
      cache: "no-store",
      signal: AbortSignal.timeout(4500),
    })
    if ([301, 302, 303, 307, 308].includes(response.status)) {
      const location = response.headers.get("location")
      const host = location ? new URL(location, url).hostname : ""
      if (host.endsWith(".cloudflareaccess.com")) return "Cloudflare solicita iniciar sesión"
      return "Redirección recibida; aún no se confirmó el acceso privado"
    }
    if (response.status === 401 || response.status === 403) return "Acceso privado requerido"
    if (response.ok) return "El servicio respondió; no se ha probado una sesión"
    return `El servicio respondió HTTP ${response.status}`
  } catch {
    return "No se pudo comprobar la conexión"
  }
}

export default async function ConcertRehearsalPreview() {
  if (process.env.VERCEL_ENV !== "preview" || process.env.VERCEL_GIT_COMMIT_REF !== "codex/ajnl-concert-preview") notFound()
  const [desktopStatus, storageStatus] = await Promise.all([
    inspect(`${desktop}/desktop/healthz`),
    inspect(`${storage}/`),
  ])
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-6 py-10">
      <h1 className="text-3xl font-bold">Ensayo de concierto</h1>
      <p>Vista previa de diagnóstico. No inicia máquinas, no alquila GPU y no sube archivos.</p>
      <section aria-labelledby="desktop-status">
        <h2 id="desktop-status" className="text-xl font-semibold">Escritorio del concierto</h2>
        <p>{desktopStatus}</p>
        <p>La conexión del navegador y OBS se comprueba después, con una sesión autorizada.</p>
      </section>
      <section aria-labelledby="storage-status">
        <h2 id="storage-status" className="text-xl font-semibold">Bodega privada</h2>
        <p>{storageStatus}</p>
        <a className="underline" href={storage} target="_blank" rel="noreferrer">Abrir la Bodega</a>
      </section>
      <Link className="underline" href="/">Volver a AJNLIQ128</Link>
    </main>
  )
}
