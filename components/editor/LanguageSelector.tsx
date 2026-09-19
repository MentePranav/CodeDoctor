"use client";

import React from "react";
import type { SupportedLanguage } from "@/types/submission";
import { getAllLanguages } from "@/config/languages";
import { Code2 } from "lucide-react";

interface LanguageSelectorProps {
  selectedLanguage: SupportedLanguage;
  onSelectLanguage: (language: SupportedLanguage) => void;
  disabled?: boolean;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  selectedLanguage,
  onSelectLanguage,
  disabled = false,
}) => {
  const languages = getAllLanguages();

  return (
    <div className="flex items-center gap-2">
      <label
        htmlFor="language-select"
        className="flex items-center gap-1.5 text-xs font-semibold text-slate-300 uppercase tracking-wider"
      >
        <Code2 className="w-4 h-4 text-cyan-400" aria-hidden="true" />
        <span>Language:</span>
      </label>

      <select
        id="language-select"
        value={selectedLanguage}
        onChange={(e) => onSelectLanguage(e.target.value as SupportedLanguage)}
        disabled={disabled}
        aria-label="Select programming language"
        className="bg-slate-900 border border-slate-700 hover:border-slate-600 focus:border-cyan-500 focus:ring-1 focus:ring-cyan-500 text-slate-200 text-sm rounded-lg px-3 py-1.5 font-medium transition outline-none cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {languages.map((lang) => (
          <option
            key={lang.id}
            value={lang.id}
            disabled={!lang.isSupported}
            className={lang.isSupported ? "text-slate-100 font-semibold" : "text-slate-500"}
          >
            {lang.displayName} {lang.isSupported ? "(Active)" : "(Planned)"}
          </option>
        ))}
      </select>
    </div>
  );
};
