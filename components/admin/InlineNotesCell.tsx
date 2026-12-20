"use client";

import { useState, useEffect } from "react";
import { Edit, Trash2, Check, X, Plus } from "lucide-react";

interface InlineNotesCellProps {
  note: string;
  onSave: (nextNote: string) => Promise<void>;
  placeholder?: string;
}

export function InlineNotesCell({
  note,
  onSave,
  placeholder = "Add note...",
}: InlineNotesCellProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(note || "");
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditing) {
      queueMicrotask(() => {
        setDraft(note || "");
        setErrorMsg(null);
      });
    }
  }, [note, isEditing]);

  const handleCommit = async () => {
    const trimmed = draft.trim();
    if (trimmed === (note || "").trim()) {
      setIsEditing(false);
      setErrorMsg(null);
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSave(trimmed);
      setIsEditing(false);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to save note");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async () => {
    setIsSaving(true);
    setErrorMsg(null);
    try {
      await onSave("");
      setDraft("");
      setIsEditing(false);
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to delete note");
    } finally {
      setIsSaving(false);
    }
  };

  if (isEditing) {
    return (
      <div className="min-w-[160px] max-w-[210px] space-y-1.5">
        <textarea
          rows={2}
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setDraft(note || "");
              setIsEditing(false);
            } else if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              handleCommit();
            }
          }}
          placeholder={placeholder}
          disabled={isSaving}
          className="w-full px-2.5 py-1.5 rounded-lg border border-[#84BD3C] bg-white text-[11px] text-gray-800 focus:outline-none focus:ring-1 focus:ring-[#84BD3C] resize-y"
        />
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={isSaving}
            onClick={handleCommit}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#180D45] text-white text-[10px] font-bold hover:bg-[#25156B] disabled:opacity-50 cursor-pointer"
          >
            <Check className="w-3 h-3" />
            <span>{isSaving ? "Saving..." : "Save"}</span>
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={() => {
              setDraft(note || "");
              setErrorMsg(null);
              setIsEditing(false);
            }}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-gray-100 text-gray-600 text-[10px] font-bold hover:bg-gray-200 cursor-pointer"
          >
            <X className="w-3 h-3" />
            <span>Cancel</span>
          </button>
        </div>
        {errorMsg && (
          <p className="text-[10px] font-semibold text-rose-600">{errorMsg}</p>
        )}
      </div>
    );
  }

  return (
    <div className="min-w-[140px] max-w-[190px]">
      {note && note.trim() ? (
        <div className="group bg-[#FAFBF7] border border-gray-200/80 rounded-xl p-2 space-y-1.5">
          <p className="text-[11px] text-gray-800 whitespace-pre-wrap break-words leading-snug">
            {note}
          </p>
          <div className="flex items-center gap-2 pt-0.5">
            <button
              type="button"
              disabled={isSaving}
              onClick={() => {
                setDraft(note);
                setIsEditing(true);
              }}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-[#180D45] hover:text-[#3C6415] cursor-pointer"
              title="Edit note"
            >
              <Edit className="w-3 h-3" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleDelete}
              className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-500 hover:text-rose-700 cursor-pointer"
              title="Delete note"
            >
              <Trash2 className="w-3 h-3" />
              <span>Delete</span>
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => {
            setDraft("");
            setIsEditing(true);
          }}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-dashed border-gray-300 text-[11px] font-semibold text-gray-500 hover:border-[#84BD3C] hover:text-[#3C6415] hover:bg-[#FAFBF7] transition-colors cursor-pointer"
        >
          <Plus className="w-3 h-3" />
          <span>Add Note</span>
        </button>
      )}
    </div>
  );
}
