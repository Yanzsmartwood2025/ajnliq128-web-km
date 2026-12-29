import './starlight-responsive.css'
import { StarlightBook } from '@/components/starlight-book'

export const metadata = {
  title: 'Starlight Log | ARIA',
  description: 'A digital poetry book by ARIA.',
}

export default function StarlightLogPage() {
  return <StarlightBook />
}
