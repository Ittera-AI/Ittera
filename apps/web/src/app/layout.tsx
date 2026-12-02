import type { Metadata } from "next";
import { Inter, Geist } from "next/font/google";
import localFont from "next/font/local";
import Script from "next/script";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import { ThemeProvider } from "@/context/ThemeContext";
import AuthShell from "@/components/auth/AuthShell";
import { cn } from "@/lib/utils";

const geist = Geist({subsets:['latin'],variable:'--font-sans'});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

/* Landing page faces, bundled locally (Archivo is SIL OFL 1.1; see fonts/Archivo-OFL.txt). */
const display = localFont({
  src: "./fonts/ArchivoVF.woff2",
  variable: "--font-display",
  weight: "100 900",
  display: "swap",
});
const geistLocal = localFont({
  src: "./fonts/GeistVF.woff",
  variable: "--font-geist-local",
  weight: "100 900",
  display: "swap",
});
const monoLocal = localFont({
  src: "./fonts/GeistMonoVF.woff",
  variable: "--font-mono-local",
  weight: "100 900",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Ittera - AI Content Strategy Engine",
  description:
    "Plan, optimize, and analyze your content strategy across platforms with AI. Join the Ittera founding cohort waitlist.",
  keywords: ["content strategy", "AI", "content calendar", "creators", "marketing"],
  openGraph: {
    title: "Ittera - AI Content Strategy Engine",
    description: "Plan, optimize, and analyze your content strategy across platforms with AI.",
    siteName: "Ittera",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Ittera - AI Content Strategy Engine",
    description: "Plan, optimize, and analyze your content strategy across platforms with AI.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={cn("scroll-smooth", "font-sans", geist.variable, display.variable, geistLocal.variable, monoLocal.variable)}
      suppressHydrationWarning
    >
      <head>
        {/* Prevent flash of wrong theme - runs before React hydration */}
        <Script id="theme-init" strategy="beforeInteractive">
          {`(function(){try{var t=localStorage.getItem('ittera-theme');var d=window.matchMedia('(prefers-color-scheme:dark)').matches;if(t==='dark'||(t===null&&d))document.documentElement.classList.add('dark')}catch(e){}})()`}
        </Script>
      </head>
      <body className={`${inter.variable} antialiased`}>
        <ThemeProvider>
          <AuthProvider>
            <AuthShell>{children}</AuthShell>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
