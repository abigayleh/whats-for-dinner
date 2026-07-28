import type { Metadata, Viewport } from "next";
import { Bitter, Nunito_Sans } from "next/font/google";
import "./globals.css";
import { AuthProvider } from "./AuthContext";
import { QueryProvider } from "./queryProvider";
import { ToastProvider } from "./ToastContext";
import Menu from "@/components/Menu";
import { siteDescription, siteName, siteUrl } from "./lib/siteConfig";

const bitter = Bitter({
  variable: "--font-bitter",
  subsets: ["latin"],
  weight: ["400", "600", "700", "800"],
});

const nunitoSans = Nunito_Sans({
  variable: "--font-nunito",
  subsets: ["latin"],
  weight: ["400", "600", "700", "800", "900"],
});

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: { default: siteName, template: `%s · ${siteName}` },
  description: siteDescription,
  applicationName: siteName,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName,
    title: siteName,
    description: siteDescription,
  },
  twitter: {
    card: "summary_large_image",
    title: siteName,
    description: siteDescription,
  },
  appleWebApp: {
    capable: true,
    title: siteName,
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#123f32",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${bitter.variable} ${nunitoSans.variable} antialiased`}>
        <QueryProvider>
          <ToastProvider>
            <AuthProvider>
              <Menu />
              {children}
            </AuthProvider>
          </ToastProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
