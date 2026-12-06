export default async function TunkayPage({ searchParams }: { searchParams: Promise<{ demostracion?: string | string[] }> }) {
  const query = await searchParams
  const preset = query.demostracion === "joziel-aria" ? "&demostracion=joziel-aria" : ""
  return <iframe title="Tunkay · La Flama Blanca" src={`/tunkay/index.html?v=tunkay-name-size-1${preset}`}
    className="fixed inset-0 h-[100dvh] w-full border-0 bg-black" allow="fullscreen" />
}
