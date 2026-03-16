import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Direct Deposit Form",
  description: "Create a branded employee direct deposit form with your company name and logo.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
