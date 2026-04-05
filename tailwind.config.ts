import type { Config } from "tailwindcss"

const config: Config = {
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          "emerald-teal": "#1FAF74",
          "soft-aqua": "#6FD881",
          "deep-blue": "#1E54A8",
          silver: "#D2D4D6",
          charcoal: "#2B2B2B",
          white: "#FFFFFF",
        },
      },
      fontFamily: {
        heading: ["var(--font-montserrat)", "sans-serif"],
        body: ["var(--font-open-sans)", "sans-serif"],
        accent: ["var(--font-playfair)", "serif"],
      },
    },
  },
  plugins: [],
}

export default config
