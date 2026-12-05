import type { Metadata } from "next"
import ArenaStageHost from "./stage-host"

export const metadata: Metadata = {
  title: "Fondo 3D de Tunkay",
  robots: { index: false, follow: false },
}

export default function TunkayArenaHostPage() {
  return <ArenaStageHost />
}
