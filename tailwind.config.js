/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,jsx}",
    "./components/**/*.{js,jsx}",
    "./public/index.html",
  ],
  theme: {
    extend: {
      colors: {
        "bg-main": "#FFFFFF",
        "bg-alt": "#FAFCFA",
        "emerald-deep": "#12352B",
        "emerald-primary": "#168568",
        "emerald-hover": "#28A879",
        "mint-soft": "#DDF3E9",
        charcoal: "#252D29",
        secondary: "#66736C",
        "border-subtle": "#E3E9E5",
        "grey-light": "#F1F4F2",
      },
      fontFamily: {
        heading: ["var(--font-manrope)", "Manrope", "system-ui", "sans-serif"],
        body: ["var(--font-inter)", "Inter", "system-ui", "sans-serif"],
      },
      borderRadius: {
        card: "16px",
      },
      boxShadow: {
        card: "0 4px 20px -6px rgba(18, 53, 43, 0.06)",
        "card-hover": "0 10px 28px -8px rgba(22, 133, 104, 0.14)",
      },
    },
  },
  plugins: [],
};
