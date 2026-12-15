/* ============================================================================
   Borrar mi cuenta — deletemyaccount (callable)
   ----------------------------------------------------------------------------
   App Store y Google Play exigen que una persona pueda borrar su propia cuenta
   desde la app. La llaman la app web (DeleteAccountDialog) y la app móvil, con
   la sesión del usuario: SOLO borra la cuenta de quien la llama.

   QUÉ HACE
     1. Su usuario de system_users queda Inactive y SIN datos de contacto
        (email, teléfonos, correo alterno): ya no aparece para asignar trabajo y
        no hay cómo volver a entrar con él.
     2. Borra su acceso: user_access/{email}, sus prioridades (user_priorities)
        y detiene su sueldo fijo si lo tenía.
     3. Borra su cuenta de Firebase Auth (cierra todas sus sesiones).
     4. Deja el registro en el Activity Log.

   QUÉ NO BORRA, y por qué: el NOMBRE del usuario y su historial de trabajo
   (pagos de nómina, casas, tareas, reportes). Son registros contables y de
   operación de la empresa (pagos hechos a esa persona) que la empresa debe
   conservar; las tiendas permiten conservar lo que exige la ley si se avisa
   (lo dice el diálogo y la página public/delete-account.html).

   El ÚLTIMO Administrator activo no puede borrarse: la empresa se quedaría sin
   nadie que administre usuarios y roles.

   Orden a propósito: Firestore primero y Auth al final. Si Auth fallara, el
   usuario ya está Inactive (la app no lo deja entrar) y puede reintentar.
   ============================================================================ */
import { onCall, HttpsError } from "firebase-functions/v2/https";
import { logger } from "firebase-functions";
import * as admin from "firebase-admin";

const ADMINISTRATOR_ROLE_NAME = "Administrator";

// Perezoso: index.ts llama a admin.initializeApp() al cargar.
const db = () => admin.firestore();

type UserDoc = FirebaseFirestore.QueryDocumentSnapshot;

/** El usuario de system_users de un email (como lo guarda la app, o en minúsculas). */
const findUserByEmail = async (email: string): Promise<UserDoc | null> => {
  const candidates = [...new Set([email, email.trim().toLowerCase()])];
  for (const candidate of candidates) {
    const snap = await db().collection("system_users").where("email", "==", candidate).limit(1).get();
    if (!snap.empty) return snap.docs[0];
  }
  return null;
};

/** ¿Queda otro Administrator activo además de `userId`? */
const hasAnotherActiveAdministrator = async (userId: string): Promise<boolean> => {
  const rolesSnap = await db().collection("settings_roles").where("name", "==", ADMINISTRATOR_ROLE_NAME).get();
  for (const roleDoc of rolesSnap.docs) {
    const usersSnap = await db().collection("system_users").where("roleId", "==", roleDoc.id).get();
    const hasOther = usersSnap.docs.some((userDoc) => userDoc.id !== userId && userDoc.get("status") !== "Inactive");
    if (hasOther) return true;
  }
  return false;
};

export const deletemyaccount = onCall({ region: "us-central1" }, async (request) => {
  const uid = request.auth?.uid;
  const email = request.auth?.token?.email;
  if (!uid || !email) throw new HttpsError("unauthenticated", "Sign in to delete your account.");

  const userDoc = await findUserByEmail(email);
  if (userDoc) {
    const roleSnap = await db().doc(`settings_roles/${String(userDoc.get("roleId") ?? "-")}`).get();
    const isAdministrator = roleSnap.exists && roleSnap.get("name") === ADMINISTRATOR_ROLE_NAME;
    if (isAdministrator && !(await hasAnotherActiveAdministrator(userDoc.id))) {
      throw new HttpsError(
        "failed-precondition",
        "You are the only active Administrator. Make another user an Administrator before deleting your account.",
      );
    }

    const userName = `${userDoc.get("firstName") ?? ""} ${userDoc.get("lastName") ?? ""}`.trim() || "User";
    const now = new Date();
    const batch = db().batch();
    batch.update(userDoc.ref, {
      status: "Inactive",
      email: "",
      phone: "",
      altPhone: "",
      altEmail: admin.firestore.FieldValue.delete(),
      accountDeletedAt: now.toISOString(),
    });
    batch.delete(db().doc(`user_access/${email.trim().toLowerCase()}`));
    batch.delete(db().doc(`user_priorities/${userDoc.id}`));
    // Sueldo fijo: se detiene (los pagos ya creados se quedan). set+merge no falla si no tiene.
    const salarySnap = await db().doc(`fixed_salaries/${userDoc.id}`).get();
    if (salarySnap.exists && salarySnap.get("active") === true) {
      batch.update(salarySnap.ref, { active: false });
    }
    // Bitácora (Activity Log de la app): misma forma que logActivity.
    batch.set(db().collection("activity_logs").doc(), {
      at: now.toISOString(),
      ts: admin.firestore.Timestamp.fromDate(now),
      userId: userDoc.id,
      userName,
      action: "delete",
      module: "Users",
      targetId: userDoc.id,
      targetLabel: userName,
      changes: [],
      detail: "Deleted their own account: sign-in and contact details removed; work and payroll history kept.",
    });
    await batch.commit();
  }

  // Al final: borra el inicio de sesión (y con él todas las sesiones abiertas).
  await admin.auth().deleteUser(uid);
  logger.info("deletemyaccount", { userId: userDoc?.id ?? null, hadProfile: !!userDoc });
  return { deleted: true };
});
