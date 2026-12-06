import { TunkayTournamentFrame } from './tournament-frame'

export default async function TunkayPage({ searchParams }: { searchParams: Promise<{ demostracion?: string | string[] }> }) {
  const query = await searchParams
  const preset = query.demostracion === "joziel-aria" ? "&demostracion=joziel-aria" : ""
  return <TunkayTournamentFrame src={`/tunkay/index.html?v=beat-entry-black-1${preset}`} />
}
