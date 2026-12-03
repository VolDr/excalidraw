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
  const russian = languages.find((lang) => lang.code === "ru-RU");
  if (russian) await setLanguage(russian);
  mount(App, { target: target! });
}

void start();
