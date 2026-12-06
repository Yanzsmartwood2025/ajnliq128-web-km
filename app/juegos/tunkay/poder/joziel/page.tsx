export const metadata = { title: "Joziel · Fuego azul | Tunkay" }

export default async function JozielPowerPage({ searchParams }: { searchParams: Promise<{ modo?: string | string[]; lado?: string | string[] }> }) {
  const query = await searchParams
  const modo = typeof query.modo === "string" && ["proyectil", "impulso", "gancho", "patada", "recepcion"].includes(query.modo) ? query.modo : ""
  const lado = modo === "gancho" && query.lado === "derecha" ? "&lado=derecha" : ""
  return <iframe title="Joziel: prueba de fuego azul" src={`/tunkay/joziel-power-demo.html?v=joziel-voz-1${modo ? `&modo=${modo}` : ""}${lado}`}
    className="fixed inset-0 h-[100dvh] w-full border-0 bg-black" />
}
