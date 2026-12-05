import { Providers } from "@/components/auth/Providers";
import "./globals.css";

export const metadata = {
  title: "AaharSetu — Food Waste Reduction & Safe Surplus Redistribution",
  description:
    "Predict kitchen demand before cooking and deliver safe surplus meals to nearby shelters with FSSAI-aligned traceability.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body className="font-body bg-bg-main text-charcoal antialiased selection:bg-mint-soft selection:text-emerald-deep">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

