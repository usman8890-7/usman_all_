import type { Metadata } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import ThemeProvider from '../providers/ThemeProvider';
import QueryProvider from '../providers/QueryProvider';
import AuthProvider from '../providers/AuthProvider';
import SocketProvider from '../providers/SocketProvider';
import { Toaster } from 'sonner';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  title: 'Enterprise AI | Chatbot, Knowledge Base & RAG Agents Platform',
  description: 'Enterprise AI is a premium SaaS platform offering real-time AI agents, automated site crawling, fine-tuning queue managers, and integrated documentation indexes.',
  keywords: ['enterprise ai', 'chatbot saas', 'rag model', 'vector ingestion', 'crawler', 'customer support'],
};

/** Strip attrs injected on <body> by browser extensions before React hydrates. */
const STRIP_EXTENSION_BODY_ATTRS = `(function(){var b=document.body;if(!b)return;["cz-shortcut-listen"].forEach(function(a){b.removeAttribute(a);});})();`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className={`${geistSans.variable} ${geistMono.variable} antialiased font-sans`}
      >
        <script dangerouslySetInnerHTML={{ __html: STRIP_EXTENSION_BODY_ATTRS }} />
        <ThemeProvider
          attribute="class"
          defaultTheme="dark"
          enableSystem
          disableTransitionOnChange
        >
          <QueryProvider>
            <SocketProvider>
              <AuthProvider>
                {children}
                <Toaster richColors position="top-right" closeButton />
              </AuthProvider>
            </SocketProvider>
          </QueryProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
