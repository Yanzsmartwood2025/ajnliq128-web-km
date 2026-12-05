import type { Metadata } from "next"
import BridgePreview from "./bridge-preview"

export const metadata: Metadata = {
  title: "El Fuego · Puente 3D de prueba",
  description: "Prototipo aislado del puente de Tunkay con geometría y cámara tridimensionales.",
}

export default function TunkayPreviewPage() {
  return <BridgePreview />
}
