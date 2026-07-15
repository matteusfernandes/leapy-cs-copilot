"use client";

interface ProviderOption {
  id: string;
  label: string;
  description: string;
  available: boolean;
}

interface Props {
  providers: ProviderOption[];
  value: string;
  onChange: (id: string) => void;
  disabled?: boolean;
}

/**
 * Seletor de modelo. Opções não configuradas no servidor aparecem
 * desabilitadas com a indicação — comunica a capacidade do sistema sem
 * expor nada além de um booleano (as chaves vivem só no servidor).
 */
export default function ProviderSelect({ providers, value, onChange, disabled }: Props) {
  return (
    <label className="flex items-center gap-2">
      <span className="hidden text-xs text-ink/50 sm:inline">Modelo</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        title={providers.find((p) => p.id === value)?.description}
        className="cursor-pointer rounded-full border border-leap-100 bg-leap-50 px-3.5 py-1.5 font-mono text-xs text-leap-700 outline-none transition hover:border-leap-500 focus:border-leap-500 focus:ring-2 focus:ring-leap-100 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {providers.map((p) => (
          <option key={p.id} value={p.id} disabled={!p.available}>
            {p.label}
            {!p.available ? " (não configurado)" : ""}
          </option>
        ))}
      </select>
    </label>
  );
}
