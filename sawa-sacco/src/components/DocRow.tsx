import { Download, FileText } from "lucide-react";
import { publicFileExists } from "@/lib/files";

export function DocRow({ title, file, dir, meta, note }: { title: string; file: string; dir: "documents" | "forms"; meta?: string; note?: string }) {
  const available = publicFileExists(`${dir}/${file}`);
  const ext = file.split(".").pop()?.toUpperCase();
  return (
    <li className="flex items-center gap-4 border-b border-line py-4 last:border-b-0">
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blush text-sawa-dark" aria-hidden>
        <FileText size={22} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted">{[meta, note].filter(Boolean).join(". ")}</p>
      </div>
      {available ? (
        <a href={`/${dir}/${file}`} download className="btn btn-outline !min-h-0 shrink-0 !px-4 !py-2 text-sm text-maroon">
          <Download size={16} aria-hidden /> {ext}
        </a>
      ) : (
        <span className="shrink-0 rounded-full bg-paper px-3 py-1.5 text-sm text-muted">Ask at the office</span>
      )}
    </li>
  );
}
