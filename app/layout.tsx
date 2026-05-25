import type { Metadata } from 'next';
import { DM_Sans, DM_Mono } from 'next/font/google';
import './globals.css';
import { cn } from "@/lib/utils";
import { PointerTracker } from '@/components/ui/pointer-tracker';

const dmSans = DM_Sans({
  variable: '--font-sans',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
});

const dmMono = DM_Mono({
  variable: '--font-mono',
  subsets: ['latin'],
  weight: ['400', '500'],
});

export const metadata: Metadata = {
  title: 'Umbler Editorial Engine',
  description: 'Plataforma editorial com inteligência de dados da Umbler',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className={cn(dmSans.variable, dmMono.variable, "font-sans")}>
      <body className="min-h-screen font-sans antialiased text-foreground">
        <PointerTracker />
        {children}
      </body>
    </html>
  );
}
