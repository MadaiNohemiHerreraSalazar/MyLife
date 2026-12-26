import { useRef, useState, type ChangeEvent } from "react";
import { Camera, Pencil } from "lucide-react";
import { useCollection } from "../../lib/useCollection";

interface Profile {
  name?: string;
  photoUrl?: string;
}

const DEFAULT_NAME = "Cozy Life";

// Recorta la foto en cuadrado y la achica, para que quepa en Firestore (máx. 1 MB)
function resizePhoto(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => {
      const side = Math.min(img.width, img.height);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 480;
      const ctx = canvas.getContext("2d");
      URL.revokeObjectURL(url);
      if (!ctx) return reject(new Error("canvas"));
      ctx.fillStyle = "#fdf3f6";
      ctx.fillRect(0, 0, 480, 480);
      ctx.drawImage(img, (img.width - side) / 2, (img.height - side) / 2, side, side, 0, 0, 480, 480);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("image"));
    };
    img.src = url;
  });
}

export default function ProfileCard() {
  const profileCol = useCollection<Profile>("profile");
  const profile = profileCol.items.find((p) => p.id === "main");
  const name = profile?.name || DEFAULT_NAME;

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState("");
  const cancelled = useRef(false);

  async function save(changes: Profile) {
    setError("");
    try {
      await profileCol.set("main", {
        name: profile?.name ?? "",
        photoUrl: profile?.photoUrl ?? "",
        ...changes,
      });
    } catch {
      setError("No se pudo guardar. Intenta otra vez.");
    }
  }

  async function handlePhoto(e: ChangeEvent<HTMLInputElement>) {
    const input = e.target;
    const file = input.files?.[0];
    if (!file) return;
    try {
      await save({ photoUrl: await resizePhoto(file) });
    } catch {
      setError("No pude abrir esa foto. Prueba con JPG o PNG.");
    }
    input.value = ""; // permite elegir la misma foto de nuevo
  }

  function startEditing() {
    cancelled.current = false;
    setDraft(name);
    setEditing(true);
  }

  function finishEditing() {
    setEditing(false);
    if (cancelled.current) return;
    const next = draft.trim();
    if (next && next !== name) void save({ name: next });
  }

  return (
    <div className="mb-6 rounded-2xl border-2 border-cocoa/35 bg-[#fbe8ee] px-3 py-3 text-center font-display font-normal text-[#5c4033] shadow-cozy">
      <label
        className="relative mx-auto block aspect-square w-full max-w-[9rem] cursor-pointer overflow-hidden rounded-3xl border-2 border-cocoa/25 bg-[#fdf3f6] focus-within:ring-2 focus-within:ring-[#c97490]"
        title="Cambiar foto"
      >
        {profile?.photoUrl ? (
          <img src={profile.photoUrl} alt={name} className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full items-center justify-center font-display text-xs text-cocoa-300">
            Agregar foto
          </span>
        )}
        <span className="absolute bottom-1.5 right-1.5 rounded-full bg-[#fdf3f6] p-1.5 text-cocoa-800 shadow-cozy">
          <Camera size={14} />
        </span>
        <input type="file" accept="image/*" onChange={handlePhoto} className="sr-only" />
      </label>

      <div className="mt-2 text-xs text-[#5c4033]/75">Welcome to</div>

      {editing ? (
        <input
          autoFocus
          value={draft}
          maxLength={30}
          aria-label="Nombre o título"
          onChange={(e) => setDraft(e.target.value)}
          onBlur={finishEditing}
          onKeyDown={(e) => {
            if (e.key === "Escape") cancelled.current = true;
            if (e.key === "Enter" || e.key === "Escape") e.currentTarget.blur();
          }}
          className="w-full rounded-xl border border-cocoa/30 bg-[#fdf3f6] px-2 py-1 text-center font-display text-lg text-cocoa-800 outline-none"
        />
      ) : (
        <button
          type="button"
          onClick={startEditing}
          title="Editar nombre"
          className="flex w-full items-center justify-center gap-1.5 font-display text-xl text-[#5c4033]"
        >
          <span className="min-w-0 break-words">{name}</span>
          <Pencil size={13} className="shrink-0 text-cocoa-300" />
        </button>
      )}

      {error && <p className="mt-1 text-xs text-[#a8526f]">{error}</p>}
    </div>
  );
}