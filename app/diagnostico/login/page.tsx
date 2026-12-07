import FormIngreso from "./FormIngreso";

export default async function PaginaLogin({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  return (
    <main className="dg-wrap" style={{ maxWidth: 420, paddingTop: 64 }}>
      <div className="dg-card">
        <h1 className="dg-h1">Ingresar</h1>
        <p className="dg-sub">Panel comercial del diagnóstico formativo.</p>
        <FormIngreso from={from ?? ""} />
      </div>
    </main>
  );
}
