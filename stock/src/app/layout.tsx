import type { Metadata, Viewport } from "next";
import "@fontsource/fredoka/600.css";
import "@fontsource/poppins/400.css";
import "@fontsource/poppins/500.css";
import "@fontsource/poppins/600.css";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Stock | Capitán Animaciones", template: "%s | Stock Capitán" },
  description: "Control de stock de Capitán Animaciones",
  robots: { index: false },
  icons: { icon: "/marca/logo-circular.png", apple: "/marca/logo-circular.png" },
};
export const viewport: Viewport = { themeColor: "#093651" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="es-AR" className="h-full antialiased">
      <body className="flex min-h-full flex-col font-sans">{children}</body>
    </html>
  );
}
