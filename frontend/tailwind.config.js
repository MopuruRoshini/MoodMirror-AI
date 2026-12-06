/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ['"DM Sans"', "system-ui", "sans-serif"],
        display: ['"Space Grotesk"', "system-ui", "sans-serif"],
        serif: ['"Playfair Display"', "Georgia", "serif"],
      },
      colors: {
        ivory: "#F4EBDD",
        cream: "#FFF9F0",
        tangerine: "#F07848",
        coral: "#FF725E",
        lime: "#D8E65B",
        rose: "#D98AB5",
        forest: "#244D3B",
        earth: "#44382F",
      },
      boxShadow: {
        editorial: "0 18px 42px -12px rgba(68, 56, 47, 0.10), 0 4px 12px rgba(68, 56, 47, 0.05)",
        "editorial-hover": "0 24px 54px -12px rgba(68, 56, 47, 0.16), 0 8px 20px rgba(240, 120, 72, 0.10)",
        dock: "0 20px 50px -10px rgba(36, 77, 59, 0.22), 0 4px 16px rgba(68, 56, 47, 0.10)",
      },
      borderRadius: {
        "4xl": "2rem",
        "5xl": "2.75rem",
      },
    },
  },
  plugins: [],
};
