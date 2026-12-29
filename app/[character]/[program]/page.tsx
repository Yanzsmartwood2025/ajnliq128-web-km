import Link from 'next/link'
import { T } from '@/components/i18n-provider'
import { notFound } from 'next/navigation'
import { characterLabels, isKnownProgram, isProgramEnabled, programLabels } from '@/lib/module-flags'

export default async function ProgramPage({ params }: { params: Promise<{ character: string; program: string }> }) {
  const { character, program } = await params
  if (character !== 'aria' && character !== 'joziel') notFound()
  const module = character
  if (!isKnownProgram(module, program)) notFound()
  const title = programLabels[program] ?? program.replace(/-/g, ' ')
  const enabled = isProgramEnabled(module, program)

  return <main className="program-page">
    <Link href={`/${module}`} className="program-page-back">← <T id="backTo" values={{name: characterLabels[module]}} /></Link>
    <section className="program-placeholder" aria-live="polite">
      <p className="program-placeholder-kicker">{characterLabels[module]} / <T id="module" /></p>
      <h1>{title}</h1>
      {enabled ? <><p><T id="thisModule" values={{name: title}} /></p><span className="program-placeholder-note"><T id="frequencyPreparing" /></span></> : <><p className="program-unavailable"><T id="temporarilyUnavailable" /></p><span className="program-placeholder-note"><T id="modulePaused" /></span></>}
    </section>
  </main>
}
