export const metadata = { title: "Joziel · Fuego azul | Tunkay" }

export default async function JozielPowerPage({ searchParams }: { searchParams: Promise<{ modo?: string | string[] }> }) {
  const query = await searchParams
  const projectile = query.modo === "proyectil"
  return <iframe title="Joziel: prueba de fuego azul" src={`/tunkay/joziel-power-demo.html?v=7${projectile ? "&modo=proyectil" : ""}`}
    className="fixed inset-0 h-[100dvh] w-full border-0 bg-black" />
}
