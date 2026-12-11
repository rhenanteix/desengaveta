import Link from "next/link";
import Image from "next/image";
import { instagramUrl } from "@/lib/brands";

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="section-shell footer-top">
        <div>
          <Link href="/" className="brand-lockup">
            <Image src="/brand/mascot.png" alt="" width={48} height={48} />
            <span>
              desengaveta<span className="brand-period">.</span>
            </span>
          </Link>
          <p>
            Compre, venda e troque eletrônicos seminovos e usados com nota fiscal e garantia.
            <br />
            Dê vida ao que está guardado — economia circular, feita no Brasil.
          </p>
          <a
            href={instagramUrl}
            target="_blank"
            rel="noreferrer"
            className="footer-insta"
            aria-label="Instagram da Desengaveta (@desengaveta)"
          >
            ◎ @desengaveta <span aria-hidden="true">↗</span>
          </a>
        </div>
        <nav aria-label="Produto">
          <span>PRODUTO</span>
          <Link href="/#vender">Vender / trocar meu aparelho</Link>
          <Link href="/#comprar">Comprar seminovo</Link>
          <Link href="/simulador">Simulador de cotação</Link>
          <Link href="/#instagram">Instagram</Link>
          <Link href="/login">Acessar a plataforma</Link>
        </nav>
        <nav aria-label="Sobre o Desengaveta">
          <span>VAMOS CONVERSAR</span>
          <Link href="/#interesse-b2b">Seja um parceiro</Link>
          <a href="https://github.com/rhenanteix/desengaveta" target="_blank" rel="noreferrer">
            GitHub ↗
          </a>
          <Link href="/privacidade">Privacidade</Link>
        </nav>
      </div>
      <div className="section-shell footer-bottom">
        <span>Desengaveta / Aferi · Tecnologia para novos ciclos.</span>
        <span>Feito no Brasil. De código aberto. ↗</span>
      </div>
    </footer>
  );
}
