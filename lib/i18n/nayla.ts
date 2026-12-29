import type { MessageKey } from './index'
export const naylaProgramLabels: Readonly<Record<string, { format: MessageKey; schedule: MessageKey }>> = {
  'naylas-echo': { format: 'reflection', schedule: 'monWedThu' },
  'behind-the-melody': { format: 'musicAnalysis', schedule: 'tueFri' },
  'silver-notes': { format: 'music', schedule: 'daily' },
  'white-iris-diary': { format: 'poetryPhoto', schedule: 'daily' },
  'behind-the-beat': { format: 'musicSpecial', schedule: 'saturday' },
  'beyond-the-silence': { format: 'reflectionSpecial', schedule: 'sunday' },
}
