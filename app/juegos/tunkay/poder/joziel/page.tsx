export const metadata = { title: "Joziel · Fuego azul | Tunkay" }

export default async function JozielPowerPage({ searchParams }: { searchParams: Promise<{ modo?: string | string[] }> }) {
  const query = await searchParams
  const modo = typeof query.modo === "string" && ["proyectil", "impulso", "gancho", "patada"].includes(query.modo) ? query.modo : ""
  return <iframe title="Joziel: prueba de fuego azul" src={`/tunkay/joziel-power-demo.html?v=8${modo ? `&modo=${modo}` : ""}`}
    className="fixed inset-0 h-[100dvh] w-full border-0 bg-black" />
}
