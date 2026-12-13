import type { Metadata } from "next";
import "./globals.css";
import { Nav } from "@/components/nav";
import { getSettings } from "@/lib/db";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: { default: "Buyer Desk", template: "%s | Buyer Desk" }, description: "Brian's used-car buyer dashboard (local only)" };

const themeScript = `try{const t=localStorage.getItem('bd-theme');if(t==='dark'||(!t&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.classList.add('dark')}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { value: st } = getSettings();
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="font-sans antialiased">
        <div className="md:flex">
          <Nav appName={st.general.appName} />
          <div className="min-w-0 flex-1">
            {!st.general.storeAiApproved && (
              <div role="status" className="no-print border-b border-amber-300 bg-amber-100 px-4 py-2 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950 dark:text-amber-200">
                <strong>Practice mode:</strong> numbers on personal pages are fake. Real vehicle records stay off until the store approves AI use and you switch it on in Settings.
              </div>
            )}
            <main className="mx-auto max-w-6xl p-4 md:p-8">{children}</main>
          </div>
        </div>
      </body>
    </html>
  );
}
