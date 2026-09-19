"use client";

import React, { useRef, useMemo, useState } from "react";
import { EXECUTION_CONSTRAINTS } from "@/config/constants";
import { RotateCcw, Trash2, Sparkles } from "lucide-react";

export interface CodeSelection {
  selectedCode: string;
  selectionStart: number;
  selectionEnd: number;
  surroundingCode?: string;
}

interface CodeEditorProps {
  value: string;
  onChange: (value: string) => void;
  onRun?: () => void;
  onResetTemplate?: () => void;
  language: string;
  readOnly?: boolean;
  codeDoctorEnabled?: boolean;
  onTeachMeThis?: (selection: CodeSelection) => void;
}

export const CodeEditor: React.FC<CodeEditorProps> = ({
  value,
  onChange,
  onRun,
  onResetTemplate,
  language,
  readOnly = false,
  codeDoctorEnabled = false,
  onTeachMeThis,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [selection, setSelection] = useState<CodeSelection | null>(null);

  // Calculate line numbers
  const lineCount = useMemo(() => {
    return Math.max(value.split("\n").length, 1);
  }, [value]);

  const lineNumbers = useMemo(() => {
    return Array.from({ length: lineCount }, (_, i) => i + 1);
  }, [lineCount]);

  // Byte size calculation
  const byteSize = useMemo(() => {
    return new TextEncoder().encode(value).length;
  }, [value]);

  const maxBytes = EXECUTION_CONSTRAINTS.MAX_SOURCE_CODE_BYTES;
  const isSizeNearLimit = byteSize > maxBytes * 0.8;
  const isSizeOverLimit = byteSize > maxBytes;

  const handleSelection = () => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;

    if (start !== end && end > start) {
      const selected = value.substring(start, end);
      if (selected.trim().length > 0) {
        setSelection({
          selectedCode: selected,
          selectionStart: start,
          selectionEnd: end,
          surroundingCode: value,
        });
        return;
      }
    }
    setSelection(null);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // Tab key support for 4 spaces
    if (e.key === "Tab") {
      e.preventDefault();
      const textarea = textareaRef.current;
      if (!textarea) return;

      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      const newValue = value.substring(0, start) + "    " + value.substring(end);
      onChange(newValue);

      // Restore cursor position
      setTimeout(() => {
        textarea.selectionStart = textarea.selectionEnd = start + 4;
        handleSelection();
      }, 0);
    }

    // Ctrl+Enter or Cmd+Enter to Run
    if ((e.ctrlKey || e.metaKey) && e.key === "Enter" && onRun) {
      e.preventDefault();
      onRun();
    }
  };

  return (
    <div className="flex flex-col flex-1 w-full bg-slate-950 border border-slate-800 rounded-xl overflow-hidden shadow-2xl">
      {/* Editor Header Bar */}
      <div className="flex items-center justify-between px-4 py-2 bg-slate-900 border-b border-slate-800 text-xs text-slate-400">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-cyan-400" />
          <span className="font-mono font-medium text-slate-200 uppercase">
            {language} Source File
          </span>
          <span className="text-[11px] text-slate-500">
            ({lineCount} {lineCount === 1 ? "line" : "lines"})
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* Teach Me This Contextual Trigger Button when code is selected and CodeDoctor is ON */}
          {codeDoctorEnabled && selection && onTeachMeThis && (
            <button
              type="button"
              onClick={() => onTeachMeThis(selection)}
              aria-label="Teach me this selected code"
              className="flex items-center gap-1.5 px-3 py-1 bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 text-white rounded-lg text-xs font-bold shadow-md shadow-cyan-950/40 transition transform active:scale-95 animate-fadeIn cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-cyan-200" />
              <span>Teach Me This</span>
            </button>
          )}

          {/* Byte size indicator */}
          <span
            className={`font-mono text-[11px] px-2 py-0.5 rounded ${
              isSizeOverLimit
                ? "bg-red-950 text-red-400 border border-red-800"
                : isSizeNearLimit
                  ? "bg-amber-950 text-amber-400 border border-amber-800"
                  : "text-slate-500"
            }`}
          >
            {(byteSize / 1024).toFixed(1)} KB / {maxBytes / 1024} KB
          </span>

          {/* Action buttons */}
          {onResetTemplate && (
            <button
              type="button"
              onClick={onResetTemplate}
              title="Reset to default template"
              className="flex items-center gap-1 hover:text-slate-200 transition text-slate-400 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              onChange("");
              setSelection(null);
            }}
            title="Clear editor"
            className="flex items-center gap-1 hover:text-red-400 transition text-slate-400 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
        </div>
      </div>

      {/* Editor Body with Line Numbers */}
      <div className="relative flex flex-1 min-h-[300px] max-h-[500px] overflow-hidden bg-slate-950">
        {/* Line Numbers Gutter */}
        <div
          aria-hidden="true"
          className="select-none py-3 px-2 bg-slate-900/50 border-r border-slate-800/80 text-slate-600 font-mono text-xs text-right min-w-[3rem] overflow-hidden"
        >
          {lineNumbers.map((num) => (
            <div key={num} className="leading-6">
              {num}
            </div>
          ))}
        </div>

        {/* Code Textarea Input */}
        <textarea
          ref={textareaRef}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={handleKeyDown}
          onSelect={handleSelection}
          onKeyUp={handleSelection}
          onMouseUp={handleSelection}
          readOnly={readOnly}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          aria-label="Code Editor"
          placeholder="// Write your C code here..."
          className="flex-1 w-full h-full py-3 px-4 bg-transparent text-slate-100 font-mono text-xs sm:text-sm leading-6 resize-none outline-none border-none overflow-auto whitespace-pre selection:bg-cyan-900/60 selection:text-cyan-100"
        />
      </div>

      {/* Editor Footer Help */}
      <div className="flex items-center justify-between px-4 py-1.5 bg-slate-900/60 border-t border-slate-800/80 text-[11px] text-slate-500">
        <div className="flex items-center gap-2">
          <span>
            Tip: Press <kbd className="px-1 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">Ctrl</kbd> + <kbd className="px-1 py-0.5 rounded bg-slate-800 text-slate-300 font-mono">Enter</kbd> to Run
          </span>
          {codeDoctorEnabled && (
            <span className="hidden sm:inline text-cyan-400/80 font-medium">
              • Highlight code to use &quot;Teach Me This&quot;
            </span>
          )}
        </div>
        <span>UTF-8</span>
      </div>
    </div>
  );
};
