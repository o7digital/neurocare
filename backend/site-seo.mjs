import { ServiceError } from "./providers.mjs";

export function createSeoAccess({
  verify,
  now = Date.now,
  ttl = 15 * 60 * 1000,
}) {
  const grants = new Map();
  const key = (user) => user?.sessionId;
  function status(user) {
    const eligible = user?.role === "owner";
    const grant = grants.get(key(user));
    const unlocked = !!(
      eligible &&
      grant &&
      grant.user === user.id &&
      grant.until > now()
    );
    return { eligible, unlocked, until: unlocked ? grant.until : null };
  }
  return {
    status,
    async unlock(user, password) {
      if (user?.role !== "owner" || !key(user))
        throw new ServiceError(
          403,
          "Solo la cuenta de administración puede desbloquear el SEO.",
        );
      if (!(await verify(user, password)))
        throw new ServiceError(
          403,
          "La contraseña de administración no es correcta.",
        );
      for (const [id, grant] of grants)
        if (grant.until <= now()) grants.delete(id);
      grants.set(key(user), { user: user.id, until: now() + ttl });
      return status(user);
    },
    lock(user) {
      grants.delete(key(user));
      return status(user);
    },
  };
}
