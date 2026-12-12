const STORAGE_KEY = "tshstudio.publication-drafts.v1";

export function createPublicationId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return "tsh-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 12);
}

export function listPublicationRecords() {
  try {
    const records = JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(records) ? records : [];
  } catch (error) {
    console.warn("No se pudo leer la biblioteca de proyectos:", error);
    return [];
  }
}

export function savePublicationDraft(project) {
  try {
    const records = listPublicationRecords();
    const previous = records.find(item => item.id === project.id);
    const record = {
      id: project.id,
      projectName: project.projectName || "Proyecto sin nombre",
      clientName: project.clientName || "Cliente sin nombre",
      projectFileName: project.projectFileName || "",
      status: "pending",
      publicUrl: null,
      createdAt: previous?.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };
    const next = [record, ...records.filter(item => item.id !== record.id)];
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return record;
  } catch (error) {
    console.warn("No se pudo registrar el proyecto en la biblioteca:", error);
    return null;
  }
}

export function deletePublicationDraft(id) {
  try {
    const next = listPublicationRecords().filter(item => item.id !== id);
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    return true;
  } catch (error) {
    console.warn("No se pudo quitar el proyecto de la biblioteca:", error);
    return false;
  }
}
