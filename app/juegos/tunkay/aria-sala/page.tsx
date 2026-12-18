import type { Metadata } from 'next'
import { SalaAria } from './sala'

export const metadata: Metadata = {
  title:'Sala de Aria · Fuego',
  description:'Demo de conversación y movimiento en 3D.',
  robots:{index:false,follow:false},
}

export default function SalaAriaPage(){
  return <SalaAria />
}
