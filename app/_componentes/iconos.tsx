export type NombreDeIcono =
  | "home"
  | "receipt"
  | "card"
  | "next"
  | "back"
  | "check"
  | "chat"
  | "link"
  | "send"
  | "plus"
  | "search"
  | "sliders";

export function Icono({ nombre, tamano = 16 }: { nombre: NombreDeIcono; tamano?: number }) {
  return (
    <svg className="icono" width={tamano} height={tamano} aria-hidden="true">
      <use href={`#i-${nombre}`} />
    </svg>
  );
}

export function Iconos() {
  return (
    <svg width="0" height="0" className="absolute" aria-hidden="true">
      <defs>
        <symbol id="i-home" viewBox="0 0 24 24">
          <path d="M4 11l8-6.5 8 6.5V20h-5.5v-5h-5v5H4z" />
        </symbol>
        <symbol id="i-receipt" viewBox="0 0 24 24">
          <path d="M6 3.5h12v17l-2.5-1.5-2 1.5-1.5-1.2-1.5 1.2-2-1.5L6 20.5z" />
          <path d="M9 8h6M9 11.5h6M9 15h4" />
        </symbol>
        <symbol id="i-card" viewBox="0 0 24 24">
          <rect x="3.5" y="6" width="17" height="12" rx="2" />
          <path d="M3.5 10h17M7 14.5h3" />
        </symbol>
        <symbol id="i-next" viewBox="0 0 24 24">
          <path d="M9.5 6l6 6-6 6" />
        </symbol>
        <symbol id="i-back" viewBox="0 0 24 24">
          <path d="M14.5 6l-6 6 6 6" />
        </symbol>
        <symbol id="i-check" viewBox="0 0 24 24">
          <path d="M5 12.5l4.5 4.5L19 7.5" />
        </symbol>
        <symbol id="i-chat" viewBox="0 0 24 24">
          <path d="M4.5 19.5l1.2-3.6A7.5 7.5 0 1 1 8.6 18.6z" />
        </symbol>
        <symbol id="i-link" viewBox="0 0 24 24">
          <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
          <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
        </symbol>
        <symbol id="i-send" viewBox="0 0 24 24">
          <path d="M4 12l16-7-6 15-3-6z" />
          <path d="M11 14l9-9" />
        </symbol>
        <symbol id="i-plus" viewBox="0 0 24 24">
          <path d="M12 5v14M5 12h14" />
        </symbol>
        <symbol id="i-sliders" viewBox="0 0 24 24">
          <path d="M5 6h9M18 6h1M5 12h3M12 12h7M5 18h11M20 18h-1" />
          <circle cx="16" cy="6" r="2" />
          <circle cx="10" cy="12" r="2" />
          <circle cx="18" cy="18" r="2" />
        </symbol>
        <symbol id="i-search" viewBox="0 0 24 24">
          <circle cx="11" cy="11" r="7" />
          <path d="M20 20l-3.5-3.5" />
        </symbol>
      </defs>
    </svg>
  );
}
