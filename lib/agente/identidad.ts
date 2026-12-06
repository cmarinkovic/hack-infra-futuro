export type Rol = "dueño" | "cliente";

// El id de Telegram del dueño es la única credencial del demo: quien no lo trae
// es tratado como cliente, y las herramientas del dueño quedan fuera de su alcance.
// Mientras no haya id configurado, nadie es dueño.
export function rolDeConversacion(conversacion: string, duenoChatId?: string): Rol {
  const configurado = duenoChatId !== undefined && duenoChatId.length > 0;
  return configurado && conversacion === duenoChatId ? "dueño" : "cliente";
}
