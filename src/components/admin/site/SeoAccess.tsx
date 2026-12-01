import { useEffect, useState } from "react";
import { LockKeyhole, UnlockKeyhole } from "lucide-react";
import { api } from "../api";
import { Modal } from "../ui";
import type { SeoAccess as Access } from "./types";

export default function SeoAccess({
  access,
  change,
}: {
  access?: Access;
  change: (access: Access) => void;
}) {
  const [open, setOpen] = useState(false),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const unlocked = !!(
    access?.unlocked &&
    access.until &&
    access.until > Date.now()
  );
  useEffect(() => {
    if (!access?.unlocked || !access.until) return;
    const timer = window.setTimeout(
      () => change({ ...access, unlocked: false, until: null }),
      Math.max(0, access.until - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [access, change]);
  const close = () => {
    setOpen(false);
    setPassword("");
    setError("");
  };
  return (
    <>
      <div className="site-zone-legend" aria-label="Zonas de edición">
        <span data-zone="seo">Rojo · SEO protegido</span>
        <span data-zone="text">Verde · Textos y enlaces</span>
        <span data-zone="media">Azul · Fotos y vídeos</span>
      </div>
      <div className={`site-seo-access${unlocked ? " is-unlocked" : ""}`}>
        <div>
          <strong>
            {unlocked
              ? "Edición SEO autorizada durante 15 minutos"
              : "Los campos rojos requieren la contraseña de administración"}
          </strong>
          <p>
            Los textos verdes y los medios azules se pueden editar directamente.
            Guarda el borrador y pulsa Publicar página para mostrar los cambios.
          </p>
        </div>
        <button
          className="nd-button"
          type="button"
          disabled={!access?.eligible || busy}
          onClick={async () => {
            if (!unlocked) {
              setOpen(true);
              return;
            }
            setBusy(true);
            try {
              change(await api<Access>("admin/site/seo-access/lock", {}));
            } catch (e) {
              setError((e as Error).message);
            } finally {
              setBusy(false);
            }
          }}
        >
          {unlocked ? <LockKeyhole size={16} /> : <UnlockKeyhole size={16} />}
          {unlocked ? "Volver a proteger SEO" : "Desbloquear SEO"}
        </button>
        {!access?.eligible && (
          <small>
            El acceso SEO está reservado a la cuenta de administración.
          </small>
        )}
        {error && !open && <p role="alert">{error}</p>}
      </div>
      {open && (
        <Modal title="Desbloquear campos SEO" onClose={close}>
          <form
            onSubmit={async (event) => {
              event.preventDefault();
              setBusy(true);
              setError("");
              try {
                change(
                  await api<Access>("admin/site/seo-access/unlock", {
                    password,
                  }),
                );
                close();
              } catch (e) {
                setPassword("");
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            <p>
              Confirma la contraseña de tu cuenta de administración. El acceso a
              las zonas rojas dura 15 minutos y se limita a esta sesión.
            </p>
            <label className="nd-field">
              Contraseña de administración
              <input
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                maxLength={128}
                required
                autoFocus
              />
            </label>
            {error && (
              <p role="alert" className="form-error">
                {error}
              </p>
            )}
            <button type="submit" className="nd-button primary" disabled={busy}>
              {busy ? "Comprobando…" : "Desbloquear campos rojos"}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
