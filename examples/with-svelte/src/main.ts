import { mount } from "svelte";
import { languages, setLanguage } from "@excalidraw/excalidraw/headless";

import "@excalidraw/excalidraw/index.css";

import App from "./App.svelte";
import "./app.css";

const target = document.getElementById("app");

if (!target) {
  throw new Error("Missing #app element");
}

async function start() {
  let preferred = "ru-RU";
  try { preferred = localStorage.getItem("excalidraw-svelte-language") || preferred; } catch { /* optional preference */ }
  const language = languages.find((lang) => lang.code === preferred) ?? languages.find((lang) => lang.code === "ru-RU");
  if (language) await setLanguage(language);
  mount(App, { target: target! });
}

void start();
