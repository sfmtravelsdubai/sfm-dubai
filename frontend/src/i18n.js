import { createContext, useContext } from "react";

// t("English text") -> translated text; LangCtx -> "en" | "ar"
export const Ctx = createContext((s) => s);
export const LangCtx = createContext("en");
export const useT = () => useContext(Ctx);
export const useLang = () => useContext(LangCtx);
