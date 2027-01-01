// Os dois canais oficiais de consulta de IMEI, com tutorial curto.
// Não existe API pública: Anatel tem captcha e o Celular Seguro exige
// login gov.br — por isso o cliente confere ele mesmo, de graça.
export default function OfficialChannels({
  officialLinks,
}: {
  officialLinks: { anatel: string; celularSeguro: string };
}) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <section className="card" aria-label="Anatel Celular Legal">
        <h3 className="font-bold">1. Anatel — Celular Legal</h3>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
          Mostra se o IMEI tem restrição de uso, se o aparelho é homologado e se está
          impedido de funcionar nas operadoras.
        </p>
        <a
          className="btn-outline mt-3 px-4 py-2 text-sm"
          href={officialLinks.anatel}
          target="_blank"
          rel="noreferrer"
        >
          Consultar na Anatel
        </a>
      </section>
      <section className="card" aria-label="Celular Seguro BNCR">
        <h3 className="font-bold">2. Celular Seguro / BNCR (MJSP)</h3>
        <p className="mt-1 text-sm text-stone-600 dark:text-stone-300">
          Base nacional de celulares com restrição por roubo, furto ou extravio. Entre com{" "}
          <strong>gov.br</strong> e use a opção <strong>“Celulares com Restrição”</strong>.
        </p>
        <a
          className="btn-outline mt-3 px-4 py-2 text-sm"
          href={officialLinks.celularSeguro}
          target="_blank"
          rel="noreferrer"
        >
          Consultar no Celular Seguro
        </a>
      </section>
    </div>
  );
}
