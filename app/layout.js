import { Manrope, Inter } from "next/font/google";
import { Providers } from "@/components/auth/Providers";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata = {
  title: "AaharSetu — Food Waste Reduction & Safe Surplus Redistribution",
  description:
    "Predict kitchen demand before cooking and deliver safe surplus meals to nearby shelters with FSSAI-aligned traceability.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${manrope.variable} ${inter.variable}`}>
      <body className="font-body bg-bg-main text-charcoal antialiased selection:bg-mint-soft selection:text-emerald-deep">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

