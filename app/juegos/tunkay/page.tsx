import { TunkayTournamentFrame } from './tournament-frame'

export default async function TunkayPage({ searchParams }: { searchParams: Promise<{ demostracion?: string | string[]; combate?: string | string[] }> }) {
  const query = await searchParams
  const preset = query.demostracion === "joziel-aria" ? "&demostracion=joziel-aria" : ""
  const duel = query.combate === "lore-nayla" || query.combate === "joziel-aria" ? `&combate=${query.combate}` : ""
  return <TunkayTournamentFrame src={`/tunkay/index.html?v=flama-20261212-r2${preset}${duel}`} />
}
