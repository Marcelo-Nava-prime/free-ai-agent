export type Mode = "chat" | "cowork" | "computer" | "live";

export type ToolCall = { name: string; args: Record<string, unknown>; result: string };

export type Message = {
  role: "user" | "assistant";
  content: string;
  toolCalls?: ToolCall[];
};

export const MODES: { id: Mode; label: string; hint: string; suggestions: string[] }[] = [
  {
    id: "chat",
    label: "Chat",
    hint: "Pregunta lo que quieras.",
    suggestions: ["Explícame algo curioso", "Búscame información", "Hazme una cuenta"],
  },
  {
    id: "cowork",
    label: "Cowork",
    hint: "Trabajo: código, textos, informes.",
    suggestions: ["Escríbeme un correo", "Resume estas ideas", "Ayúdame con código"],
  },
  {
    id: "computer",
    label: "Computer",
    hint: "Tareas complejas con herramientas.",
    suggestions: ["Investiga un tema a fondo", "Planifica un proyecto", "Compara opciones"],
  },
  {
    id: "live",
    label: "Live",
    hint: "Habla con Betas y escucha su respuesta con voz.",
    suggestions: ["Cuéntame un dato curioso", "Dime un chiste corto", "Ayúdame a practicar español"],
  },
];
