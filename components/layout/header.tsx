'use client';

import { usePathname } from 'next/navigation';

const pages: Record<string, string> = {
  '/': 'Dashboard', '/calendar': 'Calendário', '/strategy': 'Estratégia',
  '/plano-de-acao': 'Plano de Ação',
  '/editor': 'Editor', '/articles': 'Artigos', '/settings': 'Configurações',
  '/guide': 'Guia', '/profile': 'Perfil',
};

export default function Header() {
  const pathname = usePathname();
  const title = pages[pathname] || Object.entries(pages).find(([p]) => p !== '/' && pathname.startsWith(p))?.[1] || '';

  return (
    <div className="px-6 pt-6 pb-2">
      <h1 className="text-lg font-bold text-foreground">{title}</h1>
    </div>
  );
}
