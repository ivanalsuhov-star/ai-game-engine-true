import type { Vec3 } from "@aige/engine";

export interface Vec3FieldProps {
  label: string;
  value: Vec3;
  onChange: (v: Vec3) => void;
}

export function Vec3Field({ label, value, onChange }: Vec3FieldProps) {
  const update = (i: number, n: number) => {
    const next: Vec3 = [...value] as Vec3;
    next[i] = Number.isFinite(n) ? n : 0;
    onChange(next);
  };
  return (
    <label>
      <div style={{ marginBottom: 2, color: "var(--muted)", fontSize: 11 }}>
        {label}
      </div>
      <div className="vec3">
        <input
          type="number"
          step={0.1}
          value={value[0]}
          onChange={(e) => update(0, Number(e.target.value))}
        />
        <input
          type="number"
          step={0.1}
          value={value[1]}
          onChange={(e) => update(1, Number(e.target.value))}
        />
        <input
          type="number"
          step={0.1}
          value={value[2]}
          onChange={(e) => update(2, Number(e.target.value))}
        />
      </div>
    </label>
  );
}
