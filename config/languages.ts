import type { SupportedLanguage } from "@/types/submission";

export interface LanguageDefinition {
  id: SupportedLanguage;
  displayName: string;
  fileExtension: string;
  isSupported: boolean;
  status: "supported" | "planned";
  defaultTemplate: string;
  compiler: string;
  description: string;
}

export const LANGUAGE_REGISTRY: Record<SupportedLanguage, LanguageDefinition> = {
  c: {
    id: "c",
    displayName: "C (GCC / Clang)",
    fileExtension: ".c",
    isSupported: true,
    status: "supported",
    defaultTemplate: `#include <stdio.h>

int main(void) {
    printf("Hello, CodeDoctor!\\n");
    return 0;
}
`,
    compiler: "GCC / Clang",
    description: "C standard language support (Primary Phase 4 language)",
  },
  cpp: {
    id: "cpp",
    displayName: "C++ (G++ / Clang++)",
    fileExtension: ".cpp",
    isSupported: false,
    status: "planned",
    defaultTemplate: `#include <iostream>

int main() {
    std::cout << "Hello, CodeDoctor!" << std::endl;
    return 0;
}
`,
    compiler: "G++ / Clang++",
    description: "C++ standard library support (Planned for future sandbox phase)",
  },
  python: {
    id: "python",
    displayName: "Python 3",
    fileExtension: ".py",
    isSupported: false,
    status: "planned",
    defaultTemplate: `def main():
    print("Hello, CodeDoctor!")

if __name__ == "__main__":
    main()
`,
    compiler: "Python 3.12+",
    description: "Python 3 runtime (Planned for future sandbox phase)",
  },
  java: {
    id: "java",
    displayName: "Java",
    fileExtension: ".java",
    isSupported: false,
    status: "planned",
    defaultTemplate: `public class Main {
    public static void main(String[] args) {
        System.out.println("Hello, CodeDoctor!");
    }
}
`,
    compiler: "OpenJDK 21",
    description: "Java standard runtime (Planned for future sandbox phase)",
  },
  javascript: {
    id: "javascript",
    displayName: "JavaScript (Node.js)",
    fileExtension: ".js",
    isSupported: false,
    status: "planned",
    defaultTemplate: `function main() {
    console.log("Hello, CodeDoctor!");
}

main();
`,
    compiler: "Node.js v22+",
    description: "JavaScript runtime (Planned for future sandbox phase)",
  },
  typescript: {
    id: "typescript",
    displayName: "TypeScript",
    fileExtension: ".ts",
    isSupported: false,
    status: "planned",
    defaultTemplate: `function main(): void {
    console.log("Hello, CodeDoctor!");
}

main();
`,
    compiler: "tsc / Node.js",
    description: "TypeScript runtime (Planned for future sandbox phase)",
  },
  rust: {
    id: "rust",
    displayName: "Rust",
    fileExtension: ".rs",
    isSupported: false,
    status: "planned",
    defaultTemplate: `fn main() {
    println!("Hello, CodeDoctor!");
}
`,
    compiler: "rustc",
    description: "Rust compiler (Planned for future sandbox phase)",
  },
  go: {
    id: "go",
    displayName: "Go",
    fileExtension: ".go",
    isSupported: false,
    status: "planned",
    defaultTemplate: `package main

import "fmt"

func main() {
    fmt.Println("Hello, CodeDoctor!")
}
`,
    compiler: "gc",
    description: "Go compiler (Planned for future sandbox phase)",
  },
};

/**
 * Returns whether a given language identifier is actively supported.
 */
export function isLanguageSupported(language: string): boolean {
  const lang = LANGUAGE_REGISTRY[language as SupportedLanguage];
  return Boolean(lang && lang.isSupported);
}

/**
 * Retrieves the language definition for a given language ID.
 */
export function getLanguageDefinition(language: SupportedLanguage): LanguageDefinition {
  return LANGUAGE_REGISTRY[language] || LANGUAGE_REGISTRY.c;
}

/**
 * Returns all active/supported languages.
 */
export function getSupportedLanguages(): LanguageDefinition[] {
  return Object.values(LANGUAGE_REGISTRY).filter((l) => l.isSupported);
}

/**
 * Returns all registered languages with support status.
 */
export function getAllLanguages(): LanguageDefinition[] {
  return Object.values(LANGUAGE_REGISTRY);
}
