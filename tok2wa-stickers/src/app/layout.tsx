import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Tok2WA Stickers — De TikTok a WhatsApp",
  description: "Convierte tus stickers y capturas de TikTok en paquetes listos para WhatsApp (.wastickers y .webp).",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className="min-h-screen bg-zinc-950 text-zinc-50 antialiased">
        {children}
      </body>
    </html>
  );
}
