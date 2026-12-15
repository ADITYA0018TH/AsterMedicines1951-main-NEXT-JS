"use client";

import React, { createContext, useCallback, useContext, useEffect, useMemo, useSyncExternalStore, ReactNode } from 'react';
import { translations, Language } from '@/data/translations';
import { hindi } from '@/data/hindi';

type Vars = Record<string, string | number>;

interface LanguageContextType {
    language: Language;
    setLanguage: (lang: Language) => void;
    /** Looks up a dotted key in translations.ts, falling back to English. */
    t: (key: string) => string;
    /** Translates an English phrase through src/data/hindi.json; unknown phrases stay in English. */
    tx: (english: string, vars?: Vars) => string;
}

const STORAGE_KEY = 'language';

// The chosen language lives in localStorage. The server always renders English;
// useSyncExternalStore switches to the saved choice right after hydration.
const listeners = new Set<() => void>();
let memoryLanguage: Language = 'en'; // used when storage is blocked

function readLanguage(): Language {
    try {
        return localStorage.getItem(STORAGE_KEY) === 'hi' ? 'hi' : 'en';
    } catch {
        return memoryLanguage;
    }
}

function subscribe(onChange: () => void) {
    listeners.add(onChange);
    const onStorage = (event: StorageEvent) => { if (event.key === STORAGE_KEY) onChange(); };
    window.addEventListener('storage', onStorage);
    return () => {
        listeners.delete(onChange);
        window.removeEventListener('storage', onStorage);
    };
}

function lookup(language: Language, path: string): unknown {
    let current: unknown = translations[language];
    for (const key of path.split('.')) {
        if (current === null || typeof current !== 'object' || !(key in current)) return undefined;
        current = (current as Record<string, unknown>)[key];
    }
    return current;
}

function fill(text: string, vars?: Vars) {
    if (!vars) return text;
    return text.replace(/\{(\w+)\}/g, (match, name: string) => name in vars ? String(vars[name]) : match);
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: ReactNode }) {
    const language = useSyncExternalStore(subscribe, readLanguage, () => 'en' as Language);

    useEffect(() => {
        document.documentElement.lang = language;
    }, [language]);

    const setLanguage = useCallback((lang: Language) => {
        memoryLanguage = lang;
        try { localStorage.setItem(STORAGE_KEY, lang); } catch { /* private mode: memoryLanguage holds it */ }
        listeners.forEach(listener => listener());
    }, []);

    const t = useCallback((path: string): string => {
        const value = lookup(language, path) ?? lookup('en', path);
        return typeof value === 'string' ? value : path;
    }, [language]);

    const tx = useCallback((english: string, vars?: Vars): string => {
        const text = language === 'hi' ? hindi[english] ?? english : english;
        return fill(text, vars);
    }, [language]);

    const value = useMemo(() => ({ language, setLanguage, t, tx }), [language, setLanguage, t, tx]);

    return (
        <LanguageContext.Provider value={value}>
            {children}
        </LanguageContext.Provider>
    );
}

export function useLanguage() {
    const context = useContext(LanguageContext);
    if (context === undefined) {
        throw new Error('useLanguage must be used within a LanguageProvider');
    }
    return context;
}

/** Translated text for server components: <T>Request a quotation</T>. */
export function T({ children, vars }: { children: string; vars?: Vars }) {
    const { tx } = useLanguage();
    return <>{tx(children, vars)}</>;
}
