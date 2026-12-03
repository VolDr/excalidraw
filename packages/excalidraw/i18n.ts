import { useAtomValue, editorJotaiStore, atom } from "./editor-jotai";
import { getLanguage, subscribeLanguage, t } from "./i18nCore";

export * from "./i18nCore";

/** @private atom used solely to rerender components using `useI18n` hook */
const editorLangCodeAtom = atom(getLanguage().code);
subscribeLanguage((lang) => editorJotaiStore.set(editorLangCodeAtom, lang.code));

// Should be used in components that fall under these cases:
// - component is rendered as an <Excalidraw> child
// - component is rendered internally by <Excalidraw>, but the component
//   is memoized w/o being updated on `langCode`, `AppState`, or `UIAppState`
export const useI18n = () => {
  const langCode = useAtomValue(editorLangCodeAtom);
  return { t, langCode };
};
