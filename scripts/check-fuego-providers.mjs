import { pathToFileURL } from 'node:url';

async function readMetadata(fetcher, url, headers) {
  try {
    const res = await fetcher(url, {
      method: 'GET', headers, redirect: 'error', signal: AbortSignal.timeout(8_000),
    });
    if (!res.ok) {
      await res.body?.cancel();
      const state = ({401: 'authentication-failed', 403: 'forbidden-or-restricted', 404: 'not-found', 429: 'rate-or-quota-limit'})[res.status] ?? 'provider-http-error';
      return { state, http: res.status };
    }
    try { return { state: 'metadata-ok', data: await res.json() }; }
    catch { return { state: 'invalid-metadata', http: res.status }; }
  } catch {
    return { state: 'unreachable-or-timeout' };
  }
}

export async function checkFuegoProviders(env = process.env, fetcher = globalThis.fetch) {
  const toStatus = ({data, ...status}) => status;
  const keyFor = (value) => typeof value === 'string' && /^[\x21-\x7E]{8,512}$/.test(value.trim()) ? value.trim() : null;
  const gemini = async () => {
    const key = keyFor(env.FUEGO_GEMINI_KEY);
    if (!key) return { state: 'no-usable-local-key' };
    const res = await readMetadata(fetcher, 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', { 'x-goog-api-key': key });
    if (res.state !== 'metadata-ok') return toStatus(res);
    return Array.isArray(res.data?.models) ? {state: 'metadata-ok', modelsReturned: res.data.models.length} : {state:'invalid-metadata'};
  };
  const deepgram = async (slot) => {
    const key = keyFor(env['FUEGO_DEEPGRAM_KEY_' + slot]);
    if (!key) return { state: 'no-usable-local-key' };
    const res = await readMetadata(fetcher, 'https://api.deepgram.com/v1/projects', { Authorization: 'Token ' + key });
    if (res.state !== 'metadata-ok') return toStatus(res);
    const projects = res.data?.projects;
    if (!Array.isArray(projects)) return {state:'invalid-metadata'};
    if (!projects.length) return {state:'metadata-ok-no-project'};
    const selected = env['FUEGO_DEEPGRAM_PROJECT_' + slot]?.trim();
    if (!selected && projects.length !== 1) return {state:'metadata-ok-project-required'};
    const project = selected ? projects.find(p => p?.project_id === selected) : projects[0];
    const id = project?.project_id;
    if (typeof id !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(id)) return {state:'metadata-ok-project-not-confirmed'};
    const models = await readMetadata(fetcher, 'https://api.deepgram.com/v1/projects/' + id + '/models', { Authorization: 'Token ' + key });
    if (models.state !== 'metadata-ok') return {state:'metadata-ok', models: toStatus(models)};
    if (!Array.isArray(models.data?.stt) && !Array.isArray(models.data?.tts)) return {state:'metadata-ok', models:{state:'invalid-metadata'}};
    const tts = Array.isArray(models.data.tts) ? models.data.tts : [];
    const stt = Array.isArray(models.data.stt) ? models.data.stt : [];
    const voice = env['FUEGO_DEEPGRAM_VOICE_' + slot]?.trim();
    return {state:'metadata-ok', models:{state:'metadata-ok', ttsCount:tts.length, sttCount:stt.length,
      ...(voice ? { selectedVoiceListed: tts.some(m => m?.canonical_name === voice) } : {})}};
  };
  const [g, a, b] = await Promise.all([gemini(), deepgram(1), deepgram(2)]);
  return {gemini:g, deepgram1:a, deepgram2:b, testedSynthesis:false, testedTranscription:false, testedGeneration:false, testedBilling:false};
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  console.log(JSON.stringify(await checkFuegoProviders(), null, 2));
}
