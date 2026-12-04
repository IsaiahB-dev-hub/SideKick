export const THEME_KEY = "sk-theme";
export type ThemeChoice = "system" | "light" | "dark";

// Runs before first paint so a saved choice never flashes the wrong colors.
export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;
