import type { Metadata } from "next";
import "./globals.css";
import AppProviders from "@/components/AppProviders";
import AppChrome from "@/components/AppChrome";

export const metadata: Metadata = {
  title: "EduBucket — Education Cloud Bucket Storage",
  description:
    "Cloud-based bucket storage app for educational institutions. Next.js 16 + React 19 + Tailwind 4, compatible with Supabase Storage.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const isLocal = (process.env.STORAGE_BACKEND || "local") !== "supabase";

  return (
    <html lang="id" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=JSON.parse(localStorage.getItem("edubucket-theme")||"null");var d=t?t==="dark":window.matchMedia("(prefers-color-scheme: dark)").matches;if(d)document.documentElement.classList.add("dark");}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-screen antialiased">
        <AppProviders>
          <AppChrome isLocal={isLocal}>
            {children}
          </AppChrome>
        </AppProviders>
      </body>
    </html>
  );
}
