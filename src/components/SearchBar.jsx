export default function SearchBar({ value, onChange }) {
  return (
    <label className="search-field">
      <span className="sr-only">¿En qué municipio buscas? También puedes buscar por nombre o dirección</span>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="11" cy="11" r="7" />
        <path d="m16.5 16.5 4 4" />
      </svg>
      <input
        type="search"
        maxLength={200}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="¿En qué municipio buscas?"
      />
    </label>
  )
}
