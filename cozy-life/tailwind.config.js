/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: { DEFAULT: "#fbf3dc", 50: "#fffaf0", 100: "#fbf3dc", 200: "#f3e5b8" },
        leaf: { DEFAULT: "#7a9a3c", 400: "#9bbb5a", 600: "#5f7d2b", 800: "#3f5a1c" },
        berry: { DEFAULT: "#b8484f", 300: "#e9a3a6", 600: "#8f2f36" },
        cocoa: { DEFAULT: "#6b4535", 300: "#b08a6e", 800: "#3d2519" },
        blush: { DEFAULT: "#f7c6d3", 400: "#f19bb3" },
      },
      fontFamily: {
        display: ['"Fredoka"', "ui-rounded", "system-ui", "sans-serif"],
        body: ['"Nunito"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        cozy: "0 3px 0 0 rgba(107,69,53,.35)",
      },
    },
  },
  plugins: [],
};
