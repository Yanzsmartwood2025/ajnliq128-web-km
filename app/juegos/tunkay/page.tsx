import { TunkayTournamentFrame } from './tournament-frame'

export default async function TunkayPage({ searchParams }: { searchParams: Promise<{ demostracion?: string | string[]; combate?: string | string[] }> }) {
  const query = await searchParams
  const preset = query.demostracion === "joziel-aria" ? "&demostracion=joziel-aria" : ""
  const duel = query.combate === "lore-nayla" ? "&combate=lore-nayla" : ""
  return <TunkayTournamentFrame src={`/tunkay/index.html?v=tunkay-impactos-victorias-1${preset}${duel}`} />
}
