import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#131320",
        paper: "#F1F0ED",
        // Azul Leapy (primária da marca)
        leap: {
          50: "#EEEFFE",
          100: "#DBDDFE",
          500: "#333EFA",
          600: "#2730D6",
          700: "#1E25A8",
        },
        // Verde menta da marca
        mint: {
          50: "#E3FBF4",
          500: "#00DFAE",
          700: "#00805F",
        },
        // Amarelo da marca
        sun: {
          100: "#FFF0CE",
          500: "#FFD068",
        },
        // Coral da marca
        coral: {
          500: "#FF5A5A",
          700: "#CC2E2E",
        },
        // Confiança: paleta da marca escurecida para contraste AA sobre branco
        conf: {
          alta: "#00805F",
          media: "#8F6200",
          baixa: "#CC2E2E",
        },
      },
      fontFamily: {
        display: ["var(--font-display)", "sans-serif"],
        body: ["var(--font-body)", "sans-serif"],
        mono: ["var(--font-mono)", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
