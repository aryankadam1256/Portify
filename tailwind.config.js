/** @type {import('tailwindcss').Config} */
module.exports = {
  mode: "jit",
  darkMode: "class",
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        spotify: "#1DB954",
        youtube: "#FF0000"
      }
    }
  },
  plugins: []
};
