"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

// Home usa o footer da landing UX Pilot; demais páginas, o footer do app.
// Os dois footers são renderizados no servidor (o do app lê preços via fs).
export default function FooterSwitch({
  landing,
  app,
}: {
  landing: ReactNode;
  app: ReactNode;
}) {
  const pathname = usePathname();
  return pathname === "/" ? <>{landing}</> : <>{app}</>;
}
