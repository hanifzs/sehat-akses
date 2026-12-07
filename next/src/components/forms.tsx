export function Field({ name, label, value, type = "text", required = true, maxLength, autoComplete, placeholder }: {
  name: string; label: string; value?: string; type?: string; required?: boolean; maxLength?: number; autoComplete?: string; placeholder?: string;
}) {
  return <div className="form-field"><label>{label}<input name={name} type={type} defaultValue={value} required={required} maxLength={maxLength} autoComplete={autoComplete} placeholder={placeholder} /></label></div>;
}
export function Confirm({ label = "Saya memahami dan mengonfirmasi perubahan ini." }: { label?: string }) {
  return <label className="confirm-row"><input type="checkbox" name="confirm" value="1" required /> <span>{label}</span></label>;
}
export function Hidden({ name, value }: { name: string; value: string | number | bigint }) {
  return <input type="hidden" name={name} value={String(value)} />;
}
