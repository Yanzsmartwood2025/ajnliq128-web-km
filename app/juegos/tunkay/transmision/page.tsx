import type { Metadata } from "next"

export const metadata: Metadata = {
  title: "EL FUEGO · La Flama Blanca",
  description: "Vista previa de la transmisión vertical de Tunkay.",
}

export default function TunkayBroadcastPage() {
  return (
    <iframe
      className="fixed inset-0 h-[100dvh] w-full border-0 bg-black"
      src="/tunkay/broadcast/index.html"
      title="EL FUEGO · Vista previa de transmisión vertical"
      allow="fullscreen" allowFullScreen
    />
  )
}
