import { useEffect, useState } from "react";
import { useLocation } from "react-router";
import { useLocale } from "./LocaleContext";
import {
  countryLocaleFromCookie,
  type LocaleSuggestion,
  suggestedLocale,
} from "./localePath";

/**
 * Autre langue à proposer au joueur (#140), `null` s'il n'y en a pas ou s'il a
 * choisi, `undefined` avant le montage : le pré-rendu ne connaît ni le
 * navigateur ni la langue mémorisée.
 */
export function useLocaleSuggestion(): LocaleSuggestion | null | undefined {
  const { pathname } = useLocation();
  const { storedLocale } = useLocale();
  const [suggestion, setSuggestion] = useState<
    LocaleSuggestion | null | undefined
  >(undefined);

  useEffect(() => {
    setSuggestion(
      suggestedLocale({
        pathname,
        storedLocale,
        countryLocale: countryLocaleFromCookie(document.cookie),
        languages: navigator.languages ?? [],
      }),
    );
  }, [pathname, storedLocale]);

  return suggestion;
}
